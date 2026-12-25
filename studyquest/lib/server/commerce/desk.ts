import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { DISCOUNT_BY } from '../../commerce/money';
import { missingSettings } from '../../commerce/settings';
import { tashDay, tashMs } from '../../commerce/time';
import type { Decision, FinanceDesk, FoundPurchase, ShareRule } from '../../commerce/types';
import { ApiError, check } from '../auth';
import { isChief } from '../admin/duties';
import { courseCatalog } from '../course-access';
import { query, transaction } from '../unistay/db';
import { decide, financeSettings, purchaseRow, reconfirm, requireFinance } from './core';
import { restOf } from './core';
import { freeOf } from './refunds';
import { providersReady } from './providers';
import { claimsView } from './review';

/* 🏦 «Moliya» bo'limining umumiy ko'rinishi va kam o'zgaradigan sozlamalari: ulush qoidalari, moliyaviy vakolat,
   qarorlar tarixi. Hammasi — moliyaviy vakolati bor administratorga (requireFinance), o'zgartirish parol va 2FA
   kodini qayta kiritish bilan. */
const ms = (d: Date | null) => (d ? new Date(d).getTime() : 0);

export async function financeDesk(a: Actor): Promise<FinanceDesk> {
  await requireFinance(a);
  const chief = await isChief(a);
  const [settings, claims, req, refunds, surplus, admins] = await Promise.all([
    financeSettings(),
    claimsView(a),
    query<{
      receiver: string;
      card: string;
      account: string;
      bank: string;
      mfo: string;
      inn: string;
      note: string;
      created_at: Date;
      by_name: string | null;
    }>(
      `select r.receiver, r.card, r.account, r.bank, r.mfo, r.inn, r.note, r.created_at, u.display_name by_name
         from pay_requisites r left join users u on u.id = r.created_by where r.retired_at is null`,
    ),
    query<{
      id: string;
      amount: string;
      reason: string;
      keep_access: boolean;
      approved_at: Date;
      no: string;
      title: string;
      buyer: string;
    }>(
      `select r.id, r.amount, r.reason, r.keep_access, r.approved_at, p.no, p.title, u.display_name buyer
         from refunds r join purchases p on p.id = r.purchase_id join users u on u.id = p.user_id
        where r.state = 'approved' order by r.approved_at limit 200`,
    ),
    query<Record<string, unknown>>(
      `select p.*, u.display_name buyer from purchases p join users u on u.id = p.user_id
        where p.surplus_booked > 0 and p.surplus_booked > p.held order by p.updated_at limit 200`,
    ),
    chief
      ? query<{ id: string; name: string; on: boolean }>(
          `select u.id, u.display_name as name, f.user_id is not null as on
             from users u left join finance_admins f on f.user_id = u.id
            where u.role = 'admin' and u.status = 'active' order by u.display_name limit 100`,
        )
      : Promise.resolve([]),
  ]);
  const { bank, click, payme, v, ...data } = settings;
  const [r] = req;
  return {
    chief,
    methods: { bank, click, payme },
    ready: { click: providersReady('click'), payme: providersReady('payme') },
    v,
    data,
    missing: missingSettings(data),
    ...(r
      ? {
          requisites: {
            receiver: r.receiver,
            card: r.card,
            account: r.account,
            bank: r.bank,
            mfo: r.mfo,
            inn: r.inn,
            note: r.note,
            at: ms(r.created_at),
            by: r.by_name || '',
          },
        }
      : {}),
    claims,
    refunds: refunds.map((x) => ({
      id: x.id,
      no: x.no,
      title: x.title,
      buyer: x.buyer,
      amount: Number(x.amount),
      reason: x.reason,
      keep: x.keep_access,
      at: ms(x.approved_at),
    })),
    surplus: surplus.map((x) => found(x)),
    admins: admins.map((x) => ({ ...x, on: x.on || x.id === a.id })),
  };
}
const found = (x: Record<string, unknown>): FoundPurchase => {
  const p = purchaseRow(x);
  return {
    id: p.id,
    no: p.no,
    kind: p.kind,
    title: p.title,
    buyer: String(x.buyer || ''),
    amount: p.amount,
    received: p.received,
    returned: p.returned,
    held: p.held,
    rest: restOf(p),
    asked: p.asked,
    free: freeOf(p),
    surplus: p.surplus_booked,
    state: p.state,
    access: p.access,
    at: ms(p.created_at),
  };
};
/** Xarid qidirish: buyurtma raqami yoki xaridor ismi bo'yicha (qaytarish, provayder haqi va savollar uchun). */
export async function findPurchases(a: Actor, raw: string): Promise<FoundPurchase[]> {
  await requireFinance(a);
  const q = raw.trim().slice(0, 80);
  if (q.length < 2) return [];
  const like = '%' + q.replace(/[\\%_]/g, (m) => '\\' + m) + '%';
  return (
    await query<Record<string, unknown>>(
      `select p.*, u.display_name buyer from purchases p join users u on u.id = p.user_id
        where p.no ilike $1 or u.display_name ilike $1 or p.title ilike $1
        order by p.updated_at desc limit 30`,
      [like],
    )
  ).map(found);
}

