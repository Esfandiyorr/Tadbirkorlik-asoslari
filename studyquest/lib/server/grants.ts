import 'server-only';
import { z } from 'zod';
import {
  CHECKS,
  EMPTY_GRANT,
  RECHECK,
  REMIND_DAYS,
  daysTo,
  deadlineAt,
  docId,
  grantChanges,
  grantData,
  grantGaps,
  grantProfile,
  matchGrant,
  openReminders,
  remindTime,
  ruleId,
  type Change,
  type GrantCard,
  type GrantCase,
  type GrantData,
  type GrantDesk,
  type GrantListView,
  type GrantPage,
  type GrantPlace,
  type GrantProfile,
  type GrantRights,
  type GrantRow,
  type GrantSave,
  type GrantStage,
  type SavedGrant,
} from '../grants';
import type { Duty } from '../admin/duties';
import type { Task } from '../admin/tasks';
import { grantHint } from '../answers';
import type { Actor } from '../types';
import { dutiesOf } from './admin/duties';
import { editRecord, staleMessage } from './admin/records';
import { answersOf } from './answers';
import { ApiError, check } from './auth';
import { notifyTexts } from './cms/notify';
import { decide, newKey, rowsOf, type Db } from './commerce/core';
import { notice, pushLater } from './commerce/notices';
import { commerceOn } from './commerce/on';
import { siteGet } from './site-content';
import { mfaReady, mfaRequiredMessage } from './unistay/access';
import { query, transaction } from './unistay/db';

/* 🌍 17 (modul «grant-ai»): qo'lda tekshirilgan imkoniyatlar katalogi.
   - Uch xil huquq alohida: kiritish, tekshirish, nashr qilish (lib/admin/duties.ts). Administratorga uchalasi ochiq,
     lekin o'zi kiritgan yozuvni o'zi tekshirsa — alohida belgi bilan va tarixda qoladi.
   - Yo'l: qoralama → manba tekshiruvi → nashr. Tekshirilmagan narsa saytga chiqa olmaydi (bazadagi qoida ham bor).
     Nashrdagi yozuv tahrirlansa sayt oxirgi tekshirilgan nusxani ko'rsatib turadi, yangisi o'sha yo'ldan qayta o'tadi.
   - sweepGrants: muddati tugagani — arxivga, manbasi uzoq ko'rilmagani — qayta tekshirishga, so'ralgan eslatmalar —
     egasiga (bir kun uchun bitta kalit, takrorlanmaydi). Ro'yxat ham shu shartlarni o'qishda tekshiradi.
   - Internetdagi manbani server ochmaydi: uni odam ochib ko'radi va belgilaydi. Ariza ham hech qayerga yuborilmaydi. */
export const grantsOn = () => commerceOn('grant-ai');
const DAY = 86400_000;
const gone = () => new ApiError(404, 'Imkoniyat topilmadi.');
const ID = z.string().regex(/^g_[A-Za-z0-9_-]{12,40}$/, 'Imkoniyat topilmadi.');
const V = z.number().int().min(0);

type Row = {
  id: string;
  data: GrantData;
  stage: GrantStage;
  sample: boolean;
  note: string;
  created_by: string | null;
  edited_by: string | null;
  edited_at: Date;
  checked_by: string | null;
  checked_at: Date | null;
  self_checked: boolean;
  place: GrantPlace;
  pub: GrantData | null;
  rev: number;
  pub_by: string | null;
  pub_at: Date | null;
  pub_checked_at: Date | null;
  deadline_at: Date | null;
  updated_at: Date;
  v: number;
};
type SaveRow = {
  user_id: string;
  grant_id: string;
  data: Partial<Pick<GrantSave, 'have' | 'own' | 'draft' | 'answers'>> & {
    /** shu odam ko'rgan nusxa: nima o'zgarganini aytish uchun */
    seen?: GrantData;
  };
  remind: number[];
  remind_at: Date | null;
  sent_on: string | null;
  seen_rev: number;
  v: number;
};
const full = (g: Partial<GrantData> | null | undefined): GrantData => ({ ...EMPTY_GRANT, ...g });
const ms = (d: Date | null) => (d ? d.getTime() : null);

/* ---------- ⚙️ necha kunda qayta tekshiriladi ---------- */
const RULES = 'grantRules';
export async function recheckDays() {
  const n = Number((await siteGet<{ days?: number }>(RULES))?.days);
  return Number.isInteger(n) && n >= RECHECK.min && n <= RECHECK.max ? n : RECHECK.default;
}

/* ---------- 👀 ommaviy ro'yxat ---------- */
/** Saytda ochiq: nashr qilingan, muddati o'tmagan va manbasi yaqinda tekshirilgan. $1 — hozir, $2 — kun. */
const OPEN = `g.place = 'live' and (g.deadline_at is null or g.deadline_at > to_timestamp($1 / 1000.0))
  and g.pub_checked_at > to_timestamp($1 / 1000.0) - make_interval(days => $2::int)`;
