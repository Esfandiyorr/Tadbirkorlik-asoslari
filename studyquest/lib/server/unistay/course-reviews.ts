import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { check } from '../auth';
import { requirePaidCourse } from '../course-access';
import { forgetCourses, requireMade } from './course-made';
import { query } from './db';

/* ⭐ Kursga baho: faqat kursni o'qiyotgan odam (kamida bitta darsni boshlagan) va faqat bitta — keyin o'zgartirsa
   bo'ladi. Muallif o'z kursiga baho qo'ymaydi. Muallifga va sahifada yozgan odamning ismi chiqmaydi. */
export const reviewInput = z
  .object({
    op: z.literal('review'),
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,39}$/, 'Kurs topilmadi.'),
    stars: z.number().int().min(1).max(5),
    text: z.string().trim().max(600),
  })
  .strict();

async function standing(a: Actor, course: string) {
  const [r] = await query<{ began: boolean; author: boolean }>(
    `select exists (select 1 from progress p join lessons l on l.id = p.lesson_id
                     where p.user_id = $1 and l.course_id = $2) began,
            exists (select 1 from course_works w where w.id = $2 and w.owner_id = $1) author`,
    [a.id, course],
  );
  return r.began && !r.author;
}
export async function myReview(a: Actor, course: string) {
  requireMade();
  const [can, [r], last] = await Promise.all([
    standing(a, course),
    query<{ stars: number; body: string }>(
      'select stars, body from course_reviews where course_id = $1 and user_id = $2',
      [course, a.id],
    ),
    query<{ stars: number; body: string; updated_at: Date }>(
      `select stars, body, updated_at from course_reviews
        where course_id = $1 and user_id <> $2 and body <> '' order by updated_at desc limit 10`,
      [course, a.id],
    ),
  ]);
  return {
    can,
    ...(r ? { mine: { stars: r.stars, text: r.body } } : {}),
    others: last.map((x) => ({ stars: x.stars, text: x.body, at: x.updated_at.getTime() })),
  };
}
export async function saveReview(a: Actor, v: z.infer<typeof reviewInput>) {
  requireMade();
  await requirePaidCourse(a, v.id);
  check(await standing(a, v.id), 403, 'Baho qo‘yish uchun avval kursdagi biror darsni o‘qing.');
  await query(
    `insert into course_reviews (course_id, user_id, stars, body) values ($1, $2, $3, $4)
     on conflict (course_id, user_id) do update
       set stars = excluded.stars, body = excluded.body, updated_at = now()`,
    [v.id, a.id, v.stars, v.text],
  );
  forgetCourses();
  return myReview(a, v.id);
}
