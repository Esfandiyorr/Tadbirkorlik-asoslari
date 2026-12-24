'use client';
import { useSyncExternalStore, type CSSProperties } from 'react';
import { setCms, type TextMap } from '@/lib/cms/runtime';
import {
  ANY,
  EMPTY_PUBLIC,
  type LayoutValue,
  type LiveImage,
  type LiveLayer,
  type PublicCms,
  type Season,
  type ShownDesign,
} from '@/lib/cms/types';
import type { Lang } from '@/lib/types';
import { previewing } from './preview-gate';

/* 🌐 Nashr qilingan ko'rinish brauzerda. Manbalar:
     - /api/site/cms — hamma uchun ochiq nashr (yopiq sinovda bo'sh); vakolatli xodimga — /api/cms?view=live;
     - /api/skin — foydalanuvchi tanlagan (yoki mavsumiy) dizayn va uning o'z matn/rasmlari;
     - muharrirdagi qoralama — faqat administratorning shu oynasida.
   Qiymat tartibi: qoralama → dizayn qatlami → umumiy qatlam → eski tahrir → koddagi standart.
   Oxirgi ochiq nashr shu qurilmada saqlanadi: server javob bermasa ham sayt o'sha ko'rinishda ochiladi.
   Yopiq sinov nashri va qoralama qurilmada saqlanmaydi. ?xavfsiz=1 — hammasi o'chirilgan standart ko'rinish. */
const CACHE = 'sq-cms';
export type DraftLayer = {
  texts: TextMap;
  images: Record<string, LiveImage | null>;
  layout?: LayoutValue | null;
};
type State = {
  pub: PublicCms;
  /** hozirgi dizayn: 'asl' | 'daftar' | 'd-…' */
  design: string;
  custom: ShownDesign | null;
  season: (Omit<Season, 'theme'> & { on: boolean }) | null;
  draft: DraftLayer | null;
};
let state: State = { pub: EMPTY_PUBLIC, design: 'asl', custom: null, season: null, draft: null };
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};

/** Xavfsiz ko'rinish: manzilda ?xavfsiz=1 — dizayn, matn va rasm o'zgarishlarisiz (kirish va darslar ishlaydi).
    Oldindan ko'rish oynasiga ta'sir qilmaydi: u aynan o'zgarishlarni ko'rsatish uchun (xotirasi esa umumiy). */
let safe: boolean | null = null;
export function safeMode() {
  if (typeof window === 'undefined' || previewing) return false;
  if (safe === null) {
    try {
      safe =
        new URLSearchParams(location.search).get('xavfsiz') === '1' ||
        sessionStorage.getItem('sq-safe') === '1';
      if (safe) sessionStorage.setItem('sq-safe', '1');
    } catch {
      safe = false;
    }
  }
  return safe;
}
export function setSafeMode(on: boolean) {
  safe = on;
  try {
    if (on) sessionStorage.setItem('sq-safe', '1');
    else sessionStorage.removeItem('sq-safe');
  } catch {}
}
/** Odatdagi ko'rinishga qaytish: belgi olinadi va sahifa yangidan ochiladi. */
export function leaveSafe() {
  setSafeMode(false);
  const u = new URL(location.href);
  u.searchParams.delete('xavfsiz');
  history.replaceState(history.state, '', u);
  location.reload();
}
/** 🛟 Sahifa yiqildi: administrator qo'ygan dizayn, matn yoki rasm ko'rinib turgan bo'lsa — u o'chirilib, sahifa bir
    marta standart ko'rinishda qayta ochiladi. Standart ko'rinishda ham yiqilsa — sabab dizaynda emas, false qaytadi.
    Belgi saqlanmaydigan oynada (sessionStorage yopiq) ham false: aks holda sahifa to'xtovsiz qayta ochilardi. */
export function recoverSafely() {
  if (typeof window === 'undefined' || previewing || safeMode()) return false;
  if (!state.custom && !state.draft && !stack(state).length && !state.pub.season) return false;
  setSafeMode(true);
  try {
    localStorage.removeItem(CACHE); // buzilgan nashr qaytganda yana ko'tarilmasin
    if (sessionStorage.getItem('sq-safe') !== '1') return false;
  } catch {
    return false;
  }
  location.reload();
  return true;
}

const stack = (s: State): LiveLayer[] =>
  [s.custom?.layer, s.custom ? null : s.pub.layers[s.design], s.pub.layers[ANY]].filter(
    (x): x is LiveLayer => !!x,
  );
function mergeTexts(layers: LiveLayer[]): TextMap {
  const out: TextMap = {};
  for (const l of [...layers].reverse())
    for (const lang of ['uz', 'en', 'ru'] as Lang[])
      if (l.texts?.[lang]) out[lang] = { ...out[lang], ...l.texts[lang] };
  return out;
}
let images: Record<string, LiveImage> = {};
function commit(p: Partial<State>) {
  const next = { ...state, ...p };
  const same = (Object.keys(p) as (keyof State)[]).every(
    (k) => JSON.stringify(state[k]) === JSON.stringify(p[k]),
  );
  if (same) return;
  state = next;
  const layers = safeMode() ? [] : stack(next);
  images = Object.assign({}, ...[...layers].reverse().map((l) => l.images));
  if (next.draft)
    for (const [k, v] of Object.entries(next.draft.images))
      if (v) images[k] = v;
      else delete images[k];
  setCms({ live: mergeTexts(layers), draft: next.draft?.texts || null });
  listeners.forEach((f) => f());
}
export const cmsState = () => state;
export const setCmsDraft = (draft: DraftLayer | null) => commit({ draft });
export const setCmsDesign = (p: Pick<State, 'design' | 'custom' | 'season'>) =>
  commit(safeMode() ? { design: 'asl', custom: null, season: null } : p);

