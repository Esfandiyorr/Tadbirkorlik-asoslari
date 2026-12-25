import 'server-only';
import { randomUUID } from 'node:crypto';
import {
  dueState,
  quoteOf,
  readyDay,
  realDay,
  tashkentDay,
  type Deal,
  type ExtraCost,
  type Offer,
  type Pick,
  type Tariff,
} from '../service-tariff';
import { formatSum, isActive, type ServiceTerms, type Tri } from '../services';
import { ApiError, check } from './auth';
import { plain } from './admin/records';
import type { Stored } from './services';

/* 🤝 14: narx, muddat va shartlar kelishuvi — buyurtma yozuvi ustidagi sof amallar (saqlash va xabar berish —
   lib/server/services.ts). Hammasi bitta qoidaga bo'ysunadi: summa, muddat yoki qo'shimcha xarajat faqat ikkinchi
   tomon aynan shu qiymatni ko'rib rozi bo'lgandan keyin kuchga kiradi. Kelishilgan shartlar deal ichida nusxa bo'lib
   turadi: katalog va tarif keyin o'zgarsa ham buyurtma o'zgarmaydi. */
const same3 = (v: string): Tri => [v, v, v];
const stale = (message: string) => new ApiError(409, message, 'STALE');
const HISTORY = 20;

/** Yakuniy taklif: faqat server hisobi. Brauzer ko'rgan jami yoki kun farq qilsa — 409, yangisi ko'rsatiladi. */
export function serverQuote(tariff: Tariff, pick: Pick, now: number, workdays: number[]) {
  const quote = quoteOf(tariff, pick);
  check(
    quote.qty === pick.qty,
    400,
    `Hajm ${tariff.min} dan ${tariff.max} gacha butun son bo‘lsin.`,
  );
  return { quote, ready: readyDay(now, quote.days, workdays) };
}

/** Buyurtma berilganda kelishuv: tarifdan yoki qat'iy narxdan. */
export const dealOf = (
  total: number,
  terms: ServiceTerms,
  now: number,
  more: Partial<Pick2> = {},
): Deal =>
  plain({
    total,
    ready: more.ready,
    fixes: more.quote?.fixes,
    result: terms.result,
    quote: more.quote,
    at: now,
  }) as Deal;
type Pick2 = { ready: string; quote: Deal['quote'] };

/** Rozilik kutayotgan taklif. Eski yozuvda (14 dan oldin) offer yo'q — jami va agreedAt bo'yicha aniqlanadi. */
export const pending = (s: Stored): Offer | undefined =>
  s.offer || (s.total && !s.agreedAt ? { total: s.total, at: s.upd } : undefined);

const futureDay = (day: string, now: number) => {
  check(realDay(day), 400, 'Sanani to‘g‘ri kiriting.');
  check(day >= tashkentDay(now), 400, 'Muddat o‘tib ketgan kun bo‘lmasin.');
};

/** Jamoa taklifi. Avval kelishilgan bo'lsa eski kelishuv kuchda turadi, yangisi rozilikni kutadi. */
export function propose(
  s: Stored,
  v: { total: number | null; ready?: string; fixes?: number; result?: string },
  now: number,
): Stored {
  check(!s.trial, 409, 'Sinov tarifida narx belgilanmaydi.');
  check(
    !s.paidAt && !s.payOk && !s.deliveredAt && !s.bill?.received && !s.bill?.claim,
    409,
    'To‘lovdan yoki natijadan keyin narxni o‘zgartirib bo‘lmaydi.',
  );
  const { offer: _, ...rest } = s;
  if (v.total === null) {
    if (s.agreedAt) return { ...rest, upd: now };
    const { total: __, ...free } = rest;
    return { ...free, upd: now };
  }
  if (v.ready) futureDay(v.ready, now);
  const offer = plain({
    total: v.total,
    ready: v.ready || undefined,
    fixes: v.fixes,
    result: v.result || undefined,
    at: now,
  }) as Offer;
  return { ...rest, ...(s.agreedAt ? {} : { total: v.total }), offer, upd: now };
}

