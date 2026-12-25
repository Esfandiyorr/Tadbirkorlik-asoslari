import 'server-only';
import { payeeFull, type DiscountBy } from '../../commerce/money';
import type { ClaimRow, PayStatus, PurchaseView } from '../../commerce/types';
import type { Actor } from '../../types';
import { ApiError } from '../auth';
import { transaction, query } from '../unistay/db';
import { decide, lockPurchase, rowsOf, type Db, type Purchase } from './core';
import { promoOn, referralOn } from './on';
import type { Product } from './products';
import { releaseLapsed, reservePromo, usePromo } from './promo';
import {
  freeBonuses,
  releaseBonus,
  releaseLapsedBonuses,
  reserveBonus,
  useBonus,
  wake,
} from './referral';

/* 🏷 Xariddagi chegirma: promokod yoki taklif bonusi — bittasi. Narx, joy va ulush bitta tranzaksiyada yoziladi
   (purchases.ts → price). Bu yerda: band qilish, bo'shatish, ishlatilgan deb yozish va kechikkan to'lovda
   administratorning tanlovi. */
export type Discount = {
  kind: 'promo' | 'bonus';
  ref: string;
  off: number;
  /** chegirmani kim ko'taradi; null — ulush qoidasidagidek */
  by: DiscountBy | null;
};
export type DiscountPick = { code?: string; bonus?: string };

export async function reserveDiscount(
  c: Db,
  a: Actor,
  p: Product,
  purchase: string,
  list: number,
  pick: DiscountPick,
): Promise<Discount | null> {
  if (pick.code && pick.bonus)
    throw new ApiError(
      400,
      'Bitta xaridga bitta chegirma: promokod yoki taklif chegirmasini tanlang.',
      'PROMO_ONE',
    );
  if (pick.code) {
    if (!promoOn()) throw new ApiError(409, 'Promokodlar hozir ishlamaydi.', 'PROMO_NONE');
    return reservePromo(c, a, p, purchase, list, pick.code);
  }
  if (pick.bonus) {
    if (!referralOn())
      throw new ApiError(409, 'Taklif chegirmasi hozir ishlamaydi.', 'PROMO_BONUS');
    return reserveBonus(c, a, p, purchase, list, pick.bonus);
  }
  return null;
}
export async function releaseDiscount(c: Db, purchase: string): Promise<void> {
  await c.query(
    `update promo_uses set state = 'released', settled_at = now() where purchase_id = $1 and state = 'held'`,
    [purchase],
  );
  await releaseBonus(c, purchase);
}
/** To'lov tasdiqlandi — chegirma bir marta «ishlatilgan». Takror chaqirilsa o'zgarmaydi. */
export async function settleDiscount(c: Db, p: Purchase): Promise<void> {
  if (p.disc_kind === 'promo') await usePromo(c, p.id);
  if (p.disc_kind === 'bonus') await useBonus(c, p);
}

const HELD = `select 1 from promo_uses where purchase_id = $1 and state = 'held'
  union all select 1 from bonuses where purchase_id = $1 and state = 'held'`;
/** Chegirma joyi hali shu xaridda band turibdimi. */
export const discountHeld = async (c: Db, p: Purchase) => !!(await rowsOf(c, HELD, [p.id])).length;
/** Kechikkan yoki joyi bo'shab ketgan chegirma: tushum yozilishidan oldin administrator saqlash yoki saqlamaslikni
    tanlaydi. Tanlanmasa — hech narsa yozilmaydi. */
export async function decideDiscount(
  c: Db,
  by: string,
  p: Purchase,
  late: boolean,
  honor: boolean | undefined,
): Promise<Purchase> {
  if (!p.disc_kind || p.state !== 'open' || p.received) return p;
  if (!late && (await discountHeld(c, p))) return p;
  if (honor === undefined)
    throw new ApiError(
      409,
      'Chegirma muddati tugagan. Shu xaridga chegirmani saqlaysizmi yoki yo‘qmi — tanlang.',
      'HONOR',
    );
  await decide(c, {
    by,
    action: honor ? 'discount.kept' : 'discount.dropped',
    target: 'p:' + p.id,
    data: { discount: p.discount },
  });
  if (honor) return p;
  await releaseDiscount(c, p.id);
  await c.query(
    `update purchases set amount = list_amount, discount = 0, disc_kind = null, disc_ref = null, payee_full = $2,
            updated_at = now(), v = v + 1 where id = $1`,
    [p.id, p.payee_id ? payeeFull(p.list_amount, p.list_amount, p.payee_bps) : 0],
  );
  return lockPurchase(c, p.id);
}

