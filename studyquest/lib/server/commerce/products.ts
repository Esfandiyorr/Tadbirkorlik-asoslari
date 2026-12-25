import 'server-only';
import type { Actor } from '../../types';
import { payeeFull, toTiyin, type DiscountBy } from '../../commerce/money';
import type { PayStop, ProductKind } from '../../commerce/types';
import { formatSum, isProduct, priceAmount } from '../../services';
import { MAIN_COURSE, courseCatalog, courseEntry, courseRule, paidEntry } from '../course-access';
import { repository } from '../repository';
import { keyOf } from '../services';
import { query } from '../unistay/db';
import { readOrder } from './orders';
import { findRule } from './shares';

/* 🛒 Nima sotilyapti: narx va sotuvchi doim serverda, manbaning o'zidan olinadi — kurs narxi «Kurslar va narxlar»dan,
   xizmat narxi kelishilgan taklifdan. Brauzer yuborgan narx hech qayerda ishlatilmaydi. */
export type Product = {
  kind: ProductKind;
  product: string;
  /** kurs id si yoki xizmat turi */
  item: string;
  title: string;
  /** tiyin */
  price?: number;
  why?: PayStop;
  payee: string | null;
  payeeKind: 'teacher' | 'executor' | null;
};

/** Kurs muallifi: platformaning o'z kurslari va administrator yaratgan kursda — yo'q (0% / 100%). */
export async function courseTeacher(course: string): Promise<string | null> {
  const c = (await (await repository()).get('courses', course)) as { ownerId?: string } | null;
  if (!c?.ownerId || c.ownerId === 'system') return null;
  const [u] = await query<{ role: string }>('select role from users where id = $1', [c.ownerId]);
  return u?.role === 'teacher' ? c.ownerId : null;
}

async function courseProduct(a: Actor, course: string): Promise<Product> {
  const c = (await courseCatalog()).find((x) => x.id === course);
  const base = {
    kind: 'course' as const,
    product: course,
    item: course,
    payee: null,
    payeeKind: null,
  };
  if (!c) return { ...base, title: course, why: 'gone' };
  const title = String(c.title).slice(0, 200) || course;
  const rule = await courseRule(course);
  if (!rule.paid) return { ...base, title, why: 'free' };
  const sum = priceAmount(rule.price);
  const price = sum ? toTiyin(sum) : undefined;
  const entry = course === MAIN_COURSE ? await courseEntry(a) : await paidEntry(a, course);
  if (entry.ok) return { ...base, title, price, why: 'owned' };
  const payee = await courseTeacher(course);
  return {
    ...base,
    title,
    price,
    payee,
    payeeKind: payee ? 'teacher' : null,
    ...(entry.receiptSubmitted
      ? { why: 'legacy' as const }
      : c.closed
        ? { why: 'closed' as const }
        : !price
          ? { why: 'price' as const }
          : {}),
  };
}
async function serviceProduct(a: Actor, product: string): Promise<Product> {
  const s = product.startsWith(keyOf(a.id) + '/') ? await readOrder(product) : null;
  const base = {
    kind: 'service' as const,
    product,
    item: s?.kind || '',
    payee: null,
    payeeKind: null,
  };
  if (!s?.kind || s.uid !== a.id || isProduct(s.kind) || s.trial)
    return { ...base, title: '', why: 'gone' };
  const title = String(s.title).slice(0, 200);
  const payee = s.exec?.id || null;
  const at = { ...base, title, payee, payeeKind: payee ? ('executor' as const) : null };
  const price = s.total && s.agreedAt ? toTiyin(s.total) : undefined;
  const why: PayStop | undefined =
    s.status === 'cancel'
      ? 'gone'
      : !s.bill && s.payOk
        ? 'paid'
        : !s.bill && s.paidAt
          ? 'legacy'
          : !price ||
              s.offer ||
              s.extra ||
              (s.status === 'work' && (s.stage === 'new' || s.stage === 'seen'))
            ? 'agree'
            : undefined;
  return { ...at, price, ...(why ? { why } : {}) };
}
export const productOf = (a: Actor, kind: ProductKind, product: string) =>
  kind === 'course' ? courseProduct(a, product) : serviceProduct(a, product);

/** Sotuvchining shu xariddagi ulushi. Sotuvchi bor, qoida yo'q — null (sotuv boshlanmaydi). */
export async function shareOf(p: Product, list: number, amount: number, cover?: DiscountBy | null) {
  // cover — shu chegirmaning o'zida belgilangan (promokod, taklif bonusi); bo'lmasa ulush qoidasidagidek
  if (!p.payee) return { bps: 0, full: 0, by: 'shared' as DiscountBy, rule: null as number | null };
  const rule = await findRule({
    kind: p.kind,
    ...(p.kind === 'course' ? { course: p.product } : {}),
    person: p.payee,
  });
  if (!rule) return null;
  const by = cover || rule.by;
  return { bps: rule.bps, full: payeeFull(list, amount, rule.bps, by), by, rule: rule.id };
}
export const sumText = (tiyin: number) => formatSum(Math.round(tiyin / 100));
