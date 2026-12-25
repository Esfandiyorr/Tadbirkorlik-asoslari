import 'server-only';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../../types';
import type { Task } from '../../admin/tasks';
import { percentOff, toTiyin, SUM_MIN, type DiscountBy } from '../../commerce/money';
import type {
  BonusFlag,
  BonusState,
  BonusTask,
  BonusView,
  ProductKind,
  ReferralDesk,
  ReferralView,
} from '../../commerce/types';
import { ApiError, check } from '../auth';
import { staleMessage } from '../admin/records';
import { notifyTexts } from '../cms/notify';
import { query, transaction } from '../unistay/db';
import { hit, requireNotLimited } from '../unistay/sessions';
import {
  decide,
  financeRight,
  financeSettings,
  netOf,
  newKey,
  requireFinance,
  rowsOf,
  type Db,
  type Purchase,
} from './core';
import type { Discount } from './discounts';
import { notice, pushLater } from './notices';
import { referralOn } from './on';
import type { Product } from './products';
import { LAPSED } from './promo';

/* 🎁 16.1-6: «Do'stni taklif qilish». Havolada faqat tasodifiy belgi bor. Yangi hisob bitta taklifga bir marta
   bog'lanadi; uning birinchi mos pullik xaridi tasdiqlangach taklif qilgan odamga bitta shaxsiy chegirma ajratiladi:
   avval qaytarish davri kutiladi, keyin ochiladi. Bitta do'st — bitta mukofot: buni bazadagi takrorlanmaslik
   qoidalari kafolatlaydi. Shubhali holat bloklanmaydi — administrator ko'rib chiqadi. Tarmoq manzili (IP) va qurilma
   hech qayerda solishtirilmaydi: talabalar bitta Wi-Fi yoki bitta kompyuterdan kirishi oddiy hol. */
const NEW_DAYS = 7;
const MANY = 10;
type Bonus = {
  id: string;
  user_id: string;
  friend_id: string;
  source: string;
  bps: number;
  kinds: ProductKind[];
  discount_by: DiscountBy;
  min_amount: string;
  days: number;
  state: Exclude<BonusState, 'expired'>;
  flags: BonusFlag[];
  wait_until: Date;
  expires_at: Date | null;
  purchase_id: string | null;
  revoked: boolean;
  reason: string;
  decided_at: Date | null;
  created_at: Date;
  v: number;
};
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const newCode = () => Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('');

/* ---------- foydalanuvchiga ---------- */
function bonusView(b: Bonus): BonusView {
  const expired = b.state === 'active' && !!b.expires_at && b.expires_at.getTime() <= Date.now();
  const until =
    b.state === 'waiting' || b.state === 'review'
      ? b.wait_until
      : b.state === 'active' || b.state === 'held'
        ? b.expires_at
        : null;
  return {
    id: b.id,
    state: expired ? 'expired' : b.state,
    percent: b.bps / 100,
    kinds: b.kinds,
    ...(until ? { until: until.getTime() } : {}),
    at: b.created_at.getTime(),
  };
}
export async function myReferral(a: Actor): Promise<ReferralView> {
  await wake(a.id);
  const { referral: t } = await financeSettings();
  if (t)
    await query(
      'insert into referral_links (user_id, code) values ($1, $2) on conflict (user_id) do nothing',
      [a.id, newCode()],
    );
  const [[link], [n], rows] = await Promise.all([
    query<{ code: string }>('select code from referral_links where user_id = $1', [a.id]),
    query<{ n: string }>('select count(*) n from referrals where inviter_id = $1', [a.id]),
    query<Bonus>('select * from bonuses where user_id = $1 order by created_at desc limit 100', [
      a.id,
    ]),
  ]);
  return {
    terms: t && { percent: t.percent, days: t.days, wait: t.wait, kinds: t.kinds, min: t.min },
    ...(t && link ? { code: link.code } : {}),
    joined: Number(n.n),
    rewards: rows.map(bonusView),
  };
}
export const joinInput = z
  .object({ op: z.literal('join'), code: z.string().regex(/^[A-Za-z0-9]{10,20}$/) })
  .strict();