/** Bitta xarid tarixi: tushumlar, qaytarishlar va qarorlar (kim, qachon, sabab, ichki raqam). */
export async function purchaseHistory(a: Actor, id: string) {
  await requireFinance(a);
  const claims = await query<{ id: string }>('select id from pay_claims where purchase_id = $1', [
    id,
  ]);
  const rows = await query<{
    id: string;
    at: Date;
    action: string;
    target: string;
    reason: string;
    by_name: string | null;
  }>(
    `select d.id, d.at, d.action, d.target, d.reason, u.display_name by_name
       from decision_log d left join users u on u.id = d.actor_id where d.target = any($1) order by d.id limit 300`,
    [['p:' + id, ...claims.map((c) => 'c:' + c.id)]],
  );
  return rows.map(decisionView);
}
const decisionView = (r: {
  id: string;
  at: Date;
  action: string;
  target: string;
  reason: string;
  by_name: string | null;
}): Decision => ({
  id: Number(r.id),
  at: ms(r.at),
  by: r.by_name || '',
  action: r.action,
  target: r.target,
  reason: r.reason,
});
export async function decisions(a: Actor, before = 0): Promise<Decision[]> {
  await requireFinance(a);
  return (
    await query<Parameters<typeof decisionView>[0]>(
      `select d.id, d.at, d.action, d.target, d.reason, u.display_name by_name
         from decision_log d left join users u on u.id = d.actor_id
        where ($1 = 0 or d.id < $1) order by d.id desc limit 100`,
      [before],
    )
  ).map(decisionView);
}

/* ---------- ⚖️ ulush qoidalari ---------- */
const confirmFields = {
  password: z.string().min(1).max(200),
  code: z.string().trim().min(6).max(20),
};
export const shareInput = z
  .object({
    op: z.literal('share'),
    scope: z.enum(['course', 'person', 'platform']),
    kind: z.enum(['course', 'service']),
    ref: z.string().max(140),
    /** sotuvchi ulushi, %; null — shu darajadagi qoida olib tashlanadi */
    percent: z.number().min(0).max(100).multipleOf(0.01).nullable(),
    by: z.enum(DISCOUNT_BY),
    /** qaysi kundan (Toshkent); bo'sh — hozirdan */
    from: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
    reason: z.string().trim().min(3, 'Sababini yozing.').max(300),
    ...confirmFields,
  })
  .strict();
export const grantInput = z
  .object({ op: z.literal('grant'), user: z.string().max(140), on: z.boolean(), ...confirmFields })
  .strict();

