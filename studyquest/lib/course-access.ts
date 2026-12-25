import type { Course, Data } from './types';

/* 🔑 Kursga kirish holati (server: lib/server/course-access.ts). Brauzer va server uchun umumiy turlar. */

export type CourseVia = 'staff' | 'student' | 'grant';
export type CourseEntry = {
  ok: boolean;
  via?: CourseVia;
  /** «ruxsat so'rash» yuborilgan vaqt (administrator hali ko'rmagan) */
  pending?: number | null;
  receiptSubmitted?: true;
  receiptRejected?: true;
  /** 🎓 «Talabaman» deb guruhi bilan yozilgan bo'lsa — guruh (o'qituvchi tasdiqlashini kutmoqda) */
  group?: string;
  /** 💳 kurs hozir pullik (administrator belgilagan) */
  paid?: true;
  /** 🐘 mustaqil rejim: kursga hali yozilmagan — kurs ichida guruh yoki «Guruhim yo'q» tanlanadi */
  join?: true;
};
/** 🐘 Kursga yozilish: kurs → guruhi bilan o'qiydimi (null — hali tanlamagan). request — tasdiq kutayotgan yagona
    guruh so'rovi va u qaysi kursda yuborilgani. */
export type Joins = {
  courses: Record<string, boolean | null>;
  request?: { group: string; course: string };
};
/** Kurs ichidagi tanlovning brauzerdagi holati: first — hali tanlamagan, waiting — guruh tasdig'i kutilmoqda,
    group — tasdiqlangan guruhi bilan, alone — guruhsiz o'qiyapti. */
export type CourseChoice = 'first' | 'waiting' | 'group' | 'alone';
export function courseChoice(joins: Joins, course: string, group?: string): CourseChoice {
  const own = joins.courses[course];
  if (own === undefined || own === null) return 'first';
  if (!own) return 'alone';
  return group ? 'group' : joins.request ? 'waiting' : 'alone';
}
/** Asosiy bo'lmagan kurs bu odamga nega yopiq: to'lov/ruxsat kerak yoki kurs ichida tanlov qilinmagan. '' — ochiq.
    Faqat ko'rinish uchun — har dars, video va fayl so'rovida server o'zi tekshiradi. */
export function courseShut(
  d: Pick<Data, 'user' | 'paid' | 'joins'>,
  c?: Pick<Course, 'id' | 'paid' | 'ownerId' | 'made'>,
): '' | 'paid' | 'join' {
  if (!c || d.user?.role === 'admin' || (c.made && d.user && c.ownerId === d.user.id)) return '';
  if (c.paid) return d.paid?.[c.id]?.ok === true ? '' : 'paid';
  const asked = d.user && (d.user.role === 'student' || c.made);
  return d.joins && asked && d.joins.courses[c.id] === undefined ? 'join' : '';
}
export type CourseGrant = {
  uid: string;
  name: string;
  email?: string;
  /** 🎓 talaba sifatida yozilganda ko'rsatgan guruhi */
  group?: string;
  at: number;
  by: string;
};
export type CourseRequest = {
  uid: string;
  name: string;
  email?: string;
  /** 🎓 kursni boshlaganda «Talabaman» deb yozgan guruhi */
  group?: string;
  at: number;
  note?: string;
  payment?: { id: string; price: string };
};
/** 💳 Pullik kurs: narx va to'lov yo'riqnomasi (administrator «🔑 Kursga ruxsat» bo'limida yozadi). */
export type CourseShop = { price: string; how: string };
/** Foydalanuvchining pullik kursdagi holati (kira oladimi, so'rov yuborganmi) va kurs narxi.
    groups — kurs bepul ochilgan guruhlar (guruhini tanlab, o'qituvchi tasdig'ini olsa — darslar ochiladi). */
export type PaidCourseState = CourseEntry & CourseShop & { groups?: string[] };
/** 🐘 «Kurslar va narxlar» (mustaqil rejim): kurs qoidasi — bepul yoki pullik, narx, shartlar, bepul guruhlar. */
export type CourseRule = CourseShop & { paid: boolean; groups: string[] };
export type CourseRow = {
  id: string;
  title: string;
  paid: boolean;
  price: string;
  closed: boolean;
  requests: number;
  grants: number;
  groups: number;
};
/** Asosiy fan («Tadbirkorlik asoslari») — kursga ruxsat bo'limidagi birinchi yorliq. */
export const MAIN_COURSE_ID = 'tad-asoslari';
export const COURSE_RECEIPT_MAX = 1024 * 1024;
export const courseReceiptUrl = (course: string, uid: string, id: string) =>
  '/api/course-payment?' + new URLSearchParams({ course, uid, id });
