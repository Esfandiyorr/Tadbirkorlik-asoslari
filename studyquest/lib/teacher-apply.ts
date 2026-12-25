import { z } from 'zod';

/* 🎓 16.1-7: «O'qituvchi bo'lish» arizasi — brauzer va server uchun umumiy turlar hamda tekshiruv qoidalari. */
export const APPLY_FILES = 6;
export const APPLY_BYTES = 10 * 1024 * 1024;
export const APPLY_TOTAL = 30 * 1024 * 1024;
export const FILE_KINDS = ['diploma', 'certificate', 'lesson'] as const;
export type FileKind = (typeof FILE_KINDS)[number];

export const APPLY_MAX = {
  specialty: 120,
  experience: 1500,
  direction: 200,
  lesson: 1500,
  link: 300,
} as const;
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    // eslint-disable-next-line no-control-regex
    .transform((v) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ''));
/** Qoralama: hamma maydon bo'sh bo'lishi mumkin. */
export const applyData = z
  .object({
    /** mutaxassisligi */
    specialty: text(APPLY_MAX.specialty),
    /** necha yil ishlagan (bo'sh — null) */
    years: z.number().int().min(0).max(70).nullable(),
    experience: text(APPLY_MAX.experience),
    /** o'qitmoqchi bo'lgan yo'nalishi */
    direction: text(APPLY_MAX.direction),
    /** namunaviy dars: mavzusi va rejasi */
    lesson: text(APPLY_MAX.lesson),
    /** namunaviy darsning havolasi (masalan, YouTube) */
    link: text(APPLY_MAX.link),
  })
  .strict();
export type ApplyData = z.infer<typeof applyData>;
export const EMPTY_APPLY: ApplyData = {
  specialty: '',
  years: null,
  experience: '',
  direction: '',
  lesson: '',
  link: '',
};
export const goodLink = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && !u.username && u.hostname.includes('.');
  } catch {
    return false;
  }
};

export type ApplyFile = { id: string; kind: FileKind; name: string; type: string; size: number };
export type ApplyState = 'draft' | 'sent' | 'question' | 'approved' | 'rejected' | 'withdrawn';
export type ApplyNote = { by: 'admin' | 'me'; text: string; at: number };

/** Yuborishdan oldin nima yetishmaydi — brauzer ham, server ham shu ro'yxatga qaraydi. */
export type ApplyGap = 'specialty' | 'years' | 'experience' | 'direction' | 'lesson' | 'link';
export function applyGaps(d: ApplyData, files: Pick<ApplyFile, 'kind'>[]): ApplyGap[] {
  const out: ApplyGap[] = [];
  if (d.specialty.length < 3) out.push('specialty');
  if (d.years === null) out.push('years');
  if (d.experience.length < 20) out.push('experience');
  if (d.direction.length < 3) out.push('direction');
  // namunaviy dars: fayl, havola yoki kamida reja
  if (!files.some((f) => f.kind === 'lesson') && !d.link && d.lesson.length < 20)
    out.push('lesson');
  if (d.link && !goodLink(d.link)) out.push('link');
  return out;
}

export type Application = {
  id: string;
  state: ApplyState;
  data: ApplyData;
  files: ApplyFile[];
  thread: ApplyNote[];
  answer: string;
  /** yuborishda ko'rsatilgan saqlash muddati (kun) */
  docDays: number | null;
  docsUntil: number | null;
  sentAt: number | null;
  decidedAt: number | null;
  upd: number;
  v: number;
};
export type ApplyView = {
  /** hozirgi hujjat saqlash muddati (kun); null — hali belgilanmagan, ariza yuborilmaydi */
  docDays: number | null;
  /** already — o'qituvchi yoki administrator: ariza kerak emas */
  already: boolean;
  /** ikki bosqichli kirish yoqilganmi (tasdiqdan keyingi birinchi qadam) */
  mfa: boolean;
  app: Application | null;
  /** tasdiqdan keyin: nimalar saqlanib qolgani */
  kept?: { group: string; points: number; purchases: number };
};
export type ApplyRow = {
  id: string;
  name: string;
  state: ApplyState;
  specialty: string;
  direction: string;
  files: number;
  sentAt: number;
  upd: number;
};
export type ApplyCase = {
  app: Application;
  person: {
    id: string;
    name: string;
    login: string;
    role: string;
    group: string;
    since: number;
    purchases: number;
    /** ilgari yuborgan arizalari */
    before: { state: ApplyState; at: number; answer: string }[];
  };
  /** o'z arizasi — qaror chiqara olmaydi */
  own: boolean;
  log: { action: string; by: string; at: number; reason: string }[];
};
export type ApplyDesk = {
  list: ApplyRow[];
  docDays: number | null;
  /** muddatni belgilay oladimi (moliyaviy vakolat) */
  setTerm: boolean;
};
