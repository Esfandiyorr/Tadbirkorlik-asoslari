import 'server-only';
import { randomUUID } from 'node:crypto';
import { visualPath } from '../site-visuals';
import { z } from 'zod';
import type { Actor } from '../types';
import type { CabinetBook } from '../cabinet';
import {
  BOOK_CHUNK,
  BOOK_MAX,
  BOOK_MAX_R2,
  DB_BOOKS_LIMIT,
  FILE_TYPES,
  LIBRARY_ACCESS,
  LIBRARY_KINDS,
  LIBRARY_LANGUAGES,
  LIBRARY_RIGHTS,
  LIBRARY_STATES,
  fileType,
  mayHost,
  pdfLink,
  readingDay,
  type BookFile,
  type FileType,
  type LibraryAccess,
  type LibraryAdminItem,
  type LibraryAdminView,
  type LibraryFlag,
  type LibraryItem,
  type LibraryKind,
  type LibraryRights,
  type LibraryState,
  type MyReading,
  type ReadProgress,
} from '../library';
import { course as mainCourse, extraCourses, extraLessons, lessons } from '../seed';
import { LIBRARY_CATALOG } from '../library-catalog';
import { isStaffRole } from '../unistay/permissions';
import { ApiError, check } from './auth';
import { hasDuty, requireDuty } from './admin/duties';
import { journal } from './admin/journal';
import { editRecord, plain, staleMessage, versionOf } from './admin/records';
import { courseOpen } from './course-access';
import { dropChunks, readChunk, saveChunk, chunkHome } from './library-files';
import { r2 } from './r2';
import { repository } from './repository';
import {
  imageUrl,
  siteGet,
  siteImageRemoval,
  siteTransaction,
  siteUpdate,
  storeBlob,
} from './site-content';
import { antivirusScan, FileRejected, inspectFile, PdfScan } from './unistay/file-check';

/* 📚 Kutubxona: kitob, darslik, qo'llanma, taqdimot, PDF, maqola, video, internet manba, qonun va shablonlar.
   · site/library/<id> — yozuv (Stored); muqova — site/blob/lb-<id>.
   · 10: holatlar — qoralama → tekshiruv → nashr → arxiv. Talaba faqat nashr qilinganini ko'radi. Kim ocha olishi
     (hamma, kirganlar, kurs, 💎, xodimlar) ro'yxatda, havolada va fayl bo'lagida bir xil tekshiriladi.
   · 📖 Fayl: bo'laklar (lib/server/library-files.ts) yoki R2. Yangi versiya «next» ga yuklanadi va tekshirilgach
     bitta yozuv bilan almashadi: material id si (#library/<id>) o'zgarmaydi — darsdagi eski havolalar ishlayveradi.
   · Yakunlashda server faylni to'liq o'qib, haqiqiy turi, tarkibi va hajmini tekshiradi.
   · O'qish: site/libread/<foydalanuvchi> = {name, b: {<kitob>: ReadProgress}, d: {<sana>: soniya}};
     site/libstat/<kitob> = {r: o'qiganlar, f: tugatganlar}.
   · 🔥 Tayyor katalog (lib/library-catalog.ts) bazada saqlanmaydi; administrator o'chirsa —
     site/library/<katalog id> = {hidden: true}. */

export type StoredFile = BookFile & {
  ready?: boolean;
  got?: Record<string, number>;
  /** R2 dagi fayl nomi */
  key?: string;
  /** bo'laklar papkasi (yo'q bo'lsa — material id si, eski yozuvlar) */
  dir?: string;
  /** mustaqil rejim: bo'laklar fayl omborida (bo'lak → fayl id) */
  disk?: true;
  at?: number;
};
type Log = { v: string; at: number; size: number; type: FileType };
type Stored = Pick<
  LibraryItem,
  | 'h'
  | 'a'
  | 't'
  | 'link'
  | 'language'
  | 'pdf'
  | 'pro'
  | 'at'
  | 'course'
  | 'lesson'
  | 'rights'
  | 'dl'
> & {
  /** 10: «~book» — yopiq yozuv. Eski versiya bunday turni tanimaydi va ko'rsatmaydi: sayt oldingi versiyaga
      qaytarilsa ham qoralama yoki yopiq material ochilib qolmaydi. */
  kind: string;
  img?: string;
  file?: StoredFile;
  next?: StoredFile;
  popular?: true;
  access?: LibraryAccess;
  state?: LibraryState;
  note?: string;
  reviewBy?: string;
  checked?: number;
  back?: string;
  upd?: number;
  log?: Log[];
  v?: number;
};
/** o'chirilgan katalog kitobi */
type Hidden = { hidden: true };
type Stat = { r?: number; f?: number };
const ID = /^[a-z0-9-]{2,40}$/;
const MAX = 500;
const YEAR = 365 * 86400_000;
/** tayyor katalog havolalari oxirgi marta tekshirilgan sana */
const CATALOG_CHECKED = Date.UTC(2026, 10, 29);
const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const kindOf = (v: Pick<Stored, 'kind'>) => String(v.kind || '').replace(/^~/, '') as LibraryKind;
const isItem = (v: unknown): v is Stored =>
  !!v &&
  typeof v === 'object' &&
  typeof (v as Stored).h === 'string' &&
  !!(v as Stored).h &&
  LIBRARY_KINDS.includes(kindOf(v as Stored));
const accessOf = (v: Stored): LibraryAccess => v.access || (v.pro ? 'premium' : 'all');
const stateOf = (v: Stored): LibraryState => v.state || 'published';
const rightsOf = (v: Stored): LibraryRights | undefined =>
  v.rights || (v.link && !v.file ? 'link' : undefined);
