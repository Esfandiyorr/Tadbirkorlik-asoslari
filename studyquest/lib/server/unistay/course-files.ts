import 'server-only';
import type { Actor, Role } from '../../types';
import { filesIn, type MadeLesson, type WorkDraft, type WorkFile } from '../../courses/draft';
import { check } from '../auth';
import { coursePaid, courseRule, paidEntry, requirePaidCourse } from '../course-access';
import { moduleOff } from '../admin/gate';
import { repository } from '../repository';
import { notFound } from './access';
import { madeOn, requireMade } from './course-made';
import { query } from './db';
import { fileStore } from './files';

/* 📎 16: o'qituvchi kursining fayllari (muqova, rasm, PDF, video) va 🎁 bepul sinov darsi. Har so'rovda server hal
   qiladi — id ni bilish yetmaydi:
     - muallif va administrator — kursning hamma fayli (qoralamadagisi ham);
     - muqova — kurs saytda turganda hammaga;
     - dars fayli — faqat saytdagi nusxada bo'lsa va odam kursga kira olsa;
     - sinov darsi — faqat administrator tasdiqlagan ilovalari, kursga ruxsatsiz ham.
   Javob keshlanmaydi: ruxsat olib qo'yilsa keyingi so'rovdayoq yopiladi. */
type Doc = {
  published?: boolean;
  archived?: boolean;
  made?: boolean;
  cover?: string;
  version?: number;
};
type LessonRow = {
  id: string;
  courseId: string;
  title: string;
  published?: boolean;
  made?: boolean;
  trial?: boolean;
  trialFiles?: string[];
  about?: string;
  minutes?: number;
  slides: { title: string; body: string; image?: string }[];
  slideCount: number;
  minSeconds: number;
  files?: WorkFile[];
  video?: MadeLesson['video'];
};
const lessonOf = async (id: string) =>
  (await (await repository()).get('lessons', id)) as LessonRow | null;
const courseOf = async (id: string) =>
  (await (await repository()).get('courses', id)) as Doc | null;

/* ---------- 🎁 bepul sinov darsi ---------- */
const trialOn = () => madeOn() && !moduleOff('trial-lessons');
/** Shu dars hozir hammaga bepul sinov darsimi: bo'lim yoqiq, kurs saytda, pullik va arxivda emas. */
async function trialLesson(id: string): Promise<LessonRow | null> {
  if (!trialOn()) return null;
  const l = await lessonOf(id);
  if (!l?.made || !l.published || !l.trial) return null;
  const c = await courseOf(l.courseId);
  return c?.published && !c.archived && (await coursePaid(l.courseId)) ? l : null;
}
/** Sinov darsi mazmuni: matn, rasm va faqat tasdiqlangan ilovalar. Natija, ball va test yozilmaydi. */
export async function openTrial(id: string): Promise<MadeLesson & { price: string }> {
  const l = await trialLesson(id);
  if (!l) throw notFound();
  const ok = new Set(l.trialFiles || []);
  const files = (l.files || []).filter((f) => ok.has(f.id)),
    video = ok.has('video') ? l.video : undefined;
  return {
    id: l.id,
    courseId: l.courseId,
    title: l.title,
    about: l.about || '',
    minutes: l.minutes || 0,
    slides: l.slides,
    slideCount: l.slideCount,
    minSeconds: 0,
    files,
    ...(video ? { video } : {}),
    sample: true,
    hidden: (l.files?.length || 0) - files.length + (l.video && !video ? 1 : 0),
    price: (await courseRule(l.courseId)).price,
  };
}

/* ---------- 📎 fayl ---------- */
type Place = { lesson: string; name: string };
/* Saytdagi nusxaning fayl → dars xaritasi (nusxa o'zgarmas, shuning uchun raqami bo'yicha xotirada). */
const maps = new Map<string, Map<string, Place>>();
async function liveFiles(course: string, version: number) {
  const key = course + '@' + version;
  const hit = maps.get(key);
  if (hit) return hit;
  const [v] = await query<{ data: WorkDraft }>(
    'select data from course_versions where course_id = $1 and version = $2',
    [course, version],
  );
  const map = new Map<string, Place>();
  if (v) {
    const names = new Map(
      v.data.lessons.flatMap((l) =>
        [...l.files, ...(l.video?.file ? [l.video.file] : [])].map((f) => [f.id, f.name] as const),
      ),
    );
    for (const [id, lesson] of filesIn(v.data)) map.set(id, { lesson, name: names.get(id) || '' });
  }
  if (maps.size > 200) maps.clear();
  maps.set(key, map);
  return map;
}

/** Faylni ochish. a = null — mehmon (faqat muqova va sinov darsi ilovasi). Ruxsat yo'q va fayl yo'q — bir xil 404. */
export async function openCourseFile(a: Actor | null, id: string) {
  requireMade();
  const [f] = await query<{
    course_id: string;
    name: string;
    owner_id: string | null;
    live: number | null;
  }>(
    `select x.course_id, x.name, w.owner_id, w.live_version live from course_files x
       join course_works w on w.id = x.course_id join files s on s.id = x.id
      where x.id = $1 and s.deleted_at is null`,
    [id],
  );
  if (!f) throw notFound();
  let name = f.name;
  if (!(a && ((a.role as Role) === 'admin' || f.owner_id === a.id))) {
    if (!f.live) throw notFound();
    const at = (await liveFiles(f.course_id, f.live)).get(id);
    const doc = await courseOf(f.course_id);
    if (!at || !doc?.published) throw notFound();
    name = at.name || name;
    if (at.lesson) {
      const key = f.course_id + '-' + at.lesson;
      const trial = await trialLesson(key);
      const free =
        !!trial &&
        (trial.slides.some((s) => s.image === id) ||
          trial.trialFiles?.includes(id) ||
          (trial.video?.file?.id === id && trial.trialFiles?.includes('video')));
      if (!free) {
        if (!a) throw notFound();
        const l = await lessonOf(key);
        check(l?.published, 404, 'Topilmadi.');
        await requirePaidCourse(a, f.course_id);
      }
    } else if (doc.archived && !(a && (await paidEntry(a, f.course_id)).ok)) throw notFound();
  }
  const file = await fileStore().get(id);
  if (!file) throw notFound();
  return { ...file, name };
}