const placeNow = (r: Row, days: number, now: number): GrantPlace =>
  r.place !== 'live' && r.place !== 'recheck'
    ? r.place
    : r.deadline_at && r.deadline_at.getTime() <= now
      ? 'archive'
      : r.place === 'live' && now - r.pub_checked_at!.getTime() >= days * DAY
        ? 'recheck'
        : r.place;
const cardOf = (r: Row): GrantCard => {
  const g = full(r.pub);
  const { kind, title, org, countries, fields, levels, fund, cover, deadline } = g;
  return {
    id: r.id,
    kind,
    title,
    org,
    countries,
    fields,
    levels,
    fund,
    cover,
    deadline,
    langs: g.langs.map((l) => l.lang),
    checkedAt: ms(r.pub_checked_at)!,
  };
};
type ProfileRow = { data: GrantProfile; consent_at: Date; v: number };
async function profileOf(a: Actor) {
  const [r] = await query<ProfileRow>(
    'select data, consent_at, v from grant_profiles where user_id = $1',
    [a.id],
  );
  return r || null;
}
/** a — null: kirmagan mehmon ham katalogni ko'radi va filtrlaydi; moslik va saqlash — faqat hisob bilan. */
export async function grantList(a: Actor | null, now = Date.now()): Promise<GrantListView> {
  const days = await recheckDays();
  const [rows, profile, saves, answers] = await Promise.all([
    query<Row>(
      `select g.* from grants g where ${OPEN} order by g.deadline_at nulls last, g.pub_at desc limit 500`,
      [now, days],
    ),
    a ? profileOf(a) : null,
    a
      ? query<Pick<SaveRow, 'grant_id' | 'data'>>(
          'select grant_id, data from grant_saves where user_id = $1',
          [a.id],
        )
      : [],
    a && commerceOn('passport') ? answersOf(a.id) : null,
  ]);
  const hint = !profile && answers && grantHint(answers.answers);
  const mine = new Map(saves.map((s) => [s.grant_id, s]));
  return {
    list: rows.map((r) => {
      const card = cardOf(r);
      const s = mine.get(r.id);
      if (s) card.saved = true;
      if (profile) {
        const { state, must, ok } = matchGrant(full(r.pub), profile.data, s?.data.answers);
        card.match = { state, must, ok };
      }
      return card;
    }),
    me: !!a,
    ...(a
      ? {
          profile: profile
            ? { data: profile.data, at: profile.consent_at.getTime(), v: profile.v }
            : null,
        }
      : {}),
    ...(hint ? { hint } : {}),
  };
}
const saveOf = (s: SaveRow): GrantSave => ({
  have: s.data.have || [],
  own: s.data.own || [],
  draft: s.data.draft || '',
  answers: s.data.answers || {},
  remind: [...s.remind].sort((x, y) => y - x),
  sentOn: s.sent_on || '',
  v: s.v,
});
const changedFor = (s: SaveRow | undefined, r: Row): Change[] =>
  s && s.seen_rev < r.rev && s.data.seen ? grantChanges(full(s.data.seen), full(r.pub)) : [];
const SAVE = `user_id, grant_id, data, remind, remind_at, to_char(sent_on, 'YYYY-MM-DD') as sent_on, seen_rev, v`;

/** Bitta imkoniyat. Saytdan olingani faqat uni saqlagan odamga (holati bilan) ko'rinadi. */
export async function grantPage(a: Actor | null, id: string, now = Date.now()): Promise<GrantPage> {
  if (!ID.safeParse(id).success) throw gone();
  const [[r], [s], profile, days] = await Promise.all([
    query<Row>('select * from grants where id = $1', [id]),
    a
      ? query<SaveRow>(`select ${SAVE} from grant_saves where user_id = $1 and grant_id = $2`, [
          a.id,
          id,
        ])
      : [],
    a ? profileOf(a) : null,
    recheckDays(),
  ]);
  if (!r?.pub) throw gone();
  const place = placeNow(r, days, now);
  if (place === 'none' || (place === 'hidden' && !s)) throw gone();
  const data = full(r.pub);
  return {
    id: r.id,
    place,
    data,
    checkedAt: ms(r.pub_checked_at)!,
    ...(a
      ? {
          me: {
            save: s ? saveOf(s) : null,
            match: profile ? matchGrant(data, profile.data, s?.data.answers) : null,
            changed: changedFor(s, r),
          },
        }
      : {}),
  };
}

