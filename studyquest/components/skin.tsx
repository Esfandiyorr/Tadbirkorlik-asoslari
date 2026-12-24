'use client';
import { previewing } from './cms/preview-gate';
import { useCallback, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { takeEarly as takeEarlyData } from './early-data';
import { useApp } from './provider';
import { PREMIUM_CHANGED } from './premium-event';
import { DEFAULT_SKIN, skinOf } from '@/lib/skins';
import type { Illustration } from '@/lib/illustrations';
import { themeVars } from '@/lib/cms/theme';
import {
  THEME_ID,
  type DesignCard,
  type PublicCms,
  type Season,
  type ShownDesign,
} from '@/lib/cms/types';
import { safeMode, setCmsDesign, useCmsPublic } from './cms/live';

/* 🎨 Tanlangan dizayn brauzerda. Dizayn faqat server tasdiqlagach qo'yiladi (/api/skin): localStorage, cookie yoki
   manzil o'zi hech narsa bermaydi. Hisob almashsa yoki chiqilsa — darhol asl dizayn (oldingi hisob ko'rinishi
   yangi hisobda bir lahza ham chiqmaydi). Server javob bermasa — asl dizaynda ishlash davom etadi, saqlangan tanlov
   o'chirilmaydi va «obuna tugadi» degan yolg'on xabar chiqmaydi. Huquq obuna tugash vaqtida, sahifaga qaytilganda va
   internet tiklanganda qayta tekshiriladi. Dizayn almashganda sahifa qayta yuklanmaydi: ochiq dars, slayd, vaqt,
   javoblar va buyurtmalar joyida qoladi (faqat html[data-skin] va bosh sahifa ko'rinishi almashadi).
   Bosh sahifa rasmi (07): tanlov serverda hisobga yoziladi. Internet bo'lmasa — shu qurilmada vaqtincha
   (localStorage, kalitida hisob id) saqlanadi va internet qaytganda aynan o'sha hisob uchun serverga yuboriladi;
   boshqa hisobga kirilganda oldingi hisobning tanlovi o'qilmaydi. */

export type SkinView = {
  v: number;
  /** javob qaysi hisobniki (oldindan yuborilgan so'rov shu bilan tekshiriladi) */
  uid?: string;
  module: boolean;
  open: boolean;
  /** administrator Premium dizaynlarni hammaga (Premiumsiz) ochgan */
  free: boolean;
  premium: { active: boolean; until: number };
  staff: boolean;
  skins: string[];
  choice: string;
  skin: string;
  hero: string | null;
  hint: boolean;
  art: { items: Illustration[]; hero: Record<string, string> } | null;
  /** 10.3: administrator yaratgan, shu foydalanuvchiga ochiq dizaynlar */
  designs?: DesignCard[];
  /** hozir ko'rsatiladigan yaratilgan dizayn (skin — uning asosi) */
  design?: ShownDesign | null;
  season?: (Omit<Season, 'theme'> & { on: boolean }) | null;
  renew?: true;
  /** qayta yoqish mumkin bo'lgan dizayn */
  renewId?: string;
  config?: {
    mode: 'off' | 'pilot' | 'all';
    groups: string[];
    access: 'premium' | 'all';
    default: string;
    defaultAt: number;
    at: number;
    by: string;
  };
};
type Store = {
  uid: string;
  view: SkinView | null;
  /** «Ko'rib chiqish» — faqat shu oynada, hech narsa yozilmaydi */
  preview: string | null;
  /** ko'rib chiqilayotgan yaratilgan dizaynning sozlamasi (server bergan) */
  previewDesign: ShownDesign | null;
  /** tanlangan rasm (saqlanguncha shu yerda) */
  hero: string | null;
  failed: boolean;
  /** shu hisob uchun javob keldi (yoki kelmasligi aniq bo'ldi) */
  ready: boolean;
  /** javob kutish muddati o'tdi — qobiq asl dizaynda ochiladi (javob kelsa, keyin almashadi) */
  late: boolean;
};
let store: Store = {
  uid: '',
  view: null,
  preview: null,
  previewDesign: null,
  hero: null,
  failed: false,
  ready: false,
  late: false,
};
let seq = 0;
const listeners = new Set<() => void>();
const set = (p: Partial<Store>) => {
  store = { ...store, ...p };
  listeners.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const snapshot = () => store;
const server = () => store;

const SKIN_RELOAD = 'sq-skin-reload';
/* 07: qobiq dizayn javobini shuncha kutadi (yuklanish ekranida). Aks holda sahifa avval asl ko'rinishda chizilib,
   keyin Daftar'ga sakraydi (CLS ≈ 0,57). Server sekin bo'lsa — kutmasdan asl dizaynda ochiladi. */
const SKIN_WAIT_MS = 1500;
/* Sahifa ochilishi bilan /api/skin so'rovi hisob ma'lumoti bilan parallel ketadi (ketma-ket bitta aylanish tejaladi).
   Javob faqat o'sha hisobniki bo'lsa (uid) yoki modul butunlay yopiq bo'lsa ishlatiladi; aks holda odatiy so'rov. */
let early: Promise<Response | null> | null = null;
function prefetchSkin() {
  if (early || typeof fetch !== 'function') return;
  early =
    takeEarlyData('skin') ||
    fetch('/api/skin', { credentials: 'same-origin', cache: 'no-store' }).catch(() => null);
}
// brauzerda modul yuklanishi bilan (React effektlarini kutmasdan) — hisob so'rovidan ham oldinroq ketadi.
// Muharrirning namuna oynasida emas: oyna ochilayotganda o'zgartirilgan rang o'rniga eski javob qolib ketardi
if (typeof window !== 'undefined' && !previewing) prefetchSkin();
async function takeEarly(uid: string): Promise<Response | null> {
  const e = early;
  early = null;
  const r = e ? await e : null;
  if (!r) return null;
  const v = (await r
    .clone()
    .json()
    .catch(() => null)) as { uid?: string; code?: string } | null;
  if (r.ok && v?.uid === uid) return r;
  if (r.status === 404 && v?.code === 'MODULE_DISABLED') return r;
  return null;
}
/* Internetsiz tanlangan rasm: faqat shu hisob uchun, server tasdiqlagach o'chiriladi. */
const pendingKey = (uid: string) => 'sq-home-art:' + uid;
function readPending(uid: string): string | null {
  try {
    const raw = JSON.parse(localStorage.getItem(pendingKey(uid)) || 'null') as {
      hero?: unknown;
    } | null;
    return typeof raw?.hero === 'string' ? raw.hero : null;
  } catch {
    return null;
  }
}
function writePending(uid: string, hero: string | null) {
  try {
    if (hero) localStorage.setItem(pendingKey(uid), JSON.stringify({ hero, at: Date.now() }));
    else localStorage.removeItem(pendingKey(uid));
  } catch {
    /* xususiy oyna — faqat shu sahifada qoladi */
  }
}
export class OfflineSaved extends Error {}
/** Hozir ko'rsatiladigan yaratilgan dizayn (ko'rib chiqish ustun); tayyor dizaynda — null. */
export const shownDesign = (s: Store): ShownDesign | null =>
  safeMode()
    ? null
    : s.preview
      ? s.previewDesign?.id === s.preview
        ? s.previewDesign
        : null
      : s.view?.design || null;
/** Sahifa tuzilishi (asl yoki daftar): yaratilgan dizaynda — uning asosi. */
export const shownSkin = (s: Store) =>
  safeMode()
    ? DEFAULT_SKIN
    : shownDesign(s)?.spec.base ||
      (s.preview && !THEME_ID.test(s.preview) ? s.preview : s.view?.skin) ||
      DEFAULT_SKIN;
/* Yaratilgan dizayn: html[data-design] va tekshirilgan CSS o'zgaruvchilari (lib/cms/theme.ts). Uslublar —
   app/cms-theme.css da; bazadan CSS yoki kod kelmaydi. */
const STYLE = 'cms-theme-vars';
let styled = '';
function paint(d: ShownDesign | null) {
  const root = document.documentElement;
  let el = document.getElementById(STYLE);
  if (!d) {
    delete root.dataset.design;
    delete root.dataset.motion;
    delete root.dataset.motionUse;
    el?.remove();
    styled = '';
    return;
  }
  const css = (dark: boolean) =>
    Object.entries(themeVars(d.spec, dark))
      .map(([k, v]) => k + ':' + v)
      .join(';');
  const text = `:root[data-design]{${css(false)}}:root.dark[data-design]{${css(true)}}`;
  if (text !== styled || !el) {
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE;
      document.head.appendChild(el);
    }
    el.textContent = text;
    styled = text;
  }
  root.dataset.design = d.id;
  root.dataset.motion = d.spec.motion.level;
  root.dataset.motionUse = d.spec.motion.use.join(' ');
}
type GuestSeason = PublicCms['season'];
const guestDesign = (x: GuestSeason): ShownDesign | null =>
  x?.theme && x.mode === 'default' && !safeMode()
    ? {
        id: x.theme.id,
        n: x.theme.n,
        name: x.theme.name,
        spec: x.theme.spec,
        layer: x.layer || null,
      }
    : null;
const apply = (s: Store | null, guest?: GuestSeason) => {
  const root = document.documentElement;
  const design = s ? shownDesign(s) : guestDesign(guest);
  const skin = s ? shownSkin(s) : design?.spec.base || DEFAULT_SKIN;
  if (skin === DEFAULT_SKIN || !skinOf(skin)) delete root.dataset.skin;
  else root.dataset.skin = skin;
  paint(design);
  setCmsDesign({ design: design?.id || skin, custom: design, season: s?.view?.season || null });
};

/** Faqat ko'rsatiladigan dizayn kaliti. Qobiq, bosh sahifa va mavzu kartalari shu bilan: ular dizayn haqiqatan
    almashgandagina qayta chiziladi (holat yuklanganda yoki «ready» o'zgarganda emas). Aks holda qo'shimcha chizish
    arenaning eski havola effektini ikki marta ishga tushirib, talabani arena bosh sahifasiga qaytarardi. */
export function useShownSkin() {
  const { data, legacy } = useApp();
  const uid = data?.user?.id || legacy?.id || '';
  return useSyncExternalStore(
    subscribe,
    () => (uid && store.uid === uid ? shownSkin(store) : DEFAULT_SKIN),
    () => DEFAULT_SKIN,
  );
}

const NO_ART: Illustration[] = [];
/** Ko'rsatilayotgan dizaynning faol rasmlari (mavzu muqovalari uchun). Faqat ro'yxat o'zgarganda qayta chiziladi. */
/** Qobiqni chizish mumkinmi: hisob yo'q, dizayn javobi keldi yoki kutish muddati o'tdi. */
export function useSkinSettled() {
  const { data, legacy } = useApp();
  const uid = data?.user?.id || legacy?.id || '';
  return useSyncExternalStore(
    subscribe,
    () => !uid || (store.uid === uid && (store.ready || store.late)),
    () => true,
  );
}

export function useSkinArt() {
  const { data, legacy } = useApp();
  const uid = data?.user?.id || legacy?.id || '';
  return useSyncExternalStore(
    subscribe,
    () =>
      uid && store.uid === uid && shownSkin(store) !== DEFAULT_SKIN
        ? store.view?.art?.items || NO_ART
        : NO_ART,
    () => NO_ART,
  );
}

export function useSkin() {
  const s = useSyncExternalStore(subscribe, snapshot, server);
  const { data, legacy, request } = useApp();
  const uid = data?.user?.id || legacy?.id || '';
  const mine = s.uid === uid && !!uid;
  const view = mine ? s.view : null;
  const skin = mine ? shownSkin(s) : DEFAULT_SKIN;
  /** Yaratilgan dizaynni ko'rib chiqish: sozlamasi serverdan olinadi (ochiqligi o'sha yerda tekshiriladi). */
  const setPreview = async (key: string | null) => {
    if (!mine) return;
    if (!key || !THEME_ID.test(key)) return set({ preview: key, previewDesign: null });
    if (store.view?.design?.id === key)
      return set({ preview: key, previewDesign: store.view.design });
    const r = await request('/api/skin?design=' + encodeURIComponent(key));
    const v = (await r.json().catch(() => null)) as (ShownDesign & { error?: string }) | null;
    if (!r.ok || !v?.spec) throw new Error(v?.error || 'Dizayn ochilmadi. Qayta urinib ko‘ring.');
    if (store.uid === uid) set({ preview: key, previewDesign: v });
  };
  /** Mavsumiy ko'rinishni yoqish/o'chirish — faqat o'zi uchun; shaxsiy dizayn tanlovi saqlanib qoladi. */
  const setSeason = async (id: string, on: boolean) => {
    const r = await request('/api/skin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ season: { id, on } }),
    });
    const v = (await r.json().catch(() => null)) as (SkinView & { error?: string }) | null;
    if (!r.ok || !v || typeof v.skin !== 'string') throw new Error(v?.error || 'Saqlanmadi');
    if (store.uid === uid) set({ view: v, preview: null, previewDesign: null });
  };
  const save = useCallback(
    async (key: string, hero?: string | null) => {
      const r = await request('/api/skin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hero === undefined ? { skin: key } : { skin: key, hero }),
      });
      const v = (await r.json().catch(() => null)) as (SkinView & { error?: string }) | null;
      if (!r.ok || !v || typeof v.skin !== 'string') throw new Error(v?.error || 'Saqlanmadi');
      if (store.uid === uid)
        set({
          view: v,
          preview: null,
          previewDesign: null,
          hero: readPending(uid) || v.hero,
          failed: false,
        });
      return v;
    },
    [request, uid],
  );
  /** Bosh sahifa rasmi: darhol ko'rinadi, keyin serverga yoziladi. Internet yo'q — OfflineSaved (qurilmada
      kutadi); server rad etsa — oldingi rasm qaytadi va xabar chiqadi. */
  const saveHero = useCallback(
    async (hero: string) => {
      if (store.uid !== uid || !uid) return;
      const before = store.hero;
      // birinchi almashtirish «suring» ko'rsatmasini ham yopadi — bitta so'rovda (javoblar bir-birini bosib ketmaydi)
      const hint = !!store.view?.hint;
      set(hint && store.view ? { hero, view: { ...store.view, hint: false } } : { hero });
      let r: Response;
      try {
        r = await request('/api/skin', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(hint ? { hero, hint: true } : { hero }),
        });
      } catch {
        writePending(uid, hero);
        throw new OfflineSaved();
      }
      if (r.status >= 500) {
        writePending(uid, hero);
        throw new OfflineSaved();
      }
      const v = (await r.json().catch(() => null)) as (SkinView & { error?: string }) | null;
      if (!r.ok || !v || typeof v.skin !== 'string') {
        if (store.uid === uid) set({ hero: before });
        throw new Error(v?.error || 'Rasm saqlanmadi. Qayta urinib ko‘ring.');
      }
      writePending(uid, null);
      if (store.uid === uid) set({ view: v, hero: v.hero });
    },
    [request, uid],
  );
  /** «Rasmni bosib turib suring» ko'rsatmasi — bir marta (hisobga yoziladi; internet bo'lmasa keyingi safar). */
  const dismissHint = useCallback(async () => {
    if (store.uid !== uid || !store.view?.hint) return;
    set({ view: { ...store.view, hint: false } });
    await request('/api/skin', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hint: true }),
    }).catch(() => null);
  }, [request, uid]);
  return {
    view,
    skin,
    def: skinOf(skin),
    ready: mine && s.ready,
    preview: mine ? s.preview : null,
    hero: mine ? s.hero : null,
    setPreview,
    setSeason,
    setHero: (hero: string | null) => mine && set({ hero }),
    saveHero,
    dismissHint,
    /** holatni serverdan qayta o'qish (masalan, administrator sozlamani o'zgartirgach) */
    reload: () => window.dispatchEvent(new Event(SKIN_RELOAD)),
    save,
  };
}

