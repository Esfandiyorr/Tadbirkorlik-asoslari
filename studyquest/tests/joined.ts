import { query } from '@/lib/server/unistay/db';

/* PostgreSQL sinovlari uchun: soxta foydalanuvchi kursga yozilgan holatda (guruhi bilan yoki «Guruhim yo'q»).
   Jonli saytda bu qatorni kurs ichidagi tanlov, xodimning «Hisoblar»dagi amali yoki xarid yozadi. */
export const joinCourseRow = (
  id: string,
  withGroup: boolean | null = true,
  course = 'tad-asoslari',
) =>
  query(
    `insert into course_members (user_id, course_id, with_group) values ($1, $2, $3)
     on conflict (user_id, course_id) do update set with_group = excluded.with_group`,
    [id, course, withGroup],
  );
/** Faqat xotiradagi soxta shaxslar uchun `users` qatori ham yaratiladi. */
export async function joinActors(...people: { id: string; name?: string; classId?: string }[]) {
  for (const p of people) {
    if (p.classId)
      await query('insert into groups (id, title) values ($1, $1) on conflict do nothing', [
        p.classId,
      ]);
    await query(
      `insert into users (id, login, display_name, role, group_id, learner_type, data)
       values ($1, $1, $2, 'student', $3, 'university', $4) on conflict do nothing`,
      [p.id, p.name || p.id, p.classId || null, JSON.stringify(p)],
    );
    await joinCourseRow(p.id, !!p.classId);
  }
}