/* ---------- 🔖 saqlanganlar ---------- */
type Joined = SaveRow & { g: Row };
async function savedRows(a: Actor): Promise<Joined[]> {
  const saves = await query<SaveRow>(
    `select ${SAVE} from grant_saves where user_id = $1 order by created_at desc limit 200`,
    [a.id],
  );
  if (!saves.length) return [];
  const rows = await query<Row>('select * from grants where id = any($1::text[])', [
    saves.map((s) => s.grant_id),
  ]);
  const by = new Map(rows.map((r) => [r.id, r]));
  return saves.flatMap((s) => {
    const g = by.get(s.grant_id);
    return g?.pub ? [{ ...s, g }] : [];
  });
}
const docsOf = (s: SaveRow, g: GrantData) => {
  const own = s.data.own || [],
    need = g.docs.map(docId);
  return {
    all: need.length + own.length,
    have: need.filter((k) => s.data.have?.includes(k)).length + own.filter((x) => x.done).length,
  };
};
/** Saqlanganlarim: ochiqlari oldin, yaqin muddat birinchi. */
export async function savedGrants(a: Actor, now = Date.now()): Promise<{ list: SavedGrant[] }> {
  const [rows, profile, days] = await Promise.all([savedRows(a), profileOf(a), recheckDays()]);
  const list = rows.map((s) => {
    const g = full(s.g.pub);
    return {
      id: s.grant_id,
      title: g.title,
      org: g.org,
      kind: g.kind,
      place: placeNow(s.g, days, now) as SavedGrant['place'],
      deadline: g.deadline,
      docs: docsOf(s, g),
      match: profile ? matchGrant(g, profile.data, s.data.answers).state : null,
      changed: changedFor(s, s.g),
      remind: [...s.remind].sort((x, y) => y - x),
      sentOn: s.sent_on || '',
    };
  });
  const rank = (x: SavedGrant) =>
    x.place === 'live' && !x.sentOn ? 0 : x.place === 'recheck' ? 1 : x.sentOn ? 2 : 3;
  return {
    list: list.sort(
      (x, y) =>
        rank(x) - rank(y) ||
        (deadlineAt(x.deadline) ?? Infinity) - (deadlineAt(y.deadline) ?? Infinity) ||
        0,
    ),
  };
}
/** Kabinet va «Bugun» uchun: nechta saqlangan va eng yaqin muddat (yuborilgan, tugagan va noma'lumlari emas). */
export async function grantsMine(a: Actor, now = Date.now()) {
  const { list } = await savedGrants(a, now);
  const next = list
    .filter((x) => x.place === 'live' && !x.sentOn)
    .flatMap((x) => {
      const days = daysTo(x.deadline, now);
      return days === null ? [] : [{ x, days }];
    })
    .sort((p, q) => p.days - q.days)[0];
  return {
    n: list.length,
    changed: list.filter((x) => x.changed.length).length,
    ...(next
      ? {
          next: {
            id: next.x.id,
            title: next.x.title,
            days: next.days,
            left: next.x.docs.all - next.x.docs.have,
          },
        }
      : {}),
  };
}
export async function nextGrant(a: Actor) {
  const { next } = await grantsMine(a);
  return next ? { id: next.id, title: next.title, days: next.days } : null;
}

const clean = (max: number) =>
  z
    .string()
    .max(max)
    // eslint-disable-next-line no-control-regex
    .transform((v) => v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '').trim());
