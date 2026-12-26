import { describe, expect, it } from 'vitest';
import {
  EMPTY_GRANT,
  EMPTY_PROFILE,
  daysTo,
  deadlineAt,
  goodUrl,
  grantChanges,
  grantData,
  grantGaps,
  grantProfile,
  matchGrant,
  openReminders,
  remindTime,
  ruleId,
  zonedMs,
  type GrantData,
  type GrantProfile,
  type MatchItem,
} from '@/lib/grants';
import { sampleGrant } from './fixtures/grants';

/* 🌍 17: katalogning sof qoidalari — moslik, muddat va vaqt mintaqasi. Ma'lumotlar sun'iy. */
const NOW = Date.parse('2026-12-26T08:00:00Z');
const g = (over: Partial<GrantData> = {}): GrantData => ({ ...sampleGrant, ...over });
const full: GrantProfile = {
  level: 'bachelor',
  fields: ['business'],
  gpa: { value: 4.6, scale: '5' },
  langs: [{ lang: 'en', level: 'B2', test: 'ielts', score: 6.5 }],
};
const of = (grant: GrantData, p: GrantProfile, on: MatchItem['on'], answers = {}) =>
  matchGrant(grant, p, answers).items.find((x) => x.on === on);

describe('17: moslik — bandma-band va taxminsiz', () => {
  it('to‘liq profil: hamma majburiy talab mos, hisob ochiq', () => {
    const m = matchGrant(g(), full);
    expect(m.state).toBe('ok');
    expect(m.items.map((x) => [x.on, x.state])).toEqual([
      ['level', 'ok'],
      ['field', 'ok'],
      ['gpa', 'ok'],
      ['lang', 'ok'],
    ]);
    expect([m.ok, m.must]).toEqual([4, 4]);
    // foiz yoki ehtimol degan maydon umuman yo'q
    expect(Object.keys(m).sort()).toEqual(['items', 'must', 'ok', 'state']);
  });
  it('majburiy til talabi bajarilmasa — «no», boshqa hammasi mos bo‘lsa ham', () => {
    const low = { ...full, langs: [{ ...full.langs[0], level: 'B1' as const, score: 5.5 }] };
    const m = matchGrant(g(), low);
    expect(m.state).toBe('no');
    expect(of(g(), low, 'lang')).toMatchObject({ state: 'no', why: 'low', must: true });
    // afzal (majburiy bo'lmagan) til arizani to'smaydi, lekin ro'yxatda ko'rinadi
    const soft = g({ langs: [{ ...sampleGrant.langs[0], must: false }] });
    expect(matchGrant(soft, low).state).toBe('ok');
    expect(of(soft, low, 'lang')).toMatchObject({ state: 'no', must: false });
  });
  it('GPA: shkala noma’lum yoki har xil bo‘lsa aylantirilmaydi', () => {
    const gpa = (over: Partial<GrantData>, have: GrantProfile['gpa'] = full.gpa) =>
      of(g(over), { ...full, gpa: have }, 'gpa');
    expect(gpa({ gpa: { min: 4, scale: '' } })).toMatchObject({
      state: 'missing',
      why: 'scale-source',
    });
    expect(gpa({}, { value: 4.6, scale: '' })).toMatchObject({ state: 'missing', why: 'scale-me' });
    expect(gpa({ gpa: { min: 3, scale: '4' } })).toMatchObject({ state: 'missing', why: 'scales' });
    expect(gpa({ gpaNeed: 'unknown', gpa: null })).toMatchObject({
      state: 'missing',
      why: 'source',
    });
    expect(gpa({}, null)).toMatchObject({ state: 'missing', why: 'empty' });
    expect(gpa({}, { value: 3.9, scale: '5' })).toMatchObject({ state: 'no', why: 'low' });
    expect(gpa({ gpaNeed: 'none', gpa: null })).toBeUndefined();
  });
  it('til testi boshqasiga aylantirilmaydi, daraja yoki test — bittasi yetarli', () => {
    const only = g({
      langs: [{ lang: 'en', must: true, level: '', tests: [{ t: 'toefl', min: 90 }] }],
    });
    expect(of(only, full, 'lang')).toMatchObject({ state: 'missing', why: 'test' });
    const level = {
      ...full,
      langs: [{ lang: 'en' as const, level: 'C1' as const, test: '' as const, score: null }],
    };
    expect(of(g(), level, 'lang')).toMatchObject({ state: 'ok' });
    // JLPT: kichik raqam — yuqori daraja
    const ja = g({
      langs: [{ lang: 'ja', must: true, level: '', tests: [{ t: 'jlpt', min: 2 }] }],
    });
    const jp = (score: number) => ({
      ...full,
      langs: [{ lang: 'ja' as const, level: '' as const, test: 'jlpt' as const, score }],
    });
    expect(of(ja, jp(1), 'lang')).toMatchObject({ state: 'ok' });
    expect(of(ja, jp(3), 'lang')).toMatchObject({ state: 'no' });
    expect(of(g({ langNeed: 'unknown', langs: [] }), full, 'lang')).toMatchObject({
      why: 'source',
    });
  });
  it('bo‘sh profil — hammasi «ma’lumot yetishmaydi», hech biri «mos» emas', () => {
    const m = matchGrant(g(), EMPTY_PROFILE);
    expect(m.state).toBe('missing');
    expect(m.items.every((x) => x.state === 'missing')).toBe(true);
    expect(m.ok).toBe(0);
  });
  it('boshqa shartga odam o‘zi javob beradi; matni o‘zgarsa eski javob o‘tmaydi', () => {
    const rule = 'O‘zbekiston fuqarosi bo‘lish';
    const one = g({ rules: [rule] });
    expect(matchGrant(one, full).state).toBe('missing');
    expect(matchGrant(one, full, { [ruleId(rule)]: true }).state).toBe('ok');
    expect(matchGrant(one, full, { [ruleId(rule)]: false }).state).toBe('no');
    const next = g({ rules: ['35 yoshdan oshmagan bo‘lish'] });
    expect(matchGrant(next, full, { [ruleId(rule)]: true }).state).toBe('missing');
  });
});

