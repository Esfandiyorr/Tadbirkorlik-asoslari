import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { SUM_MAX, SUM_MIN, toTiyin } from '../../commerce/money';
import { tashMs } from '../../commerce/time';
import type {
  ClaimNote,
  ClaimView,
  PayStatus,
  ProductKind,
  PurchaseView,
} from '../../commerce/types';
import { ApiError, check } from '../auth';
import { notifyTexts } from '../cms/notify';
import { openImage } from '../media-files';
import { query, transaction } from '../unistay/db';
import { fileStore } from '../unistay/files';
import {
  decide,
  financeRight,
  financeSettings,
  lockPurchase,
  newKey,
  newOrderNo,
  purchaseRow,
  restOf,
  rowsOf,
  type Db,
  type Purchase,
} from './core';
import {
  discountHeld,
  discountInfo,
  discountNames,
  releaseDiscount,
  reserveDiscount,
  type DiscountPick,
} from './discounts';
import { notice, pushLater } from './notices';
import { syncOrder } from './orders';
import { promoCode } from './promo';
import { productOf, shareOf, type Product } from './products';
import { activeRequisites, hasCardNumber, openMethods } from './requisites';
import { chiefIds } from './people';

/* 🧾 15: xaridorning to'lov yo'li. Bitta mahsulot — bitta faol xarid — bitta buyurtma raqami: qayta bosilsa ham,
   ikki oynadan bosilsa ham o'sha buyurtma ochiladi (bazadagi purchases_active_key). «To'lov qildim» — faqat xabar:
   u hech narsani ochmaydi, qarorni vakolatli administrator bankdagi tushumni ko'rib beradi (review.ts). */

const HOUR = 3600_000;
const ms = (d: Date | string | null) => (d ? new Date(d).getTime() : 0);

type ClaimRowDb = {
  id: string;
  purchase_id: string;
  user_id: string;
  payer: string;
  amount: string;
  paid_at: Date;
  op_no: string;
  receipt: string | null;
  state: ClaimView['state'];
  thread: ClaimNote[];
  reason: string;
  late: boolean;
  created_at: Date;
  v: number;
};
export const claimView = (c: ClaimRowDb): ClaimView => ({
  id: c.id,
  state: c.state,
  payer: c.payer,
  amount: Number(c.amount),
  paidAt: ms(c.paid_at),
  opNo: c.op_no,
  receipt: !!c.receipt,
  thread: c.thread || [],
  reason: c.reason,
  late: c.late,
  at: ms(c.created_at),
});

/** Xaridlar egasiga ko'rinadigan holda: oxirgi xabari va qaytarishlari bilan. */
async function viewAll(list: Purchase[]): Promise<PurchaseView[]> {
  if (!list.length) return [];
  const ids = list.map((p) => p.id);
  const [claims, refunds, disc] = await Promise.all([
    query<ClaimRowDb>(
      `select distinct on (purchase_id) * from pay_claims where purchase_id = any($1)
        order by purchase_id, created_at desc, id desc`,
      [ids],
    ),
    query<{
      purchase_id: string;
      amount: string;
      state: 'approved' | 'done' | 'cancelled';
      approved_at: Date;
      done_at: Date | null;
    }>(
      `select purchase_id, amount, state, approved_at, done_at from refunds
        where purchase_id = any($1) and state <> 'cancelled' order by approved_at`,
      [ids],
    ),
    discountNames(list),
  ]);
  return list.map((p): PurchaseView => {
    const claim = claims.find((x) => x.purchase_id === p.id);
    const cut = disc(p);
    return {
      id: p.id,
      no: p.no,
      kind: p.kind,
      product: p.product,
      title: p.title,
      list: p.list_amount,
      discount: p.discount,
      amount: p.amount,
      received: p.received,
      returned: p.returned,
      rest: restOf(p),
      until: ms(p.price_until),
      state: p.state,
      access: p.access,
      at: ms(p.created_at),
      ...(p.paid_at ? { paidAt: ms(p.paid_at) } : {}),
      ...(claim ? { claim: claimView(claim) } : {}),
      refunds: refunds
        .filter((r) => r.purchase_id === p.id)
        .map((r) => ({
          amount: Number(r.amount),
          state: r.state,
          at: ms(r.done_at || r.approved_at),
        })),
      ...(cut ? { disc: cut } : {}),
    };
  });
}