export const mineInput = z.discriminatedUnion('op', [
  z.object({ op: z.literal('save'), id: ID }).strict(),
  z.object({ op: z.literal('unsave'), id: ID }).strict(),
  z
    .object({
      op: z.literal('plan'),
      id: ID,
      v: V,
      have: z.array(z.string().max(40)).max(40),
      own: z
        .array(
          z
            .object({
              id: z.string().regex(/^[a-z0-9]{4,16}$/),
              title: clean(120).pipe(z.string().min(2, 'Hujjat nomini yozing.')),
              done: z.boolean(),
            })
            .strict(),
        )
        .max(20, 'Ko‘pi bilan 20 ta hujjat qo‘shiladi.'),
      draft: clean(8000),
      sentOn: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
    })
    .strict(),
  z
    .object({
      op: z.literal('remind'),
      id: ID,
      days: z.array(z.number().int()).max(REMIND_DAYS.length),
    })
    .strict(),
  z
    .object({
      op: z.literal('answer'),
      id: ID,
      rule: z.string().max(40),
      yes: z.boolean().nullable(),
    })
    .strict(),
  z.object({ op: z.literal('seen'), id: ID }).strict(),
  z
    .object({
      op: z.literal('profile'),
      v: V.nullable(),
      agree: z.literal(true),
      data: grantProfile,
    })
    .strict(),
  z.object({ op: z.literal('forget') }).strict(),
]);
const MAX_SAVED = 100;
/** Saqlangan yozuv (qulf bilan); create — hali saqlanmagan bo'lsa saqlaydi (faqat saytda ochiq imkoniyat). */
async function lockSave(c: Db, a: Actor, id: string, create = false) {
  const [g] = await rowsOf<Row>(c, 'select * from grants where id = $1', [id]);
  if (!g?.pub) throw gone();
  const read = () =>
    rowsOf<SaveRow>(
      c,
      `select ${SAVE} from grant_saves where user_id = $1 and grant_id = $2 for update`,
      [a.id, id],
    );
  let [s] = await read();
  if (!s && create) {
    const open = placeNow(g, await recheckDays(), Date.now()) === 'live';
    check(open, 409, 'Bu imkoniyat hozir ochiq emas.');
    // bir odamning yozuvlari navbat bilan: chegarani ikki so'rov birga oshirib yubormasin
    await c.query('select pg_advisory_xact_lock(hashtext($1))', ['grant-saves:' + a.id]);
    const [n] = await rowsOf<{ n: string }>(
      c,
      'select count(*) as n from grant_saves where user_id = $1',
      [a.id],
    );
    check(Number(n.n) < MAX_SAVED, 409, `Ko‘pi bilan ${MAX_SAVED} ta imkoniyat saqlanadi.`);
    await c.query(
      `insert into grant_saves (user_id, grant_id, data, seen_rev) values ($1, $2, $3, $4)
       on conflict do nothing`,
      [a.id, id, JSON.stringify({ seen: g.pub }), g.rev],
    );
    [s] = await read();
  }
  if (!s) throw new ApiError(404, 'Avval imkoniyatni saqlang.');
  return { g, s };
}
export async function grantMine(a: Actor, x: z.infer<typeof mineInput>, now = Date.now()) {
  switch (x.op) {
    case 'profile':
      return saveProfile(a, x);
    case 'forget':
      // rozilik qaytarib olindi: ma'lumot ham shu zahoti o'chadi
      await query('delete from grant_profiles where user_id = $1', [a.id]);
      return { profile: null };
    case 'unsave':
      await query('delete from grant_saves where user_id = $1 and grant_id = $2', [a.id, x.id]);
      return grantPage(a, x.id, now).catch((e) => {
        // saytdan olingan yozuv saqlanganlardan chiqdi — endi u hech qayerda ko'rinmaydi
        if (e instanceof ApiError && e.status === 404) return { id: x.id, gone: true };
        throw e;
      });
  }
  await transaction(async (c) => {
    const { g, s } = await lockSave(c, a, x.id, x.op !== 'plan' && x.op !== 'seen');
    const pub = full(g.pub);
    const write = (data: SaveRow['data'], more = '', values: unknown[] = []) =>
      c.query(
        `update grant_saves set data = $3, updated_at = now(), v = v + 1${more}
          where user_id = $1 and grant_id = $2`,
        [a.id, x.id, JSON.stringify(data), ...values],
      );
    if (x.op === 'plan') {
      if (x.v !== s.v)
        throw new ApiError(
          409,
          'Bu ro‘yxat boshqa oynada o‘zgardi. Yangisi yuklandi — tekshirib, qayta saqlang.',
          'STALE',
        );
      const keys = pub.docs.map(docId);
      if (x.sentOn) {
        const t = Date.parse(x.sentOn + 'T00:00:00Z');
        check(
          Number.isFinite(t) && t <= now + DAY && t > now - 3 * 365 * DAY,
          400,
          'Yuborgan kuningizni tekshiring.',
        );
      }
      await write(
        {
          ...s.data,
          have: [...new Set(x.have)].filter((k) => keys.includes(k)),
          own: x.own,
          draft: x.draft,
        },
        `, sent_on = nullif($4, '')::date`,
        [x.sentOn],
      );
    } else if (x.op === 'remind') {
      const days = REMIND_DAYS.filter((n) => x.days.includes(n));
      const can = openReminders(pub.deadline, now);
      // eskidan qolgan (o'tib ketgan) kun jim olib tashlanadi, yangisi esa faqat kelajakdagi bo'lishi mumkin
      check(
        days.every((n) => can.includes(n) || s.remind.includes(n)),
        409,
        deadlineAt(pub.deadline) === null
          ? 'Muddati noma’lum: eslatma qo‘yib bo‘lmaydi.'
          : 'Bu kun o‘tib ketgan. Boshqasini tanlang.',
      );
      await write(s.data, ', remind = $4::int[], remind_at = now()', [
        days.filter((n) => can.includes(n)),
      ]);
    } else if (x.op === 'answer') {
      const known = pub.rules.map(ruleId);
      check(known.includes(x.rule), 409, 'Shart o‘zgargan. Sahifani yangilang.');
      const answers = Object.fromEntries(
        Object.entries(s.data.answers || {}).filter(([k]) => known.includes(k) && k !== x.rule),
      );
      if (x.yes !== null) answers[x.rule] = x.yes;
      await write({ ...s.data, answers });
    } else if (x.op === 'seen') {
      await write({ ...s.data, seen: pub }, ', seen_rev = $4', [g.rev]);
    }
  });
  return grantPage(a, x.id, now);
}
async function saveProfile(a: Actor, x: { v: number | null; data: GrantProfile }) {
  await transaction(async (c) => {
    const [r] = await rowsOf<ProfileRow>(
      c,
      'select data, consent_at, v from grant_profiles where user_id = $1 for update',
      [a.id],
    );
    if ((r?.v ?? null) !== x.v)
      throw new ApiError(
        409,
        'Ma’lumotingiz boshqa oynada o‘zgargan. Yangisi yuklandi — tekshirib, qayta saqlang.',
        'STALE',
      );
    await c.query(
      `insert into grant_profiles (user_id, data, consent_at) values ($1, $2, now())
       on conflict (user_id) do update set data = $2, updated_at = now(), v = grant_profiles.v + 1`,
      [a.id, JSON.stringify(x.data)],
    );
  });
  const p = await profileOf(a);
  return { profile: { data: p!.data, at: p!.consent_at.getTime(), v: p!.v } };
}
/** Hisob o'chirilganda. */
export async function forgetGrantUser(c: Db, uid: string) {
  await c.query('delete from grant_profiles where user_id = $1', [uid]);
  await c.query('delete from grant_saves where user_id = $1', [uid]);
}

