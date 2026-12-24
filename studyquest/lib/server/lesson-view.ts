import 'server-only';
import type { CourseEntry } from '../course-access';
import { catalog } from '../seed';
import { limitLessonAccess } from '../student-limits';
import type { Actor, LessonAccess } from '../types';
import { academicRecord } from './academic';
import { courseEntry } from './course-access';
import { lessonAccessStates } from './legacy-access';
import { demo, legacyDb } from './repository';
import { closedFor } from './student-limits';
import { demoTopicAccess } from './topic-access';
import { topicAccessTree } from './unistay/lesson-points';
import { standalone } from './unistay/mode';

/* 👁 Shu odamga mavzular qanday ko'rinadi: asosiy holat (/api/platform) va 🔎 qidiruv (lib/server/search.ts) uchun
   bitta qoida — ikkalasi hech qachon har xil javob bermaydi. */
export async function withCourse(a: Actor, target: { course?: unknown; lessonAccess?: unknown }) {
  if (a.role !== 'student') return;
  const course: CourseEntry = await courseEntry(a).catch(() => ({ ok: false, pending: null }));
  target.course = course;
  if (!course.ok) {
    target.lessonAccess = Object.fromEntries(
      catalog.topics.map((t: { id: string }) => [t.id, { state: 'locked' }]),
    );
    return;
  }
  // 🏅 mustaqil rejim: guruh tasdig'ini kutayotgan va guruhsiz o'quvchi ham ball yig'adi (unistay/lesson-points.ts)
  if (standalone()) {
    target.lessonAccess = lessonAccessStates(await topicAccessTree(), {
      id: a.id,
      group: a.classId || '',
      independent: false,
    });
    return;
  }
  if (!a.id.startsWith('legacy_') && !demo())
    target.lessonAccess = lessonAccessStates(
      (
        await legacyDb()
          .ref('meta/access')
          .get()
          .catch(() => null)
      )?.val(),
      { id: a.id, group: a.classId, independent: course.via !== 'student' },
    );
}
/** 🎚 «Talabalar bilan ishlash» → «Bo'limlar»: talabaga yopilgan bo'limlar va shunga ko'ra mavzular holati
    (taqdimot yopiq — mavzu yopiq; test yopiq — ball beriladigan mavzu 📖 o'qish rejimida). */
export async function withLimits(a: Actor, target: { lessonAccess?: unknown; user?: unknown }) {
  if (a.role !== 'student') return;
  const group = (target.user as { classId?: string } | undefined)?.classId;
  const closed = await closedFor(a, group || a.classId);
  if (!closed.length) return;
  if (target.user && typeof target.user === 'object')
    (target.user as { closed?: unknown }).closed = closed;
  if (target.lessonAccess)
    target.lessonAccess = limitLessonAccess(
      target.lessonAccess as Record<string, LessonAccess>,
      closed,
    );
}
/* Faqat mahalliy demo: talaba ekranlarini ko'rib chiqish uchun namunaviy akademik tarix (jonli bazaga tegmaydi). */
export function demoAcademic(user: { id: string }) {
  const now = Date.now();
  const sample = {
    name: 'Madina',
    surname: 'Ergasheva',
    group: 'AP-223',
    status: 'ok',
    total: 186.5,
    topics: {
      m1: { p: 100, s: 18, t: 3900, q: 15, b: 5 },
      m2: { p: 74.2, s: 20, t: 2400, q: 9, b: 3 },
      m3: { p: 12.3, s: 5, t: 600, q: 0, b: 1 },
    },
  };
  const record = academicRecord(user.id.replace(/^legacy_/, ''), sample);
  const access = lessonAccessStates(
    // namunaviy guruh ochilishi (bir daqiqa oldin) + demo o'qituvchi «Mavzular holati»da tanlaganlari
    { m3: { lim: true, g: { 'AP-223': now - 60000 }, s: {}, at: 0 }, ...demoTopicAccess() },
    { id: user.id, group: 'AP-223', independent: false },
    now,
  );
  return {
    user: {
      ...user,
      ...record,
      id: user.id,
      name: (user as { name?: string }).name || record.name,
    },
    lessonAccess: access,
  };
}
