import 'server-only';
import { query } from './db';

/* 🧾 Audit jurnali (audit_log). Ilova roli faqat qo'sha oladi — o'zgartira ham, o'chira ham olmaydi
   (db/migrations/0001_core.sql). Shaxsiy ma'lumot yozilmaydi: login, parol, IP, ism — yo'q; faqat ichki id,
   amal nomi va kerak bo'lsa obyekt id si. Jurnalga yozib bo'lmasa asosiy amal to'xtamaydi. */

export async function audit(
  action: string,
  actorId: string | null = null,
  target: string | null = null,
  meta: Record<string, string | number | boolean> = {},
) {
  try {
    await query('insert into audit_log (actor_id, action, target, meta) values ($1, $2, $3, $4)', [
      actorId,
      action,
      target,
      JSON.stringify(meta),
    ]);
  } catch {
    console.error('Unistay audit write failed:', action);
  }
}
