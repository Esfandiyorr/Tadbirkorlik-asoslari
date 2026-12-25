import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { SUM_MAX, splitNet, toTiyin } from '../../commerce/money';
import { METHODS } from '../../commerce/types';
import { ApiError, check } from '../auth';
import { notifyTexts } from '../cms/notify';
import { query, transaction } from '../unistay/db';
import { bookRefund } from './book';
import {
  decide,
  lockPurchase,
  netOf,
  newKey,
  purchaseRow,
  requireFinance,
  rowsOf,
  type Db,
  type Purchase,
} from './core';
import { notice, pushLater } from './notices';
import { orderPathOf } from './orders';
import { sumText } from './products';
import { incomeFacts, incomeFields } from './review';
import { onRefunded } from './rewards';
import { pgSiteEditOn } from '../unistay/site-store';
import type { Stored } from '../services';

/* ↩️ 15/16.1: pul qaytarish ikki qadam. «Qaytarish tasdiqlandi» (approved) — summa band qilinadi, pul hali ketmagan;
   «Pul qaytarildi» (done) — bankda tekshirilgach bir marta yoziladi. Asl tushum o'zgarmaydi: manfiy qator qo'shiladi.
   Faqat shu xaridga ta'sir qiladi: boshqa kurslar, bepul ruxsatlar va ballarga tegilmaydi. */
export const refundInput = z
  .object({
    op: z.literal('refund'),
    purchase: z.string().max(60),
    amount: z.number().positive().max(SUM_MAX),
    reason: z.string().trim().min(3, 'Sababni yozing.').max(300),
    /** to'liq qaytarilsa ham kirish huquqi qolsinmi */
    keep: z.boolean(),
  })
  .strict();
export const refundDoneInput = z
  .object({
    op: z.literal('refundDone'),
    id: z.string().max(60),
    method: z.enum(METHODS),
    ...incomeFields,
  })
  .strict();
export const refundOffInput = z
  .object({
    op: z.literal('refundOff'),
    id: z.string().max(60),
    reason: z.string().trim().min(3, 'Sababni yozing.').max(300),
  })
  .strict();

/** Qarordan oldin ko'rsatiladi: kimdan qancha ayriladi va kirish huquqiga nima bo'ladi. */
export async function refundPreview(a: Actor, id: string, sum: number) {
  await requireFinance(a);
  const [r] = await query<Record<string, unknown>>('select * from purchases where id = $1', [id]);
  if (!r) throw new ApiError(404, 'Buyurtma topilmadi.');
  return previewOf(purchaseRow(r), toTiyin(sum));
}
/** Qaytarish mumkin bo'lgan qoldiq: qaytarishga band qilingan va bahsda turgan summalar ayrilgan. */
export const freeOf = (p: Purchase) => netOf(p) - p.held - p.asked;
export function previewOf(p: Purchase, amount: number) {
  const free = freeOf(p);
  const ok = amount > 0 && amount <= free;
  const now = { payee: p.payee_booked, surplus: p.surplus_booked };
  const next = splitNet(netOf(p) - p.held - (ok ? amount : 0), {
    amount: p.amount,
    payeeFull: p.payee_full,
  });
  const full = ok && amount === netOf(p) - p.held;
  return {
    max: free,
    ok,
    full,
    payee: Math.max(0, now.payee - next.payee),
    platform: ok ? amount - (now.payee - next.payee) - (now.surplus - next.surplus) : 0,
    surplus: now.surplus - next.surplus,
    /** to'liq qaytarilganda huquq yopiladi, qisman qaytarishda saqlanadi */
    closes: full && p.state === 'paid',
  };
}

