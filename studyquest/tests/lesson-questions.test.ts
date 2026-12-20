import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteGet, siteUpdate } from '../lib/server/site-content';
import { demoOutbox } from '../lib/server/push';
import { learnConfig, learnKilled, partOpenFor, setLearnConfig } from '../lib/server/learn-config';
import {
  askAct,
  askFeed,
  askId,
  askThread,
  askView,
  forgetLessonQuestions,
  keyOf,
} from '../lib/server/lesson-questions';
import { askKey, lessonHref } from '../lib/lesson-questions';
import { MODULES, standaloneApiAllowed } from '../lib/unistay/modules';

/* 💬 08: «Savol berish» — dars ichidan o'qituvchiga murojaat. Bo'lim standart yopiq (pilot va ortga qaytarish),
   kontekst serverda olinadi, yo'naltirish (kurs muallifi → guruh o'qituvchisi → administratorlar), boshqaning
   murojaatiga kirish yo'q, qayta yuborish ikkinchi murojaat ochmaydi, holatlar va «Bugun» ma'lumoti. */
const who = (id: string, role = 'student', name = 'Sinov Talaba', classId = 'AP-223') =>
  ({ id, uid: id, role, name, classId, learnerType: 'university' }) as unknown as Actor;
const admin = who('owner', 'admin', 'Admin', '');
const ali = who('legacy_ali', 'student', 'Ali Sinovov');
const vali = who('legacy_vali', 'student', 'Vali Sinovov');
const other = who('legacy_gani', 'student', 'Gani Sinovov', 'BX-101');
const teacher = who('teacher-1', 'teacher', 'Guruh Ustozi', '');
const stranger = who('teacher-2', 'teacher', 'Boshqa Ustoz', '');
const NOW = Date.UTC(2026, 11, 20, 9, 0);
let repo: MemoryRepository;

beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(async () => {
  resetSiteMemory();
  demoOutbox.length = 0;
  repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  for (const u of [teacher, stranger])
    await repo.transaction(async (tx) => tx.set('users', u.id, { ...u }));
});
afterEach(() => {
  delete process.env.UNISTAY_MODULES;
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});
const openAll = () => setLearnConfig(admin, { part: 'ask', mode: 'all' }, NOW);
const ask = (a: Actor, rid = 'draft0001', extra: Record<string, unknown> = {}) =>
  askAct(
    a,
    {
      op: 'ask',
      lesson: 'm1',
      slide: 2,
      text: 'Biznes g‘oyani qanday tekshiraman?',
      rid,
      ...extra,
    },
    NOW,
  );

