/* 🔑 10.1: hamma boshqariladigan matnlar ro'yxati (kalit → sahifa, bo'lim, standart matn). ~370 KB — shuning uchun
   faqat serverda va administrator muharririda (kerak bo'lganda) yuklanadi; oddiy foydalanuvchiga tushmaydi. */
import type { Lang } from '../types';
import generated from './texts.generated.json';
import { EXTRA_TEXTS, type TextDef, type TextKind } from './extra-texts';
import { normCms, varsOf } from './runtime';

export type { TextDef } from './extra-texts';
/** sahifa → [o'zbekcha nomi, manzili] */
export const PAGES = generated.pages as unknown as Record<string, [string, string]>;
export const TEXTS: TextDef[] = [...(generated.texts as unknown as TextDef[]), ...EXTRA_TEXTS];
const byKey = new Map(TEXTS.map((x) => [x.key, x]));
export const textDef = (key: string) => byKey.get(key);

const IDX: Record<Lang, 0 | 1 | 2> = { uz: 0, en: 1, ru: 2 };
/** Standart matn shu tilda; tarjimasi bo'lmasa — o'zbekchasi (mavjud zaxira qoidasi). null — tilda ishlatilmaydi. */
export const defaultText = (d: TextDef, lang: Lang) => d.d[IDX[lang]];
export const langsOf = (d: TextDef) => (['uz', 'en', 'ru'] as Lang[]).filter((l) => d.d[IDX[l]]);

export const KIND_TITLE: Record<TextKind, string> = {
  button: 'Tugma',
  label: 'Nom',
  title: 'Sarlavha',
  text: 'Matn',
  placeholder: 'Maydon ichidagi yozuv',
  aria: 'Ekran o‘qigich uchun yozuv',
  alt: 'Rasm tavsifi',
  message: 'Xabar',
  error: 'Xatolik xabari',
  empty: 'Bo‘sh sahifa yozuvi',
};
/** Eng uzun matn (turi bo'yicha) — undan uzuni saqlanmaydi. */
export const MAX_LEN: Record<TextKind, number> = {
  button: 60,
  label: 120,
  title: 160,
  text: 1200,
  placeholder: 160,
  aria: 200,
  alt: 200,
  message: 600,
  error: 600,
  empty: 600,
};
/** Dizaynni buzishi mumkin bo'lgan uzunlik — faqat ogohlantirish. */
export function tooLong(d: TextDef, lang: Lang, value: string) {
  const base = (defaultText(d, lang) || '').length;
  const soft = d.k === 'button' ? 26 : d.k === 'label' ? 34 : d.k === 'title' ? 70 : 0;
  return value.length > Math.max(soft, Math.ceil(base * (base < 40 ? 1.6 : 1.4)) + 6);
}
/** Tushunarli nom: «Bosh sahifa → Salomlashuv: Tugma «Davom etish»». Texnik kalit ko'rsatilmaydi. */
export const textName = (d: TextDef) =>
  `${KIND_TITLE[d.k]} «${short(d.d[0] || d.d[2] || d.d[1] || '')}»${placeOf(d)}`;
/** Bitta bo'limda xuddi shu yozuv bir necha joyda bo'lsa — nechanchisi («2-joy»), aks holda bo'sh. */
export const placeOf = (d: TextDef) => (places.has(d.key) ? ` (${places.get(d.key)}-joy)` : '');
const places = (() => {
  const same = new Map<string, string[]>();
  for (const d of TEXTS) {
    const k = [d.p, d.s, d.k, d.d[0]].join('|');
    same.set(k, [...(same.get(k) || []), d.key]);
  }
  const out = new Map<string, number>();
  for (const l of same.values()) if (l.length > 1) l.forEach((k, i) => out.set(k, i + 1));
  return out;
})();
const short = (s: string) => (s.length > 60 ? s.slice(0, 57) + '…' : s);

/** Shu tilda standart matni bir xil bo'lgan hamma joylar («Barcha bog'langan joylarda»). */
export function linkedKeys(key: string, lang: Lang): string[] {
  const d = textDef(key);
  const base = d && defaultText(d, lang);
  if (!d || !base) return [];
  const n = normCms(base);
  return TEXTS.filter((x) => {
    const y = defaultText(x, lang);
    return !!y && normCms(y) === n;
  }).map((x) => x.key);
}

/** Matnni tekshirish: bo'sh emas, uzunligi joyida, o'zgaruvchilar ({name}, {count}) joyida, begona belgi yo'q. */
export function textProblem(d: TextDef, lang: Lang, value: string): string {
  const v = value.trim();
  if (!v) return 'Matnni yozing.';
  if (v.length > MAX_LEN[d.k]) return `Matn juda uzun: ko‘pi bilan ${MAX_LEN[d.k]} belgi.`;
  const need = varsOf(defaultText(d, lang) || ''),
    have = varsOf(v);
  const lost = need.filter((x) => !have.includes(x));
  if (lost.length)
    return `Matnda ${lost.map((x) => '{' + x + '}').join(', ')} qolishi kerak — uning o‘rniga sayt ism, son yoki sana qo‘yadi.`;
  const alien = have.filter((x) => !need.includes(x));
  if (alien.length)
    return `Bu joyda ${alien.map((x) => '{' + x + '}').join(', ')} o‘zgaruvchisi yo‘q — uni olib tashlang.`;
  return '';
}
/** Boshqaruv va ko'rinmas belgilar olib tashlanadi (HTML esa oddiy matn bo'lib qoladi — bajarilmaydi). */
export const cleanText = (s: string) =>
  s
    .replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\u200C\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g,
      '',
    )
    .replace(/\r\n?/g, '\n')
    .trim();
