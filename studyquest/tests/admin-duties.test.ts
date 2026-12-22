import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteGet } from '../lib/server/site-content';
import { editRecord } from '../lib/server/admin/records';
import {
  dutiesOf,
  isChief,
  requireDuty,
  staffAct,
  staffPeople,
  staffScope,
  staffView,
} from '../lib/server/admin/duties';
import { JOURNAL_KEPT, journal, journalPlatform } from '../lib/server/admin/journal';
import { staffActivity } from '../lib/server/staff-activity';
import { moduleOff } from '../lib/server/admin/gate';
import { sectionsFor } from '../lib/admin/duties';
import { Platform } from '../lib/server/platform';

/* 🧑‍💼 10-2: vakolatlar, jurnal va parallel tahrirdan himoya. */
const who = (id: string, role = 'student', extra: Partial<Actor> = {}) =>
  ({
    id,
    uid: id,
    role,
    name: id + ' ismi',
    classId: '',
    learnerType: 'university',
    ...extra,
  }) as Actor;
const chief = who('boss', 'admin', { owner: true });
const admin = who('admin-2', 'admin');
const teacher = who('teacher-1', 'teacher');
const helper = who('helper-1');
let repo: MemoryRepository;
beforeEach(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  resetSiteMemory();
  repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  for (const u of [chief, admin, teacher, helper])
    await repo.transaction(async (tx) => {
      const { owner, ...row } = u;
      void owner;
      tx.set('users', u.id, row);
    });
});
afterEach(() => {
  delete process.env.UNISTAY_MODULES;
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});
const give = (uid: string, duties: string[], v = 0, by = chief) =>
  staffAct(by, { op: 'duties', uid, duties, v });

it('vakolatni faqat bosh administrator beradi; olinsa — darhol yopiladi', async () => {
  expect(await isChief(chief)).toBe(true);
  expect(await isChief(admin)).toBe(false);
  await expect(give(helper.id, ['library'], 0, admin)).rejects.toMatchObject({ status: 403 });
  await expect(give(helper.id, ['library'], 0, teacher)).rejects.toMatchObject({ status: 403 });
  await expect(requireDuty(helper, 'library')).rejects.toMatchObject({ status: 403 });
  await give(helper.id, ['library']);
  expect(await dutiesOf(helper)).toEqual(['library']);
  await requireDuty(helper, 'library');
  await expect(requireDuty(helper, 'executor', 'support')).rejects.toMatchObject({ status: 403 });
  await give(helper.id, [], 1);
  expect(await dutiesOf(helper)).toEqual([]);
  await expect(requireDuty(helper, 'library')).rejects.toMatchObject({ status: 403 });
  // administratorga alohida vakolat berilmaydi, yo'q hisobga ham
  await expect(give(admin.id, ['library'])).rejects.toMatchObject({ status: 409 });
  await expect(give('yoq', ['library'])).rejects.toMatchObject({ status: 404 });
});

it('har kim faqat o‘z bo‘limlarini ko‘radi', async () => {
  expect(sectionsFor('admin', [])).toContain('system');
  expect(sectionsFor('teacher', [])).not.toContain('orders');
  expect(sectionsFor('teacher', [])).not.toContain('payments');
  expect(sectionsFor('student', ['executor'])).toEqual(['orders', 'manual']);
  expect(sectionsFor('student', ['library'])).not.toContain('questions');
  expect(sectionsFor('student', [])).toEqual([]);
  await expect(staffScope(helper)).rejects.toMatchObject({ status: 403 });
  await give(helper.id, ['executor']);
  expect((await staffScope(helper)).sections).toEqual(['orders', 'manual']);
});

it('xodimlar ro‘yxati faqat administratorga; qidiruv — faqat bosh administratorga', async () => {
  await expect(staffView(teacher)).rejects.toMatchObject({ status: 403 });
  await expect(staffView(helper)).rejects.toMatchObject({ status: 403 });
  expect(
    (await staffView(admin)).people
      .map((p) => p.id)
      .filter((id) => !id.startsWith('demo-'))
      .sort(),
  ).toEqual(['admin-2', 'boss', 'teacher-1']);
  await expect(staffView(admin, 'helper')).rejects.toMatchObject({ status: 403 });
  expect((await staffView(chief, 'helper')).found?.map((p) => p.id)).toEqual(['helper-1']);
  await give(helper.id, ['support']);
  expect((await staffPeople()).find((p) => p.id === helper.id)).toMatchObject({
    duties: ['support'],
    v: 1,
  });
});

