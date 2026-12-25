import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { DISCOUNT_BY, SUM_MIN, percentOff, toTiyin } from '../../commerce/money';
import { stamp, tashMs } from '../../commerce/time';
import type {
  PromoCheck,
  PromoDesk,
  PromoRow,
  PromoState,
  PromoStop,
  ProductKind,
} from '../../commerce/types';
import { SERVICE_KINDS } from '../../services';
import { ApiError, check } from '../auth';
import { staleMessage } from '../admin/records';
import { courseCatalog } from '../course-access';
import { allGroups } from '../unistay/course-groups';
import { pool, query, transaction } from '../unistay/db';
import { conflict } from '../unistay/mode';
import { hit, requireNotLimited } from '../unistay/sessions';
import { decide, newKey, reconfirm, requireFinance, rowsOf, type Db } from './core';
import type { Discount } from './discounts';
import { productOf, type Product } from './products';

/* 🏷 16.1-4: promokodlar. Kod, muddat, guruh, birinchi xarid va limitlar faqat shu yerda (serverda) tekshiriladi.
   To'lovga o'tilganda limitdan joy band bo'ladi (promo_uses.held): joy raqami bazada takrorlanmaydi, shuning uchun
   oxirgi joyga ikki kishi bir vaqtda bosa olmaydi. To'lov xabari kelmay narx muddati o'tsa — joy bo'shaydi, vaqtida
   yuborilgan xabar qarorgacha joyni saqlaydi, tasdiqda — bir marta «ishlatilgan». */
type Row = {
  id: string;
  code: string;
  bps: number;
  starts_at: Date;
  ends_at: Date | null;
  max_uses: number | null;
  per_user: number;
  first_only: boolean;
  courses: string[] | null;
  services: string[] | null;
  groups: string[];
  discount_by: PromoRow['by'];
  live: boolean;
  note: string;
  v: number;
};
const stop = (why: PromoStop, text: string): never => {
  throw new ApiError(409, text, 'PROMO_' + why.toUpperCase());
};
export const promoCode = (raw: string) => raw.normalize('NFKC').replace(/\s+/g, '').toUpperCase();
const CODE = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;
const noCode = () =>
  stop('none', 'Bunday promokod yo‘q yoki u to‘xtatilgan. Yozilishini tekshiring.');

/** Joyi bo'shashi kerak bo'lgan xarid: narx muddati o'tgan, pul ham, vaqtida yuborilgan xabar ham yo'q.
    Click yoki Payme'da boshlangan to'lov (12 soatgacha) ham joyni ushlab turadi. */
export const LAPSED = `p.state = 'open' and p.received = 0 and p.price_until < now()
  and not exists (select 1 from pay_claims c where c.purchase_id = p.id
                     and c.state in ('checking', 'question') and not c.late)
  and not exists (select 1 from provider_tx t where t.purchase_id = p.id
                     and t.state = 'created' and t.created_at > now() - interval '12 hours')`;
/** Band turgan, lekin muddati o'tgan joy (tozalanmaguncha ham sanalmaydi). */
const GONE = `(u.state = 'held' and exists (select 1 from purchases p where p.id = u.purchase_id and ${LAPSED}))`;
export async function releaseLapsed(c: Db, promo?: string) {
  await c.query(
    `update promo_uses u set state = 'released', settled_at = now() from purchases p
      where p.id = u.purchase_id and u.state = 'held' and ($1::text is null or u.promo_id = $1) and ${LAPSED}`,
    [promo || null],
  );
}

