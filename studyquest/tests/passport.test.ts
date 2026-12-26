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
import { cvDocument } from '@/lib/server/cv-document';
import { renderCv, type CvDoc } from '@/lib/server/cv-pdf';
import { dense, pdfPages } from './fixtures/pdf';

/* 🪪 19: pasport va CV qoidalari — ma'lumotlar sun'iy. */
vi.setConfig({ testTimeout: 30_000 });
let n = 0;
const item = (kind: ItemKind, title: string, over: Partial<PassportItem> = {}): PassportItem => ({
  id: 'pi_' + String(++n).padStart(12, '0'),
  kind,
  state: 'own',
  note: '',
  checkedAt: null,
  file: null,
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
      item('job', 'Sotuvchi', { state: 'back', note: 'maxfiy izoh', v: 7 }),
      item('project', 'Do‘kon loyihasi', {
        state: 'sent',
        file: { id: 'maxfiy-fayl', name: 'maxfiy.pdf', size: 5 },
      }),
      item('document', 'IELTS', { state: 'ok', checkedAt: 5 }),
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
  it('ichki belgi, fayl, izoh va bekor qilingan sertifikat tushmaydi; uch xil holat ajraladi', () => {
    const view = portfolioOf(s, all(s, newPick(s)));
    const text = JSON.stringify(view);
    for (const secret of ['pi_', 'maxfiy', '+998', 'example.uz', 'ko‘chasi', 'TA-BBB'])
      expect(text).not.toContain(secret);
    const states = Object.fromEntries(
      view.sections.flatMap((x) => (x.entries || []).map((e) => [String(e.title), e.state])),
    );
    expect(states).toEqual({
      Sotuvchi: 'own',
      'Do‘kon loyihasi': 'sent',
      IELTS: 'ok',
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

describe('qoidalar', () => {
  it('foiz: hech narsa yo‘q bo‘lsa — yo‘q; kurssiz odam ham 100 % ga yetadi', () => {
    expect(fillOf(sources()).percent).toBeNull();
    const full = sources({
      profile: { ...EMPTY_PASSPORT, about: 'a', headline: 'b', email: 'n@example.uz' },
      items: [
        item('study', 'Iqtisod'),
        item('volunteer', 'Tarjimon'),
        item('skill', 'Excel'),
        item('skill', 'Canva'),
        item('skill', 'Savdo'),
        item('language', 'Ingliz tili'),
        item('document', 'Guvohnoma'),
      ],
    });
    expect(fillOf(full).percent).toBe(100);
    expect(fillOf(sources({ items: [item('study', 'x')] })).percent).toBe(14);
    // bekor qilingan sertifikat hisobga kirmaydi
    expect(
      fillOf(sources({ certs: [{ id: 'x', course: 'y', at: 1, off: 2 }] })).percent,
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
