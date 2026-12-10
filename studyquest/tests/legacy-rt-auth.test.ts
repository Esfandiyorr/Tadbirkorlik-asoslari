import { expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

/* 🔐 Eski sahifalar (iframe) arena so'roviga ota sahifadagi kalitni qo'shadi (scripts/legacy-rt-auth.js). */
const src = fs.readFileSync(path.resolve(__dirname, '../scripts/legacy-rt-auth.js'), 'utf8');
function frame(token: string | Error | null) {
  const send = vi.fn(async (u: string) => u);
  const parent: Record<string, unknown> = {};
  if (token !== null)
    parent.__sqRtAuth = () =>
      token instanceof Error ? Promise.reject(token) : Promise.resolve(token);
  const win: Record<string, unknown> = { fetch: send, parent };
  win.window = win;
  vm.runInNewContext(src, win);
  return { fetch: win.fetch as (u: unknown, o?: unknown) => Promise<string>, send };
}
const DB = 'https://tadbirkorlik-asoslari-default-rtdb.asia-southeast1.firebasedatabase.app';

it('adds the platform key only to arena requests of the original database', async () => {
  const f = frame('tok/1');
  expect(await f.fetch(DB + '/arena.json?shallow=true')).toBe(
    DB + '/arena.json?shallow=true&auth=tok%2F1',
  );
  expect(await f.fetch(DB + '/arena/rooms/ABCD.json', { method: 'PUT' })).toBe(
    DB + '/arena/rooms/ABCD.json?auth=tok%2F1',
  );
  expect(f.send).toHaveBeenLastCalledWith(DB + '/arena/rooms/ABCD.json?auth=tok%2F1', {
    method: 'PUT',
  });
  // talaba kaliti bilan ketayotgan so'rov, boshqa bo'limlar va boshqa saytlar o'zgarmaydi
  expect(await f.fetch(DB + '/arena/on/x.json?auth=other')).toBe(
    DB + '/arena/on/x.json?auth=other',
  );
  expect(await f.fetch(DB + '/students/x.json', { method: 'PATCH' })).toBe(DB + '/students/x.json');
  expect(await f.fetch(DB + '/arenaX/x.json')).toBe(DB + '/arenaX/x.json');
  expect(await f.fetch('https://example.com/arena/x.json')).toBe(
    'https://example.com/arena/x.json',
  );
});

it('sends the request unchanged when there is no key (demo) or the key cannot be fetched', async () => {
  expect(await frame('').fetch(DB + '/arena/on/x.json')).toBe(DB + '/arena/on/x.json');
  expect(await frame(new Error('offline')).fetch(DB + '/arena/on/x.json')).toBe(
    DB + '/arena/on/x.json',
  );
  // platformadan tashqarida (ota sahifada kalit yo'q) arena so'roviga kalit qo'shilmaydi
  expect(await frame(null).fetch(DB + '/arena/on/x.json')).toBe(DB + '/arena/on/x.json');
});

it('reads the student list through the site server, writes still go to the database', async () => {
  const f = frame('tok');
  // ro'yxat, bitta yozuv va uning maydoni — /api/legacy-db (talaba kaliti URL dan olib tashlanadi)
  expect(await f.fetch(DB + '/students.json')).toBe('/api/legacy-db?p=students');
  expect(await f.fetch(DB + '/students.json?shallow=true')).toBe(
    '/api/legacy-db?p=students&shallow=1',
  );
  expect(await f.fetch(DB + '/students/s_1.json?auth=abc')).toBe('/api/legacy-db?p=students%2Fs_1');
  expect(await f.fetch(DB + '/students/s%201/status.json', { method: 'GET' })).toBe(
    '/api/legacy-db?p=students%2Fs%201%2Fstatus',
  );
  expect(f.send).toHaveBeenLastCalledWith('/api/legacy-db?p=students%2Fs%201%2Fstatus', {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  // yozish, boshqa bo'limlar va o'xshash nomlar — o'zgarmaydi
  for (const [u, o] of [
    [DB + '/students/s_1.json', { method: 'PUT' }],
    [DB + '/students/s_1/av.json', { method: 'DELETE' }],
    [DB + '/studentsX.json', undefined],
    [DB + '/priv/s_1.json', undefined],
    ['https://example.com/students.json', undefined],
  ] as const)
    expect(await f.fetch(u, o)).toBe(u);
});
