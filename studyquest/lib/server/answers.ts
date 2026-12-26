import 'server-only';
import { z } from 'zod';
import {
  ALONE,
  CHOICES,
  kindOf,
  MANY,
  maxOf,
  OTHER,
  OTHER_MAX,
  TEXT_MAX,
  type Answers,
  type AnswerPeople,
  type AnswerTexts,
  type Ask,
  type OtherTexts,
  type PersonAnswers,
  type Question,
  type QuestionsDesk,
} from '../answers';
import { grantProfile, LEVELS } from '../grants';
import type { Actor } from '../types';
import { staleMessage } from './admin/records';
import { ApiError, check } from './auth';
import { rowsOf, type Db } from './commerce/core';
import { clean } from './clean-text';
import { arrange, chiefOnly, openOptions, questionList, type StoredAsk } from './questions';
import { audit, auditMust } from './unistay/audit';
import { query, transaction } from './unistay/db';

/* 🧭 19: «Men haqimda» savollariga javoblar (modul «passport»). Har javob alohida saqlanadi, istalgan payt o'zgaradi yoki
   o'chadi. Javob berishdan oldin odam kim o'qishini ko'radi va rozilik beradi (consent_at): rozilik bo'lmasa javob
   saqlanmaydi va administratorga ko'rinmaydi. O'qiydiganlar — egasi va administrator (2FA bilan, har ochish jurnalda).
   CV, ulashilgan havola, boshqa xodimlar va jurnalga tushmaydi. Hozir hech qanday tashqi xizmatga yuborilmaydi; AI
   ulanganda bu ma'lumotni yuborish uchun alohida rozilik so'raladi. */
const many = <T extends string>(list: readonly [T, ...T[]], max: number) =>
  z
    .array(z.enum(list))
    .min(1)
    .max(max)
    .refine((v) => new Set(v).size === v.length)
    .refine((v) => v.length === 1 || !(v as string[]).includes(ALONE));
const written = clean(TEXT_MAX).pipe(z.string().min(1));
/** Tayyor savollar: har birining javobi alohida tekshiriladi va alohida saqlanadi. */
export const ANSWER = {
  goals: many(CHOICES.goals, MANY.goals),
  level: z.enum(LEVELS),
  busy: many(CHOICES.busy, MANY.busy),
  fields: many(CHOICES.fields, MANY.fields),
  gpa: grantProfile.shape.gpa.unwrap(),
  langs: grantProfile.shape.langs.refine((v) => v.length > 0),
  wants: many(CHOICES.wants, MANY.wants),
  where: many(CHOICES.where, MANY.where),
  past: many(CHOICES.past, MANY.past),
  time: z.enum(CHOICES.time),
  money: z.enum(CHOICES.money),
  block: many(CHOICES.block, MANY.block),
  idea: written,
  more: written,
} satisfies Record<Question, z.ZodType>;

/** Savolning javobi qanday bo'lishi kerak. fresh — yangi javob: olib tashlangan variant qabul qilinmaydi. */
export function shapeOf(q: Ask, fresh: boolean): z.ZodType {
  if (!q.own) return ANSWER[q.id as Question];
  if (q.own.kind === 'text') return written;
  const ids = fresh ? openOptions(q.own) : [...q.own.options.map((o) => o.id), OTHER];
  const one = z.string().refine((v) => ids.includes(v));
  return q.own.kind === 'one'
    ? one
    : z
        .array(one)
        .min(1)
        .max(fresh ? maxOf(q) : ids.length)
        .refine((v) => new Set(v).size === v.length);
}
/** «Boshqa, o'zim yozaman» tanlanganmi (yozma savolda «other» so'zi oddiy matn). */
const picked = (q: Ask, v: unknown) =>
  kindOf(q) !== 'text' && (Array.isArray(v) ? v : [v]).includes(OTHER);

/** Bazadagi javoblar: tanilmagani yoki eskirgani (savol yoki variant ro'yxatdan chiqqan) tushib qoladi. */
export function readAnswers(
  list: Ask[],
  raw: unknown,
  rawTexts?: unknown,
): { answers: Answers; texts: OtherTexts } {
  const rec = (v: unknown) => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const from = rec(raw),
    more = rec(rawTexts);
  const answers: Record<string, unknown> = {},
    texts: OtherTexts = {};
  for (const q of list) {
    if (from[q.id] === undefined) continue;
    const r = shapeOf(q, false).safeParse(from[q.id]);
    if (!r.success) continue;
    answers[q.id] = r.data;
    const t = more[q.id];
    if (picked(q, r.data) && typeof t === 'string') texts[q.id] = t;
  }
  return { answers: answers as Answers, texts };
}
export type MyAnswers = {
  questions: StoredAsk[];
  answers: Answers;
  texts: OtherTexts;
  /** rozilik bergan vaqti; null — hali bermagan */
  agreed: number | null;
};
type AnswerRow = { data: unknown; texts: unknown; consent_at: Date | null };
export async function answersOf(uid: string): Promise<MyAnswers> {
  const [questions, [r]] = await Promise.all([
    questionList(),
    query<AnswerRow>('select data, texts, consent_at from passport_answers where user_id = $1', [
      uid,
    ]),
  ]);
  return {
    questions,
    ...readAnswers(questions, r?.data, r?.texts),
    agreed: r?.consent_at?.getTime() ?? null,
  };
}

