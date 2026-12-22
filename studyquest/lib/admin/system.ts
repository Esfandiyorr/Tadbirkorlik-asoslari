/* 🩺 10: «Tizim holati» — server ham, brauzer ham ishlatadigan turlar. Rang doim matn va ikonka bilan birga. */
export const CHECKS = [
  'server',
  'database',
  'accounts',
  'files',
  'backup',
  'restore',
  'errors',
  'push',
  'mail',
  'worker',
  'scan',
  'modules',
] as const;
export type CheckId = (typeof CHECKS)[number];
/** none — ulanmagan yoki kuzatuv yo'q (xato emas); unknown — tekshirib bo'lmadi. */
export type CheckState = 'ok' | 'warn' | 'down' | 'unknown' | 'none';
export const STATE_TITLE: Record<CheckState, string> = {
  down: 'Ishlamayapti',
  warn: 'E’tibor kerak',
  unknown: 'Ma’lumot olinmadi',
  none: 'Ulanmagan',
  ok: 'Ishlayapti',
};
export type Fact = { label: string } & (
  { at: number } | { size: number } | { ms: number } | { text: string }
);
export type SystemCheck = {
  id: CheckId;
  title: string;
  state: CheckState;
  /** holat nomi o'rniga aniqroq so'z («O'tkazilgan», «Xato yo'q») */
  label?: string;
  /** muammo nima — oddiy tilda */
  text: string;
  /** nima qilish kerak */
  fix?: string;
  facts?: Fact[];
  /** tegishli bo'lim */
  to?: { href: string; label: string };
};
export type SystemError = { where: string; kind: string; n: number; last: number };
export type SystemView = {
  checks: SystemCheck[];
  /** oxirgi 7 kun, yangisi oldin; null — olinmadi */
  errors: SystemError[] | null;
  /** tiklash sinovini administrator o'zi qayd etadigan rejim */
  manualRestore: boolean;
  now: number;
};
export const isTrouble = (s: CheckState) => s === 'down' || s === 'warn';
