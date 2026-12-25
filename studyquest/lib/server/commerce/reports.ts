import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { toTiyin, SUM_MAX } from '../../commerce/money';
import { tashDay } from '../../commerce/time';
import {
  METHODS,
  type FinanceReport,
  type LedgerKind,
  type LedgerRow,
  type Method,
  type ProductKind,
} from '../../commerce/types';
import { ApiError, check } from '../auth';
import { SERVICE_KINDS } from '../../services';
import { query, transaction } from '../unistay/db';
import { bookFee, opRef, requireFreshOp } from './book';
import { decide, lockPurchase, requireFinance, rowsOf } from './core';
import { incomeFacts, incomeFields } from './review';

/* 📊 15/16.1-5: moliyaviy hisobot. Manba bitta — faqat tasdiqlangan pul yozuvlari (ledger). Karta, jadval, grafik va
   operatsiyalar ro'yxati bitta filtr bilan bitta so'rov shartidan olinadi, shuning uchun jamlari doim teng.
   Kutilayotgan va rad etilgan to'lov, qo'lda berilgan bepul ruxsat va turfirma puli bu yerda yo'q. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const reportInput = z
  .object({
    from: z.string().regex(DAY),
    to: z.string().regex(DAY),
    kind: z.enum(['course', 'service']).optional(),
    /** kurs id si yoki xizmat turi */
    item: z.string().max(80).optional(),
    /** o'qituvchi yoki ijrochi */
    payee: z.string().max(140).optional(),
    method: z.enum(METHODS).optional(),
    page: z.coerce.number().int().min(0).max(1000).optional(),
  })
  .strict();
export type ReportQuery = z.infer<typeof reportInput>;
const PAGE = 100;

/** Filtr sharti: hamma ko'rinishda shu bitta. */
function where(q: ReportQuery) {
  const values: unknown[] = [q.from, q.to];
  const parts = ['l.day between $1 and $2'];
  const add = (sql: string, v: unknown) => {
    values.push(v);
    parts.push(sql.replace('?', '$' + values.length));
  };
  if (q.kind) add('p.kind = ?', q.kind);
  if (q.item) add('p.item = ?', q.item);
  // ijrochi o'zgargan yozuvlar ham o'z egasiga tushadi: avval qatorning o'zidagi, bo'lmasa xaridniki
  if (q.payee) add('coalesce(l.payee_id, p.payee_id) = ?', q.payee);
  if (q.method) add('l.method = ?', q.method);
  return { sql: parts.join(' and '), values };
}
type Sum = {
  day: string;
  kind: LedgerKind;
  payee_kind: 'teacher' | 'executor' | null;
  amount: string;
  payee: string;
  platform: string;
  surplus: string;
};

const zero = () => ({
  income: 0,
  refunds: 0,
  fees: 0,
  teachers: 0,
  executors: 0,
  platform: 0,
  surplus: 0,
  expenses: 0,
});
/** Bitta qatorni jamga qo'shish. platform — provayder haqi ayrilgandan keyingi UniStay qoldig'i. */
function put(t: ReturnType<typeof zero>, r: Sum) {
  const n = Number(r.amount);
  if (r.kind === 'expense') {
    t.expenses -= n;
    return;
  }
  if (r.kind === 'income') t.income += n;
  if (r.kind === 'refund') t.refunds -= n;
  if (r.kind === 'fee' || r.kind === 'fee_back') t.fees -= n;
  if (r.payee_kind === 'teacher') t.teachers += Number(r.payee);
  if (r.payee_kind === 'executor') t.executors += Number(r.payee);
  t.platform += Number(r.platform);
  t.surplus += Number(r.surplus);
}

