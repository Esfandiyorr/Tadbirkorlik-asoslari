import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import sharp from 'sharp';
import { z } from 'zod';
import type { Actor, Question } from '../../types';
import {
  LIMITS,
  draftProblems,
  emptyDraft,
  filesIn,
  lessonKey,
  quizKey,
  type CourseStats,
  type VersionState,
  type WorkCard,
  type WorkDraft,
  type WorkLesson,
  type WorkState,
  type WorkView,
} from '../../courses/draft';
import { YT_ID } from '../../youtube';
import { ApiError, check } from '../auth';
import { staleMessage } from '../admin/records';
import { moduleOff } from '../admin/gate';
import { courseRule } from '../course-access';
import { notifyTexts } from '../cms/notify';
import { notice, pushLater } from '../commerce/notices';
import { mfaReady, mfaRequiredMessage, notFound } from './access';
import { audit } from './audit';
import { forgetCourses } from './course-made';
import { query, transaction } from './db';
import { antivirusScan, FileRejected, inspectFile } from './file-check';
import { fileStore } from './files';
import { requireMade } from './course-made';
import { write } from './pg-repository';

/* 📚 16: o'qituvchi kurslari. Yo'li bitta: qoralama → ko'rikka yuborish → administrator qarori → nashr → arxiv.
   - Muallif faqat o'z kursini ko'radi va tahrirlaydi; administrator hammasini ko'radi, lekin birovning qoralamasini
     o'zgartirmaydi — izoh bilan qaytaradi.
   - Ko'rikka yuborilgan nusxa (course_versions) o'zgarmaydi: administrator aynan ko'rgan narsasini chiqaradi. Nashrdan
     keyingi tahrir faqat qoralamada — saytdagi nusxa keyingi nashrgacha o'zgarmaydi.
   - Nashr bitta tranzaksiyada shu nusxani saytning umumiy to'plamlariga (courses, lessons, quizzes) yozadi. Dars id si
     nusxadan nusxaga bir xil — o'quvchilarning natijasi va balli saqlanadi; olib tashlangan dars yashiriladi.
   - Muallifga o'quvchilarning ismi berilmaydi (faqat sonlar). Jurnal — guruh biriktirilgan o'qituvchiga
     (course-journal.ts).
   O'qituvchi vakolatini administrator beradi (hisob roli); ulush — moliya bo'limida. */

type Row = {
  id: string;
  owner_id: string | null;
  title: string;
  state: WorkState;
  draft: WorkDraft;
  rev: number;
  live_version: number | null;
  archived_at: Date | null;
  updated_at: Date;
};
type VRow = {
  course_id: string;
  version: number;
  data: WorkDraft;
  state: VersionState;
  note: string;
  submitted_at: Date;
  decided_at: Date | null;
  published_at: Date | null;
};
const forbidden = 'Bu bo‘limni faqat o‘qituvchi vakolati bor foydalanuvchi ochadi.';
const locked = 'Kurs ko‘rib chiqilmoqda. Tahrirlash uchun avval uni qaytarib oling.';

export function requireAuthor(a: Actor) {
  requireMade();
  check(a.role === 'teacher' || a.role === 'admin', 403, forbidden);
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
}
function requireReviewer(a: Actor) {
  requireAuthor(a);
  check(a.role === 'admin', 403, 'Bu amalni faqat administrator bajaradi.');
}
export const trialsOn = () => !moduleOff('trial-lessons');

/* ---------- qoralama tuzilishi ---------- */
const line = (max: number) =>
  z
    .string()
    .max(max)
    // eslint-disable-next-line no-control-regex
    .transform((v) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ''));
const key = z.string().regex(/^[a-z0-9][a-z0-9-]{1,30}$/);
const fileId = z.string().regex(/^[A-Za-z0-9_-]{10,60}$/);
const file = z
  .object({ id: fileId, name: line(120), type: line(120), size: z.number().int().min(0) })
  .strict();
