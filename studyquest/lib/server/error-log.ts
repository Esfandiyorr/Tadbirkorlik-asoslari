import 'server-only';
import { createHash } from 'node:crypto';
import { after } from 'next/server';
import type { SystemError } from '../admin/system';

/* 🧯 10: server xatolari jurnali («Tizim holati» uchun). Faqat qaysi manzilda va qanday turdagi xato, necha marta va
   qachon — xabar matni, foydalanuvchi, so'rov tarkibi YOZILMAYDI. site/errorLog/<kun>/<kalit>, 7 kun saqlanadi.
   Yozish asosiy javobni kutdirmaydi va o'zi yiqilsa hech narsani buzmaydi. */
type Row = { w: string; k: string; n: number; z: number };
type Day = Record<string, Row>;
const ROOT = 'errorLog';
const DAYS = 7;
const DAY = 86400_000;
const KEYS = 80;
/** bitta serverda daqiqasiga ko'pi bilan shuncha yozuv (ortig'i keyingisiga qo'shiladi) */
const PER_MINUTE = 20;
const dayOf = (at: number) => new Date(at + 5 * 3600_000).toISOString().slice(0, 10);

type Req = { url?: string; method?: string };
/** Manzil: id va raqamlar o'rniga «…»; qidiruv qismidan faqat bo'lim nomi (view). */
export function errorPlace(req?: Req) {
  if (!req?.url) return 'server';
  try {
    const u = new URL(req.url, 'http://local');
    const path = u.pathname
      .split('/')
      .map((s) => (/^[a-z][a-z-]{0,30}$/.test(s) || !s ? s : '…'))
      .join('/')
      .slice(0, 80);
    const view = u.searchParams.get('view') || '';
    return `${/^[A-Z]{3,7}$/.test(req.method || '') ? req.method : 'GET'} ${path}${/^[A-Za-z]{2,24}$/.test(view) ? '?' + view : ''}`;
  } catch {
    return 'server';
  }
}
/** Xato turi: nomi va kodi (matni emas). */
export function errorKind(e: unknown) {
  const x = e as { name?: unknown; code?: unknown } | null;
  const word = (v: unknown) =>
    (typeof v === 'string' || typeof v === 'number') && /^[A-Za-z0-9_./-]{1,40}$/.test(String(v))
      ? String(v)
      : '';
  return [word(x?.name) || 'Error', word(x?.code)].filter(Boolean).join(' ');
}

const wait = new Map<string, { row: Omit<Row, 'n'>; n: number }>();
let minute = 0,
  used = 0,
  cleaned = '';
async function store(now: number) {
  const { siteTransaction, siteUpdate } = await import('./site-content');
  const list = [...wait.entries()];
  wait.clear();
  const day = dayOf(now);
  if (cleaned !== day) {
    cleaned = day;
    // bir haftadan eski kunlar o'chadi
    await siteUpdate(
      Object.fromEntries(
        Array.from({ length: 14 }, (_, i) => [`${ROOT}/${dayOf(now - (DAYS + i) * DAY)}`, null]),
      ),
    );
  }
  await siteTransaction<Day>(`${ROOT}/${day}`, (cur) => {
    const next: Day = { ...(cur || {}) };
    for (const [key, x] of list) {
      if (!next[key] && Object.keys(next).length >= KEYS) continue;
      next[key] = { ...x.row, n: (next[key]?.n || 0) + x.n };
    }
    return next;
  });
}
export async function recordError(e: unknown, req?: Req, now = Date.now()) {
  const row = { w: errorPlace(req), k: errorKind(e), z: now };
  const key = createHash('sha256')
    .update(row.w + '|' + row.k)
    .digest('hex')
    .slice(0, 16);
  wait.set(key, { row, n: (wait.get(key)?.n || 0) + 1 });
  const m = Math.floor(now / 60_000);
  if (m !== minute) {
    minute = m;
    used = 0;
  }
  if (++used > PER_MINUTE) return;
  await store(now);
}
/** Oxirgi 7 kun: har manzil va tur bo'yicha jami, yangisi oldin. */
export async function readErrors(
  now = Date.now(),
  since = now - DAYS * DAY,
): Promise<SystemError[]> {
  const { siteGet } = await import('./site-content');
  const all = (await siteGet<Record<string, Day>>(ROOT)) || {};
  const out = new Map<string, SystemError>();
  for (const [day, rows] of Object.entries(all)) {
    if (day < dayOf(since)) continue;
    for (const [key, r] of Object.entries(rows || {})) {
      if (!r?.w || r.z < since) continue;
      const old = out.get(key);
      out.set(key, {
        where: r.w,
        kind: r.k,
        n: (old?.n || 0) + r.n,
        last: Math.max(old?.last || 0, r.z),
      });
    }
  }
  return [...out.values()].sort((a, b) => b.last - a.last).slice(0, 50);
}
/** failure() dan: javobdan keyin, xatosiz. */
export function noteError(e: unknown, req?: Req) {
  const run = () => recordError(e, req).catch(() => {});
  try {
    after(run);
  } catch {
    // so'rovdan tashqarida (sinov, skript)
    void run();
  }
}
