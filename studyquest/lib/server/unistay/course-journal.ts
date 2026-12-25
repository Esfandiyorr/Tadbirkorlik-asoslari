import 'server-only';
import type { Actor } from '../../types';
import type { CourseJournal } from '../../courses/draft';
import { ApiError, check } from '../auth';
import { mfaReady, mfaRequiredMessage, notFound, permit, staffGroups } from './access';
import { audit } from './audit';
import { madeOn } from './course-made';
import { query } from './db';

/* 📒 16: kurs jurnali. Kurs muallifi bo'lish jurnalni ochmaydi — faqat guruh biriktirilgan o'qituvchi o'z
   guruhlaridagi va shu kursda guruhi bilan o'qiyotgan odamlarni ko'radi; administrator — hammasini.
   Kutilayotgan (tasdiqlanmagan) guruh so'rovi bilan odam bu yerda chiqmaydi. */
export async function journalCourses(a: Actor) {
  scope(a);
  if (!madeOn()) return [];
  return query<{ id: string; title: string }>(
    `select id, data ->> 'title' title from documents
      where collection = 'courses' and coalesce((data ->> 'made')::boolean, false) and (data ->> 'published')::boolean
      order by title limit 500`,
  );
}
function scope(a: Actor) {
  const s = permit(a, 'grades', 'read');
  check(s === 'all' || s === 'group', 403, 'Bu amal uchun ruxsat yo‘q.');
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  return s;
}
export async function courseJournal(a: Actor, course: string): Promise<CourseJournal> {
  const groups = scope(a) === 'all' ? null : await staffGroups(a.id);
  const own = (await journalCourses(a)).find((c) => c.id === course);
  if (!own) throw notFound();
  const lessons = await query<{ id: string; title: string; quiz: boolean }>(
    `select l.id, l.title, exists (select 1 from documents d where d.collection = 'quizzes' and d.id = l.id || '-q') quiz
       from lessons l where l.course_id = $1 and l.published order by l.position`,
    [course],
  );
  const people = await query<{
    id: string;
    name: string;
    grp: string | null;
    read: string;
    at: Date | null;
    scores: Record<string, number> | null;
  }>(
    `select u.id, u.display_name name, u.group_id grp,
            (select count(*) from progress p where p.user_id = u.id and p.completed and p.lesson_id = any($2::text[])) read,
            (select max(p.updated_at) from progress p where p.user_id = u.id and p.lesson_id = any($2::text[])) at,
            (select jsonb_object_agg(quiz_id, best) from (
               select quiz_id, max(score) best from attempts t
                where t.user_id = u.id and t.course_id = $1 and t.submitted_at is not null group by quiz_id) q) scores
       from course_members m join users u on u.id = m.user_id
      where m.course_id = $1 and u.status = 'active'
        and ($3::text[] is null or (m.with_group and u.group_id = any($3::text[])))
      order by u.group_id nulls last, u.display_name limit 3000`,
    [course, lessons.map((l) => l.id), groups],
  );
  await audit('grades.course', a.id, course);
  return {
    course: own,
    lessons,
    rows: people.map((p) => ({
      id: p.id,
      name: p.name,
      group: p.grp || '',
      read: Number(p.read),
      at: p.at ? p.at.getTime() : 0,
      scores: Object.fromEntries(
        Object.entries(p.scores || {}).map(([k, v]) => [k.replace(/-q$/, ''), Number(v)]),
      ),
    })),
    groups: [...new Set(people.map((p) => p.grp || '').filter(Boolean))],
  };
}