describe('17: muddat va vaqt mintaqasi', () => {
  const at = (day: string, time: string, tz: string) =>
    new Date(deadlineAt({ state: 'date', day, time, tz: tz as never })!).toISOString();
  it('soat ko‘rsatilgan mintaqada o‘qiladi, yozgi vaqt bilan', () => {
    expect(new Date(zonedMs('2027-01-15', '23:59', 'Europe/Berlin')!).toISOString()).toBe(
      '2027-01-15T22:59:00.000Z',
    );
    expect(new Date(zonedMs('2027-07-15', '23:59', 'Europe/Berlin')!).toISOString()).toBe(
      '2027-07-15T21:59:00.000Z',
    );
    expect(zonedMs('2027-02-31', '10:00', 'UTC')).toBeNull();
    expect(at('2027-01-15', '23:59', 'Asia/Tashkent')).toBe('2027-01-15T18:59:59.999Z');
  });
  it('soati yoki mintaqasi yozilmagan bo‘lsa kun tugamaguncha arxivlanmaydi', () => {
    expect(at('2027-01-15', '', 'Asia/Tashkent')).toBe('2027-01-15T18:59:59.999Z');
    // mintaqa noma'lum: dunyoning oxirgi nuqtasida ham kun tugashi kutiladi
    expect(at('2027-01-15', '', '')).toBe('2027-01-16T11:59:59.999Z');
  });
  it('noma’lum va doimiy muddatda kun ham, eslatma ham to‘qilmaydi', () => {
    for (const state of ['unknown', 'rolling'] as const) {
      const d = { state, day: '', time: '', tz: '' as const };
      expect(deadlineAt(d)).toBeNull();
      expect(daysTo(d, NOW)).toBeNull();
      expect(openReminders(d, NOW)).toEqual([]);
    }
  });
  it('qolgan kun Toshkent bo‘yicha, eslatma — soat 09:00 da', () => {
    const d = { state: 'date', day: '2027-01-05', time: '23:59', tz: 'America/New_York' } as const;
    // Nyu-Yorkdagi 5-yanvar 23:59 — Toshkentda 6-yanvar 09:59
    expect(daysTo(d, NOW)).toBe(11);
    expect(new Date(remindTime(d, 3)!).toISOString()).toBe('2027-01-03T04:00:00.000Z');
    expect(openReminders(d, NOW)).toEqual([7, 3, 1]);
  });
});

