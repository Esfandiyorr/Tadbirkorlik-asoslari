/* 📚 08: dars ichidagi yangi bo'limlar — brauzer va server uchun umumiy turlar (server: lib/server/learn-config.ts). */
import type { AskFeed } from './lesson-questions';

export type LearnPart = 'ask' | 'resume' | 'mistakes';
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
/** GET /api/learn */
export type LearnFeedView = {
  ask: AskFeed | null;
  resume?: ResumeFeed | null;
  config?: LearnConfig;
};

export const LEARN_PART_INFO: Record<LearnPart, { title: string; about: string }> = {
  ask: {
    title: 'Savol berish',
    about:
      'Talaba dars ichidan o‘qituvchiga savol yuboradi: kurs, mavzu va slayd avtomatik biriktiriladi. Savol kurs muallifiga, bo‘lmasa guruh o‘qituvchisiga, bo‘lmasa administratorlarga boradi.',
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
};
