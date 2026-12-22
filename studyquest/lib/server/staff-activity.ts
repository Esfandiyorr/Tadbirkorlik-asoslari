import 'server-only';
import type { Actor } from '../types';
import { staff } from './auth';
import { siteGet } from './site-content';
import { journal, type JournalRow } from './admin/journal';
export type StaffActivity = JournalRow;
/** Faqat boshqaruv amali va nishoni; parol, javob, qayd va baho yozilmaydi. */
export async function recordStaffActivity(a: Actor, action: string, target: string) {
  staff(a);
  await journal(a, action.split(':')[0], action, target);
}
/** Administrator — hammasini; o'qituvchi — mavzu holati va o'zi bajargan amallar. */
export async function staffActivity(a: Actor, limit = 50) {
  staff(a);
  const rows = Object.values((await siteGet<Record<string, JournalRow>>('staffActivity')) || {});
  return rows
    .filter((r) => a.role === 'admin' || r.action.startsWith('topic:') || r.by === a.id)
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}