/** Kod shu odam va shu mahsulotga mosmi. Mos bo'lmasa — aniq sabab bilan to'xtaydi. */
async function judge(c: Db, a: Actor, p: Product, r: Row | undefined, list: number, own = '') {
  if (!r?.live) return noCode();
  const now = Date.now();
  if (r.starts_at.getTime() > now)
    stop('soon', `Bu promokod ${stamp(r.starts_at.getTime())} dan ishlaydi (Toshkent vaqti).`);
  if (r.ends_at && r.ends_at.getTime() <= now)
    stop('ended', `Bu promokod muddati ${stamp(r.ends_at.getTime())} da tugagan (Toshkent vaqti).`);
  const items = p.kind === 'course' ? r.courses : r.services;
  if (items && !items.includes(p.item))
    stop(
      'product',
      p.kind === 'course'
        ? 'Bu promokod shu kursga amal qilmaydi.'
        : 'Bu promokod shu xizmatga amal qilmaydi.',
    );
  if (r.groups.length) {
    // tasdiqlangan guruh users.group_id da: tasdiq kutayotgan so'rov hisoblanmaydi
    const [u] = await rowsOf<{ group_id: string | null }>(
      c,
      'select group_id from users where id = $1',
      [a.id],
    );
    if (!u?.group_id || !r.groups.includes(u.group_id))
      stop('group', 'Bu promokod faqat tanlangan guruhlarda tasdiqlanganlarga.');
  }
  if (r.first_only) {
    // bepul dars va bepul ruxsatda xarid yozuvi yo'q; faqat puli tasdiqlangan xaridlar hisoblanadi
    const [f] = await rowsOf<{ paid: boolean; held: boolean }>(
      c,
      `select exists (select 1 from purchases where user_id = $1 and received > 0 and id <> $2) paid,
              exists (select 1 from promo_uses u join promo_codes k on k.id = u.promo_id
                       where u.user_id = $1 and u.state = 'held' and k.first_only and u.purchase_id <> $2 and not ${GONE}) held`,
      [a.id, own],
    );
    if (f.paid) stop('first', 'Bu promokod faqat birinchi pullik xarid uchun.');
    if (f.held)
      stop(
        'first',
        'Birinchi xarid chegirmasi boshqa ochiq buyurtmangizda band. Avval o‘shani tugating.',
      );
  }
  const [n] = await rowsOf<{ mine: string; used: string; taken: string }>(
    c,
    `select count(*) filter (where user_id = $2) mine, count(*) filter (where state = 'used') used, count(*) taken
       from promo_uses u where promo_id = $1 and state <> 'released' and purchase_id <> $3 and not ${GONE}`,
    [r.id, a.id, own],
  );
  if (Number(n.mine) >= r.per_user)
    stop(
      'mine',
      r.per_user === 1
        ? 'Siz bu promokodni allaqachon ishlatgansiz.'
        : `Siz bu promokodni ${r.per_user} marta ishlatgansiz.`,
    );
  if (r.max_uses !== null) {
    if (Number(n.used) >= r.max_uses) stop('limit', 'Promokod joylari tugagan.');
    if (Number(n.taken) >= r.max_uses)
      stop(
        'busy',
        'Hozir hamma joy band. Kimdir to‘lamasa, joy bo‘shaydi — keyinroq urinib ko‘ring.',
      );
  }
  const off = percentOff(list, r.bps / 100);
  if (!off || list - off < toTiyin(SUM_MIN))
    stop('small', 'Narx juda kichik — bu yerda chegirma qo‘llanmaydi.');
  return { row: r, off };
}

/** Bo'sh joylardan eng kichik raqam (bo'shagan joy qayta beriladi). */
async function freeNumber(c: Db, column: 'slot' | 'nth', promo: string, user?: string) {
  const where = `u.promo_id = $1 and u.state <> 'released'` + (user ? ' and u.user_id = $2' : '');
  const [r] = await rowsOf<{ n: number }>(
    c,
    `select min(x.n) n from (select 1 n union select u.${column} + 1 from promo_uses u
        where ${where} and u.${column} is not null) x
      where not exists (select 1 from promo_uses u where ${where} and u.${column} = x.n)`,
    user ? [promo, user] : [promo],
  );
  return r.n;
}
/** «To'lashga o'tish»: joyni xaridga band qilish (tranzaksiya ichida). */
export async function reservePromo(
  c: Db,
  a: Actor,
  p: Product,
  purchase: string,
  list: number,
  raw: string,
): Promise<Discount> {
  const code = promoCode(raw);
  if (!CODE.test(code)) return noCode();
  // shu qatorni yangilash — navbat: bir vaqtda kelganlar birin-ketin sanaladi
  const [r] = await rowsOf<Row>(
    c,
    'update promo_codes set taken_at = now() where code = $1 returning *',
    [code],
  );
  if (r) await releaseLapsed(c, r.id);
  const { row, off } = await judge(c, a, p, r, list, purchase);
  await c.query(
    `insert into promo_uses (promo_id, user_id, purchase_id, bps, slot, nth) values ($1,$2,$3,$4,$5,$6)`,
    [
      row.id,
      a.id,
      purchase,
      row.bps,
      await freeNumber(c, 'slot', row.id),
      await freeNumber(c, 'nth', row.id, a.id),
    ],
  );
  return { kind: 'promo', ref: row.id, off, by: row.discount_by };
}
/** «Ishlatilgan»: joy band bo'lsa o'zi, bo'shab ketgan bo'lsa (administrator chegirmani saqladi) — yangi joy;
    limit to'lgan bo'lsa joy raqamisiz yoziladi. */
