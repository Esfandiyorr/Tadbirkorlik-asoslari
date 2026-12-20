import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { resetSiteMemory, siteGet } from '../lib/server/site-content';
import { setLearnConfig } from '../lib/server/learn-config';
import { forgetPlaces, resumeFeed, savePlace } from '../lib/server/resume';
import { extraLessons, lessons } from '../lib/seed';

/* ▶️ 08: «Davom etish» — oxirgi o'qilgan joy serverda: bo'lim standart yopiq (yozilmaydi ham), kurs bo'yicha va
   umumiy oxirgi joy, nom va raqam katalogdan, slayd chegarada, boshqa foydalanuvchiniki ko'rinmaydi. */
const who = (id: string, role = 'student', classId = 'AP-223') =>
  ({
    id,
    uid: id,
    role,
    name: 'Sinov Talaba',
    classId,
    learnerType: 'university',
  }) as unknown as Actor;
const admin = who('owner', 'admin', '');
const ali = who('legacy_ali');
const vali = who('legacy_vali');
const NOW = Date.UTC(2026, 11, 20, 9, 0);

beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => resetSiteMemory());
afterEach(() => {
  delete process.env.UNISTAY_MODULES;
});

it('is closed by default and writes nothing until opened', async () => {
  await expect(savePlace(ali, { op: 'place', lesson: 'm13', slide: 5 }, NOW)).rejects.toMatchObject(
    {
      code: 'MODULE_DISABLED',
    },
  );
  expect(await resumeFeed(ali)).toBeNull();
  expect(await siteGet('lastPlace')).toBeNull();
  await setLearnConfig(admin, { part: 'resume', mode: 'pilot', groups: ['AP-223'] }, NOW);
  expect(await resumeFeed(who('legacy_x', 'student', 'BX-1'))).toBeNull(); // boshqa guruh
  expect(await resumeFeed(ali)).toEqual({ open: true, by: {} });
  process.env.UNISTAY_MODULES = '-lesson-resume';
  expect(await resumeFeed(ali)).toBeNull();
});

it('keeps the last place overall and per course, with titles from the catalog', async () => {
  await setLearnConfig(admin, { part: 'resume', mode: 'all' }, NOW);
  const m13 = lessons.find((l) => l.id === 'm13')!;
  const r1 = extraLessons.find((l) => l.id === 'r1')!;
  const saved = await savePlace(ali, { op: 'place', lesson: 'm13', slide: 5 }, NOW);
  expect(saved.place).toMatchObject({
    course: 'tad-asoslari',
    courseTitle: 'Tadbirkorlik asoslari',
    lesson: 'm13',
    lessonTitle: m13.title,
    topic: 13,
    slide: 5,
    slides: m13.slideCount,
  });
  await savePlace(ali, { op: 'place', lesson: 'r1', slide: 2 }, NOW + 1000);
  let feed = (await resumeFeed(ali))!;
  // bir nechta kurs: oxirgi davom ettirilgani — restoran kursi; asosiy fanniki ham saqlanadi
  expect(feed.last).toMatchObject({ course: r1.courseId, lesson: 'r1', slide: 2 });
  expect(feed.by['tad-asoslari']).toMatchObject({ lesson: 'm13', slide: 5 });
  await savePlace(ali, { op: 'place', lesson: 'm13', slide: 6 }, NOW + 2000);
  feed = (await resumeFeed(ali))!;
  expect(feed.last).toMatchObject({ lesson: 'm13', slide: 6 });
  expect(Object.keys(feed.by).sort()).toEqual([r1.courseId, 'tad-asoslari'].sort());
  // slayd darsdagi slaydlar sonidan oshmaydi; noma'lum dars — rad
  expect(
    (await savePlace(ali, { op: 'place', lesson: 'm1', slide: 999 }, NOW + 3000)).place?.slide,
  ).toBe(lessons.find((l) => l.id === 'm1')!.slideCount - 1);
  await expect(savePlace(ali, { op: 'place', lesson: 'yoq', slide: 1 })).rejects.toMatchObject({
    status: 404,
  });
  await expect(savePlace(ali, { op: 'place', lesson: 'm1', slide: -1 })).rejects.toThrow();
  await expect(
    savePlace(ali, { op: 'place', lesson: 'm1', slide: 1, uid: vali.id }),
  ).rejects.toThrow();
  // boshqa foydalanuvchiniki ko'rinmaydi
  expect(await resumeFeed(vali)).toEqual({ open: true, by: {} });
  // hisob o'chirilganda
  expect(forgetPlaces('legacy_ali')).toEqual({ 'lastPlace/legacy_ali': null });
});
