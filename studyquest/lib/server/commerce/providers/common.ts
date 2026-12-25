import 'server-only';
import { bookIncome } from '../book';
import { decide, lockPurchase, purchaseRow, restOf, rowsOf, type Db, type Purchase } from '../core';
import { afterIncome } from '../review';
import type { Provider } from './index';

/* 🔌 Click va Payme uchun umumiy qism. To'lov faqat provayder serverining imzolangan xabari bilan qabul qilinadi:
   brauzerdagi «to'landi» yoki qaytish sahifasi hech narsani ochmaydi. Kechikkan yoki takror xabar qo'lda
   tasdiqlangan xaridni ikkinchi marta hisoblamaydi — xarid to'langan bo'lsa provayderga «qabul qilinmaydi» deyiladi
   va pul mijozga provayderning o'zida qaytadi. */
export type Tx = {
  provider: Provider;
  tx_id: string;
  prepare_id: string;
  purchase_id: string;
  amount: string;
  state: 'created' | 'performed' | 'cancelled';
  reason: number | null;
  provider_time: string;
  created_at: Date;
  performed_at: Date | null;
  cancelled_at: Date | null;
};
export async function byNumber(c: Db, no: string): Promise<Purchase | null> {
  if (!/^US-[0-9A-Z]{8}$/.test(no)) return null;
  const [r] = await rowsOf<Record<string, unknown>>(
    c,
    'select * from purchases where no = $1 for update',
    [no],
  );
  return r ? purchaseRow(r) : null;
}
export async function txOf(c: Db, provider: Provider, id: string): Promise<Tx | null> {
  const [ref] = await rowsOf<{ purchase_id: string }>(
    c,
    'select purchase_id from provider_tx where provider = $1 and tx_id = $2',
    [provider, id],
  );
  if (!ref) return null;
  await lockPurchase(c, ref.purchase_id);
  const [t] = await rowsOf<Tx>(
    c,
    'select * from provider_tx where provider = $1 and tx_id = $2 for update',
    [provider, id],
  );
  return t;
}
export type Refusal = 'amount' | 'paid' | 'busy' | 'closed' | 'expired';
/** Shu xaridga hozir shuncha pul qabul qilish mumkinmi. */
export async function refusal(
  c: Db,
  p: Purchase,
  amount: number,
  fresh = true,
): Promise<Refusal | null> {
  if (p.state === 'paid') return 'paid';
  if (p.state !== 'open') return 'closed';
  const claims = await rowsOf(
    c,
    `select 1 from pay_claims where purchase_id = $1 and state in ('checking', 'question')`,
    [p.id],
  );
  if (claims.length) return 'busy';
  if (amount !== restOf(p)) return 'amount';
  if (fresh && !p.received && p.price_until.getTime() < Date.now()) return 'expired';
  return null;
}
/** Pulni umumiy hisobga yozish: xuddi qo'lda tasdiqlashdagi yo'l, qaror qiluvchi — provayder xabari. */
export async function perform(c: Db, provider: Provider, t: Tx, p: Purchase, at: Date) {
  const amount = Number(t.amount);
  const decision = await decide(c, {
    by: null,
    action: 'provider.paid',
    target: 'p:' + p.id,
    data: { provider, amount },
  });
  const b = await bookIncome(c, p, { method: provider, op: t.tx_id, at, amount, decision });
  await c.query(
    `update provider_tx set state = 'performed', performed_at = $3, ledger_id = $4
      where provider = $1 and tx_id = $2`,
    [provider, t.tx_id, at, b.ledger],
  );
  await afterIncome(c, p, b, provider + ':' + t.tx_id);
}
export async function cancelTx(c: Db, provider: Provider, t: Tx, reason: number, at: Date) {
  await c.query(
    `update provider_tx set state = 'cancelled', cancelled_at = $3, reason = $4
      where provider = $1 and tx_id = $2`,
    [provider, t.tx_id, at, reason],
  );
}
