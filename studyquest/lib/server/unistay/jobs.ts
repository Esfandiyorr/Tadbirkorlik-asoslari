import 'server-only';
import { query } from './db';

/* ⏱ Navbat ishlari (Vercel Cron va «fonda so'rov» o'rniga). Ilova ishni jobs jadvaliga qo'yadi, alohida worker
   jarayoni (scripts/unistay-worker.mjs, Docker'da «worker» xizmati) ularni `for update skip locked` bilan oladi,
   bajaradi, xato bo'lsa kechiktirib qayta urinadi. dedupe_key bir xil ishni ikki marta qo'ymaslik uchun
   (masalan, «sessions.cleanup:2026-12-17»). Ish nomi va yuki ichida maxfiy kalit yoki shaxsiy ma'lumot bo'lmaydi. */

const KIND = /^[a-z][a-z0-9_.:-]{1,63}$/;

export async function enqueue(
  kind: string,
  payload: Record<string, unknown> = {},
  options: { runAt?: Date; dedupeKey?: string; maxAttempts?: number } = {},
): Promise<number | null> {
  if (!KIND.test(kind)) throw new Error('Ish nomi noto‘g‘ri');
  const [row] = await query<{ id: string }>(
    `insert into jobs (kind, payload, run_at, dedupe_key, max_attempts)
     values ($1, $2, coalesce($3, now()), $4, $5)
     on conflict (dedupe_key) do nothing
     returning id`,
    [
      kind,
      JSON.stringify(payload),
      options.runAt ?? null,
      options.dedupeKey ?? null,
      Math.min(Math.max(options.maxAttempts ?? 5, 1), 50),
    ],
  );
  return row ? Number(row.id) : null;
}
