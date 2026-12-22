/* 🧩 10.1: saytdagi matnni ko'rsatish. tr(lang, uz, en, ru, kalit, {o'zgaruvchilar}) shu yerdan o'tadi.

   Qiymat tartibi (birinchi topilgani):
     1. muharrirdagi qoralama — faqat administratorning o'z oynasida;
     2. nashr qilingan qiymat (null — «standart matn», eski tahrir ham qo'llanmaydi);
     3. eski mexanizmdagi tahrir (kalitlardan oldin kiritilgan; asl matni bo'yicha topiladi va o'chirilmaydi);
     4. koddagi standart matn.
   O'zgaruvchilar ({name}, {count}) faqat ekranga chiqishda qo'yiladi: bazada va kalitlar ro'yxatida shaxsiy qiymat
   yo'q. Holat brauzerdagi modulda turadi; serverda hech qachon o'zgartirilmaydi (so'rovlar aralashmaydi).

   Tahrirlash rejimida har matn oxiriga ko'rinmas belgi (kalitning raqami) qo'shiladi: administrator bosgan yozuv
   aynan qaysi kalitga tegishli ekani shundan bilinadi — sahifa bo'ylab matn qidirilmaydi. Oddiy foydalanuvchida
   belgilar yo'q. */
import type { Lang } from '../types';

export type Vars = Record<string, string | number | null | undefined>;
/** til → kalit → matn (null — standart matnga qaytarilgan) */
export type TextMap = Partial<Record<Lang, Record<string, string | null>>>;

type State = {
  live: TextMap;
  draft: TextMap | null;
  legacy: Record<string, string>;
  marks: boolean;
};
const state: State = { live: {}, draft: null, legacy: {}, marks: false };
const listeners = new Set<() => void>();
let version = 0;

export const subscribeCms = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
export const cmsVersion = () => version;
export function setCms(p: Partial<State>) {
  if (typeof window === 'undefined') return;
  let changed = false;
  for (const k of Object.keys(p) as (keyof State)[])
    if (JSON.stringify(state[k]) !== JSON.stringify(p[k])) {
      (state as Record<string, unknown>)[k] = p[k];
      changed = true;
    }
  if (!changed) return;
  managed.clear();
  version++;
  listeners.forEach((f) => f());
}

/* Yangi tizim bergan matnlar: eski (sahifani ko'rib chiqadigan) mexanizm ularga tegmaydi — ikki marta
   almashtirilmaydi. */
const managed = new Set<string>();
export const normCms = (s: string) => s.replace(/\s+/g, ' ').trim();
export const isManagedText = (s: string) => managed.has(normCms(s));

export function fill(text: string, vars?: Vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (all, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : all,
  );
}

const pick = (lang: Lang, uz: string, en: string, ru: string) =>
  lang === 'en' ? en : lang === 'ru' ? ru : uz;

export function cmsText(
  lang: Lang,
  uz: string,
  en: string,
  ru: string,
  key?: string,
  vars?: Vars,
): string {
  const base = pick(lang, uz, en, ru);
  if (!key) return fill(base, vars);
  const draft = state.draft?.[lang];
  const value = draft && key in draft ? draft[key] : state.live[lang]?.[key];
  let out: string;
  if (value !== undefined) {
    out = fill(value ?? base, vars);
    if (managed.size < 4000) managed.add(normCms(out));
  } else {
    out = fill(base, vars);
    const old = state.legacy[normCms(out)];
    if (old) out = out.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a: string, b: string) => a + old + b);
  }
  return state.marks && out ? out + mark(key) : out;
}

/* ---------- 🔎 ko'rinmas belgi (faqat tahrirlash rejimida) ---------- */
const EDGE = '\uFEFF',
  ZERO = '\u200C',
  ONE = '\u2060';
const ids: string[] = [];
const idOf = new Map<string, number>();
const MARK = new RegExp(`${EDGE}([${ZERO}${ONE}]+)${EDGE}`, 'g');
export function mark(key: string) {
  let n = idOf.get(key);
  if (n === undefined) {
    n = ids.push(key) - 1;
    idOf.set(key, n);
  }
  return (
    EDGE +
    n
      .toString(2)
      .split('')
      .map((b) => (b === '1' ? ONE : ZERO))
      .join('') +
    EDGE
  );
}
/** Matndagi belgilarga mos kalitlar. */
export function markedKeys(s: string | null | undefined): string[] {
  if (!s || !s.includes(EDGE)) return [];
  const out: string[] = [];
  for (const m of s.matchAll(MARK)) {
    const key =
      ids[parseInt(m[1].replace(new RegExp(ONE, 'g'), '1').replace(new RegExp(ZERO, 'g'), '0'), 2)];
    if (key && !out.includes(key)) out.push(key);
  }
  return out;
}
export const unmark = (s: string) => s.replace(MARK, '');

/** Matndagi o'zgaruvchilar: {name}, {count} … */
export const varsOf = (s: string) =>
  Array.from(new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1])));