export const answerInput = z
  .object({
    op: z.literal('answer'),
    key: z.string().max(60),
    value: z.unknown(),
    text: z.string().max(4000).optional(),
  })
  .strict();
/** Rozilik: javoblarni kim va nima uchun o'qishini ko'rgan. Hamma javob o'chirilsa — bekor bo'ladi. */
export async function agree(a: Actor) {
  const r = await query<{ user_id: string }>(
    `insert into passport_answers (user_id, consent_at) values ($1, now())
     on conflict (user_id) do update set consent_at = now()
       where passport_answers.consent_at is null
     returning user_id`,
    [a.id],
  );
  if (r.length) await audit('passport.agreed', a.id, a.id);
}
/** value — null: javobni o'chirish. */
export async function saveAnswer(a: Actor, x: z.infer<typeof answerInput>) {
  await transaction(async (c) => {
    // savol shu lahzada o'zgarayotgan bo'lsa — kutiladi (questions.ts)
    await c.query('select pg_advisory_xact_lock_shared(hashtext($1))', ['passport-questions']);
    const list = arrange(
      await rowsOf(c, 'select id, shown, own, v from passport_questions order by pos, id'),
    );
    const q = list.find((k) => k.id === x.key);
    if (x.value === null) {
      await c.query(
        `update passport_answers set data = data - $2::text[], texts = texts - $2::text[], updated_at = now()
          where user_id = $1`,
        [a.id, x.key === 'level' ? ['level', 'gpa'] : [x.key]],
      );
      return;
    }
    if (!q?.shown) throw new ApiError(409, staleMessage, 'STALE');
    const r = shapeOf(q, true).safeParse(x.value);
    // administrator variantni hozirgina olib tashlagan bo'lishi mumkin
    if (
      !r.success &&
      q.own &&
      q.own.kind !== 'text' &&
      shapeOf(q, false).safeParse(x.value).success
    )
      throw new ApiError(409, staleMessage, 'STALE');
    if (!r.success) throw r.error;
    const text = picked(q, r.data) ? other.parse(x.text ?? '') : null;
    // GPA faqat o'qiydigan odamdan so'raladi: bosqichi o'zgarsa, ko'rinmaydigan eski baho bazada qolib ketmaydi
    const drop = x.key === 'level' && r.data === 'work' ? ['gpa'] : [];
    const saved = await rowsOf<{ user_id: string }>(
      c,
      `update passport_answers
          set data = (data || jsonb_build_object($2::text, $3::jsonb)) - $4::text[],
              texts = case when $5::text is null then texts - $2::text
                           else texts || jsonb_build_object($2::text, $5::text) end,
              updated_at = now()
        where user_id = $1 and consent_at is not null returning user_id`,
      [a.id, x.key, JSON.stringify(r.data), drop, text],
    );
    if (!saved.length)
      throw new ApiError(409, 'Avval javoblaringizni kim o‘qishiga rozilik bering.', 'CONSENT');
  });
}
const other = clean(OTHER_MAX).pipe(z.string().min(1, '«Boshqa» uchun o‘z javobingizni yozing.'));
export const forgetAnswers = async (uid: string, c?: Db) => {
  const sql = 'delete from passport_answers where user_id = $1 returning user_id';
  return (await (c ? rowsOf(c, sql, [uid]) : query(sql, [uid]))).length > 0;
};

/* ---------- 👁 administrator o'qiydi ---------- */
/* Faqat rozilik berilgan javoblar. Ism bilan birga javob ko'rinadigan har bir so'rov audit jurnaliga yoziladi: kim,
   qachon, kimning yoki qaysi savolning javobini ochgan (javobning o'zi yozilmaydi). Jurnalga yozib bo'lmasa javob ham
   ko'rsatilmaydi. */
const PAGE = 50;
const FROM = 'passport_answers p join users u on u.id = p.user_id';
const READY = "p.consent_at is not null and p.data <> '{}'::jsonb";
const AGREED = `${FROM} where ${READY}`;
const pageOf = (total: number, page: number) => {
  const pages = Math.max(1, Math.ceil(total / PAGE));
  return { pages, page: Math.min(Math.max(1, page), pages), total };
};
const OPTIONS = `case jsonb_typeof(p.data -> k.id)
  when 'array' then p.data -> k.id when 'string' then jsonb_build_array(p.data -> k.id) else '[]'::jsonb end`;
