import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Actor } from '../lib/types';
import {
  TILES,
  bucketOf,
  countOf,
  dateDue,
  dayStart,
  matches,
  pageOf,
  pickTasks,
  tileValue,
  topTask,
  type Task,
} from '../lib/admin/tasks';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteUpdate } from '../lib/server/site-content';
import { setLearnConfig } from '../lib/server/learn-config';
import { staffAct } from '../lib/server/admin/duties';
import { SOURCES, tasksAct, tasksView } from '../lib/server/admin/tasks';
import { askAct } from '../lib/server/lesson-questions';
import { supportAct } from '../lib/server/support';
import { accessCourses } from '../lib/server/course-access';
import { staffActivity } from '../lib/server/staff-activity';

/* ✅ 10-4: «Bugungi ishlar» — toifalar, sonlar va ro'yxat mosligi, takrorsizlik, ruxsat, ikki xodim, xato manba. */
const NOW = Date.UTC(2026, 11, 22, 9, 0); // Toshkentda 14:00
const H = 3600_000;
const DAY = 24 * H;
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
const admin2 = who('admin-2', 'admin');
const teacher = who('teacher-1', 'teacher');
const helper = who('helper-1');
const librarian = who('lib-1');
const ali = who('legacy_ali', 'student', { classId: 'AP-223' });
const vali = who('legacy_vali', 'student', { classId: 'AP-223' });
let repo: MemoryRepository;
beforeEach(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  resetSiteMemory();
  (globalThis as { __sqSupport?: Map<string, unknown> }).__sqSupport?.clear();
  repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  await repo.transaction(async (tx) => {
    for (const u of [chief, admin2, teacher, helper, librarian, ali, vali]) {
      const { owner, ...row } = u;
      void owner;
      tx.set('users', u.id, row);
    }
    tx.set('classes', 'AP-223', { id: 'AP-223', teacherId: teacher.id });
  });
  await staffAct(chief, { op: 'duties', uid: helper.id, duties: ['support'], v: 0 }, NOW);
  await staffAct(chief, { op: 'duties', uid: librarian.id, duties: ['library'], v: 0 }, NOW);
  await setLearnConfig(chief, { part: 'ask', mode: 'all' }, NOW);
});
afterEach(() => {
  vi.restoreAllMocks();
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});
const task = (p: Partial<Task>): Task => ({
  key: 'm:x',
  section: 'manual',
  title: 'Ish',
  at: NOW - H,
  status: 'Ochiq',
  next: 'done',
  v: 0,
  ...p,
});
const ask = async (a: Actor, rid: string, at = NOW) =>
  (await askAct(a, { op: 'ask', lesson: 'm1', text: 'Savolim bor', rid }, at)).item;
const add = (a: Actor, p: object = {}, at = NOW) =>
  tasksAct(
    a,
    {
      op: 'add',
      rid: 'draft00001',
      title: 'Hisobot tayyorlash',
      section: 'manual',
      due: null,
      urgent: false,
      who: '',
      ...p,
    },
    at,
  );

it('har bir ish bitta toifada; muddatsiz ish hech qachon kechikkan emas; kun — Toshkent bo‘yicha', () => {
  expect(bucketOf(task({ at: NOW - 100 * DAY }), NOW)).toBe('today');
  expect(bucketOf(task({ due: NOW - 1 }), NOW)).toBe('overdue');
  expect(bucketOf(task({ due: NOW + 2 * H }), NOW)).toBe('today');
  expect(bucketOf(task({ due: NOW + 2 * DAY }), NOW)).toBe('planned');
  expect(bucketOf(task({ urgent: 'x' }), NOW)).toBe('urgent');
  expect(bucketOf(task({ due: NOW - 1, snooze: NOW + DAY }), NOW)).toBe('planned');
  expect(bucketOf(task({ due: NOW - 1, doneAt: NOW }), NOW)).toBe('done');
  // UTC bo'yicha hali 22-dekabr 20:00, Toshkentda esa 23-dekabr 01:00
  const night = Date.UTC(2026, 11, 22, 20, 0);
  expect(new Date(dayStart(night)).toISOString()).toBe('2026-12-22T19:00:00.000Z');
  expect(bucketOf(task({ due: dateDue('2026-12-22') }), night)).toBe('overdue');
  expect(bucketOf(task({ due: dateDue('2026-12-23') }), night)).toBe('today');
  expect(dateDue('22.12.2026')).toBeUndefined();
});

