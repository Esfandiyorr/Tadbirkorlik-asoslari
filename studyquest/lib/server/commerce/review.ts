import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { SUM_MAX, splitNet, toTiyin } from '../../commerce/money';
import { tashMs } from '../../commerce/time';
import type { ClaimNote, ClaimRow, ClaimState, ProductKind } from '../../commerce/types';
import { ApiError, check } from '../auth';
import { staleMessage } from '../admin/records';
import { notifyTexts } from '../cms/notify';
import { enrol } from '../unistay/course-groups';
import { query, transaction } from '../unistay/db';
import { bookIncome, opRef, type Booked } from './book';
import {
  decide,
  lockPurchase,
  netOf,
  purchaseRow,
  requireFinance,
  restOf,
  rowsOf,
  type Db,
  type Purchase,
} from './core';
import {
  claimDiscount,
  decideDiscount,
  discountHeld,
  discountNames,
  settleDiscount,
} from './discounts';
import { notice, pushLater } from './notices';
import { syncOrder } from './orders';
import { sumText } from './products';
import { hasCardNumber } from './requisites';
import { onPaid } from './rewards';

/* ✅ 15: «To'lovlarni tekshirish». Bitta so'rov — bitta qator. Qaror, tushum yozuvi, kurs huquqi (yoki buyurtma
   holati) va bildirishnoma bitta tranzaksiyada: xatoda hech biri qolmaydi. Bitta bank operatsiyasi faqat bitta
   buyurtmaga yoziladi — buni bazadagi ledger_op_key kafolatlaydi. */
const ms = (d: Date | string | null) => (d ? new Date(d).getTime() : 0);

type Row = Record<string, unknown> & {
  cid: string;
  cv: number;
  cstate: ClaimState;
  payer: string;
  camount: string;
  cpaid: Date;
  op_no: string;
  receipt: string | null;
  thread: ClaimNote[];
  reason: string;
  late: boolean;
  ccreated: Date;
  cupdated: Date;
  buyer: string;
  bgroup: string | null;
  payee_name: string | null;
  alike: string;
};
const SELECT = `select p.*, c.id cid, c.v cv, c.state cstate, c.payer, c.amount camount, c.paid_at cpaid, c.op_no,
    c.receipt, c.thread, c.reason, c.late, c.created_at ccreated, c.updated_at cupdated,
    u.display_name buyer, u.group_id bgroup, t.display_name payee_name,
    (select count(*) from pay_claims x where x.id <> c.id and lower(x.payer) = lower(c.payer)
        and x.amount = c.amount and x.state <> 'rejected') alike
  from pay_claims c join purchases p on p.id = c.purchase_id join users u on u.id = c.user_id
  left join users t on t.id = p.payee_id`;

function rowView(r: Row, disc: Awaited<ReturnType<typeof discountNames>>): ClaimRow {
  const p = purchaseRow(r);
  const cut = claimDiscount(p, disc(p), r.late);
  const amount = Number(r.camount);
  const after = splitNet(netOf(p) + amount, { amount: p.amount, payeeFull: p.payee_full });
  return {
    id: r.cid,
    v: r.cv,
    state: r.cstate,
    no: p.no,
    purchase: p.id,
    kind: p.kind,
    product: p.product,
    title: p.title,
    buyer: { id: p.user_id, name: r.buyer, group: r.bgroup || '' },
    payer: r.payer,
    expected: restOf(p),
    amount,
    total: p.amount,
    received: p.received,
    paidAt: ms(r.cpaid),
    at: ms(r.ccreated),
    upd: ms(r.cupdated),
    opNo: r.op_no,
    receipt: !!r.receipt,
    thread: r.thread || [],
    reason: r.reason,
    late: r.late,
    ...(cut ? { disc: cut } : {}),
    second: p.state === 'paid' && r.cstate !== 'approved',
    alike: Number(r.alike),
    opens: opensText(p),
    ...(p.payee_id
      ? { share: { payee: r.payee_name || '', amount: Math.max(0, after.payee - p.payee_booked) } }
      : {}),
  };
}
const opensText = (p: Purchase) =>
  p.kind === 'course'
    ? `«${p.title}» kursi faqat shu akkauntga ochiladi`
    : `«${p.title}» buyurtmasi «To‘langan» bo‘ladi (ish holati o‘zgarmaydi)`;

/** Ochiq so'rovlar (eskisi birinchi) yoki yaqinda qaror qilinganlari. */
export async function claimsView(a: Actor, done = false): Promise<ClaimRow[]> {
  await requireFinance(a);
  const rows = await query<Row>(
    done
      ? `${SELECT} where c.state in ('approved', 'rejected') order by c.decided_at desc nulls last limit 100`
      : `${SELECT} where c.state in ('checking', 'question') order by c.updated_at limit 300`,
  );
  const disc = await discountNames(rows.map(purchaseRow));
  return rows.map((r) => rowView(r, disc));
}
export async function claimOne(a: Actor, id: string): Promise<ClaimRow> {
  await requireFinance(a);
  const [r] = await query<Row>(`${SELECT} where c.id = $1`, [id]);
  if (!r) throw new ApiError(404, 'So‘rov topilmadi.');
  return rowView(r, await discountNames([purchaseRow(r)]));
}

