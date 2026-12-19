import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuotaError, QuotaGate, serviceOutage } from '../lib/server/quota';
import {
  DbUnavailable,
  ResultUnknown,
  dbUnavailable,
  forceDbStatus,
  knownDown,
  resultUnknown,
  withDbGuard,
} from '../lib/server/db-health';
import { failure } from '../lib/server/http';
import { limitedCatalog } from '../lib/server/limited';
import { clearDraft, readDraft, saveDraft } from '../lib/answer-draft';
import { outage, responseError, unknownOutcome } from '../lib/outcome';

/* 🌩 04-01: Google (Firestore / Realtime Database) javob bermasa — sayt qotmaydi, o'qish xavfsiz qayta urinadi,
   yozish (to'lov, javoblar) qayta yuborilmaydi va natijasi «noma'lum» deb aytiladi; talaba javoblari qurilmada. */

afterEach(() => forceDbStatus(null));

const unavailable = () =>
  Object.assign(new Error('14 UNAVAILABLE: No connection established'), { code: 14 });
const gate = (now: () => number, extra = {}) =>
  new QuotaGate(now, 60000, {
    readMs: 50,
    writeMs: 50,
    retryMs: 1,
    sleep: async () => {},
    ...extra,
  });

describe('Firestore himoyasi (vaqt chegarasi, uzgich, qayta urinish)', () => {
  it('o‘qish: bitta uzilishdan keyin bir marta qayta urinadi va natijani beradi', async () => {
    const op = vi.fn().mockRejectedValueOnce(unavailable()).mockResolvedValue('dars');
    expect(await gate(Date.now).read(op)).toBe('dars');
    expect(op).toHaveBeenCalledTimes(2);
  });

  it('yozish qayta yuborilmaydi: javob kelmasa natija noma’lum (ResultUnknown)', async () => {
    const op = vi.fn().mockRejectedValue(unavailable());
    const e = await gate(Date.now)
      .run(op)
      .catch((x) => x);
    expect(e).toBeInstanceOf(ResultUnknown);
    expect(resultUnknown(e)).toBe(true);
    expect(dbUnavailable(e)).toBe(true);
    expect(op).toHaveBeenCalledTimes(1);
  });

  it('javob kelmasa vaqt chegarasida to‘xtaydi (sahifa qotmaydi)', async () => {
    const started = Date.now();
    const g = gate(Date.now);
    await expect(g.read(() => new Promise(() => {}))).rejects.toBeInstanceOf(DbUnavailable);
    const w = await g.run(() => new Promise(() => {})).catch((x) => x);
    expect(w).toBeInstanceOf(ResultUnknown);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('ketma-ket uzilishdan keyin uzgich ochiladi, so‘rov yubormaydi; vaqt o‘tgach bitta sinov so‘rovi', async () => {
    let now = 1_000_000;
    const g = gate(() => now, { trip: 3, openMs: 30000 });
    const down = vi.fn().mockRejectedValue(unavailable());
    await expect(g.read(down)).rejects.toBeInstanceOf(DbUnavailable); // 2 urinish
    await expect(g.read(down)).rejects.toBeInstanceOf(DbUnavailable); // 3-uzilish → ochiq
    expect(g.state).toBe('open');
    const calls = down.mock.calls.length;
    // ochiq: Google ga so'rov ketmaydi, javob darhol (yozish ham — natija aniq «bajarilmadi»)
    await expect(g.read(down)).rejects.toBeInstanceOf(DbUnavailable);
    const w = await g.run(down).catch((x) => x);
    expect(w).toBeInstanceOf(DbUnavailable);
    expect(w).not.toBeInstanceOf(ResultUnknown);
    expect(down.mock.calls.length).toBe(calls);
    // 30 s dan keyin: yarim ochiq — bitta sinov; muvaffaqiyatli bo'lsa yopiladi
    now += 30001;
    expect(g.state).toBe('half-open');
    expect(await g.read(async () => 'tirik')).toBe('tirik');
    expect(g.state).toBe('closed');
  });

  it('yarim ochiq sinov muvaffaqiyatsiz bo‘lsa — yana ochiladi, qayta urinmaydi', async () => {
    let now = 5_000_000;
    const g = gate(() => now, { trip: 1, openMs: 10000 });
    await expect(g.read(() => Promise.reject(unavailable()))).rejects.toBeInstanceOf(DbUnavailable);
    now += 10001;
    const probe = vi.fn().mockRejectedValue(unavailable());
    await expect(g.read(probe)).rejects.toBeInstanceOf(DbUnavailable);
    expect(probe).toHaveBeenCalledTimes(1);
    expect(g.state).toBe('open');
  });

  it('oddiy xato (ruxsat yo‘q, topilmadi) uzgichni ochmaydi va o‘zgarmasdan qaytadi', async () => {
    const g = gate(Date.now, { trip: 1 });
    const denied = { code: 7, message: 'permission denied' };
    await expect(g.read(() => Promise.reject(denied))).rejects.toBe(denied);
    expect(g.state).toBe('closed');
    expect(serviceOutage(denied)).toBe(false);
    expect(serviceOutage({ code: 4 })).toBe(true);
    expect(serviceOutage(new Error('The project has been deactivated'))).toBe(true);
  });

  it('to‘xtatilgan loyihada o‘qish qayta urinilmaydi', async () => {
    const op = vi
      .fn()
      .mockRejectedValue(Object.assign(new Error('Project deactivated'), { code: 7 }));
    await expect(gate(Date.now).read(op)).rejects.toBeInstanceOf(DbUnavailable);
    expect(op).toHaveBeenCalledTimes(1);
  });

  it('kvota tugashi avvalgidek: 60 s murojaat yo‘q', async () => {
    let now = 1000;
    const g = gate(() => now);
    const op = vi.fn().mockRejectedValueOnce({ code: 8 }).mockResolvedValue('ok');
    await expect(g.read(op)).rejects.toBeInstanceOf(QuotaError);
    await expect(g.read(op)).rejects.toBeInstanceOf(QuotaError);
    expect(op).toHaveBeenCalledTimes(1);
    now += 60001;
    expect(await g.read(op)).toBe('ok');
  });
});

describe('Realtime Database himoyasi: yozish', () => {
  it('baza aniq to‘xtagan bo‘lsa yozish umuman yuborilmaydi (xavfsiz «bajarilmadi»)', async () => {
    forceDbStatus('down');
    expect(knownDown()).toBe(true);
    const op = vi.fn().mockResolvedValue('yozildi');
    const e = await withDbGuard(op, 1000, async () => 'down', true).catch((x) => x);
    expect(e).toBeInstanceOf(DbUnavailable);
    expect(e).not.toBeInstanceOf(ResultUnknown);
    expect(op).not.toHaveBeenCalled();
  });

  it('yuborilgan yozishga javob kelmasa — natija noma’lum; o‘qishda — oddiy «texnik ishlar»', async () => {
    const hang = () => new Promise<never>(() => {});
    const w = await withDbGuard(hang, 30, async () => 'ok', true).catch((x) => x);
    expect(w).toBeInstanceOf(ResultUnknown);
    const r = await withDbGuard(hang, 30, async () => 'ok').catch((x) => x);
    expect(r).toBeInstanceOf(DbUnavailable);
    expect(r).not.toBeInstanceOf(ResultUnknown);
  });
});

describe('API javobi va ochiq darslar nusxasi', () => {
  it('natija noma’lum — 503 RESULT_UNKNOWN, «qayta yubormang»; baza yopiq — 503 DB_UNAVAILABLE', async () => {
    const u = failure(new ResultUnknown());
    expect(u.status).toBe(503);
    const body = await u.json();
    expect(body.code).toBe('RESULT_UNKNOWN');
    expect(body.error).toMatch(/Qayta yubormang/);
    expect((await failure(new DbUnavailable()).json()).code).toBe('DB_UNAVAILABLE');
  });

  it('uzilishda ochiq darslar nusxasi beriladi, sababi — texnik ishlar (javob kalitlari yo‘q)', () => {
    const copy = limitedCatalog(undefined, 'Sayt bazasida texnik ishlar');
    expect(copy.limited).toBe(true);
    expect(copy.serviceMessage).toBe('Sayt bazasida texnik ishlar');
    expect((copy.lessons as unknown[]).length).toBeGreaterThanOrEqual(15);
    expect(copy.quizzes).toEqual([]);
    expect(copy).not.toHaveProperty('user');
  });
});

describe('brauzer: javoblar qurilmada, natija noma’lum bo‘lsa to‘lov qayta yuborilmaydi', () => {
  const memory = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
      size: () => m.size,
    };
  };
  const draft = (deadline: number) => ({
    quiz: 'q1',
    attempt: 'a1',
    deadline,
    questions: [{ id: 's1', prompt: 'Savol' }],
    answers: { s1: 'B' },
    at: 1,
  });

  it('qoralama saqlanadi, vaqt ichida tiklanadi, vaqt o‘tgach «saqlanmadi» deb belgilanadi', () => {
    const st = memory();
    expect(saveDraft('u1', draft(10_000), st)).toBe(true);
    expect(readDraft('u1', 'q1', 9_000, st)).toMatchObject({
      state: 'open',
      draft: { answers: { s1: 'B' } },
    });
    expect(readDraft('u1', 'q1', 20_000, st)?.state).toBe('late');
    // boshqa hisob bu javoblarni ko'rmaydi
    expect(readDraft('u2', 'q1', 9_000, st)).toBeNull();
    clearDraft('u1', 'q1', st);
    expect(st.size()).toBe(0);
  });

  it('brauzer xotirasi yopiq — «saqlanmadi» (false), xato chiqmaydi', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => {},
    };
    expect(saveDraft('u1', draft(10_000), blocked)).toBe(false);
    expect(readDraft('u1', 'q1', 1, blocked)).toBeNull();
  });

  it('uzilish va noma’lum natija ajratiladi', async () => {
    const network = new TypeError('Failed to fetch');
    expect(outage(network)).toBe(true);
    expect(unknownOutcome(network)).toBe(true);
    const unknown = await responseError(
      new Response(JSON.stringify({ error: 'x', code: 'RESULT_UNKNOWN' }), { status: 503 }),
    );
    expect(unknown).toMatchObject({ status: 503, code: 'RESULT_UNKNOWN', message: 'x' });
    expect(unknownOutcome(unknown)).toBe(true);
    const closed = await responseError(
      new Response(JSON.stringify({ error: 'y', code: 'DB_UNAVAILABLE' }), { status: 503 }),
    );
    expect(outage(closed)).toBe(true);
    expect(unknownOutcome(closed)).toBe(false); // so'rov yozilmagan — qayta yuborsa bo'ladi
    const gateway = await responseError(new Response('<html>Bad gateway</html>', { status: 502 }));
    expect(gateway.message).toBe('Server javob bermadi');
    expect(unknownOutcome(gateway)).toBe(true);
    const plain = await responseError(
      new Response(JSON.stringify({ error: 'Parol noto‘g‘ri' }), { status: 400 }),
    );
    expect(outage(plain)).toBe(false);
  });
});
