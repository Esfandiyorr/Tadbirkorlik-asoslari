import { afterEach, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteGet, siteSnapshot } from '../lib/server/site-content';
import { demoOutbox } from '../lib/server/push';
import { setLearnConfig } from '../lib/server/learn-config';
import { staffAct } from '../lib/server/admin/duties';
import { staffActivity } from '../lib/server/staff-activity';
import {
  askAct,
  askFeed,
  askInbox,
  askPeople,
  askThread,
  askView,
  forgetLessonQuestions,
  keyOf,
} from '../lib/server/lesson-questions';

/* 💬 10-3: murojaatni biriktirish, qayta ochish, ichki izoh (talabaga chiqmaydi) va muammo xabarlari. */
const who = (id: string, role = 'student', name = id + ' ismi', extra: Partial<Actor> = {}) =>
  ({ id, uid: id, role, name, classId: '', learnerType: 'university', ...extra }) as Actor;
const chief = who('boss', 'admin', 'Bosh', { owner: true });
const teacher = who('teacher-1', 'teacher', 'Guruh Ustozi');
const teacher2 = who('teacher-2', 'teacher', 'Ikkinchi Ustoz');
const helper = who('helper-1', 'student', 'Yordam Xodimi');
const librarian = who('lib-1', 'student', 'Kutubxonachi');
const ali = who('legacy_ali', 'student', 'Ali Sinovov', { classId: 'AP-223' });
const vali = who('legacy_vali', 'student', 'Vali Sinovov', { classId: 'AP-223' });
const NOW = Date.UTC(2026, 11, 22, 9, 0);
let repo: MemoryRepository;
beforeEach(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  resetSiteMemory();
  demoOutbox.length = 0;
  repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  await repo.transaction(async (tx) => {
    for (const u of [chief, teacher, teacher2, helper, librarian, ali, vali]) {
      const { owner, ...row } = u;
      void owner;
      tx.set('users', u.id, row);
    }
    tx.set('classes', 'AP-223', { id: 'AP-223', teacherId: teacher.id });
  });
  await staffAct(chief, { op: 'duties', uid: helper.id, duties: ['support'], v: 0 });
  await staffAct(chief, { op: 'duties', uid: librarian.id, duties: ['library'], v: 0 });
  await setLearnConfig(chief, { part: 'ask', mode: 'all' }, NOW);
});
afterEach(() => {
  delete process.env.UNISTAY_MODULES;
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});
const ask = async (a: Actor = ali, rid = 'draft0001') =>
  (await askAct(a, { op: 'ask', lesson: 'm1', slide: 2, text: 'Savolim bor', rid }, NOW)).item;
const act = async (a: Actor, body: object, at = NOW + 1) => (await askAct(a, body, at)).item;

it('biriktirish: yangi mas’ul ko‘radi, avvalgi egasi yo‘qotmaydi, begona ko‘rmaydi', async () => {
  const q = await ask();
  expect(q.toName).toBe('Guruh Ustozi');
  await expect(askThread(teacher2, q.ref)).rejects.toMatchObject({ status: 404 });
  const moved = await act(teacher, { op: 'assign', ref: q.ref, to: teacher2.id, was: teacher.id });
  expect(moved).toMatchObject({ route: 'assigned', toName: 'Ikkinchi Ustoz', to: teacher2.id });
  expect((await askInbox(teacher2)).map((i) => i.ref)).toEqual([q.ref]);
  expect((await askThread(teacher, q.ref)).ref).toBe(q.ref);
  // bitta murojaat — bitta kutish yozuvi (eski qutidan olib tashlandi)
  const wait = (await siteGet<Record<string, object>>('lessonQWait')) || {};
  expect(Object.values(wait).flatMap((b) => Object.keys(b || {}))).toEqual([q.ref]);
  expect(await askFeed(teacher)).toMatchObject({ waiting: 0 });
  expect(await askFeed(teacher2)).toMatchObject({ waiting: 1 });
  // talabaga boshqa mas'ul nomi ko'rinadi, ichki id — yo'q
  const mine = await askThread(ali, q.ref);
  expect(mine.toName).toBe('Ikkinchi Ustoz');
  expect(mine.to).toBeUndefined();
});

it('ikki xodim bir vaqtda biriktirsa — ikkinchisi 409 oladi, birinchisining qarori qoladi', async () => {
  const q = await ask();
  await act(teacher, { op: 'assign', ref: q.ref, to: teacher2.id, was: teacher.id });
  await expect(
    askAct(chief, { op: 'assign', ref: q.ref, to: helper.id, was: teacher.id }, NOW + 2),
  ).rejects.toMatchObject({ status: 409, code: 'STALE' });
  expect((await askThread(chief, q.ref)).to).toBe(teacher2.id);
});

it('faqat murojaatga vakolati bor xodimga biriktiriladi', async () => {
  const q = await ask();
  await expect(
    askAct(teacher, { op: 'assign', ref: q.ref, to: librarian.id, was: teacher.id }, NOW),
  ).rejects.toMatchObject({ status: 409 });
  await expect(
    askAct(teacher, { op: 'assign', ref: q.ref, to: vali.id, was: teacher.id }, NOW),
  ).rejects.toMatchObject({ status: 404 });
  // talaba biriktira olmaydi, qayta ocha olmaydi, izoh yoza olmaydi
  for (const body of [
    { op: 'assign', ref: q.ref, to: teacher2.id, was: teacher.id },
    { op: 'reopen', ref: q.ref },
    { op: 'note', ref: q.ref, text: 'izoh', k: 'note000001' },
  ])
    await expect(askAct(ali, body, NOW)).rejects.toMatchObject({ status: 403 });
  await expect(askPeople(ali)).rejects.toMatchObject({ status: 403 });
  expect((await askPeople(teacher)).map((p) => p.id)).toContain(helper.id);
});

