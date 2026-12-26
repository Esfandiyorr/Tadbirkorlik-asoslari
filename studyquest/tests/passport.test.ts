import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import {
  EMPTY_ITEM,
  EMPTY_PASSPORT,
  dayDot,
  fillOf,
  fitPick,
  goodLink,
  goodMonth,
  newPick,
  newSetup,
  periodText,
  portfolioOf,
  type CvLang,
  type ItemKind,
  type PassportItem,
  type PassportSources,
  type Pick,
} from '@/lib/passport';
import {
  answeredOf,
  askedOf,
  BUILT_IN,
  CHOICES,
  grantHint,
  kindOf,
  maxOf,
  openOf,
  OTHER,
  QUESTIONS,
  retiredOf,
  type Answers,
  type Ask,
  type OwnQuestion,
} from '@/lib/answers';
import { choiceWords, otherWord, questionWords } from '@/lib/answers-text';
import { grantProfile } from '@/lib/grants';
import { ANSWER, readAnswers, shapeOf } from '@/lib/server/answers';
import { arrange, questionInput } from '@/lib/server/questions';
import { cvDocument } from '@/lib/server/cv-document';
import { renderCv, type CvDoc } from '@/lib/server/cv-pdf';
import { dense, pdfPages } from './fixtures/pdf';

/* 🪪 19: pasport va CV qoidalari — ma'lumotlar sun'iy. */
vi.setConfig({ testTimeout: 30_000 });
let n = 0;
const item = (kind: ItemKind, title: string, over: Partial<PassportItem> = {}): PassportItem => ({
  id: 'pi_' + String(++n).padStart(12, '0'),
  kind,
  v: 0,
  ...over,
  data: { ...EMPTY_ITEM, title, ...over.data },
});
const sources = (over: Partial<PassportSources> = {}): PassportSources => ({
  name: 'Namuna Foydalanuvchi',
  profile: { ...EMPTY_PASSPORT },
  items: [],
  certs: [],
  courses: [],
  awards: [],
  ...over,
});
const ALL: Answers = {
  goals: ['grant', 'abroad'],
  level: 'bachelor',
  busy: ['study'],
  fields: ['business'],
  gpa: { value: 4.5, scale: '5' },
  langs: [{ lang: 'en', level: 'B2', test: '', score: null }],
  wants: ['grant', 'contest'],
  where: ['uz', 'online'],
  past: ['none'],
  time: '5',
  money: 'free',
  block: ['info'],
  idea: 'Qishloq maktabi uchun kutubxona',
  more: 'Kechki kurslar qulay',
};
const all = (s: PassportSources, p: Pick): Pick => ({
  ...p,
  sections: p.sections.map((x) => ({ ...x, on: true })),
});

describe('boshqalar ko‘radigan nusxa', () => {
  const s = sources({
    profile: {
      ...EMPTY_PASSPORT,
      about: 'Sinov matni',
      headline: 'Sinov sarlavhasi',
      phone: '+998 00 000 00 00',
      email: 'namuna@example.uz',
      place: 'Sinov ko‘chasi 1',
    },
    items: [
      item('job', 'Sotuvchi', { v: 7 }),
      item('project', 'Do‘kon loyihasi'),
      item('document', 'IELTS'),
    ],
    certs: [
      { id: 'TA-AAA-1111', course: 'Tadbirkorlik asoslari', at: Date.UTC(2026, 10, 24, 20) },
      { id: 'TA-BBB-2222', course: 'Tadbirkorlik asoslari', at: 1, off: 2 },
    ],
  });
  it('boshida hamma narsa yopiq: hech bir bo‘lim va aloqa ma’lumoti chiqmaydi', () => {
    expect(portfolioOf(s, newPick(s))).toEqual({
      name: 'Namuna Foydalanuvchi',
      contacts: [],
      sections: [],
    });
    const cv = portfolioOf(s, newSetup(s, 'job', 'uz'));
    expect(cv.contacts).toEqual([]);
  });
  it('ichki belgi va bekor qilingan sertifikat tushmaydi; o‘zi yozgani hech qachon «tasdiqlangan» emas', () => {
    const view = portfolioOf(s, all(s, newPick(s)));
    const text = JSON.stringify(view);
    for (const secret of ['pi_', '+998', 'example.uz', 'ko‘chasi', 'TA-BBB'])
      expect(text).not.toContain(secret);
    const states = Object.fromEntries(
      view.sections.flatMap((x) => (x.entries || []).map((e) => [String(e.title), e.state])),
    );
    expect(states).toEqual({
      Sotuvchi: 'own',
      'Do‘kon loyihasi': 'own',
      IELTS: 'own',
      'Tadbirkorlik asoslari': 'ok',
    });
  });
  it('aloqa ma’lumoti faqat bittalab yoqilganda chiqadi', () => {
    const p = all(s, newPick(s));
    p.contact = { ...p.contact, email: true };
    expect(portfolioOf(s, p).contacts).toEqual([{ kind: 'email', text: 'namuna@example.uz' }]);
  });
  it('keyin qo‘shilgan yozuv o‘zi ko‘rinib qolmaydi, o‘chirilgani tanlovdan tushadi, begona belgi o‘tmaydi', () => {
    const p = all(s, newPick(s));
    const later = sources({ ...s, items: [...s.items.slice(1), item('job', 'Yangi ish')] });
    expect(JSON.stringify(portfolioOf(later, p))).not.toContain('Yangi ish');
    const fit = fitPick(later, {
      ...p,
      sections: [{ key: 'job', on: true, ids: ['pi_begona000000', s.items[0].id] }],
    });
    expect(fit.sections[0]).toEqual({ key: 'job', on: true, ids: [] });
    expect(fit.sections).toHaveLength(11);
    expect(fit.sections.slice(1).every((x) => !x.on)).toBe(true);
  });
  it('bo‘sh bo‘lim chiqarilmaydi', () => {
    const empty = sources();
    expect(portfolioOf(empty, all(empty, newSetup(empty, 'grant', 'uz'))).sections).toEqual([]);
  });
});

