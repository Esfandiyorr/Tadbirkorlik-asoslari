import type { Lang, Question } from '../types';

/* 📚 16: o'qituvchi kursi qoralamasi. Shu fayl brauzer (muharrir) va server uchun bitta: tuzilishi, chegaralari va
   ko'rikka yuborishdan oldingi tekshiruv. Matn oddiy yozuv — HTML bajarilmaydi (components/courses/text.tsx). */
export type WorkLevel = 'start' | 'middle' | 'high';
export type WorkPage = { id: string; title: string; body: string; image?: string };
export type WorkFile = { id: string; name: string; type: string; size: number };
/** Video — YouTube havolasi (11 belgili id) yoki yuklangan mp4. Pullik darsda yuklangan fayl yaxshiroq himoyalanadi. */
export type WorkVideo = { youtube?: string; start?: number; file?: WorkFile };
export type WorkQuiz = {
  passing: number;
  attempts: number;
  minutes: number;
  questions: Question[];
};
export type WorkLesson = {
  id: string;
  title: string;
  about: string;
  minutes: number;
  pages: WorkPage[];
  files: WorkFile[];
  video?: WorkVideo;
  quiz?: WorkQuiz;
  /** 🎁 16.1: pullik kursning bepul sinov darsi (administrator nashr bilan birga tasdiqlaydi) */
  trial?: boolean;
};
/** Brauzerga (kursga kirish ruxsati tekshirilgach) boradigan dars. */
export type MadeLesson = {
  id: string;
  courseId: string;
  title: string;
  about: string;
  minutes: number;
  slides: { title: string; body: string; image?: string }[];
  slideCount: number;
  minSeconds: number;
  files: WorkFile[];
  video?: WorkVideo;
  /** bepul sinov darsi sifatida ochildi: natija yozilmaydi, yopiq ilovalar soni aytiladi */
  sample?: boolean;
  hidden?: number;
};
export type WorkDraft = {
  title: string;
  about: string;
  lang: Lang;
  level: WorkLevel;
  cover?: string;
  lessons: WorkLesson[];
};
export type WorkState = 'draft' | 'review' | 'returned' | 'approved';
export type VersionState = 'review' | 'withdrawn' | 'returned' | 'approved' | 'live' | 'replaced';

export const LIMITS = {
  lessons: 60,
  pages: 40,
  files: 10,
  questions: 50,
  options: 8,
  trials: 2,
  title: 120,
  about: 2000,
  body: 12_000,
  minutes: 600,
  /** kursdagi jami fayllar */
  courseFiles: 200,
  /** bitta fayl (video ham) */
  bytes: 20 * 1024 * 1024,
  works: 30,
} as const;

export const newId = () => {
  const b = crypto.getRandomValues(new Uint8Array(8));
  return 'x' + Array.from(b, (x) => (x % 36).toString(36)).join('');
};
export const emptyDraft = (title = '', lang: Lang = 'uz'): WorkDraft => ({
  title,
  about: '',
  lang,
  level: 'start',
  lessons: [],
});
export const newLesson = (): WorkLesson => ({
  id: newId(),
  title: '',
  about: '',
  minutes: 10,
  pages: [{ id: newId(), title: '', body: '' }],
  files: [],
});
export const newQuiz = (): WorkQuiz => ({ passing: 60, attempts: 3, minutes: 10, questions: [] });