const question = z
  .object({
    id: key,
    type: z.enum(['choice', 'boolean', 'matching', 'short']),
    prompt: line(500),
    options: z.array(line(300)).max(LIMITS.options).optional(),
    pairs: z.array(line(300)).max(LIMITS.options).optional(),
    accepted: z.array(line(200)).max(LIMITS.options).optional(),
    answer: z
      .union([z.string().max(300), z.boolean(), z.record(z.string().max(300), z.string().max(300))])
      .optional(),
    explanation: line(1000),
  })
  .strict();
const unique = (list: { id: string }[]) => new Set(list.map((x) => x.id)).size === list.length;
export const draftInput = z
  .object({
    title: line(LIMITS.title),
    about: line(LIMITS.about),
    lang: z.enum(['uz', 'en', 'ru']),
    level: z.enum(['start', 'middle', 'high']),
    cover: fileId.optional(),
    lessons: z
      .array(
        z
          .object({
            id: key,
            title: line(LIMITS.title),
            about: line(500),
            minutes: z.number().int().min(1).max(LIMITS.minutes),
            pages: z
              .array(
                z
                  .object({
                    id: key,
                    title: line(LIMITS.title),
                    body: line(LIMITS.body),
                    image: fileId.optional(),
                  })
                  .strict(),
              )
              .min(1)
              .max(LIMITS.pages)
              .refine(unique),
            files: z.array(file).max(LIMITS.files).refine(unique),
            video: z
              .object({
                youtube: z.string().regex(YT_ID).optional(),
                start: z.number().int().min(0).max(86_400).optional(),
                file: file.optional(),
              })
              .strict()
              .optional(),
            quiz: z
              .object({
                passing: z.number().int().min(1).max(100),
                attempts: z.number().int().min(1).max(10),
                minutes: z.number().int().min(1).max(120),
                questions: z.array(question).max(LIMITS.questions).refine(unique),
              })
              .strict()
              .optional(),
            trial: z.boolean().optional(),
          })
          .strict(),
      )
      .max(LIMITS.lessons)
      .refine(unique, 'Dars belgisi takrorlangan.'),
  })
  .strict();

/* ---------- o'qish ---------- */
const COLUMNS = `w.id, w.owner_id, w.title, w.state, w.draft, w.rev, w.live_version, w.archived_at, w.updated_at`;
type CardRow = Row & {
  owner_name: string | null;
  learners: string;
  note: string | null;
  version: number | null;
  changed: boolean;
  lessons: number;
};
const CARD = `select w.id, w.owner_id, w.title, w.state, w.rev, w.live_version, w.archived_at, w.updated_at,
    jsonb_build_object('cover', w.draft -> 'cover') as draft,
    jsonb_array_length(coalesce(w.draft -> 'lessons', '[]'::jsonb)) as lessons,
    u.display_name as owner_name,
    (select count(*) from course_members m where m.course_id = w.id) as learners,
    last.note, last.version,
    coalesce(w.draft <> live.data, false) as changed
  from course_works w left join users u on u.id = w.owner_id
  left join course_versions live on live.course_id = w.id and live.version = w.live_version
  left join lateral (select note, version from course_versions v where v.course_id = w.id
                      order by version desc limit 1) last on true`;