const ids = (list: Ask[]) => list.map((q) => q.id as string);
const three = (t: string) => ({ uz: t, en: t + ' (en)', ru: t + ' (ru)' });
const own = (over: Partial<OwnQuestion>): OwnQuestion => ({
  kind: 'one',
  max: 0,
  other: false,
  title: three('Qaysi vaqt qulay?'),
  hint: null,
  options: [
    { id: 'o_bir00001', ...three('Ertalab') },
    { id: 'o_ikki0001', ...three('Kechqurun') },
  ],
  ...over,
});
describe('«Men haqimda» savollari', () => {
  it('GPA faqat o‘qiydigan odamdan so‘raladi; tartib bilan, takrorsiz beriladi', () => {
    expect(ids(askedOf(BUILT_IN, {}))).toHaveLength(13);
    expect(ids(askedOf(BUILT_IN, {}))).not.toContain('gpa');
    expect(ids(askedOf(BUILT_IN, { level: 'work' }))).not.toContain('gpa');
    expect(askedOf(BUILT_IN, { level: 'bachelor' })).toHaveLength(14);
    // bosqichi o'zgarsa, eski GPA hisobga ham, grant moslik oynasiga ham kirmaydi
    const now: Answers = { ...ALL, level: 'work' };
    expect(answeredOf(BUILT_IN, now)).toHaveLength(13);
    expect(grantHint(now)?.gpa).toBeNull();
    expect(openOf(BUILT_IN, {})).toBe('goals');
    expect(openOf(BUILT_IN, {}, 'goals')).toBe('level');
    expect(openOf(BUILT_IN, { level: 'work' }, 'goals')).toBe('busy');
    // o'tkazib yuborilgani shu zahoti qayta chiqmaydi
    expect(openOf(BUILT_IN, { ...ALL, goals: undefined }, 'more')).toBeNull();
    expect(openOf(BUILT_IN, { ...ALL, goals: undefined })).toBe('goals');
    expect(openOf(BUILT_IN, ALL)).toBeNull();
  });
  it('faqat ro‘yxatdagi variant qabul qilinadi, ko‘pi bilan belgilangan sondagi', () => {
    const ok = (k: (typeof QUESTIONS)[number], v: unknown) => ANSWER[k].safeParse(v).success;
    for (const k of QUESTIONS) {
      expect(ok(k, ALL[k]), k).toBe(true);
      for (const bad of [null, '', [], {}, ['begona'], 'begona' + ' '.repeat(2000), 5])
        expect(ok(k, bad), k + ' ' + JSON.stringify(bad).slice(0, 20)).toBe(false);
    }
    expect(ok('goals', ['grant', 'grant'])).toBe(false);
    expect(ok('goals', ['grant', 'abroad', 'job', 'skill'])).toBe(false);
    expect(ok('past', ['none', 'grant'])).toBe(false);
    expect(ok('gpa', { value: 6, scale: '5' })).toBe(false);
    expect(ok('langs', [{ lang: 'en', level: '', test: 'ielts', score: 12 }])).toBe(false);
  });
  it('eskirgan yoki buzilgan javob tushib qoladi, qolgani o‘qiladi', () => {
    expect(
      readAnswers(BUILT_IN, { ...ALL, goals: ['olib-tashlangan'], begona: 1 }).answers,
    ).toEqual({ ...ALL, goals: undefined });
    for (const bad of [null, undefined, 'x', []])
      expect(readAnswers(BUILT_IN, bad, bad)).toEqual({ answers: {}, texts: {} });
    // «Boshqa» matni faqat u tanlangan bo'lsa o'qiladi
    const other = { goals: ['grant', OTHER], block: ['time'] };
    expect(readAnswers(BUILT_IN, other, { goals: 'O‘zimniki', block: 'eski', x: 1 })).toEqual({
      answers: other,
      texts: { goals: 'O‘zimniki' },
    });
  });
  it('administrator savoli: turiga qarab tekshiriladi; olib tashlangan variant eski javobda o‘qiladi, yangisida o‘tmaydi', () => {
    const q = (over: Partial<OwnQuestion>): Ask => ({
      id: 'q_sinov0001',
      shown: true,
      own: own(over),
    });
    const ok = (over: Partial<OwnQuestion>, v: unknown, fresh = true) =>
      shapeOf(q(over), fresh).safeParse(v).success;
    expect(ok({}, 'o_bir00001')).toBe(true);
    expect(ok({}, OTHER)).toBe(false);
    expect(ok({ other: true }, OTHER)).toBe(true);
    expect(ok({}, ['o_bir00001'])).toBe(false);
    const gone = own({}).options.map((o, i) => (i ? o : { ...o, off: true }));
    expect(ok({ options: gone }, 'o_bir00001')).toBe(false);
    expect(ok({ options: gone }, 'o_bir00001', false)).toBe(true);
    const both = ['o_bir00001', 'o_ikki0001'];
    expect(ok({ kind: 'many' }, both)).toBe(true);
    expect(ok({ kind: 'many' }, [...both, both[0]])).toBe(false);
    expect(ok({ kind: 'many' }, [])).toBe(false);
    expect(ok({ kind: 'many', max: 2, other: true }, [...both, OTHER])).toBe(false);
    expect(ok({ kind: 'text' }, 'matn')).toBe(true);
    expect(ok({ kind: 'text' }, 'x'.repeat(1001))).toBe(false);
    expect([kindOf(q({})), maxOf(q({})), maxOf(q({ kind: 'many', max: 2 }))]).toEqual([
      'one',
      1,
      2,
    ]);
    // yozma javobdagi «other» so'zi «Boshqa» varianti emas
    expect(
      readAnswers([q({ kind: 'text' })], { q_sinov0001: OTHER }, { q_sinov0001: 'x' }).texts,
    ).toEqual({});
  });
  it('savol qo‘shish: uch til shart, variant kamida ikkita va takrorsiz, begona maydon o‘tmaydi', () => {
    const { options, ...rest } = own({});
    const write = (over: object) =>
      questionInput.safeParse({
        op: 'write',
        id: null,
        v: 0,
        shown: true,
        own: { ...rest, options: options.map((o) => ({ ...o, id: '' })), ...over },
      }).success;
    const line = (t: string) => ({ id: '', uz: t, en: t, ru: t });
    expect(write({})).toBe(true);
    expect(write({ title: { uz: 'Savol?', en: ' ', ru: 'x' } })).toBe(false);
    expect(write({ title: { uz: 'x'.repeat(161), en: 'x', ru: 'x' } })).toBe(false);
    expect(write({ options: [line('a')] })).toBe(false);
    expect(write({ options: [line('a')], other: true })).toBe(true);
    expect(write({ options: [line('a'), line('A')] })).toBe(false);
    expect(write({ options: Array.from({ length: 21 }, (_, i) => line('v' + i)) })).toBe(false);
    expect(write({ kind: 'text', options: [] })).toBe(true);
    expect(write({ kind: 'file' })).toBe(false);
    expect(write({ script: 'x' })).toBe(false);
  });
  it('tartib: bazada yo‘q tayyor savol o‘z joyiga tushadi; yashirilgani so‘ralmaydi, javobi qoladi', () => {
    expect(arrange([]).map((q) => q.id)).toEqual([...QUESTIONS]);
    const list = arrange([
      { id: 'more', shown: true, own: null, v: 1 },
      { id: 'goals', shown: false, own: null, v: 2 },
      { id: 'q_sinov0001', shown: true, own: own({}), v: 1 },
      { id: 'eskisavol', shown: true, own: null, v: 1 },
    ]);
    expect(list).toHaveLength(QUESTIONS.length + 1);
    expect(ids(list).slice(0, 4)).toEqual(['more', 'goals', 'level', 'busy']);
    expect(ids(askedOf(list, ALL))).not.toContain('goals');
    expect(ids(retiredOf(list, ALL))).toEqual(['goals']);
    expect(ids(answeredOf(list, ALL))).not.toContain('goals');
  });
  it('javoblar grantlar bo‘limining moslik oynasiga mos keladi', () => {
    expect(grantHint({ goals: ['grant'] })).toBeNull();
    // yo'nalishi faqat «Boshqa» bo'lsa, grant bo'limiga hech narsa o'tmaydi
    expect(grantHint({ fields: [OTHER] })).toBeNull();
    expect(grantHint({ fields: ['it', OTHER] })?.fields).toEqual(['it']);
    expect(grantProfile.parse(grantHint(ALL))).toEqual({
      level: 'bachelor',
      fields: ['business'],
      gpa: { value: 4.5, scale: '5' },
      langs: ALL.langs,
    });
  });
  it('har savol va variantning uch tilda nomi bor; jins, tug‘ilgan sana va hujjat so‘ralmaydi', () => {
    for (const at of [0, 1, 2]) {
      const say = (...t: string[]) => t[at];
      const q = questionWords(say as never);
      const c = choiceWords(say as never);
      for (const k of QUESTIONS) expect(q[k].title && q[k].short, k).toBeTruthy();
      for (const [k, list] of Object.entries(CHOICES)) {
        // yo'nalish nomlari grantlar bo'limida, «Boshqa» — bitta umumiy matn
        if (k === 'fields') continue;
        const words = c[k as keyof typeof c];
        const names = list.map((x) => (x === OTHER ? otherWord(say as never) : words[x]));
        expect(names.every(Boolean), k).toBe(true);
        expect(new Set(names).size, k).toBe(list.length);
      }
      expect(JSON.stringify([q, c])).not.toMatch(
        /jins|tug‘ilgan|pasport|yuklang|gender|birth|passport|upload|пол\b|рожден|паспорт|загрузите/i,
      );
    }
  });
});