/** Bir marta (Shell ichida): holatni o'qiydi, html[data-skin] ni qo'yadi, huquqni vaqtida qayta tekshiradi. */
export function SkinLayer() {
  const { data, legacy, request } = useApp();
  const uid = data?.user?.id || legacy?.id || '';
  const s = useSyncExternalStore(subscribe, snapshot, server);
  // mehmon: faqat hammaga (yoki mehmonlarga) rejalashtirilgan mavsumiy ko'rinish
  const guest = useCmsPublic().season;
  const load = useCallback(async () => {
    const id = ++seq;
    if (!uid) return;
    // server yoki tarmoq ishlamasa: avval tasdiqlangan holat muddati tugaguncha qoladi, bo'lmasa — asl dizayn
    const down = () => {
      if (id !== seq || store.uid !== uid) return;
      const v = store.view;
      set({
        failed: true,
        ready: true,
        view: v && (!v.premium.until || v.premium.until > Date.now()) ? v : null,
      });
    };
    try {
      const r = (await takeEarly(uid)) || (await request('/api/skin'));
      if (r.status >= 500) return down();
      const v = r.ok ? ((await r.json().catch(() => null)) as SkinView | null) : null;
      if (id !== seq || store.uid !== uid) return;
      // modul yopiq (404), kirilmagan (401) yoki kutilmagan javob — asl dizayn, xabarsiz
      if (!v || typeof v.skin !== 'string') return set({ view: null, failed: false, ready: true });
      // internetsiz tanlangan rasm — endi shu hisob uchun serverga yoziladi
      const pending = readPending(uid);
      let synced = v;
      if (pending && pending !== v.hero) {
        const p = await request('/api/skin', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hero: pending }),
        }).catch(() => null);
        const nv = p?.ok ? ((await p.json().catch(() => null)) as SkinView | null) : null;
        if (nv && typeof nv.skin === 'string') synced = nv;
        // server rad etdi (rasm yashirilgan yoki dizayn yopilgan) — qurilmadagi tanlov tashlanadi
        if (nv || (p && p.status < 500)) writePending(uid, null);
        if (id !== seq || store.uid !== uid) return;
      } else if (pending) writePending(uid, null);
      const left = readPending(uid);
      set({
        view: synced,
        hero: left || synced.hero,
        failed: false,
        ready: true,
        preview: v.module ? store.preview : null,
        previewDesign: v.module ? store.previewDesign : null,
      });
    } catch {
      down();
    }
  }, [uid, request]);
  // hisob almashdi yoki chiqdi — chizishdan oldin asl dizayn
  useLayoutEffect(() => {
    if (store.uid !== uid) {
      seq++;
      set({
        uid,
        view: null,
        preview: null,
        previewDesign: null,
        hero: null,
        failed: false,
        ready: false,
        late: false,
      });
    }
    apply(null);
    if (!uid) return;
    const t = setTimeout(
      () => store.uid === uid && !store.ready && set({ late: true }),
      SKIN_WAIT_MS,
    );
    return () => clearTimeout(t);
  }, [uid]);
  useLayoutEffect(() => {
    if (s.uid === uid) apply(uid ? s : null, guest);
  }, [s, uid, guest]);
  // kuchsiz qurilma yoki «trafikni tejash»: bezak animatsiyalari o'chadi (app/skins.css, :root[data-lite])
  useEffect(() => {
    const n = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    if ((n.deviceMemory || 8) <= 2 || (n.hardwareConcurrency || 8) <= 2 || n.connection?.saveData)
      document.documentElement.dataset.lite = '1';
  }, []);
  useEffect(() => {
    void load();
    const again = () => void load();
    const visible = () => document.visibilityState === 'visible' && again();
    window.addEventListener('online', again);
    window.addEventListener(PREMIUM_CHANGED, again);
    window.addEventListener(SKIN_RELOAD, again);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.removeEventListener('online', again);
      window.removeEventListener(PREMIUM_CHANGED, again);
      window.removeEventListener(SKIN_RELOAD, again);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [load]);
  // obuna tugash vaqtida — qayta tekshirish (server vaqti bo'yicha; brauzer soati huquq bermaydi)
  const until = s.uid === uid ? s.view?.premium.until || 0 : 0;
  useEffect(() => {
    if (!until) return;
    const wait = until - Date.now() + 1500;
    const t = setTimeout(() => void load(), Math.min(Math.max(wait, 1000), 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [until, load]);
  useEffect(() => () => apply(null), []);
  return null;
}