const card = (r: CardRow, admin: boolean): WorkCard => ({
  id: r.id,
  title: r.title,
  state: r.state,
  ...(r.live_version ? { live: r.live_version } : {}),
  ...(r.archived_at ? { archived: true } : {}),
  ...(r.changed ? { changed: true } : {}),
  ...(r.state === 'returned' && r.note ? { note: r.note } : {}),
  updatedAt: r.updated_at.getTime(),
  lessons: r.lessons,
  ...(r.draft.cover ? { cover: r.draft.cover } : {}),
  ...(admin ? { owner: r.owner_name || '' } : {}),
  learners: Number(r.learners),
  ...(r.version ? { version: r.version } : {}),
});
/** O'qituvchi — faqat o'z kurslari; administrator — hammasi (avval ko'rik kutayotganlari). */
export async function myWorks(a: Actor): Promise<WorkCard[]> {
  requireAuthor(a);
  const admin = a.role === 'admin';
  const rows = await query<CardRow>(
    `${CARD} where $1::text is null or w.owner_id = $1
      order by (w.state = 'review') desc, (w.state = 'approved') desc, w.updated_at desc limit 500`,
    [admin ? null : a.id],
  );
  return rows.map((r) => card(r, admin));
}
/** Boshqaning kursi ham, yo'q kurs ham — bir xil 404. */
async function reach(a: Actor, id: string): Promise<Row> {
  requireAuthor(a);
  const [w] = await query<Row>(`select ${COLUMNS} from course_works w where w.id = $1`, [id]);
  if (!w || (a.role !== 'admin' && w.owner_id !== a.id)) throw notFound();
  return w;
}
export async function openWork(a: Actor, id: string): Promise<WorkView> {
  const w = await reach(a, id);
  const [[row], versions, rule] = await Promise.all([
    query<CardRow>(`${CARD} where w.id = $1`, [id]),
    query<Omit<VRow, 'data'>>(
      `select course_id, version, state, note, submitted_at, decided_at, published_at
         from course_versions where course_id = $1 order by version desc limit 50`,
      [id],
    ),
    a.role === 'admin' ? courseRule(id) : null,
  ]);
  return {
    ...card(row, a.role === 'admin'),
    ...(rule ? { price: { paid: rule.paid, text: rule.price } } : {}),
    rev: w.rev,
    mine: w.owner_id === a.id,
    draft: w.draft,
    trials: trialsOn(),
    versions: versions.map((v) => ({
      version: v.version,
      state: v.state,
      note: v.note,
      at: v.submitted_at.getTime(),
      ...(v.decided_at ? { decidedAt: v.decided_at.getTime() } : {}),
      ...(v.published_at ? { publishedAt: v.published_at.getTime() } : {}),
    })),
  };
}
/** Ko'rikka yuborilgan (yoki saytdagi) aynan shu nusxa — oldindan ko'rish uchun. */
export async function openVersion(a: Actor, id: string, version: number) {
  await reach(a, id);
  const [v] = await query<{ data: WorkDraft; state: VersionState; note: string }>(
    'select data, state, note from course_versions where course_id = $1 and version = $2',
    [id, version],
  );
  if (!v) throw notFound();
  return { version, state: v.state, note: v.note, draft: v.data };
}

/* ---------- muallif amallari ---------- */
async function lockWork(c: PoolClient, id: string): Promise<Row> {
  const {
    rows: [w],
  } = await c.query<Row>(`select ${COLUMNS} from course_works w where w.id = $1 for update`, [id]);
  if (!w) throw notFound();
  return w;
}
const own = (a: Actor, w: Row) => {
  if (w.owner_id !== a.id) throw notFound();
};

export async function createWork(a: Actor, title: string) {
  requireAuthor(a);
  const id = 'k' + randomBytes(8).toString('hex').slice(0, 11);
  await transaction(async (c) => {
    const { rows } = await c.query<{ n: string }>(
      'select count(*) n from course_works where owner_id = $1',
      [a.id],
    );
    check(Number(rows[0].n) < LIMITS.works, 409, `Ko‘pi bilan ${LIMITS.works} ta kurs.`);
    await c.query(`insert into course_works (id, owner_id, title, draft) values ($1, $2, $3, $4)`, [
      id,
      a.id,
      title.trim(),
      JSON.stringify(emptyDraft(title.trim())),
    ]);
  });
  await audit('course.created', a.id, id);
  return { id };
}