/** Tasdiqlash (tranzaksiya ichida): summa band bo'ladi. Oldingi qaytarishlar bilan jami to'langan puldan oshmaydi. */
export async function approveRefund(
  c: Db,
  by: string,
  p: Purchase,
  v: { amount: number; reason: string; keep: boolean; caseId?: string; quiet?: boolean },
): Promise<string> {
  const free = freeOf(p);
  check(
    v.amount > 0 && v.amount <= free,
    409,
    `Ko‘pi bilan ${sumText(Math.max(0, free))} qaytarish mumkin.` +
      (p.asked ? ` ${sumText(p.asked)} ochiq murojaatda — avval o‘shanga qaror chiqaring.` : ''),
  );
  const id = newKey('r_');
  await c.query(
    `insert into refunds (id, purchase_id, case_id, amount, reason, keep_access, approved_by)
     values ($1,$2,$3,$4,$5,$6,$7)`,
    [id, p.id, v.caseId || null, v.amount, v.reason, v.keep, by],
  );
  await c.query(
    'update purchases set held = held + $2, updated_at = now(), v = v + 1 where id = $1',
    [p.id, v.amount],
  );
  await decide(c, {
    by,
    action: 'refund.approved',
    target: 'p:' + p.id,
    reason: v.reason,
    data: { refund: id, amount: v.amount, keep: v.keep },
  });
  if (v.quiet) return id;
  const T = await notifyTexts();
  await notice(c, {
    key: 'refund:' + id,
    to: p.user_id,
    title: T('refund-ok.title'),
    body: T('refund-ok.text', { title: p.title, sum: sumText(v.amount) }),
    url: '/#xaridlar/' + p.id,
  });
  return id;
}
export async function makeRefund(a: Actor, v: z.infer<typeof refundInput>) {
  await requireFinance(a);
  await transaction(async (c) => {
    const p = await lockPurchase(c, v.purchase);
    await approveRefund(c, a.id, p, { amount: toTiyin(v.amount), reason: v.reason, keep: v.keep });
  });
  pushLater();
}
type RefundRow = {
  id: string;
  purchase_id: string;
  amount: string;
  state: string;
  keep_access: boolean;
};
async function lockRefund(c: Db, id: string) {
  const [ref] = await rowsOf<{ purchase_id: string }>(
    c,
    'select purchase_id from refunds where id = $1',
    [id],
  );
  if (!ref) throw new ApiError(404, 'Qaytarish topilmadi.');
  const p = await lockPurchase(c, ref.purchase_id);
  const [r] = await rowsOf<RefundRow>(c, 'select * from refunds where id = $1 for update', [id]);
  check(
    r.state === 'approved',
    409,
    r.state === 'done'
      ? 'Bu qaytarish allaqachon yozilgan — ikkinchi marta hisoblanmaydi.'
      : 'Bu qaytarish bekor qilingan.',
  );
  return { p, r };
}
/** «Pul qaytarildi»: bankdagi haqiqiy chiqim raqami bilan, bir marta. */
export async function finishRefund(a: Actor, v: z.infer<typeof refundDoneInput>) {
  await requireFinance(a);
  const f = incomeFacts(v);
  await transaction(async (c) => {
    const { p, r } = await lockRefund(c, v.id);
    check(
      f.amount === Number(r.amount),
      409,
      `Tasdiqlangan summa ${sumText(Number(r.amount))}. Boshqa summa bo‘lsa, avval qaytarishni bekor qilib, yangisini oching.`,
    );
    const decision = await decide(c, {
      by: a.id,
      action: 'refund.done',
      target: 'p:' + p.id,
      data: { refund: r.id, amount: f.amount },
    });
    const b = await bookRefund(c, p, {
      method: v.method,
      op: f.op,
      at: f.at,
      amount: f.amount,
      decision,
      refund: r.id,
    });
    await c.query(
      `update refunds set state = 'done', done_by = $2, done_at = now(), v = v + 1 where id = $1`,
      [r.id, a.id],
    );
    if (b.closed && !r.keep_access)
      await c.query('update purchases set access = false where id = $1', [p.id]);
    if (b.closed && r.keep_access && p.kind === 'service')
      await pgSiteEditOn<Stored>(c as never, orderPathOf(p.product), (s) =>
        s ? { ...s, dlOpen: true } : (undefined as never),
      );
    await onRefunded(c, b.purchase, b.closed);
    const T = await notifyTexts();
    await notice(c, {
      key: 'refunded:' + r.id,
      to: p.user_id,
      title: T('refund-done.title'),
      body: T('refund-done.text', { title: p.title, sum: sumText(f.amount) }),
      url: '/#xaridlar/' + p.id,
    });
  });
  pushLater();
}
export async function cancelRefund(a: Actor, v: z.infer<typeof refundOffInput>) {
  await requireFinance(a);
  await transaction(async (c) => {
    const { p, r } = await lockRefund(c, v.id);
    await c.query(`update refunds set state = 'cancelled', v = v + 1 where id = $1`, [r.id]);
    await c.query(
      'update purchases set held = held - $2, updated_at = now(), v = v + 1 where id = $1',
      [p.id, r.amount],
    );
    await decide(c, {
      by: a.id,
      action: 'refund.cancelled',
      target: 'p:' + p.id,
      reason: v.reason,
      data: { refund: r.id },
    });
  });
}