/* ---------- 👩‍💼 huquqlar ---------- */
const DUTY = {
  edit: 'grant-editor',
  check: 'grant-checker',
  publish: 'grant-publisher',
} as const satisfies Record<string, Duty>;
export async function grantRights(a: Actor): Promise<GrantRights> {
  const admin = a.role === 'admin';
  const own = admin ? [] : await dutiesOf(a);
  const has = (d: Duty) => admin || own.includes(d);
  return { edit: has(DUTY.edit), check: has(DUTY.check), publish: has(DUTY.publish), admin };
}
const NEED: Record<keyof typeof DUTY, string> = {
  edit: 'Yozuv kiritish huquqi yo‘q.',
  check: 'Manbani tekshirish huquqi yo‘q.',
  publish: 'Nashr qilish huquqi yo‘q.',
};
async function staff(a: Actor, need?: (keyof typeof DUTY)[]): Promise<GrantRights> {
  const r = await grantRights(a);
  check(r.edit || r.check || r.publish, 403, 'Bu bo‘limga ruxsat yo‘q.');
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  if (need)
    check(
      need.some((k) => r[k]),
      403,
      NEED[need[0]],
    );
  return r;
}

/* ---------- 📋 boshqaruv ---------- */
const rowOf = (r: Row, days: number, now: number): GrantRow => {
  const g = full(r.data);
  const at = ms(r.pub_checked_at);
  return {
    id: r.id,
    title: g.title || 'Nomsiz qoralama',
    org: g.org,
    kind: g.kind,
    stage: r.stage,
    place: placeNow(r, days, now),
    sample: r.sample,
    deadline: g.deadline,
    note: r.note,
    checkedAt: at,
    recheckBy:
      at === null || r.place === 'archive' || r.place === 'hidden' ? null : at + days * DAY,
    upd: r.updated_at.getTime(),
  };
};
export async function grantDesk(a: Actor, now = Date.now()): Promise<GrantDesk> {
  const rights = await staff(a);
  const [rows, days] = await Promise.all([
    query<Row>('select * from grants order by updated_at desc limit 1000'),
    recheckDays(),
  ]);
  return { list: rows.map((r) => rowOf(r, days, now)), rights, recheckDays: days };
}
export async function grantCase(a: Actor, id: string, now = Date.now()): Promise<GrantCase> {
  const rights = await staff(a);
  if (!ID.safeParse(id).success) throw gone();
  const [r] = await query<Row & { editor: string | null; checker: string | null; saves: string }>(
    `select g.*, e.display_name as editor, k.display_name as checker,
            (select count(*) from grant_saves s where s.grant_id = g.id) as saves
       from grants g left join users e on e.id = g.edited_by left join users k on k.id = g.checked_by
      where g.id = $1`,
    [id],
  );
  if (!r) throw gone();
  const [days, log] = await Promise.all([
    recheckDays(),
    query<{ action: string; name: string | null; at: Date; reason: string }>(
      `select d.action, u.display_name as name, d.at, d.reason from decision_log d
         left join users u on u.id = d.actor_id where d.target = $1 order by d.id desc limit 40`,
      ['g:' + id],
    ),
  ]);
  const data = full(r.data),
    pub = r.pub ? full(r.pub) : null;
  return {
    row: rowOf(r, days, now),
    data,
    pub,
    changed: pub ? grantChanges(pub, data) : [],
    editor: r.editor || '',
    own: r.edited_by === a.id,
    checker: r.checker || '',
    selfChecked: r.self_checked,
    saves: Number(r.saves),
    log: log.map((x) => ({
      action: x.action,
      by: x.name || 'Tizim',
      at: x.at.getTime(),
      reason: x.reason,
    })),
    rights,
    v: r.v,
  };
}

