import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { transaction } from '../../unistay/db';
import { lockPurchase, rowsOf } from '../core';
import { pushLater } from '../notices';
import { clickKeys } from './index';
import { byNumber, cancelTx, perform, refusal, txOf, type Refusal, type Tx } from './common';

/* 🟦 Click SHOP API (docs.click.uz): Prepare (action=0) va Complete (action=1). Imzo — md5, kalit faqat serverda. */
type Body = Record<string, string>;
const ERR = {
  ok: [0, 'Success'],
  sign: [-1, 'SIGN CHECK FAILED!'],
  amount: [-2, 'Incorrect parameter amount'],
  action: [-3, 'Action not found'],
  paid: [-4, 'Already paid'],
  order: [-5, 'User does not exist'],
  tx: [-6, 'Transaction does not exist'],
  request: [-8, 'Error in request from click'],
  cancelled: [-9, 'Transaction cancelled'],
} as const;
const REFUSED: Record<Refusal, keyof typeof ERR> = {
  amount: 'amount',
  paid: 'paid',
  busy: 'cancelled',
  closed: 'order',
  expired: 'cancelled',
};
export const clickSign = (b: Body, secret: string) =>
  createHash('md5')
    .update(
      b.click_trans_id +
        b.service_id +
        secret +
        b.merchant_trans_id +
        (b.action === '1' ? b.merchant_prepare_id : '') +
        b.amount +
        b.action +
        b.sign_time,
    )
    .digest('hex');
const same = (a: string, b: string) => {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const FIELDS = [
  'click_trans_id',
  'service_id',
  'merchant_trans_id',
  'amount',
  'action',
  'sign_time',
  'sign_string',
] as const;
/** «100000» yoki «100000.00» → tiyin (suzuvchi nuqtasiz). */
function tiyin(text: string) {
  const m = /^(\d{1,12})(?:\.(\d{1,2})0*)?$/.exec(text);
  return m ? Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0') || 0) : NaN;
}

export async function clickCall(body: Body) {
  const answer = (code: keyof typeof ERR, extra: Record<string, unknown> = {}) => ({
    click_trans_id: body.click_trans_id || '',
    merchant_trans_id: body.merchant_trans_id || '',
    ...extra,
    error: ERR[code][0],
    error_note: ERR[code][1],
  });
  const keys = clickKeys();
  if (FIELDS.some((k) => typeof body[k] !== 'string' || body[k].length > 120))
    return answer('request');
  if (body.service_id !== keys.service || !same(clickSign(body, keys.secret), body.sign_string))
    return answer('sign');
  const amount = tiyin(body.amount);
  if (!Number.isSafeInteger(amount) || amount <= 0) return answer('amount');
  const id = body.click_trans_id;
  if (body.action === '0')
    return transaction(async (c) => {
      const p = await byNumber(c, body.merchant_trans_id);
      if (!p) return answer('order');
      const old = await txOf(c, 'click', id);
      if (old) {
        // xabar takror keldi: yangi yozuv ochilmaydi
        if (old.purchase_id !== p.id || old.state === 'cancelled') return answer('cancelled');
        if (old.state === 'performed') return answer('paid');
        return answer('ok', { merchant_prepare_id: Number(old.prepare_id) });
      }
      const no = await refusal(c, p, amount);
      if (no) return answer(REFUSED[no]);
      const [t] = await rowsOf<Tx>(
        c,
        `insert into provider_tx (provider, tx_id, purchase_id, amount, state, provider_time)
         values ('click', $1, $2, $3, 'created', $4) returning *`,
        [id, p.id, amount, Date.now()],
      );
      return answer('ok', { merchant_prepare_id: Number(t.prepare_id) });
    });
  if (body.action !== '1') return answer('action');
  const out = await transaction(async (c) => {
    const t = await txOf(c, 'click', id);
    if (!t || String(t.prepare_id) !== body.merchant_prepare_id) return answer('tx');
    const p = await lockPurchase(c, t.purchase_id);
    if (p.no !== body.merchant_trans_id) return answer('order');
    if (t.state === 'cancelled') return answer('cancelled');
    if (t.state === 'performed') return answer('paid');
    // Click pulni yecha olmagan yoki to'lov bekor qilingan
    if (Number(body.error || 0) < 0) {
      await cancelTx(c, 'click', t, Number(body.error), new Date());
      return answer('cancelled');
    }
    if (amount !== Number(t.amount)) return answer('amount');
    const no = await refusal(c, p, amount, false);
    if (no) {
      await cancelTx(c, 'click', t, 0, new Date());
      return answer(REFUSED[no]);
    }
    await perform(c, 'click', t, p, new Date());
    return answer('ok', { merchant_confirm_id: Number(t.prepare_id) });
  });
  pushLater();
  return out;
}
