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
