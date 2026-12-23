import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor, Data, ReadingHistory, User } from '../lib/types';
import type { Place } from '../lib/learn';
import { daysLeft, homeFacts, studiedCourses, type FactsInput } from '../lib/home-facts';
import { course, extraCourses, extraLessons, lessons } from '../lib/seed';

/* 📊 Bosh sahifadagi 3 ta ko'rsatkich: bitta kurs, bir nechta kurs, kurs o'qimaydigan odam, xodim. Kelmagan
   ma'lumot «0» bo'lib chiqmaydi. */
const NOW = Date.UTC(2026, 11, 24, 6, 0);
const main = course.id;
const second = { ...course, id: 'ikkinchi', title: 'Ikkinchi kurs', extra: false };
const rest = extraCourses[0];
const place = (c: string, topic: number, at: number): Place => ({
  course: c,
  courseTitle: '',
  lesson: c === rest.id ? 'r' + topic : 'm' + topic,
  lessonTitle: 'Mavzu',
  topic,
  slide: 4,
  slides: 20,
  at,
});
const history = (read: number) =>
  Object.fromEntries(
    lessons.map((l, n) => [
      l.id,
      {
        seenSlides: 0,
        totalSlides: l.slideCount,
        lastSlide: 0,
        seconds: n < read ? 600 : 0,
        correctAnswers: 0,
        status: n < read ? 'read' : 'new',
      } as ReadingHistory,
    ]),
  );
const person = (u: Partial<User> = {}, d: Partial<Data> = {}): Data =>
  ({
    courses: [course, ...extraCourses],
    modules: [],
    lessons: [...lessons, ...extraLessons],
    quizzes: [],
    user: {
      id: 'a',
      name: 'Sinov',
      role: 'student',
      classId: 'AP-1',
      learnerType: 'university',
      academicPoints: 31.2,
      readingHistory: history(1),
      ...u,
    },
    ...d,
  }) as unknown as Data;
const alone = {
  classId: '',
  learnerType: 'independent',
  academicPoints: 0,
  readingHistory: history(0),
} as Partial<User>;
const facts = (d: Data, i: Partial<FactsInput> = {}) =>
  homeFacts({
    d,
    max: 3,
    open: [{ id: main, title: course.title, topics: lessons.length }],
    servicesOn: true,
    now: NOW,
    ...i,
  });
const kinds = (d: Data, i?: Partial<FactsInput>) => facts(d, i).map((f) => f.kind);
const rank = { place: 1, group: 'AP-1' };

describe('one course', () => {
  it('keeps points, group rank and topics read', () => {
    const f = facts(person(), { rank });
    expect(f.map((x) => x.kind)).toEqual(['points', 'rank', 'read']);
    expect(f[2]).toMatchObject({ read: 1, total: lessons.length, title: course.title, only: true });
    expect(f[0]).not.toHaveProperty('place');
  });
  it('an order takes the rank’s place, and the rank moves under the points', () => {
    const f = facts(person(), {
      rank,
      mine: { order: { n: 2, title: 'Taqdimot', stage: 'work', due: '2026-12-27' } },
    });
    expect(f.map((x) => x.kind)).toEqual(['points', 'read', 'order']);
    expect(f[0]).toMatchObject({ place: 1, group: 'AP-1' });
    expect(f[2]).toMatchObject({ days: 3, n: 2 });
  });
  it('an empty place waits for the rank instead of flashing something else', () => {
    const mine = { library: 12 };
    expect(kinds(person(), { mine, waitRank: true })).toEqual(['points', 'read']);
    expect(kinds(person(), { mine })).toEqual(['points', 'read', 'library']);
  });
  it('a member who has not started yet still sees the course', () => {
    const f = facts(person({ academicPoints: 0, readingHistory: history(0) }), { rank });
    expect(f[2]).toMatchObject({ kind: 'read', read: 0, total: lessons.length });
  });
  it('the standard design adds reading time and topics that earn points, but never zeros', () => {
    const d = person(
      {},
      { lessonAccess: { m2: { state: 'score' } } as unknown as Data['lessonAccess'] },
    );
    expect(kinds(d, { max: 4, study: true })).toEqual(['points', 'read', 'time', 'earning']);
    const fresh = person({ readingHistory: history(0) });
    expect(kinds(fresh, { max: 4, study: true })).toEqual(['points', 'read']);
  });
});