/** Buyurtmachi taklifga rozi: aynan ko'rgan summasi (va taklif vaqti) bo'yicha. Qayta bosilsa — o'zgarmaydi. */
export function agree(s: Stored, v: { total: number; at?: number }, now: number): Stored {
  const offer = pending(s);
  if (!offer) {
    check(s.total && s.agreedAt, 409, 'Tasdiqlanadigan narx yo‘q.');
    if (s.total !== v.total)
      throw stale(`Narx o‘zgardi: ${formatSum(s.total!)}. Yangisini ko‘rib, qayta tasdiqlang.`);
    return s;
  }
  if (offer.total !== v.total || (v.at !== undefined && v.at !== offer.at))
    throw stale(`Narx o‘zgardi: ${formatSum(offer.total)}. Yangisini ko‘rib, qayta tasdiqlang.`);
  const { offer: _, ...rest } = s;
  const ready = offer.ready || s.ready;
  const fixes = offer.fixes ?? s.fixes;
  const deal = plain({
    total: offer.total,
    ready,
    fixes,
    result: offer.result ? same3(offer.result) : s.terms?.result,
    at: now,
    extras: s.deal?.extras,
  }) as Deal;
  return plain({ ...rest, total: offer.total, agreedAt: now, ready, fixes, deal, upd: now });
}

/* ---------- ➕ qo'shimcha xarajat ---------- */
export function askExtra(
  s: Stored,
  v: { sum: number; why: string; ready?: string },
  now: number,
): Stored {
  check(isActive(statusOf(s)), 409, 'Buyurtma yakunlangan yoki bekor qilingan.');
  check(!s.trial, 409, 'Sinov tarifida qo‘shimcha xarajat yo‘q.');
  check(s.total && s.agreedAt, 409, 'Avval asosiy narxni kelishing.');
  check(!s.offer, 409, 'Avval yuborilgan taklifga javobni kuting.');
  check(
    s.bill ? !s.bill.claim : !s.paidAt || s.payOk,
    409,
    'To‘lov tekshirilmoqda. Avval uni tasdiqlang yoki rad eting, keyin qo‘shimcha xarajat so‘rang.',
  );
  // umumiy hisobdagi buyurtmada qo'shimcha haq o'sha xaridga qo'shiladi, avval to'langani ochiq qoladi
  check(
    s.bill ? s.bill.state === 'open' || s.bill.state === 'paid' : !s.payOk,
    409,
    'Buyurtma to‘liq to‘langan. Qo‘shimcha ish uchun yangi buyurtma oching.',
  );
  if (v.ready) futureDay(v.ready, now);
  const extra = plain({
    id: randomUUID().slice(0, 8),
    sum: v.sum,
    why: v.why,
    ready: v.ready || undefined,
    at: now,
  }) as ExtraCost;
  return { ...s, extra, upd: now };
}
export function answerExtra(s: Stored, v: { eid: string; ok: boolean }, now: number): Stored {
  check(s.extra?.id === v.eid, 409, 'Bu so‘rov o‘zgargan yoki olib tashlangan.');
  check(isActive(statusOf(s)), 409, 'Buyurtma yakunlangan yoki bekor qilingan.');
  const { extra, fixAsk, ...rest } = s;
  if (!v.ok) return { ...rest, upd: now };
  check(
    s.bill ? !s.bill.claim : !s.paidAt && !s.payOk,
    409,
    'To‘lov yuborilgan — administratorga yozing.',
  );
  const total = s.total! + extra!.sum;
  const ready = extra!.ready || s.ready;
  const deal = {
    ...(s.deal || { at: s.agreedAt || now, total: s.total! }),
    total,
    extras: [...(s.deal?.extras || []), { sum: extra!.sum, why: extra!.why, at: now }].slice(
      -HISTORY,
    ),
  };
  return plain({
    ...rest,
    total,
    ready,
    deal: { ...deal, ready },
    // haq evaziga so'ralgan tuzatish: rozilikdan keyin ish yana boshlanadi
    ...(fixAsk
      ? { status: 'work' as const, stage: 'work' as const, fixUsed: (s.fixUsed || 0) + 1 }
      : {}),
    upd: now,
  });
}

