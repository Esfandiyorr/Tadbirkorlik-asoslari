import 'server-only';
import crypto from 'node:crypto';
import type { Actor } from '../types';
import { authAdmin, demo } from './repository';
import { check } from './auth';

/* 🔐 Arena bazasi uchun kirish kaliti. Asl bazaning `arena/*` bo'limiga (onlayn ro'yxat, takliflar, o'yin va
   jonli xonalar) brauzer to'g'ridan-to'g'ri yozadi. Ilgari bu bo'lim hammaga ochiq edi — internetdagi istalgan
   odam hisobsiz istalgan ma'lumotni yozib, o'qiy olardi. Endi Firebase qoidalari faqat shu server imzolagan
   kalitni (`auth.token.sq`) qabul qiladi:
   - kirgan foydalanuvchi (talaba, o'qituvchi, administrator) — `sq: 'u'`, uid foydalanuvchi id'sidan;
   - hisobsiz mehmon (PIN bilan jonli xonaga, havola bilan duelga qo'shiladi) — `sq: 'g'`, uid brauzerdagi
     tasodifiy kalitdan; bitta manzildan soatiga cheklangan son.
   Server Firebase «custom token» yaratadi va uni Google'da 1 soatlik ID tokenga almashtiradi; brauzer uni
   `?auth=` bilan har bir arena so'roviga qo'shadi. Bu kalit platforma API'si uchun yaroqsiz (auth.ts rad etadi). */

export type RtToken = { token: string; exp: number; kind: 'u' | 'g' | 'demo' };
export const GUEST_RE = /^[a-f0-9]{24}$/;
// bitta universitet Wi-Fi'sidan butun guruh mehmon bo'lib kirishi mumkin — chegara faqat ommaviy suiiste'molga qarshi
export const GUEST_PER_HOUR = 300;
const guestHits: Map<string, number[]> = ((
  globalThis as { __sqRtGuest?: Map<string, number[]> }
).__sqRtGuest ??= new Map<string, number[]>());

/** Mehmon kaliti: bitta manzildan soatiga GUEST_PER_HOUR tadan ortiq emas (har bir server nusxasida). */
export function guestAllowed(ip: string, now = Date.now()) {
  const hits = (guestHits.get(ip) || []).filter((t) => now - t < 3600000);
  if (hits.length >= GUEST_PER_HOUR) {
    guestHits.set(ip, hits);
    return false;
  }
  hits.push(now);
  guestHits.set(ip, hits);
  if (guestHits.size > 5000) guestHits.delete(guestHits.keys().next().value!);
  return true;
}
/** Firebase uid: foydalanuvchi id'si to'g'ridan-to'g'ri chiqmaydi (xesh), mehmon — o'z tasodifiy kaliti. */
export function rtUid(a: Pick<Actor, 'id'> | null, guest?: string) {
  if (a) return 'sq-' + crypto.createHash('sha256').update(a.id).digest('hex').slice(0, 32);
  check(guest && GUEST_RE.test(guest), 400, 'Mehmon kaliti noto‘g‘ri');
  return 'sqg-' + guest;
}

export async function rtToken(
  a: Actor | null,
  guest: string | undefined,
  ip: string,
  fetcher: typeof fetch = fetch,
): Promise<RtToken> {
  // demo va sinovlarda jonli baza yo'q — arena xotiradagi nusxa bilan ishlaydi
  if (demo()) return { token: '', exp: Date.now() + 3600000, kind: 'demo' };
  if (!a) check(guestAllowed(ip), 429, 'Juda ko‘p urinish. Birozdan keyin qayta urinib ko‘ring.');
  const kind = a ? 'u' : 'g';
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  check(apiKey, 503, 'Arena hozircha ishlamaydi.');
  const custom = await authAdmin().createCustomToken(rtUid(a, guest), { sq: kind });
  const r = await fetcher(
    'https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=' +
      encodeURIComponent(apiKey!),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: custom, returnSecureToken: true }),
      signal: AbortSignal.timeout(10000),
    },
  );
  const j = (await r.json().catch(() => null)) as { idToken?: string; expiresIn?: string } | null;
  check(r.ok && j?.idToken, 503, 'Arena hozircha ishlamaydi. Birozdan keyin qayta urinib ko‘ring.');
  return {
    token: j!.idToken!,
    exp: Date.now() + Math.max(300, Number(j!.expiresIn) || 3600) * 1000,
    kind,
  };
}
