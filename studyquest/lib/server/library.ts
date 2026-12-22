import 'server-only';
import { randomUUID } from 'node:crypto';
import { visualPath } from '../site-visuals';
import { z } from 'zod';
import type { Actor } from '../types';
import {
  BOOK_CHUNK,
  BOOK_MAX,
  BOOK_MAX_R2,
  DB_BOOKS_LIMIT,
  LIBRARY_KINDS,
  LIBRARY_LANGUAGES,
  pdfLink,
  readingDay,
  type BookFile,
  type LibraryItem,
  type LibraryKind,
  type MyReading,
  type ReadProgress,
} from '../library';
import { LIBRARY_CATALOG } from '../library-catalog';
import { administrator, ApiError, check } from './auth';
import { r2 } from './r2';
import {
  imageUrl,
  siteGet,
  siteImageRemoval,
  siteTransaction,
  siteUpdate,
  storeBlob,
} from './site-content';

/* 📚 Kutubxona: foydali manbalar — kitob, qo'llanma, maqola, video, qonun va namunalar. Administrator
   «Sayt boshqaruvi → 📚 Kutubxona»da qo'shadi: nom, muallif, izoh, havola (https) yoki 📖 PDF fayl, muqova va 💎.
   · site/library/<id> = {kind, h, a?, t?, link?, pro?, img?, file?, at}; muqova — site/blob/lb-<id>.
   · 📖 PDF: site/libfile/<id>/<n> — 2,5 MB lik bo'laklar (base64); file = {size, chunks, pages?, v, ready, got?}.
     Bo'laklar faqat kirgan foydalanuvchiga beriladi; 💎 kitob — obunachiga (havola ham, fayl ham).
   · O'qish: site/libread/<foydalanuvchi> = {name, b: {<kitob>: ReadProgress}, d: {<sana>: soniya}};
     site/libstat/<kitob> = {r: o'qiganlar, f: tugatganlar}.
   · 🔥 Tayyor katalog (lib/library-catalog.ts) bazada saqlanmaydi; administrator o'chirsa —
     site/library/<katalog id> = {hidden: true}. */

type StoredFile = BookFile & {
  ready?: boolean;
  got?: Record<string, number>;
  /** R2 dagi fayl nomi */
  key?: string;
};
type Stored = Omit<LibraryItem, 'id' | 'img' | 'locked' | 'file' | 'readers' | 'popular'> & {
  img?: string;
  file?: StoredFile;
  popular?: true;
};
/** o'chirilgan katalog kitobi */
type Hidden = { hidden: true };
type Stat = { r?: number; f?: number };
const ID = /^[a-z0-9-]{2,40}$/;
const MAX = 300;
const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const isItem = (v: unknown): v is Stored =>
  !!v &&
  typeof v === 'object' &&
  typeof (v as Stored).h === 'string' &&
  !!(v as Stored).h &&
  LIBRARY_KINDS.includes((v as Stored).kind);
const inCatalog = (id: string) => LIBRARY_CATALOG.find((b) => b.id === id);
/** Barcha manbalar (administrator qo'shganlari + o'chirilmagan katalog kitoblari). */
async function allItems(): Promise<Record<string, Stored>> {
  const raw = (await siteGet<Record<string, Stored | Hidden>>('library')) || {};
  const out: Record<string, Stored> = {};
  for (const [id, v] of Object.entries(raw)) if (ID.test(id) && isItem(v)) out[id] = v;
  for (const { id, ...b } of LIBRARY_CATALOG) if (!Object.hasOwn(raw, id)) out[id] = b;
  return out;
}
/** Bitta manba (katalogdagisi ham); o'chirilgan bo'lsa — null. */
async function findItem(id: string): Promise<Stored | null> {
  if (!ID.test(id)) return null;
  const v = await siteGet<Stored | Hidden>('library/' + id);
  if (v) return isItem(v) ? v : null;
  const c = inCatalog(id);
  if (!c) return null;
  const { id: _id, ...b } = c;
  void _id;
  return b;
}

/** 🐞 Muammo xabari uchun material nomi (faqat ro'yxatda ko'rinadigan material). */
export async function itemForReport(_a: Actor, id: string) {
  const it = await findItem(id);
  return it ? { title: it.h } : null;
}