/** Eski versiya himoya qila olmaydigan yozuv yopiq tur bilan saqlanadi. */
function seal(v: Stored): Stored {
  const plainKind = kindOf(v),
    access = accessOf(v);
  const old =
    stateOf(v) === 'published' &&
    (access === 'all' || access === 'premium') &&
    (!v.file || fileType(v.file) === 'pdf');
  const { pro: _pro, ...rest } = v;
  void _pro;
  return {
    ...rest,
    kind: (old ? '' : '~') + plainKind,
    ...(access === 'premium' ? { pro: true } : {}),
  };
}
const inCatalog = (id: string) => LIBRARY_CATALOG.find((b) => b.id === id);
const fromCatalog = (id: string): Stored | null => {
  const c = inCatalog(id);
  if (!c) return null;
  const { id: _id, ...b } = c;
  void _id;
  return b as Stored;
};
/** Barcha manbalar (administrator qo'shganlari + o'chirilmagan katalog kitoblari). */
async function allItems(): Promise<Record<string, Stored>> {
  const raw = (await siteGet<Record<string, Stored | Hidden>>('library')) || {};
  const out: Record<string, Stored> = {};
  for (const [id, v] of Object.entries(raw)) if (ID.test(id) && isItem(v)) out[id] = v;
  for (const { id, ...b } of LIBRARY_CATALOG) if (!Object.hasOwn(raw, id)) out[id] = b as Stored;
  return out;
}
/** Bitta manba (katalogdagisi ham); o'chirilgan bo'lsa — null. */
async function findItem(id: string): Promise<Stored | null> {
  if (!ID.test(id)) return null;
  const v = await siteGet<Stored | Hidden>('library/' + id);
  if (v) return isItem(v) ? v : null;
  return fromCatalog(id);
}
const hasSource = (v: Stored) => !!v.link || !!v.file?.ready;

/* ---------- kim ocha oladi ---------- */
type Why = NonNullable<LibraryItem['why']>;
/** Ro'yxatni ko'rayotgan odam. */
export type LibraryViewer = {
  signed: boolean;
  premium: boolean;
  staff: boolean;
  /** kursga ruxsat (faqat kerak bo'lganda so'raladi) */
  course: (id: string) => Promise<boolean>;
};
const isStaff = (a: Pick<Actor, 'role'>) => isStaffRole(String(a.role));
export function viewerOf(a: Actor | null, premium: boolean): LibraryViewer {
  const seen = new Map<string, Promise<boolean>>();
  return {
    signed: !!a,
    premium: premium || (!!a && isStaff(a)),
    staff: !!a && isStaff(a),
    course: (id) => {
      if (!a) return Promise.resolve(false);
      if (!seen.has(id)) seen.set(id, courseOpen(a, id));
      return seen.get(id)!;
    },
  };
}
const viewer = (v: LibraryViewer | boolean): LibraryViewer =>
  typeof v === 'boolean'
    ? { signed: true, premium: v, staff: false, course: async () => false }
    : v;
/** Material umuman ko'rinadimi: nashr qilingan va (xodimlarniki bo'lsa) ko'ruvchi xodim. */
const listed = (v: Stored, who: Pick<LibraryViewer, 'staff'>) =>
  stateOf(v) === 'published' && (accessOf(v) !== 'staff' || who.staff);
/** null — ochiq; aks holda nega yopiqligi. */
async function closedFor(v: Stored, who: LibraryViewer): Promise<Why | null> {
  switch (accessOf(v)) {
    case 'signed':
      return who.signed ? null : 'signed';
    case 'premium':
      return who.premium ? null : 'premium';
    case 'course':
      return who.signed && (await who.course(v.course || mainCourse.id)) ? null : 'course';
    default:
      return null;
  }
}
const fileView = (f: StoredFile): BookFile => ({
  size: f.size,
  chunks: f.chunks,
  v: f.v,
  ...(f.pages ? { pages: f.pages } : {}),
  ...(f.store === 'r2' ? { store: 'r2' as const } : {}),
  ...(f.type ? { type: f.type } : {}),
});
const byNew = ([, a]: [string, Stored], [, b]: [string, Stored]) => (b.at || 0) - (a.at || 0);
/** Kartadagi umumiy maydonlar (havola va yopiqlik — alohida). */
const base = (id: string, v: Stored, readers?: number): LibraryItem => ({
  id,
  kind: kindOf(v),
  h: v.h,
  at: v.at,
  ...(v.a ? { a: v.a } : {}),
  ...(v.t ? { t: v.t } : {}),
  ...(v.language && LIBRARY_LANGUAGES.includes(v.language) ? { language: v.language } : {}),
  ...(v.popular ? { popular: true as const } : {}),
  ...(v.pdf ? { pdf: true as const } : {}),
  ...(v.img ? { img: imageUrl('lb-' + id, v.img) } : {}),
  ...(accessOf(v) === 'premium' ? { pro: true } : {}),
  ...(v.course ? { course: v.course } : {}),
  ...(v.lesson ? { lesson: v.lesson } : {}),
  ...(rightsOf(v) ? { rights: rightsOf(v) } : {}),
  ...(v.dl && v.file?.ready ? { dl: true as const } : {}),
  ...(v.file?.ready ? { file: fileView(v.file) } : {}),
  ...(readers ? { readers } : {}),
});

/** 🐞 Muammo xabari uchun material nomi (faqat shu odamga ko'rinadigan material). */
export async function itemForReport(a: Actor, id: string) {
  const it = await findItem(id);
  return it && listed(it, { staff: isStaff(a) }) ? { title: it.h } : null;
}

export async function readLibrary(who: LibraryViewer | boolean): Promise<LibraryItem[]> {
  const me = viewer(who);
  const [raw, stats] = await Promise.all([
    allItems(),
    siteGet<Record<string, Stat>>('libstat').then((v) => v || {}),
  ]);
  const rows = Object.entries(raw)
    // yuklanishi tugamagan kitob (havolasi ham yo'q) ro'yxatda ko'rinmaydi
    .filter(([, v]) => hasSource(v) && listed(v, me))
    // yangilari oldin, katalog (at: 0) — oxirida o'z tartibida
    .sort(byNew)
    .slice(0, MAX + LIBRARY_CATALOG.length);
  return Promise.all(
    rows.map(async ([id, v]) => {
      const why = await closedFor(v, me);
      return {
        ...base(id, v, stats[id]?.r),
        ...(v.link && !why ? { link: v.link } : {}),
        ...(why ? { locked: true, why } : {}),
      };
    }),
  );
}

