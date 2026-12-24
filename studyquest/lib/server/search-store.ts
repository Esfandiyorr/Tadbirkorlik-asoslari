import 'server-only';
import type { Row } from './repository';
import { foldText } from '../search-match';
import { withCatalog } from './platform';
import { repository } from './repository';
import { query } from './unistay/db';
import { standalone } from './unistay/mode';

/* 🔎 13: qidiruv uchun o'qishlar. Dars matni og'ir — kurs va mavzular ro'yxati matnsiz olinadi, matn esa ruxsat
   tekshirilgandan keyin, faqat ochiq darslar uchun alohida so'raladi. */

/** Nashr qilingan kurslar, darslar (slaydlarsiz) va testlar (savolsiz) — Platform.publicData bilan bir xil shart.
    Darslar faqat ustunlardan olinadi: `data` ichida butun matn turadi, uni har qidiruvda ochish qimmat. */
export async function publishedCatalog() {
  const repo = await repository();
  const [courses, lessons, quizzes] = await Promise.all([
    repo.list('courses'),
    query<{ id: string; course: string; title: string; position: number }>(
      `select id, course_id as course, title, position from lessons
        where published order by course_id, position, id`,
    ),
    query<{ id: string; data: Row }>(
      `select id, data - 'questions' as data from documents where collection = 'quizzes' order by id`,
    ),
  ]);
  const open = courses.filter((c) => c.published),
    ids = new Set(open.map((c) => c.id));
  const list = lessons
    .filter((l) => ids.has(l.course))
    .map(
      (l) =>
        withCatalog({
          id: l.id,
          courseId: l.course,
          title: l.title,
          order: l.position,
          published: true,
          slides: [],
        }) as Row,
    );
  const known = new Set(list.map((l) => l.id));
  return {
    courses: open,
    modules: [] as Row[],
    lessons: list,
    quizzes: quizzes
      .map((x) => ({ ...x.data, id: x.id }) as Row)
      .filter((x) => known.has(x.lessonId)),
  };
}

const plainText = (s: unknown) =>
  String(s ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_#`>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const slideText = (s: { title?: unknown; body?: unknown } | null | undefined) =>
  [plainText(s?.title), plainText(s?.body)].filter(Boolean).join('. ');

/* Bazadagi dars matni qidirishga tayyor ko'rinishda (foldText) xotirada turadi: har so'rovda hamma matnni bazadan olib
   qayta ishlash 100 baravar sekin (o'lchov — docs/unistay/STATUS.md). Dars o'zgarsa `updated_at` ham o'zgaradi va matn
   qayta tayyorlanadi. Ruxsat bu yerda emas: chaqiruvchi faqat shu odamga ochiq darslarni so'raydi. */
type Folded = { at: number; slides: string[]; size: number };
const folded = new Map<string, Folded>();
let foldedSize = 0;
const FOLDED_MAX = 48_000_000; // belgi (yozuv lotincha bo'lgani uchun ≈ bayt)
const CHUNK = 50;
function keep(id: string, v: Folded) {
  foldedSize -= folded.get(id)?.size || 0;
  folded.delete(id);
  // joy tugasa eng eski yozuvlar chiqariladi
  for (const [old, x] of folded) {
    if (foldedSize + v.size <= FOLDED_MAX) break;
    folded.delete(old);
    foldedSize -= x.size;
  }
  folded.set(id, v);
  foldedSize += v.size;
}
/** Bazada yozilgan darslarning qidiriladigan matni: dars → slaydlar. Faqat ruxsati tekshirilgan darslar beriladi. */
export async function lessonTexts(ids: string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (!ids.length) return out;
  if (!standalone()) {
    const want = new Set(ids);
    for (const l of await (await repository()).list('lessons'))
      if (want.has(String(l.id)) && Array.isArray(l.slides))
        out.set(
          String(l.id),
          l.slides.map((s: Row) => foldText(slideText(s))),
        );
    return out;
  }
  const rows = await query<{ id: string; at: Date }>(
    `select id, updated_at as at from lessons where id = any($1::text[]) and published`,
    [ids],
  );
  const late: string[] = [];
  for (const { id, at } of rows) {
    const known = folded.get(id);
    if (known?.at === at.getTime()) out.set(id, known.slides);
    else late.push(id);
  }
  for (let i = 0; i < late.length; i += CHUNK) {
    const part = await query<{ id: string; at: Date; slides: unknown }>(
      `select id, updated_at as at, data -> 'slides' as slides from lessons
        where id = any($1::text[]) and published`,
      [late.slice(i, i + CHUNK)],
    );
    for (const { id, at, slides } of part) {
      if (!Array.isArray(slides)) continue;
      const list = slides.map((s) => foldText(slideText(s)));
      out.set(id, list);
      keep(id, { at: at.getTime(), slides: list, size: list.reduce((n, s) => n + s.length, 0) });
    }
    // katta katalogda ham boshqa odamlarning so'rovlari kutib qolmasin
    await new Promise((next) => setImmediate(next));
  }
  return out;
}
/** Natijada ko'rsatiladigan parcha uchun bitta slaydning asl matni (faqat ko'rinadigan natijalar uchun). */
export async function slideOf(id: string, slide: number): Promise<string> {
  if (!standalone()) {
    const l = (await (await repository()).get('lessons', id)) as Row | null;
    return slideText(l?.slides?.[slide - 1]);
  }
  const [row] = await query<{ s: { title?: unknown; body?: unknown } | null }>(
    `select data -> 'slides' -> $2::int as s from lessons where id = $1 and published`,
    [id, slide - 1],
  );
  return slideText(row?.s);
}