type OpRow = {
  id: string;
  kind: LedgerKind;
  method: Method | 'system';
  op_ref: string | null;
  op_at: Date;
  day: string;
  no: string | null;
  title: string | null;
  pkind: ProductKind | null;
  payee: string | null;
  payee_kind: 'teacher' | 'executor' | null;
  amount: string;
  payee_share: string;
  platform_share: string;
  surplus: string;
  note: string;
  by_name: string | null;
};
export const opView = (r: OpRow): LedgerRow => ({
  id: Number(r.id),
  kind: r.kind,
  method: r.method,
  at: r.op_at.getTime(),
  day: r.day,
  no: r.no || '',
  title: r.title || '',
  ...(r.pkind ? { productKind: r.pkind } : {}),
  payee: r.payee || '',
  ...(r.payee_kind ? { payeeKind: r.payee_kind } : {}),
  amount: Number(r.amount),
  payeeShare: Number(r.payee_share),
  platformShare: Number(r.platform_share),
  surplus: Number(r.surplus),
  op: r.op_ref || '',
  note: r.note,
  by: r.by_name || '',
});
const OPS = `select l.id, l.kind, l.method, l.op_ref, l.op_at, l.day::text as day, p.no, p.title, p.kind pkind,
    t.display_name payee, l.payee_kind, l.amount, l.payee_share, l.platform_share, l.surplus, l.note,
    b.display_name by_name
  from ledger l left join purchases p on p.id = l.purchase_id left join users t on t.id = l.payee_id
  left join decision_log d on d.id = l.decision_id left join users b on b.id = d.actor_id`;

export async function financeReport(a: Actor, q: ReportQuery): Promise<FinanceReport> {
  await requireFinance(a);
  check(q.from <= q.to, 400, 'Davr boshi oxiridan keyin turibdi.');
  const { sql, values } = where(q);
  const today = tashDay(Date.now());
  const page = q.page || 0;
  const [sums, ops, count, now, sellers, courses, flagged, open] = await Promise.all([
    query<Sum>(
      `select l.day::text as day, l.kind, l.payee_kind, sum(l.amount) amount, sum(l.payee_share) payee,
              sum(l.platform_share) platform, sum(l.surplus) surplus
         from ledger l left join purchases p on p.id = l.purchase_id where ${sql}
        group by 1, 2, 3 order by 1`,
      values,
    ),
    query<OpRow>(
      `${OPS} where ${sql} order by l.op_at desc, l.id desc limit ${PAGE} offset ${page * PAGE}`,
      values,
    ),
    query<{ n: string }>(
      `select count(*) n from ledger l left join purchases p on p.id = l.purchase_id where ${sql}`,
      values,
    ),
    // «Bugun» kartasi tanlangan davrga bog'liq emas, lekin mahsulot filtriga bo'ysunadi
    query<Sum>(
      `select l.day::text as day, l.kind, l.payee_kind, sum(l.amount) amount, sum(l.payee_share) payee,
              sum(l.platform_share) platform, sum(l.surplus) surplus
         from ledger l left join purchases p on p.id = l.purchase_id
        where ${where({ ...q, from: today, to: today }).sql} group by 1, 2, 3`,
      where({ ...q, from: today, to: today }).values,
    ),
    query<{ id: string; name: string; kind: 'teacher' | 'executor' }>(
      `select distinct p.payee_id id, u.display_name name, p.payee_kind kind
         from purchases p join users u on u.id = p.payee_id where p.received > 0 order by 2 limit 300`,
    ),
    query<{ id: string; title: string }>(
      `select distinct on (item) item id, title from purchases where kind = 'course' and received > 0
        order by item, created_at desc limit 300`,
    ),
    query<{ n: string }>(
      `select count(*) n from purchases where received > 0 and payee_id is not null and rule_id is null`,
    ),
    query<{ n: string; sum: string | null }>(
      `select count(*) n, sum(amount) sum from pay_claims where state in ('checking', 'question')`,
    ),
  ]);
  const total = zero(),
    day = zero();
  const days = new Map<string, ReturnType<typeof zero>>();
  for (const r of sums) {
    put(total, r);
    const d = days.get(r.day) || zero();
    put(d, r);
    days.set(r.day, d);
  }
  for (const r of now) put(day, r);
  return {
    from: q.from,
    to: q.to,
    total,
    today: { day: today, income: day.income, refunds: day.refunds },
    days: [...days].map(([d, t]) => ({ day: d, ...t })),
    ops: ops.map(opView),
    count: Number(count[0].n),
    page,
    pages: Math.max(1, Math.ceil(Number(count[0].n) / PAGE)),
    // hisobda yo'q, faqat eslatma: tekshirilmagan to'lov daromad emas
    waiting: { n: Number(open[0].n), sum: Number(open[0].sum || 0) },
    unknownShare: Number(flagged[0].n),
    pick: {
      payees: sellers,
      courses,
      services: SERVICE_KINDS.map((k) => ({ id: k.id, title: k.name[0] })),
    },
  };
}

