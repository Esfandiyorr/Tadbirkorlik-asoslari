import { describe, expect, it } from 'vitest';
import type { CabinetFeed, CabinetOrder } from '../lib/cabinet';
import type { Place } from '../lib/learn';
import type { Data, LessonAccess, ReadingHistory, User } from '../lib/types';
import {
  deadlines,
  freshAccount,
  groupState,
  learns,
  seesRanking,
  toDo,
  todayItems,
  type TodayInput,
} from '../lib/today';
import { course, extraCourses, extraLessons, lessons } from '../lib/seed';

/* 📌 12: «Bugun» tartibi — muddati o'tgan yoki bugun tugaydigan, javob kutayotgan, davom ettiriladigan. Bir hodisa —
   bitta qator. Muddat Toshkent vaqtida. */
// 2026-12-24 01:30 Toshkent = 2026-12-23 20:30 UTC: UTC kuni hali kecha
const NOW = Date.UTC(2026, 11, 23, 20, 30);
const HOUR = 3600000;
const history = (n = 0) =>
  Object.fromEntries(
    lessons.map((l, i) => [
      l.id,
      {
        seenSlides: i < n ? 5 : 0,
        totalSlides: l.slideCount,
        lastSlide: 0,
        seconds: 0,
        correctAnswers: 0,
        status: i < n ? 'reading' : 'new',
      } as unknown as ReadingHistory,
    ]),
  );
const person = (u: Partial<User> = {}, d: Partial<Data> = {}): Data =>
  ({
    courses: [course, ...extraCourses],
    lessons: [...lessons, ...extraLessons],
    course: { ok: true, via: 'student' },
    cabinet: true,
    user: {
      id: 'a',
      name: 'Sinov',
      role: 'student',
      classId: 'SN-1',
      learnerType: 'university',
      readingHistory: history(),
      ...u,
    },
    ...d,
  }) as unknown as Data;
/** Kursga kirmagan yangi odam. */
const alone = (d: Partial<Data> = {}) =>
  person(
    { classId: '', learnerType: 'independent' },
    { course: { ok: false, pending: null, join: true }, ...d },
  );
const place = (n: number, at: number): Place => ({
  course: course.id,
  courseTitle: course.title,
  lesson: lessons[n].id,
  lessonTitle: lessons[n].title,
  topic: n + 1,
  slide: 6,
  slides: 20,
  at,
});
const access = (o: Record<number, Partial<LessonAccess>>) =>
  Object.fromEntries(
    Object.entries(o).map(([n, a]) => [lessons[Number(n)].id, { state: 'score', ...a }]),
  ) as unknown as Data['lessonAccess'];
const order = (id: string, o: Partial<CabinetOrder> = {}): CabinetOrder => ({
  id,
  title: 'Buyurtma ' + id,
  stage: 'work',
  active: true,
  at: NOW - 5 * HOUR,
  ...o,
});
const feed = (f: CabinetFeed = {}): CabinetFeed => ({
  orders: { ok: true, v: [] },
  asks: { ok: true, v: [] },
  chat: { ok: true, v: null },
  books: { ok: true, v: [] },
  certs: { ok: true, v: [] },
  ...f,
});
const input = (d: Data, i: Partial<TodayInput> = {}): TodayInput => ({
  d,
  feed: feed(),
  chatHref: 'course/x/xabar',
  now: NOW,
  ...i,
});
const keys = (i: TodayInput) => todayItems(i).map((x) => x.key);

