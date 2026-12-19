'use client';
import { useCallback, useEffect, useLayoutEffect, useSyncExternalStore } from 'react';
import { useApp } from './provider';
import { PREMIUM_CHANGED } from './premium-subscribe';
import { DEFAULT_SKIN, skinOf } from '@/lib/skins';

/* 🎨 Tanlangan dizayn brauzerda. Dizayn faqat server tasdiqlagach qo'yiladi (/api/skin): localStorage, cookie yoki
   manzil o'zi hech narsa bermaydi. Hisob almashsa yoki chiqilsa — darhol asl dizayn (oldingi hisob ko'rinishi
   yangi hisobda bir lahza ham chiqmaydi). Server javob bermasa — asl dizaynda ishlash davom etadi, saqlangan tanlov
   o'chirilmaydi va «obuna tugadi» degan yolg'on xabar chiqmaydi. Huquq obuna tugash vaqtida, sahifaga qaytilganda va
   internet tiklanganda qayta tekshiriladi. Dizayn almashganda sahifa qayta yuklanmaydi: ochiq dars, slayd, vaqt,
   javoblar va buyurtmalar joyida qoladi (faqat html[data-skin] va bosh sahifa ko'rinishi almashadi). */

export type SkinView = {
  v: number;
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
  renew?: true;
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
  /** tanlangan rasm (saqlanguncha shu yerda) */
  hero: string | null;
  failed: boolean;
  /** shu hisob uchun javob keldi (yoki kelmasligi aniq bo'ldi) */
  ready: boolean;
};
let store: Store = { uid: '', view: null, preview: null, hero: null, failed: false, ready: false };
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
/** Hozir ko'rsatiladigan dizayn (ko'rib chiqish ustun). */
export const shownSkin = (s: Store) => s.preview || s.view?.skin || DEFAULT_SKIN;
const apply = (skin: string) => {
  const root = document.documentElement;
  if (skin === DEFAULT_SKIN || !skinOf(skin)) delete root.dataset.skin;
  else root.dataset.skin = skin;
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

export function useSkin() {
  const s = useSyncExternalStore(subscribe, snapshot, server);
  const { data, legacy, request } = useApp();
  const uid = data?.user?.id || legacy?.id || '';
  const mine = s.uid === uid && !!uid;
  const view = mine ? s.view : null;
  const skin = mine ? shownSkin(s) : DEFAULT_SKIN;
  const save = useCallback(
    async (key: string, hero?: string | null) => {
      const r = await request('/api/skin', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hero === undefined ? { skin: key } : { skin: key, hero }),
      });
      const v = (await r.json().catch(() => null)) as (SkinView & { error?: string }) | null;
      if (!r.ok || !v || typeof v.skin !== 'string') throw new Error(v?.error || 'Saqlanmadi');
      if (store.uid === uid) set({ view: v, preview: null, hero: v.hero, failed: false });
      return v;
    },
    [request, uid],
  );
  return {
    view,
    skin,
    def: skinOf(skin),
    ready: mine && s.ready,
    preview: mine ? s.preview : null,
    hero: mine ? s.hero : null,
    setPreview: (key: string | null) => mine && set({ preview: key }),
    setHero: (hero: string | null) => mine && set({ hero }),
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
      const r = await request('/api/skin');
      if (r.status >= 500) return down();
      const v = r.ok ? ((await r.json().catch(() => null)) as SkinView | null) : null;
      if (id !== seq || store.uid !== uid) return;
      // modul yopiq (404), kirilmagan (401) yoki kutilmagan javob — asl dizayn, xabarsiz
      if (!v || typeof v.skin !== 'string') return set({ view: null, failed: false, ready: true });
      set({
        view: v,
        hero: v.hero,
        failed: false,
        ready: true,
        preview: v.module ? store.preview : null,
      });
    } catch {
      down();
    }
  }, [uid, request]);
  // hisob almashdi yoki chiqdi — chizishdan oldin asl dizayn
  useLayoutEffect(() => {
    if (store.uid !== uid) {
      seq++;
      set({ uid, view: null, preview: null, hero: null, failed: false, ready: false });
    }
    apply(DEFAULT_SKIN);
  }, [uid]);
  useLayoutEffect(() => {
    if (s.uid === uid) apply(uid ? shownSkin(s) : DEFAULT_SKIN);
  }, [s, uid]);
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
  useEffect(() => () => apply(DEFAULT_SKIN), []);
  return null;
}
