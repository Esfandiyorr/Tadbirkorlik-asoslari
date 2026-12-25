import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { query, transaction } from '../../unistay/db';
import { bookRefund } from '../book';
import { decide, lockPurchase, rowsOf } from '../core';
import { pushLater } from '../notices';
import { onRefunded } from '../rewards';
import { paymeKeys } from './index';
import { byNumber, cancelTx, perform, refusal, txOf, type Refusal, type Tx } from './common';

/* 🟩 Payme Merchant API (developer.help.paycom.uz): JSON-RPC, Basic «Paycom:<kalit>». Tranzaksiya holati: 1 — ochiq,
   2 — to'langan, −1 — to'lanmasdan bekor, −2 — to'langach qaytarilgan. Ochiq tranzaksiya 12 soat yashaydi. */
const TIMEOUT = 12 * 3600_000;
type Rpc = { id?: unknown; method?: unknown; params?: Record<string, unknown> };
class PaymeError extends Error {
  // nomi `code` emas: baza qatlami xatoning `code` maydonini SQLSTATE deb o'qiydi
  constructor(
    public rpc: number,
    public text: string,
    public data?: string,
  ) {
    super(text);
  }
}
const REFUSED: Record<Refusal, () => PaymeError> = {
  amount: () => new PaymeError(-31001, 'Summa noto‘g‘ri'),
  paid: () => new PaymeError(-31051, 'Buyurtma allaqachon to‘langan', 'order'),
  busy: () => new PaymeError(-31052, 'To‘lov tekshirilmoqda', 'order'),
  closed: () => new PaymeError(-31050, 'Buyurtma topilmadi', 'order'),
  expired: () => new PaymeError(-31053, 'Buyurtma narxi muddati tugagan', 'order'),
};
export function paymeAuthorized(header: string | null) {
  const hash = (v: string) => createHash('sha256').update(v).digest();
  const want = 'Basic ' + Buffer.from('Paycom:' + paymeKeys().key).toString('base64');
  return timingSafeEqual(hash(header || ''), hash(want));
}
const ms = (d: Date | null) => (d ? new Date(d).getTime() : 0);
const stateOf = (t: Tx) =>
  t.state === 'created' ? 1 : t.state === 'performed' ? 2 : t.performed_at ? -2 : -1;
const text = (v: unknown, max = 80) =>
  typeof v === 'string' && v.length > 0 && v.length <= max ? v : null;

const orderNo = (params: Record<string, unknown>) =>
  text((params.account as Record<string, unknown> | undefined)?.order, 40) || '';
const cancelled = (t: Tx, at: Date) => ({
  transaction: String(t.prepare_id),
  cancel_time: ms(at),
  state: t.performed_at ? -2 : -1,
});