export async function answersDesk(a: Actor): Promise<QuestionsDesk> {
  chiefOnly(a);
  const list = await questionList();
  const pick = list.filter((q) => kindOf(q) !== 'text' && q.id !== 'gpa').map((q) => q.id);
  const [[p], counts, picks] = await Promise.all([
    query<{ n: string }>(`select count(*) as n from ${AGREED}`),
    query<{ k: string; n: string }>(
      `select k, count(*) as n from ${FROM} cross join lateral jsonb_object_keys(p.data) k
        where ${READY} group by k`,
    ),
    query<{ k: string; o: string; n: string }>(
      `select k.id as k, coalesce(x.o ->> 'lang', x.o #>> '{}') as o, count(distinct p.user_id) as n
         from ${FROM}
         cross join unnest($1::text[]) k(id)
         cross join lateral jsonb_array_elements(${OPTIONS}) x(o)
        where ${READY} group by 1, 2`,
      [pick],
    ),
  ]);
  const n = new Map(counts.map((r) => [r.k, Number(r.n)]));
  return {
    people: Number(p.n),
    list: list.map((q) => ({
      ...q,
      n: n.get(q.id) || 0,
      picks: Object.fromEntries(picks.filter((r) => r.k === q.id).map((r) => [r.o, Number(r.n)])),
    })),
  };
}
type Who = { id: string; name: string; login: string; at: Date };
/** Odamlar: ism bo'yicha qidirish yoki bitta variantni tanlaganlar. */
export async function answerPeople(
  a: Actor,
  x: { q: string; by: string; pick: string; page: number },
): Promise<AnswerPeople> {
  chiefOnly(a);
  const words = x.q.trim().toLowerCase().slice(0, 80);
  const by = x.by && x.pick ? x.by : '';
  const where = `${AGREED}
    and ($1 = '' or lower(u.display_name) like $1 or lower(u.login) like $1)
    and ($2 = '' or p.data -> $2 @> jsonb_build_array($3::text) or p.data -> $2 = to_jsonb($3::text)
         or ($2 = 'langs' and p.data -> $2 @> jsonb_build_array(jsonb_build_object('lang', $3::text))))`;
  const args = [words && '%' + words.replace(/[\\%_]/g, '\\$&') + '%', by, x.pick];
  const [t] = await query<{ n: string }>(`select count(*) as n from ${where}`, args);
  const p = pageOf(Number(t.n), x.page);
  const rows = await query<Who & { n: string }>(
    `select u.id, u.display_name as name, u.login, p.updated_at as at,
            (select count(*) from jsonb_object_keys(p.data)) as n
       from ${where} order by p.updated_at desc, u.id limit ${PAGE} offset $4`,
    [...args, (p.page - 1) * PAGE],
  );
  if (by) await auditMust('passport.picks_read', a.id, `${by}:${x.pick}`.slice(0, 120));
  return {
    ...p,
    list: rows.map((r) => ({
      id: r.id,
      name: r.name,
      login: r.login,
      at: r.at.getTime(),
      n: Number(r.n),
    })),
  };
}
/** Bitta savolga o'zi yozilgan javoblar (yozma savol yoki «Boshqa»). */
export async function answerTexts(a: Actor, key: string, page: number): Promise<AnswerTexts> {
  chiefOnly(a);
  const q = (await questionList()).find((k) => k.id === key);
  if (!q) throw new ApiError(404, 'Savol topilmadi.');
  const from = kindOf(q) === 'text' ? 'p.data' : 'p.texts';
  const where = `${AGREED} and ${from} ? $1`;
  const [t] = await query<{ n: string }>(`select count(*) as n from ${where}`, [key]);
  const p = pageOf(Number(t.n), page);
  const rows = await query<Who & { text: string }>(
    `select u.id, u.display_name as name, p.updated_at as at, ${from} ->> $1 as text
       from ${where} order by p.updated_at desc, u.id limit ${PAGE} offset $2`,
    [key, (p.page - 1) * PAGE],
  );
  if (rows.length) await auditMust('passport.texts_read', a.id, key);
  return {
    ...p,
    list: rows.map((r) => ({ id: r.id, name: r.name, at: r.at.getTime(), text: r.text })),
  };
}
export async function personAnswers(a: Actor, uid: string): Promise<PersonAnswers> {
  chiefOnly(a);
  const [questions, [r]] = await Promise.all([
    questionList(),
    query<Who & AnswerRow>(
      `select u.id, u.display_name as name, u.login, p.updated_at as at, p.data, p.texts, p.consent_at
         from ${AGREED} and u.id = $1`,
      [uid],
    ),
  ]);
  check(r, 404, 'Javoblar topilmadi: odam ularni o‘chirgan bo‘lishi mumkin.');
  await auditMust('passport.answers_read', a.id, r.id);
  return {
    id: r.id,
    name: r.name,
    login: r.login,
    at: r.at.getTime(),
    agreed: r.consent_at!.getTime(),
    questions: questions.map(({ id, shown, own }) => ({ id, shown, own })),
    ...readAnswers(questions, r.data, r.texts),
  };
}
