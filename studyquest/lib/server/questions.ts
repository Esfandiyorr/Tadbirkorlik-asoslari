import 'server-only';
import { z } from 'zod';
import {
  BUILT_IN,
  isOwn,
  kindOf,
  OTHER,
  OWN_KINDS,
  OWN_LIMITS,
  QUESTIONS,
  type Ask,
  type OwnId,
  type OwnQuestion,
  type QuestionId,
} from '../answers';
import type { Actor } from '../types';
import { journal } from './admin/journal';
import { staleMessage } from './admin/records';
import { ApiError, check } from './auth';
import { clean } from './clean-text';
import { newKey, rowsOf, type Db } from './commerce/core';
import { mfaReady, mfaRequiredMessage } from './unistay/access';
import { query, transaction } from './unistay/db';

/* 🧭 19: savollar ro'yxati (modul «passport»). Tayyor savollar kodda, administrator qo'shgani bazada. Tartib va
   ko'rinish ikkalasi uchun ham bazada; hech narsa o'zgartirilmagan bo'lsa jadval bo'sh va tayyor tartib ishlaydi.
   Javob berilgan savolning turi o'zgarmaydi va o'chirilmaydi — yashiriladi; ishlatilgan variant ham nomi bilan qoladi. */
type Row = { id: string; shown: boolean; own: OwnQuestion | null; v: number };
export type StoredAsk = Ask & { v: number };
const READ = 'select id, shown, own, v from passport_questions order by pos, id';

/** Bazadagi tartib; keyin kodga qo'shilgan tayyor savol o'zidan oldingisining yoniga tushadi. */
export function arrange(rows: Row[]): StoredAsk[] {
  const list: StoredAsk[] = rows
    .filter((r) => (r.own ? isOwn(r.id) : (QUESTIONS as readonly string[]).includes(r.id)))
    .map((r) => ({ id: r.id as QuestionId, shown: r.shown, own: r.own, v: r.v }));
  BUILT_IN.forEach((q, i) => {
    if (list.some((x) => x.id === q.id)) return;
    const at = i ? list.findIndex((x) => x.id === BUILT_IN[i - 1].id) + 1 : 0;
    list.splice(at, 0, { ...q, v: 0 });
  });
  return list;
}
export const questionList = async (): Promise<StoredAsk[]> => arrange(await query<Row>(READ));

/** Faqat administrator, ikki bosqichli kirish bilan. */
export function chiefOnly(a: Actor) {
  check(a.role === 'admin', 403, 'Bu bo‘limga ruxsat yo‘q.');
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
}

/* ---------- ✍️ o'zgartirish ---------- */
const word = (max: number) => clean(max).pipe(z.string().min(1, 'Matnni uch tilda ham kiriting.'));
const words = (max: number) => z.object({ uz: word(max), en: word(max), ru: word(max) }).strict();
const id = z.string().regex(/^([a-z]{2,20}|q_[\w-]{8,40})$/);
const own = z
  .object({
    kind: z.enum(OWN_KINDS),
    max: z.number().int().min(0).max(OWN_LIMITS.options),
    other: z.boolean(),
    title: words(OWN_LIMITS.title),
    hint: words(OWN_LIMITS.hint).nullable(),
    // yangi variantda id bo'sh: kalitni server beradi
    options: z
      .array(
        words(OWN_LIMITS.option)
          .extend({ id: z.string().regex(/^(|o_[\w-]{6,20})$/) })
          .strict(),
      )
      .max(OWN_LIMITS.options, `Ko‘pi bilan ${OWN_LIMITS.options} ta variant bo‘ladi.`),
  })
  .strict()
  .superRefine((q, c) => {
    const bad = (message: string) => c.addIssue({ code: 'custom', message });
    if (q.kind === 'text') return;
    if (q.options.length + Number(q.other) < 2) bad('Kamida 2 ta variant kiriting.');
    const ids = q.options.map((o) => o.id).filter(Boolean);
    if (new Set(ids).size !== ids.length) bad('Variantlar takrorlangan.');
    const names = q.options.map((o) => o.uz.toLowerCase());
    if (new Set(names).size !== names.length) bad('Bir xil variant ikki marta yozilgan.');
    if (q.kind === 'many' && q.max === 1) bad('Bitta javob uchun «Bitta javob» turini tanlang.');
  });
export const questionInput = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('write'),
      id: id.nullable(),
      v: z.number().int().min(0),
      shown: z.boolean(),
      own,
    })
    .strict(),
  z.object({ op: z.literal('order'), ids: z.array(id).min(1).max(100) }).strict(),
  z.object({ op: z.literal('show'), id, shown: z.boolean() }).strict(),
  z.object({ op: z.literal('remove'), id }).strict(),
]);
type Input = z.infer<typeof questionInput>;

const stale = () => new ApiError(409, staleMessage, 'STALE');
/** Shu savolga javob berganlar soni (rozilikdan qat'i nazar: javob egasiniki). */
const usedBy = async (c: Db, key: string) =>
  Number(
    (
      await rowsOf<{ n: string }>(c, 'select count(*) as n from passport_answers where data ? $1', [
        key,
      ])
    )[0].n,
  );
/** Javoblarda uchraydigan variantlar. */
const usedOptions = async (c: Db, key: string) =>
  new Set(
    (
      await rowsOf<{ o: string }>(
        c,
        `select distinct x.o from passport_answers p
           cross join lateral jsonb_array_elements_text(
             case jsonb_typeof(p.data -> $1) when 'array' then p.data -> $1
               when 'string' then jsonb_build_array(p.data -> $1) else '[]'::jsonb end) x(o)`,
        [key],
      )
    ).map((r) => r.o),
  );