export type JoinResult = { joined: boolean; why?: 'code' | 'self' | 'old' | 'taken' };
/** Yangi hisobni taklifga bog'lash: bir marta, faqat yangi va hali hech narsa sotib olmagan hisob. */
export async function joinReferral(a: Actor, code: string): Promise<JoinResult> {
  requireNotLimited(['invite', a.id]);
  hit('invite', a.id);
  return transaction(async (c): Promise<JoinResult> => {
    const [link] = await rowsOf<{ user_id: string; created_at: Date }>(
      c,
      `select l.user_id, u.created_at from referral_links l join users u on u.id = l.user_id
        where l.code = $1 and u.status = 'active'`,
      [code],
    );
    if (!link) return { joined: false, why: 'code' };
    if (link.user_id === a.id) return { joined: false, why: 'self' };
    const [me] = await rowsOf<{ created_at: Date; bought: boolean; taken: boolean }>(
      c,
      `select u.created_at, exists (select 1 from purchases p where p.user_id = u.id and p.received > 0) bought,
              exists (select 1 from referrals r where r.friend_id = u.id) taken
         from users u where u.id = $1`,
      [a.id],
    );
    if (me.taken) return { joined: false, why: 'taken' };
    // taklif qilgan odam oldin ro'yxatdan o'tgan bo'lishi kerak: ikki hisob bir-birini taklif qila olmaydi
    const fresh = Date.now() - me.created_at.getTime() < NEW_DAYS * 86400_000;
    if (!fresh || me.bought || link.created_at >= me.created_at)
      return { joined: false, why: 'old' };
    const r = await c.query(
      'insert into referrals (friend_id, inviter_id) values ($1, $2) on conflict (friend_id) do nothing',
      [a.id, link.user_id],
    );
    return r.rowCount ? { joined: true } : { joined: false, why: 'taken' };
  });
}

