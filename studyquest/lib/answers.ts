import type { GrantProfile, Level, StudyField } from './grants';

/* 🧭 19: «Men haqimda» savollari — foydalanuvchini yaxshiroq bilish uchun. Hech narsa yuklanmaydi, hammasi ixtiyoriy.
   Javoblar tayyor variantlar bilan saqlanadi (matn emas, kalit): keyin tavsiya, yo'l xaritasi, grant, loyiha va
   tanlovlarni shu kalitlar bo'yicha saralash mumkin. Bosqich, yo'nalish, GPA va til grantlar bo'limi bilan bir xil
   lug'atda (lib/grants.ts) — odam bir narsani ikki marta yozmaydi.
   Jins, tug'ilgan sana, millat, manzil va hujjat raqami so'ralmaydi. Server: lib/server/answers.ts. */
export const QUESTIONS = [
  'goals',
  'level',
  'busy',
  'fields',
  'gpa',
  'langs',
  'wants',
  'where',
  'past',
  'time',
  'money',
  'block',
  'idea',
] as const;
export type Question = (typeof QUESTIONS)[number];

export const CHOICES = {
  goals: ['grant', 'abroad', 'study', 'language', 'job', 'skill', 'business', 'project'],
  busy: ['study', 'job', 'own', 'search', 'other'],
  wants: [
    'grant',
    'exchange',
    'internship',
    'contest',
    'hackathon',
    'project',
    'volunteer',
    'course',
    'event',
  ],
  where: ['uz', 'abroad', 'online'],
  past: ['grant', 'exchange', 'contest', 'project', 'volunteer', 'event', 'none'],
  time: ['2', '5', '10', 'more'],
  money: ['free', 'part', 'pay'],
  block: ['info', 'start', 'language', 'papers', 'skill', 'time', 'money', 'fear'],
} as const;
export type ChoiceKey = keyof typeof CHOICES;
/** Bir nechta variant tanlanadigan savollar: ko'pi bilan nechta. Shu yerda yo'q savolda bittasi tanlanadi. */
export const MANY = {
  goals: 3,
  busy: 3,
  fields: 3,
  wants: 9,
  where: 3,
  past: 6,
  block: 3,
} as const;
export type ManyKey = keyof typeof MANY;
export const isMany = (k: Question): k is ManyKey => k in MANY;
export const IDEA_MAX = 1000;
/** «Hali qatnashmaganman» boshqa variant bilan birga turmaydi. */
export const ALONE = 'none';

type Of<K extends ChoiceKey> = (typeof CHOICES)[K][number];
export type Answers = {
  goals?: Of<'goals'>[];
  level?: Level;
  busy?: Of<'busy'>[];
  fields?: StudyField[];
  gpa?: NonNullable<GrantProfile['gpa']>;
  langs?: GrantProfile['langs'];
  wants?: Of<'wants'>[];
  where?: Of<'where'>[];
  past?: Of<'past'>[];
  time?: Of<'time'>;
  money?: Of<'money'>;
  block?: Of<'block'>[];
  idea?: string;
};

/** Shu odamga beriladigan savollar: GPA faqat o'qiyotgan yoki o'qigan odamdan so'raladi. */
export const askedOf = (a: Answers): Question[] =>
  QUESTIONS.filter((k) => k !== 'gpa' || (!!a.level && a.level !== 'work'));
export const answeredOf = (a: Answers): Question[] => askedOf(a).filter((k) => a[k] !== undefined);
/** Navbatdagi javobsiz savol (after berilsa — undan keyingilari ichidan). null — qolmadi. */
export function openOf(a: Answers, after?: Question): Question | null {
  const list = askedOf(a);
  const from = after ? list.indexOf(after) + 1 : 0;
  return list.slice(from).find((k) => a[k] === undefined) ?? null;
}
/** Grantlar bo'limidagi moslik oynasi shu javoblar bilan ochiladi (saqlash uchun rozilikni odam o'sha yerda beradi). */
export const grantHint = (a: Answers): GrantProfile | null =>
  a.level || a.fields || a.langs
    ? {
        level: a.level || '',
        fields: a.fields || [],
        gpa: (askedOf(a).includes('gpa') && a.gpa) || null,
        langs: a.langs || [],
      }
    : null;
