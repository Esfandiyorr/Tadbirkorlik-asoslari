import 'server-only';
import type { DiscountBy } from '../../commerce/money';
import type { ProductKind } from '../../commerce/types';
import { query } from '../unistay/db';
import { rowsOf, type Db } from './core';

/* ⚖️ 16.1-9: ulush qoidasini tanlash. Tartib: kurs sharti → odam (o'qituvchi yoki ijrochi) sharti → platformaning
   umumiy qoidasi. 0% ham haqiqiy qiymat; bps null — shu darajada qoida olib tashlangan, keyingisiga o'tiladi.
   Qoida yozuvlari hech qachon o'zgartirilmaydi: yangisi qo'shiladi, eski xaridlar o'z qoidasida qoladi. */
export type Rule = { id: number; bps: number; by: DiscountBy };

export async function findRule(
  q: { kind: ProductKind; course?: string; person: string },
  c?: Db,
): Promise<Rule | null> {
  const text = `select distinct on (scope) id, scope, bps, discount_by from share_rules
    where kind = $1 and valid_from <= now()
      and ((scope = 'course' and ref = $2) or (scope = 'person' and ref = $3) or scope = 'platform')
    order by scope, valid_from desc, id desc`;
  const values = [q.kind, q.course || '', q.person];
  type Row = { id: string; scope: string; bps: number | null; discount_by: DiscountBy };
  const rows = c ? await rowsOf<Row>(c, text, values) : await query<Row>(text, values);
  for (const scope of ['course', 'person', 'platform']) {
    const r = rows.find((x) => x.scope === scope);
    if (r && r.bps !== null) return { id: Number(r.id), bps: r.bps, by: r.discount_by };
  }
  return null;
}