describe('«Bugun» tartibi', () => {
  const full = () =>
    input(
      person(
        {},
        { lessonAccess: access({ 2: { due: NOW + 20 * HOUR }, 3: { due: NOW + 40 * HOUR } }) },
      ),
      {
        place: place(0, NOW - HOUR),
        practice: { open: true, due: 3, active: false, today: null } as never,
        feed: feed({
          orders: {
            ok: true,
            v: [
              order('kutmoqda', { stage: 'new', at: NOW - HOUR }),
              order('narx', { stage: 'seen', need: 'price', at: NOW - 9 * HOUR }),
              order('kechikkan', { due: '2026-12-22' }),
              order('bugun', { due: '2026-12-24' }),
              order('ertaga', { due: '2026-12-25' }),
              order('yopilgan', { stage: 'done', active: false, due: '2026-12-01' }),
            ],
          },
          asks: {
            ok: true,
            v: [
              { ref: 'q1', title: 'A', status: 'answered', at: NOW - 2 * HOUR, reply: true },
              { ref: 'q2', title: 'B', status: 'sent', at: NOW - HOUR, wait: true },
              { ref: 'q3', title: 'C', status: 'answered', at: NOW - HOUR },
            ],
          },
          books: {
            ok: true,
            v: [{ id: 'k', title: 'Kitob', at: NOW - 2 * HOUR, page: 12, pages: 80 }],
          },
        }),
      },
    );
  it('puts overdue and due today first, then answers, then study to continue', () => {
    expect(keys(full())).toEqual([
      'order:kechikkan',
      // ikkalasi bugun tugaydi: vaqti yaqini oldin
      'lesson:' + lessons[2].id,
      'order:bugun',
      // o'zidan kutilayotgani (yangisi oldin), keyin xodimdan kutilayotgani
      'ask:q1',
      'order:narx',
      'order:kutmoqda',
      'ask:q2',
      'lesson:' + lessons[0].id,
      'practice',
      'book:k',
      'order:ertaga',
    ]);
    // faqat odamning o'zi bajaradiganlari sanaladi
    expect(toDo(todayItems(full()))).toBe(8);
  });
  it('counts the day in Tashkent time, not in UTC', () => {
    const d = (due: number) =>
      input(person({}, { lessonAccess: access({ 1: { due } }), courses: [course] }), {
        place: undefined,
      });
    const topic = (i: TodayInput) => todayItems(i).filter((x) => x.kind === 'topic').length;
    // Toshkentda 24-dekabr 23:59 — bugun; 25-dekabr 00:30 — ertaga (UTC bo'yicha u ham 24-dekabr)
    expect(topic(d(Date.UTC(2026, 11, 24, 18, 59)))).toBe(1);
    expect(topic(d(Date.UTC(2026, 11, 24, 19, 30)))).toBe(0);
    expect(deadlines(d(Date.UTC(2026, 11, 24, 19, 30)))[0].days).toBe(1);
  });
  it('shows one event once: a topic due today is the lesson I stopped at', () => {
    const i = input(person({}, { lessonAccess: access({ 4: { due: NOW + HOUR } }) }), {
      place: place(4, NOW - HOUR),
    });
    const list = todayItems(i);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ kind: 'topic', rank: 1, place: { slide: 6 } });
    expect(list[0].href).toContain('/7');
  });
  it('skips finished topics, delivered orders’ deadlines and closed lessons', () => {
    const h = history();
    Object.assign(h[lessons[1].id], { legacyTotal: 100, total: 100 });
    const d = person({ closed: ['lessons'] } as Partial<User>, {
      lessonAccess: access({ 1: { due: NOW + HOUR } }),
    });
    expect(keys(input(d, { place: place(1, NOW) }))).toEqual([]);
    const ready = order('tayyor', { stage: 'review', need: 'ready', due: '2026-12-20' });
    const [x] = todayItems(input(alone(), { feed: feed({ orders: { ok: true, v: [ready] } }) }));
    expect(x).toMatchObject({ kind: 'order', rank: 2, need: 'ready' });
    expect(x).not.toHaveProperty('days');
  });
  it('does not offer a lesson that is no longer open', () => {
    const locked = person({}, { lessonAccess: access({ 0: { state: 'locked' } }) });
    expect(
      keys(input(locked, { place: place(0, NOW) })).filter((k) => k === 'lesson:' + lessons[0].id),
    ).toEqual([]);
    expect(keys(input(alone(), { place: place(0, NOW) }))).toEqual([]);
  });
  it('respects the administrator’s switch for topic reminders', () => {
    const d = person(
      { readingHistory: history(1) },
      { lessonAccess: access({ 1: { due: NOW + HOUR } }) },
    );
    expect(keys(input(d))).toHaveLength(1);
    expect(keys(input(d, { topics: false }))).toHaveLength(0);
  });
});

describe('kim nimani ko‘radi', () => {
  it('treats a new account as fresh and never invents a task', () => {
    const i = input(alone());
    const list = todayItems(i);
    expect(list).toEqual([]);
    expect(learns(i.d)).toBe(false);
    expect(freshAccount(i, list)).toBe(true);
    // ma'lumot kelmagan yoki qisman kelgan bo'lsa — «yangi hisob» deyilmaydi
    expect(freshAccount({ ...i, feed: null }, [])).toBe(false);
    expect(freshAccount({ ...i, feed: feed({ orders: { ok: false } }) }, [])).toBe(false);
  });
  it('shows an order-only person their order and a saved book, not a course', () => {
    const i = input(alone(), {
      feed: feed({
        orders: { ok: true, v: [order('bir', { stage: 'work' })] },
        books: { ok: true, v: [{ id: 'k', title: 'Kitob', at: NOW, saved: true }] },
      }),
    });
    const list = todayItems(i);
    expect(list.map((x) => x.kind).sort()).toEqual(['order', 'saved']);
    expect(toDo(list)).toBe(0);
    expect(freshAccount(i, list)).toBe(false);
  });
  it('invites a learner without a group to the first topic, and keeps the group states apart', () => {
    const none = person(
      { classId: '', learnerType: 'independent' },
      { course: { ok: true, via: 'grant' } },
    );
    expect(todayItems(input(none))[0]).toMatchObject({
      kind: 'begin',
      key: 'lesson:' + lessons[0].id,
    });
    expect(groupState(none)).toMatchObject({ state: 'none' });
    const pending = person(
      { classId: '', learnerType: 'independent' },
      { course: { ok: true, via: 'grant', group: 'SN-2' } },
    );
    expect(groupState(pending)).toMatchObject({ state: 'pending', group: 'SN-2' });
    expect(groupState(person())).toMatchObject({ state: 'approved', group: 'SN-1' });
    expect(groupState(alone())).toMatchObject({ state: 'out' });
    expect([none, pending, alone()].map(seesRanking)).toEqual([false, false, false]);
    expect(seesRanking(person())).toBe(true);
    // modul yopiq bo'lsa — avvalgidek
    expect(seesRanking({ ...none, cabinet: undefined })).toBe(true);
  });
});