describe('several courses', () => {
  const places = { [main]: place(main, 2, 10), [rest.id]: place(rest.id, 4, 20) };
  it('two: points and both courses, the latest first', () => {
    const f = facts(person(), { rank, places });
    expect(f.map((x) => x.kind)).toEqual(['points', 'stop', 'read']);
    expect(f[1]).toMatchObject({ course: rest.id, place: { topic: 4 }, total: 12 });
    expect(f[2]).toMatchObject({ course: main, only: false });
    expect(f[0]).toMatchObject({ place: 1, group: 'AP-1' });
  });
  it('three: points, the latest course and a summary of the others', () => {
    const d = person(
      {},
      {
        courses: [course, second as never, ...extraCourses],
        lessons: [
          ...lessons,
          ...extraLessons,
          { ...lessons[0], id: 'x1', courseId: second.id },
          { ...lessons[0], id: 'x2', courseId: second.id },
        ],
        progress: [
          {
            id: 'p',
            userId: 'a',
            courseId: second.id,
            lessonId: 'x1',
            updatedAt: 30,
            seen: [],
            last: 0,
            completed: true,
          },
        ] as never,
      },
    );
    const f = facts(d, { rank, places });
    expect(f.map((x) => x.kind)).toEqual(['points', 'read', 'mine']);
    expect(f[1]).toMatchObject({ course: second.id, read: 1, total: 2 });
    expect(f[2]).toMatchObject({ n: 3, titles: [rest.title, course.title] });
    // buyurtma bo'lsa bitta kurs joyi qoladi — oxirgi o'qilgani
    const order = { n: 1, title: 'Tarjima', stage: 'review' as const };
    expect(kinds(d, { places, mine: { order } })).toEqual(['points', 'read', 'order']);
    expect(facts(d, { places, mine: { order } })[1]).toMatchObject({ course: second.id });
  });
  it('a finished course gives way to one still being read', () => {
    const d = person({ readingHistory: history(lessons.length) });
    expect(studiedCourses({ d, places: { ...places, [main]: place(main, 15, 99) } })[0].id).toBe(
      rest.id,
    );
  });
  it('a paid course opened for the person counts even before it is started', () => {
    const d = person({}, { paid: { [rest.id]: { ok: true } } as never });
    expect(studiedCourses({ d }).map((c) => c.id)).toEqual([main, rest.id]);
    expect(facts(d)[2]).toEqual({ kind: 'stop', course: rest.id, title: rest.title, total: 12 });
  });
});

describe('no course', () => {
  it('shows what is open on the site, not zeros', () => {
    const f = facts(person(alone), { mine: { library: 57, services: 20 } });
    expect(f.map((x) => x.kind)).toEqual(['start', 'library', 'services']);
    expect(JSON.stringify(f)).not.toMatch(/:0[,}]/);
  });
  it('own things come first', () => {
    const mine = {
      order: { n: 1, title: 'Dizayn', stage: 'accepted' as const },
      book: { id: 'b1', title: 'Kitob', percent: 34 },
      arena: 120,
      library: 57,
      services: 20,
    };
    expect(kinds(person(alone), { mine })).toEqual(['order', 'book', 'arena']);
    expect(kinds(person(alone), { mine: { book: mine.book, library: 57 } })).toEqual([
      'book',
      'start',
      'library',
    ]);
  });
  it('data that did not arrive is left out', () => {
    expect(kinds(person(alone), { mine: null })).toEqual(['start']);
    expect(kinds(person(alone), { mine: undefined, open: [] })).toEqual([]);
  });
  it('closed sections are never offered', () => {
    const mine = { arena: 5, library: 57, services: 20, book: { id: 'b', title: 'K', percent: 5 } };
    const closed = ['library', 'arena', 'lessons'] as never;
    expect(kinds(person({ ...alone, closed }), { mine })).toEqual(['services']);
    expect(kinds(person({ ...alone, closed }), { mine, servicesOn: false })).toEqual([]);
  });
  it('starting a course without a group makes it a studied course', () => {
    const d = person({ ...alone, readingHistory: history(1) });
    expect(kinds(d)).toEqual(['read']);
    expect(kinds(person({ ...alone, readingHistory: history(1), academicPoints: 12 }))).toEqual([
      'points',
      'read',
    ]);
  });
});