export async function shareRules(a: Actor) {
  await requireFinance(a);
  const [rows, people, courses] = await Promise.all([
    query<{
      id: string;
      scope: ShareRule['scope'];
      kind: ShareRule['kind'];
      ref: string;
      bps: number | null;
      discount_by: ShareRule['discountBy'];
      valid_from: Date;
      reason: string;
      created_at: Date;
      by_name: string | null;
      person: string | null;
    }>(
      `select s.*, u.display_name by_name, p.display_name person from share_rules s
         left join users u on u.id = s.created_by
         left join users p on s.scope = 'person' and p.id = s.ref
        order by s.id desc limit 500`,
    ),
    query<{ id: string; name: string; role: string }>(
      `select id, display_name as name, role from users
        where role in ('teacher', 'executor', 'admin', 'mentor', 'moderator') and status = 'active'
        order by display_name limit 500`,
    ),
    courseCatalog(true),
  ]);
  const title = (id: string) => String(courses.find((c) => c.id === id)?.title || id);
  return {
    rules: rows.map((r): ShareRule => ({
      id: Number(r.id),
      scope: r.scope,
      kind: r.kind,
      ref: r.ref,
      refTitle: r.scope === 'course' ? title(r.ref) : r.scope === 'person' ? r.person || r.ref : '',
      bps: r.bps,
      discountBy: r.discount_by,
      from: ms(r.valid_from),
      reason: r.reason,
      by: r.by_name || '',
      at: ms(r.created_at),
    })),
    people,
    courses: courses.map((c) => ({ id: String(c.id), title: String(c.title) })),
  };
}
/** Yangi qoida — faqat keyingi sotuvlarga. Eski yozuv o'zgarmaydi va o'chmaydi. */
export async function saveShare(a: Actor, v: z.infer<typeof shareInput>) {
  await requireFinance(a);
  check((v.scope === 'platform') === !v.ref, 400, 'Kimga yoki qaysi kursga ekanini tanlang.');
  check(v.scope !== 'course' || v.kind === 'course', 400, 'Kurs qoidasi faqat kurslar uchun.');
  if (v.scope === 'course')
    check(
      (await courseCatalog(true)).some((c) => c.id === v.ref),
      404,
      'Kurs topilmadi.',
    );
  if (v.scope === 'person') {
    const [u] = await query<{ role: string }>(
      `select role from users where id = $1 and status = 'active'`,
      [v.ref],
    );
    check(u && u.role !== 'student', 404, 'Bunday o‘qituvchi yoki ijrochi yo‘q.');
  }
  const today = tashDay(Date.now());
  check(
    !v.from || v.from >= today,
    400,
    'O‘tgan kundan boshlab bo‘lmaydi: eski sotuv o‘zgarmaydi.',
  );
  await reconfirm(a, v);
  const from = v.from && v.from > today ? new Date(tashMs(v.from)!) : new Date();
  await transaction(async (c) => {
    const [r] = (
      await c.query(
        `insert into share_rules (scope, kind, ref, bps, discount_by, valid_from, reason, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
        [
          v.scope,
          v.kind,
          v.ref,
          v.percent === null ? null : Math.round(v.percent * 100),
          v.by,
          from,
          v.reason,
          a.id,
        ],
      )
    ).rows as { id: string }[];
    await decide(c, {
      by: a.id,
      action: 'share.changed',
      target: 's:' + r.id,
      reason: v.reason,
      data: { scope: v.scope, kind: v.kind, bps: v.percent === null ? null : v.percent * 100 },
    });
  });
}

/** Moliyaviy vakolat: faqat bosh administrator, boshqa administratorga beradi yoki oladi. */
export async function grantFinance(a: Actor, v: z.infer<typeof grantInput>) {
  await requireFinance(a);
  check(await isChief(a), 403, 'Moliyaviy vakolatni faqat bosh administrator beradi.');
  check(v.user !== a.id, 409, 'O‘zingizdan vakolatni olib bo‘lmaydi.');
  const [u] = await query<{ role: string }>(
    `select role from users where id = $1 and status = 'active'`,
    [v.user],
  );
  if (u?.role !== 'admin') throw new ApiError(404, 'Bunday administrator yo‘q.');
  await reconfirm(a, v);
  await transaction(async (c) => {
    if (v.on)
      await c.query(
        'insert into finance_admins (user_id, granted_by) values ($1, $2) on conflict do nothing',
        [v.user, a.id],
      );
    else await c.query('delete from finance_admins where user_id = $1', [v.user]);
    await decide(c, {
      by: a.id,
      action: v.on ? 'finance.granted' : 'finance.revoked',
      target: 'u:' + v.user,
    });
  });
}