const ACTIVE = `select * from purchases where user_id = $1 and kind = $2 and product = $3
  order by (state in ('open', 'paid')) desc, created_at desc limit 1`;
async function lastPurchase(a: Actor, kind: ProductKind, product: string) {
  const [r] = await query<Record<string, unknown>>(ACTIVE, [a.id, kind, product]);
  return r ? purchaseRow(r) : null;
}

/** Bitta mahsulot bo'yicha holat: narx, to'lash mumkinmi, ochiq buyurtma va qayerga o'tkazish. Hech narsa yozilmaydi. */
export async function payStatus(a: Actor, kind: ProductKind, product: string): Promise<PayStatus> {
  const [settings, item, last] = await Promise.all([
    financeSettings(),
    productOf(a, kind, product),
    lastPurchase(a, kind, product),
  ]);
  const methods = await openMethods(settings);
  // bekor qilingan xarid — xuddi bo'lmagandek; to'liq qaytarilgani tarix sifatida ko'rinadi
  const shown = last && last.state !== 'cancelled' ? last : null;
  const [purchase] = shown ? await viewAll([shown]) : [];
  const open = purchase?.state === 'open' ? purchase : undefined;
  let why = item.why;
  // shu xaridning o'zi uchun keyinroq bepul ruxsat berilgan bo'lsa ham pul so'ralmaydi
  if (!why && !open && !(await shareOf(item, item.price || 1, item.price || 1))) why = 'share';
  if (purchase?.state === 'paid') why = 'owned';
  const can = !why && methods.length > 0;
  return {
    kind,
    product,
    title: item.title || purchase?.title || '',
    ...(item.price ? { price: item.price } : {}),
    can,
    ...(why ? { why } : {}),
    ...(purchase ? { purchase } : {}),
    ...(open && !why && methods.includes('bank') ? { to: (await activeRequisites())! } : {}),
    methods: why ? [] : methods,
    ...(can ? await discountInfo(a, kind) : {}),
  };
}

const STOP_TEXT: Record<NonNullable<PayStatus['why']>, string> = {
  owned: 'Bu mahsulot sizga allaqachon ochiq — qayta to‘lash kerak emas.',
  free: 'Bu kurs bepul — to‘lash kerak emas.',
  price: 'Bu kursning narxi hali belgilanmagan. Administratorga yozing.',
  closed: 'Bu kurs hali ochilmagan.',
  share: 'Sotuv shartlari hali tasdiqlanmagan. Birozdan keyin urinib ko‘ring.',
  agree: 'Avval narx kelishiladi va buyurtma qabul qilinadi, keyin to‘lash ochiladi.',
  legacy: 'Yuborgan chekingiz tekshirilmoqda. Qayta pul o‘tkazmang.',
  paid: 'Bu buyurtma to‘langan.',
  gone: 'Topilmadi yoki bekor qilingan.',
};
export const PAY_CLOSED =
  'To‘lov hozircha ochilmagan: qabul qiluvchi rekvizitlari kiritilmagan. Pul o‘tkazmang.';

/** «To'lash»: buyurtma ochiladi yoki mavjudi qaytariladi. Narx muddati o'tgan va hech narsa to'lanmagan bo'lsa —
    yangi narx bilan yangilanadi, raqami o'zgarmaydi. */