it('kartadagi son — bosilganda ochiladigan ro‘yxat uzunligi; olinmagan manba 0 emas', () => {
  const tasks = [
    task({ key: 'a', tag: 'unanswered', section: 'questions' }),
    task({ key: 'b', tag: 'unanswered', section: 'questions', doneAt: NOW }),
    task({ key: 'c', tag: 'unanswered', section: 'questions', snooze: NOW + DAY }),
    task({ key: 'd', tag: 'review', section: 'library' }),
    task({ key: 'e', due: NOW - H }),
    task({ key: 'f', urgent: 'x' }),
  ];
  for (const t of TILES)
    expect(countOf(tasks, t, NOW)).toBe(pickTasks(tasks, { list: t }, '', NOW).length);
  expect(countOf(tasks, 'unanswered', NOW)).toBe(2);
  expect(tileValue(tasks, 'files', [], NOW)).toEqual({ n: 0, partial: false });
  expect(tileValue(tasks, 'files', ['files'], NOW)).toEqual({ n: null, partial: false });
  expect(tileValue(tasks, 'overdue', ['orders'], NOW)).toEqual({ n: 1, partial: true });
  expect(tileValue([], 'today', ['orders'], NOW).n).toBeNull();
  expect(topTask(tasks, NOW)?.key).toBe('f');
  // har bir ish aynan bitta toifada
  for (const t of tasks)
    expect(
      (['urgent', 'overdue', 'today', 'planned', 'done'] as const).filter((b) =>
        matches(t, b, NOW),
      ),
    ).toHaveLength(1);
});

it('qidiruv, filtr, saralash va sahifalash', () => {
  const tasks = Array.from({ length: 32 }, (_, i) =>
    task({
      key: 'k' + i,
      title: i % 2 ? 'O‘quv rejasi ' + i : 'Boshqa ' + i,
      at: NOW - i * H,
      ...(i === 3 ? { due: NOW + H } : {}),
      ...(i < 4 ? { who: 'me', whoName: 'Men' } : {}),
    }),
  );
  expect(pickTasks(tasks, { list: 'open', q: "o'quv" }, '', NOW)).toHaveLength(16);
  expect(pickTasks(tasks, { list: 'open', who: 'me' }, 'me', NOW)).toHaveLength(4);
  expect(pickTasks(tasks, { list: 'open', who: 'none' }, 'me', NOW)).toHaveLength(28);
  expect(pickTasks(tasks, { list: 'open', sort: 'due' }, '', NOW)[0].key).toBe('k3');
  expect(pickTasks(tasks, { list: 'open', sort: 'new' }, '', NOW)[0].key).toBe('k0');
  expect(pickTasks(tasks, { list: 'open' }, '', NOW)[1].key).toBe('k31'); // eng ko'p kutgani
  expect(pageOf(tasks, 3)).toMatchObject({ page: 3, pages: 3, total: 32 });
  expect(pageOf(tasks, 99).items).toHaveLength(2);
});

it('bitta savol — bitta ish: uchta xabar yozilsa ham; to‘lovli so‘rov ham ikki marta chiqmaydi', async () => {
  const q = await ask(ali, 'draft00001');
  for (const k of ['follow0001', 'follow0002'])
    await askAct(ali, { op: 'reply', ref: q.ref, text: 'Yana savol', k }, NOW + 1);
  let v = await tasksView(chief, NOW + 2);
  expect(v.tasks.filter((t) => t.key === 'q:' + q.ref)).toHaveLength(1);
  expect(countOf(v.tasks, 'unanswered', NOW + 2)).toBe(1);
  expect(v.failed).toEqual([]);
  // kurs so'rovi va uning to'lovi — bitta hodisa
  const paid = accessCourses.find((c) => c.paid)!.id;
  await siteUpdate({
    [`courseRequests_${paid}/legacy_vali`]: {
      uid: vali.id,
      name: vali.name,
      at: NOW,
      payment: { id: 'a'.repeat(32), price: '50 000' },
    },
  });
  v = await tasksView(chief, NOW + 2);
  const c = v.tasks.filter((t) => t.key === `c:${paid}:${vali.id}`);
  expect(c).toHaveLength(1);
  expect(c[0]).toMatchObject({ next: 'approve', href: '#admin/payments' });
  expect(new Set(v.tasks.map((t) => t.key)).size).toBe(v.tasks.length);
  // javob berilgach — «Bajarilgan»
  await askAct(teacher, { op: 'reply', ref: q.ref, text: 'Javob', k: 'answer0001' }, NOW + 3);
  v = await tasksView(chief, NOW + 4);
  expect(
    bucketOf(
      v.tasks.find((t) => t.key === 'q:' + q.ref)!,
      NOW + 4,
    ),
  ).toBe('done');
});

