import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import type { MistakesView } from '../lib/learn';
import { resetSiteMemory, siteGet, siteUpdate } from '../lib/server/site-content';
import { setLearnConfig } from '../lib/server/learn-config';
import {
  dayStart,
  forgetMistakes,
  mistakesAct,
  mistakesFeed,
  mistakesView,
  plain,
} from '../lib/server/mistakes';
import { MemoryRepository } from '../lib/server/repository';
import banks from '../lib/topic-quiz.generated.json';

/* 📕 08: «Xatolarim daftari» — standart yopiq; mavzu testidagi javobni server o'zi tekshiradi; ertasi kuni taklif;
   mashqda o'sha mavzuning boshqa savollari (xato qilingan savol emas), javob oldindan berilmaydi, har javob bir
   marta, ball yo'q; administrator savollarni almashtirsa eski test yozilmaydi; darsga ruxsatsiz — savol yo'q. */
type Q = { q: string; a?: string[]; c?: number; o?: string[]; e?: string };
const bank = banks as Record<string, Q[]>;
const who = (id: string, role = 'student', classId = 'AP-223', learnerType = 'university') =>
  ({ id, uid: id, role, name: 'Sinov Talaba', classId, learnerType }) as unknown as Actor;
const admin = who('owner', 'admin', '');
const ali = who('legacy_ali');
const vali = who('legacy_vali');
const NOW = Date.UTC(2026, 11, 20, 9, 0); // Toshkentda 14:00
const DAY = 86_400_000;

beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => {
  resetSiteMemory();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(
    new MemoryRepository(),
  );
});
afterEach(() => {
  delete process.env.UNISTAY_MODULES;
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});
const openAll = () => setLearnConfig(admin, { part: 'mistakes', mode: 'all' }, NOW);
const wrongOf = (t: string, qi: number) => ((bank[t][qi].c ?? 0) + 1) % 4;
const answer = (a: Actor, t: string, qi: number, ai: number, now: number, v = '') =>
  mistakesAct(a, { op: 'answer', t, qi, ai, v }, now);