/* ---------- boshqaruv ---------- */
/** E'tibor kerak bo'lgan holatlar: eskirgan, huquqi ko'rsatilmagan, fayli chala. */
export function flagsOf(v: Stored, now: number): LibraryFlag[] {
  const out: LibraryFlag[] = [];
  if (v.next && now - (v.next.at || 0) > 3600_000) out.push('upload');
  if (stateOf(v) !== 'published') return out;
  if (!hasSource(v) && !v.next) out.push('upload');
  if (v.file && !rightsOf(v)) out.push('rights');
  if (v.reviewBy && v.reviewBy <= readingDay(now)) out.push('due');
  else if (!v.reviewBy && now - Math.max(v.checked || 0, v.at || CATALOG_CHECKED) > YEAR)
    out.push('old');
  return out;
}
const canEdit = (a: Actor) => hasDuty(a, 'library');
async function storageInfo(all: Stored[]): Promise<LibraryAdminView['storage']> {
  const where = r2() ? ('r2' as const) : chunkHome();
  const used = all.reduce(
    (n, x) =>
      n +
      [x.file, x.next].reduce((m, f) => m + (f && f.store !== 'r2' ? Number(f.size) || 0 : 0), 0),
    0,
  );
  return {
    where,
    used,
    limit: where === 'db' ? DB_BOOKS_LIMIT : null,
    max: where === 'r2' ? BOOK_MAX_R2 : BOOK_MAX,
  };
}
/** Kutubxona mas'uli va administrator — hammasi; moderator — faqat tekshiruvdagilar. */
export async function libraryAdmin(a: Actor, now = Date.now()): Promise<LibraryAdminView> {
  await requireDuty(a, 'library', 'moderator');
  const edit = await canEdit(a);
  const [raw, stats] = await Promise.all([
    allItems(),
    siteGet<Record<string, Stat>>('libstat').then((v) => v || {}),
  ]);
  const items = Object.entries(raw)
    .filter(([, v]) => edit || stateOf(v) === 'review')
    .sort(byNew)
    .map(([id, v]): LibraryAdminItem => ({
      ...base(id, v, stats[id]?.r),
      ...(v.link ? { link: v.link } : {}),
      ...(v.dl ? { dl: true as const } : {}),
      state: stateOf(v),
      access: accessOf(v),
      ...(v.note ? { note: v.note } : {}),
      ...(v.reviewBy ? { reviewBy: v.reviewBy } : {}),
      ...(v.checked ? { checked: v.checked } : {}),
      ...(v.back ? { back: v.back } : {}),
      upd: v.upd || v.at || CATALOG_CHECKED,
      ...(v.log ? { log: Object.values(v.log) } : {}),
      ...(v.next
        ? { next: { size: v.next.size, type: fileType(v.next), at: v.next.at || 0 } }
        : {}),
      flags: flagsOf(v, now),
      v: v.v || 0,
    }));
  return {
    items,
    storage: await storageInfo(Object.values(raw)),
    can: { edit, approve: true, remove: a.role === 'admin' },
  };
}

const link = z
  .string()
  .trim()
  .max(500)
  .regex(/^https:\/\/[^\s]+$/, 'Havola https:// bilan boshlansin.');
const idIn = z.string().regex(ID, 'Material topilmadi.');
const version = z.number().int().min(0);
const upload = z
  .object({
    size: z.number().int().min(100).max(BOOK_MAX_R2),
    /** sahifalar soni (administrator brauzeri sanaydi) */
    pages: z.number().int().min(1).max(5000).optional(),
    type: z.enum(FILE_TYPES).optional(),
  })
  .strict();
const fields = {
  kind: z.enum(LIBRARY_KINDS),
  h: z.string().trim().min(2, 'Nomini yozing.').max(120),
  a: z.string().trim().max(100).optional(),
  t: z.string().trim().max(600).optional(),
  link: link.optional(),
  language: z.enum(LIBRARY_LANGUAGES).optional(),
  course: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,80}$/)
    .optional(),
  lesson: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,80}$/)
    .optional(),
  access: z.enum(LIBRARY_ACCESS).optional(),
  rights: z.enum(LIBRARY_RIGHTS).optional(),
  note: z.string().trim().max(300).optional(),
  dl: z.boolean().optional(),
  reviewBy: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
};
const picked = z
  .array(z.object({ id: idIn, v: version }).strict())
  .min(1)
  .max(100);
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('add'),
      ...fields,
      state: z.enum(['draft', 'review', 'published']).optional(),
      upload: upload.optional(),
    })
    .strict(),
  z.object({ op: z.literal('edit'), id: idIn, v: version, ...fields }).strict(),
  z.object({ op: z.literal('upload'), id: idIn, v: version, upload }).strict(),
  z.object({ op: z.literal('finish'), id: idIn }).strict(),
  z.object({ op: z.literal('drop'), id: idIn }).strict(),
  z
    .object({
      op: z.literal('state'),
      items: picked,
      to: z.enum(LIBRARY_STATES),
      why: z.string().trim().max(300).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('checked'),
      items: picked,
      reviewBy: fields.reviewBy,
    })
    .strict(),
  z.object({ op: z.literal('remove'), id: idIn }).strict(),
]);
type Fields = Pick<
  Stored,
  | 'h'
  | 'a'
  | 't'
  | 'link'
  | 'language'
  | 'course'
  | 'lesson'
  | 'access'
  | 'rights'
  | 'note'
  | 'reviewBy'
> & { kind: LibraryKind; dl?: boolean };

