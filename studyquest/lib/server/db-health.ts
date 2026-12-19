import 'server-only';
import type { Database } from 'firebase-admin/database';

/* 🩺 Asl baza (Realtime Database) holati. Google bazani to'xtatsa (HTTP 423 «deactivated»), administrator SDK
   xato qaytarmaydi — qayta-qayta ulanib, so'rov cheksiz kutadi va butun sayt qotadi. Shuning uchun:
   1) bazaning REST manzili bir necha soniyada tekshiriladi va natija qisqa muddat eslab qolinadi;
   2) har bir o'qish/yozish vaqt chegarasi bilan bajariladi;
   3) baza ishlamasa so'rov darhol DbUnavailable bilan tugaydi — API 503 va tushunarli xabar qaytaradi. */

export class DbUnavailable extends Error {
  readonly code: string = 'DB_UNAVAILABLE';
  constructor() {
    super('DB_UNAVAILABLE');
  }
}
/** Yozish yuborilgan, lekin baza o'z vaqtida javob bermadi: amal bajarilgan-bajarilmagani NOMA'LUM. Bunday amalni
    (ayniqsa to'lovni) avtomatik qayta yuborib bo'lmaydi — avval holat tekshiriladi. */
export class ResultUnknown extends DbUnavailable {
  readonly code: string = 'RESULT_UNKNOWN';
}
export const dbUnavailable = (e: unknown): e is DbUnavailable =>
  e instanceof DbUnavailable ||
  ['DB_UNAVAILABLE', 'RESULT_UNKNOWN'].includes((e as { code?: string } | null)?.code || '');
export const resultUnknown = (e: unknown): e is ResultUnknown =>
  e instanceof ResultUnknown || (e as { code?: string } | null)?.code === 'RESULT_UNKNOWN';
export const dbUnavailableMessage =
  'Sayt bazasida texnik ishlar olib borilmoqda. Bu bo‘lim vaqtincha ishlamaydi — birozdan keyin qayta urinib ko‘ring.';
export const resultUnknownMessage =
  'Baza o‘z vaqtida javob bermadi: amal bajarilgan-bajarilmagani noma’lum. Qayta yubormang — bir necha daqiqadan keyin holatini tekshiring.';

export type DbStatus = 'ok' | 'down' | 'unknown';
const TTL: Record<DbStatus, number> = { ok: 60_000, down: 20_000, unknown: 15_000 };
type Entry = { at: number; value: Promise<DbStatus>; settled?: DbStatus };
const state = ((globalThis as { __sqDbHealth?: Entry | null }).__sqDbHealth ??=
  null) as Entry | null;
let cache = state;
const keep = (v: typeof cache) => {
  cache = v;
  (globalThis as { __sqDbHealth?: typeof cache }).__sqDbHealth = v;
  if (v) void v.value.then((x) => (v.settled = x)).catch(() => {});
};

/** Sinovlar uchun: holatni qo'lda belgilash (null — haqiqiy tekshiruvga qaytish). */
export function forceDbStatus(value: DbStatus | null) {
  (globalThis as { __sqDbForced?: DbStatus | null }).__sqDbForced = value;
  keep(null);
}
const forced = () => (globalThis as { __sqDbForced?: DbStatus | null }).__sqDbForced ?? null;

/** REST javobidan holat: 423/402 — to'xtatilgan; 200/401/403 — baza tirik (ruxsat yo'qligi ham javob). */
export function statusFromResponse(status: number, body: string): DbStatus {
  if (status === 423 || status === 402 || /deactivated|suspended|disabled/i.test(body))
    return 'down';
  if (status === 200 || status === 401 || status === 403) return 'ok';
  return 'unknown';
}

