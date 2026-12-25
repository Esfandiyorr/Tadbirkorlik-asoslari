import 'server-only';
import type { Actor } from '../../types';
import { enabledModules } from '../../unistay/modules';
import { query } from './db';
import { ModuleDisabled, standalone } from './mode';

/* 📚 16: o'qituvchi yaratgan kurslar (courses yozuvida made: true). Bo'lim o'chiq bo'lsa bunday kurslar menyuda,
   qidiruvda, havola va API orqali ham ochilmaydi. Yozuvlar, xaridlar va natijalar o'chmaydi. */
export const madeOn = () =>
  standalone() && enabledModules().some((m) => m.code === 'teacher-courses');
export function requireMade() {
  if (!madeOn()) throw new ModuleDisabled('teacher-courses');
}

type Extra = { author: string; stars?: { avg: number; count: number } };
let memo: { at: number; v: Record<string, Extra> } | null = null;
/** Nashr yoki arxivdan keyin ro'yxat ma'lumoti qayta o'qiladi. */
export const forgetCourses = () => {
  memo = null;
};
/** Kurs kartasidagi qo'shimchalar: muallif ismi (hisobi o'chirilgan bo'lsa — yo'q) va o'rtacha baho. */
export async function courseExtras(): Promise<Record<string, Extra>> {
  if (!madeOn()) return {};
  if (memo && Date.now() - memo.at < 30_000) return memo.v;
  const rows = await query<{ id: string; author: string | null; avg: string | null; n: string }>(
    `select w.id, case when u.status = 'active' then u.display_name end author, r.avg, coalesce(r.n, 0) n
       from course_works w left join users u on u.id = w.owner_id
       left join (select course_id, avg(stars) avg, count(*) n from course_reviews group by course_id) r
         on r.course_id = w.id
      where w.live_version is not null`,
  );
  const v = Object.fromEntries(
    rows.map((r) => [
      r.id,
      {
        author: r.author || '',
        ...(Number(r.n)
          ? { stars: { avg: Math.round(Number(r.avg) * 10) / 10, count: Number(r.n) } }
          : {}),
      },
    ]),
  );
  memo = { at: Date.now(), v };
  return v;
}

/** Tasdiqlangan, hali saytga chiqmagan kurslar: administrator narx va ulushni nashrdan oldin qo'yadi. */
export async function waitingCourses(): Promise<{ id: string; title: string }[]> {
  if (!madeOn()) return [];
  return query(
    `select id, title from course_works where live_version is null and state = 'approved' order by title limit 200`,
  );
}

/** O'qituvchining bosh sahifasi: saytdagi kurslarida nechta o'quvchi bor (bir odam ikki kursda — bir marta). */
export async function myLearners(a: Actor) {
  if (!madeOn() || a.role !== 'teacher') return null;
  const [r] = await query<{ n: string; courses: string }>(
    `select count(distinct m.user_id) n, count(distinct w.id) courses
       from course_works w left join course_members m on m.course_id = w.id
      where w.owner_id = $1 and w.live_version is not null and w.archived_at is null`,
    [a.id],
  );
  return Number(r.courses) ? { n: Number(r.n), courses: Number(r.courses) } : null;
}