const seen = z.array(z.enum(CHECKS)).max(CHECKS.length);
export const deskInput = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('write'),
      /** null — yangi yozuv */
      id: ID.nullable(),
      v: V,
      sample: z.boolean(),
      data: grantData,
    })
    .strict(),
  /** tekshiruvga yuborish */
  z.object({ op: z.literal('submit'), id: ID, v: V }).strict(),
  /** tekshiruvchi qaytardi */
  z
    .object({
      op: z.literal('return'),
      id: ID,
      v: V,
      text: clean(500).pipe(z.string().min(5, 'Nimani tuzatish kerakligini yozing.')),
    })
    .strict(),
  /** manba ochib ko'rildi: ishchi nusxa tasdiqlandi */
  z
    .object({ op: z.literal('check'), id: ID, v: V, seen, self: z.boolean().default(false) })
    .strict(),
  /** saytdagi nusxaning manbasi qayta ochib ko'rildi, hech narsa o'zgarmagan */
  z.object({ op: z.literal('recheck'), id: ID, v: V, seen }).strict(),
  z.object({ op: z.literal('publish'), id: ID, v: V }).strict(),
  z
    .object({
      op: z.literal('hide'),
      id: ID,
      v: V,
      text: clean(500).pipe(z.string().min(5, 'Sababini yozing.')),
    })
    .strict(),
  /** arxivdan yangi qabul uchun qoralama: sanasi noma'lum bo'lib boshlanadi */
  z.object({ op: z.literal('renew'), id: ID, v: V }).strict(),
  z.object({ op: z.literal('drop'), id: ID, v: V }).strict(),
  z
    .object({ op: z.literal('rules'), days: z.number().int().min(RECHECK.min).max(RECHECK.max) })
    .strict(),
]);
const allSeen = (v: string[]) =>
  check(
    CHECKS.every((k) => v.includes(k)),
    400,
    'Har bir bandni rasmiy manbadan ko‘rib, belgilang.',
  );
const GAP_TEXT = 'Yozuv to‘liq emas: belgilangan joylarni to‘ldiring.';

