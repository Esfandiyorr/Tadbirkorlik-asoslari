import { describe, expect, it } from 'vitest';
import { bpsText, money, payeeFull, percentOff, splitNet, toTiyin } from '@/lib/commerce/money';
import { stamp, tashDay, tashMs, tashTime } from '@/lib/commerce/time';
import { DEFAULT_SETTINGS, missingSettings, readSettings } from '@/lib/commerce/settings';
import { barsOf, niceTop } from '@/components/admin/finance/chart';
import { sumInput, sumValue } from '@/components/admin/finance/common';

/* 💰 15/16.1: pul arifmetikasi — butun tiyin, ulush yig'indisi har doim asosga teng. */
const som = (n: number) => toTiyin(n);

describe('ulushlar', () => {
  it('namuna foizlar: 70/30, 80/20, 90/10 va 0/100', () => {
    for (const [bps, want] of [
      [7000, 70_000],
      [8000, 80_000],
      [9000, 90_000],
      [0, 0],
    ] as const) {
      const full = payeeFull(som(100_000), som(100_000), bps);
      expect(full).toBe(som(want));
      const s = splitNet(som(100_000), { amount: som(100_000), payeeFull: full });
      expect(s).toEqual({ payee: som(want), platform: som(100_000 - want), surplus: 0 });
    }
  });
  it('100 000 so‘m, 20% chegirma, 80/20 → 64 000 / 16 000; 20 000 qaytarilsa 48 000 / 12 000', () => {
    const list = som(100_000),
      amount = list - percentOff(list, 20);
    expect(amount).toBe(som(80_000));
    const p = { amount, payeeFull: payeeFull(list, amount, 8000) };
    expect(splitNet(amount, p)).toEqual({ payee: som(64_000), platform: som(16_000), surplus: 0 });
    expect(splitNet(amount - som(20_000), p)).toEqual({
      payee: som(48_000),
      platform: som(12_000),
      surplus: 0,
    });
  });
  it('chegirmani kim ko‘tarishi: ikkalasi, platforma yoki sotuvchi', () => {
    const at = (by: 'shared' | 'platform' | 'payee') =>
      payeeFull(som(100_000), som(80_000), 8000, by);
    expect(at('shared')).toBe(som(64_000));
    expect(at('platform')).toBe(som(80_000));
    expect(at('payee')).toBe(som(60_000));
    // chegirma sotuvchi ulushidan katta bo'lsa ham manfiy bo'lmaydi
    expect(payeeFull(som(100_000), som(10_000), 5000, 'payee')).toBe(0);
  });
  it('har qanday foiz va bo‘lak to‘lovda yig‘indi asosga teng', () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let i = 0; i < 3000; i++) {
      const amount = 1 + rnd(9_000_000_00),
        bps = rnd(10001);
      const p = { amount, payeeFull: payeeFull(amount, amount, bps) };
      let before = splitNet(0, p),
        sumPayee = 0,
        sumPlatform = 0,
        net = 0;
      for (let k = 0; k < 4; k++) {
        // to'lov ham, qaytarish ham: har qator — «bo'lishi kerak» ulushning farqi
        net = Math.max(0, net + rnd(amount) - (k === 2 ? rnd(amount) : 0));
        const now = splitNet(net, p);
        sumPayee += now.payee - before.payee;
        sumPlatform += now.platform - before.platform;
        before = now;
      }
      expect(sumPayee + sumPlatform + before.surplus).toBe(net);
      expect(sumPayee).toBeGreaterThanOrEqual(0);
      expect(before.payee).toBeLessThanOrEqual(p.payeeFull);
    }
  });
  it('ikkinchi tushum ulushga qo‘shilmaydi — ortiqcha bo‘lib turadi', () => {
    const p = { amount: som(50_000), payeeFull: som(40_000) };
    expect(splitNet(som(100_000), p)).toEqual({
      payee: som(40_000),
      platform: som(10_000),
      surplus: som(50_000),
    });
  });
});

describe('yozuv va vaqt', () => {
  it('summa va foiz yozilishi', () => {
    expect(money(som(28_500_000))).toBe('28 500 000 so‘m');
    expect(money(8_000_050, 'ru')).toBe('80 000,50 сум');
    expect(money(-som(5000), 'en')).toBe('−5 000 UZS');
    expect(bpsText(1250)).toBe('12,5%');
    expect(sumValue(sumInput('1250000.5'))).toBe(1_250_000.5);
    expect(sumInput('80 000 so‘m')).toBe('80 000');
  });
  it('sana va vaqt Toshkent bo‘yicha', () => {
    const t = Date.UTC(2026, 11, 24, 20, 30); // Toshkentda 25-dekabr 01:30
    expect([tashDay(t), tashTime(t)]).toEqual(['2026-12-25', '01:30']);
    expect(tashMs('2026-12-25', '01:30')).toBe(t);
    expect(stamp(t)).toBe('25.12.2026 01:30');
    expect(tashMs('2026-02-31')).toBeNull();
    expect(tashMs('2026-12-25', '24:00')).toBeNull();
  });
});

describe('sozlama va grafik', () => {
  it('egasi tasdiqlamagan qiymatlar taxmin qilinmaydi', () => {
    expect(missingSettings(DEFAULT_SETTINGS)).toEqual([
      'refundDays',
      'holdDays',
      'payoutMin',
      'docDays',
      'referral',
    ]);
    // buzuq yozuv butun sozlamani yiqitmaydi va noto'g'ri qiymat o'tmaydi
    expect(readSettings({ refundDays: 14, holdDays: -3, docDays: 'x' })).toMatchObject({
      refundDays: 14,
      holdDays: null,
      docDays: null,
    });
  });
  it('ustunlar yig‘indisi davr tushumiga teng, kelajak kunlari chiqmaydi', () => {
    const none = { refunds: 0, fees: 0, teachers: 0, executors: 0, platform: 0, surplus: 0 };
    const days = [
      { day: '2026-12-03', income: 500, expenses: 0, ...none },
      { day: '2026-12-24', income: 700, expenses: 0, ...none },
    ];
    const base = { days, today: { day: '2026-12-24', income: 700, refunds: 0 } };
    const month = barsOf({ ...base, from: '2026-12-01', to: '2026-12-31' });
    expect(month).toHaveLength(24);
    expect(month.reduce((n, b) => n + b.income, 0)).toBe(1200);
    const year = barsOf({ ...base, from: '2026-01-01', to: '2026-12-31' });
    expect(year).toHaveLength(12);
    expect(year[11]).toMatchObject({ name: 'dek', income: 1200 });
    expect(niceTop(som(1_250_000))).toBe(som(2_000_000));
    expect(niceTop(0)).toBe(som(1));
  });
});
