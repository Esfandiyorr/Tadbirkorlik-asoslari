import 'server-only';
import { DbUnavailable, ResultUnknown } from './db-health';

export const quotaMessage =
  'Ma’lumotlar bazasi kvotasi tugagan. Mavjud darslardan foydalanishingiz mumkin; boshqaruv amallari vaqtincha ishlamaydi.';

export function quotaExceeded(error: unknown): boolean {
  const e = error as { code?: number | string; message?: string } | null;
  return (
    e?.code === 8 ||
    e?.code === 'RESOURCE_EXHAUSTED' ||
    /(?:RESOURCE_EXHAUSTED|quota exceeded)/i.test(e?.message || '')
  );
}

export class QuotaError extends Error {
  code = 'RESOURCE_EXHAUSTED';
  constructor() {
    super(quotaMessage);
  }
}

/** Google xizmati javob bermadi yoki loyiha to'xtatilgan: gRPC UNAVAILABLE (14), DEADLINE_EXCEEDED (4), tarmoq
    uzilishi, bizning vaqt chegaramiz. Oddiy ruxsat xatosi (7 «permission denied») bunga kirmaydi. */
export function serviceOutage(error: unknown): boolean {
  const e = error as { code?: number | string; message?: string } | null;
  const text = e?.message || '';
  return (
    e?.code === 14 ||
    e?.code === 4 ||
    e?.code === 'UNAVAILABLE' ||
    e?.code === 'DEADLINE_EXCEEDED' ||
    e?.code === 'TIMEOUT' ||
    /\b(?:UNAVAILABLE|DEADLINE_EXCEEDED|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|ENOTFOUND)\b|socket hang up/i.test(
      text,
    ) ||
    /project.*(?:deactivated|suspended|disabled|has been deleted)|(?:deactivated|suspended) project/i.test(
      text,
    )
  );
}

type GateOptions = {
  /** o'qish uchun vaqt chegarasi (ms) */
  readMs?: number;
  /** yozish va tranzaksiya uchun vaqt chegarasi (ms) */
  writeMs?: number;
  /** ketma-ket shuncha uzilishdan keyin uzgich ochiladi */
  trip?: number;
  /** ochiq uzgich shuncha vaqt so'rov yubormaydi, keyin bitta sinov so'rovi o'tkaziladi */
  openMs?: number;
  /** o'qishni qayta urinishdan oldingi kutish (ms) */
  retryMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

/**
 * 🛡 Firestore atrofidagi himoya (har server nusxasida bitta):
 *  • kvota tugasa — 60 soniya bazaga umuman murojaat qilinmaydi (QuotaError → «cheklangan rejim»);
 *  • har murojaatning vaqt chegarasi bor: Google javob bermasa sahifa qotib qolmaydi;
 *  • uzgich (circuit breaker): ketma-ket `trip` ta uzilishdan keyin `openMs` davomida so'rov darhol
 *    DbUnavailable bilan tugaydi (API 503, «texnik ishlar»), keyin bitta sinov so'rovi o'tadi;
 *  • faqat O'QISH bir marta xavfsiz qayta urinadi; yozish va tranzaksiya qayta yuborilmaydi — yuborilgandan keyin
 *    javob kelmasa ResultUnknown (natija noma'lum: to'lov va javoblar ikki marta yozilmasligi uchun).
 */
export class QuotaGate {
  private retryAt = 0;
  private failures = 0;
  private openUntil = 0;
  private probing = false;
  private o: Required<GateOptions>;
  constructor(
    private now = Date.now,
    private cooldown = 60000,
    options: GateOptions = {},
  ) {
    this.o = {
      readMs: 8000,
      writeMs: 15000,
      trip: 3,
      openMs: 30000,
      retryMs: 300,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      ...options,
    };
  }
  /** Uzgich holati (sinov va kuzatuv uchun). */
  get state(): 'closed' | 'open' | 'half-open' {
    if (!this.openUntil) return 'closed';
    return this.now() < this.openUntil ? 'open' : 'half-open';
  }
  /** Yozish yoki tranzaksiya: qayta urinilmaydi. */
  run<T>(operation: () => Promise<T>): Promise<T> {
    return this.exec(operation, this.o.writeMs, false);
  }
  /** Faqat o'qish (holatni o'zgartirmaydi): uzilishda bir marta qayta urinadi. */
  read<T>(operation: () => Promise<T>): Promise<T> {
    return this.exec(operation, this.o.readMs, true);
  }
  private admit() {
    if (!this.openUntil) return;
    if (this.now() < this.openUntil || this.probing) throw new DbUnavailable();
    this.probing = true; // yarim ochiq: shu so'rov sinov
  }
  private alive() {
    this.failures = 0;
    this.openUntil = 0;
    this.probing = false;
  }
  private broken() {
    this.failures++;
    if (this.probing || this.failures >= this.o.trip) this.openUntil = this.now() + this.o.openMs;
    this.probing = false;
  }
  private async exec<T>(operation: () => Promise<T>, ms: number, read: boolean): Promise<T> {
    if (this.now() < this.retryAt) throw new QuotaError();
    this.admit();
    for (let attempt = 0; ; attempt++) {
      try {
        const value = await timed(operation, ms);
        this.alive();
        return value;
      } catch (error) {
        if (quotaExceeded(error)) {
          this.alive(); // baza javob berdi (kvota alohida hisoblanadi)
          this.retryAt = this.now() + this.cooldown;
          throw new QuotaError();
        }
        if (!serviceOutage(error)) {
          this.alive(); // oddiy xato (ruxsat, topilmadi...) — xizmat tirik
          throw error;
        }
        // loyiha to'xtatilgan bo'lsa qayta urinish foydasiz
        const stopped = /deactivated|suspended|disabled|deleted/i.test(
          String((error as { message?: unknown })?.message ?? ''),
        );
        if (read && attempt === 0 && !stopped && !this.probing && this.failures + 1 < this.o.trip) {
          this.failures++;
          await this.o.sleep(this.o.retryMs);
          continue;
        }
        this.broken();
        throw read ? new DbUnavailable() : new ResultUnknown();
      }
    }
  }
}

/** Vaqt chegarasi: javob kelmasa {code:'TIMEOUT'} bilan rad etiladi (asl so'rov fon rejimida tugaydi). */
function timed<T>(operation: () => Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    operation(),
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(Object.assign(new Error('TIMEOUT'), { code: 'TIMEOUT' })),
        ms,
      );
    }),
  ]).finally(() => clearTimeout(timer));
}
