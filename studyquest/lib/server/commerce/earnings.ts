import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { SUM_MAX, splitNet, toTiyin } from '../../commerce/money';
import type {
  EarnRow,
  EarnSums,
  EarningsView,
  PayeeAccount,
  PayoutRow,
  PayoutState,
  PayoutTask,
} from '../../commerce/types';
import { ApiError, check } from '../auth';
import { dutiesOf } from '../admin/duties';
import { staleMessage } from '../admin/records';
import { notifyTexts } from '../cms/notify';
import { mfaReady, mfaRequiredMessage } from '../unistay/access';
import { query, transaction } from '../unistay/db';
import { open as unseal, seal } from '../unistay/secret-box';
import {
  decide,
  financeRight,
  financeSettings,
  netOf,
  newKey,
  purchaseRow,
  reconfirm,
  requireFinance,
  rowsOf,
  uniqueBroken,
  type Db,
} from './core';
import { notice, pushLater } from './notices';
import { commerceOn } from './on';
import { chiefIds } from './people';
import { sumText } from './products';
import { incomeFacts, incomeFields } from './review';

/* 💸 16.1-3, 16-6 (modul «earnings»): ijrochi va o'qituvchining ulushi. Hech qayerda alohida «balans» yozilmaydi:
   hammasi xarid qatorlari (tasdiqlangan tushum) va pul yechish so'rovlaridan hisoblanadi, shuning uchun ikki joyda
   ikki xil raqam chiqmaydi.
     share  — hozirgi sof tushumdan hisoblangan ulush
     refunding / dispute — shundan qaytarish tasdiqlangan va nizodagi summaga to'g'ri keladigan qismi
     free   — vaqti kelgan (ish yakunlangan yoki kurs sotilgan + kutish kuni) toza ulush − band − to'langan
   So'rov yuborilgan zahoti summa band; ikki parallel so'rov — bitta ochiq so'rov qoidasi va SERIALIZABLE tranzaksiya
   bilan to'xtaydi. Pul avtomatik o'tkazilmaydi: administrator bankda o'tkazib, raqamini bir marta yozadi. */
export const earningsOn = () => commerceOn('earnings');
const BOX = 'payee-account';
const DAY = 86400_000;
const ms = (d: Date | string | null | undefined) => (d ? new Date(d).getTime() : 0);
const read = <T>(c: Db | undefined, text: string, values: unknown[]) =>
  c
    ? rowsOf<T & Record<string, unknown>>(c, text, values)
    : query<T & Record<string, unknown>>(text, values);

type Sale = Record<string, unknown> & {
  ostatus: string | null;
  odone: string | null;
  otitle: string | null;
};
const SALES = `select p.*, x.o ->> 'status' ostatus, x.o ->> 'doneAt' odone, x.o ->> 'title' otitle
  from purchases p left join lateral (
    select d.data #> array['serviceOrders', split_part(p.product, '/', 1), split_part(p.product, '/', 2)] o
      from documents d where d.collection = 'site' and d.id = 'root' and p.kind = 'service') x on true
 where p.payee_id = $1 and p.state <> 'cancelled' order by p.updated_at desc`;