/** Kurs va mavzu haqiqatan bormi; mavzu shu kursnikimi. */
async function checkPlace(v: Fields) {
  check(!v.lesson || v.course, 400, 'Avval kursni tanlang.');
  check(
    v.access !== 'course' || v.course,
    400,
    'Kurs qatnashchilariga ochish uchun kursni tanlang.',
  );
  if (!v.course) return;
  const known = v.course === mainCourse.id || extraCourses.some((c) => c.id === v.course);
  const repo = known && !v.lesson ? null : await repository();
  if (!known) check(await repo!.get('courses', v.course), 404, 'Kurs topilmadi.');
  if (!v.lesson) return;
  const l =
    lessons.find((x) => x.id === v.lesson) ||
    extraLessons.find((x) => x.id === v.lesson) ||
    ((await repo!.get('lessons', v.lesson)) as { courseId?: string } | null);
  check(l && l.courseId === v.course, 404, 'Mavzu shu kursda topilmadi.');
}
/** Nashr oldidan: manba bor, fayl bo'lsa — huquqi ko'rsatilgan. */
function checkReady(v: Stored, uploading = false) {
  check(hasSource(v) || uploading, 409, `«${v.h}»: avval fayl yuklang yoki havola qo‘shing.`);
  check(
    (!v.file && !uploading) || mayHost(v.rights),
    409,
    `«${v.h}»: fayl joylash uchun foydalanish huquqini ko‘rsating.`,
  );
  check(!v.dl || mayHost(v.rights), 409, 'Yuklab olishga faqat huquqi bor faylda ruxsat beriladi.');
}
const optional = [
  'a',
  't',
  'link',
  'language',
  'course',
  'lesson',
  'rights',
  'note',
  'reviewBy',
] as const;
const setFields = (cur: Stored, v: Fields): Stored => {
  const next: Record<string, unknown> = { ...cur, kind: v.kind, h: v.h };
  for (const k of optional) next[k] = v[k] || undefined;
  next.access = v.access || 'all';
  next.dl = v.dl ? true : undefined;
  return plain(next) as unknown as Stored;
};

/** Yangi fayl uchun joy: hajm chegarasi va qayerga yuklanishi. */
async function startUpload(
  id: string,
  u: z.infer<typeof upload>,
  now: number,
): Promise<{ file: StoredFile; put?: string }> {
  const type = u.type || 'pdf';
  const store = r2();
  const where = chunkHome();
  if (!store || type !== 'pdf')
    check(
      u.size <= BOOK_MAX,
      413,
      `Fayl ${BOOK_MAX / 1048576} MB dan oshmasin` +
        (store ? '.' : ' (kattaroq kitoblar uchun Cloudflare R2 ni ulang).'),
    );
  if (!store && where === 'db') {
    // ☁️ R2 ulanmagan: fayl sayt bazasiga yoziladi — hammasi 300 MB gacha
    const { used } = await storageInfo(Object.values(await allItems()));
    check(
      used + u.size <= DB_BOOKS_LIMIT,
      413,
      `Sayt bazasida kitoblar uchun joy tugadi (${DB_BOOKS_LIMIT / 1048576} MB). Ko‘p kitob uchun Cloudflare R2 ni ulang.`,
    );
  }
  const v = now.toString(36) + randomUUID().slice(0, 6);
  const file: StoredFile = {
    size: u.size,
    chunks: store ? 0 : Math.ceil(u.size / BOOK_CHUNK),
    v,
    ready: false,
    at: now,
    ...(u.pages ? { pages: u.pages } : {}),
    ...(type !== 'pdf' ? { type } : {}),
    ...(store
      ? { store: 'r2' as const, key: `books/${id}-${v}.${type}` }
      : { dir: id + '~' + v, ...(where === 'disk' ? { disk: true as const } : {}) }),
  };
  return { file, ...(store ? { put: await store.presign('PUT', file.key!, now) } : {}) };
}
async function dropFile(id: string, f?: StoredFile) {
  if (!f) return;
  try {
    if (f.store === 'r2') {
      if (f.key) await r2()?.remove(f.key);
    } else await dropChunks(f.dir || id, f);
  } catch {
    // fayl qoldig'i qolsa ham material holati to'g'ri — keyingi tozalashda olinadi
    console.error('Library file cleanup failed');
  }
}
/** Yuklangan faylni to'liq o'qib tekshirish: haqiqiy turi, tarkibi, hajmi (va sozlangan bo'lsa antivirus). */
async function inspect(id: string, f: StoredFile) {
  const type = fileType(f);
  const wrong = `Fayl turi mos emas: ${type.toUpperCase()} kutilgan edi.`;
  if (f.store === 'r2') {
    const store = r2();
    check(store && f.key, 503, 'Fayl ombori (R2) sozlanmagan.');
    const head = await store!.head(f.key!);
    check(head, 400, 'Fayl R2 ga yuklanmadi — qaytadan urinib ko‘ring.');
    if (head!.size !== f.size) throw new FileRejected('Fayl hajmi mos emas yoki fayl buzilgan.');
    if (type === 'pdf') {
      const scan = new PdfScan(),
        step = 8 * 1048576;
      for (let at = 0; at < f.size; at += step)
        scan.push(await store!.range(f.key!, at, Math.min(f.size, at + step)));
      return scan.end();
    }
    if (inspectFile(await store!.range(f.key!, 0, f.size), BOOK_MAX).ext !== type)
      throw new FileRejected(wrong);
    return;
  }
  const parts: Buffer[] = [];
  for (let n = 0; n < f.chunks; n += 4)
    parts.push(
      ...(await Promise.all(
        Array.from({ length: Math.min(4, f.chunks - n) }, async (_, k) => {
          const b = await readChunk(f.dir || id, n + k, f);
          check(b, 400, 'Fayl to‘liq yuklanmadi — qaytadan urinib ko‘ring.');
          return b!;
        }),
      )),
    );
  const all = Buffer.concat(parts);
  if (all.length !== f.size) throw new FileRejected('Fayl hajmi mos emas yoki fayl buzilgan.');
  if (inspectFile(all, BOOK_MAX).ext !== type) throw new FileRejected(wrong);
  if ((await antivirusScan(all)) === 'infected')
    throw new FileRejected('Faylda zararli kod topildi.');
}
/** Bir kundan beri chala turgan yuklashlar tozalanadi. */
async function sweep(raw: Record<string, Stored>, now: number) {
  for (const [id, x] of Object.entries(raw)) {
    const half = x.file && !x.file.ready ? x.file : x.next;
    if (!half || now - (half.at || x.at || 0) < 86400_000) continue;
    await editRecord<Stored>('library/' + id, undefined, (cur) => {
      if (!cur) return cur;
      const { next: _n, file, ...rest } = cur;
      void _n;
      const left = { ...rest, ...(file?.ready ? { file } : {}) } as Stored;
      // hech qanday manbasi qolmagan nashr yozuvi qoralamaga qaytadi
      return seal(hasSource(left) ? left : { ...left, state: 'draft' });
    });
    await dropFile(id, half);
  }
}