/* ---------- yuklash ---------- */
const valid = (v: unknown): v is PublicCms =>
  !!v &&
  typeof v === 'object' &&
  typeof (v as PublicCms).rev === 'number' &&
  !!(v as PublicCms).layers;
/** Oldingi tashrifdagi ochiq nashr — server javobini kutmasdan. */
export function restoreCms() {
  try {
    const v = JSON.parse(localStorage.getItem(CACHE) || 'null');
    if (valid(v) && !state.pub.rev) commit({ pub: v });
  } catch {}
}
export async function loadCms(
  request: (url: string) => Promise<Response>,
  tester: boolean,
): Promise<void> {
  if (safeMode()) return;
  // no-cache: brauzer eski nusxani ko'rsatib turmaydi — nashrdan keyingi birinchi ochishdayoq yangisi chiqadi
  const r = await (
    tester ? request('/api/cms?view=live') : fetch('/api/site/cms', { cache: 'no-cache' })
  ).catch(() => null);
  // server yoki tarmoq ishlamasa — ko'rinib turgan (oxirgi yaxshi) nashr qoladi
  if (!r || r.status >= 500) return;
  const v = r.ok ? await r.json().catch(() => null) : r.status === 404 ? EMPTY_PUBLIC : null;
  if (!valid(v)) return;
  if (!tester)
    try {
      if (v.rev) localStorage.setItem(CACHE, JSON.stringify(v));
      else localStorage.removeItem(CACHE);
    } catch {}
  commit({ pub: v });
}
/** Yopiq sinov ko'rinishi hisobdan chiqqanda ekranda qolmasin. */
export function forgetCms() {
  commit({ pub: EMPTY_PUBLIC, draft: null });
  restoreCms();
}

/* ---------- komponentlar uchun ---------- */
/** Joyga qo'yilgan rasm (qo'yilmagan bo'lsa — undefined: koddagi yoki eski rasm ko'rinadi). */
export function useCmsImage(slot: string): LiveImage | undefined {
  return useSyncExternalStore(
    subscribe,
    () => (slot ? images[slot] : undefined),
    () => undefined,
  );
}
export const cmsImage = (slot: string) => images[slot];
/** Kodda oddiy <img> bo'lib qolgan rasmlardan almashtirilgani bormi (bo'lmasa sahifa kuzatilmaydi). */
export const cmsFileImages = () =>
  Object.entries(images)
    .filter(([k]) => k.startsWith('file.'))
    .map(([k, v]) => k + '=' + v.src)
    .join('|');
export const useCmsFiles = () => useSyncExternalStore(subscribe, cmsFileImages, () => '');
const layoutNow = (): LayoutValue | null => {
  if (state.draft && state.draft.layout !== undefined) return state.draft.layout;
  if (safeMode()) return null;
  if (state.custom) return state.custom.spec.layout;
  return state.pub.layers[state.design]?.layout || null;
};
export const useCmsLayout = () =>
  useSyncExternalStore(subscribe, layoutNow, () => null as LayoutValue | null);
/** Hozirgi mavsumiy ko'rinish (mehmonda — ochiq nashrdan, kirganlarda — /api/skin javobidan). */
export const useCmsSeason = () =>
  useSyncExternalStore(
    subscribe,
    () => state.season,
    () => null,
  );
export const useCmsPublic = () =>
  useSyncExternalStore(
    subscribe,
    () => state.pub,
    () => EMPTY_PUBLIC,
  );
/* Sahifalar almashinuvi: yaratilgan dizaynda — uning sozlamasi (o'chirilgan bo'lsa harakatsiz), aks holda avvalgidek. */
const PAGE_MOVE = {
  std: { y: 5, s: 0.16 },
  off: { y: 0, s: 0 },
  min: { y: 3, s: 0.12 },
  normal: { y: 8, s: 0.22 },
  active: { y: 16, s: 0.34 },
};
export function useCmsPageMove() {
  const kind = useSyncExternalStore(
    subscribe,
    () => {
      const m = safeMode() ? null : state.custom?.spec.motion;
      return !m ? 'std' : m.use.includes('page') ? m.level : 'off';
    },
    () => 'std' as const,
  );
  const m = PAGE_MOVE[kind];
  // harakatning o'zi — app/globals.css dagi .page-move (kutubxonasiz: telefonda ~40 KB kam yuklanadi)
  return { '--move-y': m.y + 'px', '--move-s': m.s + 's' } as CSSProperties;
}
export const useCmsDesign = () =>
  useSyncExternalStore(
    subscribe,
    () => state.custom?.id || state.design,
    () => 'asl',
  );