/* ---------- ✍️ provayder haqi va boshqa xarajatlar (faqat bankda ko'ringan haqiqiy raqam) ---------- */
export const feeInput = z
  .object({
    op: z.literal('fee'),
    kind: z.enum(['fee', 'fee_back']),
    no: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase()),
    method: z.enum(METHODS),
    ...incomeFields,
  })
  .strict();
export const expenseInput = z
  .object({
    op: z.literal('expense'),
    note: z.string().trim().min(3, 'Xarajat nimaga ekanini yozing.').max(200),
    ...incomeFields,
  })
  .strict();
export async function recordFee(a: Actor, v: z.infer<typeof feeInput>) {
  await requireFinance(a);
  const f = incomeFacts(v);
  await transaction(async (c) => {
    const [ref] = await rowsOf<{ id: string }>(c, 'select id from purchases where no = $1', [v.no]);
    if (!ref) throw new ApiError(404, 'Bunday buyurtma raqami yo‘q.');
    const p = await lockPurchase(c, ref.id);
    check(p.received > 0, 409, 'Bu buyurtma bo‘yicha tushum yo‘q.');
    if (v.kind === 'fee_back') {
      const [s] = await rowsOf<{ n: string }>(
        c,
        `select coalesce(-sum(amount), 0) n from ledger where purchase_id = $1 and kind in ('fee', 'fee_back')`,
        [p.id],
      );
      check(f.amount <= Number(s.n), 409, 'Qaytgan haq yozilgan haqdan oshib ketdi.');
    }
    const decision = await decide(c, {
      by: a.id,
      action: v.kind === 'fee' ? 'provider.fee' : 'provider.fee_back',
      target: 'p:' + p.id,
      data: { amount: f.amount },
    });
    await bookFee(c, p, v.kind, {
      method: v.method,
      op: f.op,
      at: f.at,
      amount: f.amount,
      decision,
    });
  });
}
export async function recordExpense(a: Actor, v: z.infer<typeof expenseInput>) {
  await requireFinance(a);
  const f = incomeFacts(v);
  check(f.amount <= toTiyin(SUM_MAX), 400, 'Summa juda katta.');
  await transaction(async (c) => {
    await requireFreshOp(c, 'expense', 'bank', opRef(v.opRef));
    const decision = await decide(c, {
      by: a.id,
      action: 'expense.recorded',
      reason: v.note,
      data: { amount: f.amount },
    });
    await c.query(
      `insert into ledger (kind, method, op_ref, op_at, amount, platform_share, decision_id, note)
       values ('expense', 'bank', $1, $2, $3, $3, $4, $5)`,
      [f.op, f.at, -f.amount, decision, v.note],
    );
  });
}

/** CSV: tanlangan davr va filtrdagi hamma operatsiya (Excel ochadigan ko'rinishda). */
export async function reportCsv(a: Actor, q: ReportQuery): Promise<string> {
  await requireFinance(a);
  const { sql, values } = where(q);
  const rows = (
    await query<OpRow>(`${OPS} where ${sql} order by l.op_at, l.id limit 20000`, values)
  ).map(opView);
  const cell = (v: string | number) => {
    const t = String(v);
    // Excel formulasi bo'lib ochilmasin
    const safe = typeof v === 'string' && /^[=+\-@\t\r]/.test(t) ? "'" + t : t;
    return /[";\n]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
  };
  const head = [
    'Kun',
    'Turi',
    'Usul',
    'Buyurtma',
    'Mahsulot',
    'Summa',
    'Sotuvchi',
    'Sotuvchi ulushi',
    'UniStay',
    'Ortiqcha',
    'Operatsiya',
  ];
  const line = (l: (string | number)[]) => l.map(cell).join(';');
  return (
    '\uFEFF' +
    [
      line(head),
      ...rows.map((r) =>
        line([
          r.day,
          r.kind,
          r.method,
          r.no,
          r.title || r.note,
          r.amount / 100,
          r.payee,
          r.payeeShare / 100,
          r.platformShare / 100,
          r.surplus / 100,
          r.op,
        ]),
      ),
    ].join('\r\n')
  );
}
