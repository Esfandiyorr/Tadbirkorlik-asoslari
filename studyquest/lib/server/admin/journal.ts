import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Actor } from '../../types';
import { siteGet, siteUpdate } from '../site-content';
import { standalone } from '../unistay/mode';

/* 🧾 10: o'zgarishlar jurnali — kim, qachon, qaysi bo'limda, nimani o'zgartirdi.
   site/staffActivity/<vaqt-id>; mustaqil rejimda audit_log jadvaliga ham (u yerdan o'chirib bo'lmaydi).
   YOZILMAYDI: parol, token, xabar yoki izoh matni, hujjat mazmuni, telefon, e-pochta, baho qiymati. Faqat amal nomi,
   yozuvning ichki id si va o'zgargan maydonlar NOMI. */
export type JournalRow = {
  id: string;
  at: number;
  by: string;
  /** xodim ismi (xodimlar ro'yxatida ko'rinadigan ism) */
  n?: string;
  action: string;
  target: string;
  section?: string;
  /** o'zgargan maydonlar nomi */
  f?: string[];
};
export const JOURNAL_KEPT = 300;

export async function journal(
  a: Pick<Actor, 'id' | 'name'>,
  section: string,
  action: string,
  target: string,
  fields: string[] = [],
  now = Date.now(),
) {
  try {
    const id = now + '-' + randomUUID().slice(0, 8);
    const old = Object.keys((await siteGet<Record<string, JournalRow>>('staffActivity')) || {});
    const f = fields.map((x) => String(x).slice(0, 40)).slice(0, 20);
    const row: JournalRow = {
      id,
      at: now,
      by: a.id,
      ...(a.name ? { n: a.name.slice(0, 80) } : {}),
      action: action.slice(0, 60),
      target: target.slice(0, 160),
      section,
      ...(f.length ? { f } : {}),
    };
    const patch: Record<string, unknown> = { ['staffActivity/' + id]: row };
    for (const key of old.sort().slice(0, Math.max(0, old.length - (JOURNAL_KEPT - 1))))
      patch['staffActivity/' + key] = null;
    await siteUpdate(patch);
    if (standalone()) {
      const { audit } = await import('../unistay/audit');
      await audit(
        `${section}.${action}`,
        a.id,
        row.target,
        f.length ? { fields: f.join(',') } : {},
      );
    }
  } catch {
    // jurnal yozilmasa ham asosiy amal bajarilgan — faqat xabar qoldiriladi (ma'lumotsiz)
    console.error('Journal write failed:', section, action);
  }
}

/* ---------- /api/platform amallari: qaysi biri jurnalga tushadi ---------- */
const SECTION: Record<string, string> = {
  siteSettings: 'settings',
  settings: 'settings',
  role: 'roles',
  news: 'news',
  promo: 'news',
  reminders: 'news',
  pushAdmin: 'news',
  videos: 'content',
  siteText: 'content',
  siteContacts: 'content',
  topicQuiz: 'content',
  avatarLibrary: 'content',
  avatarAdmin: 'content',
  liveAdmin: 'content',
  premiumAdmin: 'payments',
  backup: 'system',
  dbSecurity: 'system',
  appAdmin: 'accounts',
  legacyStudent: 'accounts',
  legacyResetPassword: 'accounts',
  legacyDeleteStudent: 'accounts',
  initializeStudentPasswords: 'accounts',
  googleUnlink: 'accounts',
  assignClass: 'accounts',
  awardBadge: 'accounts',
  saveCourse: 'courses',
  saveModule: 'courses',
  saveLesson: 'courses',
  saveQuiz: 'courses',
  saveClass: 'courses',
  saveSubject: 'courses',
  importCatalog: 'courses',
};
const ID_KEYS = ['id', 'uid', 'userId', 'course', 'courseId', 'lessonId', 't', 'topic', 'key'];
/** id ga o'xshagan qisqa qiymat; bo'shliq yoki matn bo'lsa (shaxsiy ma'lumot bo'lishi mumkin) — yozilmaydi. */
const safeId = (v: unknown) =>
  typeof v === 'string' && /^[A-Za-z0-9_:~.-]{1,80}$/.test(v) ? v : '';

export async function journalPlatform(a: Actor, action: string, input: unknown) {
  const section = SECTION[action];
  if (!section || (a.role !== 'admin' && a.role !== 'teacher')) return;
  const p = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const op = safeId(p.op);
  const target = ID_KEYS.map((k) => safeId(p[k])).find(Boolean) || '';
  const fields = Object.keys(p).filter((k) => k !== 'op' && !ID_KEYS.includes(k));
  if (action === 'role')
    fields.push('→' + safeId(p.role) + (p.blocked === true ? ' (yopildi)' : ''));
  await journal(a, section, action + (op ? ':' + op : ''), target, fields);
}