it('staff see waiting questions, never a student’s zero points', () => {
  const d = person({
    role: 'teacher',
    classId: '',
    academicPoints: undefined,
    readingHistory: undefined,
  });
  expect(kinds(d, { waiting: 4, mine: { library: 57 } })).toEqual([
    'questions',
    'start',
    'library',
  ]);
  expect(kinds(d, { waiting: 0, mine: { library: 57 } })).toEqual(['start', 'library']);
});

it('counts days to a deadline in Tashkent time', () => {
  expect(daysLeft('2026-12-24', NOW)).toBe(0);
  expect(daysLeft('2026-12-25', Date.UTC(2026, 11, 24, 18, 59))).toBe(1);
  expect(daysLeft('2026-12-25', Date.UTC(2026, 11, 24, 19, 1))).toBe(0);
  expect(daysLeft('yomon', NOW)).toBeUndefined();
});

describe('server sources', () => {
  const who = (id: string, role = 'student') =>
    ({
      id,
      uid: id,
      role,
      name: 'Sinov',
      classId: 'AP-1',
      learnerType: 'university',
    }) as unknown as Actor;
  const admin = who('owner', 'admin');
  const ali = who('legacy_ali');
  beforeAll(() => {
    process.env.STUDYQUEST_DEMO = 'true';
  });
  beforeEach(async () => {
    delete process.env.UNISTAY_MODULES;
    (await import('../lib/server/site-content')).resetSiteMemory();
  });
  it('returns only the asker’s own order and book, and nothing from a closed section', async () => {
    const { homeMine } = await import('../lib/server/home-facts');
    const { adminServices, manageServices } = await import('../lib/server/services');
    const { saveProgress, libraryCount } = await import('../lib/server/library');
    const { LIBRARY_CATALOG } = await import('../lib/library-catalog');
    // xizmatlar hali ochilmagan
    const empty = await homeMine(ali);
    expect(empty).toEqual({ library: await libraryCount() });
    await adminServices(admin, { op: 'show', shown: true });
    await adminServices(admin, { op: 'launch', open: true });
    const order = (title: string, due: string) =>
      manageServices(
        ali,
        {
          op: 'order',
          kind: 'taqdimot',
          title,
          text: 'Sinov uchun yetarli uzun matn',
          due,
          contact: '@x',
        },
        NOW,
      );
    await order('Uzoq ish', '2027-01-20');
    await order('Yaqin ish', '2026-12-28');
    let book = '';
    for (const b of LIBRARY_CATALOG) {
      const ok = await saveProgress(ali, { id: b.id, p: 30, n: 100, dt: 5 }, NOW).catch(() => null);
      if (!ok) continue;
      book = b.id;
      break;
    }
    expect(book).not.toBe('');
    const mine = await homeMine(ali);
    expect(mine.order).toEqual({ n: 2, title: 'Yaqin ish', stage: 'new', due: '2026-12-28' });
    expect(mine.book).toMatchObject({ id: book, percent: 30 });
    expect(mine.services).toBeGreaterThan(0);
    const other = await homeMine(who('legacy_vali'));
    expect(other.order).toBeUndefined();
    expect(other.book).toBeUndefined();
    process.env.UNISTAY_MODULES = '-services,-library';
    expect(await homeMine(ali)).toEqual({});
  });
  it('one broken source does not hide the others', async () => {
    const lib = await import('../lib/server/services');
    const spy = vi.spyOn(lib, 'openOrder').mockRejectedValue(new Error('baza'));
    const { homeMine } = await import('../lib/server/home-facts');
    expect((await homeMine(ali)).library).toBeGreaterThan(0);
    spy.mockRestore();
  });
});