export async function saveWork(a: Actor, id: string, rev: number, draft: WorkDraft) {
  requireAuthor(a);
  const out = await transaction(async (c) => {
    const w = await lockWork(c, id);
    own(a, w);
    check(w.state === 'draft' || w.state === 'returned', 409, locked);
    if (w.rev !== rev) throw new ApiError(409, staleMessage, 'STALE');
    // faqat shu kursga yuklangan fayllar: birovning fayl id si qoralamaga yozilmaydi
    const used = [...filesIn(draft).keys()];
    if (used.length) {
      const { rows } = await c.query<{ id: string; content_type: string; size: string }>(
        `select f.id, f.content_type, f.size from course_files x join files f on f.id = x.id
          where x.course_id = $1 and f.deleted_at is null and x.id = any($2::text[])`,
        [id, used],
      );
      check(rows.length === used.length, 400, 'Fayl topilmadi. Uni qaytadan yuklang.');
    }
    await c.query(
      `update course_works set draft = $2, title = $3, rev = rev + 1, updated_at = now() where id = $1`,
      [id, JSON.stringify(draft), draft.title.trim()],
    );
    return { rev: w.rev + 1 };
  });
  await dropUnused(id).catch(() => {});
  return out;
}

/** Qoralamada ham, biror nusxada ham qolmagan fayllar (yuklanganiga bir kun o'tgan) o'chiriladi. */
async function dropUnused(id: string) {
  const rows = await query<{ id: string }>(
    `select x.id from course_files x where x.course_id = $1 and x.created_at < now() - interval '1 day'
        and not exists (select 1 from course_works w where w.id = $1 and position(x.id in w.draft::text) > 0)
        and not exists (select 1 from course_versions v where v.course_id = $1 and position(x.id in v.data::text) > 0)
      limit 20`,
    [id],
  );
  for (const r of rows) {
    await query('delete from course_files where id = $1', [r.id]);
    await fileStore().remove(r.id);
  }
}

const MP4 = (b: Buffer) => b.length > 12 && b.toString('latin1', 4, 8) === 'ftyp';
export const uploadInput = z
  .object({
    op: z.literal('upload'),
    id: z.string().max(40),
    kind: z.enum(['cover', 'image', 'file', 'video']),
    name: line(120),
  })
  .strict();
export async function uploadCourseFile(a: Actor, v: z.infer<typeof uploadInput>, body: Buffer) {
  const w = await reach(a, v.id);
  own(a, w);
  check(w.state === 'draft' || w.state === 'returned', 409, locked);
  const [n] = await query<{ n: string }>(
    'select count(*) n from course_files where course_id = $1',
    [v.id],
  );
  check(Number(n.n) < LIMITS.courseFiles, 409, `Kursda ko‘pi bilan ${LIMITS.courseFiles} ta fayl.`);
  let type: string,
    bytes = body;
  try {
    if (v.kind === 'video') {
      if (!MP4(body)) throw new FileRejected('Video faqat MP4 ko‘rinishida yuklanadi.');
      type = 'video/mp4';
    } else {
      type = inspectFile(body, LIMITS.bytes).type;
      if (v.kind !== 'file') {
        if (!type.startsWith('image/')) throw new FileRejected('Rasm PNG, JPEG yoki WebP bo‘lsin.');
        // rasm qayta yoziladi: sekin internetda tez ochiladi, ichidagi joylashuv (GPS) ma'lumoti qolmaydi
        bytes = await sharp(body, { limitInputPixels: 50_000_000 })
          .rotate()
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 82 })
          .toBuffer()
          .catch(() => {
            throw new FileRejected('Rasm ochilmadi. Boshqa rasm tanlang.');
          });
        type = 'image/webp';
      }
    }
    if ((await antivirusScan(body)) === 'infected')
      throw new FileRejected('Faylda zararli kod topildi.');
  } catch (e) {
    if (e instanceof FileRejected) throw new ApiError(415, e.message, 'FILE_REJECTED');
    throw e;
  }
  // egasi yozilmaydi: muallif hisobini o'chirsa ham kurs fayllari o'quvchilar uchun qoladi
  const f = await fileStore().put({ body: bytes, contentType: type, purpose: 'course' });
  try {
    await query('insert into course_files (id, course_id, kind, name) values ($1, $2, $3, $4)', [
      f.id,
      v.id,
      v.kind === 'image' ? 'file' : v.kind,
      v.name,
    ]);
  } catch (e) {
    await fileStore().remove(f.id);
    throw e;
  }
  return { file: { id: f.id, name: v.name, type, size: f.size } };
}

