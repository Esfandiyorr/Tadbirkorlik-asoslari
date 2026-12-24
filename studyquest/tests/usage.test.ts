import { describe, expect, it } from 'vitest';
import { homeFacts } from '@/lib/home-facts';
import {
  usageEventOk,
  usageSummary,
  VISIT_IDLE,
  visitAfter,
  type UsageEvent,
  type Visit,
} from '@/lib/usage';
import type { Data } from '@/lib/types';

/* 📈 11: jamlangan foydalanish sonlari — tashrif qanday sanaladi va ko'rinish qanday hisoblanadi. */
const step = (path: string, s: string) => [path, s, 'step'] as UsageEvent;
function play(events: [UsageEvent, number][], start: Visit | null = null) {
  let visit = start;
  const sent: string[] = [];
  for (const [e, at] of events) {
    const r = visitAfter(visit, e, at);
    visit = r.visit;
    sent.push(...r.send.map((x) => x.join('.')));
  }
  return { visit, sent };
}

describe('tashrif', () => {
  it('bir tashrifda bosqich bir marta sanaladi, 30 daqiqadan keyin — yangi tashrif', () => {
    const look = step('service', 'look');
    const { sent, visit } = play([
      [look, 1000],
      [look, 2000],
      [step('service', 'pick'), 3000],
      [step('service', 'pick'), 4000],
    ]);
    expect(sent).toEqual(['service.look.step', 'service.pick.step']);
    expect(play([[look, 4000 + VISIT_IDLE]], visit).sent).toEqual([]);
    expect(play([[look, 4001 + VISIT_IDLE]], visit).sent).toEqual(['service.look.step']);
  });
  it('kitob to‘g‘ridan-to‘g‘ri ochilsa oldingi bosqichlar ham sanaladi — keyingisi oldingisidan ko‘p chiqmaydi', () => {
    expect(play([[step('book', 'read'), 1]]).sent).toEqual([
      'book.look.step',
      'book.pick.step',
      'book.read.step',
    ]);
  });
  it('kursni o‘qiyotgan odam darsni bosh sahifadan ochsa «birinchi dars» yo‘liga kirmaydi', () => {
    const open: [UsageEvent, number][] = [
      [step('lesson', 'open'), 1],
      [step('lesson', 'done'), 2],
    ];
    expect(play(open).sent).toEqual([]);
    expect(play([[step('lesson', 'pick'), 0], ...open]).sent).toEqual([
      'lesson.look.step',
      'lesson.pick.step',
      'lesson.open.step',
      'lesson.done.step',
    ]);
  });
  it('texnik xato bosqichdan alohida va bir marta sanaladi', () => {
    const bad: UsageEvent = ['service', 'done', 'error'];
    expect(
      play([
        [bad, 1],
        [bad, 2],
        [['site', 'part', 'error'], 3],
      ]).sent,
    ).toEqual(['service.done.error', 'site.part.error']);
  });
  it('faqat ma’lum hodisalar qabul qilinadi', () => {
    expect(usageEventOk('book', 'read', 'step')).toBe(true);
    expect(usageEventOk('book', 'fill', 'step')).toBe(false);
    expect(usageEventOk('site', 'part', 'step')).toBe(false);
    expect(usageEventOk('toString', 'look', 'step')).toBe(false);
    expect(usageEventOk('service', 'look', 'ism')).toBe(false);
  });
});

describe('ko‘rinish', () => {
  const row = (path: string, s: string, n: number, kind = 'step') => ({ path, step: s, kind, n });
  it('ko‘rib chiqib tanlamagan «boshlagan» emas; to‘xtagan joyi va xatolar alohida', () => {
    const { paths, site } = usageSummary([
      row('service', 'look', 40),
      row('service', 'pick', 12),
      row('service', 'fill', 9),
      row('service', 'done', 7),
      row('service', 'done', 2, 'error'),
      row('lesson', 'look', 5),
      row('site', 'part', 3, 'error'),
    ]);
    const [service, book, lesson] = paths;
    expect(service).toMatchObject({ browsed: 28, started: 12, finished: 7 });
    expect(service.steps.map((s) => [s.step, s.n, s.left])).toEqual([
      ['pick', 12, 3],
      ['fill', 9, 2],
      ['done', 7, 0],
    ]);
    expect(service.errors).toEqual([{ step: 'done', n: 2 }]);
    expect(book).toMatchObject({ browsed: 0, started: 0, finished: 0, errors: [] });
    // kursni tanlamagan odam boshlamagan — muvaffaqiyatsiz ham emas
    expect(lesson).toMatchObject({ browsed: 5, started: 0, finished: 0 });
    expect(site).toBe(3);
  });
  it('yarim tunda o‘tgan tashrif manfiy son bermaydi', () => {
    const [service] = usageSummary([row('service', 'pick', 1), row('service', 'done', 2)]).paths;
    expect(service).toMatchObject({ browsed: 0, started: 1, finished: 1 });
    expect(service.steps.every((s) => s.left >= 0)).toBe(true);
  });
});

describe('bosh sahifa', () => {
  const d = (role: string) =>
    ({ user: { id: 'a', role }, courses: [], lessons: [], progress: [] }) as unknown as Data;
  const facts = (role: string, usage?: { done: number; started: number }) =>
    homeFacts({ d: d(role), max: 3, mine: { usage }, open: [], now: 0 }).map((f) => f.kind);
  it('administratorga 7 kunlik ko‘rsatkich; ma’lumot bo‘lmasa chiqmaydi', () => {
    expect(facts('admin', { done: 3, started: 4 })).toEqual(['usage']);
    expect(facts('admin')).toEqual([]);
    expect(facts('teacher', { done: 3, started: 4 })).toEqual([]);
    expect(facts('student', { done: 3, started: 4 })).toEqual([]);
  });
});