export async function openPurchase(
  a: Actor,
  kind: ProductKind,
  product: string,
  pick: DiscountPick = {},
): Promise<PayStatus> {
  const [settings, item] = await Promise.all([financeSettings(), productOf(a, kind, product)]);
  const methods = await openMethods(settings);
  const last = await lastPurchase(a, kind, product);
  if (last?.state === 'paid') return payStatus(a, kind, product);
  check(!item.why, 409, STOP_TEXT[item.why || 'gone']);
  check(methods.length, 409, PAY_CLOSED);
  const list = item.price!;
  check(list >= toTiyin(SUM_MIN) && list <= toTiyin(SUM_MAX), 409, 'Narx chegaradan tashqarida.');
  check(await shareOf(item, list, list), 409, STOP_TEXT.share);
  const until = new Date(Date.now() + settings.priceHours * HOUR);
  await transaction(async (c) => {
    const find = async () => {
      const [r] = await rowsOf<Record<string, unknown>>(
        c,
        `select * from purchases where user_id = $1 and kind = $2 and product = $3
            and state in ('open', 'paid') for update`,
        [a.id, kind, product],
      );
      return r ? purchaseRow(r) : null;
    };
    let p = await find();
    const fresh = !p;
    if (!p) {
      const share = (await shareOf(item, list, list))!;
      await c.query(
        `insert into purchases (id, no, user_id, kind, product, title, list_amount, amount, payee_id,
                                payee_kind, payee_bps, payee_full, discount_by, rule_id, price_until, item)
         values ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         on conflict (user_id, kind, product) where state in ('open', 'paid') do nothing`,
        [
          newKey('p_'),
          newOrderNo(),
          a.id,
          kind,
          product,
          item.title,
          list,
          item.payee,
          item.payeeKind,
          share.bps,
          share.full,
          share.by,
          share.rule,
          until,
          item.item,
        ],
      );
      p = (await find())!;
      await decide(c, {
        by: a.id,
        action: 'purchase.opened',
        target: 'p:' + p.id,
        data: { amount: p.amount },
      });
    }
    if (p.state === 'paid') return;
    const busy =
      p.received > 0 ||
      (
        await rowsOf(
          c,
          `select 1 from pay_claims where purchase_id = $1 and state in ('checking', 'question')`,
          [p.id],
        )
      ).length > 0;
    const picked = !!(pick.code || pick.bonus);
    check(!busy || !picked, 409, 'To‘lov yuborilgandan keyin chegirma o‘zgarmaydi.');
    const stale = ms(p.price_until) < Date.now() || p.list_amount !== list;
    // shu chegirmaning o'zi qayta bosilsa joy muddati cho'zilmaydi
    const same = !stale && picked && (await samePick(c, p, pick));
    if (!busy && !same && (fresh ? picked : picked || stale))
      await price(c, a, item, p, list, until, pick);
    if (kind === 'service') await syncOrder(c, await lockPurchase(c, p.id));
    // promokoddagi oxirgi joylarga ko'pchilik talashsa ham navbat yetib borsin
  }, 12);
  pushLater();
  return payStatus(a, kind, product);
}
async function samePick(c: Db, p: Purchase, pick: DiscountPick) {
  if (pick.bonus) return p.disc_kind === 'bonus' && p.disc_ref === pick.bonus && !pick.code;
  if (p.disc_kind !== 'promo' || !(await discountHeld(c, p))) return false;
  const [k] = await rowsOf<{ code: string }>(c, 'select code from promo_codes where id = $1', [
    p.disc_ref,
  ]);
  return k?.code === promoCode(pick.code || '');
}
/** Xaridga narx, chegirma va ulush shartlarini yozish (hali hech narsa to'lanmagan bo'lsa). */
async function price(
  c: Db,
  a: Actor,
  item: Product,
  p: Purchase,
  list: number,
  until: Date,
  pick: DiscountPick,
) {
  await releaseDiscount(c, p.id);
  const d = await reserveDiscount(c, a, item, p.id, list, pick);
  const amount = list - (d?.off || 0);
  const share = await shareOf(item, list, amount, d?.by);
  check(share, 409, STOP_TEXT.share);
  await c.query(
    `update purchases set title = $2, list_amount = $3, discount = $4, amount = $5, disc_kind = $6, disc_ref = $7,
            payee_id = $8, payee_kind = $9, payee_bps = $10, payee_full = $11, discount_by = $12, rule_id = $13,
            price_until = $14, updated_at = now(), v = v + 1
      where id = $1`,
    [
      p.id,
      item.title,
      list,
      d?.off || 0,
      amount,
      d?.off ? d.kind : null,
      d?.off ? d.ref : null,
      item.payee,
      item.payeeKind,
      share!.bps,
      share!.full,
      share!.by,
      share!.rule,
      until,
    ],
  );
  await decide(c, {
    by: a.id,
    action: d ? 'purchase.discount' : 'purchase.repriced',
    target: 'p:' + p.id,
    data: { from: p.amount, to: amount },
  });
}

