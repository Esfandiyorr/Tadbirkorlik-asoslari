/* 📢 10: e'lonlar — server ham, brauzer ham ishlatadigan umumiy turlar (server qismi — lib/server/announce.ts). */

export const AUDIENCES = [
  'all',
  'students',
  'course',
  'group',
  'teachers',
  'premium',
  'users',
] as const;
export type AudienceKind = (typeof AUDIENCES)[number];
export const AUDIENCE_NAME: Record<AudienceKind, string> = {
  all: 'Barcha foydalanuvchilar',
  students: 'Barcha foydalanuvchilar',
  course: 'Kurs qatnashchilari',
  group: 'Guruh',
  teachers: 'O‘qituvchilar',
  premium: 'Premium obunachilar',
  users: 'Tanlangan foydalanuvchilar',
};
/** id — kurs yoki guruh; ids — tanlangan foydalanuvchilar. */
export type Audience = { kind: AudienceKind; id?: string; ids?: string[] };
export const USERS_MAX = 100;

export const LEVELS = ['info', 'important', 'urgent'] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_INFO: Record<Level, { name: string; text: string }> = {
  info: { name: 'Oddiy', text: 'E’lonlar ro‘yxatida turadi.' },
  important: { name: 'Muhim', text: 'Ro‘yxat boshida va bosh sahifadagi eslatmalarda chiqadi.' },
  urgent: { name: 'Shoshilinch', text: 'Saytga kirganda katta oynada bir marta chiqadi.' },
};
export const levelRank = (l?: Level) => (l === 'urgent' ? 2 : l === 'important' ? 1 : 0);

/** Holat vaqtdan kelib chiqadi: muddati tugagan e'lon o'zi arxivga o'tadi. */
export type AnnounceState = 'draft' | 'planned' | 'live' | 'archived';
export const ANNOUNCE_STATE: Record<AnnounceState, string> = {
  live: 'Ko‘rinmoqda',
  planned: 'Rejalashtirilgan',
  draft: 'Qoralama',
  archived: 'Arxivda',
};
export function announceState(
  x: { status: 'draft' | 'on' | 'off'; from: number; until?: number },
  now: number,
): AnnounceState {
  if (x.status === 'off') return 'archived';
  if (x.status === 'draft') return 'draft';
  if (x.until && x.until <= now) return 'archived';
  return x.from > now ? 'planned' : 'live';
}
/** Bildirishnoma natijasi: bir e'lon uchun ko'pi bilan bir marta yuboriladi. */
export type AnnouncePush = {
  at: number;
  sent?: number;
  /** shu matn yaqinda yuborilgan — takrorlanmadi */
  same?: true;
  /** yuborib bo'lmadi */
  err?: true;
};
export type AnnounceItem = {
  id: string;
  h: string;
  t: string;
  link?: string;
  img?: string;
  from: number;
  until?: number;
  level: Level;
  aud: Audience;
  /** auditoriya nomi: «Guruh: AP-223» */
  audName: string;
  state: AnnounceState;
  /** telefonga bildirishnoma so'ralgan */
  push?: boolean;
  pushed?: AnnouncePush;
  v: number;
  /** eski oynada yozilgan e'lon: faqat o'chirish mumkin */
  old?: true;
};
export type AnnounceAdminView = {
  items: AnnounceItem[];
  courses: { id: string; title: string }[];
  /** null — guruhlar ro'yxati olinmadi */
  groups: { name: string; n: number }[] | null;
  /** «Bildirishnomalar» sozlamasi: yangi e'londa belgi oldindan qo'yilganmi */
  pushDefault: boolean;
  now: number;
};
export type AnnouncePerson = { id: string; name: string; group: string };
/** Nashrdan oldin: kimlarga boradi. */
export type AnnounceReach = {
  /** ro'yxatdagi odamlar soni */
  n: number;
  /** bildirishnoma yoqilgan qurilmalar */
  devices: number;
  names: string[];
  /** mehmonlar ham ko'radi */
  open: boolean;
};
