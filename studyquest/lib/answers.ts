import { STUDY_FIELDS, type GrantProfile, type Level } from './grants';
import type { Lang } from './types';

/* 🧭 19: «Men haqimda» savollari — foydalanuvchini yaxshiroq bilish uchun. Hech narsa yuklanmaydi, hammasi ixtiyoriy.
   Javoblar tayyor variantlar bilan saqlanadi (matn emas, kalit): keyin tavsiya, yo'l xaritasi, grant, loyiha va
   tanlovlarni shu kalitlar bo'yicha saralash mumkin. Bosqich, yo'nalish, GPA va til grantlar bo'limi bilan bir xil
   lug'atda (lib/grants.ts) — odam bir narsani ikki marta yozmaydi.
   Administrator savol qo'shadi, tartiblaydi va yashiradi; javoblarni rozilik bilan o'qiydi. Tayyor savollarda jins,
   tug'ilgan sana, millat, manzil va hujjat raqami so'ralmaydi. Server: lib/server/answers.ts, questions.ts. */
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
  'more',
] as const;
export type Question = (typeof QUESTIONS)[number];

/** «Boshqa, o'zim yozaman»: matni alohida (texts) saqlanadi. */
export const OTHER = 'other';
export const CHOICES = {
  goals: ['grant', 'abroad', 'study', 'language', 'job', 'skill', 'business', 'project', OTHER],
  busy: ['study', 'job', 'own', 'search', OTHER],
  fields: [...STUDY_FIELDS, OTHER],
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
    OTHER,
  ],
  where: ['uz', 'abroad', 'online'],
  past: ['grant', 'exchange', 'contest', 'project', 'volunteer', 'event', OTHER, 'none'],
  time: ['2', '5', '10', 'more'],
  money: ['free', 'part', 'pay'],
  block: ['info', 'start', 'language', 'papers', 'skill', 'time', 'money', 'fear', OTHER],
} as const;
export type ChoiceKey = keyof typeof CHOICES;
/** Bir nechta variant tanlanadigan savollar: ko'pi bilan nechta. Shu yerda yo'q savolda bittasi tanlanadi. */
export const MANY = {
  goals: 3,
  busy: 3,
  fields: 3,
  wants: 10,
  where: 3,
  past: 7,
  block: 3,
} as const;
export type ManyKey = keyof typeof MANY;
/** O'zi yozadigan savollar. */
export const WRITTEN = ['idea', 'more'] as const;
export const TEXT_MAX = 1000;
export const OTHER_MAX = 200;
/** «Hali qatnashmaganman» boshqa variant bilan birga turmaydi. */
export const ALONE = 'none';

/* ---------- ➕ administrator qo'shgan savol ---------- */
export type OwnId = `q_${string}`;
export type QuestionId = Question | OwnId;
export type Words3 = Record<Lang, string>;
export const OWN_KINDS = ['one', 'many', 'text'] as const;
export type OwnKind = (typeof OWN_KINDS)[number];
/** off — keyin olib tashlangan variant: yangi javobda chiqmaydi, eski javobda nomi qoladi. */
export type OwnOption = Words3 & { id: string; off?: boolean };
export type OwnQuestion = {
  kind: OwnKind;
  /** ko'pi bilan nechta tanlanadi (0 — cheklanmagan) */
  max: number;
  /** «Boshqa, o'zim yozaman» varianti bor */
  other: boolean;
  title: Words3;
  hint: Words3 | null;
  options: OwnOption[];
};
export const OWN_LIMITS = {
  questions: 30,
  title: 160,
  hint: 300,
  option: 100,
  options: 20,
} as const;
/** Savol: tayyor savolda own yo'q (matni lib/answers-text.ts da). */
export type Ask = { id: QuestionId; shown: boolean; own: OwnQuestion | null };
export const BUILT_IN: Ask[] = QUESTIONS.map((id) => ({ id, shown: true, own: null }));
export const isOwn = (id: string): id is OwnId => id.startsWith('q_');

