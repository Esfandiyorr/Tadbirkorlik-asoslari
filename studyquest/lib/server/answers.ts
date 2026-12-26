import 'server-only';
import { z } from 'zod';
import { ALONE, CHOICES, IDEA_MAX, MANY, QUESTIONS, type Answers, type Question } from '../answers';
import { grantProfile, LEVELS, STUDY_FIELDS } from '../grants';
import type { Actor } from '../types';
import type { Db } from './commerce/core';
import { clean } from './clean-text';
import { query } from './unistay/db';

/* 🧭 19: «Men haqimda» savollariga javoblar (modul «passport»). Har javob alohida saqlanadi, istalgan payt o'zgaradi yoki
   o'chadi. Faqat egasiga qaytadi: CV, ulashilgan havola, xodimlar sahifasi va jurnalga tushmaydi. Hozir hech qanday
   tashqi xizmatga yuborilmaydi; AI ulanganda bu ma'lumotni yuborish uchun alohida rozilik so'raladi. */
const many = <T extends string>(list: readonly [T, ...T[]], max: number) =>
  z
    .array(z.enum(list))
    .min(1)
    .max(max)
    .refine((v) => new Set(v).size === v.length)
    .refine((v) => v.length === 1 || !(v as string[]).includes(ALONE));
/** Har savolning javobi alohida tekshiriladi va alohida saqlanadi. */
export const ANSWER = {
  goals: many(CHOICES.goals, MANY.goals),
  level: z.enum(LEVELS),
  busy: many(CHOICES.busy, MANY.busy),
  fields: many(STUDY_FIELDS, MANY.fields),
  gpa: grantProfile.shape.gpa.unwrap(),
  langs: grantProfile.shape.langs.refine((v) => v.length > 0),
  wants: many(CHOICES.wants, MANY.wants),
  where: many(CHOICES.where, MANY.where),
  past: many(CHOICES.past, MANY.past),
  time: z.enum(CHOICES.time),
  money: z.enum(CHOICES.money),
  block: many(CHOICES.block, MANY.block),
  idea: clean(IDEA_MAX).pipe(z.string().min(1)),
} satisfies Record<Question, z.ZodType>;

/** Bazadagi javoblar: tanilmagani yoki eskirgani (variant ro'yxatdan chiqqan) tushib qoladi. */
export function readAnswers(raw: unknown): Answers {
  const from = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(
    QUESTIONS.flatMap((k) => {
      const r = from[k] === undefined ? null : ANSWER[k].safeParse(from[k]);
      return r?.success ? [[k, r.data]] : [];
    }),
  );
}
export async function answersOf(uid: string): Promise<Answers> {
  const [r] = await query<{ data: unknown }>(
    'select data from passport_answers where user_id = $1',
    [uid],
  );
  return readAnswers(r?.data);
}
export const answerInput = z
  .object({ op: z.literal('answer'), key: z.enum(QUESTIONS), value: z.unknown() })
  .strict();
/** value — null: javobni o'chirish. */
export async function saveAnswer(a: Actor, x: z.infer<typeof answerInput>) {
  const value = x.value === null ? null : ANSWER[x.key].parse(x.value);
  // GPA faqat o'qiydigan odamdan so'raladi: bosqichi o'zgarsa, ko'rinmaydigan eski baho bazada qolib ketmaydi
  const drop = x.key === 'level' && (!value || value === 'work') ? ['gpa'] : [];
  if (value === null)
    await query(
      'update passport_answers set data = data - $2::text[], updated_at = now() where user_id = $1',
      [a.id, [x.key, ...drop]],
    );
  else
    await query(
      `insert into passport_answers (user_id, data) values ($1, jsonb_build_object($2::text, $3::jsonb))
       on conflict (user_id) do update
         set data = (passport_answers.data || excluded.data) - $4::text[], updated_at = now()`,
      [a.id, x.key, JSON.stringify(value), drop],
    );
}
export const forgetAnswers = async (uid: string, c?: Db) => {
  const sql = 'delete from passport_answers where user_id = $1';
  await (c ? c.query(sql, [uid]) : query(sql, [uid]));
};