describe('qoidalar', () => {
  it('foiz: hech narsa yo‘q bo‘lsa — yo‘q; kurssiz odam ham 100 % ga yetadi', () => {
    expect(fillOf(sources(), BUILT_IN, {}).percent).toBeNull();
    const full = sources({
      profile: { ...EMPTY_PASSPORT, about: 'a', headline: 'b', email: 'n@example.uz' },
      items: [
        item('study', 'Iqtisod'),
        item('volunteer', 'Tarjimon'),
        item('skill', 'Excel'),
        item('skill', 'Canva'),
        item('skill', 'Savdo'),
      ],
    });
    // 5 ta band va 13 ta savol
    expect(fillOf(full, BUILT_IN, {}).percent).toBe(28);
    expect(fillOf(full, BUILT_IN, ALL).percent).toBe(100);
    expect(fillOf(sources({ items: [item('study', 'x')] }), BUILT_IN, {}).percent).toBe(6);
    expect(fillOf(sources(), BUILT_IN, { goals: ['grant'] }).percent).toBe(6);
    // bekor qilingan sertifikat hisobga kirmaydi
    expect(
      fillOf(sources({ certs: [{ id: 'x', course: 'y', at: 1, off: 2 }] }), BUILT_IN, {}).percent,
    ).toBeNull();
  });
  it('sana va havola', () => {
    expect([
      goodMonth('2024'),
      goodMonth('2024-09'),
      goodMonth('2024-13'),
      goodMonth('24'),
    ]).toEqual([true, true, false, false]);
    expect(periodText({ from: '2022', to: '2024-03' }, 'hozirgacha')).toBe('2022 – 03.2024');
    expect(periodText({ from: '2024-09', now: true }, 'hozirgacha')).toBe('09.2024 – hozirgacha');
    expect(periodText({}, 'hozirgacha')).toBe('');
    expect(periodText({ from: '2024' }, 'hozirgacha')).toBe('2024');
    // Toshkent vaqti bilan kun
    expect(dayDot(Date.UTC(2026, 10, 24, 20))).toBe('25.11.2026');
    expect(goodLink('example.uz/ish')).toBe('https://example.uz/ish');
    for (const bad of [
      'javascript:alert(1)',
      'data:text/html,x',
      'https://a:b@example.uz',
      'salom',
    ])
      expect(goodLink(bad), bad).toBe('');
  });
});

