/* 🧮 14: xizmat tarifi va hisoblagich — brauzer ham, server ham shu bitta hisobni ishlatadi (yakuniysi serverniki).
   Tarifni administrator kiritadi va alohida tasdiqlaydi (ok). Tasdiqlanmagan tarif foydalanuvchiga umuman
   yuborilmaydi: kartada «Narxi kelishiladi», tugma — «Taklif so'rash». Narxi noma'lum qo'shimcha tanlansa jami
   nol emas, «noma'lum» (null) bo'ladi. Summalar — butun so'm. */
type Tri = [string, string, string];

export const UNITS = {
  ish: ['ish', 'job', 'работа'],
  bet: ['bet', 'page', 'стр.'],
  slayd: ['slayd', 'slide', 'слайд'],
  soz: ['1000 so‘z', '1,000 words', '1000 слов'],
  soat: ['soat', 'hour', 'час'],
  daqiqa: ['daqiqa', 'minute', 'мин.'],
  dona: ['dona', 'item', 'шт.'],
  bolim: ['bo‘lim', 'section', 'раздел'],
} satisfies Record<string, Tri>;
export type UnitId = keyof typeof UNITS;
export const UNIT_IDS = Object.keys(UNITS) as UnitId[];

export type TariffExtra = {
  id: string;
  name: Tri;
  /** so'm; yo'q — narxi kelishiladi (nol emas) */
  price?: number;
  /** har birlikka ko'payadimi (yo'q bo'lsa — buyurtmaga bir marta) */
  unit?: true;
  /** qo'shiladigan ish kunlari */
  days?: number;
};
export type Tariff = {
  unit: UnitId;
  /** bitta birlik narxi, so'm */
  base: number;
  min: number;
  max: number;
  extras?: TariffExtra[];
  /** shoshilinch: ustama foizi va necha ish kuni tezroq */
  rush?: { pct: number; cut: number };
  /** eng kam hajm uchun ish kuni; per — har shuncha qo'shimcha birlikka yana bir kun (0 — hajmga bog'liq emas) */
  days: number;
  per: number;
  /** bepul tuzatishlar soni */
  fixes: number;
  /** tasdiqlangan: shundan keyingina foydalanuvchiga ko'rinadi */
  ok?: { at: number; by: string };
};
export const TARIFF_MAX = { qty: 10_000, extras: 8, days: 120, fixes: 20, pct: 300 } as const;

export type Pick = { qty: number; extras: string[]; rush: boolean };
export type QuoteLine = { k: 'base' | 'extra' | 'rush'; name?: Tri; sum: number | null };
export type Quote = Pick & {
  unit: UnitId;
  lines: QuoteLine[];
  /** null — jami noma'lum, taklif so'raladi */
  total: number | null;
  days: number;
  fixes: number;
};

/** Miqdorni tarif chegarasiga keltirish (yarim birlik yo'q). */
export const fitQty = (t: Tariff, qty: number) =>
  Math.min(t.max, Math.max(t.min, Math.round(Number.isFinite(qty) ? qty : t.min)));

/** Hisob: asosiy narx × hajm + qo'shimchalar, ustiga shoshilinch foizi. Muddat — ish kunlarida. */
export function quoteOf(t: Tariff, pick: Pick): Quote {
  const qty = fitQty(t, pick.qty);
  const chosen = (t.extras || []).filter((x) => pick.extras.includes(x.id));
  const rush = !!t.rush && pick.rush;
  const lines: QuoteLine[] = [
    { k: 'base', sum: t.base * qty },
    ...chosen.map((x): QuoteLine => ({
      k: 'extra',
      name: x.name,
      sum: x.price === undefined ? null : x.price * (x.unit ? qty : 1),
    })),
  ];
  const known = lines.every((l) => l.sum !== null);
  const plain = lines.reduce((n, l) => n + (l.sum || 0), 0);
  if (rush) lines.push({ k: 'rush', sum: known ? Math.round((plain * t.rush!.pct) / 100) : null });
  const slow =
    t.days +
    (t.per > 0 ? Math.ceil((qty - t.min) / t.per) : 0) +
    chosen.reduce((n, x) => n + (x.days || 0), 0);
  return {
    unit: t.unit,
    qty,
    extras: chosen.map((x) => x.id),
    rush,
    lines,
    total: known ? lines.reduce((n, l) => n + (l.sum || 0), 0) : null,
    days: Math.max(1, rush ? slow - t.rush!.cut : slow),
    fixes: t.fixes,
  };
}

/* ---------- 📅 ish kunlari (Toshkent vaqti) ---------- */
/** Dushanba — 1 … yakshanba — 7. Administrator boshqasini belgilamaguncha — dushanbadan jumagacha. */
export const WORKDAYS = [1, 2, 3, 4, 5];
const TZ = 5 * 3600_000,
  DAY = 86400_000;
export const tashkentDay = (now: number) => new Date(now + TZ).toISOString().slice(0, 10);
const weekday = (day: string) => new Date(day + 'T00:00:00Z').getUTCDay() || 7;
export const shiftDay = (day: string, n: number) =>
  new Date(Date.parse(day + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
/** Bugundan keyin days ta ish kuni o'tgan sana (bugun sanalmaydi). */
export function readyDay(now: number, days: number, workdays: number[] = WORKDAYS) {
  const on = workdays.filter((d) => d >= 1 && d <= 7);
  const list = on.length ? on : WORKDAYS;
  let day = tashkentDay(now),
    left = Math.max(1, Math.round(days));
  while (left > 0) {
    day = shiftDay(day, 1);
    if (list.includes(weekday(day))) left--;
  }
  return day;
}
/** Haqiqiy sana (2026-02-31 emas). */
export const realDay = (day: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  !Number.isNaN(Date.parse(day + 'T00:00:00Z')) &&
  new Date(day + 'T00:00:00Z').toISOString().slice(0, 10) === day;

/* ---------- 🤝 kelishuv ---------- */
/** Buyurtmachi rozi bo'lgan shartlar nusxasi. Katalog yoki tarif keyin o'zgarsa ham o'zgarmaydi. */
export type Deal = {
  total: number;
  /** tayyor bo'ladigan kun */
  ready?: string;
  /** bepul tuzatishlar soni */
  fixes?: number;
  result?: Tri;
  /** tarifdan hisoblangan bo'lsa — hisobning o'zi */
  quote?: Quote;
  at: number;
  /** alohida rozilik bilan qo'shilgan xarajatlar */
  extras?: { sum: number; why: string; at: number }[];
};
/** Jamoa taklifi: buyurtmachi hali rozi bo'lmagan. */
export type Offer = { total: number; ready?: string; fixes?: number; result?: string; at: number };
/** Qo'shimcha xarajat: buyurtmachi alohida rozi bo'lmaguncha jamiga qo'shilmaydi. */
export type ExtraCost = {
  id: string;
  sum: number;
  why: string;
  ready?: string;
  at: number;
};
/** Yangi muddat so'rovi: by — kim so'radi; ikkinchi tomon rozi bo'lgachgina muddat o'zgaradi. */
export type Move = { to: string; why: string; by: 'user' | 'team'; at: number };
/** Muddat holati: near — bugun yoki ertaga, late — o'tib ketgan. */
export function dueState(ready: string | undefined, now: number): 'near' | 'late' | undefined {
  if (!ready) return;
  const today = tashkentDay(now);
  return ready < today ? 'late' : ready <= shiftDay(today, 1) ? 'near' : undefined;
}
