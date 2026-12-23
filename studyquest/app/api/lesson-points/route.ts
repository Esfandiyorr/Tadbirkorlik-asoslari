import { NextRequest } from 'next/server';
import { z } from 'zod';
import { check } from '@/lib/server/auth';
import { legacyAccess, lessonAccessStates } from '@/lib/server/legacy-access';
import { closedFor } from '@/lib/server/student-limits';
import { lessons } from '@/lib/seed';
import type { Actor } from '@/lib/types';
import { lessonState, saveLessonPoints, topicAccessTree } from '@/lib/server/unistay/lesson-points';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🏅 Mustaqil rejim: taqdimotli darslar bali (modul «lesson-points»). Firebase rejimida 404.
     GET  ?lesson=m1&open=1 — dvigatel uchun boshlang'ich holat (open — dars hozir ochildi);
     POST { lesson, data }  — mavzu yozuvi (slaydlar, javoblar, vaqt). Ballni server hisoblaydi. */

const lessonId = z.string().regex(/^m(?:[1-9]|1[0-5])$/);
async function opened(a: Actor, id: string) {
  const lesson = lessons.find((l) => l.id === id);
  check(lesson?.legacyFile, 404, 'Asl dars topilmadi');
  await legacyAccess(a, lesson!);
}

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const q = req.nextUrl.searchParams;
  const id = lessonId.parse(q.get('lesson') || '');
  await opened(a, id);
  return ok(await lessonState(a, id, q.get('open') === '1'));
});

const marks = z.record(z.string().max(24), z.number().finite());
const input = z.object({
  lesson: lessonId,
  data: z
    .object({
      sl: marks.optional(),
      ac: marks.optional(),
      nw: marks.optional(),
      tm: marks.optional(),
      qa: z.number().finite().optional(),
      f: z.number().finite().optional(),
    })
    .strip(),
});

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 40_000);
  await opened(a, p.lesson);
  const [access, closed] = await Promise.all([topicAccessTree(), closedFor(a)]);
  // 🎚 «Bo'limlar»da test va ball yopilgan bo'lsa — o'qish rejimi
  const scoring = (now: number) =>
    !closed.includes('tests') &&
    lessonAccessStates(access, { id: a.id, group: a.classId || '', independent: false }, now)[
      p.lesson
    ]?.state === 'score';
  return ok(await saveLessonPoints(a, p.lesson, p.data, scoring));
});
