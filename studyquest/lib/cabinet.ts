/* 🗂 12: shaxsiy kabinet va «Bugun» — brauzer va server uchun umumiy turlar (server: lib/server/cabinet.ts). */
import type { AskStatus } from './lesson-questions';
import type { OrderStage } from './services';
import type { ApplyState } from './teacher-apply';

export type CabinetOrder = {
  id: string;
  title: string;
  stage: OrderStage;
  /** hali yakunlanmagan va bekor qilinmagan */
  active: boolean;
  at: number;
  /** YYYY-MM-DD (Toshkent kuni) */
  due?: string;
  /** buyurtmachidan kutilayotgan ish: tayyor natija, narxni tasdiqlash, jamoa xabari */
  need?: 'ready' | 'price' | 'extra' | 'move' | 'message';
};
export type CabinetAsk = {
  ref: string;
  title: string;
  status: AskStatus;
  at: number;
  /** o'qilmagan javob bor */
  reply?: true;
  /** xodim javobi kutilmoqda */
  wait?: true;
  /** dars savoli emas, muammo haqida xabar */
  report?: true;
};
/** «Adminga xabar» suhbati: oxirgi xabar kimniki. */
export type CabinetChat = { at: number; reply?: true; wait?: true };
export type CabinetBook = {
  id: string;
  title: string;
  at: number;
  /** ❤️ saqlangan */
  saved?: true;
  /** o'qilayotgan bet va jami betlar */
  page?: number;
  pages?: number;
  done?: true;
};
/** 💳 15: xarid (kurs yoki xizmat). need — odamning o'zidan kutilayotgan ish. */
export type CabinetPay = {
  id: string;
  /** xizmat buyurtmasi bo'lsa — uning belgisi */
  order?: string;
  title: string;
  at: number;
  /** tiyin */
  amount: number;
  state: 'open' | 'checking' | 'paid' | 'refunded';
  need?: 'question' | 'rejected';
};
/** 🌍 17: saqlangan imkoniyatlar soni va eng yaqin muddat (muddati noma'lum bo'lsa — next yo'q). */
export type CabinetGrants = {
  n: number;
  /** saqlanganidan beri o'zgargan e'lonlar */
  changed: number;
  next?: {
    id: string;
    title: string;
    days: number;
    /** hali tayyor bo'lmagan hujjatlar */ left: number;
  };
};
/** 🪪 19: necha foiz to'ldirilgan (hech narsa yo'q bo'lsa — null), tekshiruvdagi va qaytarilgan yozuvlar, havola. */
export type CabinetPassport = {
  percent: number | null;
  /** «Men haqimda»: hali javob berilmagan savollar soni */
  left: number;
  link?: { over: true } | { until: number | null };
};
/** off — bekor qilingan sana (19) */
export type CabinetCert = { id: string; at: number; pct: number; off?: number };
/** O'zi haqida: ro'yxatdan o'tgan vaqti, logini, tasdiqlangan e-pochtasi, profil rasmi (fayl belgisi). */
export type CabinetMe = { since: number; login?: string; email?: string; photo?: string };
/** Bitta manba: kelgan bo'lsa — v, serverda o'qib bo'lmagan bo'lsa — ok: false. Bo'lim yopiq bo'lsa maydon yo'q. */
export type Part<T> = { ok: true; v: T } | { ok: false };
/** GET /api/cabinet — faqat so'ragan odamning o'z ma'lumoti. */
export type CabinetFeed = {
  orders?: Part<CabinetOrder[]>;
  asks?: Part<CabinetAsk[]>;
  chat?: Part<CabinetChat | null>;
  books?: Part<CabinetBook[]>;
  certs?: Part<CabinetCert[]>;
  pays?: Part<CabinetPay[]>;
  /** 🎓 o'qituvchilik arizasi (null — hali yozilmagan); o'qituvchi va administratorda bo'lim yo'q */
  teach?: Part<{ state: ApplyState; at: number } | null>;
  grants?: Part<CabinetGrants>;
  passport?: Part<CabinetPassport>;
  /** faqat mustaqil rejimda */
  me?: Part<CabinetMe>;
};
/** O'qib bo'lgan qism (bo'lim yopiq yoki xato bo'lsa — undefined). */
export const got = <T>(p: Part<T> | undefined): T | undefined => (p?.ok ? p.v : undefined);
export const lost = (p: Part<unknown> | undefined) => p?.ok === false;