export async function submitWork(a: Actor, id: string, rev: number) {
  requireAuthor(a);
  const version = await transaction(async (c) => {
    const w = await lockWork(c, id);
    own(a, w);
    check(w.state === 'draft' || w.state === 'returned', 409, locked);
    if (w.rev !== rev) throw new ApiError(409, staleMessage, 'STALE');
    const problems = draftProblems(w.draft);
    if (problems.length)
      throw new ApiError(400, 'Kurs hali to‘liq emas. Belgilangan joylarni to‘ldiring.', 'DRAFT');
    const {
      rows: [last],
    } = await c.query<{ v: number }>(
      'select coalesce(max(version), 0)::int v from course_versions where course_id = $1',
      [id],
    );
    await c.query('insert into course_versions (course_id, version, data) values ($1, $2, $3)', [
      id,
      last.v + 1,
      JSON.stringify(w.draft),
    ]);
    await c.query(
      `update course_works set state = 'review', rev = rev + 1, updated_at = now() where id = $1`,
      [id],
    );
    return last.v + 1;
  });
  await audit('course.submitted', a.id, id, { version });
}
/** Muallif ko'rikdagi yoki nashr kutayotgan nusxani qaytarib oladi — yana tahrirlash uchun. */
export async function withdrawWork(a: Actor, id: string) {
  requireAuthor(a);
  await transaction(async (c) => {
    const w = await lockWork(c, id);
    own(a, w);
    check(w.state === 'review' || w.state === 'approved', 409, 'Kurs ko‘rikda emas.');
    await c.query(
      `update course_versions set state = 'withdrawn' where course_id = $1 and state in ('review', 'approved')`,
      [id],
    );
    await c.query(
      `update course_works set state = 'draft', rev = rev + 1, updated_at = now() where id = $1`,
      [id],
    );
  });
  await audit('course.withdrawn', a.id, id);
}
/** Hech qachon nashr qilinmagan qoralamani muallif o'chira oladi. */
export async function removeWork(a: Actor, id: string) {
  requireAuthor(a);
  const files = await transaction(async (c) => {
    const w = await lockWork(c, id);
    own(a, w);
    check(
      !w.live_version && w.state !== 'review' && w.state !== 'approved',
      409,
      'Nashr qilingan yoki ko‘rikdagi kurs o‘chirilmaydi.',
    );
    const { rows } = await c.query<{ id: string }>(
      'select id from course_files where course_id = $1',
      [id],
    );
    await c.query('delete from course_works where id = $1', [id]);
    return rows.map((r) => r.id);
  });
  for (const f of files)
    await fileStore()
      .remove(f)
      .catch(() => {});
  await audit('course.deleted', a.id, id);
}