const at = { id: z.string().max(60), v: z.number().int().min(0) };
const line = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max);
export const incomeFields = {
  amount: z.number().positive().max(SUM_MAX),
  opRef: line(3, 60, 'Bank ko‘chirmasidagi operatsiya raqamini yozing.'),
  date: z.string(),
  time: z.string(),
  /** «Bankda tushumni tekshirdim» */
  checked: z.literal(true, 'Avval «Bankda tushumni tekshirdim» belgisini qo‘ying.'),
};
export const approveInput = z
  .object({ op: z.literal('approve'), ...at, ...incomeFields, honor: z.boolean().optional() })
  .strict();
export const askInput = z
  .object({ op: z.literal('ask'), ...at, text: line(3, 500, 'Savolni yozing.') })
  .strict();
export const rejectInput = z
  .object({ op: z.literal('reject'), ...at, reason: line(3, 300, 'Sababni qisqa yozing.') })
  .strict();
/** Xabarsiz kelgan tushum: xaridor «To'lov qildim» ni bosmagan yoki bitta buyurtmaga ikkinchi pul tushgan. */
export const incomeInput = z
  .object({
    op: z.literal('income'),
    no: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.string().regex(/^US-[0-9A-Z]{8}$/, 'Buyurtma raqami US-XXXXXXXX ko‘rinishida.')),
    ...incomeFields,
    honor: z.boolean().optional(),
  })
  .strict();

export function incomeFacts(v: { amount: number; opRef: string; date: string; time: string }) {
  const t = tashMs(v.date, v.time);
  check(t !== null && t <= Date.now() + 10 * 60_000, 400, 'Bank vaqtini to‘g‘ri kiriting.');
  const op = opRef(v.opRef);
  check(op.length >= 3, 400, 'Bank ko‘chirmasidagi operatsiya raqamini yozing.');
  check(!hasCardNumber(op), 400, 'Bu karta raqamiga o‘xshaydi. Operatsiya raqamini yozing.');
  return { at: new Date(t!), op, amount: toTiyin(v.amount) };
}

type Claim = {
  id: string;
  v: number;
  state: ClaimState;
  user_id: string;
  amount: string;
  late: boolean;
};
/** Xarid, keyin so'rov qulflanadi (hamma joyda shu tartib). Boshqa administrator ulgurgan bo'lsa — aniq xabar. */
async function openClaim(c: Db, id: string, v: number) {
  const [ref] = await rowsOf<{ purchase_id: string }>(
    c,
    'select purchase_id from pay_claims where id = $1',
    [id],
  );
  if (!ref) throw new ApiError(404, 'So‘rov topilmadi.');
  const p = await lockPurchase(c, ref.purchase_id);
  const [cl] = await rowsOf<Claim>(
    c,
    'select id, v, state, user_id, amount, late from pay_claims where id = $1 for update',
    [id],
  );
  if (cl.state === 'approved' || cl.state === 'rejected')
    throw new ApiError(
      409,
      cl.state === 'approved'
        ? 'Bu to‘lovni boshqa administrator allaqachon tasdiqlagan.'
        : 'Bu so‘rovni boshqa administrator allaqachon rad etgan.',
      'DECIDED',
    );
  if (cl.v !== v) throw new ApiError(409, staleMessage, 'STALE');
  return { p, cl };
}
const target = (p: Pick<Purchase, 'kind' | 'product'>) =>
  p.kind === 'course' ? '/#course/' + p.product : '/#services/mine/' + p.product.split('/')[1];

/** Tushumdan keyingi umumiy qadamlar: chegirma, mukofot va xaridorga xabar. Qo'lda ham, provayderda ham shu. */
export async function afterIncome(c: Db, before: Purchase, b: Booked, key: string) {
  const T = await notifyTexts();
  const p = b.purchase;
  if (b.opened) {
    // kursga yozilish — kirish huquqidan alohida yozuv; guruhni odamning o'zi keyin kurs ichida tanlaydi
    if (p.kind === 'course') await enrol(c, p.user_id, p.product);
    await settleDiscount(c, p);
    await onPaid(c, p);
  }
  const kind = b.opened ? 'paid' : before.state === 'paid' ? 'second' : 'part';
  const url = kind === 'second' ? '/#xaridlar' : target(p);
  await notice(c, {
    key: 'paid:' + key,
    to: p.user_id,
    title: T(
      kind === 'paid' ? 'pay-ok.title' : kind === 'second' ? 'pay-second.title' : 'pay-part.title',
    ),
    body: T(
      kind === 'paid'
        ? p.kind === 'course'
          ? 'pay-ok-course.text'
          : 'pay-ok-order.text'
        : kind === 'second'
          ? 'pay-second.text'
          : 'pay-part.text',
      { title: p.title, no: p.no, rest: sumText(restOf(p)) },
    ),
    url,
  });
}