export async function grantAct(a: Actor, x: z.infer<typeof deskInput>, now = Date.now()) {
  if (x.op === 'rules') {
    const r = await staff(a);
    check(r.admin, 403, 'Bu muddatni faqat administrator o‘zgartiradi.');
    await editRecord<{ days: number; at: number; by: string; v: number }>(RULES, undefined, () => ({
      days: x.days,
      at: now,
      by: a.id,
      v: 0,
    }));
    await transaction((c) =>
      decide(c, { by: a.id, action: 'grant.rules', data: { days: x.days } }),
    );
    return grantDesk(a, now);
  }
  const NEEDS: Record<typeof x.op, (keyof typeof DUTY)[]> = {
    write: ['edit'],
    submit: ['edit'],
    renew: ['edit'],
    drop: ['edit'],
    return: ['check'],
    check: ['check'],
    recheck: ['check'],
    publish: ['publish'],
    // xato e'lonni saytdan darhol olishni tekshiruvchi ham qila oladi
    hide: ['publish', 'check'],
  };
  const rights = await staff(a, NEEDS[x.op]);
  if (x.op === 'write' && x.id === null) {
    const id = newKey('g_');
    await transaction(async (c) => {
      await c.query(
        'insert into grants (id, data, sample, created_by, edited_by) values ($1, $2, $3, $4, $4)',
        [id, JSON.stringify(x.data), x.sample, a.id],
      );
      await decide(c, { by: a.id, action: 'grant.created', target: 'g:' + id });
    });
    return grantCase(a, id, now);
  }
  const id = x.id!;
  const T = x.op === 'publish' ? await notifyTexts() : null;
  await transaction(async (c) => {
    const [r] = await rowsOf<Row>(c, 'select * from grants where id = $1 for update', [id]);
    if (!r) throw gone();
    if (x.v !== r.v) throw new ApiError(409, staleMessage, 'STALE');
    const data = full(r.data);
    const log = (
      action: string,
      reason = '',
      more: Record<string, string | number | boolean> = {},
    ) => decide(c, { by: a.id, action: 'grant.' + action, target: 'g:' + id, reason, data: more });
    const set = (sql: string, values: unknown[] = []) =>
      c.query(`update grants set ${sql}, updated_at = now(), v = v + 1 where id = $1`, [
        id,
        ...values,
      ]);
    const unchecked = 'checked_by = null, checked_at = null, self_checked = false';
    switch (x.op) {
      case 'write': {
        const fields = grantChanges(data, x.data);
        const sample = r.pub ? false : x.sample;
        // hech narsa o'zgarmagan saqlash tekshiruvni bekor qilmaydi
        if (!fields.length && sample === r.sample) return;
        await set(
          `data = $2, sample = $3, edited_by = $4, edited_at = now(), stage = 'draft', ${unchecked}`,
          [JSON.stringify(x.data), sample, a.id],
        );
        await log('edited', '', { fields: fields.join(',') || 'sample' });
        return;
      }
      case 'submit': {
        check(r.stage === 'draft', 409, 'Bu yozuv qoralamada emas.');
        check(!grantGaps(data, now).length, 400, GAP_TEXT);
        await set(`stage = 'review', note = ''`);
        await log('submitted');
        return;
      }
      case 'return': {
        check(r.stage === 'review' || r.stage === 'checked', 409, 'Bu yozuv tekshiruvda emas.');
        await set(`stage = 'draft', note = $2, ${unchecked}`, [x.text]);
        await log('returned', x.text);
        return;
      }
      case 'check': {
        check(r.stage === 'review', 409, 'Bu yozuv tekshiruvda emas.');
        allSeen(x.seen);
        // qoralama turganda muddat o'tib ketgan bo'lishi mumkin
        check(!grantGaps(data, now).length, 400, GAP_TEXT);
        const own = r.edited_by === a.id;
        check(
          !own || (rights.admin && x.self),
          403,
          rights.admin
            ? 'Bu yozuvni o‘zingiz kiritgansiz. O‘zingiz tekshirayotganingizni alohida belgilang.'
            : 'O‘zingiz kiritgan yozuvni boshqa tekshiruvchi tekshiradi.',
        );
        await set(
          `stage = 'checked', checked_by = $2, checked_at = now(), self_checked = $3, note = ''`,
          [a.id, own],
        );
        await log('checked', '', own ? { self: true } : {});
        return;
      }
      case 'recheck': {
        check(r.pub, 409, 'Bu yozuv hali nashr qilinmagan.');
        check(
          r.place === 'live' || r.place === 'recheck',
          409,
          'Bu yozuv saytda emas — yangi qoralamadan boshlang.',
        );
        allSeen(x.seen);
        await set(`place = 'live', pub_checked_at = now()`);
        await log('rechecked');
        return;
      }
      case 'publish': {
        check(r.stage === 'checked', 409, 'Avval manba tekshirilishi kerak.');
        check(!r.sample, 409, 'Bu namuna yozuv: u ommaga chiqarilmaydi.');
        check(!grantGaps(data, now).length, 400, GAP_TEXT);
        const at = deadlineAt(data.deadline);
        const changed = r.pub ? grantChanges(full(r.pub), data) : [];
        await set(
          `stage = 'done', place = 'live', pub = data, rev = rev + 1, pub_by = $2, pub_at = now(),
           pub_checked_at = checked_at, deadline_at = to_timestamp($3::double precision / 1000.0)`,
          [a.id, at],
        );
        await log('published', '', { rev: r.rev + 1 });
        if (changed.length) await tellSavers(c, r, changed, data, T!);
        return;
      }
      case 'hide': {
        check(r.pub && r.place !== 'hidden', 409, 'Bu yozuv saytda emas.');
        await set(`place = 'hidden', stage = 'draft', note = $2, ${unchecked}`, [x.text]);
        await log('hidden', x.text);
        return;
      }
      case 'renew': {
        check(r.place === 'archive' || r.place === 'hidden', 409, 'Bu yozuv arxivda emas.');
        await set(`data = $2, stage = 'draft', edited_by = $3, edited_at = now(), ${unchecked}`, [
          JSON.stringify({ ...data, deadline: EMPTY_GRANT.deadline }),
          a.id,
        ]);
        await log('renewed');
        return;
      }
      case 'drop': {
        check(!r.pub, 409, 'Nashr qilingan yozuv o‘chirilmaydi — uni saytdan olib qo‘ying.');
        check(
          rights.admin || r.created_by === a.id,
          403,
          'Qoralamani uni kiritgan odam yoki administrator o‘chiradi.',
        );
        await c.query('delete from grants where id = $1', [id]);
        await log('dropped');
      }
    }
  });
  if (x.op === 'publish') pushLater();
  return x.op === 'drop' ? grantDesk(a, now) : grantCase(a, id, now);
}
/** Saqlaganlarga: nima o'zgardi. Bitta nashr — bitta xabar. */
async function tellSavers(
  c: Db,
  r: Row,
  changed: Change[],
  g: GrantData,
  T: Awaited<ReturnType<typeof notifyTexts>>,
) {
  const rows = await rowsOf<{ user_id: string }>(
    c,
    'select user_id from grant_saves where grant_id = $1 and sent_on is null',
    [r.id],
  );
  const what = changed.map((k) => T('grant-change.' + k)).join(', ');
  for (const { user_id } of rows)
    await notice(c, {
      key: `grant:${r.id}:rev${r.rev + 1}:${user_id}`,
      to: user_id,
      title: T('grant-change.title'),
      body: T('grant-change.text', { name: g.title, what }),
      url: '/#grantlar/' + r.id,
    });
}