describe('PDF', () => {
  const NAME = 'O‘ktamjon G‘ulomiddinxo‘jayevich Қўчқоров-Ғаниев Ñandú Šęłčanović';
  const doc = (over: Partial<CvDoc> = {}): CvDoc => ({
    title: 'CV',
    lang: 'uz-Latn',
    name: NAME,
    contacts: [],
    sections: [],
    ...over,
  });
  it('maxsus belgili uzun ism to‘g‘ri va to‘liq chiqadi, shrift ichida', async () => {
    const pdf = await renderCv(doc());
    expect(pdf.pages).toBe(1);
    expect(pdf.missing).toEqual([]);
    const [text] = await pdfPages(pdf.bytes);
    expect(dense(text)).toBe(dense(NAME));
    const raw = pdf.bytes.toString('latin1');
    expect(raw.startsWith('%PDF-')).toBe(true);
    expect(raw).toContain('/FontFile2');
    // bo'shliqsiz 120 belgilik ism ham kesilmaydi
    const wall = 'Ш'.repeat(120);
    expect(dense((await pdfPages((await renderCv(doc({ name: wall }))).bytes)).join(''))).toBe(
      wall,
    );
  });
  it('ko‘p betda bitta ham so‘z yo‘qolmaydi', async () => {
    const words = (k: number) =>
      Array.from({ length: 160 }, (_, i) => `so‘z${k}x${i}`).join(' ') + ' тугади';
    const sections = Array.from({ length: 4 }, (_, s) => ({
      title: `Bo‘lim ${s}`,
      entries: Array.from({ length: 6 }, (_, e) => ({
        title: `Yozuv ${s}-${e}`,
        text: words(s * 10 + e),
      })),
    }));
    const pdf = await renderCv(doc({ sections }));
    expect(pdf.pages).toBeGreaterThan(3);
    const text = dense(
      (await pdfPages(pdf.bytes)).map((p) => p.replace(/\d+ \/ \d+$/, '')).join(''),
    );
    for (let s = 0; s < 4; s++)
      for (let e = 0; e < 6; e++) {
        expect(text).toContain(dense(`Yozuv ${s}-${e}`));
        for (const w of words(s * 10 + e).split(' ')) expect(text).toContain(w);
      }
  });
  it('shriftda yo‘q belgi katakcha bo‘lib chiqmaydi, aytiladi; bo‘sh bo‘lim chizilmaydi', async () => {
    const pdf = await renderCv(
      doc({ name: 'Ali 😀 Valiyev', sections: [{ title: 'Bo‘sh bo‘lim', entries: [] }] }),
    );
    expect(pdf.missing).toContain('😀');
    const [text] = await pdfPages(pdf.bytes);
    expect(dense(text)).toBe('AliValiyev');
  });
  it('to‘rt ko‘rinish: sarlavhalar tilga mos, foydalanuvchi matni o‘zgarmaydi', async () => {
    const s = sources({
      profile: { ...EMPTY_PASSPORT, link: 'https://example.uz/' },
      items: [
        item('job', 'Sales manager', {
          data: { ...EMPTY_ITEM, title: 'Sales manager', from: '2024', now: true },
        }),
        item('skill', 'Excel', { data: { ...EMPTY_ITEM, title: 'Excel', level: 'good' } }),
      ],
      certs: [{ id: 'TA-AAA-1111', course: 'Tadbirkorlik asoslari', at: Date.UTC(2026, 10, 24) }],
    });
    const read = async (lang: CvLang) => {
      const p = newSetup(s, 'job', lang);
      p.contact.link = true;
      const d = await cvDocument(portfolioOf(s, p), lang, 'https://example.test');
      return dense((await pdfPages((await renderCv(d)).bytes)).join(' '));
    };
    const [uz, cyr, ru, en] = await Promise.all((['uz', 'uz-cyrl', 'ru', 'en'] as const).map(read));
    for (const [text, job, till, mark, cert] of [
      [uz, 'Ish tajribasi', 'hozirgacha', 'UniStay tasdiqlagan', 'Tadbirkorlik asoslari'],
      [cyr, 'Иш тажрибаси', 'ҳозиргача', 'UniStay тасдиқлаган', 'Тадбиркорлик асослари'],
      [ru, 'Опыт работы', 'по настоящее время', 'Подтверждено UniStay', 'Tadbirkorlik asoslari'],
      [en, 'Work experience', 'present', 'Confirmed by UniStay', 'Tadbirkorlik asoslari'],
    ]) {
      const low = text.toLowerCase();
      for (const x of [job, till, mark, cert]) expect(low).toContain(dense(x).toLowerCase());
      expect(text).toContain('Salesmanager');
      expect(text).toContain('example.test/#sertifikat/TA-AAA-1111');
      // guruh, ball va foiz CV'ga hech qachon tushmaydi
      expect(text).not.toMatch(/ball|guruh|%/i);
    }
  });
});