function earnRow(raw: Sale, holdDays: number | null, now: number): EarnRow {
  const p = purchaseRow(raw);
  const part = (net: number) => splitNet(net, { amount: p.amount, payeeFull: p.payee_full }).payee;
  const net = netOf(p);
  const share = p.payee_booked,
    afterHeld = part(net - p.held),
    clean = part(net - p.held - p.asked);
  // xizmat — ish yakunlangach, kurs — to'langach; o'chirilgan eski buyurtma — to'langan kundan
  const done =
    p.kind === 'service' && raw.ostatus
      ? raw.ostatus === 'done'
        ? Number(raw.odone) || ms(p.paid_at)
        : 0
      : ms(p.paid_at);
  const from = done && holdDays !== null ? done + holdDays * DAY : undefined;
  const ready = p.state !== 'open' && !!from && from <= now;
  return {
    no: p.no,
    kind: p.kind,
    ...(p.kind === 'service' ? { product: p.product } : {}),
    title: raw.otitle || p.title,
    at: ms(p.created_at),
    ...(p.paid_at ? { paidAt: ms(p.paid_at) } : {}),
    list: p.list_amount,
    discount: p.discount,
    discountBy: p.discount_by,
    amount: p.amount,
    bps: p.payee_bps,
    full: p.payee_full,
    received: p.received,
    returned: p.returned,
    share,
    fee: Math.max(0, Math.min(net, p.amount) - share),
    refunding: share - afterHeld,
    dispute: afterHeld - clean,
    ...(from ? { from } : {}),
    ready,
    ...(ready
      ? {}
      : { why: !done ? ('work' as const) : from ? ('wait' as const) : ('hold' as const) }),
    state: p.state,
  };
}
function sumUp(rows: EarnRow[], payouts: { state: PayoutState; amount: number }[]): EarnSums {
  const add = (f: (r: EarnRow) => number) => rows.reduce((n, r) => n + f(r), 0);
  const of = (state: PayoutState) =>
    payouts.filter((x) => x.state === state).reduce((n, x) => n + x.amount, 0);
  const clean = (r: EarnRow) => r.share - r.refunding - r.dispute;
  const asked = of('asked'),
    paid = of('paid');
  const left = add((r) => (r.ready ? clean(r) : 0)) - asked - paid;
  return {
    total: add((r) => r.share),
    pending: add((r) => (r.ready ? 0 : clean(r))),
    dispute: add((r) => r.dispute),
    free: Math.max(0, left),
    asked,
    paid,
    over: Math.max(0, -left),
  };
}
type PayoutDb = {
  id: string;
  user_id: string;
  amount: string;
  state: PayoutState;
  sealed: string;
  hint: string;
  reason: string;
  op_ref: string | null;
  asked_at: Date;
  decided_at: Date | null;
  v: number;
};
const payoutRow = (r: PayoutDb): PayoutRow => ({
  id: r.id,
  amount: Number(r.amount),
  state: r.state,
  hint: r.hint,
  reason: r.reason,
  at: ms(r.asked_at),
  ...(r.decided_at ? { decidedAt: ms(r.decided_at) } : {}),
  ...(r.op_ref ? { op: r.op_ref } : {}),
});
async function sumsOf(user: string, holdDays: number | null, c?: Db) {
  const sales = await read<Sale>(c, SALES, [user]);
  const payouts = await read<PayoutDb>(
    c,
    'select * from payouts where user_id = $1 order by asked_at desc',
    [user],
  );
  const rows = sales.map((x) => earnRow(x, holdDays, Date.now()));
  return {
    rows,
    payouts: payouts.map(payoutRow),
    sums: sumUp(
      rows,
      payouts.map((x) => ({ state: x.state, amount: Number(x.amount) })),
    ),
  };
}

/* ---------- 👤 ijrochi va o'qituvchi ---------- */
/** Kim ochadi: o'qituvchi, ijrochi va ulushi bor (yoki bo'lgan) xodim. Faqat o'zining yozuvlari. */
async function requireEarner(a: Actor): Promise<EarningsView['roles']> {
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  const [duties, had] = await Promise.all([
    dutiesOf(a),
    query<{ payee_kind: 'teacher' | 'executor' }>(
      'select distinct payee_kind from purchases where payee_id = $1',
      [a.id],
    ),
  ]);
  const roles: EarningsView['roles'] = [];
  if (a.role === 'teacher' || had.some((x) => x.payee_kind === 'teacher')) roles.push('teacher');
  if (duties.includes('executor') || had.some((x) => x.payee_kind === 'executor'))
    roles.push('executor');
  check(roles.length, 403, 'Bu bo‘limni ijrochi yoki o‘qituvchi ochadi.');
  return roles;
}
/** Menyuda ko'rsatish uchun (xatosiz). */
export const canEarn = (a: Actor) =>
  earningsOn()
    ? requireEarner(a).then(
        () => true,
        () => false,
      )
    : Promise.resolve(false);

