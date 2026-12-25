import { NextRequest } from 'next/server';
import { z } from 'zod';
import { courseEntry, joinCourse, MAIN_COURSE, paidEntry } from '@/lib/server/course-access';
import { courseGroups } from '@/lib/server/unistay/course-groups';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🎓 Mustaqil rejim: kurs ichida guruh tanlash (modul «course-groups»). Firebase rejimida 404. Guruhlar ro'yxati
   hamma kurslar uchun bitta — administrator «Hisoblar»da yuritadi.
     GET ?course=  — tanlanadigan guruhlar, foydalanuvchining shu kursdagi holati va tasdiqlangan guruhi;
     POST { group, course } — tasdiqlangan guruhi (so'rovsiz), yangi guruh (o'qituvchi tasdig'iga yuboriladi) yoki
                              '' — «Guruhim yo'q» / so'rovni bekor qilish. course berilmasa — asosiy kurs.
   Bepul kurs darslari tanlov bilan darhol ochiladi; guruh ro'yxati, reyting va jurnalga — tasdiqlangach. */
const courseId = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,40}$/)
  .default(MAIN_COURSE);

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const course = courseId.parse(req.nextUrl.searchParams.get('course') || undefined);
  const [groups, entry] = await Promise.all([
    courseGroups(),
    course === MAIN_COURSE ? courseEntry(a) : paidEntry(a, course),
  ]);
  return ok({ groups, entry, group: a.classId || '' });
});

const input = z.object({ group: z.string().max(140), course: courseId });

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 1_000);
  return ok(await joinCourse(a, p.group, p.course));
});