/* ---------- administrator qarorlari ---------- */
async function openedVersion(c: PoolClient, id: string, version: number, state: VersionState) {
  const w = await lockWork(c, id);
  const {
    rows: [v],
  } = await c.query<VRow>(
    'select * from course_versions where course_id = $1 and version = $2 for update',
    [id, version],
  );
  if (!v) throw notFound();
  if (v.state !== state) throw new ApiError(409, staleMessage, 'STALE');
  return { w, v };
}
export async function decideWork(
  a: Actor,
  v: { id: string; version: number; approve: boolean; note: string },
) {
  requireReviewer(a);
  check(v.approve || v.note.trim().length >= 5, 400, 'Nimani tuzatish kerakligini yozing.');
  const T = await notifyTexts();
  await transaction(async (c) => {
    const { w } = await openedVersion(c, v.id, v.version, 'review');
    const state = v.approve ? 'approved' : 'returned';
    await c.query(
      `update course_versions set state = $3, note = $4, decided_by = $5, decided_at = now()
        where course_id = $1 and version = $2`,
      [v.id, v.version, state, v.note.trim(), a.id],
    );
    await c.query(
      `update course_works set state = $2, rev = rev + 1, updated_at = now() where id = $1`,
      [v.id, state],
    );
    if (w.owner_id && w.owner_id !== a.id)
      await notice(c, {
        key: `course:${v.id}:${v.version}:${state}`,
        to: w.owner_id,
        title: T(v.approve ? 'course-ok.title' : 'course-back.title'),
        body: T(v.approve ? 'course-ok.text' : 'course-back.text', { title: w.title }),
        url: '/#muharrir/' + v.id,
      });
  });
  await audit(v.approve ? 'course.approved' : 'course.returned', a.id, v.id, {
    version: v.version,
  });
  pushLater();
}

const LEVEL = { start: 'Boshlang‘ich', middle: 'O‘rta', high: 'Yuqori' } as const;
/** Savolning saytdagi id si mazmunidan ham olinadi: matni o'zgargan savol — yangi savol, boshlangan urinish esa
 *  o'zi ko'rgan savollar bilan baholanadi (quizKeys.older). */
const liveQuestion = (q: Question): Question => {
  const { id, ...body } = q;
  const h = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 8);
  return {
    ...q,
    id: id + '-' + h,
    // «moslashtirish»da o'ng tomon alifbo tartibida: muharrirdagi tartib javobni aytib qo'ymasin
    ...(q.type === 'matching' && q.options
      ? { options: [...q.options].sort((a, b) => a.localeCompare(b)) }
      : {}),
  };
};
/** Administrator nashrda tasdiqlagan sinov darslari: dars → sinovda ochiladigan ilovalar (fayl id lari, 'video'). */
export type TrialPick = Record<string, string[]>;
const lessonDoc = (course: string, l: WorkLesson, order: number, trial?: string[]) => ({
  id: lessonKey(course, l.id),
  courseId: course,
  moduleId: '',
  title: l.title.trim(),
  order,
  published: true,
  made: true,
  about: l.about.trim(),
  minutes: l.minutes,
  slides: l.pages.map((p) => ({
    title: p.title.trim(),
    body: p.body,
    ...(p.image ? { image: p.image } : {}),
  })),
  slideCount: l.pages.length,
  // tez bosib o'tib «o'qildi» qilinmasin: sahifa boshiga 5 soniya, ko'pi bilan 2 daqiqa
  minSeconds: Math.min(120, l.pages.length * 5),
  files: l.files,
  ...(l.video?.youtube || l.video?.file ? { video: l.video } : {}),
  ...(trial ? { trial: true, trialFiles: trial } : {}),
  parts: { files: l.files.length, video: !!(l.video?.youtube || l.video?.file), quiz: !!l.quiz },
});

