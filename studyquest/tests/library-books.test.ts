import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import {
  bookChunk,
  libraryStats,
  manageLibraryItems,
  myReading,
  readLibrary,
  saveBookChunk,
  saveProgress,
  setFavorite,
} from '../lib/server/library';
import { pdfLink, readingStreak, readingDay } from '../lib/library';
import { resetSiteMemory, siteGet } from '../lib/server/site-content';

/* 📖 Kutubxona: PDF kitob yuklash (bo'laklab), o'qish uchun bo'laklar, o'qish joyi va statistika. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => resetSiteMemory());
const who = (id: string, role = 'student', name = 'Ali Valiyev') =>
  ({ id, uid: id, role, name, classId: 'AP-223', learnerType: 'university' }) as unknown as Actor;
const admin = who('owner', 'admin', 'Admin');
const ali = who('legacy_ali');
const vali = who('legacy_vali', 'student', 'Vali Karimov');
const PDF = readFileSync('tests/fixtures/book.pdf');
const premium = (yes: boolean) => async () => yes;

async function upload(pro = false) {
  const added = await manageLibraryItems(admin, {
    op: 'add',
    kind: 'book',
    h: 'Biznes asoslari',
    a: 'Muallif',
    upload: { size: PDF.length, pages: 3 },
    state: 'published',
    rights: 'own',
    ...(pro ? { access: 'premium' } : {}),
  });
  expect(added.chunks).toBe(1);
  return added.id!;
}

it('an administrator uploads a PDF in chunks; it appears only after the upload is finished', async () => {
  const id = await upload();
  // yuklanmagan kitob ro'yxatda ko'rinmaydi
  expect((await readLibrary(true)).map((x) => x.id)).not.toContain(id);
  await expect(saveBookChunk(ali, id, 0, PDF)).rejects.toMatchObject({ status: 403 });
  await expect(
    saveBookChunk(admin, id, 0, Buffer.from('not a pdf'.padEnd(PDF.length))),
  ).rejects.toMatchObject({
    status: 400,
  });
  await expect(manageLibraryItems(admin, { op: 'finish', id })).rejects.toMatchObject({
    status: 400,
  });
  await saveBookChunk(admin, id, 0, PDF);
  await manageLibraryItems(admin, { op: 'finish', id });
  const [book] = await readLibrary(false);
  expect(book).toMatchObject({
    id,
    h: 'Biznes asoslari',
    file: { size: PDF.length, chunks: 1, pages: 3 },
  });
  expect(book.file!.v).toBeTruthy();
  // o'qish: bo'lak qaytadi
  const part = await bookChunk(ali, id, 0, premium(false));
  expect(part.bytes.equals(PDF)).toBe(true);
  await expect(bookChunk(ali, id, 1, premium(false))).rejects.toMatchObject({ status: 404 });
  // havola ham, fayl ham bo'lmasa — qo'shilmaydi
  await expect(
    manageLibraryItems(admin, { op: 'add', kind: 'book', h: 'Bo‘sh', state: 'published' }),
  ).rejects.toMatchObject({ status: 409 });
});

it('a 💎 book is read only by subscribers and staff', async () => {
  const id = await upload(true);
  await saveBookChunk(admin, id, 0, PDF);
  await manageLibraryItems(admin, { op: 'finish', id });
  expect((await readLibrary(false))[0]).toMatchObject({ locked: true, file: { pages: 3 } });
  await expect(bookChunk(ali, id, 0, premium(false))).rejects.toMatchObject({ status: 403 });
  expect((await bookChunk(ali, id, 0, premium(true))).bytes.length).toBe(PDF.length);
  expect((await bookChunk(who('t', 'teacher'), id, 0, premium(false))).bytes.length).toBe(
    PDF.length,
  );
});

it('reading saves the place, time per book and per day; statistics add up', async () => {
  const id = await upload();
  await saveBookChunk(admin, id, 0, PDF);
  await manageLibraryItems(admin, { op: 'finish', id });
  const day = Date.UTC(2026, 10, 29, 6, 0);
  let mine = await saveProgress(ali, { id, p: 1, n: 3, dt: 30 }, day);
  mine = await saveProgress(ali, { id, p: 2, n: 3, dt: 120 }, day + 60000);
  expect(mine.books[id]).toMatchObject({ p: 2, n: 3, t: 150 });
  expect(mine.books[id].done).toBeUndefined();
  expect(mine.days[readingDay(day)]).toBe(150);
  // bir so'rovda 2 daqiqadan ortiq yozilmaydi
  await expect(saveProgress(ali, { id, p: 2, n: 3, dt: 500 }, day)).rejects.toBeTruthy();
  await expect(saveProgress(ali, { id, p: 5, n: 3, dt: 5 }, day)).rejects.toMatchObject({
    status: 400,
  });
  // oxirgi bet — tugatildi; keyin oldinroq betga qaytsa ham «tugatilgan» qoladi
  await saveProgress(ali, { id, p: 3, n: 3, dt: 60 }, day + 120000);
  mine = await saveProgress(ali, { id, p: 1, n: 3, dt: 0 }, day + 180000);
  expect(mine.books[id]).toMatchObject({ p: 1, done: true, t: 210 });
  await saveProgress(vali, { id, p: 2, n: 3, dt: 90 }, day + 86400000);
  // o'qiganlar soni kitob kartasida
  expect((await readLibrary(false))[0].readers).toBe(2);
  const s = await libraryStats(admin, day + 86400000);
  expect(s.readers).toBe(2);
  expect(s.seconds).toBe(300);
  expect(s.books[0]).toMatchObject({ id, readers: 2, finished: 1, seconds: 300 });
  expect(s.people.map((p) => p.name)).toEqual(['Ali Valiyev', 'Vali Karimov']);
  await expect(libraryStats(ali)).rejects.toMatchObject({ status: 403 });
  expect((await myReading(vali)).books[id].p).toBe(2);
  // o'chirilsa — fayl va statistika ham
  await manageLibraryItems(admin, { op: 'remove', id });
  await expect(bookChunk(ali, id, 0, premium(true))).rejects.toMatchObject({ status: 404 });
  expect(Object.keys((await siteGet<object>('libfile')) || {})).toEqual([]);
});

it('the starter catalog: a PDF-link book is read in the site with statistics; removing hides it', async () => {
  const otkan = 'popular-o-tkan-kunlar';
  const book = (await readLibrary(false)).find((x) => x.id === otkan)!;
  expect(book).toMatchObject({ pdf: true, popular: true, language: 'uz' });
  expect(pdfLink(book)).toBe('https://kutubxona.samduuf.uz/download/4942');
  // Mutolaa havolasi PDF emas — sayt ichida ochilmaydi
  expect(pdfLink((await readLibrary(false)).find((x) => x.id === 'popular-garov')!)).toBeNull();
  const day = Date.UTC(2026, 10, 29, 6, 0);
  const mine = await saveProgress(ali, { id: otkan, p: 12, n: 400, dt: 90 }, day);
  expect(mine.books[otkan]).toMatchObject({ p: 12, n: 400, t: 90 });
  await expect(
    saveProgress(ali, { id: 'popular-garov', p: 1, n: 3, dt: 5 }, day),
  ).rejects.toMatchObject({ status: 404 });
  expect((await setFavorite(ali, { id: otkan, on: true }, day)).fav?.[otkan]).toBe(day);
  expect((await readLibrary(false)).find((x) => x.id === otkan)!.readers).toBe(1);
  expect((await libraryStats(admin, day)).books[0]).toMatchObject({
    id: otkan,
    title: 'O‘tkan kunlar',
    readers: 1,
  });
  // administrator katalog kitobini o'chiradi — yashiriladi, qolganlari turadi
  await manageLibraryItems(admin, { op: 'remove', id: otkan });
  const left = await readLibrary(true);
  expect(left).toHaveLength(19);
  expect(left.map((x) => x.id)).not.toContain(otkan);
  await expect(setFavorite(ali, { id: otkan, on: true }, day)).rejects.toMatchObject({
    status: 404,
  });
});

it('a day streak counts consecutive days with at least a minute of reading', () => {
  const now = Date.UTC(2026, 10, 29, 6, 0);
  const d = (k: number) => readingDay(now - k * 86400000);
  expect(readingStreak({ [d(0)]: 120, [d(1)]: 90, [d(2)]: 61, [d(4)]: 600 }, now)).toBe(3);
  // bugun hali o'qimagan — kechagi bilan hisoblanadi
  expect(readingStreak({ [d(1)]: 120, [d(2)]: 120 }, now)).toBe(2);
  expect(readingStreak({ [d(0)]: 30 }, now)).toBe(0);
});