describe('17: yozuvni tekshirish', () => {
  it('to‘liq yozuvda kamchilik yo‘q, bo‘shida hammasi aytiladi', () => {
    expect(grantGaps(g(), NOW)).toEqual([]);
    expect(grantGaps(EMPTY_GRANT, NOW)).toEqual([
      'title',
      'org',
      'countries',
      'fields',
      'levels',
      'about',
      'url',
    ]);
    expect(grantGaps(g({ deadline: { ...sampleGrant.deadline, day: '2026-12-01' } }), NOW)).toEqual(
      ['deadline'],
    );
    // soat bor, mintaqa yo'q — aniq payt noma'lum
    expect(grantGaps(g({ deadline: { ...sampleGrant.deadline, tz: '' } }), NOW)).toEqual([
      'deadline',
    ]);
    expect(grantGaps(g({ gpa: { min: 4.5, scale: '4' } }), NOW)).toEqual(['gpa']);
  });
  it('faqat rasmiy ko‘rinishdagi https havola', () => {
    expect(goodUrl('https://www.example.org/grants?id=1')).toBe(true);
    for (const bad of [
      'http://example.org',
      'https://localhost/x',
      'https://127.0.0.1/x',
      'https://user:pass@example.org',
      'https://example.org:8443/',
      'javascript:alert(1)',
      'example.org',
      '',
    ])
      expect(goodUrl(bad), bad).toBe(false);
  });
  it('holatga to‘g‘ri kelmaydigan qoldiqlar saqlanmaydi', () => {
    const v = grantData.parse({
      ...sampleGrant,
      gpaNeed: 'none',
      langNeed: 'none',
      fund: 'unknown',
      fields: ['any', 'business'],
      countries: ['DE', 'DE', 'XX'],
      deadline: { ...sampleGrant.deadline, state: 'unknown' },
    });
    expect(v).toMatchObject({
      gpa: null,
      langs: [],
      cover: [],
      fields: ['any'],
      countries: ['DE'],
      deadline: { state: 'unknown', day: '', time: '', tz: '' },
    });
  });
  it('o‘zgargan bandlar', () => {
    expect(grantChanges(g(), g())).toEqual([]);
    expect(
      grantChanges(
        g(),
        g({
          gpa: { min: 4.5, scale: '5' },
          deadline: { ...sampleGrant.deadline, day: '2027-04-01' },
        }),
      ),
    ).toEqual(['deadline', 'needs']);
  });
  it('profil: imkonsiz qiymat qabul qilinmaydi', () => {
    expect(grantProfile.safeParse(full).success).toBe(true);
    const bad = (over: Partial<GrantProfile>) =>
      expect(grantProfile.safeParse({ ...full, ...over }).success).toBe(false);
    bad({ gpa: { value: 6, scale: '5' } });
    bad({ langs: [{ lang: 'en', level: '', test: 'ielts', score: 9.5 }] });
    bad({ langs: [{ lang: 'de', level: '', test: 'ielts', score: 7 }] });
    bad({ langs: [full.langs[0], full.langs[0]] });
    // ortiqcha maydon (masalan telefon) saqlanmaydi
    expect(grantProfile.safeParse({ ...full, phone: '+998' }).success).toBe(false);
  });
});