it('48 soatdan ko‘p kutgan savol — shoshilinch, lekin «muddati o‘tgan» emas', async () => {
  const q = await ask(ali, 'draft00001', NOW - 3 * DAY);
  const t = (await tasksView(chief, NOW)).tasks.find((x) => x.key === 'q:' + q.ref)!;
  expect(t.urgent).toContain('3 kundan');
  expect(bucketOf(t, NOW)).toBe('urgent');
});

it('har kim faqat o‘z bo‘limini ko‘radi; talaba — hech narsani', async () => {
  const q = await ask(ali, 'draft00001'); // guruh o'qituvchisiga
  await ask(vali, 'draft00002');
  await supportAct(ali, 'send', { text: 'Yordam kerak' }, NOW);
  await add(chief, { who: helper.id });
  await add(chief, { rid: 'draft00002', title: 'Maxfiy reja' });
  const keys = async (a: Actor) => (await tasksView(a, NOW + 1)).tasks;
  await expect(tasksView(ali, NOW)).rejects.toMatchObject({ status: 403 });
  expect((await keys(teacher)).filter((t) => t.section === 'questions')).toHaveLength(2);
  const h = await keys(helper);
  expect(h.map((t) => t.section).sort()).toEqual(['manual', 'messages']); // guruh savollari o'qituvchida
  const l = await tasksView(librarian, NOW + 1);
  expect(l.sections).toEqual(['reports', 'library', 'files', 'manual']);
  expect(l.tasks).toEqual([]);
  expect(JSON.stringify([h, l.tasks, await keys(teacher)])).not.toContain('Maxfiy reja');
  // ko'rinmaydigan ish ustida amal ham bajarilmaydi
  await expect(
    tasksAct(
      librarian,
      { op: 'later', items: [{ key: 'q:' + q.ref, v: 0 }], until: NOW + 2 * DAY },
      NOW,
    ),
  ).rejects.toMatchObject({ status: 404 });
});

it('biriktirish: savol yozishmada, boshqasi vazifada; vakolati yo‘q xodimga berilmaydi', async () => {
  const q = await ask(ali, 'draft00001');
  await supportAct(ali, 'send', { text: 'Yordam kerak' }, NOW);
  const s = 's:legacy_ali';
  let v = await tasksAct(
    chief,
    { op: 'assign', items: [{ key: 'q:' + q.ref, v: 0, was: teacher.id }], to: helper.id },
    NOW,
  );
  expect(v.tasks.find((t) => t.key === 'q:' + q.ref)).toMatchObject({ who: helper.id });
  await expect(
    tasksAct(chief, { op: 'assign', items: [{ key: s, v: 0 }], to: librarian.id }, NOW),
  ).rejects.toMatchObject({ status: 409 });
  v = await tasksAct(chief, { op: 'assign', items: [{ key: s, v: 0 }], to: helper.id }, NOW);
  const t = v.tasks.find((x) => x.key === s)!;
  expect(t).toMatchObject({ who: helper.id, whoName: helper.name, v: 1 });
  // ikkinchi administrator eski holat bilan — birinchisining ishi yo'qolmaydi
  await expect(
    tasksAct(admin2, { op: 'assign', items: [{ key: s, v: 0 }], to: teacher.id }, NOW + 1),
  ).rejects.toMatchObject({ status: 409, code: 'STALE' });
  expect((await tasksView(admin2, NOW)).tasks.find((x) => x.key === s)!.who).toBe(helper.id);
});