/** Amal natijasi. Xato ham tranzaksiyani saqlab qaytishi kerak bo'lgan joyda (muddati o'tgan) `fail` bilan beriladi. */
async function run(method: string, params: Record<string, unknown>): Promise<unknown> {
  const amount = Number(params.amount);
  const id = text(params.id) || '';
  if (method === 'CheckPerformTransaction')
    return transaction(async (c) => {
      const p = await byNumber(c, orderNo(params));
      if (!p) throw REFUSED.closed();
      const no = await refusal(c, p, amount);
      if (no) throw REFUSED[no]();
      return { allow: true };
    });
  if (method === 'GetStatement') {
    const rows = await query<Tx & { no: string }>(
      `select t.*, p.no from provider_tx t join purchases p on p.id = t.purchase_id
        where t.provider = 'payme' and t.provider_time between $1 and $2 order by t.provider_time limit 5000`,
      [Number(params.from) || 0, Number(params.to) || 0],
    );
    return {
      transactions: rows.map((t) => ({
        id: t.tx_id,
        time: Number(t.provider_time),
        amount: Number(t.amount),
        account: { order: t.no },
        create_time: ms(t.created_at),
        perform_time: ms(t.performed_at),
        cancel_time: ms(t.cancelled_at),
        transaction: String(t.prepare_id),
        state: stateOf(t),
        reason: t.reason,
      })),
    };
  }
  const known = [
    'CreateTransaction',
    'PerformTransaction',
    'CancelTransaction',
    'CheckTransaction',
  ].includes(method);
  if (!known) throw new PaymeError(-32601, 'Metod topilmadi', method);
  if (!id) throw new PaymeError(-32600, 'So‘rov noto‘g‘ri');
  const result = await transaction<{ ok: unknown } | { fail: PaymeError }>(async (c) => {
    const now = new Date();
    let t: Tx | null;
    if (method === 'CreateTransaction') {
      const p = await byNumber(c, orderNo(params));
      if (!p) throw REFUSED.closed();
      t = await txOf(c, 'payme', id);
      if (!t) {
        const no = await refusal(c, p, amount);
        if (no) throw REFUSED[no]();
        const [other] = await rowsOf<Tx>(
          c,
          `select * from provider_tx where purchase_id = $1 and provider = 'payme' and state = 'created'
            for update`,
          [p.id],
        );
        if (other && now.getTime() - ms(other.created_at) <= TIMEOUT)
          throw new PaymeError(-31054, 'Bu buyurtma bo‘yicha boshqa to‘lov ochiq', 'order');
        if (other) await cancelTx(c, 'payme', other, 4, now);
        [t] = await rowsOf<Tx>(
          c,
          `insert into provider_tx (provider, tx_id, purchase_id, amount, state, provider_time)
           values ('payme', $1, $2, $3, 'created', $4) returning *`,
          [id, p.id, amount, Number(params.time) || now.getTime()],
        );
      } else if (t.purchase_id !== p.id || t.state !== 'created')
        throw new PaymeError(-31008, 'Amalni bajarib bo‘lmaydi');
      else if (now.getTime() - ms(t.created_at) > TIMEOUT) {
        await cancelTx(c, 'payme', t, 4, now);
        return { fail: new PaymeError(-31008, 'Tranzaksiya muddati tugagan') };
      }
      return {
        ok: { create_time: ms(t.created_at), transaction: String(t.prepare_id), state: 1 },
      };
    }
    t = await txOf(c, 'payme', id);
    if (!t) throw new PaymeError(-31003, 'Tranzaksiya topilmadi');
    if (method === 'CheckTransaction')
      return {
        ok: {
          create_time: ms(t.created_at),
          perform_time: ms(t.performed_at),
          cancel_time: ms(t.cancelled_at),
          transaction: String(t.prepare_id),
          state: stateOf(t),
          reason: t.reason,
        },
      };
    const p = await lockPurchase(c, t.purchase_id);
    if (method === 'PerformTransaction') {
      if (t.state === 'performed')
        return {
          ok: {
            transaction: String(t.prepare_id),
            perform_time: ms(t.performed_at),
            state: 2,
          },
        };
      if (t.state !== 'created') throw new PaymeError(-31008, 'Amalni bajarib bo‘lmaydi');
      if (now.getTime() - ms(t.created_at) > TIMEOUT) {
        await cancelTx(c, 'payme', t, 4, now);
        return { fail: new PaymeError(-31008, 'Tranzaksiya muddati tugagan') };
      }
      // shu orada xarid qo'lda tasdiqlangan yoki bekor qilingan bo'lsa — ikkinchi marta hisoblanmaydi
      if (await refusal(c, p, Number(t.amount), false))
        throw new PaymeError(-31008, 'Buyurtma allaqachon to‘langan yoki yopilgan');
      await perform(c, 'payme', t, p, now);
      return { ok: { transaction: String(t.prepare_id), perform_time: ms(now), state: 2 } };
    }
    // CancelTransaction
    if (t.state === 'cancelled') return { ok: cancelled(t, t.cancelled_at!) };
    const reason = Number(params.reason) || 0;
    if (t.state === 'created') {
      await cancelTx(c, 'payme', t, reason, now);
      return { ok: cancelled(t, now) };
    }
    // to'langan pul faqat administrator tasdiqlagan qaytarish bo'lsagina qaytadi
    const [r] = await rowsOf<{ id: string; keep_access: boolean }>(
      c,
      `select id, keep_access from refunds where purchase_id = $1 and state = 'approved' and amount = $2
        order by approved_at limit 1 for update`,
      [p.id, t.amount],
    );
    if (!r)
      throw new PaymeError(-31007, 'Buyurtma bajarilgan. Qaytarishni administrator tasdiqlaydi');
    const decision = await decide(c, {
      by: null,
      action: 'provider.refunded',
      target: 'p:' + p.id,
      data: { provider: 'payme', amount: Number(t.amount), refund: r.id },
    });
    const b = await bookRefund(c, p, {
      method: 'payme',
      op: t.tx_id,
      at: now,
      amount: Number(t.amount),
      decision,
      refund: r.id,
    });
    await c.query(`update refunds set state = 'done', done_at = now(), v = v + 1 where id = $1`, [
      r.id,
    ]);
    if (b.closed && !r.keep_access)
      await c.query('update purchases set access = false where id = $1', [p.id]);
    await onRefunded(c, b.purchase, b.closed);
    await cancelTx(c, 'payme', t, reason, now);
    return { ok: cancelled(t, now) };
  });
  if ('fail' in result) throw result.fail;
  return result.ok;
}

export async function paymeCall(raw: string, auth: string | null) {
  let rpc: Rpc = {};
  const fail = (e: PaymeError) => ({
    jsonrpc: '2.0',
    id: rpc.id ?? null,
    error: {
      code: e.rpc,
      message: { uz: e.text, ru: e.text, en: e.text },
      ...(e.data ? { data: e.data } : {}),
    },
  });
  if (!paymeAuthorized(auth)) return fail(new PaymeError(-32504, 'Ruxsat yo‘q'));
  try {
    rpc = JSON.parse(raw) as Rpc;
  } catch {
    return fail(new PaymeError(-32700, 'JSON xato'));
  }
  if (!rpc || typeof rpc !== 'object' || typeof rpc.method !== 'string')
    return fail(new PaymeError(-32600, 'So‘rov noto‘g‘ri'));
  try {
    const result = await run(rpc.method, rpc.params || {});
    if (rpc.method === 'PerformTransaction') pushLater();
    return { jsonrpc: '2.0', id: rpc.id ?? null, result };
  } catch (e) {
    if (e instanceof PaymeError) return fail(e);
    console.error('payme', (e as Error)?.name || 'xato');
    return fail(new PaymeError(-32400, 'Ichki xato'));
  }
}
