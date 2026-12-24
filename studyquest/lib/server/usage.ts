import 'server-only';
import { z } from 'zod';
import type { Actor } from '../types';
import {
  USAGE_DAYS,
  usageEventOk,
  usageSummary,
  type UsageEvent,
  type UsageRow,
  type UsageView,
} from '../usage';
import { check } from './auth';
import { query } from './unistay/db';

/* 📈 11: jamlangan foydalanish sonlari (lib/usage.ts). So'rov yuborgan odam faqat ruxsat uchun tekshiriladi: kimligi
   jadvalga ham, jurnalga ham yozilmaydi. */
const TODAY = "(now() at time zone 'Asia/Tashkent')::date";

export const usageInput = z
  .object({
    e: z
      .array(z.tuple([z.string().max(10), z.string().max(10), z.string().max(6)]))
      .min(1)
      .max(20),
  })
  .strict();

/** Xodimlar sanalmaydi: ular bo'limlarni ish yuzasidan ochadi va natijani buzadi. */
export const usageCounted = (a: Actor) => a.role === 'student';

export async function countUsage(events: string[][]) {
  check(
    events.every(([p, s, k]) => usageEventOk(p, s, k)),
    400,
    'Noma’lum hodisa',
  );
  // bitta so'rovda bir xil hodisa bir marta sanaladi
  const list = [...new Map(events.map((e) => [e.join('.'), e])).values()] as UsageEvent[];
  await query(
    `insert into usage_counts (day, path, step, kind, n)
     select ${TODAY}, path, step, kind, 1
       from unnest($1::text[], $2::text[], $3::text[]) as e (path, step, kind)
     order by path, step, kind
     on conflict (day, path, step, kind) do update set n = usage_counts.n + 1`,
    [0, 1, 2].map((i) => list.map((e) => e[i])),
  );
}

export async function usageView(a: Actor, days: number): Promise<UsageView> {
  check(a.role === 'admin', 403, 'Bu amal uchun ruxsat yetarli emas');
  check((USAGE_DAYS as readonly number[]).includes(days), 400, 'Noto‘g‘ri davr');
  const [[span], rows] = await Promise.all([
    query<{ from: string; to: string; since: string | null }>(
      `select (${TODAY} - ($1::int - 1))::text as "from", ${TODAY}::text as "to",
              (select min(day)::text from usage_counts) as since`,
      [days],
    ),
    query<UsageRow>(
      `select path, step, kind, sum(n)::int as n from usage_counts
        where day > ${TODAY} - $1::int group by path, step, kind`,
      [days],
    ),
  ]);
  return { days, ...span, ...usageSummary(rows) };
}

/** Bosh sahifa (administrator): 7 kunda boshlangan va oxiriga yetgan yo'llar. Hech kim boshlamagan — null. */
export async function usageWeek(a: Actor): Promise<{ done: number; started: number } | null> {
  if (a.role !== 'admin') return null;
  const { paths } = await usageView(a, 7);
  const sum = (k: 'started' | 'finished') => paths.reduce((s, p) => s + p[k], 0);
  return sum('started') ? { done: sum('finished'), started: sum('started') } : null;
}
