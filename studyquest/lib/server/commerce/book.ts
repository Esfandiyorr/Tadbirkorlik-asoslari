import 'server-only';
import { splitNet } from '../../commerce/money';
import type { Method } from '../../commerce/types';
import { ApiError, check } from '../auth';
import { lockPurchase, netOf, rowsOf, type Db, type Purchase } from './core';
import { syncOrder } from './orders';

/* 📒 Umumiy hisobga yozish. Har qatorda: summa = sotuvchi ulushi + platforma ulushi + ortiqcha tushum. Ulushlar
   «shu paytgacha bo'lishi kerak» summaning farqi bo'lib yoziladi, shuning uchun qisman to'lov va qisman qaytarishda
   ham yig'indi asosga teng (lib/commerce/money.ts). Chaqiruvchi xaridni oldindan qulflagan bo'ladi. */
type Book = {
  method: Method | 'system';
  op: string;
  at: Date;
  amount: number;
  decision: number | null;
  claim?: string;
  refund?: string;
  note?: string;
};
export type Booked = { ledger: number; purchase: Purchase; opened: boolean; closed: boolean };

/** Bank operatsiyasi raqami: bo'sh joysiz, katta harfda — «ab 12» va «AB12» bitta raqam. */
export const opRef = (raw: string) => raw.replace(/\s+/g, '').toUpperCase();

/** Shu operatsiya raqami allaqachon qaysi xaridga yozilgan (aniq xabar uchun; asosiy to'siq — bazadagi cheklov). */
export async function requireFreshOp(c: Db, kind: string, method: string, op: string) {
  const [r] = await rowsOf<{ no: string | null }>(
    c,
    `select p.no from ledger l left join purchases p on p.id = l.purchase_id
      where l.kind = $1 and l.method = $2 and l.op_ref = $3`,
    [kind, method, op],
  );
  if (r)
    throw new ApiError(
      409,
      `Bu operatsiya raqami avval ${r.no ? r.no + ' buyurtmasiga' : 'boshqa yozuvga'} biriktirilgan. Bitta tushum faqat bitta buyurtmaga yoziladi.`,
      'OP_USED',
    );
}

async function write(
  c: Db,
  p: Purchase,
  kind: 'income' | 'refund',
  v: Book,
  net: number,
  set: { received?: number; returned?: number; held?: number },
): Promise<Booked> {
  const now = splitNet(net, { amount: p.amount, payeeFull: p.payee_full });
  const payee = now.payee - p.payee_booked,
    surplus = now.surplus - p.surplus_booked,
    amount = kind === 'income' ? v.amount : -v.amount;
  const [row] = await rowsOf<{ id: string }>(
    c,
    `insert into ledger (kind, method, op_ref, op_at, purchase_id, claim_id, refund_id, payee_id, payee_kind,
                         amount, payee_share, platform_share, surplus, decision_id, note)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) returning id`,
    [
      kind,
      v.method,
      v.op,
      v.at,
      p.id,
      v.claim || null,
      v.refund || null,
      p.payee_id,
      p.payee_kind,
      amount,
      payee,
      amount - payee - surplus,
      surplus,
      v.decision,
      v.note || '',
    ],
  );
  const wasPaid = p.state === 'paid';
  const state =
    kind === 'income'
      ? net >= p.amount || wasPaid
        ? 'paid'
        : p.state
      : net === 0
        ? 'refunded'
        : p.state;
  const opened = kind === 'income' && !wasPaid && state === 'paid';
  const [next] = await rowsOf<Record<string, unknown>>(
    c,
    `update purchases set received = $2, returned = $3, held = $4, payee_booked = $5, surplus_booked = $6,
            state = $7, access = case when $8 then kind = 'course' else access end,
            paid_at = case when $8 then now() else paid_at end, updated_at = now(), v = v + 1
      where id = $1 returning *`,
    [
      p.id,
      set.received ?? p.received,
      set.returned ?? p.returned,
      set.held ?? p.held,
      now.payee,
      now.surplus,
      state,
      opened,
    ],
  );
  const purchase = await fresh(c, next);
  return {
    ledger: Number(row.id),
    purchase,
    opened,
    closed: kind === 'refund' && state === 'refunded',
  };
}
async function fresh(c: Db, row: Record<string, unknown>) {
  const p = await lockPurchase(c, String(row.id));
  if (p.kind === 'service') await syncOrder(c, p);
  return p;
}

