import type { Task } from '@/lib/admin/tasks';
import { GET as tasksGet } from '@/app/api/admin/tasks/route';
import { call, type Person } from './commerce-app';

/** «Bugungi ishlar» ro'yxati — shu xodim ko'radigan holda. */
export async function reviewQueue(p: Person): Promise<Task[]> {
  const r = await call(tasksGet, p, '/api/admin/tasks');
  if (r.status !== 200) throw new Error(r.text);
  return r.json.tasks;
}