export async function readLibrary(premium: boolean): Promise<LibraryItem[]> {
  const [raw, stats] = await Promise.all([
    allItems(),
    siteGet<Record<string, Stat>>('libstat').then((v) => v || {}),
  ]);
  return (
    Object.entries(raw)
      // yuklanishi tugamagan kitob (havolasi ham yo'q) ro'yxatda ko'rinmaydi
      .filter(([, v]) => !!v.link || !!v.file?.ready)
      // yangilari oldin, katalog (at: 0) — oxirida o'z tartibida
      .sort(([, a], [, b]) => (b.at || 0) - (a.at || 0))
      .slice(0, MAX + LIBRARY_CATALOG.length)
      .map(([id, v]) => {
        const locked = !!v.pro && !premium;
        const f = v.file?.ready ? v.file : null;
        return {
          id,
          kind: v.kind,
          h: v.h,
          at: v.at,
          ...(v.a ? { a: v.a } : {}),
          ...(v.t ? { t: v.t } : {}),
          ...(v.link && !locked ? { link: v.link } : {}),
          ...(v.language && LIBRARY_LANGUAGES.includes(v.language) ? { language: v.language } : {}),
          ...(v.popular ? { popular: true as const } : {}),
          ...(v.pdf ? { pdf: true as const } : {}),
          ...(v.img ? { img: imageUrl('lb-' + id, v.img) } : {}),
          ...(v.pro ? { pro: true } : {}),
          ...(locked ? { locked: true } : {}),
          ...(f
            ? {
                file: {
                  size: f.size,
                  chunks: f.chunks,
                  v: f.v,
                  ...(f.pages ? { pages: f.pages } : {}),
                  ...(f.store === 'r2' ? { store: 'r2' as const } : {}),
                },
              }
            : {}),
          ...(stats[id]?.r ? { readers: stats[id].r } : {}),
        };
      })
  );
}

const link = z
  .string()
  .trim()
  .max(500)
  .regex(/^https:\/\/[^\s]+$/, 'Havola https:// bilan boshlansin.');
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('add'),
      kind: z.enum(LIBRARY_KINDS),
      h: z.string().trim().min(2).max(120),
      a: z.string().trim().max(100).optional(),
      t: z.string().trim().max(600).optional(),
      link: link.optional(),
      language: z.enum(LIBRARY_LANGUAGES).optional(),
      /** 📖 PDF yuklanadi: hajmi (bayt) va sahifalar soni (administrator brauzeri sanaydi) */
      upload: z
        .object({
          size: z.number().int().min(100).max(BOOK_MAX_R2),
          pages: z.number().int().min(1).max(5000).optional(),
        })
        .strict()
        .optional(),
      pro: z.boolean().optional(),
    })
    .strict()
    .refine((v) => !!v.link || !!v.upload, 'Havola yoki PDF fayl kerak.'),
  z.object({ op: z.literal('remove'), id: z.string().regex(ID) }).strict(),
  z.object({ op: z.literal('finish'), id: z.string().regex(ID) }).strict(),
]);

/** Administrator: manba qo'shish (ixtiyoriy muqova bilan; PDF bo'lsa — keyin bo'laklar yuklanadi va «finish»),
    yuklashni yakunlash yoki o'chirish. Yangilangan ro'yxatni qaytaradi. */