/* ---------- mukofot ---------- */
/** Ismlar bir xilmi: katta-kichik harf, tutuq belgisi va so'zlar tartibi hisobga olinmaydi. */
const nameKey = (v: string) =>
  v
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(' ');
async function suspicion(c: Db, p: Purchase, inviter: string): Promise<BonusFlag[]> {
  const [[who], payers, others, [many]] = [
    await rowsOf<{ friend: string; inviter: string }>(
      c,
      `select (select display_name from users where id = $1) friend,
              (select display_name from users where id = $2) inviter`,
      [p.user_id, inviter],
    ),
    await rowsOf<{ payer: string }>(
      c,
      `select payer from pay_claims where purchase_id = $1 and state = 'approved' and payer <> ''`,
      [p.id],
    ),
    // shu odam taklif qilgan boshqa hisoblar uchun ham o'sha karta egasi to'laganmi
    await rowsOf<{ payer: string }>(
      c,
      `select distinct x.payer from bonuses b join pay_claims x on x.purchase_id = b.source
        where b.user_id = $1 and b.friend_id <> $2 and x.state = 'approved' and x.payer <> ''`,
      [inviter, p.user_id],
    ),
    await rowsOf<{ n: string }>(
      c,
      `select count(*) n from referrals r, (select created_at at from referrals where friend_id = $2) f
        where r.inviter_id = $1 and r.created_at between f.at - interval '1 day' and f.at + interval '1 day'`,
      [inviter, p.user_id],
    ),
  ];
  const mine = nameKey(who?.inviter || ''),
    paid = new Set(payers.map((x) => nameKey(x.payer)).filter(Boolean));
  const out: BonusFlag[] = [];
  if (mine && nameKey(who?.friend || '') === mine) out.push('name');
  if (mine && paid.has(mine)) out.push('payer');
  if (others.some((x) => paid.has(nameKey(x.payer)))) out.push('same-payer');
  if (Number(many.n) > MANY) out.push('many');
  if (p.payee_id === inviter) out.push('seller');
  return out;
}
/** Xarid to'liq to'landi: bu do'stning birinchi mos xaridi bo'lsa — taklif qilgan odamga bitta mukofot. */
export async function friendPaid(c: Db, p: Purchase) {
  if (!referralOn()) return;
  const { referral: t } = await financeSettings(c);
  if (!t || !t.kinds.includes(p.kind) || netOf(p) < Math.max(1, toTiyin(t.min))) return;
  const [r] = await rowsOf<{ inviter_id: string }>(
    c,
    `select r.inviter_id from referrals r join users u on u.id = r.inviter_id and u.status = 'active'
      where r.friend_id = $1`,
    [p.user_id],
  );
  if (!r) return;
  const flags = await suspicion(c, p, r.inviter_id);
  const id = newKey('b_');
  const done = await c.query(
    `insert into bonuses (id, user_id, friend_id, source, bps, kinds, discount_by, min_amount, days, state, flags,
                          wait_until)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, now() + make_interval(days => $12))
     on conflict do nothing`,
    [
      id,
      r.inviter_id,
      p.user_id,
      p.id,
      Math.round(t.percent * 100),
      t.kinds,
      t.by,
      toTiyin(t.min),
      t.days,
      flags.length ? 'review' : 'waiting',
      flags,
      t.wait,
    ],
  );
  if (!done.rowCount) return; // bu do'st uchun mukofot allaqachon berilgan
  await decide(c, {
    by: null,
    action: flags.length ? 'bonus.review' : 'bonus.created',
    target: 'b:' + id,
    data: { source: p.id },
  });
  await wakeIn(c, r.inviter_id);
}
/** Kutish davri tugagan mukofotlar ochiladi: do'st xaridi hali to'langan, qaytarish ham, murojaat ham yo'q. */
async function wakeIn(c: Db, user?: string) {
  const rows = await rowsOf<{ id: string; user_id: string; bps: number }>(
    c,
    `update bonuses b set state = 'active', expires_at = now() + make_interval(days => b.days), updated_at = now(),
            v = b.v + 1
       from purchases p
      where p.id = b.source and b.state = 'waiting' and b.wait_until <= now() and ($1::text is null or b.user_id = $1)
        and p.state = 'paid' and p.held = 0 and p.asked = 0
        and p.received - p.returned >= greatest(1, b.min_amount)
      returning b.id, b.user_id, b.bps`,
    [user || null],
  );
  if (!rows.length) return 0;
  const T = await notifyTexts();
  for (const b of rows)
    await notice(c, {
      key: 'bonus:' + b.id,
      to: b.user_id,
      title: T('bonus-on.title'),
      body: T('bonus-on.text', { percent: String(b.bps / 100).replace('.', ',') + '%' }),
      url: '/#taklif',
    });
  return rows.length;
}
export async function wake(user?: string) {
  const [due] = await query(
    `select 1 from bonuses where state = 'waiting' and wait_until <= now() and ($1::text is null or user_id = $1)
      limit 1`,
    [user || null],
  );
  if (due && (await transaction((c) => wakeIn(c, user)))) pushLater();
}
/** Do'st xaridi qaytarildi. To'liq yoki eng kam summadan pastga tushsa — ishlatilmagan bonus bekor bo'ladi; xaridga
    band bo'lsa o'sha xaridda saqlanadi, bo'shasa bekor bo'ladi; ishlatilgan bo'lsa — administrator ko'rib chiqadi.
    Odamga qarz yozilmaydi. Takror chaqirilsa hech narsa o'zgarmaydi. */
export async function friendRefunded(c: Db, p: Purchase, full: boolean) {
  const [b] = await rowsOf<Bonus>(c, 'select * from bonuses where source = $1 for update', [p.id]);
  if (!b || b.state === 'cancelled' || b.revoked) return;
  if (!full && netOf(p) >= Math.max(1, Number(b.min_amount))) return;
  const live = b.state === 'held' || b.state === 'used';
  await c.query(
    live
      ? `update bonuses set revoked = true, updated_at = now(), v = v + 1 where id = $1`
      : `update bonuses set state = 'cancelled', revoked = true, updated_at = now(), v = v + 1 where id = $1`,
    [b.id],
  );
  await decide(c, {
    by: null,
    action: live ? 'bonus.recheck' : 'bonus.cancelled',
    target: 'b:' + b.id,
    data: { source: p.id, full },
  });
  if (!live) await tellOff(c, b);
}
async function tellOff(c: Db, b: Pick<Bonus, 'id' | 'user_id'>) {
  const T = await notifyTexts();
  await notice(c, {
    key: 'bonus-off:' + b.id,
    to: b.user_id,
    title: T('bonus-off.title'),
    body: T('bonus-off.text'),
    url: '/#taklif',
  });
}