/** Ro'yxatni to'liq yozadi: tartib raqamlari doim ketma-ket. */
async function keep(c: Db, list: StoredAsk[]) {
  await c.query(
    `insert into passport_questions (id, pos, shown, own)
     select x.id, x.pos, x.shown, nullif(x.own, 'null'::jsonb)
       from jsonb_to_recordset($1::jsonb) x(id text, pos int, shown boolean, own jsonb)
     on conflict (id) do update
       set pos = excluded.pos, shown = excluded.shown, own = excluded.own,
           -- tartib o'zgarishi ochiq turgan muharrirni eskirtirmaydi
           v = passport_questions.v + case when (passport_questions.shown, passport_questions.own)
             is distinct from (excluded.shown, excluded.own) then 1 else 0 end,
           updated_at = now()
     where (passport_questions.pos, passport_questions.shown, passport_questions.own)
           is distinct from (excluded.pos, excluded.shown, excluded.own)`,
    [JSON.stringify(list.map((q, i) => ({ id: q.id, pos: i + 1, shown: q.shown, own: q.own })))],
  );
}
function fitOwn(q: z.infer<typeof own>, old: OwnQuestion | null, used: Set<string>): OwnQuestion {
  if (q.kind === 'text') return { ...q, max: 0, other: false, options: [] };
  const known = new Map(old?.options.map((o) => [o.id, o]));
  const options = q.options.map((o) => {
    if (o.id && !known.has(o.id)) throw stale();
    return { ...o, id: o.id || newKey('o_').slice(0, 14) };
  });
  // kimdir tanlagan variant butunlay yo'qolmaydi: eski javobda nomi qoladi, yangi javobda chiqmaydi
  const gone = (old?.options || [])
    .filter((o) => used.has(o.id) && !options.some((x) => x.id === o.id))
    .map((o) => ({ ...o, off: true }));
  const max = q.kind === 'one' || q.max >= options.length + Number(q.other) ? 0 : q.max;
  return { ...q, max, options: [...options, ...gone] };
}
export async function questionAct(a: Actor, x: Input) {
  chiefOnly(a);
  const done = await transaction(async (c) => {
    await c.query('select pg_advisory_xact_lock(hashtext($1))', ['passport-questions']);
    const list = arrange(await rowsOf<Row>(c, READ));
    const at = 'id' in x && x.id ? list.findIndex((q) => q.id === x.id) : -1;
    if ('id' in x && x.id) check(at >= 0, 404, 'Savol topilmadi.');
    switch (x.op) {
      case 'write': {
        const old = at >= 0 ? list[at] : null;
        if (old) {
          check(!!old.own, 400, 'Tayyor savol matni «Dizayn va kontent» bo‘limida o‘zgartiriladi.');
          if (old.v !== x.v) throw stale();
          if (kindOf(old) !== x.own.kind)
            check(
              !(await usedBy(c, old.id)),
              409,
              'Bu savolga javob berilgan, shuning uchun turi o‘zgarmaydi. Uni yashirib, yangi savol qo‘shing.',
            );
          const next = fitOwn(x.own, old.own, await usedOptions(c, old.id));
          list[at] = { ...old, shown: x.shown, own: next };
        } else {
          check(
            list.filter((q) => q.own).length < OWN_LIMITS.questions,
            409,
            `Ko‘pi bilan ${OWN_LIMITS.questions} ta savol qo‘shiladi.`,
          );
          const q: StoredAsk = {
            id: newKey('q_') as OwnId,
            shown: x.shown,
            own: fitOwn(x.own, null, new Set()),
            v: 0,
          };
          // «Yana nima qo'shmoqchisiz?» oxirgi savol bo'lib qoladi
          const last = list.at(-1)?.id === 'more' ? list.length - 1 : list.length;
          list.splice(last, 0, q);
          await keep(c, list);
          return { act: 'add', id: q.id };
        }
        break;
      }
      case 'order': {
        const by = new Map(list.map((q) => [q.id as string, q]));
        // boshqa oynada savol qo'shilgan yoki o'chirilgan bo'lsa — ro'yxat yangilanadi
        if (x.ids.length !== list.length || !x.ids.every((k) => by.delete(k))) throw stale();
        list.sort((p, q) => x.ids.indexOf(p.id) - x.ids.indexOf(q.id));
        break;
      }
      case 'show':
        if (!x.shown)
          check(
            list.some((q) => q.shown && q.id !== x.id),
            409,
            'Kamida bitta savol ko‘rinib turishi kerak.',
          );
        list[at] = { ...list[at], shown: x.shown };
        break;
      case 'remove': {
        const q = list[at];
        check(!!q.own, 400, 'Tayyor savol o‘chirilmaydi, uni yashirish mumkin.');
        check(
          !(await usedBy(c, q.id)),
          409,
          'Bu savolga javob berilgan. O‘chirib bo‘lmaydi, lekin yashirish mumkin.',
        );
        await c.query('delete from passport_questions where id = $1', [q.id]);
        return { act: 'remove', id: q.id };
      }
    }
    await keep(c, list);
    return {
      act: x.op === 'show' ? (x.shown ? 'show' : 'hide') : x.op === 'write' ? 'edit' : 'order',
      id: 'id' in x && x.id ? x.id : 'order',
    };
  });
  await journal(a, 'about', 'about:' + done.act, done.id);
  return done;
}
/** Tanlash mumkin bo'lgan variantlar (yashirilganisiz). */
export const openOptions = (q: OwnQuestion) => [
  ...q.options.filter((o) => !o.off).map((o) => o.id),
  ...(q.other ? [OTHER] : []),
];
