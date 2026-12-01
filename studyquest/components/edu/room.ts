'use client';
import { useEffect, useRef, useState } from 'react';
import { arenaBase, rt, seg } from '../arena-online';
import { uid } from './ui';
import { useApp } from '../provider';

/* ⚡ Jonli xonalar (jonli test, so'rovnoma, so'zlar buluti, savol-javob, doska, exit ticket, taymer, o'zaro baholash).
   Arena bazasida (eski arena bilan bir xil ochiq bo'lim, brauzerdan REST orqali — server sarfi yo'q):
     arena/edu/<PIN>/meta  = {k: turi, t: nomi, h: boshlovchi id, hn: ismi, at, …}
     arena/edu/<PIN>/st    = boshlovchi yozadigan umumiy holat (bosqich, savol, natijalar)
     arena/edu/<PIN>/p/<o'yinchi> = {n, tm, at}   — ishtirokchilar (har kim faqat o'zini yozadi)
     arena/edu/<PIN>/a/…, w/…, q/…, b/…  — javoblar, so'zlar, savollar, stikerlar
     arena/eduidx/<PIN> = {at, k} — 12 soatdan eski xonalar yangi xona ochilganda o'chiriladi.
   To'g'ri javoblar bazaga oldindan yozilmaydi: ular boshlovchining brauzerida turadi va savol yopilgach e'lon qilinadi.
   Vaqt — server vaqti ({".sv":"timestamp"}), shuning uchun telefon soati natijaga ta'sir qilmaydi. */

export type RoomKind =
  'quiz' | 'poll' | 'cloud' | 'qa' | 'board' | 'exit' | 'timer' | 'peer' | 'whiteboard';
export type RoomMeta = {
  k: RoomKind;
  t: string;
  h: string;
  hn: string;
  at: number;
  /** jamoalar nomlari (jamoaviy rejim) */
  teams?: string[];
  /** anonim (ism so'ralmaydi) */
  anon?: boolean;
  /** doska turi (aqliy hujum, SWOT, BBB, …) */
  m?: string;
  closed?: boolean;
};
export const SV = { '.sv': 'timestamp' } as const;
export const PIN_RE = /^\d{6}$/;

/** Arena bazasi manzili (demo rejimida — faqat sinov bazasi, jonli bazaga yozilmaydi). */
export function useBase() {
  const { data, demo: demoSite } = useApp();
  const demo = data?.mode === 'demo' || demoSite;
  const [base, setBase] = useState('');
  useEffect(() => setBase(arenaBase(demo)), [demo]);
  return base;
}
export const roomPath = (pin: string, ...parts: string[]) => seg('edu', pin, ...parts);

const newPin = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
const HOURS12 = 12 * 3600000;

/** Yangi xona ochish: bo'sh PIN topiladi, eski xonalar tozalanadi. */
export async function createRoom(
  base: string,
  meta: Omit<RoomMeta, 'at'>,
  st: Record<string, unknown> = { ph: 'lobby' },
) {
  void cleanup(base);
  for (let i = 0; i < 6; i++) {
    const pin = newPin();
    const cur = await rt(base, 'GET', roomPath(pin, 'meta'));
    if (cur) continue;
    const saved = await rt<{ meta: RoomMeta }>(base, 'PUT', roomPath(pin), {
      meta: { ...meta, at: SV },
      st,
    });
    await rt(base, 'PUT', seg('eduidx', pin), { at: SV, k: meta.k }).catch(() => {});
    return { pin, meta: saved?.meta as RoomMeta };
  }
  throw new Error('PIN');
}
async function cleanup(base: string) {
  try {
    const idx = await rt<Record<string, { at?: number }>>(base, 'GET', 'eduidx');
    const now = Date.now();
    const old = Object.entries(idx || {})
      .filter(([, v]) => !v?.at || now - v.at > HOURS12)
      .slice(0, 12);
    for (const [pin] of old) {
      await rt(base, 'DELETE', roomPath(pin)).catch(() => {});
      await rt(base, 'DELETE', seg('eduidx', pin)).catch(() => {});
    }
  } catch {}
}
export const closeRoom = (base: string, pin: string) =>
  rt(base, 'PATCH', roomPath(pin, 'meta'), { closed: true }).catch(() => {});

/** O'yinchi identifikatori: shu brauzerda shu xona uchun bitta (sahifa yangilansa ham o'sha o'yinchi). */
export function playerId(pin: string) {
  const k = 'sq-edu-p-' + pin;
  try {
    const v = sessionStorage.getItem(k) || localStorage.getItem(k);
    if (v) return v;
    const id = 'p' + uid(10);
    sessionStorage.setItem(k, id);
    localStorage.setItem(k, id);
    return id;
  } catch {
    return 'p' + uid(10);
  }
}

/** Davriy o'qish: sahifa ko'rinib turganda har `ms` da; xato bo'lsa sekinlashadi. */
export function usePoll<T>(base: string, path: string | null, ms = 1500) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const tick = useRef(0);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (!base || !path) return;
    let live = true,
      timer: ReturnType<typeof setTimeout>,
      fails = 0;
    const run = async () => {
      const my = ++tick.current;
      if (!document.hidden) {
        try {
          const v = await rt<T>(base, 'GET', path);
          if (!live || my !== tick.current) return;
          setData(v);
          setError(false);
          setLoaded(true);
          fails = 0;
        } catch {
          fails++;
          if (live) setError(fails > 2);
        }
      }
      if (live) timer = setTimeout(run, ms * Math.min(4, 1 + fails));
    };
    void run();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [base, path, ms, bump]);
  return { data, error, loaded, refresh: () => setBump((b) => b + 1), setData };
}

/** Server va brauzer soati farqi (PUT javobidagi server vaqtidan). */
export async function putWithClock<T extends { at?: number }>(
  base: string,
  path: string,
  body: unknown,
) {
  const t0 = Date.now();
  const v = await rt<T>(base, 'PUT', path, body);
  const skew = typeof v?.at === 'number' ? v.at - Math.round((t0 + Date.now()) / 2) : 0;
  return { v, skew };
}

/** Boshlovchi xonasi: qaysi xonalarni shu brauzer ochgan (sahifa yangilansa ham boshqaruv qoladi). */
export function hostSave(pin: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem('sq-edu-h-' + pin);
    else localStorage.setItem('sq-edu-h-' + pin, JSON.stringify(value));
  } catch {}
}
export function hostLoad<T>(pin: string): T | null {
  try {
    const v = localStorage.getItem('sq-edu-h-' + pin);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

/** Kursdoshga taklif (arena/einv/<kimga>/<kimdan>) — «O'yin maydoni»dagi onlayn ro'yxat uni ko'rsatadi. */
export async function sendRoomInvite(
  base: string,
  to: string,
  me: { id: string; name: string; surname: string; group: string },
  pin: string,
  title: string,
  k: RoomKind,
) {
  await rt(base, 'PUT', seg('einv', to, me.id), {
    g: 'edu',
    code: pin,
    k,
    t: title.slice(0, 80),
    n: me.name,
    s: me.surname,
    gr: me.group,
    at: SV,
  });
}