/** Ko'rikka yuborishga nima yetishmaydi: kod va joyi. Matnini brauzer foydalanuvchi tilida chiqaradi. */
export type Problem = {
  code:
    | 'title'
    | 'about'
    | 'lessons'
    | 'lesson-title'
    | 'lesson-empty'
    | 'quiz-empty'
    | 'question-text'
    | 'question-options'
    | 'question-answer'
    | 'trials'
    | 'all-trial';
  lesson?: string;
  /** savol tartib raqami (1 dan) */
  question?: number;
};
const filled = (s: unknown) => typeof s === 'string' && !!s.trim();
export function questionProblem(q: Question): Problem['code'] | null {
  if (!filled(q.prompt)) return 'question-text';
  if (q.type === 'choice') {
    const o = q.options || [];
    if (o.length < 2 || !o.every(filled) || new Set(o).size !== o.length) return 'question-options';
    return o.includes(q.answer as string) ? null : 'question-answer';
  }
  if (q.type === 'boolean') return typeof q.answer === 'boolean' ? null : 'question-answer';
  if (q.type === 'short') return q.accepted?.some(filled) ? null : 'question-answer';
  const pairs = q.pairs || [],
    options = q.options || [],
    answer = (q.answer || {}) as Record<string, string>;
  if (
    pairs.length < 2 ||
    !pairs.every(filled) ||
    !options.every(filled) ||
    new Set(pairs).size !== pairs.length ||
    new Set(options).size !== options.length
  )
    return 'question-options';
  return pairs.every((k) => options.includes(answer[k])) ? null : 'question-answer';
}
export function draftProblems(d: WorkDraft): Problem[] {
  const out: Problem[] = [];
  if (d.title.trim().length < 3) out.push({ code: 'title' });
  if (d.about.trim().length < 20) out.push({ code: 'about' });
  if (!d.lessons.length) out.push({ code: 'lessons' });
  for (const l of d.lessons) {
    const at = { lesson: l.id };
    if (!filled(l.title)) out.push({ code: 'lesson-title', ...at });
    const text = l.pages.some((p) => filled(p.body) || p.image);
    if (!text && !l.video?.youtube && !l.video?.file && !l.files.length)
      out.push({ code: 'lesson-empty', ...at });
    if (l.quiz && !l.quiz.questions.length) out.push({ code: 'quiz-empty', ...at });
    l.quiz?.questions.forEach((q, i) => {
      const code = questionProblem(q);
      if (code) out.push({ code, ...at, question: i + 1 });
    });
  }
  const trials = d.lessons.filter((l) => l.trial).length;
  if (trials > LIMITS.trials) out.push({ code: 'trials' });
  // hamma dars bepul bo'lsa pullik kursda sotiladigan narsa qolmaydi
  if (trials && trials === d.lessons.length) out.push({ code: 'all-trial' });
  return out;
}

/** Qoralama yoki nusxada ishlatilgan fayllar: fayl → qaysi dars ('' — muqova). */
export function filesIn(d: Pick<WorkDraft, 'cover' | 'lessons'>): Map<string, string> {
  const out = new Map<string, string>();
  for (const l of d.lessons || []) {
    for (const p of l.pages || []) if (p.image) out.set(p.image, l.id);
    for (const f of l.files || []) out.set(f.id, l.id);
    if (l.video?.file) out.set(l.video.file.id, l.id);
  }
  if (d.cover) out.set(d.cover, '');
  return out;
}
export const lessonKey = (course: string, lesson: string) => course + '-' + lesson;
export const quizKey = (course: string, lesson: string) => lessonKey(course, lesson) + '-q';
export const courseFile = (id: string, download = false) =>
  '/api/course-file?id=' + encodeURIComponent(id) + (download ? '&dl=1' : '');

export type WorkCard = {
  id: string;
  title: string;
  state: WorkState;
  /** saytdagi nusxa raqami; yo'q — hali nashr qilinmagan */
  live?: number;
  archived?: boolean;
  /** saytdagi nusxadan keyin qoralama o'zgargan */
  changed?: boolean;
  note?: string;
  updatedAt: number;
  lessons: number;
  cover?: string;
  /** faqat administratorga */
  owner?: string;
  /** o'quvchilar soni (ism emas) */
  learners?: number;
  version?: number;
};
export type WorkVersion = {
  version: number;
  state: VersionState;
  note: string;
  at: number;
  decidedAt?: number;
  publishedAt?: number;
};
export type WorkView = WorkCard & {
  rev: number;
  mine: boolean;
  draft: WorkDraft;
  versions: WorkVersion[];
  trials: boolean;
  /** administratorga: «Kurslar va narxlar»dagi hozirgi qoida */
  price?: { paid: boolean; text: string };
};
export type CourseStats = {
  learners: number;
  started: number;
  finished: number;
  lessons: { id: string; title: string; read: number; tried: number; passed: number }[];
  stars: { avg: number; count: number };
  reviews: { stars: number; text: string; at: number }[];
};
export type JournalRow = {
  id: string;
  name: string;
  group: string;
  read: number;
  /** har dars testining eng yaxshi natijasi */
  scores: Record<string, number>;
  at: number;
};
export type CourseJournal = {
  course: { id: string; title: string };
  lessons: { id: string; title: string; quiz: boolean }[];
  rows: JournalRow[];
  groups: string[];
};