async function publish(c: PoolClient, w: Row, version: number, d: WorkDraft, trial: TrialPick) {
  const id = w.id;
  await write(c, 'courses', id, {
    id,
    title: d.title.trim(),
    description: d.about.trim(),
    published: true,
    ownerId: w.owner_id || '',
    difficulty: LEVEL[d.level],
    category: '',
    illustration: '',
    made: true,
    lang: d.lang,
    level: d.level,
    version,
    ...(d.cover ? { cover: d.cover } : {}),
  });
  const { rows: old } = await c.query<{ id: string; data: Record<string, unknown> }>(
    'select id, data from lessons where course_id = $1',
    [id],
  );
  const keep = new Set(d.lessons.map((l) => lessonKey(id, l.id)));
  // olib tashlangan dars yashiriladi: o'quvchining natijasi va balli bazada qoladi
  for (const l of old)
    if (!keep.has(l.id)) await write(c, 'lessons', l.id, { ...l.data, published: false });
  for (const [i, l] of d.lessons.entries()) {
    await write(c, 'lessons', lessonKey(id, l.id), lessonDoc(id, l, i, trial[l.id]));
    const q = quizKey(id, l.id);
    const {
      rows: [before],
    } = await c.query<{ data: { questions?: Question[]; older?: Question[] } }>(
      `select data from documents where collection = 'quizKeys' and id = $1`,
      [q],
    );
    if (!l.quiz) {
      if (before) await write(c, 'quizzes', q, null);
      continue;
    }
    const questions = l.quiz.questions.map(liveQuestion);
    const now = new Set(questions.map((x) => x.id));
    const older = [...(before?.data.questions || []), ...(before?.data.older || [])]
      .filter((x, n, all) => !now.has(x.id) && all.findIndex((y) => y.id === x.id) === n)
      .slice(0, 200);
    await write(c, 'quizzes', q, {
      id: q,
      lessonId: lessonKey(id, l.id),
      title: l.title.trim(),
      passingScore: l.quiz.passing,
      attempts: l.quiz.attempts,
      timeLimit: l.quiz.minutes * 60,
      randomize: true,
      feedback: true,
    });
    await write(c, 'quizKeys', q, { id: q, questions, ...(older.length ? { older } : {}) });
  }
}
/** Nashr: tasdiqlangan nusxa saytga chiqadi. Avvalgi nashr «almashtirilgan» bo'lib tarixda qoladi. */
export async function publishWork(a: Actor, id: string, version: number, trial: TrialPick = {}) {
  requireReviewer(a);
  const T = await notifyTexts();
  await transaction(async (c) => {
    const { w, v } = await openedVersion(c, id, version, 'approved');
    // 🎁 sinov darsi: faqat o'qituvchi belgilagan darslardan va shu darsning o'z ilovalaridan
    const picked = Object.entries(trial);
    check(!picked.length || trialsOn(), 409, 'Bepul sinov darslari bo‘limi yopiq.');
    check(picked.length <= LIMITS.trials, 400, `Ko‘pi bilan ${LIMITS.trials} ta sinov darsi.`);
    for (const [lesson, files] of picked) {
      const l = v.data.lessons.find((x) => x.id === lesson);
      check(l?.trial, 400, 'Bu darsni o‘qituvchi sinov uchun belgilamagan.');
      const allowed = new Set([
        ...l!.files.map((f) => f.id),
        ...(l!.video?.youtube || l!.video?.file ? ['video'] : []),
      ]);
      check(
        files.every((f) => allowed.has(f)),
        400,
        'Bu ilova sinov darsida yo‘q.',
      );
    }
    await c.query(
      `update course_versions set state = 'replaced' where course_id = $1 and state = 'live'`,
      [id],
    );
    await c.query(
      `update course_versions set state = 'live', published_at = now() where course_id = $1 and version = $2`,
      [id, version],
    );
    await c.query(
      `update course_works set state = 'draft', live_version = $2, archived_at = null, rev = rev + 1,
              updated_at = now() where id = $1`,
      [id, version],
    );
    await publish(c, w, version, v.data, trial);
    if (w.owner_id && w.owner_id !== a.id)
      await notice(c, {
        key: `course:${id}:${version}:live`,
        to: w.owner_id,
        title: T('course-live.title'),
        body: T('course-live.text', { title: w.title }),
        url: '/#course/' + id,
      });
  });
  forgetCourses();
  await audit('course.published', a.id, id, { version });
  pushLater();
}
/** Arxiv: yangi o'quvchi va xaridor qabul qilinmaydi, ro'yxatdan chiqadi; o'qiyotgan va sotib olganlar davom etadi. */
export async function archiveWork(a: Actor, id: string, on: boolean) {
  requireReviewer(a);
  await transaction(async (c) => {
    const w = await lockWork(c, id);
    check(w.live_version, 409, 'Kurs hali nashr qilinmagan.');
    await c.query(
      `update course_works set archived_at = ${on ? 'now()' : 'null'}, updated_at = now() where id = $1`,
      [id],
    );
    const {
      rows: [doc],
    } = await c.query<{ data: Record<string, unknown> }>(
      `select data from documents where collection = 'courses' and id = $1`,
      [id],
    );
    const { archived, ...rest } = doc.data;
    void archived;
    await write(c, 'courses', id, { ...rest, ...(on ? { archived: true } : {}) });
  });
  forgetCourses();
  await audit(on ? 'course.archived' : 'course.restored', a.id, id);
}

