import { NextRequest } from 'next/server';
import { z } from 'zod';
import { gradeLesson, staffRoster } from '@/lib/server/unistay/lesson-points';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 👩‍🏫 Mustaqil rejim, xodim uchun «Ballar»: faqat ruxsat doirasidagi o'quvchilar (o'qituvchi — o'z guruhlari,
   administrator — hammasi) va ikki bosqichli kirish bilan (unistay/access.ts).
     GET  — o'quvchilar, mavzular bo'yicha ball va baholar;
     POST { id, topic, mark } — amaliy baho (0–5, har biri +2 ball); { id, reopen } — testga ikkinchi urinish.
   Mavzuni ochish/yopish — /api/platform (view=topicAccess, topicMode). */

export const GET = route(async (req: NextRequest) => {
  const list = await staffRoster(await sessionActor(req));
  return ok({
    students: list.map((u) => ({
      id: u.id,
      name: u.name,
      group: u.classId,
      active: u.legacyStatus === 'ok',
      total: u.academicPoints || 0,
      manual: u.manualMarks || {},
      reopened: u.reopened || {},
      topics: Object.fromEntries(
        Object.entries(u.academicTopics || {}).map(([id, t]) => [
          id,
          { points: t.p || 0, slides: t.s || 0, seconds: t.t || 0, correct: t.q || 0 },
        ]),
      ),
    })),
  });
});

const topic = z.string().regex(/^m(?:[1-9]|1[0-5])$/);
const user = z.string().min(1).max(140);
const input = z.union([
  z.object({ id: user, topic, mark: z.number().int().min(0).max(5) }).strict(),
  z.object({ id: user, reopen: topic }).strict(),
]);

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  await gradeLesson(a, await jsonBody(req, input, 2_000));
  return ok();
});