export async function probeDb(
  url: string | undefined,
  fetcher: typeof fetch = fetch,
  ms = 3000,
): Promise<DbStatus> {
  if (!url) return 'unknown';
  const ctrl = new AbortController(),
    timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetcher(url.replace(/\/+$/, '') + '/.json?shallow=true', {
      signal: ctrl.signal,
      cache: 'no-store',
    });
    return statusFromResponse(r.status, await r.text().catch(() => ''));
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(timer);
  }
}

/** Keshlangan holat (ok — 60 s, down — 20 s, unknown — 15 s). */
export function dbStatus(url: string | undefined, now = Date.now()): Promise<DbStatus> {
  const f = forced();
  if (f) return Promise.resolve(f);
  if (cache) {
    const at = cache.at;
    return cache.value.then((v) => {
      if (now - at < TTL[v]) return v;
      keep(null);
      return dbStatus(url, now);
    });
  }
  const value = probeDb(url);
  keep({ at: now, value });
  return value;
}
/** Vaqt chegarasidan oshgan so'rovdan keyin holat qayta tekshiriladi. */
export const recheckDb = () => keep(null);
/** Kutmasdan: baza hozir aniq to'xtagan deb ma'lummi (tekshiruv natijasi hali amalda). Shunda yozish umuman
    yuborilmaydi — natija aniq «bajarilmadi», uni keyin xavfsiz qayta urinish mumkin. */
export function knownDown(now = Date.now()) {
  if (forced() === 'down') return true;
  return cache?.settled === 'down' && now - cache.at < TTL.down;
}

/* ---------- 🛡 Administrator SDK atrofidagi himoya ---------- */

const GUARDED: Record<string, number> = {
  get: 8000,
  once: 8000,
  set: 10000,
  update: 10000,
  remove: 10000,
  setWithPriority: 10000,
  setPriority: 10000,
  transaction: 15000,
};
const isQuery = (v: unknown): v is object =>
  !!v && typeof v === 'object' && typeof (v as { orderByKey?: unknown }).orderByKey === 'function';

/** `write` — yozish: baza aniq to'xtagan bo'lsa umuman yuborilmaydi (DbUnavailable, xavfsiz); yuborilgandan keyin
    javob kelmasa — ResultUnknown (SDK yozuvni navbatda ushlab, keyin yuborishi mumkin). O'qish — DbUnavailable. */
export async function withDbGuard<T>(
  op: () => Promise<T>,
  ms: number,
  status: () => Promise<DbStatus>,
  write = false,
): Promise<T> {
  if (write && knownDown()) throw new DbUnavailable();
  const fail = () => (write ? new ResultUnknown() : new DbUnavailable());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const down = status().then((s) => {
    if (s === 'down') throw fail();
    return new Promise<never>(() => {});
  });
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      recheckDb();
      reject(fail());
    }, ms);
  });
  try {
    return await Promise.race([op(), down, late]);
  } finally {
    clearTimeout(timer);
  }
}

const wrapped = new WeakMap<object, object>();
function wrap<T extends object>(target: T, status: () => Promise<DbStatus>): T {
  const old = wrapped.get(target);
  if (old) return old as T;
  const proxy = new Proxy(target, {
    get(t, key, receiver) {
      const v = Reflect.get(t, key, receiver);
      if (typeof v === 'function') {
        const name = String(key);
        return (...args: unknown[]) => {
          if (name in GUARDED)
            return withDbGuard(
              () => (v as (...a: unknown[]) => Promise<unknown>).apply(t, args),
              GUARDED[name],
              status,
              name !== 'get' && name !== 'once',
            );
          const r = (v as (...a: unknown[]) => unknown).apply(t, args);
          return isQuery(r) ? wrap(r, status) : r;
        };
      }
      return isQuery(v) ? wrap(v, status) : v;
    },
  });
  wrapped.set(target, proxy);
  return proxy;
}

/** Database obyekti: ref(), child(), so'rovlar o'zgarmaydi; get/set/update/transaction… himoyalangan. */
export function guardDb(db: Database, url: string | undefined): Database {
  return wrap(db, () => dbStatus(url));
}
