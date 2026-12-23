import { NextRequest } from 'next/server';
import { z } from 'zod';
import { courseEntry } from '@/lib/server/course-access';
import { chooseGroup, courseGroups } from '@/lib/server/unistay/course-groups';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🎓 Mustaqil rejim: «Tadbirkorlik asoslari» kursida guruh tanlash (modul «course-groups»). Firebase rejimida 404.
     GET  — administrator belgilagan guruhlar va foydalanuvchining kursdagi holati;
     POST { group } — guruh (o'qituvchi tasdig'iga yuboriladi) yoki '' — «Guruhim yo'q» / so'rovni bekor qilish.
   Darslar tanlov bilan darhol ochiladi; guruh ro'yxati, reyting va jurnalga — o'qituvchi tasdiqlagach. */

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const [groups, entry] = await Promise.all([courseGroups(), courseEntry(a)]);
  return ok({ groups, entry, group: a.classId || '' });
});

const input = z.object({ group: z.string().max(140) });

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 1_000);
  return ok(await chooseGroup(a, p.group));
});