/** To'lov oynasi uchun: promokod maydoni va hozir ishlaydigan bonuslar. */
export async function discountInfo(a: Actor, kind: string): Promise<Partial<PayStatus>> {
  const bonuses = referralOn() ? await freeBonuses(a, kind) : [];
  return { ...(promoOn() ? { promo: true } : {}), ...(bonuses.length ? { bonuses } : {}) };
}
type Seen = { promo: Map<string, { code: string; bps: number }>; bonus: Map<string, number> };
/** Xaridlardagi chegirma nomi va foizi (bitta so'rovda). */
export async function discountNames(
  list: Pick<Purchase, 'id' | 'disc_kind'>[],
): Promise<(p: Pick<Purchase, 'id' | 'disc_kind' | 'disc_ref'>) => PurchaseView['disc']> {
  const seen: Seen = { promo: new Map(), bonus: new Map() };
  const held = new Set<string>();
  const ids = list.filter((p) => p.disc_kind).map((p) => p.id);
  if (ids.length) {
    const [promos, bonuses] = await Promise.all([
      query<{ purchase_id: string; code: string; bps: number; state: string }>(
        `select distinct on (u.purchase_id) u.purchase_id, k.code, u.bps, u.state
           from promo_uses u join promo_codes k on k.id = u.promo_id
          where u.purchase_id = any($1) order by u.purchase_id, u.id desc`,
        [ids],
      ),
      query<{ id: string; bps: number; purchase_id: string | null }>(
        `select b.id, b.bps, b.purchase_id from bonuses b join purchases p on p.disc_ref = b.id
          where p.id = any($1)`,
        [ids],
      ),
    ]);
    for (const x of promos) {
      seen.promo.set(x.purchase_id, x);
      if (x.state !== 'released') held.add(x.purchase_id);
    }
    for (const x of bonuses) {
      seen.bonus.set(x.id, x.bps);
      if (x.purchase_id) held.add(x.purchase_id);
    }
  }
  return (p) => {
    if (!p.disc_kind) return undefined;
    const promo = seen.promo.get(p.id);
    const bps = p.disc_kind === 'promo' ? promo?.bps : seen.bonus.get(p.disc_ref || '');
    return {
      kind: p.disc_kind,
      label: p.disc_kind === 'promo' ? promo?.code || '' : '',
      percent: (bps || 0) / 100,
      held: held.has(p.id),
    };
  };
}
/** Administrator ro'yxati uchun. */
export function claimDiscount(
  p: Purchase,
  d: PurchaseView['disc'],
  late: boolean,
): ClaimRow['disc'] {
  if (!d) return undefined;
  return {
    label:
      (d.kind === 'promo' ? `Promokod ${d.label}` : 'Taklif chegirmasi') +
      ` · ${String(d.percent).replace('.', ',')}%`,
    off: p.discount,
    list: p.list_amount,
    ask: p.state === 'open' && !p.received && (late || !d.held),
  };
}

/** Muddati o'tgan joylarni bo'shatish va kutish davri tugagan mukofotlarni ochish. Hisob-kitob bunga bog'liq emas
    (har so'rov o'zi tekshiradi) — bu faqat ro'yxatlar va xabarlar vaqtida yangilansin uchun, 5 daqiqada bir marta. */
let tidied = 0;
export async function tidyDiscounts(now = Date.now()) {
  if ((!promoOn() && !referralOn()) || now - tidied < 5 * 60_000) return;
  tidied = now;
  await transaction(async (c) => {
    await releaseLapsed(c);
    await releaseLapsedBonuses(c);
  });
  if (referralOn()) await wake();
}