export type LibraryResult = LibraryAdminView & {
  id?: string;
  chunk?: number;
  chunks?: number;
  put?: string;
  /** yuklanayotgan versiya belgisi — bo'laklar shu bilan yuboriladi */
  up?: string;
};
/** Boshqaruv: qo'shish, tahrirlash, yangi fayl versiyasi, tekshiruv, nashr, arxiv, dolzarblik, o'chirish.
    Kutubxona mas'uli va administrator — hammasi (butunlay o'chirish — administrator); moderator — tekshiruvdagi
    materialni tasdiqlaydi yoki qaytaradi. Har amal yozuv versiyasi (v) bilan: eskirgan oyna boshqaning ishini bosmaydi. */
export async function manageLibraryItems(
  a: Actor,
  raw: unknown,
  cover?: Buffer,
  now = Date.now(),
): Promise<LibraryResult> {
  await requireDuty(a, 'library', 'moderator');
  const v = input.parse(raw);
  const edit = await canEdit(a);
  const back = async (extra: Partial<LibraryResult> = {}) => ({
    ...(await libraryAdmin(a, now)),
    ...extra,
  });
  if (v.op !== 'state') check(edit, 403, 'Materialni faqat kutubxona mas’uli o‘zgartiradi.');

  if (v.op === 'state') {
    // avval hammasi tekshiriladi, keyin yoziladi: yarim bajarilgan ommaviy amal bo'lmasin
    const all = await allItems();
    for (const { id, v: was } of v.items) {
      const cur = all[id];
      check(cur, 404, 'Material topilmadi.');
      if (versionOf(cur) !== was) throw new ApiError(409, staleMessage, 'STALE');
      if (!edit) {
        check(stateOf(cur) === 'review', 403, 'Moderator faqat tekshiruvdagi materialni ko‘radi.');
        check(v.to === 'published' || v.to === 'draft', 403, 'Bu amalga ruxsat yo‘q.');
      }
      if (v.to === 'published') checkReady(cur);
    }
    for (const { id, v: was } of v.items) {
      await editRecord<Stored>('library/' + id, was, (saved) => {
        const cur = saved || fromCatalog(id);
        check(cur && isItem(cur), 404, 'Material topilmadi.');
        if (v.to === 'published') checkReady(cur!);
        const { back: _b, ...rest } = cur!;
        void _b;
        return seal({
          ...rest,
          state: v.to,
          upd: now,
          ...(v.to === 'published' ? { checked: now } : {}),
          ...(v.to === 'draft' && v.why ? { back: v.why } : {}),
        });
      });
      await journal(a, 'library', 'library:' + v.to, id, [], now);
    }
    return back();
  }
  if (v.op === 'checked') {
    for (const { id, v: was } of v.items) {
      await editRecord<Stored>('library/' + id, was, (saved) => {
        const cur = saved || fromCatalog(id);
        check(cur && isItem(cur), 404, 'Material topilmadi.');
        return seal(plain({ ...cur!, checked: now, upd: now, reviewBy: v.reviewBy }));
      });
      await journal(a, 'library', 'library:checked', id, [], now);
    }
    return back();
  }
  if (v.op === 'remove') {
    check(a.role === 'admin', 403, 'Butunlay o‘chirishni faqat administrator bajaradi.');
    const was = await siteGet<Stored>('library/' + v.id);
    check(was || inCatalog(v.id), 404, 'Material topilmadi.');
    await siteUpdate({
      // katalog kitobi bazada yo'q — «yashirilgan» deb belgilanadi
      ['library/' + v.id]: inCatalog(v.id) ? { hidden: true } : null,
      ['libstat/' + v.id]: null,
      ['blob/lb-' + v.id]: null,
      ...siteImageRemoval(visualPath('library-items', v.id)),
    });
    await dropFile(v.id, was?.file);
    await dropFile(v.id, was?.next);
    await journal(a, 'library', 'library:remove', v.id, [], now);
    return back();
  }
  if (v.op === 'drop') {
    let half: StoredFile | undefined;
    await editRecord<Stored>('library/' + v.id, undefined, (cur) => {
      check(cur, 404, 'Material topilmadi.');
      const { next, ...rest } = cur!;
      half = next;
      return rest;
    });
    await dropFile(v.id, half);
    return back({ id: v.id });
  }
  if (v.op === 'finish') {
    const item = await siteGet<Stored>('library/' + v.id);
    const next = item?.next;
    check(next, 404, 'Yuklanayotgan fayl topilmadi.');
    if (next!.store !== 'r2') {
      const got = next!.got || {};
      check(
        Array.from({ length: next!.chunks }, (_, n) => n).every((n) => got[n]),
        400,
        'Fayl to‘liq yuklanmadi — qaytadan urinib ko‘ring.',
      );
    }
    try {
      await inspect(v.id, next!);
    } catch (e) {
      if (!(e instanceof FileRejected)) throw e;
      await editRecord<Stored>('library/' + v.id, undefined, (cur) => {
        if (cur?.next?.v !== next!.v) return cur;
        const { next: _n, ...rest } = cur;
        void _n;
        return rest;
      });
      await dropFile(v.id, next);
      throw new ApiError(400, e.message, 'FILE_REJECTED');
    }
    let old: StoredFile | undefined;
    await editRecord<Stored>('library/' + v.id, undefined, (cur) => {
      if (cur?.next?.v !== next!.v)
        throw new ApiError(409, 'Bu fayl boshqa versiya bilan almashtirilgan.', 'STALE');
      const { next: up, file, ...rest } = cur!;
      old = file;
      const { got: _got, ...clean } = up!;
      void _got;
      return seal({
        ...rest,
        file: { ...clean, ready: true, at: now },
        upd: now,
        checked: now,
        ...(file?.ready
          ? {
              log: [
                { v: file.v, at: file.at || cur!.at, size: file.size, type: fileType(file) },
                ...Object.values(cur!.log || {}),
              ].slice(0, 10),
            }
          : {}),
      });
    });
    // yangi versiya yozilgandan keyingina eskisi o'chadi
    await dropFile(v.id, old);
    await journal(a, 'library', old?.ready ? 'library:version' : 'library:finish', v.id, [], now);
    return back({ id: v.id });
  }
  if (v.op === 'upload') {
    const { file, put } = await startUpload(v.id, v.upload, now);
    let half: StoredFile | undefined;
    await editRecord<Stored>('library/' + v.id, v.v, (saved) => {
      const cur = saved || fromCatalog(v.id);
      check(cur && isItem(cur), 404, 'Material topilmadi.');
      check(
        stateOf(cur!) !== 'published' || mayHost(cur!.rights),
        409,
        'Avval faylni joylash huquqini ko‘rsating.',
      );
      half = cur!.next;
      return { ...cur!, next: file };
    });
    await dropFile(v.id, half);
    return back({
      id: v.id,
      up: file.v,
      ...(put ? { put } : { chunk: BOOK_CHUNK, chunks: file.chunks }),
    });
  }

  await checkPlace(v);
  if (v.op === 'edit') {
    const saved = cover ? await storeBlob('lb-' + v.id, cover, now) : null;
    let changed: string[] = [];
    await editRecord<Stored>('library/' + v.id, v.v, (row) => {
      const cur = row || fromCatalog(v.id);
      check(cur && isItem(cur), 404, 'Material topilmadi.');
      const next = setFields(cur!, v);
      if (stateOf(next) === 'published') checkReady(next, !!next.next);
      changed = ['kind', 'h', 'access', 'dl', ...optional].filter(
        (k) =>
          JSON.stringify((next as Record<string, unknown>)[k]) !==
          JSON.stringify((cur as Record<string, unknown>)[k]),
      );
      return seal({ ...next, upd: now, ...(saved ? { img: saved.v } : {}) });
    });
    await journal(a, 'library', 'library:edit', v.id, changed, now);
    return back({ id: v.id });
  }

  const all = await allItems();
  check(
    Object.keys(all).filter((id) => !inCatalog(id)).length < MAX,
    409,
    'Kutubxona to‘ldi: avval eskilarini o‘chiring.',
  );
  await sweep(all, now);
  const id = now.toString(36) + '-' + randomUUID().slice(0, 8);
  const begun = v.upload ? await startUpload(id, v.upload, now) : null;
  const item = setFields(
    {
      kind: v.kind,
      h: v.h,
      at: now,
      upd: now,
      checked: now,
      state: v.state || 'draft',
      ...(begun ? { next: begun.file } : {}),
    },
    v,
  );
  if (stateOf(item) !== 'draft') checkReady(item, !!begun);
  // muqova avval saqlanadi — yaroqsiz rasm bo'lsa manba ham yozilmaydi
  const saved = cover ? await storeBlob('lb-' + id, cover, now) : null;
  await siteUpdate({
    ['library/' + id]: seal({ ...item, v: 1, ...(saved ? { img: saved.v } : {}) }),
  });
  await journal(a, 'library', 'library:add', id, [], now);
  return back({
    id,
    // ☁️ R2: brauzer faylni shu imzolangan havolaga to'g'ridan-to'g'ri yuklaydi (1 soat amal qiladi)
    ...(begun
      ? {
          up: begun.file.v,
          ...(begun.put ? { put: begun.put } : { chunk: BOOK_CHUNK, chunks: begun.file.chunks }),
        }
      : {}),
  });
}

