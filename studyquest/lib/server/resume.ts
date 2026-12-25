import 'server-only';
import { z } from 'zod';
import type { Actor, Course, Lesson } from '../types';
import type { Place, ResumeFeed } from '../learn';
import { check } from './auth';
import { siteGet, siteUpdate } from './site-content';
import { ModuleDisabled } from './unistay/mode';
import { learnConfig, partOpenFor } from './learn-config';
import { requirePaidCourse } from './course-access';
import { repository } from './repository';
import { madeOn } from './unistay/course-made';
import { course as mainCourse, extraCourses, extraLessons, lessons } from '../seed';

/* ▶️ 08: «Davom etish» — oxirgi o'qilgan joy. site/lastPlace/<foydalanuvchi> = {last, by: {<kurs>: …}}, har biri
   {course, lesson, slide, at}. Dars ochiq turganda brauzer slayd o'zgarganidan 1,5 soniya keyin (va sahifadan
   chiqishda) yuboradi; boshqa qurilmada ham o'sha joy ochiladi. Faqat katalogdagi (asosiy fan va qo'shimcha fanlar)
   hamda o'qituvchi kurslaridagi (16, bazada) darslar saqlanadi; nom, mavzu raqami va slaydlar soni serverda katalogdan olinadi. Foydalanuvchi faqat o'zinikini
   yozadi va o'qiydi. Bo'lim yopiq bo'lsa — hech narsa yozilmaydi va ko'rsatilmaydi. */

type Stored = { course: string; lesson: string; slide: number; at: number };
type Record_ = { last?: Stored; by?: Record<string, Stored> };

const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const isStaff = (a: Pick<Actor, 'role'>) => a.role === 'admin' || a.role === 'teacher';
const KEY = /^[A-Za-z0-9_-]{1,80}$/;

function catalogLesson(id: string): { lesson: Lesson; course: Course } | null {
  const main = lessons.find((l) => l.id === id);
  if (main) return { lesson: main, course: mainCourse };
  const extra = extraLessons.find((l) => l.id === id && !l.draft);
  const owner = extra && extraCourses.find((c) => c.id === extra.courseId);
  return extra && owner ? { lesson: extra, course: owner } : null;
}
/** Katalogdagi yoki o'qituvchi kursidagi (saytda turgan) dars. */
async function findLesson(id: string) {
  const own = catalogLesson(id);
  if (own || !madeOn()) return own;
  const repo = await repository();
  const l = (await repo.get('lessons', id)) as Lesson | null;
  const c = l?.published && ((await repo.get('courses', l.courseId)) as Course | null);
  return c && c.made && c.published ? { lesson: l!, course: c } : null;
}
async function view(s: Stored | undefined, a: Pick<Actor, 'role'>): Promise<Place | null> {
  if (!s || typeof s.lesson !== 'string') return null;
  const hit = await findLesson(s.lesson);
  // dars katalogdan olib tashlangan yoki fan talabaga yopilgan bo'lsa — ko'rsatilmaydi
  if (!hit || (hit.course.closed && !isStaff(a))) return null;
  const slides = hit.lesson.slideCount || 0;
  const slide = Math.max(0, Math.min(Number(s.slide) || 0, Math.max(0, slides - 1)));
  return {
    course: hit.course.id,
    courseTitle: hit.course.title,
    lesson: hit.lesson.id,
    lessonTitle: hit.lesson.title,
    topic: (hit.lesson.order ?? 0) + 1,
    slide,
    slides,
    at: Number(s.at) || 0,
  };
}

async function opened(a: Actor) {
  return partOpenFor(await learnConfig(), 'resume', a);
}

const placeInput = z
  .object({
    op: z.literal('place'),
    lesson: z.string().regex(KEY),
    slide: z.number().int().min(0).max(999),
  })
  .strict();

/** Brauzer: dars ochiq turganda joriy slayd. 404 — bo'lim yopiq yoki dars katalogda yo'q. */
export async function savePlace(a: Actor, raw: unknown, now = Date.now()) {
  if (!(await opened(a))) throw new ModuleDisabled('lesson-resume');
  const p = placeInput.parse(raw);
  const hit = await findLesson(p.lesson);
  check(hit, 404, 'Dars topilmadi.');
  check(!hit!.course.closed || isStaff(a), 403, 'Bu fan hali ochilmagan.');
  if (hit!.course.made) await requirePaidCourse(a, hit!.course.id);
  const slides = hit!.lesson.slideCount || 0;
  const rec: Stored = {
    course: hit!.course.id,
    lesson: hit!.lesson.id,
    slide: slides ? Math.min(p.slide, slides - 1) : p.slide,
    at: now,
  };
  const uk = keyOf(a.id);
  await siteUpdate({ [`lastPlace/${uk}/last`]: rec, [`lastPlace/${uk}/by/${rec.course}`]: rec });
  return { place: await view(rec, a) };
}

/** «Bugun» va kurs sahifasi uchun: oxirgi joy va har kurs bo'yicha oxirgi joy. */
export async function resumeFeed(a: Actor): Promise<ResumeFeed | null> {
  if (!(await opened(a).catch(() => false))) return null;
  const r = (await siteGet<Record_>('lastPlace/' + keyOf(a.id))) || {};
  const by: Record<string, Place> = {};
  await Promise.all(
    Object.entries(r.by || {}).map(async ([c, s]) => {
      const v = await view(s, a);
      if (v && v.course === c) by[c] = v;
    }),
  );
  const last = (await view(r.last, a)) || Object.values(by).sort((x, y) => y.at - x.at)[0];
  return { open: true, ...(last ? { last } : {}), by };
}

/** Hisob o'chirilganda. */
export const forgetPlaces = (key: string) => ({ ['lastPlace/' + key]: null });
