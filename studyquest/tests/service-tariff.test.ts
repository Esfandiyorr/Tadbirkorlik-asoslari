import { describe, expect, it } from 'vitest';
import { dueState, quoteOf, readyDay, realDay, shiftDay, type Tariff } from '../lib/service-tariff';

/* 🧮 14: hisoblagich — sintetik tarif, natija qo'lda hisoblangan (shu fayldagi izohlar). */
const slides: Tariff = {
  unit: 'slayd',
  base: 5000,
  min: 10,
  max: 60,
  extras: [
    { id: 'notes', name: ['Izohlar', 'Notes', 'Заметки'], price: 1000, unit: true, days: 1 },
    { id: 'print', name: ['Chop etish', 'Print', 'Печать'], price: 20000 },
    { id: 'video', name: ['Video', 'Video', 'Видео'], days: 2 },
  ],
  rush: { pct: 50, cut: 2 },
  days: 3,
  per: 10,
  fixes: 2,
};
describe('hisob-kitob', () => {
  it('faqat asosiy: 10 slayd × 5 000 = 50 000 so‘m, 3 ish kuni', () => {
    const q = quoteOf(slides, { qty: 10, extras: [], rush: false });
    expect(q).toMatchObject({ total: 50000, days: 3, fixes: 2, qty: 10 });
  });
  it('hajm oshsa: 25 slayd = 125 000; muddat 3 + ⌈15/10⌉ = 5 kun', () => {
    const q = quoteOf(slides, { qty: 25, extras: [], rush: false });
    expect(q).toMatchObject({ total: 125000, days: 5 });
  });
  it('qo‘shimcha va shoshilinch: (20×5 000 + 20×1 000 + 20 000) × 1,5 = 210 000; 3+1+1−2 = 3 kun', () => {
    const q = quoteOf(slides, { qty: 20, extras: ['notes', 'print'], rush: true });
    expect(q.total).toBe(210000);
    expect(q.days).toBe(3);
    expect(q.lines.map((l) => [l.k, l.sum])).toEqual([
      ['base', 100000],
      ['extra', 20000],
      ['extra', 20000],
      ['rush', 70000],
    ]);
  });
  it('narxi yozilmagan qo‘shimcha: jami nol emas — noma’lum (null)', () => {
    const q = quoteOf(slides, { qty: 10, extras: ['video'], rush: false });
    expect(q.total).toBeNull();
    expect(q.lines.find((l) => l.k === 'extra')!.sum).toBeNull();
    expect(q.days).toBe(5);
  });
  it('chegaradan tashqari hajm chegaraga keltiriladi, begona qo‘shimcha hisobga olinmaydi', () => {
    expect(quoteOf(slides, { qty: 5, extras: ['yoq'], rush: false })).toMatchObject({
      qty: 10,
      extras: [],
      total: 50000,
    });
    expect(quoteOf(slides, { qty: 999, extras: [], rush: false }).qty).toBe(60);
  });
  it('muddat bir kundan kam bo‘lmaydi', () => {
    const q = quoteOf({ ...slides, days: 1, per: 0 }, { qty: 10, extras: [], rush: true });
    expect(q.days).toBe(1);
  });
});
describe('kunlar (Toshkent vaqti)', () => {
  const FRI = Date.UTC(2026, 11, 25, 10, 0); // juma, 15:00
  it('ish kunlari sanaladi: jumadan 2 ish kuni — seshanba', () => {
    expect(readyDay(FRI, 2, [1, 2, 3, 4, 5])).toBe('2026-12-29');
    expect(readyDay(FRI, 2, [1, 2, 3, 4, 5, 6, 7])).toBe('2026-12-27');
  });
  it('kun Toshkentda almashadi: UTC 19:30 — ertangi sana', () => {
    expect(readyDay(Date.UTC(2026, 11, 28, 19, 30), 1, [1, 2, 3, 4, 5])).toBe('2026-12-30');
  });
  it('yaqin va o‘tgan muddat', () => {
    expect(dueState('2026-12-25', FRI)).toBe('near');
    expect(dueState('2026-12-26', FRI)).toBe('near');
    expect(dueState('2026-12-27', FRI)).toBeUndefined();
    expect(dueState('2026-12-24', FRI)).toBe('late');
  });
  it('sana haqiqiyligi va oy oxiri', () => {
    expect(realDay('2027-02-29')).toBe(false);
    expect(realDay('2028-02-29')).toBe(true);
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
  });
});