/** «Tasdiqlash». Ikki administrator bir vaqtda bossa — ikkinchisi «allaqachon tasdiqlangan» javobini oladi. */
export async function approveClaim(a: Actor, v: z.infer<typeof approveInput>) {
  await requireFinance(a);
  const f = incomeFacts(v);
  await transaction(async (c) => {
    const { p: was, cl } = await openClaim(c, v.id, v.v);
    check(was.state === 'open' || was.state === 'paid', 409, 'Bu buyurtma yopilgan.');
    const p = await decideDiscount(c, a.id, was, cl.late, v.honor);
    const decision = await decide(c, {
      by: a.id,
      action: 'claim.approved',
      target: 'c:' + cl.id,
      data: { purchase: p.id, amount: f.amount, declared: Number(cl.amount), rest: restOf(p) },
    });
    await c.query(
      `update pay_claims set state = 'approved', decided_at = now(), decided_by = $2, updated_at = now(), v = v + 1
        where id = $1`,
      [cl.id, a.id],
    );
    const b = await bookIncome(c, p, {
      method: 'bank',
      op: f.op,
      at: f.at,
      amount: f.amount,
      decision,
      claim: cl.id,
    });
    await afterIncome(c, p, b, cl.id);
  });
  pushLater();
}
export async function recordIncome(a: Actor, v: z.infer<typeof incomeInput>) {
  await requireFinance(a);
  const f = incomeFacts(v);
  await transaction(async (c) => {
    const [ref] = await rowsOf<{ id: string }>(c, 'select id from purchases where no = $1', [v.no]);
    if (!ref) throw new ApiError(404, 'Bunday buyurtma raqami yo‘q.');
    const was = await lockPurchase(c, ref.id);
    check(was.state === 'open' || was.state === 'paid', 409, 'Bu buyurtma yopilgan.');
    const open = await rowsOf(
      c,
      `select 1 from pay_claims where purchase_id = $1 and state in ('checking', 'question')`,
      [was.id],
    );
    check(!open.length, 409, 'Bu buyurtma bo‘yicha ochiq so‘rov bor — o‘sha so‘rovni tasdiqlang.');
    const p = await decideDiscount(c, a.id, was, was.price_until.getTime() < Date.now(), v.honor);
    const decision = await decide(c, {
      by: a.id,
      action: 'income.recorded',
      target: 'p:' + p.id,
      data: { amount: f.amount, rest: restOf(p) },
    });
    const b = await bookIncome(c, p, {
      method: 'bank',
      op: f.op,
      at: f.at,
      amount: f.amount,
      decision,
    });
    await afterIncome(c, p, b, 'd' + decision);
  });
  pushLater();
}

/** «Aniqlik kiritish»: savol o'sha so'rovning o'ziga yoziladi, ikkinchi to'lov so'ralmaydi. */
export async function askClaim(a: Actor, v: z.infer<typeof askInput>) {
  await requireFinance(a);
  const T = await notifyTexts();
  await transaction(async (c) => {
    const { p, cl } = await openClaim(c, v.id, v.v);
    await c.query(
      `update pay_claims set state = 'question', thread = thread || $2::jsonb, updated_at = now(), v = v + 1
        where id = $1`,
      [cl.id, JSON.stringify([{ by: 'admin', text: v.text, at: Date.now() }])],
    );
    await decide(c, { by: a.id, action: 'claim.asked', target: 'c:' + cl.id, reason: v.text });
    if (p.kind === 'service') await syncOrder(c, p);
    await notice(c, {
      key: `ask:${cl.id}:${cl.v + 1}`,
      to: cl.user_id,
      title: T('pay-ask.title'),
      body: T('pay-ask.text', { title: p.title }),
      url: '/#xaridlar/' + p.id,
    });
  });
  pushLater();
}
/** «Rad etish»: sababni xaridor ko'radi, tuzatib qayta yuborishi uchun narx yana bir kun saqlanadi. Kechikib yuborilgan
    va chegirmasi tugagan bo'lsa — cho'zilmaydi (joy boshqalarga ochilgan bo'lishi mumkin). */
export async function rejectClaim(a: Actor, v: z.infer<typeof rejectInput>) {
  await requireFinance(a);
  const T = await notifyTexts();
  await transaction(async (c) => {
    const { p, cl } = await openClaim(c, v.id, v.v);
    await c.query(
      `update pay_claims set state = 'rejected', reason = $2, decided_at = now(), decided_by = $3,
              updated_at = now(), v = v + 1 where id = $1`,
      [cl.id, v.reason, a.id],
    );
    if (!p.disc_kind || (!cl.late && (await discountHeld(c, p))))
      await c.query(
        `update purchases set price_until = greatest(price_until, now() + interval '24 hours'), updated_at = now()
          where id = $1 and state = 'open'`,
        [p.id],
      );
    await decide(c, { by: a.id, action: 'claim.rejected', target: 'c:' + cl.id, reason: v.reason });
    if (p.kind === 'service') await syncOrder(c, p);
    await notice(c, {
      key: 'reject:' + cl.id,
      to: cl.user_id,
      title: T('pay-no.title'),
      body: T('pay-no.text', { title: p.title }),
      url: '/#xaridlar/' + p.id,
    });
  });
  pushLater();
}

export type ReviewKind = ProductKind;