export async function usePromo(c: Db, purchase: string) {
  const [live] = await rowsOf<{ id: string }>(
    c,
    `update promo_uses set state = 'used', settled_at = now()
      where purchase_id = $1 and state <> 'released' returning id`,
    [purchase],
  );
  if (live) return;
  const [u] = await rowsOf<{ id: string; promo_id: string; user_id: string }>(
    c,
    'select id, promo_id, user_id from promo_uses where purchase_id = $1 order by id desc limit 1',
    [purchase],
  );
  if (!u) return;
  const [k] = await rowsOf<{ max_uses: number | null; per_user: number }>(
    c,
    'update promo_codes set taken_at = now() where id = $1 returning max_uses, per_user',
    [u.promo_id],
  );
  const slot = await freeNumber(c, 'slot', u.promo_id);
  const nth = await freeNumber(c, 'nth', u.promo_id, u.user_id);
  await c.query(
    `update promo_uses set state = 'used', settled_at = now(), slot = $2, nth = $3 where id = $1`,
    [u.id, k.max_uses === null || slot <= k.max_uses ? slot : null, nth <= k.per_user ? nth : null],
  );
}

/* ---------- «Qo'llash» ---------- */
export const promoCheckInput = z
  .object({
    op: z.literal('check'),
    kind: z.enum(['course', 'service']),
    product: z.string().min(1).max(200),
    code: z.string().trim().min(1).max(60),
  })
  .strict();
/** Kodni tekshirish: hech narsa band qilinmaydi. Noto'g'ri kodni ketma-ket sinash cheklangan. */
export async function checkPromo(
  a: Actor,
  kind: ProductKind,
  product: string,
  raw: string,
): Promise<PromoCheck> {
  requireNotLimited(['promo', a.id]);
  const code = promoCode(raw);
  const p = await productOf(a, kind, product);
  check(!p.why && p.price, 409, 'Bu mahsulot hozir sotilmaydi.');
  const db = pool() as unknown as Db;
  const [r] = CODE.test(code)
    ? await query<Row>('select * from promo_codes where code = $1', [code])
    : [];
  if (!r?.live) hit('promo', a.id);
  const [own] = await query<{ id: string }>(
    `select id from purchases where user_id = $1 and kind = $2 and product = $3 and state = 'open'`,
    [a.id, kind, product],
  );
  const { row, off } = await judge(db, a, p, r, p.price!, own?.id || '');
  return {
    code: row.code,
    percent: row.bps / 100,
    list: p.price!,
    off,
    amount: p.price! - off,
  };
}

/* ---------- administrator ---------- */
const VIEW = `select k.*, count(u.id) filter (where u.state = 'used') used,
    count(u.id) filter (where u.state = 'held' and not ${GONE}) held
  from promo_codes k left join promo_uses u on u.promo_id = k.id group by k.id order by k.live desc, k.created_at desc
  limit 300`;
export async function promoDesk(a: Actor): Promise<PromoDesk> {
  await requireFinance(a);
  const [rows, courses, groups] = await Promise.all([
    query<Row & { used: string; held: string }>(VIEW),
    courseCatalog(true),
    allGroups(),
  ]);
  const now = Date.now();
  return {
    codes: rows.map((r): PromoRow => {
      const used = Number(r.used),
        held = Number(r.held);
      const state: PromoState = !r.live
        ? 'stopped'
        : r.starts_at.getTime() > now
          ? 'soon'
          : r.ends_at && r.ends_at.getTime() <= now
            ? 'ended'
            : r.max_uses !== null && used >= r.max_uses
              ? 'full'
              : 'live';
      return {
        id: r.id,
        v: r.v,
        code: r.code,
        percent: r.bps / 100,
        starts: r.starts_at.getTime(),
        ...(r.ends_at ? { ends: r.ends_at.getTime() } : {}),
        max: r.max_uses,
        perUser: r.per_user,
        first: r.first_only,
        courses: r.courses,
        services: r.services,
        groups: r.groups,
        by: r.discount_by,
        note: r.note,
        state,
        used,
        held,
        left: r.max_uses === null ? null : Math.max(0, r.max_uses - used - held),
      };
    }),
    courses: courses.map((c) => ({ id: String(c.id), title: String(c.title) })),
    services: SERVICE_KINDS.map((s) => ({ id: s.id, title: s.name[0] })),
    groups,
  };
}

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Sanani tanlang.');
const list = z.array(z.string().min(1).max(140)).max(300);
export const promoSaveInput = z
  .object({
    op: z.literal('save'),
    /** bo'sh — yangi kod */
    id: z.string().max(60),
    v: z.number().int().min(0),
    code: z
      .string()
      .transform(promoCode)
      .pipe(z.string().regex(CODE, 'Kod: 3–24 ta lotin harfi yoki raqam (masalan, UNISTAY20).')),
    percent: z.number().min(1).max(99).multipleOf(0.01),
    startDay: day,
    startTime: z.string(),
    endDay: z.union([z.literal(''), day]),
    endTime: z.string(),
    max: z.number().int().min(1).max(1_000_000).nullable(),
    perUser: z.number().int().min(1).max(1000),
    first: z.boolean(),
    courses: list.nullable(),
    services: list.nullable(),
    groups: list,
    by: z.enum(DISCOUNT_BY).nullable(),
    note: z.string().trim().max(300),
    password: z.string().min(1).max(200),
    code2: z.string().trim().min(6).max(20),
  })
  .strict();