/* ---------- chegirma sifatida ---------- */
/** To'lov oynasi uchun: hozir ishlatsa bo'ladigan bonuslar. */
export async function freeBonuses(a: Actor, kind: string) {
  await wake(a.id);
  return (
    await query<{ id: string; bps: number; expires_at: Date }>(
      `select id, bps, expires_at from bonuses where user_id = $1 and state = 'active' and expires_at > now()
          and $2 = any(kinds) order by expires_at limit 20`,
      [a.id, kind],
    )
  ).map((b) => ({ id: b.id, percent: b.bps / 100, until: b.expires_at.getTime() }));
}
export async function reserveBonus(
  c: Db,
  a: Actor,
  p: Product,
  purchase: string,
  list: number,
  id: string,
): Promise<Discount> {
  await releaseLapsedBonuses(c, a.id);
  const [b] = await rowsOf<Bonus>(
    c,
    'select * from bonuses where id = $1 and user_id = $2 for update',
    [id, a.id],
  );
  const good =
    b?.state === 'active' && b.expires_at!.getTime() > Date.now() && b.kinds.includes(p.kind);
  if (!good) throw new ApiError(409, 'Bu taklif chegirmasi hozir ishlamaydi.', 'PROMO_BONUS');
  const off = percentOff(list, b.bps / 100);
  if (!off || list - off < toTiyin(SUM_MIN))
    throw new ApiError(409, 'Narx juda kichik — bu yerda chegirma qo‘llanmaydi.', 'PROMO_SMALL');
  await c.query(
    `update bonuses set state = 'held', purchase_id = $2, updated_at = now(), v = v + 1 where id = $1`,
    [b.id, purchase],
  );
  return { kind: 'bonus', ref: b.id, off, by: b.discount_by };
}
const FREE = `state = case when b.revoked then 'cancelled' else 'active' end, purchase_id = null,
    updated_at = now(), v = b.v + 1`;
export const releaseBonus = (c: Db, purchase: string) =>
  c.query(`update bonuses b set ${FREE} where b.purchase_id = $1 and b.state = 'held'`, [purchase]);
export const releaseLapsedBonuses = (c: Db, user?: string) =>
  c.query(
    `update bonuses b set ${FREE} from purchases p
      where p.id = b.purchase_id and b.state = 'held' and ($1::text is null or b.user_id = $1) and ${LAPSED}`,
    [user || null],
  );
/** «Ishlatildi». Joyi bo'shab ketgan bo'lsa (administrator chegirmani saqladi) — bonus hali bo'sh bo'lsagina olinadi. */
export const useBonus = (c: Db, p: Purchase) =>
  c.query(
    `update bonuses set state = 'used', purchase_id = $2, expires_at = coalesce(expires_at, now()),
            updated_at = now(), v = v + 1
      where id = $1 and (purchase_id = $2 or state = 'active')`,
    [p.disc_ref, p.id],
  );

/* ---------- administrator ---------- */
const DESK = `select b.*, i.display_name inviter, f.display_name friend, p.no, p.title, x.no used_no
  from bonuses b join users i on i.id = b.user_id join users f on f.id = b.friend_id
  join purchases p on p.id = b.source left join purchases x on x.id = b.purchase_id`;