/** Chegirmani olib tashlash. */
export async function dropDiscount(a: Actor, id: string): Promise<PayStatus> {
  const p = await mine(a, id);
  const settings = await financeSettings();
  const item = await productOf(a, p.kind, p.product);
  check(!item.why && item.price, 409, STOP_TEXT[item.why || 'price']);
  await transaction(async (c) => {
    const now = await lockPurchase(c, id);
    await requireIdle(c, now);
    await price(
      c,
      a,
      item,
      now,
      item.price!,
      new Date(Date.now() + settings.priceHours * HOUR),
      {},
    );
    if (now.kind === 'service') await syncOrder(c, await lockPurchase(c, id));
  });
  return payStatus(a, p.kind, p.product);
}

export async function mine(a: Actor, id: string): Promise<Purchase> {
  const [r] = await query<Record<string, unknown>>(
    'select * from purchases where id = $1 and user_id = $2',
    [id, a.id],
  );
  if (!r) throw new ApiError(404, 'Buyurtma topilmadi.');
  return purchaseRow(r);
}
async function requireIdle(c: Db, p: Purchase) {
  check(p.state === 'open' && !p.received, 409, 'To‘lov qilingan buyurtma o‘zgarmaydi.');
  const open = await rowsOf(
    c,
    `select 1 from pay_claims where purchase_id = $1 and state in ('checking', 'question')`,
    [p.id],
  );
  check(!open.length, 409, 'To‘lov tekshirilmoqda. Qarorni kuting.');
}
/** Hali to'lanmagan buyurtmani bekor qilish. */
export async function cancelPurchase(a: Actor, id: string) {
  await mine(a, id);
  await transaction(async (c) => {
    const p = await lockPurchase(c, id);
    if (p.state === 'cancelled') return;
    await requireIdle(c, p);
    await closePurchase(c, a.id, p, 'Xaridor bekor qildi');
  });
}
export async function closePurchase(c: Db, by: string | null, p: Purchase, reason: string) {
  await releaseDiscount(c, p.id);
  await c.query(
    `update purchases set state = 'cancelled', updated_at = now(), v = v + 1 where id = $1`,
    [p.id],
  );
  await decide(c, { by, action: 'purchase.cancelled', target: 'p:' + p.id, reason });
  if (p.kind === 'service') await syncOrder(c, { ...p, state: 'cancelled' });
}
/** Xizmat buyurtmasi bekor bo'lyapti: to'lanmagan xaridi yopiladi, pul kelgan bo'lsa — avval qaytarish kerak. */
export async function orderClosing(by: string, product: string) {
  await transaction(async (c) => {
    const [r] = await rowsOf<Record<string, unknown>>(
      c,
      `select * from purchases where kind = 'service' and product = $1 and state in ('open', 'paid') for update`,
      [product],
    );
    if (!r) return;
    const p = purchaseRow(r);
    check(
      p.received === p.returned && !p.held,
      409,
      'Bu buyurtma bo‘yicha pul olingan. Avval «Qaytarish»ni rasmiylashtiring, keyin bekor qiling.',
    );
    if (p.state === 'open') {
      await requireIdle(c, { ...p, received: 0 });
      await closePurchase(c, by, p, 'Buyurtma bekor qilindi');
    }
  });
}