export const promoLiveInput = z
  .object({ op: z.literal('live'), id: z.string().max(60), v: z.number().int(), on: z.boolean() })
  .strict();

async function lockPromo(c: Db, id: string, v: number) {
  const [r] = await rowsOf<Row>(c, 'select * from promo_codes where id = $1 for update', [id]);
  if (!r) throw new ApiError(404, 'Promokod topilmadi.');
  if (r.v !== v) throw new ApiError(409, staleMessage, 'STALE');
  return r;
}
/** Yaratish yoki tahrirlash. Ochilgan xaridlar o'z narxida qoladi: o'zgarish faqat keyingi qo'llashlarga. */
export async function savePromo(a: Actor, v: z.infer<typeof promoSaveInput>) {
  await requireFinance(a);
  const starts = tashMs(v.startDay, v.startTime || '00:00');
  const ends = v.endDay ? tashMs(v.endDay, v.endTime || '23:59') : null;
  check(starts !== null && (!v.endDay || ends !== null), 400, 'Sana va vaqtni to‘g‘ri kiriting.');
  check(!ends || ends > starts!, 400, 'Tugash vaqti boshlanishidan keyin bo‘lsin.');
  check(
    v.courses === null || v.services === null || v.courses.length + v.services.length > 0,
    400,
    'Kamida bitta kurs yoki xizmatni tanlang.',
  );
  const known = await allGroups();
  check(
    v.groups.every((g) => known.includes(g)),
    400,
    'Guruh topilmadi. Ro‘yxatni yangilang.',
  );
  await reconfirm(a, { password: v.password, code: v.code2 });
  const values = [
    v.code,
    Math.round(v.percent * 100),
    new Date(starts!),
    ends ? new Date(ends) : null,
    v.max,
    v.perUser,
    v.first,
    v.courses,
    v.services,
    v.groups,
    v.by,
    v.note,
  ];
  await transaction(async (c) => {
    let id = v.id;
    if (!id) {
      id = newKey('k_');
      await c.query(
        `insert into promo_codes (id, code, bps, starts_at, ends_at, max_uses, per_user, first_only, courses,
                                  services, groups, discount_by, note, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [id, ...values, a.id],
      );
    } else {
      const old = await lockPromo(c, id, v.v);
      if (old.code !== v.code) {
        const used = await rowsOf(c, 'select 1 from promo_uses where promo_id = $1 limit 1', [id]);
        check(!used.length, 409, 'Ishlatilgan kod nomi o‘zgarmaydi. Yangi kod yarating.');
      }
      await c.query(
        `update promo_codes set code = $2, bps = $3, starts_at = $4, ends_at = $5, max_uses = $6, per_user = $7,
                first_only = $8, courses = $9, services = $10, groups = $11, discount_by = $12, note = $13,
                updated_at = now(), v = v + 1 where id = $1`,
        [id, ...values],
      );
    }
    await decide(c, {
      by: a.id,
      action: v.id ? 'promo.changed' : 'promo.created',
      target: 'k:' + id,
      reason: v.note,
      data: { code: v.code, bps: Math.round(v.percent * 100), max: v.max, per: v.perUser },
    });
  }).catch((e) => {
    if (conflict(e)) throw new ApiError(409, 'Bunday kod allaqachon bor.');
    throw e;
  });
}
/** To'xtatish va qayta yoqish. Band joylar o'z muddatigacha saqlanadi. */
export async function setPromoLive(a: Actor, v: z.infer<typeof promoLiveInput>) {
  await requireFinance(a);
  await transaction(async (c) => {
    await lockPromo(c, v.id, v.v);
    await c.query('update promo_codes set live = $2, updated_at = now(), v = v + 1 where id = $1', [
      v.id,
      v.on,
    ]);
    await decide(c, {
      by: a.id,
      action: v.on ? 'promo.started' : 'promo.stopped',
      target: 'k:' + v.id,
    });
  });
}
