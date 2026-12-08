'use client';
/* 🔐 Arena bazasi kaliti brauzerda (server tomoni — lib/server/rt-token.ts). Arena so'rovlari (rt(), jonli
   xonalar, eski arena o'yinlari) har biriga `?auth=<kalit>` qo'shadi. Kalit 1 soat yashaydi va tugashidan
   oldin yangilanadi. Kirgan foydalanuvchi — o'z kaliti (provider `request` orqali), aks holda — mehmon kaliti
   (brauzerdagi tasodifiy id bilan). Eski arena sahifasi (iframe) kalitni `window.__sqRtAuth` dan oladi. */

type Requester = (url: string, init?: RequestInit) => Promise<Response>;
type Cached = { tok: string; exp: number; who: string };

let requester: Requester = (url, init) => fetch(url, init);
let identity = 'guest';
let cache: Cached | null = null;
let pending: { who: string; p: Promise<string> } | null = null;

const GUEST_KEY = 'sq-rt-guest';
function guestId() {
  try {
    const saved = localStorage.getItem(GUEST_KEY);
    if (saved && /^[a-f0-9]{24}$/.test(saved)) return saved;
  } catch {}
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    localStorage.setItem(GUEST_KEY, id);
  } catch {}
  return id;
}

/** Provider chaqiradi: kim kirgan (kalit shu odamga tegishli bo'lishi uchun) va qaysi `request` bilan so'rash. */
export function setRtSession(who: string, request: Requester) {
  requester = request;
  if (who !== identity) {
    identity = who;
    cache = null;
  }
}

/** Arena so'rovi uchun kalit; demo rejimida va kalit olib bo'lmasa — '' (so'rov kalitsiz ketadi). */
export async function rtAuth(): Promise<string> {
  const who = identity;
  if (cache && cache.who === who && cache.exp > Date.now() + 120000) return cache.tok;
  if (pending && pending.who === who) return pending.p;
  const p = (async () => {
    try {
      const r = await requester('/api/rt-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(who === 'guest' ? { guest: guestId() } : {}),
      });
      if (!r.ok) return '';
      const j = (await r.json()) as { token?: string; exp?: number };
      if (identity === who) cache = { tok: j.token || '', exp: Number(j.exp) || 0, who };
      return j.token || '';
    } catch {
      return '';
    } finally {
      if (pending?.who === who) pending = null;
    }
  })();
  pending = { who, p };
  return p;
}

/** Kalitni bazaga so'rov manziliga qo'shadi (`?auth=` yoki `&auth=`). */
export async function withRtAuth(url: string) {
  const t = await rtAuth();
  return t ? url + (url.includes('?') ? '&' : '?') + 'auth=' + encodeURIComponent(t) : url;
}

if (typeof window !== 'undefined')
  (window as { __sqRtAuth?: () => Promise<string> }).__sqRtAuth = rtAuth;