export async function earningsView(a: Actor): Promise<EarningsView> {
  const roles = await requireEarner(a);
  const settings = await financeSettings();
  const [{ rows, payouts, sums }, [acc], teach] = await Promise.all([
    sumsOf(a.id, settings.holdDays),
    query<{ hint: string; updated_at: Date }>(
      'select hint, updated_at from payee_accounts where user_id = $1',
      [a.id],
    ),
    roles.includes('teacher') ? salesByCourse(a) : null,
  ]);
  const min = settings.payoutMin;
  const stop: EarningsView['stop'] =
    min === null || settings.holdDays === null
      ? 'terms'
      : payouts.some((x) => x.state === 'asked')
        ? 'open'
        : !acc
          ? 'account'
          : sums.free <= 0
            ? 'none'
            : sums.free < toTiyin(min)
              ? 'small'
              : undefined;
  return {
    roles,
    sums,
    rows: rows.slice(0, 300),
    payouts: payouts.slice(0, 100),
    min,
    holdDays: settings.holdDays,
    ...(acc ? { account: { hint: acc.hint, at: ms(acc.updated_at) } } : {}),
    ...(stop ? { stop } : {}),
    ...(teach || {}),
  };
}
/** O'qituvchi: faqat o'z kurslari — sotuvlar soni, tushum, qaytgan pul, ulush va sharhlar (ismsiz). */
async function salesByCourse(a: Actor): Promise<Pick<EarningsView, 'courses' | 'reviews'>> {
  const [courses, reviews] = await Promise.all([
    query<Record<string, string | null>>(
      `select w.id, coalesce(nullif(w.title, ''), w.id) title, count(p.id) filter (where p.received > 0) sales,
              coalesce(sum(p.received), 0) income, coalesce(sum(p.returned), 0) returned,
              coalesce(sum(p.payee_booked), 0) share,
              (select avg(stars) from course_reviews r where r.course_id = w.id) stars,
              (select count(*) from course_reviews r where r.course_id = w.id) reviews
         from course_works w left join purchases p
           on p.kind = 'course' and p.product = w.id and p.payee_id = $1 and p.state <> 'cancelled'
        where w.owner_id = $1 group by w.id, w.title order by income desc, w.title limit 100`,
      [a.id],
    ),
    query<{ title: string; stars: number; body: string; updated_at: Date }>(
      `select coalesce(nullif(w.title, ''), w.id) title, r.stars, r.body, r.updated_at from course_reviews r
         join course_works w on w.id = r.course_id
        where w.owner_id = $1 order by r.updated_at desc limit 50`,
      [a.id],
    ),
  ]);
  return {
    courses: courses.map((r) => ({
      id: r.id!,
      title: r.title!,
      sales: Number(r.sales),
      income: Number(r.income),
      returned: Number(r.returned),
      share: Number(r.share),
      ...(r.stars ? { stars: Number(r.stars) } : {}),
      reviews: Number(r.reviews),
    })),
    reviews: reviews.map((r) => ({
      course: r.title,
      stars: r.stars,
      text: r.body,
      at: ms(r.updated_at),
    })),
  };
}
/** Bosh sahifadagi uchta raqam uchun: yechish mumkin bo'lgan summa. */
export async function freeShare(a: Actor): Promise<number> {
  const { holdDays } = await financeSettings();
  return (await sumsOf(a.id, holdDays)).sums.free;
}

const text = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .min(min, message)
    .max(max)
    // eslint-disable-next-line no-control-regex
    .regex(/^[^\u0000-\u001f\u007f<>]*$/, 'Ortiqcha belgilarni olib tashlang.');
export const accountInput = z
  .object({
    op: z.literal('account'),
    holder: text(3, 120, 'Hisob egasining ism-familiyasini yozing.'),
    bank: text(2, 120, 'Bank nomini yozing.'),
    account: z
      .string()
      .transform((v) => v.replace(/[\s-]/g, ''))
      .pipe(z.string().regex(/^\d{16,20}$/, 'Hisob yoki karta raqami 16–20 ta raqam.')),
    password: z.string().min(1).max(200),
    code: z.string().min(1).max(40),
  })
  .strict();
/** Ulush o'tkaziladigan hisob: shifrlab saqlanadi, ekranda oxirgi 4 raqami. Parol va 2FA kodi qayta so'raladi. */
export async function saveAccount(a: Actor, v: z.infer<typeof accountInput>) {
  await requireEarner(a);
  await reconfirm(a, v);
  const data: PayeeAccount = { holder: v.holder, bank: v.bank, account: v.account };
  const hint = `${v.bank} · •••• ${v.account.slice(-4)}`.slice(0, 80);
  await transaction(async (c) => {
    await c.query(
      `insert into payee_accounts (user_id, sealed, hint) values ($1, $2, $3)
       on conflict (user_id) do update set sealed = excluded.sealed, hint = excluded.hint,
         updated_at = now(), v = payee_accounts.v + 1`,
      [a.id, seal(BOX, JSON.stringify(data)), hint],
    );
    await decide(c, { by: a.id, action: 'payee.account', target: 'u:' + a.id });
  });
  return earningsView(a);
}
export const askPayoutInput = z
  .object({ op: z.literal('ask'), sum: z.number().positive().max(SUM_MAX) })
  .strict();
export const offPayoutInput = z.object({ op: z.literal('off'), id: z.string().max(60) }).strict();
const OPEN_TEXT = 'Oldingi so‘rovingiz ko‘rib chiqilmoqda. Qaror chiqqach yangisini yuborasiz.';