export async function manageLibraryItems(
  a: Actor,
  raw: unknown,
  cover?: Buffer,
  now = Date.now(),
): Promise<{
  id?: string;
  items: LibraryItem[];
  chunk?: number;
  chunks?: number;
  put?: string;
}> {
  administrator(a);
  const v = input.parse(raw);
  if (v.op === 'remove') {
    const was = await siteGet<Stored>('library/' + v.id);
    if (was?.file?.store === 'r2' && was.file.key)
      await r2()
        ?.remove(was.file.key)
        .catch(() => {});
    await siteUpdate({
      // katalog kitobi bazada yo'q — «yashirilgan» deb belgilanadi
      ['library/' + v.id]: inCatalog(v.id) ? { hidden: true } : null,
      ['libfile/' + v.id]: null,
      ['libstat/' + v.id]: null,
      ['blob/lb-' + v.id]: null,
      ...siteImageRemoval(visualPath('library-items', v.id)),
    });
    return { items: await readLibrary(true) };
  }
  if (v.op === 'finish') {
    const item = await siteGet<Stored>('library/' + v.id);
    check(item?.file, 404, 'Kitob topilmadi.');
    if (item!.file!.store === 'r2') {
      // ☁️ fayl brauzerdan R2 ga yuklandi — hajmi va turi tekshiriladi
      const store = r2();
      check(store && item!.file!.key, 503, 'Fayl ombori (R2) sozlanmagan.');
      const key = item!.file!.key!;
      const head = await store!.head(key);
      check(head, 400, 'Fayl R2 ga yuklanmadi — qaytadan urinib ko‘ring.');
      const magic = await store!.firstBytes(key, 5);
      if (head!.size !== item!.file!.size || magic?.toString('latin1') !== '%PDF-') {
        await store!.remove(key).catch(() => {});
        throw new ApiError(400, 'Faqat PDF fayl yuklang (fayl buzilgan yoki turi boshqa).');
      }
      await siteUpdate({
        ['library/' + v.id + '/file/ready']: true,
        ['library/' + v.id + '/file/v']: now.toString(36),
      });
      return { id: v.id, items: await readLibrary(true) };
    }
    const missing = Array.from({ length: item!.file!.chunks }, (_, n) => n).filter(
      (n) => !item!.file!.got?.[n],
    );
    check(!missing.length, 400, 'Fayl to‘liq yuklanmadi — qaytadan urinib ko‘ring.');
    await siteUpdate({
      ['library/' + v.id + '/file/ready']: true,
      ['library/' + v.id + '/file/got']: null,
      ['library/' + v.id + '/file/v']: now.toString(36),
    });
    return { id: v.id, items: await readLibrary(true) };
  }
  const stored = Object.fromEntries(
    Object.entries((await siteGet<Record<string, Stored | Hidden>>('library')) || {}).filter(
      (e): e is [string, Stored] => isItem(e[1]),
    ),
  );
  check(Object.keys(stored).length < MAX, 409, 'Kutubxona to‘ldi: avval eskilarini o‘chiring.');
  // yuklanishi chala qolgan eski kitoblar tozalanadi (bir kundan oshgan)
  const stale = Object.entries(stored).filter(
    ([, x]) => x?.file && !x.file.ready && !x.link && now - (x.at || 0) > 86400000,
  );
  for (const [, x] of stale)
    if (x.file?.store === 'r2' && x.file.key)
      await r2()
        ?.remove(x.file.key)
        .catch(() => {});
  if (stale.length)
    await siteUpdate(
      Object.fromEntries(
        stale.flatMap(([id]) => [
          ['library/' + id, null],
          ['libfile/' + id, null],
        ]),
      ),
    );
  const store = v.upload ? r2() : null;
  if (v.upload && !store) {
    // ☁️ R2 ulanmagan: kitob sayt bazasiga yoziladi — bitta kitob 40 MB, hammasi 300 MB gacha
    check(
      v.upload.size <= BOOK_MAX,
      413,
      `Kitob ${BOOK_MAX / 1048576} MB dan oshmasin (kattaroq kitoblar uchun Cloudflare R2 ni ulang).`,
    );
    const used = Object.values(stored).reduce(
      (n, x) => n + (x?.file && x.file.store !== 'r2' ? Number(x.file.size) || 0 : 0),
      0,
    );
    check(
      used + v.upload.size <= DB_BOOKS_LIMIT,
      413,
      `Sayt bazasida kitoblar uchun joy tugadi (${DB_BOOKS_LIMIT / 1048576} MB). Ko‘p kitob uchun Cloudflare R2 ni ulang.`,
    );
  }
  const id = now.toString(36) + '-' + randomUUID().slice(0, 8);
  // muqova avval saqlanadi — yaroqsiz rasm bo'lsa manba ham yozilmaydi
  const saved = cover ? await storeBlob('lb-' + id, cover, now) : null;
  const item: Stored = {
    kind: v.kind as LibraryKind,
    h: v.h,
    at: now,
    ...(v.link ? { link: v.link } : {}),
    ...(v.a ? { a: v.a } : {}),
    ...(v.t ? { t: v.t } : {}),
    ...(v.language ? { language: v.language } : {}),
    ...(v.pro ? { pro: true } : {}),
    ...(saved ? { img: saved.v } : {}),
    ...(v.upload
      ? {
          file: {
            size: v.upload.size,
            chunks: store ? 0 : Math.ceil(v.upload.size / BOOK_CHUNK),
            v: '',
            ready: false,
            ...(v.upload.pages ? { pages: v.upload.pages } : {}),
            ...(store ? { store: 'r2' as const, key: 'books/' + id + '.pdf' } : {}),
          },
        }
      : {}),
  };
  await siteUpdate({ ['library/' + id]: item });
  return {
    id,
    items: await readLibrary(true),
    // ☁️ R2: brauzer faylni shu imzolangan havolaga to'g'ridan-to'g'ri yuklaydi (1 soat amal qiladi)
    ...(item.file && store ? { put: await store.presign('PUT', item.file.key!, now) } : {}),
    ...(item.file && !store ? { chunk: BOOK_CHUNK, chunks: item.file.chunks } : {}),
  };
}