/* ---------- muallif uchun natijalar: faqat sonlar ---------- */
export async function courseStats(a: Actor, id: string): Promise<CourseStats> {
  const w = await reach(a, id);
  const [people, lessons, stars, reviews] = await Promise.all([
    query<{ learners: string; started: string; finished: string }>(
      `with l as (select id from lessons where course_id = $1 and published),
            p as (select user_id, count(*) filter (where completed) done from progress
                   where lesson_id in (select id from l) group by user_id)
       select (select count(*) from course_members where course_id = $1) learners,
              (select count(*) from p) started,
              (select count(*) from p where done >= (select count(*) from l)) finished`,
      [id],
    ),
    query<{ id: string; title: string; read: string; tried: string; passed: string }>(
      `select l.id, l.title,
              (select count(*) from progress p where p.lesson_id = l.id and p.completed) read,
              (select count(distinct user_id) from attempts t where t.quiz_id = l.id || '-q' and t.submitted_at is not null) tried,
              (select count(distinct user_id) from attempts t where t.quiz_id = l.id || '-q' and t.passed) passed
         from lessons l where l.course_id = $1 and l.published order by l.position`,
      [id],
    ),
    courseStars([id]),
    query<{ stars: number; body: string; updated_at: Date }>(
      'select stars, body, updated_at from course_reviews where course_id = $1 order by updated_at desc limit 200',
      [id],
    ),
  ]);
  void w;
  return {
    learners: Number(people[0].learners),
    started: Number(people[0].started),
    finished: Number(people[0].finished),
    lessons: lessons.map((l) => ({
      id: l.id,
      title: l.title,
      read: Number(l.read),
      tried: Number(l.tried),
      passed: Number(l.passed),
    })),
    stars: stars[id] || { avg: 0, count: 0 },
    // kim yozgani ko'rsatilmaydi
    reviews: reviews.map((r) => ({ stars: r.stars, text: r.body, at: r.updated_at.getTime() })),
  };
}
export async function courseStars(ids: string[]) {
  const rows = await query<{ course_id: string; avg: string; n: string }>(
    `select course_id, avg(stars) avg, count(*) n from course_reviews where course_id = any($1::text[]) group by course_id`,
    [ids],
  );
  return Object.fromEntries(
    rows.map((r) => [
      r.course_id,
      { avg: Math.round(Number(r.avg) * 10) / 10, count: Number(r.n) },
    ]),
  );
}

/* ---------- «Bugungi ishlar» ---------- */
export async function courseWork(a: Actor) {
  if (a.role !== 'admin') return [];
  return query<{
    id: string;
    title: string;
    state: WorkState;
    at: Date;
    version: number;
    owner: string | null;
  }>(
    `select w.id, w.title, w.state, coalesce(v.decided_at, v.submitted_at) at, v.version, u.display_name owner
       from course_works w join course_versions v on v.course_id = w.id and v.state in ('review', 'approved')
       left join users u on u.id = w.owner_id order by v.submitted_at limit 200`,
  );
}
