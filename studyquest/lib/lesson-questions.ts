/* 💬 «Savol berish» (dars ichidan o'qituvchiga murojaat) — brauzer va server uchun umumiy turlar va matnlar.
   Server qismi: lib/server/lesson-questions.ts. */

export const ASK_STATUS = ['sent', 'review', 'answered', 'closed'] as const;
export type AskStatus = (typeof ASK_STATUS)[number];
export const ASK_STATUS_LABEL: Record<AskStatus, string> = {
  sent: 'Yuborildi',
  review: 'Ko‘rib chiqilmoqda',
  answered: 'Javob berildi',
  closed: 'Yopildi',
};

export type AskSummary = {
  /** «<talaba kaliti>~<id>» — havola va so'rovlar uchun */
  ref: string;
  lesson: string;
  lessonTitle: string;
  course: string;
  courseTitle: string;
  /** mavzu raqami (1 dan) */
  topic: number;
  /** slayd (0 dan) — savol qaysi sahifada berilgani */
  slide?: number;
  status: AskStatus;
  at: number;
  upd: number;
  /** o'qilmagan xabarlar: talabaga — xodim javoblari, xodimga — talaba xabarlari */
  unread: number;
  last: string;
  lastBy: 'student' | 'staff';
  toName: string;
  route: 'course' | 'group' | 'admins';
  /** faqat xodimga: kim so'ragani */
  name?: string;
  group?: string;
};
export type AskMsg = { by: 'student' | 'staff'; name: string; text: string; at: number };
export type AskThread = AskSummary & { msgs: AskMsg[] };
export type AskView = { open: boolean; staff: boolean; items: AskSummary[]; waiting: number };
export type AskFeed = {
  open: boolean;
  /** talaba: javob kelgan (o'qilmagan) savollar soni */
  replies?: number;
  latest?: { ref: string; lessonTitle: string };
  /** xodim: javob kutayotgan savollar soni */
  waiting?: number;
};

/** Qoralama va xabar kaliti: tasodifiy, faqat kichik harf va raqam (server RID/MSG_KEY qoidasi). */
export const askKey = () =>
  (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)).replace(/[^a-z0-9]/g, '');

/** «Darsga qaytish» havolasi: dars va savol berilgan slayd. */
export const lessonHref = (lesson: string, slide?: number) =>
  `lesson/${lesson}${typeof slide === 'number' ? '/' + (slide + 1) : ''}`;

export const routeLabel = (r: AskSummary['route'], toName: string) =>
  r === 'admins'
    ? 'Platforma xodimlari'
    : r === 'group'
      ? `Guruh o‘qituvchisi: ${toName}`
      : `Kurs o‘qituvchisi: ${toName}`;
