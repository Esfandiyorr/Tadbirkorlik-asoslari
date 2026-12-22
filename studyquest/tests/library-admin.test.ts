import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import {
  bookChunk,
  itemForReport,
  libraryAdmin,
  manageLibraryItems,
  readLibrary,
  saveBookChunk,
  saveProgress,
  setFavorite,
  viewerOf,
} from '../lib/server/library';
import { staffAct, staffView } from '../lib/server/admin/duties';
import { staffActivity } from '../lib/server/staff-activity';
import { tasksView } from '../lib/server/admin/tasks';
import { MemoryRepository, repository } from '../lib/server/repository';
import { resetSiteMemory, siteGet, siteUpdate } from '../lib/server/site-content';
import { FileRejected, inspectFile, PdfScan } from '../lib/server/unistay/file-check';
import { course as mainCourse, extraCourses } from '../lib/seed';

/* 📚 10-6: kutubxona boshqaruvi — holatlar, fayl versiyalari, yopiq materiallar, haqiqiy tarkib, eskirganlik. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
const NOW = Date.UTC(2026, 11, 22, 7);
const who = (id: string, role = 'student', extra = {}) =>
  ({
    id,
    uid: id,
    role,
    name: 'Ali',
    classId: 'AP-223',
    learnerType: 'university',
    ...extra,
  }) as unknown as Actor;
const admin = who('demo-admin', 'admin');
const ali = who('ali');
const guest = who('mehmon', 'student', { classId: '', learnerType: 'other' });
const librarian = who('kutubxonachi');
const moderator = who('moderator-1');
const no = async () => false;
const yes = async () => true;
const PDF = readFileSync('tests/fixtures/book.pdf');
beforeEach(async () => {
  resetSiteMemory();
  // xotiradagi ombor: demo faylga (.studyquest-demo) sinov odamlari yozilmasin
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(
    new MemoryRepository(),
  );
  await (
    await repository()
  ).transaction(async (tx) => {
    for (const u of [librarian, moderator, ali, guest]) tx.set('users', u.id, { ...u });
  });
  for (const [u, d] of [
    [librarian, 'library'],
    [moderator, 'moderator'],
  ] as const) {
    const v = (await staffView(admin)).people.find((p) => p.id === u.id)?.v || 0;
    await staffAct(admin, { op: 'duties', uid: u.id, duties: [d], v }, NOW);
  }
});
type In = Record<string, unknown>;
const act = (a: Actor, input: In, now = NOW) => manageLibraryItems(a, input, undefined, now);
const add = (extra: In = {}, a = admin, now = NOW) =>
  act(a, { op: 'add', kind: 'web', h: 'Manba', link: 'https://example.uz/a', ...extra }, now);
const one = async (id: string, now = NOW) =>
  (await libraryAdmin(admin, now)).items.find((x) => x.id === id)!;
async function send(id: string, body: Buffer, up?: string, a = admin) {
  await saveBookChunk(a, id, 0, body, up);
  return act(a, { op: 'finish', id });
}
async function book(extra: In = {}, body = PDF, a = admin) {
  const r = await act(a, {
    op: 'add',
    kind: 'textbook',
    h: 'Darslik',
    rights: 'own',
    state: 'published',
    upload: { size: body.length },
    ...extra,
  });
  await send(r.id!, body, r.up, a);
  return r.id!;
}
/** eng kichik Office fayl (siqilmagan ZIP) */
function office(entries: Record<string, string>) {
  const locals: Buffer[] = [],
    centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const n = Buffer.from(name),
      data = Buffer.from(text);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(n.length, 26);
    locals.push(local, n, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(n.length, 28);
    c.writeUInt32LE(offset, 42);
    centrals.push(c, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length / 2, 8);
  end.writeUInt16LE(centrals.length / 2, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}
const PPTX = office({ '[Content_Types].xml': '<Types/>', 'ppt/presentation.xml': '<p/>' });

it('draft → review → published → archived: students see only what is published', async () => {
  const id = (await add({}, librarian)).id!;
  const seen = async (a: Actor | null = ali) =>
    (await readLibrary(viewerOf(a, false))).some((x) => x.id === id);
  expect((await one(id)).state).toBe('draft');
  expect(await seen()).toBe(false);
  expect(await itemForReport(ali, id)).toBeNull();
  await expect(setFavorite(ali, { id, on: true })).rejects.toMatchObject({ status: 404 });

  await act(librarian, { op: 'state', items: [{ id, v: 1 }], to: 'review' });
  expect(await seen()).toBe(false);
  // moderator faqat tekshiruvdagini ko'radi, tahrirlay olmaydi va arxivlay olmaydi
  const view = await libraryAdmin(moderator, NOW);
  expect(view.items.map((x) => x.id)).toEqual([id]);
  expect(view.can).toEqual({ edit: false, approve: true, remove: false });
  await expect(
    act(moderator, { op: 'edit', id, v: 2, kind: 'web', h: 'Boshqa', link: 'https://a.uz' }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    act(moderator, { op: 'state', items: [{ id, v: 2 }], to: 'archived' }),
  ).rejects.toMatchObject({ status: 403 });
  // qaytarilsa sababi qoladi, keyin tasdiqlanadi
  await act(moderator, { op: 'state', items: [{ id, v: 2 }], to: 'draft', why: 'Muallifi yo‘q' });
  expect(await one(id)).toMatchObject({ state: 'draft', back: 'Muallifi yo‘q' });
  await act(librarian, { op: 'state', items: [{ id, v: 3 }], to: 'review' });
  await act(moderator, { op: 'state', items: [{ id, v: 4 }], to: 'published' });
  expect(await seen()).toBe(true);
  expect(await seen(null)).toBe(true);
  expect((await one(id)).back).toBeUndefined();
  await act(librarian, { op: 'state', items: [{ id, v: 5 }], to: 'archived' });
  expect(await seen()).toBe(false);
  // butunlay o'chirish — faqat administrator; talaba esa umuman boshqara olmaydi
  await expect(act(librarian, { op: 'remove', id })).rejects.toMatchObject({ status: 403 });
  await expect(add({}, ali)).rejects.toMatchObject({ status: 403 });
  await expect(libraryAdmin(ali)).rejects.toMatchObject({ status: 403 });
  await act(admin, { op: 'remove', id });
  expect(await one(id)).toBeUndefined();
  // jurnal: amal bor, mazmun yo'q
  const log = await staffActivity(admin);
  expect(log.map((r) => r.action)).toEqual(
    expect.arrayContaining([
      'library:add',
      'library:review',
      'library:published',
      'library:remove',
    ]),
  );
  expect(JSON.stringify(log)).not.toContain('Muallifi');
});

it('two editors: the second one gets a conflict instead of overwriting', async () => {
  const id = (await add()).id!;
  const base = { op: 'edit', id, v: 1, kind: 'web', link: 'https://example.uz/a' };
  const both = await Promise.allSettled([
    act(admin, { ...base, h: 'Birinchi nom' }),
    act(librarian, { ...base, h: 'Ikkinchi nom' }),
  ]);
  expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
  expect((both.find((r) => r.status === 'rejected') as PromiseRejectedResult).reason).toMatchObject(
    {
      status: 409,
      code: 'STALE',
    },
  );
  // ommaviy amalda bittasi eskirgan bo'lsa — hech biri o'zgarmaydi
  const other = (await add({ h: 'Boshqa manba' })).id!;
  await expect(
    act(admin, {
      op: 'state',
      items: [
        { id: other, v: 1 },
        { id, v: 1 },
      ],
      to: 'archived',
    }),
  ).rejects.toMatchObject({ code: 'STALE' });
  expect((await one(other)).state).toBe('draft');
});

it('a new file version keeps the material id and never mixes with the old one', async () => {
  const id = await book();
  const old = (await readLibrary(false)).find((x) => x.id === id)!.file!;
  expect((await bookChunk(ali, id, 0, no, { v: old.v })).bytes.equals(PDF)).toBe(true);
  await saveProgress(ali, { id, p: 2, n: 3, dt: 30 }, NOW);

  const next = Buffer.concat([PDF, Buffer.from('\n% 2-nashr\n%%EOF\n')]);
  const { v } = await one(id);
  const r = await act(librarian, { op: 'upload', id, v, upload: { size: next.length, pages: 3 } });
  // yangi versiya tekshirilmaguncha eskisi ochiladi
  expect((await bookChunk(ali, id, 0, no, { v: old.v })).bytes.equals(PDF)).toBe(true);
  // boshqa yuklash belgisi bilan bo'lak qabul qilinmaydi
  await expect(saveBookChunk(admin, id, 0, next, 'boshqa')).rejects.toMatchObject({ status: 409 });
  await send(id, next, r.up, librarian);
  const now = (await readLibrary(false)).find((x) => x.id === id)!;
  expect(now.file!.v).not.toBe(old.v);
  expect((await bookChunk(ali, id, 0, no, { v: now.file!.v })).bytes.equals(next)).toBe(true);
  // eski versiyani so'ragan o'quvchi aralash fayl emas, «yangilandi» javobini oladi
  await expect(bookChunk(ali, id, 0, no, { v: old.v })).rejects.toMatchObject({
    status: 409,
    code: 'NEW_VERSION',
  });
  // o'qish joyi saqlangan, tarixda oldingi versiya bor, eski bo'laklar o'chgan
  expect((await saveProgress(ali, { id, p: 3, n: 3, dt: 5 }, NOW)).books[id].t).toBe(35);
  expect((await one(id)).log).toEqual([
    { v: old.v, at: expect.any(Number), size: PDF.length, type: 'pdf' },
  ]);
  expect(Object.keys((await siteGet<object>('libfile')) || {})).toHaveLength(1);

  // yaroqsiz yangi fayl rad etiladi — amaldagi fayl joyida qoladi
  const bad = Buffer.from(
    '%PDF-1.7\n1 0 obj << /S /JavaScript /JS (app.alert(1)) >>\n%%EOF'.padEnd(200),
  );
  const again = await act(admin, {
    op: 'upload',
    id,
    v: (await one(id)).v,
    upload: { size: bad.length },
  });
  await expect(send(id, bad, again.up)).rejects.toMatchObject({
    status: 400,
    code: 'FILE_REJECTED',
  });
  expect((await one(id)).next).toBeUndefined();
  expect((await bookChunk(ali, id, 0, no)).bytes.equals(next)).toBe(true);
});

it('closed materials do not open by a direct link', async () => {
  const course = extraCourses.find((c) => c.paid)!.id;
  const paid = await book({ h: 'Restoran', course, access: 'course' });
  const main = await book({ h: 'Asosiy', course: mainCourse.id, access: 'course' });
  const staff = await book({ h: 'Javoblar kaliti', access: 'staff' });
  const premium = await book({ h: 'Premium', access: 'premium' });
  const draft = await book({ h: 'Qoralama', state: 'draft' });
  const signed = (await add({ h: 'Kirganlarga', access: 'signed', state: 'published' })).id!;

  const list = async (a: Actor | null) =>
    Object.fromEntries((await readLibrary(viewerOf(a, false))).map((x) => [x.id, x]));
  const mine = await list(ali),
    out = await list(null);
  expect(mine[paid]).toMatchObject({ locked: true, why: 'course' });
  expect(mine[premium]).toMatchObject({ locked: true, why: 'premium', pro: true });
  expect(mine[staff]).toBeUndefined();
  expect(mine[draft]).toBeUndefined();
  expect(mine[signed].link).toBeTruthy();
  expect(out[signed]).toMatchObject({ locked: true, why: 'signed' });
  expect(out[signed].link).toBeUndefined();
  expect((await list(who('t', 'teacher')))[staff].locked).toBeUndefined();

  await expect(bookChunk(ali, paid, 0, yes)).rejects.toMatchObject({ status: 403 });
  await expect(bookChunk(ali, premium, 0, no)).rejects.toMatchObject({ status: 403 });
  // xodimlarniki va qoralama — borligi ham aytilmaydi
  for (const id of [staff, draft, 'yoq-material'])
    await expect(bookChunk(ali, id, 0, yes)).rejects.toMatchObject({ status: 404 });
  expect((await bookChunk(librarian, draft, 0, no)).bytes.length).toBe(PDF.length);
  expect((await bookChunk(admin, paid, 0, no)).bytes.length).toBe(PDF.length);
  // kursga ruxsat berilgach ochiladi
  await siteUpdate({
    ['courseAccess_' + course + '/ali']: { uid: 'ali', by: 'demo-admin', at: NOW },
  });
  expect((await list(ali))[paid].locked).toBeUndefined();
  expect((await bookChunk(ali, paid, 0, no)).bytes.length).toBe(PDF.length);
  expect(mine[main].locked).toBeUndefined();
  expect((await list(guest))[main]).toMatchObject({ locked: true, why: 'course' });
});

it('rights: a file needs a legal basis, download only when it is allowed', async () => {
  const body = { op: 'add', kind: 'pdf', h: 'Fayl', state: 'published', upload: { size: 500 } };
  await expect(act(admin, body)).rejects.toMatchObject({ status: 409 });
  await expect(act(admin, { ...body, rights: 'link' })).rejects.toMatchObject({ status: 409 });
  const id = await book();
  await expect(bookChunk(ali, id, 0, no, { download: true })).rejects.toMatchObject({
    status: 403,
  });
  // PowerPoint sayt ichida ochilmaydi — faqat yuklab olish ruxsati bilan beriladi
  const slides = await book(
    { kind: 'slides', h: 'Slayd', upload: { size: PPTX.length, type: 'pptx' } },
    PPTX,
  );
  await expect(bookChunk(ali, slides, 0, no)).rejects.toMatchObject({ status: 403 });
  const cur = await one(slides);
  await act(admin, {
    op: 'edit',
    id: slides,
    v: cur.v,
    kind: 'slides',
    h: 'Slayd',
    rights: 'open',
    note: 'CC BY 4.0',
    dl: true,
  });
  expect((await bookChunk(ali, slides, 0, no, { download: true })).bytes.equals(PPTX)).toBe(true);
  const card = (await readLibrary(false)).find((x) => x.id === slides)!;
  expect(card).toMatchObject({ dl: true, rights: 'open', file: { type: 'pptx' } });
  // ichki izoh talabaga chiqmaydi
  expect(JSON.stringify(card)).not.toContain('CC BY');
  // eski sayt versiyasi tanimaydigan yozuv yopiq tur bilan saqlanadi
  expect((await siteGet<{ kind: string }>('library/' + slides))!.kind).toBe('~slides');
});

it('the server checks the real content, type and size', async () => {
  // nomi pptx, ichi PDF — va aksincha
  const fake = await act(admin, {
    op: 'add',
    kind: 'slides',
    h: 'Soxta',
    rights: 'own',
    upload: { size: PDF.length, type: 'pptx' },
  });
  await expect(saveBookChunk(admin, fake.id!, 0, PDF, fake.up)).rejects.toMatchObject({
    status: 400,
  });
  const docx = office({ '[Content_Types].xml': '<Types/>', 'word/document.xml': '<w/>' });
  const wrong = await act(admin, {
    op: 'add',
    kind: 'slides',
    h: 'Boshqa tur',
    rights: 'own',
    upload: { size: docx.length, type: 'pptx' },
  });
  await expect(send(wrong.id!, docx, wrong.up)).rejects.toMatchObject({ code: 'FILE_REJECTED' });
  await expect(
    saveBookChunk(admin, fake.id!, 0, PPTX.subarray(0, 50), fake.up),
  ).rejects.toMatchObject({ status: 400 });
  // siqilgan oqimdagi tasodifiy «/JS» — xato emas; obyektlar oqimidagi haqiqiy skript — rad
  const pdf = (body: Buffer | string) =>
    Buffer.concat([
      Buffer.from('%PDF-1.7\n'),
      Buffer.from(body as Buffer),
      Buffer.from('\n%%EOF\n'),
    ]);
  const stream = (dict: string, data: Buffer) =>
    Buffer.concat([
      Buffer.from(`1 0 obj << ${dict} /Length ${data.length} >>\nstream\n`),
      data,
      Buffer.from('\nendstream endobj'),
    ]);
  expect(inspectFile(pdf(stream('/Type /XObject', Buffer.from('x/JS /AA y')))).ext).toBe('pdf');
  const hidden = deflateSync(Buffer.from('5 0 << /S /JavaScript /JS (app.alert(1)) >>'));
  expect(() => inspectFile(pdf(stream('/Type /ObjStm /Filter /FlateDecode', hidden)))).toThrow(
    FileRejected,
  );
  expect(() => inspectFile(pdf('1 0 obj << /S /J#61vaScript >> endobj'))).toThrow(FileRejected);
  // bo'laklab tekshirishda belgi ikki bo'lak orasida qolib ketmaydi
  const text = pdf('1 0 obj << /S /Launch /F (cmd.exe) >> endobj');
  for (let cut = 12; cut < text.length; cut += 7) {
    const scan = new PdfScan();
    expect(() => {
      scan.push(text.subarray(0, cut));
      scan.push(text.subarray(cut));
      scan.end();
    }).toThrow(FileRejected);
  }
  // oxirigacha yuklanmagan PDF
  expect(() => inspectFile(PDF.subarray(0, PDF.length - 60))).toThrow(FileRejected);
});

it('course and topic must exist; outdated materials are found and appear in «Bugungi ishlar»', async () => {
  await expect(add({ course: 'yoq-kurs' })).rejects.toMatchObject({ status: 404 });
  await expect(add({ lesson: 'swot' })).rejects.toMatchObject({ status: 400 });
  await expect(add({ access: 'course' })).rejects.toMatchObject({ status: 400 });
  const due = (await add({ h: 'Qonun matni', state: 'published', reviewBy: '2026-12-20' })).id!;
  const fresh = (await add({ h: 'Yangi maqola', state: 'published', reviewBy: '2027-05-01' })).id!;
  const old = (await add({ h: 'Eski manba', state: 'published' }, admin, NOW - 400 * 86400_000))
    .id!;
  const wait = (await add({ h: 'Tekshirilsin', state: 'review' }, librarian)).id!;
  expect((await one(due)).flags).toEqual(['due']);
  expect((await one(old)).flags).toEqual(['old']);
  expect((await one(fresh)).flags).toEqual([]);

  const tasks = (await tasksView(librarian, NOW)).tasks.filter((t) => t.section === 'library');
  expect(tasks.map((t) => t.key).sort()).toEqual(['l:' + due, 'l:' + old, 'l:' + wait].sort());
  expect(tasks.find((t) => t.key === 'l:' + wait)).toMatchObject({
    tag: 'review',
    next: 'approve',
  });
  // moderator faqat tasdiq kutayotganini oladi
  expect(
    (await tasksView(moderator, NOW)).tasks
      .filter((t) => t.section === 'library')
      .map((t) => t.key),
  ).toEqual(['l:' + wait]);

  await act(librarian, {
    op: 'checked',
    items: [
      { id: due, v: 1 },
      { id: old, v: 1 },
    ],
    reviewBy: '2027-12-20',
  });
  expect((await one(due)).flags).toEqual([]);
  expect((await one(old)).flags).toEqual([]);
});

it('catalog books can be edited and archived without losing their address', async () => {
  const id = 'popular-garov';
  const cur = await one(id);
  await act(admin, { op: 'state', items: [{ id, v: cur.v }], to: 'archived' });
  expect((await readLibrary(false)).some((x) => x.id === id)).toBe(false);
  const next = await one(id);
  expect(next).toMatchObject({ state: 'archived', h: cur.h, link: cur.link, popular: true });
  await act(admin, { op: 'state', items: [{ id, v: next.v }], to: 'published' });
  expect((await readLibrary(false)).some((x) => x.id === id)).toBe(true);
});
