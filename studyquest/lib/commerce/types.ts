/* 💳 15–16.1: to'lov va moliya bo'limining umumiy turlari (server va brauzer). Summalar — tiyinda. */
import type { DiscountBy } from './money';
import type { SettingsData } from './settings';

export const METHODS = ['bank', 'click', 'payme'] as const;
export type Method = (typeof METHODS)[number];
export const METHOD_TITLE: Record<Method, string> = {
  bank: 'Bank o‘tkazmasi',
  click: 'Click',
  payme: 'Payme',
};
export type ProductKind = 'course' | 'service';
export type PurchaseState = 'open' | 'paid' | 'refunded' | 'cancelled';
export type ClaimState = 'checking' | 'question' | 'rejected' | 'approved';

export type ClaimNote = { by: 'admin' | 'user'; text: string; at: number };
/** «To'lov qildim» xabari — egasiga. */
export type ClaimView = {
  id: string;
  state: ClaimState;
  payer: string;
  amount: number;
  /** to'langan vaqt (Toshkent bo'yicha kiritilgan) */
  paidAt: number;
  opNo: string;
  receipt: boolean;
  thread: ClaimNote[];
  reason: string;
  late: boolean;
  at: number;
};
/** Pul qabul qilinadigan rekvizit. */
export type Requisites = {
  receiver: string;
  card: string;
  account: string;
  bank: string;
  mfo: string;
  inn: string;
  note: string;
};
export type PurchaseView = {
  id: string;
  no: string;
  kind: ProductKind;
  product: string;
  title: string;
  list: number;
  discount: number;
  amount: number;
  received: number;
  returned: number;
  /** hali to'lanmagan qism */
  rest: number;
  /** narx (va chegirma) shu vaqtgacha saqlanadi */
  until: number;
  state: PurchaseState;
  access: boolean;
  at: number;
  paidAt?: number;
  claim?: ClaimView;
  refunds: { amount: number; state: 'approved' | 'done' | 'cancelled'; at: number }[];
  disc?: { kind: 'promo' | 'bonus'; label: string };
};
/** Nega hozir to'lab bo'lmaydi. */
export type PayStop =
  'owned' | 'free' | 'price' | 'closed' | 'share' | 'agree' | 'legacy' | 'paid' | 'gone';
/** Bitta mahsulot bo'yicha to'lov holati (oyna ochilishidan oldin ham). */
export type PayStatus = {
  kind: ProductKind;
  product: string;
  title: string;
  /** hozirgi narx (tiyin); belgilanmagan bo'lsa — yo'q */
  price?: number;
  can: boolean;
  why?: PayStop;
  purchase?: PurchaseView;
  /** ochiq xaridda: qayerga o'tkazish */
  to?: Requisites;
  methods: Method[];
  /** chegirma kodi va shaxsiy bonuslar (modullari yoqilgan bo'lsa) */
  promo?: boolean;
  bonuses?: { id: string; percent: number; until: number }[];
};

/* ---------- administrator ---------- */
export type ClaimRow = {
  id: string;
  v: number;
  state: ClaimState;
  no: string;
  purchase: string;
  kind: ProductKind;
  product: string;
  title: string;
  buyer: { id: string; name: string; group: string };
  payer: string;
  /** kutilgan (qolgan) va bildirilgan summa */
  expected: number;
  amount: number;
  total: number;
  received: number;
  paidAt: number;
  at: number;
  upd: number;
  opNo: string;
  receipt: boolean;
  thread: ClaimNote[];
  reason: string;
  late: boolean;
  /** shu xarid allaqachon to'langan: ikkinchi tushum */
  second: boolean;
  /** shu ism va summa bilan boshqa so'rovlar soni (takror deb hisoblanmaydi — faqat eslatma) */
  alike: number;
  /** tasdiqlansa nima bo'ladi */
  opens: string;
  share?: { payee: string; amount: number };
};
export type LedgerKind = 'income' | 'refund' | 'adjust' | 'fee' | 'fee_back' | 'expense';
export type LedgerRow = {
  id: number;
  kind: LedgerKind;
  method: Method | 'system';
  at: number;
  day: string;
  no: string;
  title: string;
  productKind?: ProductKind;
  payee: string;
  payeeKind?: 'teacher' | 'executor';
  amount: number;
  payeeShare: number;
  platformShare: number;
  surplus: number;
  op: string;
  note: string;
  by: string;
};
export type ShareRule = {
  id: number;
  scope: 'course' | 'person' | 'platform';
  kind: ProductKind;
  ref: string;
  refTitle: string;
  bps: number | null;
  discountBy: DiscountBy;
  from: number;
  reason: string;
  by: string;
  at: number;
};
export type Decision = {
  id: number;
  at: number;
  by: string;
  action: string;
  target: string;
  reason: string;
};
/** Hisobot jamlari (tiyin). platform — provayder haqi ayrilgandan keyingi UniStay qoldig'i (sof foyda emas). */
export type ReportSums = {
  income: number;
  refunds: number;
  fees: number;
  teachers: number;
  executors: number;
  platform: number;
  surplus: number;
  expenses: number;
};
export type FinanceReport = {
  from: string;
  to: string;
  total: ReportSums;
  today: { day: string; income: number; refunds: number };
  days: ({ day: string } & ReportSums)[];
  ops: LedgerRow[];
  count: number;
  page: number;
  pages: number;
  waiting: { n: number; sum: number };
  unknownShare: number;
  pick: {
    payees: { id: string; name: string; kind: 'teacher' | 'executor' }[];
    courses: { id: string; title: string }[];
    services: { id: string; title: string }[];
  };
};
export type FoundPurchase = {
  id: string;
  no: string;
  kind: ProductKind;
  title: string;
  buyer: string;
  amount: number;
  received: number;
  returned: number;
  held: number;
  rest: number;
  /** qaytarish mumkin bo'lgan qism */
  free: number;
  surplus: number;
  state: PurchaseState;
  access: boolean;
  at: number;
};
/** «Moliya» bo'limining bosh ko'rinishi. */
export type FinanceDesk = {
  chief: boolean;
  methods: Record<Method, boolean>;
  ready: { click: boolean; payme: boolean };
  v: number;
  data: SettingsData;
  missing: string[];
  requisites?: Requisites & { at: number; by: string };
  claims: ClaimRow[];
  refunds: {
    id: string;
    no: string;
    title: string;
    buyer: string;
    amount: number;
    reason: string;
    keep: boolean;
    at: number;
  }[];
  surplus: FoundPurchase[];
  admins: { id: string; name: string; on: boolean }[];
};