/** Faylning bitta bo'lagini saqlash (n — tartib raqami, 0 dan). Birinchisidan turi tekshiriladi. */
export async function saveBookChunk(a: Actor, id: string, n: number, bytes: Buffer, up?: string) {
  await requireDuty(a, 'library');
  check(ID.test(id), 400, 'Material topilmadi.');
  const f = (await siteGet<Stored>('library/' + id))?.next;
  check(f && f.store !== 'r2', 404, 'Yuklanayotgan fayl topilmadi.');
  check(!up || up === f!.v, 409, 'Bu fayl boshqa versiya bilan almashtirilgan.');
  check(Number.isInteger(n) && n >= 0 && n < f!.chunks, 400, 'Bo‘lak raqami noto‘g‘ri.');
  const expected = n < f!.chunks - 1 ? BOOK_CHUNK : f!.size - BOOK_CHUNK * (f!.chunks - 1);
  check(bytes.length === expected, 400, 'Bo‘lak hajmi noto‘g‘ri — qaytadan urinib ko‘ring.');
  if (n === 0) {
    const pdf = fileType(f!) === 'pdf';
    const magic = bytes.subarray(0, 5).toString('latin1');
    check(
      pdf ? magic === '%PDF-' : magic.startsWith('PK\u0003\u0004'),
      400,
      `Bu ${pdf ? 'PDF' : 'Office'} fayl emas (fayl buzilgan yoki turi boshqa).`,
    );
  }
  await saveChunk(f!.dir || id, n, bytes, f!);
  await siteUpdate({ ['library/' + id + '/next/got/' + n]: bytes.length });
  return { ok: true };
}

/** Fayl shu odamga ochiqmi — ro'yxat, R2 havolasi va har bir bo'lak uchun bitta tekshiruv. Nashr qilinmagan yoki
    xodimlarniki bo'lsa «topilmadi» deyiladi: material borligi ham bilinmaydi. */