/** Tasdiqlangan tushum. To'liq to'langan bo'lsa kurs huquqi yoki buyurtma holati shu tranzaksiyada ochiladi. */
export async function bookIncome(c: Db, p: Purchase, v: Book): Promise<Booked> {
  check(Number.isInteger(v.amount) && v.amount > 0, 400, 'Summani to‘g‘ri kiriting.');
  await requireFreshOp(c, 'income', v.method, v.op);
  const received = p.received + v.amount;
  return write(c, p, 'income', v, received - p.returned, { received });
}
/** Bankda qaytarilgani tekshirilgan pul: asl tushum o'zgarmaydi, manfiy tuzatish yozuvi qo'shiladi. */
export async function bookRefund(c: Db, p: Purchase, v: Book): Promise<Booked> {
  check(v.amount > 0 && v.amount <= netOf(p), 409, 'Qaytarish to‘langan puldan oshib ketdi.');
  await requireFreshOp(c, 'refund', v.method, v.op);
  const returned = p.returned + v.amount;
  return write(c, p, 'refund', v, p.received - returned, {
    returned,
    held: Math.max(0, p.held - v.amount),
  });
}
/** Provayder haqi (fee) yoki uning qaytgani (fee_back): faqat platforma ulushidan. */
export async function bookFee(
  c: Db,
  p: Purchase,
  kind: 'fee' | 'fee_back',
  v: Omit<Book, 'claim' | 'refund'>,
) {
  check(v.amount > 0, 400, 'Summani to‘g‘ri kiriting.');
  await requireFreshOp(c, kind, v.method, v.op);
  const amount = kind === 'fee' ? -v.amount : v.amount;
  await c.query(
    `insert into ledger (kind, method, op_ref, op_at, purchase_id, amount, platform_share, decision_id, note)
     values ($1,$2,$3,$4,$5,$6,$6,$7,$8)`,
    [kind, v.method, v.op, v.at, p.id, amount, v.decision, v.note || ''],
  );
}
/** Ijrochi (o'qituvchi) o'zgardi yoki keyin biriktirildi: yozilgan ulush yangisiga o'tadi, jami pul o'zgarmaydi. */
export async function movePayee(
  c: Db,
  p: Purchase,
  to: {
    id: string | null;
    kind: 'teacher' | 'executor' | null;
    bps: number;
    full: number;
    rule: number | null;
  },
  decision: number,
) {
  const line = async (id: string | null, kind: string | null, share: number) => {
    if (id && share)
      await c.query(
        `insert into ledger (kind, method, op_at, purchase_id, payee_id, payee_kind, amount, payee_share,
                             platform_share, decision_id, note)
         values ('adjust', 'system', now(), $1, $2, $3, 0, $4, $5, $6, 'ijrochi o‘zgardi')`,
        [p.id, id, kind, share, -share, decision],
      );
  };
  await line(p.payee_id, p.payee_kind, -p.payee_booked);
  const booked = splitNet(netOf(p), { amount: p.amount, payeeFull: to.full }).payee;
  await line(to.id, to.kind, booked);
  await c.query(
    `update purchases set payee_id = $2, payee_kind = $3, payee_bps = $4, payee_full = $5, rule_id = $6,
            payee_booked = $7, updated_at = now(), v = v + 1 where id = $1`,
    [p.id, to.id, to.kind, to.bps, to.full, to.rule, to.id ? booked : 0],
  );
}