/** Administrator: kitobning bitta bo'lagini saqlash (n — tartib raqami, 0 dan). Birinchisi PDF bo'lishi shart. */
export async function saveBookChunk(a: Actor, id: string, n: number, bytes: Buffer) {
  administrator(a);
  check(ID.test(id), 400, 'Kitob topilmadi.');
  const item = await siteGet<Stored>('library/' + id);
  const f = item?.file;
  check(f, 404, 'Kitob topilmadi.');
  check(!f!.ready, 409, 'Fayl allaqachon yuklangan.');
  check(Number.isInteger(n) && n >= 0 && n < f!.chunks, 400, 'Bo‘lak raqami noto‘g‘ri.');
  const expected = n < f!.chunks - 1 ? BOOK_CHUNK : f!.size - BOOK_CHUNK * (f!.chunks - 1);
  check(bytes.length === expected, 400, 'Bo‘lak hajmi noto‘g‘ri — qaytadan urinib ko‘ring.');
  if (n === 0)
    check(
      bytes.subarray(0, 5).toString('latin1') === '%PDF-',
      400,
      'Faqat PDF fayl yuklang (fayl buzilgan yoki turi boshqa).',
    );
  await siteUpdate({
    ['libfile/' + id + '/' + n]: bytes.toString('base64'),
    ['library/' + id + '/file/got/' + n]: bytes.length,
  });
  return { ok: true };
}

/** ☁️ R2 dagi kitob: o'qish uchun imzolangan havola (2 soat). Ruxsat — bookChunk dagidek. */
export async function bookUrl(
  a: Actor,
  id: string,
  premium: (a: Actor) => Promise<boolean>,
  now = Date.now(),
) {
  check(ID.test(id), 404, 'Kitob topilmadi.');
  const item = await siteGet<Stored>('library/' + id);
  const f = item?.file;
  check(f?.ready && f.store === 'r2' && f.key, 404, 'Kitob topilmadi.');
  if (item!.pro && a.role === 'student' && !(await premium(a)))
    throw new ApiError(403, 'Bu kitob obunachilar uchun. 💎 Obuna bo‘lib o‘qing.');
  const store = r2();
  check(store, 503, 'Fayl ombori (R2) sozlanmagan.');
  return { url: await store!.presign('GET', f!.key!, now), size: f!.size };
}

/** Kitobning bir bo'lagi (o'qish uchun): kirgan foydalanuvchiga; 💎 kitob — obunachiga va xodimlarga. */
export async function bookChunk(
  a: Actor,
  id: string,
  n: number,
  premium: (a: Actor) => Promise<boolean>,
) {
  check(ID.test(id) && Number.isInteger(n) && n >= 0 && n < 64, 404, 'Kitob topilmadi.');
  const item = await siteGet<Stored>('library/' + id);
  const f = item?.file;
  check(f?.ready && f.store !== 'r2' && n < f.chunks, 404, 'Kitob topilmadi.');
  if (item!.pro && a.role === 'student' && !(await premium(a)))
    throw new ApiError(403, 'Bu kitob obunachilar uchun. 💎 Obuna bo‘lib o‘qing.');
  const data = await siteGet<string>('libfile/' + id + '/' + n);
  check(typeof data === 'string', 404, 'Kitob topilmadi.');
  return { bytes: Buffer.from(data!, 'base64'), v: f!.v };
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
    item?.file?.ready || (item && pdfLink({ ...item, id: v.id, locked: false })),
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

/** ❤️ Kitobni sevimlilarga qo'shish yoki olib tashlash. */
export async function setFavorite(a: Actor, raw: unknown, now = Date.now()) {
  const v = z
    .object({ id: z.string().regex(ID), on: z.boolean() })
    .strict()
    .parse(raw);
  if (v.on) check(await findItem(v.id), 404, 'Kitob topilmadi.');
  await siteUpdate({ ['libread/' + keyOf(a.id) + '/f/' + v.id]: v.on ? now : null });
  return myReading(a, now);
}

/** Administrator: kitoblar bo'yicha o'qish statistikasi va eng ko'p o'qiganlar. */
export async function libraryStats(a: Actor, now = Date.now()) {
  administrator(a);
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
    people: people.sort((x, y) => y.seconds - x.seconds).slice(0, 20),
    readers: people.length,
    seconds: people.reduce((n, p) => n + p.seconds, 0),
    weekSeconds,
  };
}
export type LibraryStatsView = Awaited<ReturnType<typeof libraryStats>>;
