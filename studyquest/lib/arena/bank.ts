/* 📚 Savollar blankasi — nomlangan savollar to'plami. Shaxsiy bo'ladi yoki umumiy kutubxonaga qo'yiladi; kutubxonadagi
   blanka bilan istagan odam o'ynaydi yoki o'yin tashkil etadi. Bu yerda brauzer va server uchun umumiy narsalar;
   to'g'ri javoblar kartada ham, ro'yxatda ham bo'lmaydi (server: lib/server/arena/bank.ts). */
import type { ArenaQuestionInput, ArenaSetCard } from './types';

export const BANK = {
  /** bitta odamdagi blankalar */
  maxSets: 40,
  /** bitta blankadagi savollar */
  maxQ: 50,
  /** kutubxonaga qo'yish uchun kamida shuncha savol (o'yin ham kamida 3 savoldan) */
  minShared: 3,
  titleMax: 80,
  byMax: 20,
  /** bir sahifada */
  page: 24,
  /** bitta odamning rasmlari */
  maxImages: 300,
  /** yuklanadigan fayl (brauzer odatda oldindan kichraytiradi) */
  imageBytes: 4 * 1024 * 1024,
} as const;

/** Blanka yo'nalishi: qidiruvdagi saralash va muqovasiz blankaning bezagi uchun. Nomini egasi o'zi yozadi. */
export const BANK_CATS = [
  'lang',
  'logic',
  'zakovat',
  'exact',
  'nature',
  'history',
  'business',
  'it',
  'fun',
  'other',
] as const;
export type BankCat = (typeof BANK_CATS)[number];
export const isBankCat = (x: unknown): x is BankCat => BANK_CATS.includes(x as BankCat);

/** [uz, en, ru, matn kaliti] va muqovasiz blanka belgisi (public/art/<art>.svg) hamda rang burchagi (hue). */
export const BANK_CAT: Record<
  BankCat,
  { name: [string, string, string, string]; art: string; hue: number }
> = {
  lang: { name: ['Tillar', 'Languages', 'Языки', 'arena.cat-lang.label'], art: 'chat', hue: 210 },
  logic: { name: ['Mantiq', 'Logic', 'Логика', 'arena.cat-logic.label'], art: 'puzzle', hue: 265 },
  zakovat: {
    name: ['Zakovat', 'Trivia', 'Заковат', 'arena.cat-zakovat.label'],
    art: 'bulb',
    hue: 45,
  },
  exact: {
    name: ['Aniq fanlar', 'Maths & physics', 'Точные науки', 'arena.cat-exact.label'],
    art: 'abacus',
    hue: 190,
  },
  nature: {
    name: [
      'Tabiat va biologiya',
      'Nature & biology',
      'Природа и биология',
      'arena.cat-nature.label',
    ],
    art: 'flask',
    hue: 145,
  },
  history: {
    name: [
      'Tarix va geografiya',
      'History & geography',
      'История и география',
      'arena.cat-history.label',
    ],
    art: 'globe',
    hue: 25,
  },
  business: {
    name: ['Biznes va iqtisod', 'Business', 'Бизнес и экономика', 'arena.cat-business.label'],
    art: 'briefcase',
    hue: 165,
  },
  it: {
    name: ['IT va texnologiya', 'Tech', 'ИТ и технологии', 'arena.cat-it.label'],
    art: 'web',
    hue: 230,
  },
  fun: {
    name: ['Qiziqarli', 'Just for fun', 'Для души', 'arena.cat-fun.label'],
    art: 'clapper',
    hue: 330,
  },
  other: {
    name: ['Boshqa', 'Other', 'Другое', 'arena.cat-other.label'],
    art: 'question',
    hue: 290,
  },
};

export const SET_ID = /^s[a-f0-9]{12}$/;
/** Rasm kaliti: tasodifiy, taxmin qilib bo'lmaydi; server baribir kirgan odamga beradi. */
export const ARENA_IMG = /^[A-Za-z0-9_-]{20,40}$/;
export const arenaImg = (key: string) => '/api/arena/rasm/' + key;

/** Kutubxona ro'yxati (GET /api/arena?bank=…). */
export type BankWho = 'all' | 'mine' | 'hidden';
export type BankList = {
  items: ArenaSetCard[];
  total: number;
  more: boolean;
  /** umumiy kutubxona yoqilgan: blankani ulashish va rasm yuklash mumkin */
  share: boolean;
  /** blankani yashira oladi (administrator yoki moderator) */
  mod: boolean;
  mine: number;
};
/** Bitta blanka sahifasi: savollardan namuna (javobsiz). Savollarning o'zi — faqat egasiga (?set=). */
export type BankSet = {
  set: ArenaSetCard;
  sample: string[];
  share: boolean;
  mod: boolean;
};
/** Tahrirlash uchun to'liq blanka. */
export type BankDraft = {
  id: string;
  title: string;
  cat: BankCat;
  cover?: string;
  shared: boolean;
  by: string;
  hidden?: string;
  qs: ArenaQuestionInput[];
  /** muallif yoki uni tekshirayotgan moderator */
  mine: boolean;
};
