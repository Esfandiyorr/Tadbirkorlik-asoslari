/* 🏟 09: Arena — brauzer va server uchun umumiy turlar (server: lib/server/arena/engine.ts). */
import type { BankCat } from './bank';
import type { ArenaMode, ArenaShow, ArenaStatus } from './core';
import type { ArenaStats } from './level';

/** Brend belgisi (SVG yo'li). Rastr rasm yoki nom yozilgan belgi ishlatilmaydi — javobni oshkor qiladi. */
export type ArenaLogo = { d: string; hex: string; vb?: string };

export type ArenaQuestionView = {
  i: number;
  q: string;
  a: string[];
  logo?: ArenaLogo;
  /** savol yonidagi rasm kaliti (lib/arena/bank.ts: arenaImg) */
  img?: string;
  /** kurs mavzusi (savol mavzu testidan olingan bo'lsa) */
  topic?: { t: string; n: number; title: string };
};
/** Savol yopilgandan keyin (o'qituvchi sozlamasiga ko'ra): to'g'ri javob, izoh, guruh natijasi, eng ko'p xato. */
export type ArenaReview = {
  c: number;
  e?: string;
  /** to'g'ri javob berganlar ulushi (javob berganlar orasida), % */
  pct: number;
  /** har variantni nechta kishi tanladi */
  counts: number[];
  answered: number;
  /** eng ko'p tanlangan noto'g'ri variant */
  common: number | null;
};
export type ArenaTeamView = {
  key: string;
  members: number;
  /** yakuniy (yoki joriy) natija: raundlar o'rtachasi, % */
  avg: number;
  place: number;
  /** oxirgi yopilgan raund natijasi, % */
  last: number | null;
  rounds: number;
};
export type ArenaTop = {
  nick: string;
  points: number;
  correct: number;
  place: number;
  me?: boolean;
};
export type ArenaResultItem = {
  i: number;
  q: string;
  a: string[];
  c: number;
  e?: string;
  choice: number | null;
  ok: boolean;
  logo?: ArenaLogo;
  img?: string;
  topic?: { t: string; n: number; title: string };
};
/** Shaxsiy yakuniy natija va qaytarish kerak bo'lgan mavzular. */
export type ArenaResult = {
  points: number;
  correct: number;
  total: number;
  place: number | null;
  /** rasmiy xonada Arena baliga qo'shildi */
  counted: boolean;
  items: ArenaResultItem[];
  review: { t: string; n: number; title: string; wrong: number }[];
};

export type ArenaRoomView = {
  id: string;
  code: string;
  title: string;
  mode: ArenaMode;
  show: ArenaShow;
  status: ArenaStatus;
  official: boolean;
  role: 'host' | 'player' | 'viewer';
  /** tashkilotchi o'zi ham o'ynaydi (ballsiz xona) */
  play?: boolean;
  /** bir kishilik o'yin: kod yo'q, boshqa odam qo'shilmaydi */
  solo?: boolean;
  total: number;
  qi: number;
  perQ: number;
  /** joriy savol tugashiga qolgan vaqt (server hisobi), ms; savol ochiq bo'lmasa — 0 */
  endsIn: number;
  /** joriy savol ochiq (javob qabul qilinadi) */
  open: boolean;
  question: ArenaQuestionView | null;
  review: ArenaReview | null;
  players: number;
  /** kutish xonasida va o'qituvchiga: taxalluslar (ism-familiya, telefon, e-pochta emas) */
  nicks?: string[];
  /** o'qituvchiga: joriy savolga javob berganlar soni */
  answeredNow?: number;
  groups?: string[];
  me: {
    nick: string;
    team?: string;
    /** ball faqat natija ko'rsatiladigan paytda */
    points: number | null;
    correct: number | null;
    /** joriy savolga server qabul qilgan javob */
    answer: { choice: number; ok?: boolean } | null;
  } | null;
  teams?: ArenaTeamView[];
  top?: ArenaTop[];
  result?: ArenaResult;
  ver: string;
};

export type ArenaRoomCard = {
  id: string;
  code: string;
  title: string;
  mode: ArenaMode;
  status: ArenaStatus;
  at: number;
  players?: number;
  solo?: boolean;
  /** Faol xonani shu odam ochgan. */
  own?: boolean;
  mine?: { points: number; correct: number; total: number };
};
/** Blanka kartasi: to'g'ri javob ham, egasining ichki id si ham yo'q. */
export type ArenaSetCard = {
  id: string;
  title: string;
  cat: BankCat;
  n: number;
  at: number;
  cover?: string;
  /** muallif ko'rsatgan nom (taxallus) */
  by: string;
  /** o'qituvchi yoki administrator tuzgan */
  staff?: boolean;
  /** UniStay tayyorlagan */
  ready?: boolean;
  mine?: boolean;
  shared: boolean;
  /** yashirilgan: sababi (faqat egasi va moderator ko'radi) */
  hidden?: string;
  /** shu blanka bilan necha marta o'yin ochilgan */
  uses?: number;
};
/** Blankadagi savol (tahrirlashda va saqlashda). */
export type ArenaQuestionInput = { q: string; a: string[]; c: number; e?: string; img?: string };
export type ArenaTopicChoice = { t: string; n: number; title: string; count: number };

/** GET /api/arena */
export type ArenaHome = {
  open: boolean;
  /** xona ochish mumkin: o'qituvchi/administrator — rasmiy, talaba — ballsiz */
  canHost: boolean;
  official: boolean;
  /** Arena bali (rasmiy xonalardan), XP va bahodan alohida */
  points: number;
  active: ArenaRoomCard[];
  hosted: ArenaRoomCard[];
  recent: ArenaRoomCard[];
  review: { t: string; n: number; title: string; wrong: number }[];
  topics: ArenaTopicChoice[];
  /** o'z blankalarim */
  sets: ArenaSetCard[];
  /** kutubxonadan bir nechtasi (bosh sahifadagi qator) */
  bank: ArenaSetCard[];
  stats: ArenaStats | null;
};

export type ArenaReport = {
  id: string;
  title: string;
  mode: ArenaMode;
  status: ArenaStatus;
  official: boolean;
  createdAt: number;
  endedAt: number | null;
  participants: number;
  /** o'rtacha natija: to'g'ri javoblar ulushi, % */
  avgPct: number;
  avgPoints: number;
  questions: {
    i: number;
    q: string;
    c: string;
    img?: string;
    topic?: { t: string; n: number; title: string };
    answered: number;
    pct: number;
    common: string | null;
  }[];
  hardest: number[];
  topics: { t: string; n: number; title: string; pct: number; asked: number }[];
  /** qayta tushuntirish kerak bo'lgan mavzular (60 % dan past) */
  reteach: { t: string; n: number; title: string; pct: number }[];
  teams?: ArenaTeamView[];
  rows: {
    nick: string;
    team?: string;
    points: number;
    correct: number;
    answered: number;
    place: number;
  }[];
};
