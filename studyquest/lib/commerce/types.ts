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
  /** chegirma: promokod nomi (bonusda — bo'sh) va foizi; held — joyi hali shu xaridda band */
  disc?: { kind: 'promo' | 'bonus'; label: string; percent: number; held: boolean };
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
  /** chegirma; ask — joyi bo'shagan: tasdiqlashda saqlash yoki saqlamaslikni administrator tanlaydi */
  disc?: { label: string; off: number; list: number; ask: boolean };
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
  /** ochiq murojaatda bahsli turgan qism */
  asked: number;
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

/* ---------- 🛟 16.1-2: buyurtma bo'yicha yordam ---------- */
export const HELP_TOPICS = ['quality', 'late', 'terms', 'access', 'other'] as const;
export type HelpTopic = (typeof HELP_TOPICS)[number];
export type CaseNote = {
  by: 'buyer' | 'exec' | 'admin';
  to?: 'buyer' | 'exec';
  text: string;
  at: number;
};
export type CaseFile = { id: string; name: string; type: string; size: number };
export type CaseState = 'open' | 'question' | 'closed';
export type CaseOutcome = 'refund' | 'revise' | 'answer' | 'rejected' | 'withdrawn';
/** Xaridorga: o'z murojaati. */
export type CaseView = {
  id: string;
  type: 'help' | 'refund';
  topic: HelpTopic;
  text: string;
  amount: number;
  state: CaseState;
  waits: '' | 'buyer' | 'exec';
  outcome?: CaseOutcome;
  answer: string;
  thread: CaseNote[];
  files: CaseFile[];
  at: number;
  decidedAt?: number;
  /** tasdiqlangan qaytarish: approved — bankda o'tkazilishi kutilmoqda, done — pul qaytarilgan */
  refund?: { amount: number; state: 'approved' | 'done' | 'cancelled'; at: number };
};
/** «Buyurtma bo'yicha yordam» oynasi. */
export type HelpView = {
  kind: ProductKind;
  product: string;
  title: string;
  /** pul olingan bo'lsa: to'langan, qaytarilgan, qaytarishga band, bahsda va so'rash mumkin bo'lgan qoldiq (tiyin) */
  money?: {
    no: string;
    received: number;
    returned: number;
    held: number;
    asked: number;
    free: number;
  };
  /** nega qaytarish so'rab bo'lmaydi */
  stop?: 'unpaid' | 'late' | 'none';
  /** qaytarish so'rash muddati (tasdiqlangan bo'lsa) */
  until?: number;
  open?: CaseView;
  past: CaseView[];
};
/** Ijrochi yoki o'qituvchiga: faqat o'z ishi bo'yicha savol va qaror (xaridor yozgan matn va dalillarsiz). */
export type PartyCase = {
  id: string;
  kind: ProductKind;
  product: string;
  title: string;
  type: 'help' | 'refund';
  topic: HelpTopic;
  state: CaseState;
  waits: '' | 'buyer' | 'exec';
  outcome?: CaseOutcome;
  answer: string;
  amount: number;
  thread: CaseNote[];
  at: number;
  decidedAt?: number;
};
/** Administratorga: navbatdagi qator. */
export type CaseRow = {
  id: string;
  v: number;
  kind: ProductKind;
  product: string;
  title: string;
  buyer: string;
  payee: string;
  type: 'help' | 'refund';
  topic: HelpTopic;
  amount: number;
  state: CaseState;
  waits: '' | 'buyer' | 'exec';
  outcome?: CaseOutcome;
  at: number;
  upd: number;
};