export async function askPayout(a: Actor, v: z.infer<typeof askPayoutInput>) {
  await requireEarner(a);
  const amount = toTiyin(v.sum);
  const id = newKey('w_');
  try {
    await transaction(async (c) => {
      const s = await financeSettings(c);
      check(
        s.payoutMin !== null && s.holdDays !== null,
        409,
        'Pul yechish shartlari hali belgilanmagan. Administrator tasdiqlagach ochiladi.',
      );
      check(
        amount >= toTiyin(s.payoutMin!),
        400,
        `Eng kam summa: ${sumText(toTiyin(s.payoutMin!))}.`,
      );
      const [acc] = await rowsOf<{ sealed: string; hint: string }>(
        c,
        'select sealed, hint from payee_accounts where user_id = $1 for update',
        [a.id],
      );
      check(acc, 409, 'Avval pul o‘tkaziladigan hisobni kiriting.');
      const { sums, payouts } = await sumsOf(a.id, s.holdDays, c);
      check(!payouts.some((x) => x.state === 'asked'), 409, OPEN_TEXT);
      check(amount <= sums.free, 409, `Hozir yechish mumkin: ${sumText(sums.free)}.`);
      await c.query(
        'insert into payouts (id, user_id, amount, sealed, hint) values ($1, $2, $3, $4, $5)',
        [id, a.id, amount, acc.sealed, acc.hint],
      );
      await decide(c, { by: a.id, action: 'payout.asked', target: 'w:' + id, data: { amount } });
      const T = await notifyTexts();
      for (const to of await chiefIds(c))
        await notice(c, {
          key: `payout:${id}:${to}`,
          to,
          title: T('payout-team.title'),
          body: sumText(amount),
          url: '/#ishlar/yechish/' + id,
        });
    });
  } catch (e) {
    if (uniqueBroken(e, 'payouts_open_key')) throw new ApiError(409, OPEN_TEXT);
    throw e;
  }
  pushLater();
  return earningsView(a);
}
/** So'rovni egasi qaytarib oladi: summa bo'shaydi. */
export async function offPayout(a: Actor, id: string) {
  await requireEarner(a);
  await transaction(async (c) => {
    const [r] = await rowsOf<PayoutDb>(c, 'select * from payouts where id = $1 for update', [id]);
    check(r?.user_id === a.id, 404, 'So‘rov topilmadi.');
    check(r.state === 'asked', 409, 'Bu so‘rov bo‘yicha qaror chiqarilgan.');
    await c.query(
      `update payouts set state = 'cancelled', decided_at = now(), decided_by = $2, v = v + 1 where id = $1`,
      [id, a.id],
    );
    await decide(c, { by: a.id, action: 'payout.cancelled', target: 'w:' + id });
  });
  return earningsView(a);
}

/* ---------- 🏦 moliyaviy administrator ---------- */
type TaskDb = PayoutDb & { name: string; role: string };
const taskOf = (r: TaskDb): PayoutTask => ({ ...payoutRow(r), v: r.v, who: r.name, role: r.role });
export async function payoutsDesk(a: Actor, closed = false): Promise<PayoutTask[]> {
  await requireFinance(a);
  return (
    await query<TaskDb>(
      `select w.*, u.display_name as name, u.role from payouts w join users u on u.id = w.user_id
        where (w.state = 'asked') <> $1 order by ${closed ? 'w.decided_at desc' : 'w.asked_at'} limit 200`,
      [closed],
    )
  ).map(taskOf);
}
/** Bitta so'rov: to'liq rekvizit faqat shu yerda ochiladi va kim ko'rgani tarixga yoziladi. */
export async function payoutOne(a: Actor, id: string): Promise<PayoutTask> {
  await requireFinance(a);
  const [r] = await query<TaskDb>(
    `select w.*, u.display_name as name, u.role from payouts w join users u on u.id = w.user_id where w.id = $1`,
    [id],
  );
  if (!r) throw new ApiError(404, 'So‘rov topilmadi.');
  const { holdDays } = await financeSettings();
  const { sums } = await sumsOf(r.user_id, holdDays);
  let to: PayeeAccount | undefined;
  if (r.state === 'asked') {
    check(r.user_id !== a.id, 403, OWN);
    to = JSON.parse(unseal(BOX, r.sealed)) as PayeeAccount;
    await query(
      `insert into decision_log (actor_id, action, target) values ($1, 'payout.viewed', $2)`,
      [a.id, 'w:' + id],
    );
  }
  return { ...taskOf(r), ...(to ? { to } : {}), sums };
}
const OWN = 'O‘zingizning so‘rovingiz bo‘yicha qarorni boshqa administrator chiqaradi.';
const at = { id: z.string().max(60), v: z.number().int().min(0) };
export const paidInput = z.object({ op: z.literal('paid'), ...at, ...incomeFields }).strict();
export const refuseInput = z
  .object({ op: z.literal('refuse'), ...at, reason: text(3, 300, 'Sababni qisqa yozing.') })
  .strict();