it('is closed by default, opens for a pilot group, and the kill switch closes it everywhere', async () => {
  expect((await learnConfig()).ask.mode).toBe('off');
  await expect(askView(ali)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  await expect(ask(ali)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  expect(await askFeed(ali)).toBeNull();
  // administrator yopiq bo'limda ham eski murojaatlarni ko'radi (hech narsa yo'qolmaydi)
  expect((await askView(admin)).open).toBe(false);

  await expect(setLearnConfig(ali, { part: 'ask', mode: 'all' })).rejects.toMatchObject({
    status: 403,
  });
  await expect(
    setLearnConfig(admin, { part: 'ask', mode: 'pilot', groups: [] }),
  ).rejects.toMatchObject({
    status: 400,
  });
  await setLearnConfig(admin, { part: 'ask', mode: 'pilot', groups: ['AP-223'] }, NOW);
  const cfg = await learnConfig();
  expect(partOpenFor(cfg, 'ask', ali)).toBe(true);
  expect(partOpenFor(cfg, 'ask', other)).toBe(false); // boshqa guruh — yopiq
  expect(partOpenFor(cfg, 'ask', teacher)).toBe(true); // xodim sinov guruhi savollariga javob beradi
  expect(partOpenFor(cfg, 'mistakes', ali)).toBe(false); // boshqa bo'lim alohida
  await expect(ask(other)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  expect((await ask(ali)).created).toBe(true);

  process.env.UNISTAY_MODULES = '-lesson-questions';
  expect(learnKilled('ask')).toBe(true);
  await expect(askView(ali)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  await expect(askView(admin)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  expect(await askFeed(ali)).toBeNull();
});

it('registers standalone modules closed until enabled', () => {
  const codes = MODULES.map((m) => m.code);
  expect(codes).toContain('lesson-questions');
  expect(codes).toContain('mistakes');
  expect(standaloneApiAllowed('/api/lesson-questions')).toBe(false);
  expect(standaloneApiAllowed('/api/learn')).toBe(true);
  process.env.UNISTAY_MODULES = '+lesson-questions';
  expect(standaloneApiAllowed('/api/lesson-questions')).toBe(true);
});

it('takes the context from the server and never opens a second question on resend', async () => {
  await openAll();
  const first = await ask(ali);
  expect(first.created).toBe(true);
  expect(first.item).toMatchObject({
    course: 'tad-asoslari',
    courseTitle: 'Tadbirkorlik asoslari',
    lesson: 'm1',
    lessonTitle: 'Tadbirkorlik tafakkuri va biznes imkoniyatlar',
    topic: 1,
    slide: 2,
    status: 'sent',
    route: 'admins', // guruhga o'qituvchi biriktirilmagan
    unread: 0,
  });
  expect(first.item.ref).toBe(keyOf(ali.id) + '~' + askId(keyOf(ali.id), 'draft0001'));
  expect(first.item.name).toBeUndefined(); // talabaga o'z ismi ham qaytarilmaydi (faqat xodimga)
  // tarmoq uzilib qayta yuborildi (o'sha qoralama kaliti) — o'sha murojaat
  const again = await ask(ali, 'draft0001', { text: 'Boshqa matn bilan qayta yuborildi' });
  expect(again.created).toBeUndefined();
  expect(again.item.ref).toBe(first.item.ref);
  expect(again.item.msgs).toHaveLength(1);
  // bir vaqtda ikki marta
  const [x, y] = await Promise.all([ask(ali, 'draft0002'), ask(ali, 'draft0002')]);
  expect(x.item.ref).toBe(y.item.ref);
  expect((await askView(ali)).items).toHaveLength(2);
  // slayd darsdagi slaydlar sonidan oshsa — saqlanmaydi; noto'g'ri kalit, qisqa matn, noma'lum dars — rad
  expect((await ask(ali, 'draft0003', { slide: 500 })).item.slide).toBeUndefined();
  await expect(ask(ali, 'BAD KEY')).rejects.toThrow();
  await expect(ask(ali, 'draft0004', { text: '  a ' })).rejects.toThrow();
  await expect(ask(ali, 'draft0005', { lesson: 'yoq-dars' })).rejects.toMatchObject({
    status: 404,
  });
  // xodim savol yubormaydi; pullik kurs darsi — ruxsatsiz talabaga yopiq
  await expect(ask(teacher, 'draft0006')).rejects.toMatchObject({ status: 403 });
  await expect(ask(ali, 'draft0007', { lesson: 'r1' })).rejects.toMatchObject({ status: 403 });
});

it('routes to the group teacher, then the course author, otherwise to administrators', async () => {
  await openAll();
  await repo.transaction(async (tx) =>
    tx.set('classes', 'AP-223', { id: 'AP-223', teacherId: teacher.id }),
  );
  const g = await ask(ali, 'route0001');
  expect(g.item).toMatchObject({ route: 'group', toName: 'Guruh Ustozi' });
  expect(await siteGet(`lessonQWait/${keyOf(teacher.id)}/${g.item.ref}`)).toBe(NOW);

  // o'qituvchi yaratgan kurs: muallifga boradi
  await repo.transaction(async (tx) => {
    tx.set('courses', 'own', {
      id: 'own',
      title: 'Ustoz kursi',
      published: true,
      ownerId: stranger.id,
    });
    tx.set('lessons', 'own-1', {
      id: 'own-1',
      courseId: 'own',
      title: 'Narx belgilash',
      order: 2,
      published: true,
      slideCount: 6,
      slides: [],
    });
    tx.set('enrollments', ali.id + '_own', {
      id: ali.id + '_own',
      userId: ali.id,
      courseId: 'own',
    });
  });
  const c = await ask(ali, 'route0002', { lesson: 'own-1', slide: 4 });
  expect(c.item).toMatchObject({ route: 'course', toName: 'Boshqa Ustoz', topic: 3, slide: 4 });

  // guruh o'qituvchisi bloklangan — administratorlarga
  await repo.transaction(async (tx) => tx.set('users', teacher.id, { ...teacher, blocked: true }));
  expect((await ask(ali, 'route0003')).item.route).toBe('admins');
  expect(await siteGet(`lessonQWait/admins`)).toBeTruthy();
});

it('never shows a conversation to another student or an unassigned teacher', async () => {
  await openAll();
  await repo.transaction(async (tx) =>
    tx.set('classes', 'AP-223', { id: 'AP-223', teacherId: teacher.id }),
  );
  const { item } = await ask(ali, 'priv00001');
  for (const a of [vali, stranger]) {
    await expect(askThread(a, item.ref)).rejects.toMatchObject({ status: 404 });
    await expect(
      askAct(a, { op: 'reply', ref: item.ref, text: 'Begona javob', k: 'msg000001' }, NOW),
    ).rejects.toMatchObject({ status: 404 });
    await expect(askAct(a, { op: 'close', ref: item.ref }, NOW)).rejects.toMatchObject({
      status: 404,
    });
  }
  // o'z kalitini qo'yib boshqaning id sini so'rash ham — topilmaydi
  const forged = keyOf(vali.id) + '~' + item.ref.split('~')[1];
  await expect(askThread(vali, forged)).rejects.toMatchObject({ status: 404 });
  expect((await askView(vali)).items).toHaveLength(0);
  expect((await askView(stranger)).items).toHaveLength(0);
  const inbox = await askView(teacher);
  expect(inbox.items).toHaveLength(1);
  expect(inbox.items[0]).toMatchObject({ name: 'Ali Sinovov', group: 'AP-223', unread: 1 });
  expect((await askView(admin)).items).toHaveLength(1);
});

it('moves through the statuses, counts unread replies and notifies both sides', async () => {
  await openAll();
  await repo.transaction(async (tx) =>
    tx.set('classes', 'AP-223', { id: 'AP-223', teacherId: teacher.id }),
  );
  await siteUpdate({
    'push/subs/t1': {
      e: 'https://fcm.googleapis.com/fcm/send/t1',
      p: 'p',
      a: 'a',
      uid: teacher.id,
      role: 'teacher',
    },
    'push/subs/s1': {
      e: 'https://fcm.googleapis.com/fcm/send/s1',
      p: 'p',
      a: 'a',
      uid: ali.id,
      role: 'student',
    },
  });
  const { item } = await ask(ali, 'flow00001');
  expect(demoOutbox.map((x) => [x.sub.uid, x.payload.u])).toEqual([
    [teacher.id, '/#savollar/' + item.ref],
  ]);
  expect(await askFeed(teacher)).toMatchObject({ waiting: 1 });

  const seen = await askAct(teacher, { op: 'seen', ref: item.ref }, NOW + 1);
  expect(seen.item).toMatchObject({ status: 'review', unread: 0 });
  expect((await askThread(ali, item.ref)).status).toBe('review');

  const answer = {
    op: 'reply',
    ref: item.ref,
    text: 'Avval 5 ta mijoz bilan suhbatlashing.',
    k: 'ans000001',
  };
  const r1 = await askAct(teacher, answer, NOW + 2);
  expect(r1.item.status).toBe('answered');
  await askAct(teacher, answer, NOW + 3); // qayta yuborilgan javob — bir marta
  const t = await askThread(ali, item.ref);
  expect(t.msgs.map((m) => m.by)).toEqual(['student', 'staff']);
  expect(t.unread).toBe(1);
  expect(await askFeed(ali)).toMatchObject({ replies: 1, latest: { ref: item.ref } });
  expect(await askFeed(teacher)).toMatchObject({ waiting: 0 });
  expect(
    demoOutbox.some((x) => x.sub.uid === ali.id && x.payload.u === '/#savollar/' + item.ref),
  ).toBe(true);

  await askAct(ali, { op: 'seen', ref: item.ref }, NOW + 4);
  expect(await askFeed(ali)).toMatchObject({ replies: 0 });
  const follow = await askAct(
    ali,
    { op: 'reply', ref: item.ref, text: 'Rahmat! Savollarni qanday tuzay?', k: 'fol000001' },
    NOW + 5,
  );
  expect(follow.item.status).toBe('sent');
  expect(await askFeed(teacher)).toMatchObject({ waiting: 1 });

  const closed = await askAct(ali, { op: 'close', ref: item.ref }, NOW + 6);
  expect(closed.item.status).toBe('closed');
  expect(await askFeed(teacher)).toMatchObject({ waiting: 0 });
  await expect(
    askAct(ali, { op: 'reply', ref: item.ref, text: 'Yana bir savol', k: 'fol000002' }, NOW + 7),
  ).rejects.toMatchObject({ status: 409, code: 'CLOSED' });
});

it('limits questions per day and forgets everything when the account is deleted', async () => {
  await openAll();
  for (let i = 0; i < 10; i++) await ask(ali, 'limit' + String(i).padStart(4, '0'));
  await expect(ask(ali, 'limit0010')).rejects.toMatchObject({ status: 429 });
  // qayta yuborish chegaraga kirmaydi
  expect((await ask(ali, 'limit0003')).item).toBeTruthy();
  const patch = await forgetLessonQuestions(keyOf(ali.id));
  expect(patch['lessonQ/' + keyOf(ali.id)]).toBeNull();
  expect(Object.keys(patch).filter((k) => k.startsWith('lessonQWait/admins/'))).toHaveLength(10);
  await siteUpdate(patch);
  expect((await askView(ali)).items).toHaveLength(0);
  expect(Object.keys((await siteGet<object>('lessonQWait/admins')) || {})).toHaveLength(0);
});

it('builds client keys and lesson links the server accepts', () => {
  for (let i = 0; i < 20; i++) expect(askKey()).toMatch(/^[a-z0-9]{8,40}$/);
  expect(lessonHref('m3', 4)).toBe('lesson/m3/5');
  expect(lessonHref('m3')).toBe('lesson/m3');
});