/* ---------- 💸 16.1-3: daromad va pul yechish ---------- */
/** Bitta ish yoki sotuv bo'yicha hisob (tiyin). */
export type EarnRow = {
  /** xarid raqami (US-…) */
  no: string;
  kind: ProductKind;
  /** buyurtma sahifasi uchun (faqat xizmatda) */
  product?: string;
  /** kurs yoki buyurtma nomi */
  title: string;
  at: number;
  paidAt?: number;
  /** kelishilgan summa, chegirma va to'lanadigan summa */
  list: number;
  discount: number;
  discountBy: DiscountBy;
  amount: number;
  /** ulush foizi (bps) va shu shartning to'liq summasi */
  bps: number;
  full: number;
  received: number;
  returned: number;
  /** hisoblangan ulush: hozirgi tushumdan */
  share: number;
  /** platforma komissiyasi */
  fee: number;
  /** qaytarish tasdiqlangan, pul hali ketmagan qism */
  refunding: number;
  /** nizo tufayli ushlab turilgan ulush */
  dispute: number;
  /** yechish mumkin bo'lgan kun (belgilangan bo'lsa); ready — shu kun kelgan */
  from?: number;
  ready: boolean;
  /** nega hali yechib bo'lmaydi */
  why?: 'work' | 'wait' | 'hold';
  state: PurchaseState;
};
export type PayoutState = 'asked' | 'paid' | 'rejected' | 'cancelled';
export type PayoutRow = {
  id: string;
  amount: number;
  state: PayoutState;
  hint: string;
  reason: string;
  at: number;
  decidedAt?: number;
  /** bankdagi o'tkazma raqami (o'tkazilgan bo'lsa) */
  op?: string;
};
export type EarnSums = {
  /** hali yechish vaqti kelmagan */
  pending: number;
  /** nizoda ushlab turilgan */
  dispute: number;
  /** yechish mumkin */
  free: number;
  /** yechishga band qilingan */
  asked: number;
  /** to'langan (o'tkazilgan) */
  paid: number;
  /** jami hisoblangan ulush */
  total: number;
  /** ulush yechilgandan keyin xarid qaytarilgan: shu summa keyingi ulushdan hisobga olinadi */
  over: number;
};
export type EarningsView = {
  /** o'qituvchi, ijrochi yoki ikkalasi */
  roles: ('teacher' | 'executor')[];
  sums: EarnSums;
  rows: EarnRow[];
  payouts: PayoutRow[];
  /** eng kam summa (so'm); null — administrator hali belgilamagan */
  min: number | null;
  holdDays: number | null;
  /** o'tkaziladigan hisob (oxirgi raqamlari) */
  account?: { hint: string; at: number };
  /** nega so'rov yuborib bo'lmaydi */
  stop?: 'terms' | 'open' | 'account' | 'small' | 'none';
  /** o'qituvchiga: kurslar bo'yicha sotuv va sharhlar */
  courses?: {
    id: string;
    title: string;
    sales: number;
    income: number;
    returned: number;
    share: number;
    stars?: number;
    reviews: number;
  }[];
  reviews?: { course: string; stars: number; text: string; at: number }[];
};
/** Administratorga: pul yechish so'rovi. */
export type PayoutTask = PayoutRow & {
  v: number;
  who: string;
  role: string;
  /** to'liq rekvizit — faqat so'rov ochilganda (payoutOne) */
  to?: PayeeAccount;
  sums?: EarnSums;
};
/** Ulush o'tkaziladigan hisob: karta raqami emas, bank hisobi yoki kartaning o'zi — o'zi kiritadi. */
export type PayeeAccount = { holder: string; bank: string; account: string };

/* ---------- 🏷 16.1-4: promokodlar ---------- */
/** Promokod nega mos kelmadi: brauzer shu kod bo'yicha uch tilda tushuntiradi. */
export const PROMO_STOPS = [
  'none',
  'soon',
  'ended',
  'product',
  'group',
  'first',
  'mine',
  'limit',
  'busy',
  'small',
  'bonus',
  'one',
] as const;
export type PromoStop = (typeof PROMO_STOPS)[number];
export type PromoState = 'live' | 'soon' | 'ended' | 'full' | 'stopped';
export type PromoRow = {
  id: string;
  v: number;
  code: string;
  percent: number;
  starts: number;
  ends?: number;
  /** null — cheklanmagan */
  max: number | null;
  perUser: number;
  first: boolean;
  /** null — hammasi */
  courses: string[] | null;
  services: string[] | null;
  groups: string[];
  by: DiscountBy | null;
  note: string;
  state: PromoState;
  used: number;
  held: number;
  left: number | null;
};
export type PromoDesk = {
  codes: PromoRow[];
  courses: { id: string; title: string }[];
  services: { id: string; title: string }[];
  groups: string[];
};
/** «Qo'llash» natijasi (tiyin). */
export type PromoCheck = {
  code: string;
  percent: number;
  list: number;
  off: number;
  amount: number;
};

/* ---------- 🎁 16.1-6: do'stni taklif qilish ---------- */
export type BonusState =
  'waiting' | 'review' | 'active' | 'held' | 'used' | 'cancelled' | 'expired';
/** Taklif qilgan odamga: do'stning ismi, xaridi va summasi bu yerda yo'q. */
export type BonusView = {
  id: string;
  state: BonusState;
  percent: number;
  kinds: ProductKind[];
  /** faol bo'lsa — shu vaqtgacha; kutilayotgan bo'lsa — shu kundan */
  until?: number;
  at: number;
};
export type ReferralView = {
  /** null — administrator mukofot shartlarini hali tasdiqlamagan */
  terms: { percent: number; days: number; wait: number; kinds: ProductKind[]; min: number } | null;
  code?: string;
  /** shu havola bilan ochilgan hisoblar soni (kimligi ko'rsatilmaydi) */
  joined: number;
  rewards: BonusView[];
};
export const BONUS_FLAGS = ['name', 'payer', 'same-payer', 'many', 'seller'] as const;
export type BonusFlag = (typeof BONUS_FLAGS)[number];
/** Moliyaviy administratorga. */
export type BonusTask = BonusView & {
  v: number;
  inviter: string;
  friend: string;
  no: string;
  title: string;
  flags: BonusFlag[];
  /** ishlatilgan bonusning manbasi qaytarilgan: ko'rib chiqish kerak */
  revoked: boolean;
  /** bonus qaysi xaridda ishlatilgan */
  usedNo?: string;
  reason: string;
};
export type ReferralDesk = {
  tasks: BonusTask[];
  recent: BonusTask[];
  sums: { joined: number; waiting: number; active: number; used: number; cancelled: number };
};