it('ikki administrator: eski versiya ustiga yozilmaydi, birinchisining ishi qoladi', async () => {
  await give(helper.id, ['library']); // v = 1
  // ikkalasi ham v = 1 ni ochgan; birinchisi saqladi
  await give(helper.id, ['library', 'support'], 1);
  await expect(give(helper.id, ['executor'], 1)).rejects.toMatchObject({
    status: 409,
    code: 'STALE',
  });
  expect(await dutiesOf(helper)).toEqual(['library', 'support']);
  // bir vaqtda kelgan ikki yozuvdan aniq bittasi o'tadi
  const both = await Promise.allSettled([
    give(helper.id, ['moderator'], 2),
    give(helper.id, ['executor'], 2),
  ]);
  expect(both.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  // versiyasiz yozuvda ham maydonlar yo'qolmaydi: o'zgarish joriy holat ustida bajariladi
  await Promise.all(
    [1, 2, 3].map((n) =>
      editRecord<{ v: number; [k: string]: number }>('sinov/x', undefined, (cur) => ({
        ...(cur || { v: 0 }),
        ['k' + n]: n,
      })),
    ),
  );
  expect(await siteGet('sinov/x')).toEqual({ k1: 1, k2: 2, k3: 3, v: 3 });
});

it('administrator rolini faqat bosh administrator beradi yoki oladi', async () => {
  const service = new Platform(repo);
  await expect(
    service.act(admin, 'role', { userId: teacher.id, role: 'admin' }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    service.act(admin, 'role', { userId: 'boss', role: 'student' }),
  ).rejects.toMatchObject({ status: 403 });
  // oddiy administrator o'qituvchi rolini bera oladi
  await service.act(admin, 'role', { userId: helper.id, role: 'teacher' });
  await service.act(chief, 'role', { userId: teacher.id, role: 'admin' });
  expect((await repo.get('users', teacher.id))?.role).toBe('admin');
});

it('jurnal: kim, qachon, nima — lekin parol, matn va aloqa ma’lumoti yozilmaydi', async () => {
  await give(helper.id, ['library']);
  await journalPlatform(admin, 'siteText', { op: 'set', key: 't12', n: 'Maxfiy matn', o: 'Eski' });
  await journalPlatform(admin, 'legacyResetPassword', { id: 'ali', password: 'juda-maxfiy' });
  await journalPlatform(admin, 'news', { op: 'add', id: 'Ali Valiyev 998901234567', h: 'x' });
  await journalPlatform(admin, 'role', { userId: 'helper-1', role: 'teacher' });
  // o'qish amallari va talaba amallari jurnalga tushmaydi
  await journalPlatform(admin, 'libraryProgress', { id: 'b1' });
  await journalPlatform(helper, 'news', { op: 'add' });
  const rows = await staffActivity(admin, JOURNAL_KEPT);
  expect(rows).toHaveLength(5);
  const text = JSON.stringify(rows);
  for (const secret of ['Maxfiy', 'juda-maxfiy', '998901234567', 'Valiyev'])
    expect(text).not.toContain(secret);
  expect(rows.find((r) => r.action === 'legacyResetPassword')).toMatchObject({
    by: 'admin-2',
    target: 'ali',
    section: 'accounts',
    f: ['password'],
  });
  expect(rows.find((r) => r.action === 'duties')).toMatchObject({
    by: 'boss',
    target: 'helper-1',
    f: ['+library'],
  });
  expect(rows.find((r) => r.action === 'role')?.f).toContain('→teacher');
  // o'qituvchi boshqalarning amalini ko'rmaydi
  expect(await staffActivity(teacher)).toEqual([]);
});

it('jurnal cheksiz o‘smaydi', async () => {
  for (let i = 0; i < JOURNAL_KEPT + 5; i++)
    await journal(admin, 'library', 'x', 'm' + i, [], 1_000_000 + i);
  expect(Object.keys((await siteGet<object>('staffActivity')) || {})).toHaveLength(JOURNAL_KEPT);
});

it('bo‘limni serverdan darhol o‘chirish mumkin', () => {
  expect(moduleOff('staff-duties', '')).toBe(false);
  expect(moduleOff('staff-duties', '-staff-duties')).toBe(true);
});
