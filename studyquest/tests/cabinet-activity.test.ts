import { describe, expect, it } from 'vitest';
import { activityOf } from '@/lib/cabinet-activity';
import type { CabinetFeed } from '@/lib/cabinet';
import { agoText, dateText } from '@/lib/points';

/* 🕘 Kabinetdagi «So'nggi faollik»: manbalarning o'z vaqtlari bitta ro'yxatda, eng yangisi tepada. */
const now = Date.parse('2026-12-24T10:00:00+05:00');
const h = 3600_000;
const ok = <T>(v: T) => ({ ok: true as const, v });
const feed: CabinetFeed = {
  orders: ok([{ id: 'o1', title: 'Taqdimot', stage: 'review', active: true, at: now - 2 * h }]),
  asks: ok([{ ref: 'x~1', title: 'Soliqlar', status: 'answered', at: now - 30 * h, reply: true }]),
  chat: ok({ at: now - 50 * h }),
  books: ok([{ id: 'kitob', title: 'Biznes-reja', at: now - 5 * h, page: 12 }]),
  certs: ok([{ id: 'ABC-1', at: now - 90 * h, pct: 84 }]),
};
const places = {
  kurs: {
    course: 'kurs',
    courseTitle: 'Kurs',
    lesson: 'm2',
    lessonTitle: 'G‘oya',
    topic: 2,
    slide: 6,
    slides: 20,
    at: now - h,
  },
};

describe('so‘nggi faollik', () => {
  it('puts every source in one list, the newest first', () => {
    const list = activityOf({ feed, places, chatHref: 'support', now });
    expect(list.map((x) => x.kind)).toEqual(['lesson', 'order', 'book', 'ask', 'chat', 'cert']);
    expect(list.map((x) => x.href)).toEqual([
      'lesson/m2/7',
      'services/mine/o1',
      expect.stringContaining('kitob'),
      'savollar/x~1',
      'support',
      'sertifikat/ABC-1',
    ]);
  });
  it('leaves out failed or closed sources and entries without a real time', () => {
    const list = activityOf({
      feed: {
        orders: { ok: false },
        books: ok([
          { id: 'a', title: 'Vaqtsiz', at: 0 },
          { id: 'b', title: 'Kelajak', at: now + 5 * 24 * h },
        ]),
        chat: ok(null),
      } as CabinetFeed,
      chatHref: 'support',
      now,
    });
    expect(list).toEqual([]);
    expect(activityOf({ feed: null, chatHref: 'support', now })).toEqual([]);
  });
});

describe('kun yozuvi', () => {
  it('counts days by the Tashkent calendar, not by 24 hours', () => {
    const at = (s: string) => Date.parse(s + '+05:00');
    expect(agoText(at('2026-12-24T00:10:00'), 'uz', now)).toBe('Bugun');
    expect(agoText(at('2026-12-23T23:50:00'), 'uz', now)).toBe('Kecha');
    expect(agoText(at('2026-12-21T12:00:00'), 'uz', now)).toBe('3 kun oldin');
    expect(agoText(at('2026-12-21T12:00:00'), 'en', now)).toBe('3 days ago');
    expect(agoText(at('2026-12-17T12:00:00'), 'uz', now)).toBe('17-dekabr, 2026');
    // qurilma soati orqada: kelajakdagi vaqt «Bugun» bo'lib turadi
    expect(agoText(now + 3 * h, 'uz', now)).toBe('Bugun');
  });
  it('writes the date in three languages', () => {
    const at = Date.parse('2026-09-11T21:00:00Z'); // Toshkentda 12-sentabr
    expect(dateText(at, 'uz')).toBe('12-sentabr, 2026');
    expect(dateText(at, 'en')).toMatch(/12, 2026$/);
    expect(dateText(at, 'ru')).toMatch(/^12 .+ 2026$/);
  });
});