/* ---------- 🔁 tuzatish ---------- */
/** Bepul tuzatish qolgan bo'lsa ish qaytadan ochiladi; tugagan bo'lsa narxi kelishiladi (holat o'zgarmaydi). */
export function askFix(s: Stored, text: string, now: number): { next: Stored; free: boolean } {
  check(statusOf(s) === 'review', 409, 'Tuzatishni natija yuborilgandan keyin so‘rash mumkin.');
  const used = s.fixUsed || 0;
  if (s.fixes !== undefined && used >= s.fixes) {
    check(!s.fixAsk, 409, 'Tuzatish so‘rovingiz yuborilgan. Narxi aytilishini kuting.');
    check(
      s.bill || !s.payOk,
      409,
      'Bepul tuzatishlar tugagan. Qo‘shimcha ish uchun yangi buyurtma oching.',
    );
    return { next: { ...s, fixAsk: { text, at: now }, upd: now }, free: false };
  }
  return {
    next: { ...s, status: 'work', stage: 'work', fixUsed: used + 1, upd: now },
    free: true,
  };
}

/* ---------- 📅 yangi muddat ---------- */
export function askMove(
  s: Stored,
  v: { to: string; why: string },
  by: 'user' | 'team',
  now: number,
): Stored {
  check(statusOf(s) === 'work', 409, 'Muddatni ish tugamaguncha o‘zgartirish mumkin.');
  check(s.ready || s.due, 409, 'Bu buyurtmada muddat hali kelishilmagan.');
  futureDay(v.to, now);
  check(v.to !== s.ready, 400, 'Bu — hozirgi muddatning o‘zi.');
  if (s.move && s.move.by !== by)
    throw stale('Ikkinchi tomon ham yangi muddat so‘ragan. Javob bering.');
  return { ...s, move: { to: v.to, why: v.why, by, at: now }, upd: now };
}
export function answerMove(
  s: Stored,
  v: { to: string; ok: boolean },
  by: 'user' | 'team',
  now: number,
): Stored {
  const m = s.move;
  check(m && m.by !== by, 409, 'Javob kutilayotgan muddat so‘rovi yo‘q.');
  if (m!.to !== v.to) throw stale('Muddat so‘rovi o‘zgargan. Yangisini ko‘ring.');
  const { move: _, ...rest } = s;
  if (!v.ok) return { ...rest, upd: now };
  check(statusOf(s) === 'work', 409, 'Buyurtma yakunlangan yoki topshirilgan.');
  return plain({
    ...rest,
    ready: m!.to,
    ...(s.deal ? { deal: { ...s.deal, ready: m!.to } } : {}),
    moves: [...(s.moves || []), { from: s.ready, to: m!.to, by: m!.by, at: now }].slice(-HISTORY),
    upd: now,
  });
}

/* ---------- ⏰ muddat xabari ---------- */
/** Hozir yuboriladigan xabar turi; shu muddat uchun avval yuborilgan bo'lsa — yo'q (told). */
export function dueAlert(s: Stored, now: number): 'near' | 'late' | undefined {
  if (statusOf(s) !== 'work' || !s.ready) return;
  const state = dueState(s.ready, now);
  return state && s.told?.[state] !== s.ready ? state : undefined;
}
const statusOf = (s: Stored) =>
  s.status === 'review' || s.status === 'done' || s.status === 'cancel' ? s.status : 'work';