export async function myPurchases(a: Actor): Promise<PurchaseView[]> {
  const rows = await query<Record<string, unknown>>(
    `select * from purchases where user_id = $1 and state <> 'cancelled' order by updated_at desc limit 100`,
    [a.id],
  );
  return viewAll(rows.map(purchaseRow));
}

/* ---------- 📨 «To'lov qildim» ---------- */
const NO_CARD = 'To‘liq karta raqamini yozmang. Faqat karta egasining ismi, summa va vaqt yetarli.';
const words = (min: number, max: number, message: string) =>
  z
    .string()
    .transform((v) =>
      v
        .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .pipe(z.string().min(min, message).max(max))
    .refine((v) => !hasCardNumber(v), NO_CARD);
const claimFields = {
  payer: words(3, 120, 'Karta egasining ism-familiyasini yozing.'),
  amount: z.number().positive().max(SUM_MAX),
  date: z.string(),
  time: z.string(),
  opNo: words(0, 60, ''),
};
export const claimInput = z
  .object({
    op: z.literal('claim'),
    id: z.string().max(60),
    /** to'langan buyurtmaga xato bilan ikkinchi marta o'tkazilgan pul */
    second: z.boolean().optional(),
    ...claimFields,
  })
  .strict();
export const answerInput = z
  .object({
    op: z.literal('answer'),
    id: z.string().max(60),
    text: words(1, 500, 'Javobni yozing.'),
    fix: z.object(claimFields).strict().optional(),
  })
  .strict();

function factsOf(v: { payer: string; amount: number; date: string; time: string; opNo: string }) {
  const at = tashMs(v.date, v.time);
  check(at !== null, 400, 'Sana va vaqtni to‘g‘ri kiriting.');
  check(at! <= Date.now() + 10 * 60_000, 400, 'To‘lov vaqti kelajakda bo‘lmasin.');
  check(at! > Date.now() - 180 * 24 * HOUR, 400, 'Sana juda eski. Administratorga yozing.');
  const amount = toTiyin(v.amount);
  check(amount >= 100, 400, 'O‘tkazilgan summani yozing.');
  return { payer: v.payer, amount, at: new Date(at!), opNo: v.opNo };
}

export const RECEIPT = 'pay-receipt';
/** Chek rasmi: tur va mazmun baytlardan tekshiriladi, qayta chiziladi (joylashuv kabi yashirin ma'lumot qolmaydi)
    va yopiq omborga tushadi. */
export async function storeReceipt(a: Actor, bytes: Buffer) {
  const img = await openImage(bytes, { min: 60 });
  const { default: sharp } = await import('sharp');
  const body = await sharp(img.bytes)
    .resize({ width: 1600, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => check(false, 400, 'Rasm ochilmadi — boshqa fayl tanlang.') as never);
  return fileStore().put({ body, contentType: 'image/webp', purpose: RECEIPT, ownerId: a.id });
}
const dropFile = (id: string | undefined) =>
  id
    ? fileStore()
        .remove(id)
        .catch(() => {})
    : undefined;

async function tellTeam(c: Db, key: string, id: string) {
  const T = await notifyTexts();
  for (const to of await chiefIds(c))
    await notice(c, {
      key: key + ':' + to,
      to,
      title: T('pay-team.title'),
      body: T('pay-team.text'),
      url: '/#ishlar/tolov/' + id,
    });
}

/** Xabar yuborish. Ochiq xabar bo'lsa yangisi yaratilmaydi — o'shaning holati qaytadi. */
export async function submitClaim(
  a: Actor,
  v: z.infer<typeof claimInput>,
  receipt?: Buffer,
): Promise<PayStatus> {
  const p0 = await mine(a, v.id);
  const facts = factsOf(v);
  const file = receipt ? await storeReceipt(a, receipt) : undefined;
  let used = false;
  try {
    await transaction(async (c) => {
      used = false;
      const p = await lockPurchase(c, v.id);
      const [open] = await rowsOf<{ id: string }>(
        c,
        `select id from pay_claims where purchase_id = $1 and state in ('checking', 'question')`,
        [p.id],
      );
      if (open) return;
      check(
        p.state === 'open' || (p.state === 'paid' && v.second),
        409,
        p.state === 'paid' ? STOP_TEXT.paid : STOP_TEXT.gone,
      );
      const id = newKey('c_');
      const r = await c.query(
        `insert into pay_claims (id, purchase_id, user_id, payer, amount, paid_at, op_no, receipt, late)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         on conflict (purchase_id) where state in ('checking', 'question') do nothing`,
        [
          id,
          p.id,
          a.id,
          facts.payer,
          facts.amount,
          facts.at,
          facts.opNo,
          file?.id || null,
          p.state === 'open' && !p.received && ms(p.price_until) < Date.now(),
        ],
      );
      if (!r.rowCount) return;
      used = true;
      if (p.kind === 'service') await syncOrder(c, p);
      await tellTeam(c, 'claim:' + id, id);
    });
  } finally {
    if (!used) await dropFile(file?.id);
  }
  pushLater();
  return payStatus(a, p0.kind, p0.product);
}
/** Administrator savoliga javob — o'sha so'rovning o'zida; ma'lumotni tuzatish va chek qo'shish mumkin. */
export async function answerClaim(
  a: Actor,
  v: z.infer<typeof answerInput>,
  receipt?: Buffer,
): Promise<PayStatus> {
  const facts = v.fix ? factsOf(v.fix) : null;
  const file = receipt ? await storeReceipt(a, receipt) : undefined;
  let old: string | null = null,
    done = false,
    where: Purchase | undefined;
  try {
    await transaction(async (c) => {
      done = false;
      const [ref] = await rowsOf<{ purchase_id: string }>(
        c,
        'select purchase_id from pay_claims where id = $1 and user_id = $2',
        [v.id, a.id],
      );
      if (!ref) throw new ApiError(404, 'So‘rov topilmadi.');
      const p = (where = await lockPurchase(c, ref.purchase_id));
      const [cl] = await rowsOf<ClaimRowDb>(
        c,
        'select * from pay_claims where id = $1 for update',
        [v.id],
      );
      check(cl.state === 'question', 409, 'Bu so‘rovda javob kutilayotgan savol yo‘q.');
      check((cl.thread || []).length < 40, 429, 'Yozishma juda uzun bo‘lib ketdi.');
      old = file ? cl.receipt : null;
      await c.query(
        `update pay_claims set state = 'checking', thread = thread || $2::jsonb, payer = $3, amount = $4,
                paid_at = $5, op_no = $6, receipt = $7, updated_at = now(), v = v + 1
          where id = $1`,
        [
          v.id,
          JSON.stringify([{ by: 'user', text: v.text, at: Date.now() }]),
          facts?.payer ?? cl.payer,
          facts?.amount ?? cl.amount,
          facts?.at ?? cl.paid_at,
          facts?.opNo ?? cl.op_no,
          file?.id || cl.receipt,
        ],
      );
      done = true;
      if (p.kind === 'service') await syncOrder(c, p);
      await tellTeam(c, `claim:${v.id}:${cl.v + 1}`, v.id);
    });
  } finally {
    await dropFile(done ? old || undefined : file?.id);
  }
  pushLater();
  return payStatus(a, where!.kind, where!.product);
}

/** Chek rasmi: faqat xarid egasi va moliyaviy vakolatli administrator. Qolganlarga — «topilmadi». */
export async function openReceipt(a: Actor, claimId: string) {
  const [r] = await query<{ user_id: string; receipt: string | null }>(
    'select user_id, receipt from pay_claims where id = $1',
    [claimId],
  );
  const mayRead = !!r?.receipt && (r.user_id === a.id || (await financeRight(a)));
  const f = mayRead ? await fileStore().get(r!.receipt!) : null;
  if (!f) throw new ApiError(404, 'Chek topilmadi.');
  return f;
}