it('ichki izoh talabaning birorta javobida yo‘q; jurnalga matn yozilmaydi', async () => {
  const q = await ask();
  const secret = 'ICHKI-IZOH: talaba bilan telefonda gaplashildi';
  const t = await act(teacher, { op: 'note', ref: q.ref, text: secret, k: 'note000001' });
  await act(teacher, { op: 'note', ref: q.ref, text: secret, k: 'note000001' }); // qayta yuborildi
  expect(t.notes?.[0]).toMatchObject({ text: secret, by: 'Guruh Ustozi' });
  expect((await askThread(teacher, q.ref)).notes).toHaveLength(1);
  const answered = await act(teacher, {
    op: 'reply',
    ref: q.ref,
    text: 'Mana javob',
    k: 'reply00001',
  });
  expect(answered.notes).toHaveLength(1);
  const student = [
    await askThread(ali, q.ref),
    await askView(ali),
    await askFeed(ali),
    await act(ali, { op: 'seen', ref: q.ref }),
    await act(ali, { op: 'reply', ref: q.ref, text: 'Rahmat', k: 'thanks0001' }),
  ];
  expect(JSON.stringify(student)).not.toContain('ICHKI-IZOH');
  expect((student[0] as { notes?: unknown }).notes).toBeUndefined();
  const log = JSON.stringify(await staffActivity(chief));
  expect(log).toContain('question:note');
  for (const x of ['ICHKI-IZOH', 'Mana javob', 'Savolim bor']) expect(log).not.toContain(x);
  // hisob o'chirilsa — izohlar ham o'chadi
  expect(await forgetLessonQuestions(keyOf(ali.id))).toHaveProperty(
    'lessonQNote/' + keyOf(ali.id),
    null,
  );
});

it('yopilgan murojaat qayta ochiladi va yana javob kutayotganlarga qo‘shiladi', async () => {
  const q = await ask();
  await act(teacher, { op: 'reply', ref: q.ref, text: 'Javob', k: 'reply00001' });
  await act(teacher, { op: 'close', ref: q.ref }, NOW + 2);
  expect((await askView(teacher)).waiting).toBe(0);
  const open = await act(teacher, { op: 'reopen', ref: q.ref }, NOW + 3);
  expect(open).toMatchObject({ status: 'review', reopened: true });
  expect((await askView(teacher)).waiting).toBe(1);
  expect(await askFeed(teacher)).toMatchObject({ waiting: 1 });
  await act(teacher, { op: 'reply', ref: q.ref, text: 'Yana javob', k: 'reply00002' }, NOW + 4);
  expect((await askView(teacher)).waiting).toBe(0);
  expect(await askFeed(teacher)).toMatchObject({ waiting: 0 });
});

it('muammo xabari savol bo‘limi yopiq bo‘lsa ham boradi va to‘g‘ri xodimga ko‘rinadi', async () => {
  await setLearnConfig(chief, { part: 'ask', mode: 'off' }, NOW);
  await expect(askView(vali)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  const send = (kind: string, rid: string, about?: string) =>
    askAct(
      ali,
      { op: 'report', kind, text: 'Ochilmayapti', rid, ...(about ? { about } : {}) },
      NOW,
    );
  const lib = (await send('library', 'report0001', 'mutolaa-yoq')).item;
  const arena = (await send('arena', 'report0002')).item;
  // qayta yuborilgan xabar ikkinchi murojaat ochmaydi
  expect((await send('arena', 'report0002')).created).toBeUndefined();
  expect(lib).toMatchObject({
    kind: 'library',
    route: 'admins',
    lessonTitle: 'Kutubxona materiali',
  });
  // yuboruvchi o'z xabarini ko'radi, savol berish esa yopiqligicha
  expect((await askView(ali)).items).toHaveLength(2);
  await expect(ask()).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  // kutubxona mas'uli — faqat material xabari; yordam xodimi — umumiy qutidagi hammasi; o'qituvchi — hech biri
  expect((await askInbox(librarian)).map((i) => i.ref)).toEqual([lib.ref]);
  expect((await askInbox(helper)).map((i) => i.ref).sort()).toEqual([lib.ref, arena.ref].sort());
  expect(await askInbox(teacher)).toEqual([]);
  await expect(askThread(librarian, arena.ref)).rejects.toMatchObject({ status: 404 });
  const answered = await act(librarian, {
    op: 'reply',
    ref: lib.ref,
    text: 'Fayl almashtirildi',
    k: 'reply00001',
  });
  expect(answered.status).toBe('answered');
  expect(await askFeed(ali)).toMatchObject({ open: false, replies: 1 });
});

it('vakolat olinsa — murojaatlar keyingi so‘rovdayoq yopiladi', async () => {
  const r = (
    await askAct(
      ali,
      { op: 'report', kind: 'arena', text: 'Tugma ishlamadi', rid: 'report0009' },
      NOW,
    )
  ).item;
  expect(await askInbox(helper)).toHaveLength(1);
  await staffAct(chief, { op: 'duties', uid: helper.id, duties: [], v: 1 });
  expect(await askInbox(helper)).toEqual([]);
  await expect(askThread(helper, r.ref)).rejects.toMatchObject({ status: 404 });
  // yuboruvchi o'zi yuborgan murojaatda xodim bo'lib qolmaydi
  expect((await askThread(ali, r.ref)).side).toBe('student');
  expect(Object.keys((siteSnapshot().lessonQ as object) || {})).toEqual([keyOf(ali.id)]);
});
