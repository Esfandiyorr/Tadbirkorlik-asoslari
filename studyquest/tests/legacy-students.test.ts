import { beforeEach, expect, it, vi } from 'vitest';
import {
  cleanStudent,
  legacyStudents,
  resetLegacyStudentsCache,
  studentPath,
} from '@/lib/server/legacy-students';

/* 🔐 Eski sahifalar talabalar ro'yxatini sayt serveridan oladi: email, PIN izi, obunalar va begona maydonlar yo'q. */
const DATA: Record<string, any> = {
  s1: {
    id: 's1',
    name: 'Ali',
    surname: 'Valiyev',
    group: 'AP-223',
    status: 'ok',
    total: 12,
    pwSalt: 'abc',
    authVersion: 2,
    email: 'ali@example.com',
    pk: 'secret-key',
    push: { d1: { e: 'https://push.example/x', p: 'p', a: 'a' } },
    prog: { m1: { sl: { 1: 1 } } },
    xw: { m2: { n: 3 } },
    stolen: { card: '4111 1111 1111 1111', login: 'victim@example.com', password: 'x' },
    note: 'y'.repeat(10),
  },
  junk: { card: '4111', password: 'x' },
  'bad.id': { name: 'X', surname: 'Y' },
};
const read = (path: string) => {
  const v = path.split('/').reduce((o: any, k) => (o == null ? o : o[k]), { students: DATA });
  return Promise.resolve(v === undefined ? null : structuredClone(v));
};
beforeEach(() => resetLegacyStudentsCache());

it('keeps only known student fields and never returns private ones', () => {
  const c = cleanStudent(DATA.s1)!;
  expect(c).toMatchObject({ id: 's1', name: 'Ali', group: 'AP-223', pwSalt: 'abc', total: 12 });
  expect(c.prog).toEqual({ m1: { sl: { 1: 1 } } });
  for (const k of ['email', 'pk', 'push', 'stolen', 'note']) expect(c).not.toHaveProperty(k);
  expect(cleanStudent(DATA.junk)).toBeNull();
  expect(cleanStudent({ name: 'A', av: 'z'.repeat(5000) })).toEqual({ name: 'A' });
});

it('answers like the database: list, shallow probe, one record and one field', async () => {
  const list = (await legacyStudents('students', false, read)).body as Record<string, any>;
  expect(Object.keys(list)).toEqual(['s1']);
  expect(list.s1.email).toBeUndefined();
  expect((await legacyStudents('students', true, read)).body).toEqual({ s1: true });
  expect((await legacyStudents('students/s1', false, read)).body).toMatchObject({ name: 'Ali' });
  expect((await legacyStudents('students/s1/status', false, read)).body).toBe('ok');
  expect((await legacyStudents('students/s1/xw/m2', false, read)).body).toEqual({ n: 3 });
  // maxfiy va begona maydonlar, mavjud bo'lmagan yozuv — null
  for (const p of ['students/s1/email', 'students/s1/pk', 'students/s1/push', 'students/s1/stolen'])
    expect((await legacyStudents(p, false, read)).body).toBeNull();
  expect((await legacyStudents('students/junk', false, read)).body).toBeNull();
  expect((await legacyStudents('students/nobody', false, read)).body).toBeNull();
});

it('refuses other sections and malformed paths', async () => {
  for (const p of [
    'priv',
    'keys/s1',
    'students/../priv',
    'students/a.b',
    '',
    'students/s1/' + 'x/'.repeat(9),
  ])
    expect((await legacyStudents(p, false, read)).status).toBe(400);
  expect(studentPath('/students/s1/')).toEqual(['s1']);
});

it('caches the whole list for a few seconds', async () => {
  const spy = vi.fn(read);
  await legacyStudents('students', false, spy, 1000);
  await legacyStudents('students', true, spy, 5000);
  expect(spy).toHaveBeenCalledTimes(1);
  await legacyStudents('students', false, spy, 30000);
  expect(spy).toHaveBeenCalledTimes(2);
});
