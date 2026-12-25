import type { CourseEntry, CourseShop, Joins, PaidCourseState } from './course-access';
export type Role = 'student' | 'teacher' | 'admin';
export type Lang = 'uz' | 'en' | 'ru';
export type ReadingHistory = {
  seenSlides: number;
  totalSlides: number;
  lastSlide: number;
  seconds: number;
  correctAnswers: number;
  score?: number;
  grade?: number;
  /** testdagi savollar (yoki krossvord so'zlari, masalalar) soni — 50 ball shunga bo'linadi */
  quizTotal?: number;
  /** mavzu bali qismlari: slaydlar (30), o'qish vaqti (20, 1 soat = to'liq), test (50);
   *  o'qituvchi baholaydigan topshirig'i bor mavzuda (8-mavzu) test testMax, topshiriq taskMax ball */
  parts?: { slides: number; time: number; test: number; task?: number };
  testMax?: number;
  taskMax?: number;
  status: 'new' | 'started' | 'read';
};
/** «score» — ball beriladi (due — muddat oxiri), «read» — 📖 o'qish rejimi, «locked» — 🔒 hali yopiq */
export type LessonAccess = { state: 'score' | 'read' | 'locked'; due?: number };
export type Actor = {
  id: string;
  uid: string;
  role: Role;
  name: string;
  email?: string;
  classId: string;
  academicPoints?: number;
  learnerType: 'university' | 'independent';
  /** sayt egasi (bosh administrator) — faqat serverda, tasdiqlangan kirishdan */
  owner?: true;
};
export type User = Actor & {
  mustChangePassword?: boolean;
  readingHistory?: Record<string, ReadingHistory>;
  legacyId?: string;
  legacyStatus?: string;
  legacyRegisteredAt?: number;
  academicTopics?: Record<string, Record<string, number>>;
  manualMarks?: Record<string, number>;
  /** 🔁 testga ikkinchi urinish berilgan mavzular → berilgan vaqt */
  reopened?: Record<string, number>;
  /** 🎚 guruh yoki talabaga yopilgan bo'limlar («Talabalar bilan ishlash» → «Bo'limlar», lib/student-limits.ts) */
  closed?: import('./student-limits').Feature[];
  /** 🛡 10: administrator bergan vakolatlar (faqat seans javobida; lib/admin/duties.ts) */
  duties?: import('./admin/duties').Duty[];
  /** 🎨 10.1: kontent vakolatlari (faqat seans javobida; ruxsat har so'rovda serverda tekshiriladi) */
  cms?: import('./cms/types').CmsPerm[];
  /** 🛡 10: bosh administrator — boshqa administratorlarni tayinlaydi */
  chief?: boolean;
  xp: number;
  streak: number;
  lastStudyDay?: string;
  leaderboardVisible: boolean;
  createdAt: number;
};
export type Course = {
  id: string;
  title: string;
  description: string;
  published: boolean;
  ownerId: string;
  difficulty: string;
  category: string;
  illustration: string;
  /** fan hali tayyorlanmoqda: talabalarga ko'rinmaydi — faqat o'qituvchi va administrator ko'radi */
  closed?: boolean;
  /** 💳 pullik fan: hammaga ko'rinadi, darslarini faqat administrator va u ruxsat bergan foydalanuvchilar ochadi */
  paid?: boolean;
  /** fan bo'yicha umumiy eslatma (masalan, imtihonga kirish sharti) */
  entry?: string;
  /** katalogdan beriladigan qo'shimcha fan (bazada yozuvi yo'q — «enroll» shart emas) */
  extra?: boolean;
  /** 📚 16: o'qituvchi muharririda yaratilgan kurs (extra ham doim true — asosiy fan qoidalari unga tegishli emas) */
  made?: boolean;
  lang?: Lang;
  level?: 'start' | 'middle' | 'high';
  /** muqova fayli id si (/api/course-file) */
  cover?: string;
  author?: string;
  /** o'quvchilar bahosi (o'rtacha va soni) */
  stars?: { avg: number; count: number };
  /** yangi o'quvchi va xaridor qabul qilinmaydi; o'qiyotganlar davom etadi */
  archived?: boolean;
};
export type LessonPlan = { hours: string; about: string; task: string; result: string };
export type Module = { id: string; courseId: string; title: string; order: number };
export type Slide = { title: string; body: string; image?: string; video?: string };
export type Lesson = {
  id: string;
  courseId: string;
  moduleId: string;
  title: string;
  order: number;
  slides: Slide[];
  slideCount: number;
  minSeconds: number;
  published: boolean;
  legacyFile?: string;
  legacyPdf?: string;
  /** 🎬 mavzuning animatsion videosi (public/legacy ichidagi .mp4; yonida shu nomli .vtt subtitr va .jpg muqova) */
  legacyVideo?: string;
  /** ⏳ dars hali tayyorlanmoqda (taqdimoti yo'q): ro'yxatda rejasi bilan ko'rinadi, ochilmaydi */
  draft?: boolean;
  /** 🎓 yakuniy imtihon mashg'uloti */
  exam?: boolean;
  /** 📋 o'quv dasturidagi reja: soatlar, mazmun, amaliy mashq, natija dalili */
  plan?: LessonPlan;
  materialId?: string;
  /** 📚 16: o'qituvchi muharriridagi dars. Matn, fayl va video faqat ruxsat tekshirilgach keladi (lib/courses/draft.ts) */
  made?: boolean;
  about?: string;
  minutes?: number;
  parts?: { files: number; video: boolean; quiz: boolean };
  /** 🎁 bepul sinov darsi */
  trial?: boolean;
};
export type Question = {
  id: string;
  type: 'choice' | 'boolean' | 'matching' | 'short';
  prompt: string;
  options?: string[];
  pairs?: string[];
  accepted?: string[];
  answer?: unknown;
  explanation: string;
};
export type Quiz = {
  id: string;
  lessonId: string;
  title: string;
  passingScore: number;
  attempts: number;
  timeLimit: number;
  randomize: boolean;
  questions: Question[];
};
export type Progress = {
  legacySeen?: number;
  legacySeconds?: number;
  id: string;
  userId: string;
  lessonId: string;
  courseId: string;
  startedAt: number;
  updatedAt: number;
  seen: number[];
  last: number;
  completed: boolean;
};
export type Attempt = {
  id: string;
  userId: string;
  quizId: string;
  courseId: string;
  startedAt: number;
  submittedAt?: number;
  questionIds: string[];
  score?: number;
  correct?: number;
  passed?: boolean;
  answers?: Record<string, unknown>;
};
export type XpTransaction = {
  id: string;
  userId: string;
  courseId: string;
  kind: string;
  points: number;
  createdAt: number;
  classId: string;
};
export type Settings = {
  rewards: { lesson: number; quiz: number; perfect: number; challenge: number; course: number };
  levels: { name: string; xp: number }[];
};
export type Badge = { id: string; name: string; description: string; icon: string };
export type Data = {
  /** 🔔 shu foydalanuvchining guruhiga yoki o'ziga atalgan eslatmalar (lib/reminders.ts) */
  reminders?: import('./reminders').Reminder[];
  adminOnly?: boolean;
  studentPasswordSetup?: { completed: boolean; students: number; completedAt?: number };
  legacyMigration?: { students: number; syncedAt: number } | null;
  courses: Course[];
  modules: Module[];
  lessons: Lesson[];
  quizzes: Omit<Quiz, 'questions'>[];
  settings: Settings;
  badges: Badge[];
  mode: 'demo' | 'firebase' | 'legacy' | 'standalone';
  /** 🧩 mustaqil rejim: yoqilgan modullar kodi (lib/unistay/modules.ts) */
  enabledModules?: string[];
  /** 🧩 mustaqil rejim: o'chiq modullarga tegishli bo'limlar (mehmon uchun ham) */
  closed?: import('./student-limits').Feature[];
  limited?: boolean;
  serviceMessage?: string;
  user?: User;
  lessonAccess?: Record<string, LessonAccess>;
  /** 🔑 kursga kirish (talaba bo'lmaganlar uchun: administrator ruxsati) — lib/server/course-access.ts */
  course?: CourseEntry;
  /** 🐘 16: qaysi kurslarga yozilgan (kurs → guruhi bilanmi) va kutayotgan yagona guruh so'rovi */
  joins?: Joins;
  courseShop?: CourseShop;
  /** 🗂 12: shaxsiy kabinet va «Bugun»dagi eng muhim ish yoqilgan (modul my-cabinet) */
  cabinet?: true;
  /** 🔎 13: bitta aqlli qidiruv yoqilgan (modul smart-search; mehmon uchun ham) — lib/server/search.ts */
  search?: true;
  /** 💼 «Pullik xizmatlar» bo'limi menyuda ko'rinadimi (yo'q — vaqtincha yopiq) — lib/server/services.ts */
  servicesShown?: boolean;
  /** 🔗 pastki qismdagi ijtimoiy tarmoqlar (faqat administrator kiritganlari) — lib/server/site-contacts.ts */
  social?: import('./site-contacts').SocialLinks;
  /** ✈️ menyudagi «Travel» tugmasi ko'rinishi (yo'q — o'chirilgan) — lib/travel-link.ts */
  travel?: import('./travel-link').TravelStyle;
  /** 🎉 natijasi yuborilgan, hali yakunlanmagan buyurtmalar — «Xizmatingiz tayyor» oynasi (lib/server/services.ts) */
  servicesReady?: import('./services').ReadyOrder[];
  /** 💳 pullik kurslar (fan id → kira oladimi, so'rov holati, narx) — lib/server/course-access.ts paidView */
  paid?: Record<string, PaidCourseState>;
  progress?: Progress[];
  attempts?: Attempt[];
  transactions?: XpTransaction[];
  earned?: string[];
  activity?: { day: string; xp: number }[];
  notifications?: Record<string, unknown>[];
  /** 🔔 15: to'lov, qaytarish, kurs va ariza xabarlari (mustaqil rejim, /api/notices) */
  notices?: {
    list: { id: string; title: string; body: string; url: string; at: number }[];
    fresh: number;
  } | null;
  /** 💳 15: shu administratorda moliyaviy vakolat bor */
  finance?: boolean;
  subjects?: { id: string; title: string }[];
  classes?: { id: string; title: string; teacherId?: string }[];
  users?: User[];
  leaderboard?: { id: string; name: string; xp: number; classId: string }[];
  error?: string;
};
/** «Adminga xabar»: murojaat va administrator javobi. */
/** «Adminga xabar» suhbatidagi bitta xabar (talabaniki yoki administratorniki). */
export type SupportMessage = {
  id: string;
  /** suhbat egasi (talaba yoki o'qituvchi) */
  uid: string;
  /** kim yozgan: suhbat egasi yoki administrator/o'qituvchi (eski yozuvlarda yo'q — 'user') */
  from?: 'user' | 'staff';
  /** yozgan odamning ismi */
  name: string;
  role: string;
  /** suhbat egasining guruhi */
  group: string;
  cat: 'tech' | 'grade' | 'account' | 'idea' | 'avatar' | 'report' | 'other';
  text: string;
  at: number;
  /** suhbat egasining xabari: yuborildi → o'qildi → javob berildi */
  status: 'new' | 'read' | 'answered' | 'closed';
  /** qaysi xabarga javob (iqtibos) */
  re?: { id: string; text: string; name: string };
  /** administrator xabarida — suhbat egasining ismi */
  to?: string;
  /** eski ko'rinish: javob xabar ichida edi (o'qishda alohida xabarga aylantiriladi) */
  reply?: { text: string; at: number; by: string };
};
/** Administrator ro'yxatidagi bitta suhbat. */
export type SupportThread = {
  uid: string;
  name: string;
  group: string;
  role: string;
  last: SupportMessage;
  /** o'qilmagan xabarlar soni */
  unread: number;
  /** oxirgi xabar suhbat egasidan — javob kutyapti */
  waiting: boolean;
};