it('bir vaqtda ikki administrator — bittasi yoziladi, ikkinchisi 409 oladi', async () => {
  const v = await add(chief);
  const key = v.tasks.find((t) => t.manual)!.key;
  const edit = (title: string) => ({
    op: 'edit',
    key,
    v: 1,
    title,
    section: 'manual',
    due: null,
    urgent: false,
    who: '',
  });
  const r = await Promise.allSettled([
    tasksAct(chief, edit('Birinchi nom'), NOW),
    tasksAct(admin2, edit('Ikkinchi nom'), NOW),
  ]);
  expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
  expect((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason.code).toBe(
    'STALE',
  );
});

it('«Bajarildi» yangi xabar kelsa qayta ochiladi; keyinga rejalash va ommaviy amal', async () => {
  await supportAct(ali, 'send', { text: 'Rahmat' }, NOW);
  await supportAct(vali, 'send', { text: 'Savol' }, NOW);
  const [a, b] = ['s:legacy_ali', 's:legacy_vali'];
  let v = await tasksAct(
    chief,
    {
      op: 'done',
      items: [
        { key: a, v: 0 },
        { key: b, v: 0 },
        { key: 's:yoq', v: 0 },
      ],
    },
    NOW + 1,
  );
  expect(v.skipped).toEqual([{ key: 's:yoq', error: expect.stringContaining('topilmadi') }]);
  expect(countOf(v.tasks, 'unanswered', NOW + 1)).toBe(0);
  expect(countOf(v.tasks, 'done', NOW + 1)).toBe(2);
  await supportAct(ali, 'send', { text: 'Yana bir savol' }, NOW + H);
  v = await tasksView(chief, NOW + H + 1);
  expect(countOf(v.tasks, 'unanswered', NOW + H + 1)).toBe(1);

  const t = v.tasks.find((x) => x.key === a)!;
  const until = NOW + 2 * DAY;
  v = await tasksAct(chief, { op: 'later', items: [{ key: a, v: t.v }], until }, NOW + H + 2);
  expect(countOf(v.tasks, 'planned', NOW + H + 2)).toBe(1);
  expect(
    bucketOf(
      v.tasks.find((x) => x.key === a)!,
      until,
    ),
  ).toBe('today');
  await expect(
    tasksAct(chief, { op: 'later', items: [{ key: a, v: t.v + 1 }], until: NOW }, NOW + H + 3),
  ).rejects.toMatchObject({ status: 400 });
});

it('avtomatik savolni «Bajarildi» bilan yashirib bo‘lmaydi; yaratish takrorlanmaydi; jurnalda matn yo‘q', async () => {
  const q = await ask(ali, 'draft00001');
  await expect(
    tasksAct(chief, { op: 'done', items: [{ key: 'q:' + q.ref, v: 0 }] }, NOW),
  ).rejects.toMatchObject({ status: 409 });
  await add(chief, { title: 'SHAXSIY reja', text: 'Yashirin izoh' });
  const v = await add(chief, { title: 'SHAXSIY reja', text: 'Yashirin izoh' }); // qayta yuborildi
  expect(v.tasks.filter((t) => t.manual)).toHaveLength(1);
  const log = JSON.stringify(await staffActivity(chief));
  expect(log).toContain('task:add');
  expect(log).not.toContain('SHAXSIY');
  expect(log).not.toContain('Yashirin');
  // o'qituvchi boshqaga vazifa yozolmaydi, begona vazifani o'chira olmaydi
  await expect(add(teacher, { who: chief.id })).rejects.toMatchObject({ status: 403 });
  const key = v.tasks.find((t) => t.manual)!.key;
  await expect(tasksAct(teacher, { op: 'remove', key, v: 1 }, NOW)).rejects.toMatchObject({
    status: 404,
  });
});

it('bitta manba yiqilsa qolgan bo‘limlar ishlaydi va yiqilgani «olinmadi» deb qaytadi', async () => {
  const q = await ask(ali, 'draft00001');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const s = SOURCES.find((x) => x.sections.includes('payments'))!;
  vi.spyOn(s, 'load').mockRejectedValue(new Error('baza javob bermadi'));
  const v = await tasksView(chief, NOW);
  expect(v.failed).toEqual(['payments']);
  expect(v.tasks.some((t) => t.key === 'q:' + q.ref)).toBe(true);
  expect(tileValue(v.tasks, 'overdue', v.failed, NOW).n).toBeNull();
});
