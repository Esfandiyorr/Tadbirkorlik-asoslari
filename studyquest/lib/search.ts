/* 🔎 13: bitta aqlli qidiruv — server ham, brauzer ham ishlatadigan turlar (server qismi — lib/server/search.ts,
   moslik hisobi — lib/search-match.ts). */
import type { Lang } from './types';

/** Natija turlari (filtr tartibida). */
export const SEARCH_KINDS = [
  'course',
  'lesson',
  'test',
  'book',
  'guide',
  'service',
  'grant',
  'news',
  'help',
  'page',
] as const;
export type SearchKind = (typeof SEARCH_KINDS)[number];
/** Foydalanish holati: open — ochsa bo'ladi, started/done — boshlagan yoki tugatgan, locked — hali ochiq emas. */
export const SEARCH_STATES = ['open', 'started', 'done', 'locked'] as const;
export type SearchState = (typeof SEARCH_STATES)[number];
/** Nega yopiq: kirish, kursga qo'shilish, to'lov/ruxsat, o'qituvchi ochishi, obuna kerak yoki hali tayyor emas. */
export type SearchWhy = 'signed' | 'join' | 'paid' | 'closed' | 'premium' | 'soon';
export const SEARCH_LANGS = ['uz', 'en', 'ru'] as const;

export const SEARCH_MAX = 80;
export const SEARCH_PAGE = 8;

export type Mark = [start: number, end: number];
export type SearchHit = {
  id: string;
  kind: SearchKind;
  title: string;
  marks?: Mark[];
  /** qaysi kursdan (mavzu, test) yoki muallifi (kitob) */
  from?: string;
  /** mavzu raqami */
  topic?: number;
  state: SearchState;
  why?: SearchWhy;
  /** xizmat narxi — har so'rovda bazadagi hozirgi qiymat */
  price?: string;
  /** topilgan matn parchasi (faqat shu odamga ochiq matndan) */
  text?: string;
  textMarks?: Mark[];
  /** parcha turgan slayd (1 dan) */
  slide?: number;
  /** ochiladigan joy: #... yoki /about?lang=... */
  href: string;
  /** dars: ochishdan oldin yozilish kerak bo'lgan kurs */
  join?: string;
};
export type SearchAnswer = {
  hits: SearchHit[];
  /** filtrdan o'tgan hamma natijalar soni */
  total: number;
  more: boolean;
  /** har filtr qiymati bo'yicha son (boshqa filtrlar hisobga olingan) */
  kinds: Partial<Record<SearchKind, number>>;
  langs: Partial<Record<Lang, number>>;
  states: Partial<Record<SearchState, number>>;
  /** ma'lumoti olinmagan turlar (0 deb ko'rsatilmaydi) */
  failed?: SearchKind[];
};
export type SearchFilters = { kind?: SearchKind; lang?: Lang; state?: SearchState };
export type SearchQuery = SearchFilters & { q: string; ui: Lang; from?: number };