/** Savol turi va tanlash chegarasi — tayyor va qo'shilgan savolga bir xil. */
export type AskKind = OwnKind | 'gpa' | 'langs';
export const kindOf = (q: Ask): AskKind =>
  q.own
    ? q.own.kind
    : q.id === 'gpa' || q.id === 'langs'
      ? q.id
      : (WRITTEN as readonly string[]).includes(q.id)
        ? 'text'
        : q.id in MANY
          ? 'many'
          : 'one';
export const maxOf = (q: Ask): number =>
  q.own
    ? q.own.kind === 'one'
      ? 1
      : q.own.max || OWN_LIMITS.options + 1
    : q.id in MANY
      ? MANY[q.id as ManyKey]
      : 1;

type Of<K extends ChoiceKey> = (typeof CHOICES)[K][number];
export type Answers = {
  goals?: Of<'goals'>[];
  level?: Level;
  busy?: Of<'busy'>[];
  fields?: Of<'fields'>[];
  gpa?: NonNullable<GrantProfile['gpa']>;
  langs?: GrantProfile['langs'];
  wants?: Of<'wants'>[];
  where?: Of<'where'>[];
  past?: Of<'past'>[];
  time?: Of<'time'>;
  money?: Of<'money'>;
  block?: Of<'block'>[];
  idea?: string;
  more?: string;
} & { [id: OwnId]: string | string[] | undefined };
/** «Boshqa, o'zim yozaman» matnlari: {savol: matn}. */
export type OtherTexts = Partial<Record<QuestionId, string>>;

/** Shu odamga beriladigan savollar: GPA faqat o'qiyotgan yoki o'qigan odamdan so'raladi. */
export const askedOf = (list: Ask[], a: Answers): Ask[] =>
  list.filter((q) => q.shown && (q.id !== 'gpa' || (!!a.level && a.level !== 'work')));
export const answeredOf = (list: Ask[], a: Answers): Ask[] =>
  askedOf(list, a).filter((q) => a[q.id] !== undefined);
/** Hozir so'ralmaydigan (yashirilgan) savolga berilgan javoblar: egasi ko'radi va o'chira oladi. */
export const retiredOf = (list: Ask[], a: Answers): Ask[] =>
  list.filter((q) => !q.shown && a[q.id] !== undefined);
/** Navbatdagi javobsiz savol (after berilsa — undan keyingilari ichidan). null — qolmadi. */
export function openOf(list: Ask[], a: Answers, after?: QuestionId): QuestionId | null {
  const now = askedOf(list, a);
  const from = after ? now.findIndex((q) => q.id === after) + 1 : 0;
  return now.slice(from).find((q) => a[q.id] === undefined)?.id ?? null;
}
/** Grantlar bo'limidagi moslik oynasi shu javoblar bilan ochiladi (saqlash uchun rozilikni odam o'sha yerda beradi). */
export function grantHint(a: Answers): GrantProfile | null {
  const fields = STUDY_FIELDS.filter((x) => a.fields?.includes(x));
  return a.level || fields.length || a.langs
    ? {
        level: a.level || '',
        fields,
        gpa: (a.level && a.level !== 'work' && a.gpa) || null,
        langs: a.langs || [],
      }
    : null;
}

/* ---------- 👁 administrator uchun ---------- */
export type DeskQuestion = Ask & {
  v: number;
  /** nechta odam javob bergan */
  n: number;
  /** variant → nechta odam (til savolida — til kodi) */
  picks: Record<string, number>;
};
export type QuestionsDesk = {
  list: DeskQuestion[];
  /** rozilik berib, kamida bitta savolga javob bergan odamlar */
  people: number;
};
export type AnswerPerson = { id: string; name: string; login: string; at: number; n: number };
export type AnswerPeople = { list: AnswerPerson[]; page: number; pages: number; total: number };
export type AnswerText = { id: string; name: string; at: number; text: string };
export type AnswerTexts = { list: AnswerText[]; page: number; pages: number; total: number };
export type PersonAnswers = {
  id: string;
  name: string;
  login: string;
  at: number;
  agreed: number;
  questions: Ask[];
  answers: Answers;
  texts: OtherTexts;
};
