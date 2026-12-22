import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Actor } from '../lib/types';
import { bookUrl, manageLibraryItems, readLibrary } from '../lib/server/library';
import { resetSiteMemory } from '../lib/server/site-content';

/* ☁️ Kutubxona kitoblari Cloudflare R2 da: imzolangan havola bilan yuklash va o'qish, tekshiruv, o'chirish.
   R2 o'rniga xotiradagi sinov ombori (fetch almashtiriladi). */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
const R2_ENV = {
  R2_ACCOUNT_ID: 'acc',
  R2_ACCESS_KEY_ID: 'AKIDEXAMPLE',
  R2_SECRET_ACCESS_KEY: 'secret',
  R2_BUCKET: 'books-bucket',
  R2_ENDPOINT: 'https://r2.test',
};
const store = new Map<string, Buffer>();
const calls: string[] = [];
beforeEach(() => {
  resetSiteMemory();
  store.clear();
  calls.length = 0;
  Object.assign(process.env, R2_ENV);
  vi.stubGlobal('fetch', async (input: Request | string, init?: RequestInit) => {
    const req = input instanceof Request ? input : new Request(input, init);
    const u = new URL(req.url);
    calls.push(req.method + ' ' + u.pathname);
    // server so'rovlari imzolangan bo'lishi shart
    expect(req.headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//);
    const b = store.get(u.pathname);
    if (req.method === 'DELETE') {
      store.delete(u.pathname);
      return new Response(null, { status: 204 });
    }
    if (!b) return new Response(null, { status: 404 });
    if (req.method === 'HEAD')
      return new Response(null, { status: 200, headers: { 'content-length': String(b.length) } });
    const m = /bytes=(\d+)-(\d+)/.exec(req.headers.get('range') || '');
    const part = m ? b.subarray(+m[1], +m[2] + 1) : b;
    return new Response(new Uint8Array(part), { status: m ? 206 : 200 });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of Object.keys(R2_ENV)) delete process.env[k];
});
const who = (id: string, role = 'student') =>
  ({ id, uid: id, role, name: 'Ali', classId: '', learnerType: 'university' }) as unknown as Actor;
const admin = who('owner', 'admin');
const ali = who('legacy_ali');
const PDF = readFileSync('tests/fixtures/book.pdf');
const premium = (yes: boolean) => async () => yes;

async function add(size = PDF.length, pro = false) {
  return manageLibraryItems(admin, {
    op: 'add',
    kind: 'book',
    h: 'Katta kitob',
    upload: { size, pages: 3 },
    state: 'published',
    rights: 'permitted',
    ...(pro ? { access: 'premium' } : {}),
  });
}

it('a book goes straight to R2 with a signed upload link and is checked before it appears', async () => {
  const added = await add();
  expect(added.chunks).toBeUndefined();
  const put = new URL(added.put!);
  expect(put.origin + put.pathname).toBe(
    `https://r2.test/books-bucket/books/${added.id}-${added.up}.pdf`,
  );
  expect(put.searchParams.get('X-Amz-Expires')).toBe('3600');
  expect(put.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
  // yuklanmaguncha yakunlanmaydi
  await expect(manageLibraryItems(admin, { op: 'finish', id: added.id! })).rejects.toMatchObject({
    status: 400,
  });
  store.set(put.pathname, PDF);
  await manageLibraryItems(admin, { op: 'finish', id: added.id! });
  const [book] = await readLibrary(false);
  expect(book.file).toMatchObject({ store: 'r2', size: PDF.length, pages: 3 });
  // o'qish havolasi: imzolangan, 2 soat; bir soat ichida bir xil (brauzer keshi ishlaydi)
  const t = Date.UTC(2026, 10, 29, 10, 5);
  const a = await bookUrl(ali, added.id!, premium(false), t);
  const b = await bookUrl(ali, added.id!, premium(false), t + 20 * 60000);
  expect(a.url).toBe(b.url);
  expect(new URL(a.url).searchParams.get('X-Amz-Expires')).toBe('7200');
  expect(a.size).toBe(PDF.length);
  // o'chirilsa — R2 dagi fayl ham
  await manageLibraryItems(admin, { op: 'remove', id: added.id! });
  expect(store.size).toBe(0);
  expect(calls).toContain(`DELETE /books-bucket/books/${added.id}-${added.up}.pdf`);
});

it('a wrong file is rejected and removed from R2; a 💎 book link is only for subscribers', async () => {
  const bad = await add(PDF.length);
  store.set(new URL(bad.put!).pathname, Buffer.from('not a pdf'.padEnd(PDF.length)));
  await expect(manageLibraryItems(admin, { op: 'finish', id: bad.id! })).rejects.toMatchObject({
    status: 400,
  });
  expect(store.size).toBe(0);
  const pro = await add(PDF.length, true);
  store.set(new URL(pro.put!).pathname, PDF);
  await manageLibraryItems(admin, { op: 'finish', id: pro.id! });
  await expect(bookUrl(ali, pro.id!, premium(false))).rejects.toMatchObject({ status: 403 });
  expect((await bookUrl(ali, pro.id!, premium(true))).url).toContain('X-Amz-Signature=');
  // R2 da katta kitob ham bo'ladi (200 MB gacha)
  expect((await add(150 * 1024 * 1024)).put).toBeTruthy();
});

it('without R2 books stay in the site database, at most 40 MB each and 300 MB in total', async () => {
  for (const k of Object.keys(R2_ENV)) delete process.env[k];
  await expect(add(41 * 1024 * 1024)).rejects.toMatchObject({ status: 413 });
  for (let i = 0; i < 7; i++) expect((await add(40 * 1024 * 1024)).chunks).toBe(16);
  await expect(add(30 * 1024 * 1024)).rejects.toMatchObject({
    status: 413,
    message: expect.stringContaining('Cloudflare R2'),
  });
});
