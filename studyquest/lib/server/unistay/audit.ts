import 'server-only';
import { query } from './db';

/* 🧾 Audit jurnali (audit_log). Ilova roli faqat qo'sha oladi — o'zgartira ham, o'chira ham olmaydi
   (db/migrations/0001_core.sql). Shaxsiy ma'lumot yozilmaydi: login, parol, IP, ism — yo'q; faqat ichki id,
   amal nomi va kerak bo'lsa obyekt id si. Jurnalga yozib bo'lmasa asosiy amal to'xtamaydi. */

/** Baza amal nomida faqat kichik harf oladi (0001_core.sql): «siteContacts:member» → «site_contacts:member».
    Aks holda bunday amal jurnalga jimgina tushmay qolardi. */
export const auditAction = (action: string) =>
  action.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()).slice(0, 64);

type Entry = [
  action: string,
  actorId?: string | null,
  target?: string | null,
  meta?: Record<string, string | number | boolean>,
];
/** Yozilmasa xato beradi: iz qoldirmasdan ochilmasligi kerak bo'lgan ma'lumot uchun (answers.ts). */
export const auditMust = (...[action, actorId = null, target = null, meta = {}]: Entry) =>
  query('insert into audit_log (actor_id, action, target, meta) values ($1, $2, $3, $4)', [
    actorId,
    auditAction(action),
    target,
    JSON.stringify(meta),
  ]);
export async function audit(...entry: Entry) {
  const [action] = entry;
  try {
    await auditMust(...entry);
  } catch {
    console.error('Unistay audit write failed:', action);
  }
}
