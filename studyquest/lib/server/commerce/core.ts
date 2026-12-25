import 'server-only';
import { randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { DiscountBy } from '../../commerce/money';
import type { ProductKind, PurchaseState } from '../../commerce/types';
import { readSettings, type FinanceSettings } from '../../commerce/settings';
import type { Actor } from '../../types';
import { ApiError, check } from '../auth';
import { isChief } from '../admin/duties';
import { mfaReady, mfaRequiredMessage } from '../unistay/access';
import { mapError, query } from '../unistay/db';
import { checkSecondFactor } from '../unistay/mfa';
import { verifyPassword } from '../unistay/password';
import { hit, requireNotLimited } from '../unistay/sessions';

/* 💳 15: xarid (purchases) ustidagi umumiy amallar: qator turi, qulflash, raqamlar, qarorlar tarixi, bildirishnoma
   navbati va moliyaviy vakolat. Pulga tegadigan hamma amal shu papkadagi tranzaksiyalardan o'tadi. */

export type Purchase = {
  id: string;
  no: string;
  user_id: string;
  kind: ProductKind;
  product: string;
  /** kurs id si yoki xizmat turi */
  item: string;
  title: string;
  list_amount: number;
  discount: number;
  amount: number;
  disc_kind: 'promo' | 'bonus' | null;
  disc_ref: string | null;
  payee_id: string | null;
  payee_kind: 'teacher' | 'executor' | null;
  payee_bps: number;
  payee_full: number;
  discount_by: DiscountBy;
  rule_id: number | null;
  state: PurchaseState;
  received: number;
  returned: number;
  held: number;
  /** ochiq murojaatlarda bahsli turgan summa (order_cases) */
  asked: number;
  payee_booked: number;
  surplus_booked: number;
  access: boolean;
  price_until: Date;
  paid_at: Date | null;
  created_at: Date;
  updated_at: Date;
  v: number;
};
const NUMBERS = [
  'list_amount',
  'discount',
  'amount',
  'payee_full',
  'received',
  'returned',
  'held',
  'asked',
  'payee_booked',
  'surplus_booked',
  'rule_id',
] as const;
/** pg bigint ni matn qilib beradi — hisobdan oldin songa aylantiriladi (summalar 2^53 dan kichik). */
export function purchaseRow(r: Record<string, unknown>): Purchase {
  const out = { ...r };
  for (const k of NUMBERS) if (out[k] !== null && out[k] !== undefined) out[k] = Number(out[k]);
  return out as Purchase;
}
export type Db = Pick<PoolClient, 'query'>;
export const rowsOf = async <T>(c: Db, text: string, values: unknown[] = []) =>
  (await c.query(text, values)).rows as T[];
/** Xaridni qulflab o'qish: shu qatorga tegadigan hamma amal navbat bilan bajariladi. */
export async function lockPurchase(c: Db, id: string): Promise<Purchase> {
  const [r] = await rowsOf<Record<string, unknown>>(
    c,
    'select * from purchases where id = $1 for update',
    [id],
  );
  if (!r) throw new ApiError(404, 'Buyurtma topilmadi.');
  return purchaseRow(r);
}
/** Hisobda turgan sof pul. */
export const netOf = (p: Pick<Purchase, 'received' | 'returned'>) => p.received - p.returned;
/** Hali kelmagan qism (to'langan xaridda — 0, qisman qaytarilgan bo'lsa ham). */
export const restOf = (p: Pick<Purchase, 'received' | 'amount' | 'state'>) =>
  p.state === 'open' ? Math.max(0, p.amount - p.received) : 0;

export const newKey = (prefix: string) => prefix + randomBytes(12).toString('base64url');
// bankda va telefonda adashmaydigan belgilar (0/O, 1/I/L, U yo'q)
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newOrderNo() {
  let out = 'US-';
  while (out.length < 11) {
    const b = randomBytes(1)[0];
    if (b < 240) out += ALPHABET[b % ALPHABET.length];
  }
  return out;
}

/* ---------- 🧾 qarorlar tarixi ---------- */
/** Faqat qo'shiladi. target — «p:<xarid>», «c:<so'rov>»…; shaxsiy ma'lumot, karta va chek yozilmaydi. */
export async function decide(
  c: Db,
  d: {
    by: string | null;
    action: string;
    target?: string;
    reason?: string;
    data?: Record<string, string | number | boolean | null>;
  },
): Promise<number> {
  const [r] = await rowsOf<{ id: string }>(
    c,
    'insert into decision_log (actor_id, action, target, reason, data) values ($1, $2, $3, $4, $5) returning id',
    [d.by, d.action, d.target || '', (d.reason || '').slice(0, 500), JSON.stringify(d.data || {})],
  );
  return Number(r.id);
}

/* ---------- 👮 moliyaviy vakolat ---------- */
export const financeMessage =
  'Bu bo‘limni faqat moliyaviy vakolati bor administrator ochadi. Vakolatni bosh administrator beradi.';
/** Moliyaviy vakolat: administrator + bosh administrator bergan ruxsat (yoki o'zi bosh administrator). */
export async function financeRight(a: Actor): Promise<boolean> {
  if (a.role !== 'admin' || !mfaReady(a)) return false;
  if (await isChief(a)) return true;
  return !!(await query('select 1 from finance_admins where user_id = $1', [a.id])).length;
}
export async function requireFinance(a: Actor) {
  check(a.role === 'admin', 403, financeMessage);
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  check(await financeRight(a), 403, financeMessage);
}
/** 🔑 Rekvizit, ulush va vakolat kabi o'ta muhim amallar oldidan: parol va 2FA kodi qayta so'raladi. */
export async function reconfirm(a: Actor, v: { password: string; code: string }) {
  requireNotLimited(['password', a.id]);
  const [u] = await query<{ password_hash: string | null }>(
    'select password_hash from users where id = $1',
    [a.id],
  );
  if (!(await verifyPassword(u?.password_hash, v.password))) {
    hit('password', a.id);
    throw new ApiError(400, 'Parol noto‘g‘ri.', 'PASSWORD');
  }
  if (!(await checkSecondFactor(a.id, v.code))) {
    hit('password', a.id);
    throw new ApiError(400, 'Ikki bosqichli kirish kodi noto‘g‘ri.', 'MFA_CODE');
  }
}

/* ---------- ⚙️ sozlamalar ---------- */
type SettingsRow = { bank: boolean; click: boolean; payme: boolean; data: unknown; v: number };
export async function financeSettings(c?: Db): Promise<FinanceSettings> {
  const text = 'select bank, click, payme, data, v from finance_settings';
  const [r] = c ? await rowsOf<SettingsRow>(c, text) : await query<SettingsRow>(text);
  const { bank, click, payme, v } = r || { bank: false, click: false, payme: false, v: 0 };
  return { ...readSettings(r?.data), bank, click, payme, v };
}

/** Bazadagi takrorlanmaslik qoidasi ishga tushdi (23505) — qaysi cheklov ekani. */
export const uniqueBroken = (e: unknown, name: string) =>
  (e as { code?: string; constraint?: string } | null)?.code === '23505' &&
  (e as { constraint?: string }).constraint === name;
export { mapError };