it('is closed by default, then opens for a pilot group; the kill switch closes it again', async () => {
  await expect(answer(ali, 'm1', 0, wrongOf('m1', 0), NOW)).rejects.toMatchObject({
    code: 'MODULE_DISABLED',
  });
  await expect(mistakesView(ali)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
  expect(await mistakesFeed(ali)).toBeNull();
  expect(await siteGet('mistakes')).toBeNull();
  await setLearnConfig(admin, { part: 'mistakes', mode: 'pilot', groups: ['AP-223'] }, NOW);
  expect(await mistakesFeed(who('legacy_x', 'student', 'BX-1'))).toBeNull();
  expect(await mistakesFeed(ali, NOW)).toMatchObject({ open: true, due: 0, total: 0 });
  process.env.UNISTAY_MODULES = '-mistakes';
  expect(await mistakesFeed(ali)).toBeNull();
});

it('checks answers on the server, offers practice the next day and never repeats a scored answer', async () => {
  await openAll();
  const yesterday = NOW - DAY;
  // m13: 3 ta xato, 1 ta to'g'ri; m2: 1 ta xato, keyin testda to'g'ri topildi
  for (const qi of [0, 1, 2]) await answer(ali, 'm13', qi, wrongOf('m13', qi), yesterday);
  await answer(ali, 'm13', 3, bank.m13[3].c!, yesterday);
  await answer(ali, 'm2', 4, wrongOf('m2', 4), yesterday);
  await answer(ali, 'm2', 4, bank.m2[4].c!, yesterday + 1000);
  // noto'g'ri yuborilgan javoblar
  await expect(answer(ali, 'm4', 0, 0, NOW)).rejects.toMatchObject({ status: 404 }); // m4 da test yo'q
  await expect(answer(ali, 'm13', 99, 0, NOW)).rejects.toMatchObject({ status: 400 });
  await expect(answer(ali, 'm13', 0, 7, NOW)).rejects.toMatchObject({ status: 400 });
  await expect(
    mistakesAct(ali, { op: 'answer', t: 'm13', qi: 0, ai: 1, uid: vali.id }),
  ).rejects.toThrow();

  // bugun yozilgan xato — ertaga taklif qilinadi; kechagisi — bugun
  expect(await mistakesFeed(ali, yesterday)).toMatchObject({ due: 0, total: 3 });
  expect(await mistakesFeed(ali, NOW)).toMatchObject({
    due: 3,
    when: 'kecha',
    total: 3,
    today: false,
  });
  expect(await mistakesFeed(ali, NOW + 3 * DAY)).toMatchObject({ due: 3, when: 'oldin' });
  expect(await mistakesFeed(vali, NOW)).toMatchObject({ due: 0, total: 0 });

  let v = (await mistakesAct(ali, { op: 'start' }, NOW)) as MistakesView;
  const s = v.session!;
  expect(s.items).toHaveLength(6);
  expect(new Set(s.items.map((x) => x.topic))).toEqual(new Set([13]));
  // xato qilingan savollar mashqda yo'q, javob va izoh oldindan berilmaydi
  const wrongTexts = [0, 1, 2].map((i) => bank.m13[i].q);
  for (const it of s.items) {
    expect(wrongTexts).not.toContain(it.q);
    expect(it).not.toHaveProperty('c');
    expect(it).not.toHaveProperty('e');
    expect(it.a).toHaveLength(4);
  }
  // qayta «boshlash» — o'sha mashq
  expect(((await mistakesAct(ali, { op: 'start' }, NOW + 1000)) as MistakesView).session!.id).toBe(
    s.id,
  );

  const correctOf = (text: string) => bank.m13.find((q) => plain(q.q) === text)?.c;
  v = (await mistakesAct(
    ali,
    { op: 'pick', sid: s.id, i: 0, ai: correctOf(s.items[0].q) ?? 0 },
    NOW,
  )) as MistakesView;
  expect(v.session!.items[0]).toMatchObject({ ok: true, c: correctOf(s.items[0].q) });
  expect(v.session!.items[0].e).toBeTruthy();
  // ikkinchi marta javob — o'zgarmaydi
  v = (await mistakesAct(ali, { op: 'pick', sid: s.id, i: 0, ai: 3 }, NOW)) as MistakesView;
  expect(v.session!.items[0].pick).toBe(correctOf(s.items[0].q));
  expect(v.session!.right).toBe(1);
  // boshqa foydalanuvchi bu mashqqa javob bera olmaydi
  await expect(
    mistakesAct(vali, { op: 'pick', sid: s.id, i: 1, ai: 0 }, NOW),
  ).rejects.toMatchObject({ status: 409 });
  for (let i = 1; i < 6; i++)
    v = (await mistakesAct(ali, { op: 'pick', sid: s.id, i, ai: 0 }, NOW + i)) as MistakesView;
  expect(v.session!.done).toBeTruthy();
  expect(v.feed).toMatchObject({ due: 0, today: true, total: 3, active: false });
  await expect(mistakesAct(ali, { op: 'pick', sid: s.id, i: 1, ai: 1 }, NOW)).rejects.toMatchObject(
    {
      status: 409,
    },
  );
  // ball, XP yoki natija yozilmaydi — faqat daftar
  const site = (globalThis as { __sqSite?: Record<string, unknown> }).__sqSite || {};
  expect(Object.keys(site).sort()).toEqual(['learnConfig', 'mistakes']);
  // ertasi kuni yangi xato bo'lmasa — taklif yo'q; yangi xato — yana
  expect(await mistakesFeed(ali, NOW + DAY)).toMatchObject({ due: 0, today: false });
  await answer(ali, 'm13', 5, wrongOf('m13', 5), NOW + DAY);
  expect(await mistakesFeed(ali, NOW + 2 * DAY)).toMatchObject({
    due: 1, // mashq qilingan eskilari qayta taklif qilinmaydi
    when: 'kecha',
    total: 4,
  });

  expect(v.topics).toEqual([{ t: 'm13', n: 3, topic: 13, title: expect.any(String) }]);
  expect(forgetMistakes('legacy_ali')).toEqual({ 'mistakes/legacy_ali': null });
});

it('ignores answers to replaced questions and hides questions without lesson access', async () => {
  await openAll();
  // administrator m1 savollarini almashtirdi (versiya v2): eski versiyadagi test yozilmaydi
  await siteUpdate({
    'quiz/m1': {
      q: bank.m1.map((q, i) => ({ ...q, q: 'Yangi savol ' + i })),
      v: 'v2',
      at: NOW,
    },
  });
  expect(await answer(ali, 'm1', 0, wrongOf('m1', 0), NOW - DAY)).toEqual({ saved: false });
  expect(await answer(ali, 'm1', 0, wrongOf('m1', 0), NOW - DAY, 'v2')).toEqual({ saved: true });
  const v = (await mistakesAct(ali, { op: 'start' }, NOW)) as MistakesView;
  expect(v.session!.items.every((x) => x.q.startsWith('Yangi savol'))).toBe(true);

  // kursga kirmagan mustaqil o'quvchi: xato yoziladi, lekin mashq savollari berilmaydi
  const guest = who('legacy_guest', 'student', '', 'independent');
  await answer(guest, 'm13', 0, wrongOf('m13', 0), NOW - DAY);
  await expect(mistakesAct(guest, { op: 'start' }, NOW)).rejects.toMatchObject({ status: 409 });
  // xatosiz foydalanuvchi
  await expect(mistakesAct(vali, { op: 'start' }, NOW)).rejects.toMatchObject({ status: 409 });
});

it('counts the day in Tashkent time', () => {
  // 2026-12-20 19:30 UTC = 21-dekabr 00:30 Toshkent
  expect(new Date(dayStart(Date.UTC(2026, 11, 20, 19, 30))).toISOString()).toBe(
    '2026-12-20T19:00:00.000Z',
  );
  expect(new Date(dayStart(Date.UTC(2026, 11, 20, 18, 59))).toISOString()).toBe(
    '2026-12-19T19:00:00.000Z',
  );
});