async function openFile(
  a: Actor,
  id: string,
  premium: (a: Actor) => Promise<boolean>,
  opt: { v?: string; download?: boolean } = {},
) {
  const item = await findItem(id);
  // boshqaruvchilar yopiq materialni ham ko'radi — faqat kerak bo'lganda so'raladi (har bo'lakda emas)
  let boss: boolean | undefined;
  const manages = async () => (boss ??= await hasDuty(a, 'library', 'moderator'));
  const seen = !!item && listed(item, { staff: isStaff(a) });
  check(item && (seen || (await manages())), 404, 'Material topilmadi yoki yopilgan.');
  const why = seen
    ? await closedFor(item!, {
        ...viewerOf(a, false),
        ...(accessOf(item!) === 'premium' && !isStaff(a) ? { premium: await premium(a) } : {}),
      })
    : null;
  if (why && !(await manages()))
    throw new ApiError(
      403,
      why === 'premium'
        ? 'Bu material obunachilar uchun. 💎 Obuna bo‘lib oching.'
        : 'Bu material shu kursga ruxsati bor qatnashchilar uchun.',
    );
  const f = item!.file;
  check(f?.ready, 404, 'Fayl topilmadi.');
  // o'qilayotganda yangi versiya qo'yilgan bo'lsa bo'laklar aralashib ketmasin
  if (opt.v && opt.v !== f!.v)
    throw new ApiError(409, 'Fayl yangilandi. Yangi nusxa ochiladi.', 'NEW_VERSION');
  if ((opt.download || fileType(f!) !== 'pdf') && !(item!.dl && mayHost(rightsOf(item!))))
    check(await manages(), 403, 'Bu faylni yuklab olishga ruxsat berilmagan.');
  return { item: item!, file: f! };
}

/** ☁️ R2 dagi kitob: o'qish uchun imzolangan havola (2 soat). Ruxsat — bookChunk dagidek. */
export async function bookUrl(
  a: Actor,
  id: string,
  premium: (a: Actor) => Promise<boolean>,
  now = Date.now(),
  download = false,
) {
  const { item, file } = await openFile(a, id, premium, { download });
  check(file.store === 'r2' && file.key, 404, 'Fayl topilmadi.');
  const store = r2();
  check(store, 503, 'Fayl ombori (R2) sozlanmagan.');
  return {
    url: await store!.presign(
      'GET',
      file.key!,
      now,
      download ? `${item.h.slice(0, 80)}.${fileType(file)}` : undefined,
    ),
    size: file.size,
  };
}

/** Faylning bir bo'lagi (o'qish yoki yuklab olish uchun). */
export async function bookChunk(
  a: Actor,
  id: string,
  n: number,
  premium: (a: Actor) => Promise<boolean>,
  opt: { v?: string; download?: boolean } = {},
) {
  check(Number.isInteger(n) && n >= 0 && n < 64, 404, 'Fayl topilmadi.');
  const { file } = await openFile(a, id, premium, opt);
  check(file.store !== 'r2' && n < file.chunks, 404, 'Fayl topilmadi.');
  const bytes = await readChunk(file.dir || id, n, file);
  check(bytes, 404, 'Fayl topilmadi.');
  return { bytes: bytes!, v: file.v };
}

/* ---------- 📊 o'qish ---------- */
const progressInput = z
  .object({
    id: z.string().regex(ID),
    /** hozirgi sahifa */
    p: z.number().int().min(1).max(5000),
    /** jami sahifa */
    n: z.number().int().min(1).max(5000),
    /** oxirgi saqlashdan beri o'qilgan soniyalar (ko'pi bilan 2 daqiqa) */
    dt: z.number().int().min(0).max(120),
  })
  .strict();
type StoredReading = {
  name?: string;
  b?: Record<string, ReadProgress & { first?: number }>;
  d?: Record<string, number>;
  /** ❤️ sevimlilar */
  f?: Record<string, number>;
};

/** O'qishni saqlash: kitob bo'yicha (oxirgi sahifa, vaqt, tugatdimi) va kun bo'yicha vaqt. */
export async function saveProgress(a: Actor, raw: unknown, now = Date.now()) {
  const v = progressInput.parse(raw);
  check(v.p <= v.n, 400, 'Sahifa noto‘g‘ri.');
  const item = await findItem(v.id);
  check(
    item &&
      listed(item, { staff: isStaff(a) }) &&
      (item.file?.ready || pdfLink({ ...base(v.id, item), link: item.link })),
    404,
    'Kitob topilmadi.',
  );
  const uk = keyOf(a.id);
  const day = readingDay(now);
  let fresh = false,
    finished = false;
  await siteTransaction<StoredReading>('libread/' + uk, (cur) => {
    const r: StoredReading = cur || {};
    const prev = r.b?.[v.id];
    fresh = !prev;
    const done = !!prev?.done || v.p >= v.n;
    finished = done && !prev?.done;
    const days = { ...(r.d || {}) };
    if (v.dt) days[day] = Math.min(86400, (days[day] || 0) + v.dt);
    // 60 kundan eskilari kerak emas
    for (const k of Object.keys(days)) if (k < readingDay(now - 60 * 86400000)) delete days[k];
    return {
      ...r,
      name: (a.name || '').slice(0, 120),
      b: {
        ...(r.b || {}),
        [v.id]: {
          p: v.p,
          n: v.n,
          t: Math.min(10_000_000, (prev?.t || 0) + v.dt),
          at: now,
          first: prev?.first || now,
          ...(done ? { done: true } : {}),
        },
      },
      d: days,
    };
  });
  if (fresh || finished)
    await siteTransaction<Stat>('libstat/' + v.id, (cur) => ({
      ...(cur || {}),
      r: (cur?.r || 0) + (fresh ? 1 : 0),
      f: (cur?.f || 0) + (finished ? 1 : 0),
    }));
  return myReading(a, now);
}

