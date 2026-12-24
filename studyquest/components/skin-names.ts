import { DEFAULT_SKIN, skinName, skinOf } from '@/lib/skins';
import type { Lang } from '@/lib/types';
import type { SkinView } from './skin';

/* 🎨 Dizayn nomi va uni saqlash mumkinligi — sozlamalar va ko'rib chiqish paneli uchun umumiy. */
export const saveable = (v: SkinView, key: string) =>
  key === DEFAULT_SKIN || v.open || !!v.designs?.some((d) => d.id === key);
export const nameOf = (v: SkinView, key: string, lang: Lang) => {
  const def = skinOf(key);
  return def ? skinName(def, lang) : v.designs?.find((d) => d.id === key)?.name || '';
};
export const skinsShown = (v: SkinView | null): v is SkinView =>
  !!v?.module && (v.open || v.staff || !!v.designs?.length || !!v.season);