type DeskRow = Bonus & {
  inviter: string;
  friend: string;
  no: string;
  title: string;
  used_no: string | null;
};
/** Qaror kerak: shubhali mukofot yoki ishlatilgan bonusning manbasi qaytarilgan. */
const OPEN = `(b.state = 'review' or (b.state = 'used' and b.revoked and b.decided_at is null))`;
const deskView = (b: DeskRow): BonusTask => ({
  ...bonusView(b),
  v: b.v,
  inviter: b.inviter,
  friend: b.friend,
  no: b.no,
  title: b.title,
  flags: b.flags,
  revoked: b.revoked,
  ...(b.used_no ? { usedNo: b.used_no } : {}),
  reason: b.reason,
});
export async function referralDesk(a: Actor): Promise<ReferralDesk> {
  await requireFinance(a);
  await wake();
  const [tasks, recent, [s]] = await Promise.all([
    query<DeskRow>(`${DESK} where ${OPEN} order by b.updated_at limit 200`),
    query<DeskRow>(`${DESK} where not ${OPEN} order by b.updated_at desc limit 50`),
    query<Record<'joined' | 'waiting' | 'active' | 'used' | 'cancelled', string>>(
      `select (select count(*) from referrals) joined,
              count(*) filter (where state in ('waiting', 'review')) waiting,
              count(*) filter (where state in ('active', 'held') and expires_at > now()) active,
              count(*) filter (where state = 'used') used,
              count(*) filter (where state = 'cancelled') cancelled from bonuses`,
    ),
  ]);
  return {
    tasks: tasks.map(deskView),
    recent: recent.map(deskView),
    sums: {
      joined: Number(s.joined),
      waiting: Number(s.waiting),
      active: Number(s.active),
      used: Number(s.used),
      cancelled: Number(s.cancelled),
    },
  };
}
export const bonusDecideInput = z
  .object({
    op: z.literal('decide'),
    id: z.string().max(60),
    v: z.number().int().min(0),
    /** give — mukofot berilsin, stop — bekor qilinsin, keep — ishlatilgan bonus shunday qolsin */
    act: z.enum(['give', 'stop', 'keep']),
    reason: z.string().trim().max(300),
  })
  .strict();
export async function decideBonus(a: Actor, v: z.infer<typeof bonusDecideInput>) {
  await requireFinance(a);
  check(v.act !== 'stop' || v.reason.length >= 3, 400, 'Sababini qisqa yozing.');
  await transaction(async (c) => {
    const [b] = await rowsOf<Bonus>(c, 'select * from bonuses where id = $1 for update', [v.id]);
    if (!b) throw new ApiError(404, 'Mukofot topilmadi.');
    check(
      b.user_id !== a.id && b.friend_id !== a.id,
      403,
      'O‘zingizga tegishli mukofot bo‘yicha qarorni boshqa administrator beradi.',
    );
    if (b.v !== v.v) throw new ApiError(409, staleMessage, 'STALE');
    const ok =
      v.act === 'keep'
        ? b.state === 'used' && b.revoked && !b.decided_at
        : v.act === 'give'
          ? b.state === 'review'
          : ['review', 'waiting', 'active'].includes(b.state);
    if (!ok) throw new ApiError(409, 'Bu mukofot bo‘yicha qaror allaqachon berilgan.', 'DECIDED');
    const state = v.act === 'keep' ? 'used' : v.act === 'give' ? 'waiting' : 'cancelled';
    await c.query(
      `update bonuses set state = $2, reason = $3, decided_by = $4, decided_at = now(), updated_at = now(), v = v + 1
        where id = $1`,
      [b.id, state, v.reason, a.id],
    );
    await decide(c, {
      by: a.id,
      action:
        v.act === 'keep' ? 'bonus.kept' : v.act === 'give' ? 'bonus.allowed' : 'bonus.stopped',
      target: 'b:' + b.id,
      reason: v.reason,
    });
    if (v.act === 'stop') await tellOff(c, b);
    if (v.act === 'give') await wakeIn(c, b.user_id);
  });
  pushLater();
}
/** «Bugungi ishlar»: faqat qaror kerak bo'lgan mukofotlar. */
export async function referralWork(a: Actor): Promise<Omit<Task, 'v'>[]> {
  if (!(await financeRight(a))) return [];
  const rows = await query<{ id: string; state: string; updated_at: Date; no: string }>(
    `select b.id, b.state, b.updated_at, p.no from bonuses b join purchases p on p.id = b.source
      where ${OPEN} order by b.updated_at limit 200`,
  );
  return rows.map((b) => ({
    key: 'b:' + b.id,
    section: 'payments',
    title: b.state === 'used' ? 'Ishlatilgan taklif chegirmasi' : 'Taklif mukofotini tekshirish',
    detail: b.no,
    at: b.updated_at.getTime(),
    status:
      b.state === 'used'
        ? 'Do‘st xaridi qaytarilgan — ko‘rib chiqing'
        : 'Shubhali holat — qaror kerak',
    next: 'check',
    href: '#admin/moliya/takliflar',
    assignable: true,
  }));
}
