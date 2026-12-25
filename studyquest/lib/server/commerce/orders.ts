import 'server-only';
import type { Actor } from '../../types';
import { payeeFull, toTiyin } from '../../commerce/money';
import { ApiError, check } from '../auth';
import { siteGet } from '../site-content';
import { transaction } from '../unistay/db';
import { pgSiteEditOn } from '../unistay/site-store';
import type { Stored } from '../services';
import { decide, lockPurchase, netOf, purchaseRow, rowsOf, type Db, type Purchase } from './core';
import { findRule } from './shares';
import { movePayee } from './book';

/* 💼 15: xizmat buyurtmasi (site/serviceOrders/<egasi>/<id>) va uning xaridi. Buyurtma yozuvida bill — xaridning
   qisqa nusxasi: u faqat shu yerda, pul yozuvi bilan BITTA tranzaksiyada yangilanadi. To'lov buyurtmani
   «Bajarildi» qilmaydi — bosqichlar o'zgarmaydi, faqat «To'langan» belgisi va yuklab olish ochiladi. */
export type Bill = {
  id: string;
  no: string;
  amount: number;
  received: number;
  returned: number;
  state: Purchase['state'];
  /** «To'lov qildim» yuborilgan va hali qaror qilinmagan */
  claim?: 'checking' | 'question';
  at: number;
};
const PRODUCT = /^[A-Za-z0-9_-]{1,120}\/[a-z0-9]{6,40}$/;
export const orderPathOf = (product: string) => {
  check(PRODUCT.test(product), 404, 'Buyurtma topilmadi.');
  return 'serviceOrders/' + product;
};
export const readOrder = (product: string) => siteGet<Stored>(orderPathOf(product));

/** Buyurtma yozuvini xaridga moslash. Buyurtma o'chirilgan bo'lsa — hech narsa yozilmaydi. */
export async function syncOrder(c: Db, p: Purchase) {
  const [claim] = await rowsOf<{ state: 'checking' | 'question' }>(
    c,
    `select state from pay_claims where purchase_id = $1 and state in ('checking', 'question')`,
    [p.id],
  );
  const now = Date.now();
  await pgSiteEditOn<Stored>(c as never, orderPathOf(p.product), (s) => {
    if (!s) return undefined as never;
    if (p.state === 'cancelled') {
      if (s.bill?.id !== p.id) return undefined as never;
      const { bill: _, ...rest } = s;
      return rest;
    }
    const bill: Bill = {
      id: p.id,
      no: p.no,
      amount: p.amount,
      received: p.received,
      returned: p.returned,
      state: p.state,
      ...(claim ? { claim: claim.state } : {}),
      at: now,
    };
    const { payOk, ...rest } = s;
    const paid = p.state === 'paid';
    return {
      ...rest,
      ...(paid ? { payOk: payOk || now } : {}),
      // shu paytgacha topshirilgan fayllar to'liq to'langan: keyin qo'shimcha haq chiqsa ham ochiq qoladi
      ...(paid || netOf(p) === 0
        ? { openTill: undefined }
        : payOk
          ? { openTill: s.openTill || now }
          : {}),
      bill,
      upd: now,
    };
  });
}

/** Buyurtmaning narxi yoki ijrochisi o'zgardi: xarid ham shu tranzaksiyada moslanadi. */
export async function editPaidOrder(
  a: Actor,
  product: string,
  change: (s: Stored) => Stored,
): Promise<Stored> {
  const path = orderPathOf(product);
  return transaction(async (c) => {
    let before: Stored | undefined, after: Stored | undefined;
    // avval xarid, keyin buyurtma — hamma joyda bitta qulflash tartibi
    const [row] = await rowsOf<Record<string, unknown>>(
      c,
      `select * from purchases where kind = 'service' and product = $1 and state in ('open', 'paid') for update`,
      [product],
    );
    await pgSiteEditOn<Stored>(c, path, (s) => {
      if (!s?.kind) throw new ApiError(404, 'Buyurtma topilmadi.');
      before = s;
      return (after = change(s));
    });
    if (row) {
      const p = purchaseRow(row);
      const list = toTiyin(after!.total || 0);
      if (list > 0 && list !== p.list_amount) await reprice(c, a, p, list);
      const now = await lockPurchase(c, p.id);
      if ((after!.exec?.id || null) !== now.payee_id) await setExecutor(c, a, now, after!.exec?.id);
      await syncOrder(c, await lockPurchase(c, p.id));
    }
    return before!;
  });
}
/** Kelishilgan qo'shimcha haq: chegirma summasi va ulush foizi avvalgi kelishuvdagidek qoladi. */
async function reprice(c: Db, a: Actor, p: Purchase, list: number) {
  const amount = list - p.discount;
  check(amount > 0, 409, 'Yangi summa chegirmadan kichik.');
  await c.query(
    `update purchases set list_amount = $2, amount = $3, payee_full = $4,
            state = case when received - returned >= $3 then 'paid' else 'open' end,
            updated_at = now(), v = v + 1
      where id = $1`,
    [p.id, list, amount, p.payee_id ? payeeFull(list, amount, p.payee_bps, p.discount_by) : 0],
  );
  await decide(c, {
    by: a.id,
    action: 'purchase.repriced',
    target: 'p:' + p.id,
    data: { from: p.list_amount, to: list },
  });
}
async function setExecutor(c: Db, a: Actor, p: Purchase, exec: string | undefined) {
  const rule = exec ? await findRule({ kind: 'service', person: exec }, c) : null;
  check(
    !exec || rule,
    409,
    'Bu ijrochining ulushi belgilanmagan. Avval «Moliya → Ulushlar»da belgilang, keyin biriktiring.',
  );
  const decision = await decide(c, {
    by: a.id,
    action: 'purchase.executor',
    target: 'p:' + p.id,
    data: { bps: rule?.bps ?? 0 },
  });
  await movePayee(
    c,
    p,
    {
      id: exec || null,
      kind: exec ? 'executor' : null,
      bps: rule?.bps ?? 0,
      full: rule ? payeeFull(p.list_amount, p.amount, rule.bps, rule.by) : 0,
      rule: rule?.id ?? null,
    },
    decision,
  );
}
