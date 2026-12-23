import { describe, expect, it } from 'vitest';
import { academicRecord } from '@/lib/server/academic';
import { catalog } from '@/lib/seed';
import { mergeTopic, pointsDay, topicScore, type TopicData } from '@/lib/unistay/lesson-score';

/* 🏅 Dars bali: yangi serverdagi hisob asl formulaga (dvigatel markOf va academicRecord) teng; brauzer yuborgan
   yozuvdan faqat ma'noli qismi olinadi. */
const m1 = { slides: 18, quiz: 15 };
const seq = (n: number, k: string) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [k + i, 1]));

describe('dars bali', () => {
  it('30 — slaydlar, 20 — vaqt, 50 — test; to‘liq mavzu 100 ball', () => {
    expect(topicScore(m1, { sl: seq(18, 'slide') }).points).toBe(30);
    expect(topicScore(m1, { tm: { d1: 1800 } }).points).toBe(10);
    expect(topicScore(m1, { tm: { d1: 3000, d2: 3000 } }).points).toBe(20);
    expect(topicScore(m1, { ac: seq(15, 'test') }).points).toBe(50);
    expect(
      topicScore(m1, { sl: seq(18, 'slide'), tm: { d: 3600 }, ac: seq(15, 'test') }).points,
    ).toBe(100);
    // krossvordning umumiy belgisi (xwAll) alohida savol emas
    expect(topicScore({ slides: 18, quiz: 18 }, { ac: { xw0: 4, xwAll: 15 } }).correct).toBe(1);
  });

  it('har mavzuda asl hisob (academicRecord) bilan bir xil', () => {
    for (const t of catalog.topics as { id: string; slides: number; quiz: number }[])
      for (const [s, sec, q] of [
        [1, 10, 0],
        [7, 1234, 4],
        [t.slides, 3599, t.quiz - 1],
        [t.slides, 9000, t.quiz],
      ]) {
        const data: TopicData = {
          sl: seq(s, 'slide'),
          tm: { d1: sec },
          ac: seq(q, t.id === 'm4' ? 'xw' : t.id === 'm5' ? 'task' : 'test'),
        };
        const h = academicRecord('x', {
          name: 'A',
          status: 'ok',
          learnerType: 'university',
          prog: { [t.id]: data },
        }).readingHistory[t.id];
        expect([t.id, h.score]).toEqual([t.id, topicScore(t, data).points]);
      }
  });

  it('birlashtirish: hech narsa kamaymaydi, notanish kalit va ortiqcha slayd tashlanadi', () => {
    const stored: TopicData = { sl: { slide0: 1 }, ac: { test1: 5 }, tm: { d1: 100 }, qa: 1 };
    const out = mergeTopic(
      m1,
      stored,
      {
        sl: { slide1: 1, slide18: 1, slide99: 1, __proto: 1 } as Record<string, number>,
        ac: { test2: 999, total: 100, slide3: 1 },
        nw: { slide1: 1, test2: 1, test7: 1 },
        tm: { d1: 130, 'yomon kalit': 50 },
        qa: 0,
        f: 5,
      },
      60,
    );
    expect(out).toEqual({
      sl: { slide0: 1, slide1: 1 },
      ac: { test1: 5, test2: 20 },
      nw: { slide1: 1, test2: 1 },
      tm: { d1: 130 },
      qa: 1,
      f: 5,
    });
    // asl yozuv o'zgarmaydi
    expect(stored.sl).toEqual({ slide0: 1 });
  });

  it('vaqt haqiqiy o‘tgan vaqtdan tez o‘smaydi; test boshlanmasdan javob hisoblanmaydi', () => {
    expect(mergeTopic(m1, {}, { tm: { d1: 3600 } }, 30).tm).toEqual({ d1: 75 });
    // keyingi so'rovlarda qolgani haqiqiy vaqt o'tgani sari qo'shiladi
    expect(mergeTopic(m1, { tm: { d1: 75 } }, { tm: { d1: 3600 } }, 600).tm).toEqual({ d1: 720 });
    // ikki qurilma birga ham chegaradan oshmaydi
    const two = mergeTopic(m1, {}, { tm: { d1: 500, d2: 500 } }, 100).tm!;
    expect(two.d1 + (two.d2 || 0)).toBe(145);
    expect(mergeTopic(m1, {}, { ac: { test0: 5 } }, 10).ac).toBeUndefined();
    expect(mergeTopic(m1, {}, { ac: { test0: 5 }, qa: 1 }, 10).ac).toEqual({ test0: 5 });
    expect(mergeTopic(m1, {}, { ac: { xw0: 4 } }, 10).ac).toEqual({ xw0: 4 });
  });

  it('kun Toshkent vaqti bilan almashadi', () => {
    expect(pointsDay(Date.UTC(2026, 11, 23, 18, 59))).toBe('2026-12-23');
    expect(pointsDay(Date.UTC(2026, 11, 23, 19, 0))).toBe('2026-12-24');
  });
});