/** Foydalanuvchining o'z o'qishi (kitoblar va so'nggi 60 kun). */
export async function myReading(a: Actor, now = Date.now()): Promise<MyReading> {
  void now;
  const r = await siteGet<StoredReading>('libread/' + keyOf(a.id));
  const books: MyReading['books'] = {};
  for (const [id, b] of Object.entries(r?.b || {}))
    if (ID.test(id) && b && Number(b.n) > 0)
      books[id] = {
        p: Number(b.p) || 1,
        n: Number(b.n),
        t: Number(b.t) || 0,
        at: Number(b.at) || 0,
        ...(b.done ? { done: true } : {}),
      };
  const fav: Record<string, number> = {};
  for (const [id, at] of Object.entries(r?.f || {}))
    if (ID.test(id) && Number(at) > 0) fav[id] = Number(at);
  return { books, days: r?.d || {}, fav };
}

/** 📊 Bosh sahifadagi ko'rsatkichlar uchun (lib/server/home-facts.ts): oxirgi ochilgan, hali tugatilmagan kitob. */
export async function currentBook(a: Actor) {
  const { books } = await myReading(a);
  const open = Object.entries(books)
    .filter(([, b]) => !b.done)
    .sort(([, x], [, y]) => y.at - x.at);
  // olib tashlangan yoki yopilgan kitob ko'rsatilmaydi — keyingisi olinadi
  for (const [id, b] of open.slice(0, 5)) {
    const it = await findItem(id);
    if (it && hasSource(it) && listed(it, { staff: isStaff(a) }))
      return {
        id,
        title: it.h,
        percent: Math.min(99, Math.max(1, Math.round((b.p / b.n) * 100))),
      };
  }
  return null;
}
/** 🗂 12: shaxsiy kabinet va «Bugun» uchun — o'qilayotgan va saqlangan (❤️) kitoblar, oxirgi ochilgani oldin.
    Olib tashlangan yoki yopilgan material chiqmaydi. */
export async function myBooks(a: Actor): Promise<CabinetBook[]> {
  const { books, fav = {} } = await myReading(a);
  const at = (id: string) => Math.max(books[id]?.at || 0, fav[id] || 0);
  const ids = [
    ...new Set([...Object.keys(books).filter((id) => !books[id].done), ...Object.keys(fav)]),
  ]
    .sort((x, y) => at(y) - at(x))
    .slice(0, 40);
  const items = await Promise.all(ids.map(findItem));
  return ids.flatMap((id, i) => {
    const it = items[i];
    if (!it || !hasSource(it) || !listed(it, { staff: isStaff(a) })) return [];
    const b = books[id];
    return [
      {
        id,
        title: it.h,
        at: at(id),
        ...(fav[id] ? { saved: true as const } : {}),
        ...(b && !b.done ? { page: b.p, pages: b.n } : {}),
        ...(b?.done ? { done: true as const } : {}),
      },
    ];
  });
}
/** Hammaga ko'rinadigan materiallar soni. */
export async function libraryCount() {
  return Object.values(await allItems()).filter((v) => hasSource(v) && listed(v, { staff: false }))
    .length;
}

/** ❤️ Kitobni sevimlilarga qo'shish yoki olib tashlash. */
export async function setFavorite(a: Actor, raw: unknown, now = Date.now()) {
  const v = z
    .object({ id: z.string().regex(ID), on: z.boolean() })
    .strict()
    .parse(raw);
  if (v.on) {
    const item = await findItem(v.id);
    check(item && listed(item, { staff: isStaff(a) }), 404, 'Kitob topilmadi.');
  }
  await siteUpdate({ ['libread/' + keyOf(a.id) + '/f/' + v.id]: v.on ? now : null });
  return myReading(a, now);
}

/** Kitoblar bo'yicha o'qish statistikasi. Kim o'qigani (ismlar) — faqat administratorga. */
export async function libraryStats(a: Actor, now = Date.now()) {
  await requireDuty(a, 'library');
  const [all, lib] = await Promise.all([
    siteGet<Record<string, StoredReading>>('libread').then((v) => v || {}),
    allItems(),
  ]);
  const books: Record<
    string,
    { readers: number; finished: number; seconds: number; pages: number }
  > = {};
  const people: { name: string; seconds: number; books: number; finished: number }[] = [];
  const week = readingDay(now - 6 * 86400000);
  let weekSeconds = 0;
  for (const r of Object.values(all)) {
    let seconds = 0,
      count = 0,
      done = 0;
    for (const [id, b] of Object.entries(r?.b || {})) {
      if (!lib[id]) continue;
      const s = (books[id] ||= { readers: 0, finished: 0, seconds: 0, pages: 0 });
      s.readers++;
      if (b.done) s.finished++;
      s.seconds += Number(b.t) || 0;
      s.pages += Number(b.p) || 0;
      seconds += Number(b.t) || 0;
      count++;
      if (b.done) done++;
    }
    for (const [d, t] of Object.entries(r?.d || {})) if (d >= week) weekSeconds += Number(t) || 0;
    if (count) people.push({ name: r.name || '—', seconds, books: count, finished: done });
  }
  return {
    books: Object.entries(books)
      .map(([id, s]) => ({ id, title: lib[id].h, ...s }))
      .sort((x, y) => y.seconds - x.seconds),
    people: a.role === 'admin' ? people.sort((x, y) => y.seconds - x.seconds).slice(0, 20) : [],
    readers: people.length,
    seconds: people.reduce((n, p) => n + p.seconds, 0),
    weekSeconds,
  };
}
export type LibraryStatsView = Awaited<ReturnType<typeof libraryStats>>;

/* ---------- ✅ «Bugungi ishlar» uchun ---------- */
export type LibraryWork = {
  id: string;
  h: string;
  state: LibraryState;
  flags: LibraryFlag[];
  reviewBy?: string;
  upd: number;
};
/** Tasdiq kutayotgan va e'tibor kerak bo'lgan materiallar. */
export async function libraryWork(a: Actor, now = Date.now()): Promise<LibraryWork[]> {
  const { items } = await libraryAdmin(a, now);
  return items
    .filter((x) => x.state === 'review' || x.flags.length)
    .map(({ id, h, state, flags, reviewBy, upd }) => ({ id, h, state, flags, reviewBy, upd }));
}