/* ---------- ⏰ arxiv, qayta tekshirish va eslatma ---------- */
const EVERY = 10 * 60_000;
let swept = 0;
/** 10 daqiqada ko'pi bilan bir marta (force — sinov va qo'lda). */
export async function sweepGrants(force = false, now = Date.now()) {
  if (!force && now - swept < EVERY) return null;
  swept = now;
  const days = await recheckDays();
  const moved = await transaction(async (c) => {
    const old = await rowsOf<{ id: string }>(
      c,
      `update grants set place = 'archive', updated_at = now(), v = v + 1
        where place in ('live', 'recheck') and deadline_at <= to_timestamp($1 / 1000.0) returning id`,
      [now],
    );
    const stale = await rowsOf<{ id: string }>(
      c,
      `update grants set place = 'recheck', updated_at = now(), v = v + 1
        where place = 'live' and pub_checked_at <= to_timestamp($1 / 1000.0) - make_interval(days => $2::int)
        returning id`,
      [now, days],
    );
    for (const { id } of old)
      await decide(c, { by: null, action: 'grant.archived', target: 'g:' + id });
    for (const { id } of stale)
      await decide(c, { by: null, action: 'grant.stale', target: 'g:' + id });
    return { archived: old.length, stale: stale.length };
  });
  return { ...moved, reminded: await remindSavers(now) };
}
/** So'ralgan eslatmalar. Bitta muddat va bitta kun uchun bitta kalit: ikki nusxa server ham ikki marta yozmaydi. */
async function remindSavers(now: number) {
  const rows = await query<{
    user_id: string;
    grant_id: string;
    remind: number[];
    remind_at: Date;
    pub: GrantData;
  }>(
    `select s.user_id, s.grant_id, s.remind, s.remind_at, g.pub from grant_saves s
       join grants g on g.id = s.grant_id join users u on u.id = s.user_id
      where s.remind <> '{}' and s.sent_on is null and u.status = 'active' and g.place in ('live', 'recheck')
        and g.deadline_at > to_timestamp($1 / 1000.0)
        and g.deadline_at < to_timestamp($1 / 1000.0) + interval '32 days'`,
    [now],
  );
  const due = rows.flatMap((r) => {
    const g = full(r.pub);
    // bir necha kun birga o'tib ketgan bo'lsa (server to'xtab turgan) — faqat eng yaqini aytiladi
    const n = Math.min(
      ...r.remind.filter((d) => {
        const t = remindTime(g.deadline, d);
        return t !== null && t <= now && t > r.remind_at.getTime();
      }),
    );
    return Number.isFinite(n) ? [{ ...r, g, n }] : [];
  });
  if (!due.length) return 0;
  const T = await notifyTexts();
  let sent = 0;
  await transaction(async (c) => {
    for (const r of due) {
      const left = daysTo(r.g.deadline, now) ?? r.n;
      const key = `grant:${r.grant_id}:${r.user_id}:${r.g.deadline.day}:${r.n}`;
      const old = await rowsOf(c, 'select 1 from notices where key = $1', [key]);
      if (old.length) continue;
      sent++;
      await notice(c, {
        key,
        to: r.user_id,
        title: T('grant-remind.title', { days: left }),
        body: T('grant-remind.text', { name: r.g.title }),
        url: '/#grantlar/' + r.grant_id,
      });
    }
  });
  if (sent) pushLater();
  return sent;
}

/* ---------- ✅ «Bugungi ishlar» ---------- */
export async function grantWork(a: Actor, now: number): Promise<Omit<Task, 'v'>[]> {
  const rights = await grantRights(a);
  if (!(rights.edit || rights.check || rights.publish) || !mfaReady(a)) return [];
  const [rows, days] = await Promise.all([
    query<Row>(
      `select * from grants where not sample and (stage in ('review', 'checked') or (stage = 'draft' and note <> '')
          or place = 'recheck' or (place = 'live' and pub_checked_at <= to_timestamp($1 / 1000.0)
             - make_interval(days => greatest($2::int, 0))))
        order by updated_at limit 200`,
      [now, (await recheckDays()) - RECHECK.warn],
    ),
    recheckDays(),
  ]);
  return rows.flatMap((r): Omit<Task, 'v'>[] => {
    const g = full(r.data);
    const place = placeNow(r, days, now);
    const base = {
      key: 'g:' + r.id,
      section: 'grants' as const,
      title: `Imkoniyat: ${g.title || 'nomsiz'}`.slice(0, 160),
      detail: g.org,
      at: r.updated_at.getTime(),
      href: '#ishlar/grantlar/' + r.id,
      assignable: true,
    };
    if (r.stage === 'review' && rights.check)
      return [{ ...base, status: 'Rasmiy manbani tekshirish kerak', next: 'check' as const }];
    if (r.stage === 'checked' && rights.publish)
      return [{ ...base, status: 'Tekshirildi — nashr qilish kerak', next: 'approve' as const }];
    if (r.stage === 'draft' && r.note && r.place !== 'hidden' && rights.edit)
      return [{ ...base, status: 'Tuzatishga qaytarildi', next: 'check' as const }];
    const by = r.pub_checked_at ? r.pub_checked_at.getTime() + days * DAY : 0;
    if ((place === 'live' || place === 'recheck') && by - now <= RECHECK.warn * DAY && rights.check)
      return [
        {
          ...base,
          at: r.pub_checked_at!.getTime(),
          due: by,
          status: 'Manbani yangilash kerak',
          next: 'check' as const,
          ...(place === 'recheck' ? { urgent: 'Eskirgani uchun saytdan olindi' } : {}),
        },
      ];
    return [];
  });
}

/* ---------- 🔎 qidiruv ---------- */
export async function grantDocs(now = Date.now()) {
  const rows = await query<Row>(
    `select g.* from grants g where ${OPEN} order by g.deadline_at nulls last limit 500`,
    [now, await recheckDays()],
  );
  return rows.map((r) => ({ id: r.id, g: full(r.pub) }));
}
