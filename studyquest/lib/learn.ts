/* 📚 08: dars ichidagi yangi bo'limlar — brauzer va server uchun umumiy turlar (server: lib/server/learn-config.ts). */
import type { AskFeed } from './lesson-questions';
import type { HomeMine } from './home-facts';

export type LearnPart = 'ask' | 'resume' | 'mistakes' | 'arena';
export type LearnMode = 'off' | 'pilot' | 'all';
export type PartConfig = { mode: LearnMode; groups: string[] };
export type LearnConfig = Record<LearnPart, PartConfig> & { at: number; by: string };
/** Oxirgi o'qilgan joy (08: «Davom etish»). slide — 0 dan. */
export type Place = {
  course: string;
  courseTitle: string;
  lesson: string;
  lessonTitle: string;
  topic: number;
  slide: number;
  slides: number;
  at: number;
};
export type ResumeFeed = { open: boolean; last?: Place; by: Record<string, Place> };
/** 08: «Xatolarim daftari» — «Bugun» uchun qisqa holat. due — kecha va undan oldin qilingan, hali mashq
    qilinmagan xatolar; when — eng yangisi kechami yoki oldinroqmi; today — bugun mashq yakunlangan. */
export type MistakesFeed = {
  open: boolean;
  due: number;
  when: 'kecha' | 'oldin' | null;
  total: number;
  today: boolean;
  active: boolean;
};
/** Mashq savoli. c va e (to'g'ri javob va izoh) faqat javob berilgandan keyin keladi. */
export type PracticeItem = {
  i: number;
  topic: number;
  title: string;
  q: string;
  a: string[];
  pick?: number;
  ok?: boolean;
  c?: number;
  e?: string;
  gone?: boolean;
};
export type PracticeView = {
  id: string;
  at: number;
  items: PracticeItem[];
  done: number | null;
  right: number;
  total: number;
};
/** GET /api/mistakes */
export type MistakesView = {
  open: true;
  feed: MistakesFeed;
  topics: { t: string; topic: number; title: string; n: number }[];
  session: PracticeView | null;
};
/** GET /api/learn */
export type LearnFeedView = {
  ask: AskFeed | null;
  /** 10: «Muammo haqida xabar» yuborish mumkin (savol bo'limi yopiq bo'lsa ham) */
  reports?: boolean;
  resume?: ResumeFeed | null;
  mistakes?: MistakesFeed | null;
  /** bosh sahifadagi ko'rsatkichlar: buyurtma, kitob, Arena bali va ochiq bo'limlar */
  mine?: HomeMine | null;
  /** 12: serverda o'qib bo'lmagan qismlar (null — yopiq degani, bu esa xato) */
  lost?: string[];
  config?: LearnConfig;
};

export const LEARN_PART_INFO: Record<LearnPart, { title: string; about: string }> = {
  ask: {
    title: 'Savol berish',
    about:
      'Qatnashchi dars ichidan o‘qituvchiga savol yuboradi: kurs, mavzu va slayd avtomatik biriktiriladi. Savol kurs muallifiga, bo‘lmasa guruh o‘qituvchisiga, bo‘lmasa administratorlarga boradi.',
  },
  resume: {
    title: 'Davom etish',
    about:
      'Oxirgi o‘qilgan kurs, mavzu va slayd serverda saqlanadi (boshqa qurilmada ham). «Bugun» sahifasida «Davom etish» aynan shu joyni ochadi; hali boshlamaganlarga ochiq kurslar tavsiya qilinadi.',
  },
  mistakes: {
    title: 'Xatolarim daftari',
    about:
      'Mavzu testida xato qilingan savollar saqlanadi; ertasiga «Bugun» sahifasida 5 daqiqalik mashq taklif qilinadi (o‘sha mavzuning boshqa savollari, imtihon savollari ishlatilmaydi).',
  },
  arena: {
    title: 'Arena: Jonli test',
    about:
      '09: yangi Arena — Jonli test (klassik, Jamoaviy poyga, Brendni top). Xona kodi va QR, vaqt va ball serverda. O‘qituvchi xonasi Arena bali beradi, qatnashchi xonasi — ballsiz. Arena bali rasmiy bahoga qo‘shilmaydi. Eski o‘yinlar alohida yopilgan.',
  },
};
