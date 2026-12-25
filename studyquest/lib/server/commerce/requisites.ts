import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { METHODS, type Method, type Requisites } from '../../commerce/types';
import type { FinanceSettings } from '../../commerce/settings';
import { settingsData } from '../../commerce/settings';
import { check, ApiError } from '../auth';
import { staleMessage } from '../admin/records';
import { query, transaction } from '../unistay/db';
import { decide, financeSettings, reconfirm, requireFinance, rowsOf, type Db } from './core';
import { providersReady } from './providers';

/* 🏦 Pul qabul qilinadigan rekvizit va to'lov usullari. Rekvizit kodda ham, matnlar muharririda ham yo'q: uni
   moliyaviy vakolatli administrator parol va 2FA kodini qayta kiritib saqlaydi. Har o'zgarish yangi qator —
   avvalgisi tarixda qoladi. Jurnalga raqamning o'zi yozilmaydi, faqat oxirgi 4 belgisi. */
export const luhn = (n: string) => {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2) d = d > 4 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
};
/** Matnda to'liq karta raqami bormi (bo'sh joy va chiziqcha bilan yozilgani ham). */
export const hasCardNumber = (text: string) =>
  (text.replace(/(\d)[ .-](?=\d)/g, '$1').match(/\d{16}/g) || []).some(luhn);

type Row = Requisites & { id: string; created_at: Date };
export async function activeRequisites(c?: Db): Promise<Requisites | null> {
  const text =
    'select receiver, card, account, bank, mfo, inn, note from pay_requisites where retired_at is null';
  const [r] = c ? await rowsOf<Row>(c, text) : await query<Row>(text);
  return r || null;
}
/** Hozir ishlaydigan usullar: bank — rekvizit kiritilgan bo'lsa, provayder — kaliti va moduli bo'lsa. */
export async function openMethods(s: FinanceSettings): Promise<Method[]> {
  const to = s.bank ? await activeRequisites() : null;
  return METHODS.filter((m) => (m === 'bank' ? !!to : s[m] && providersReady(m)));
}

const digits = (n: number[]) =>
  z
    .string()
    .transform((v) => v.replace(/\D/g, ''))
    .refine((v) => !v || n.includes(v.length), 'Raqamlar soni noto‘g‘ri.');
const confirmFields = {
  password: z.string().min(1).max(200),
  code: z.string().trim().min(6).max(20),
};
export const requisitesInput = z
  .object({
    op: z.literal('requisites'),
    receiver: z.string().trim().min(3).max(120),
    card: digits([16]),
    account: digits([20]),
    bank: z.string().trim().max(120),
    mfo: digits([5]),
    inn: digits([9, 14]),
    note: z.string().trim().max(300),
    ...confirmFields,
  })
  .strict();
export const methodsInput = z
  .object({
    op: z.literal('methods'),
    v: z.number().int().min(0),
    bank: z.boolean(),
    click: z.boolean(),
    payme: z.boolean(),
    ...confirmFields,
  })
  .strict();
export const settingsInput = z
  .object({
    op: z.literal('settings'),
    v: z.number().int().min(0),
    data: settingsData,
    ...confirmFields,
  })
  .strict();

const tail = (s: string) => (s ? '…' + s.slice(-4) : '');
export async function saveRequisites(a: Actor, v: z.infer<typeof requisitesInput>) {
  await requireFinance(a);
  check(v.card || v.account, 400, 'Karta yoki hisob raqamini kiriting.');
  check(!v.card || luhn(v.card), 400, 'Karta raqami noto‘g‘ri — raqamlarni tekshiring.');
  await reconfirm(a, v);
  await transaction(async (c) => {
    await c.query('update pay_requisites set retired_at = now() where retired_at is null');
    await c.query(
      `insert into pay_requisites (receiver, card, account, bank, mfo, inn, note, created_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [v.receiver, v.card, v.account, v.bank, v.mfo, v.inn, v.note, a.id],
    );
    await decide(c, {
      by: a.id,
      action: 'requisites.changed',
      data: { card: tail(v.card), account: tail(v.account) },
    });
  });
}
async function editSettings(a: Actor, v: number, action: string, set: string, values: unknown[]) {
  await transaction(async (c) => {
    const r = await c.query(
      `update finance_settings set ${set}, v = v + 1, updated_at = now(), updated_by = $1 where v = $2`,
      [a.id, v, ...values],
    );
    if (!r.rowCount) throw new ApiError(409, staleMessage, 'STALE');
    await decide(c, { by: a.id, action });
  });
}
export async function saveMethods(a: Actor, v: z.infer<typeof methodsInput>) {
  await requireFinance(a);
  const cur = await financeSettings();
  for (const m of ['click', 'payme'] as const)
    check(
      !v[m] || cur[m] || providersReady(m),
      409,
      `${m === 'click' ? 'Click' : 'Payme'} hali ulanmagan: shartnoma va kalitlar kerak.`,
    );
  await reconfirm(a, v);
  await editSettings(
    a,
    v.v,
    `methods.${[v.bank && 'bank', v.click && 'click', v.payme && 'payme'].filter(Boolean).join('_') || 'none'}`,
    'bank = $3, click = $4, payme = $5',
    [v.bank, v.click, v.payme],
  );
}
export async function saveSettings(a: Actor, v: z.infer<typeof settingsInput>) {
  await requireFinance(a);
  await reconfirm(a, v);
  await editSettings(a, v.v, 'settings.changed', 'data = $3', [JSON.stringify(v.data)]);
}