async function lockPayout(c: Db, a: Actor, v: { id: string; v: number }) {
  const [r] = await rowsOf<PayoutDb>(c, 'select * from payouts where id = $1 for update', [v.id]);
  if (!r) throw new ApiError(404, 'So‘rov topilmadi.');
  check(r.user_id !== a.id, 403, OWN);
  check(
    r.state === 'asked',
    409,
    r.state === 'paid'
      ? 'Bu so‘rov allaqachon to‘langan deb yozilgan — ikkinchi marta hisoblanmaydi.'
      : 'Bu so‘rov yopilgan.',
  );
  if (r.v !== v.v) throw new ApiError(409, staleMessage, 'STALE');
  return r;
}
/** «O'tkazildi»: bankdagi haqiqiy chiqim raqami bilan, bir marta. */
export async function payPayout(a: Actor, v: z.infer<typeof paidInput>) {
  await requireFinance(a);
  const f = incomeFacts(v);
  try {
    await transaction(async (c) => {
      const r = await lockPayout(c, a, v);
      check(
        f.amount === Number(r.amount),
        409,
        `So‘ralgan summa ${sumText(Number(r.amount))}. Boshqa summa o‘tkazilgan bo‘lsa, so‘rovni rad etib, yangisini so‘rang.`,
      );
      await c.query(
        `update payouts set state = 'paid', op_ref = $2, op_at = $3, decided_at = now(), decided_by = $4,
                sealed = '', v = v + 1 where id = $1`,
        [r.id, f.op, f.at, a.id],
      );
      await decide(c, {
        by: a.id,
        action: 'payout.paid',
        target: 'w:' + r.id,
        data: { amount: f.amount },
      });
      await tell(c, r, 'payout-paid', '');
    });
  } catch (e) {
    if (uniqueBroken(e, 'payouts_op_key'))
      throw new ApiError(409, 'Bu operatsiya raqami boshqa so‘rovga yozilgan.', 'OP_USED');
    throw e;
  }
  pushLater();
}
/** Rad etish: sabab bilan; summa shu zahoti bo'shaydi. */
export async function refusePayout(a: Actor, v: z.infer<typeof refuseInput>) {
  await requireFinance(a);
  await transaction(async (c) => {
    const r = await lockPayout(c, a, v);
    await c.query(
      `update payouts set state = 'rejected', reason = $2, decided_at = now(), decided_by = $3, sealed = '',
              v = v + 1 where id = $1`,
      [r.id, v.reason, a.id],
    );
    await decide(c, { by: a.id, action: 'payout.rejected', target: 'w:' + r.id, reason: v.reason });
    await tell(c, r, 'payout-no', v.reason);
  });
  pushLater();
}
async function tell(c: Db, r: PayoutDb, name: string, reason: string) {
  const T = await notifyTexts();
  await notice(c, {
    key: name + ':' + r.id,
    to: r.user_id,
    title: T(name + '.title', { sum: sumText(Number(r.amount)) }),
    body: reason || T(name + '.text'),
    url: '/#daromad/yechish',
  });
}
/** ✅ «Bugungi ishlar»: pul yechish so'rovlari — faqat moliyaviy vakolat bilan. */
export async function payoutWork(a: Actor, now: number) {
  if (!(await financeRight(a))) return [];
  return (await payoutsDesk(a)).map((w) => ({
    key: 'w:' + w.id,
    section: 'payouts' as const,
    title: `Pul yechish: ${w.who}`.slice(0, 160),
    detail: `${sumText(w.amount)} · ${w.hint}`,
    at: w.at,
    status: 'Bankda o‘tkazish kerak',
    next: 'approve' as const,
    href: '#ishlar/yechish/' + w.id,
    assignable: true,
    ...(now - w.at > DAY
      ? { urgent: `${Math.floor((now - w.at) / DAY)} kundan beri kutmoqda` }
      : {}),
  }));
}
