import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { ALL_BUILTIN, BUILTIN_CATS, BUILTIN_ITEMS, mergeCatalog } from '../lib/edu/catalog';
import {
  courseQuestions,
  parsePairs,
  parseQuestions,
  questionsFromPairs,
} from '../lib/edu/material';
import {
  DIRS_HARD,
  lineCells,
  makeWordSearch,
  rng,
  sameCells,
  wordCells,
} from '../lib/edu/wordsearch';
import {
  generateTests,
  giftExport,
  makeTickets,
  textPairs,
  type GenType,
} from '../lib/edu/generate';
import { toCyrillic, toLatin } from '../lib/edu/translit';
import { docxXmlText } from '../lib/edu/docx';
import { manageEdu, readEdu } from '../lib/server/edu-catalog';
import { resetSiteMemory } from '../lib/server/site-content';

/* 🎮 O'yin maydoni (EduMetod): katalog, material o'qish, so'z qidirish, test generatori, biletlar, transliteratsiya. */

describe('catalog', () => {
  it('keeps exactly the seven arena games and all fifty EduMetod tools', () => {
    const games = ALL_BUILTIN.filter((x) => x.cats.includes('games')).map((x) => x.id);
    expect(games).toEqual([
      'poyga',
      'biznes',
      'brand',
      'puzzle',
      'jonli-test',
      'yozuv',
      'krossvord',
    ]);
    const numbers = BUILTIN_ITEMS.filter((x) => x.n).map((x) => x.n!);
    expect(numbers.sort((a, b) => a - b)).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    // har bir ichki vosita uchun sahifa bor, id lar takrorlanmaydi
    expect(new Set(ALL_BUILTIN.map((x) => x.id)).size).toBe(ALL_BUILTIN.length);
    for (const x of ALL_BUILTIN)
      expect(x.cats.every((c) => BUILTIN_CATS.some((k) => k.id === c))).toBe(true);
  });
  it('merges administrator changes: hidden, renamed, moved and custom items', () => {
    const m = mergeCatalog({
      cats: {
        'c-grant': { t: 'Grantlar', custom: true, icon: '💰', o: 3 },
        sites: { hidden: true },
      },
      items: {
        matching: { t: 'Juftlik o‘yini', badge: 'new' },
        wheel: { hidden: true },
        'x-1': {
          t: 'Yoshlar agentligi',
          url: 'https://yoshlar.gov.uz',
          cat: 'c-grant',
          custom: true,
          at: 1,
        },
      },
    });
    expect(m.cats.find((c) => c.id === 'c-grant')?.title[0]).toBe('Grantlar');
    expect(m.cats.some((c) => c.id === 'sites')).toBe(false);
    expect(m.items.find((x) => x.id === 'matching')).toMatchObject({
      title: ['Juftlik o‘yini', 'Juftlik o‘yini', 'Juftlik o‘yini'],
    });
    expect(m.items.find((x) => x.id === 'matching')!.tags).toContain('new');
    expect(m.items.some((x) => x.id === 'wheel')).toBe(false);
    expect(m.items.find((x) => x.id === 'x-1')).toMatchObject({
      to: 'https://yoshlar.gov.uz',
      cats: ['c-grant'],
      custom: true,
    });
    // bo'limi yashirilgan saytlar ko'rinmaydi (boshqa bo'limdagilari — ko'rinadi)
    expect(m.items.some((x) => x.id === 's-lex')).toBe(false);
    expect(m.items.some((x) => x.id === 's-coursera')).toBe(true);
  });
});

describe('catalog administration', () => {
  const admin = { id: 'demo-admin', role: 'admin', name: 'Admin' } as unknown as Actor;
  const student = { id: 'demo-student', role: 'student', name: 'Madina' } as unknown as Actor;
  beforeAll(() => {
    process.env.STUDYQUEST_DEMO = 'true';
  });
  beforeEach(() => resetSiteMemory());
  it('adds, edits, hides, orders and deletes categories and links', async () => {
    let d = await manageEdu(admin, { op: 'cat', t: 'Grantlar', icon: '💰' });
    const cat = Object.keys(d.cats!).find((k) => d.cats![k].t === 'Grantlar')!;
    expect(cat).toMatch(/^c-/);
    d = await manageEdu(admin, {
      op: 'item',
      t: 'Yoshlar grantlari',
      url: 'https://yoshlar.gov.uz',
      cat,
      d: 'Grant dasturlari',
    });
    const id = Object.keys(d.items!).find((k) => d.items![k].t === 'Yoshlar grantlari')!;
    expect(d.items![id]).toMatchObject({ custom: true, cat, url: 'https://yoshlar.gov.uz' });
    // bo'sh bo'lmagan bo'limni o'chirib bo'lmaydi
    await expect(manageEdu(admin, { op: 'catDel', id: cat })).rejects.toThrow(/havola bor/);
    d = await manageEdu(admin, { op: 'hide', kind: 'item', id: 'matching', hidden: true });
    expect(d.items!.matching.hidden).toBe(true);
    d = await manageEdu(admin, { op: 'item', id: 'matching', t: 'Juftlik', cat: 'interactive' });
    expect(d.items!.matching).toMatchObject({ t: 'Juftlik' });
    expect(d.items!.matching.cat).toBeUndefined(); // o'z bo'limida qoladi
    d = await manageEdu(admin, { op: 'order', kind: 'cat', ids: ['sites', 'games'] });
    expect(d.cats!.sites.o).toBe(1);
    await manageEdu(admin, { op: 'itemDel', id });
    d = await manageEdu(admin, { op: 'catDel', id: cat });
    expect(d.cats![cat]).toBeUndefined();
    // kod ichidagi vosita «o'chirilsa» — asl holiga qaytadi
    d = await manageEdu(admin, { op: 'itemDel', id: 'matching' });
    expect(d.items!.matching).toBeUndefined();
    expect((await readEdu()).items).toEqual({});
  });
  it('rejects unsafe links, unknown categories and non-administrators', async () => {
    await expect(
      manageEdu(admin, { op: 'item', t: 'Yomon', url: 'javascript:alert(1)', cat: 'sites' }),
    ).rejects.toThrow();
    await expect(
      manageEdu(admin, { op: 'item', t: 'Yo‘q bo‘lim', url: 'https://a.uz', cat: 'no-such' }),
    ).rejects.toThrow(/Bo‘limni/);
    await expect(manageEdu(admin, { op: 'item', t: 'Havolasiz', cat: 'sites' })).rejects.toThrow(
      /Havolani/,
    );
    await expect(
      manageEdu(student, { op: 'hide', kind: 'item', id: 'matching', hidden: true }),
    ).rejects.toThrow();
  });
});

describe('materials', () => {
  it('reads term — definition lines', () => {
    const { pairs, bad } = parsePairs(
      '1. Foyda — Tushum minus xarajat\nTannarx: xarajatlar yig‘indisi\nshunchaki gap',
    );
    expect(pairs).toEqual([
      { a: 'Foyda', b: 'Tushum minus xarajat' },
      { a: 'Tannarx', b: 'xarajatlar yig‘indisi' },
    ]);
    expect(bad).toBe(1);
  });
  it('reads quiz text: blank-line blocks with + or *, «Javob: B», and the HEMIS format', () => {
    const plain = parseQuestions(
      '1. Foyda nima?\nA) Tushum\nB) Tushum − xarajat *\nC) Xarajat\n\nMVP nima?\n+ Sodda variant\nYakuniy mahsulot\n\n3. Soliq?\nA) Ixtiyoriy\nB) Majburiy\nJavob: B',
    );
    expect(plain.qs).toEqual([
      { t: 'Foyda nima?', o: ['Tushum', 'Tushum − xarajat', 'Xarajat'], c: [1] },
      { t: 'MVP nima?', o: ['Sodda variant', 'Yakuniy mahsulot'], c: [0] },
      { t: 'Soliq?', o: ['Ixtiyoriy', 'Majburiy'], c: [1] },
    ]);
    const hemis = parseQuestions(
      'Foyda nima?\n====\nTushum\n====\n#Tushum − xarajat\n====\nXarajat\n++++\nKredit nima?\n====\n#Qarz\n====\n#Qarz mablag‘\n====\nSovg‘a',
    );
    expect(hemis.qs).toEqual([
      { t: 'Foyda nima?', o: ['Tushum', 'Tushum − xarajat', 'Xarajat'], c: [1] },
      { t: 'Kredit nima?', o: ['Qarz', 'Qarz mablag‘', 'Sovg‘a'], c: [0, 1] },
    ]);
    expect(parseQuestions('Savol?\nbir\nikki').bad).toBe(1);
  });
  it('turns pairs into quiz questions with the right answer among the options', () => {
    const qs = questionsFromPairs(
      parsePairs(
        'A — birinchi ta’rif\nB — ikkinchi ta’rif\nC — uchinchi ta’rif\nD — to‘rtinchi ta’rif',
      ).pairs,
      rng(3),
    );
    expect(qs).toHaveLength(4);
    for (const q of qs)
      expect(q.o[q.c[0]]).toBe(
        {
          'birinchi ta’rif': 'A',
          'ikkinchi ta’rif': 'B',
          'uchinchi ta’rif': 'C',
          'to‘rtinchi ta’rif': 'D',
        }[q.t],
      );
  });
  it('reads paragraphs out of Word document XML', () => {
    expect(
      docxXmlText(
        '<w:p><w:r><w:t>Foyda nima?</w:t></w:r></w:p><w:p><w:r><w:t>+ Tushum &amp; xarajat</w:t></w:r></w:p>',
      ),
    ).toBe('Foyda nima?\n+ Tushum & xarajat\n');
  });
  it('has a course bank for every listed topic', () => {
    expect(courseQuestions().length).toBeGreaterThan(140);
    for (const q of courseQuestions()) expect(q.c[0]).toBeLessThan(q.o.length);
  });
});

describe('word search', () => {
  it('splits Uzbek words into cells (o‘ and g‘ are one cell)', () => {
    expect(wordCells('O‘zbek')).toEqual(['Oʻ', 'Z', 'B', 'E', 'K']);
    expect(wordCells("tog'")).toEqual(['T', 'O', 'Gʻ']);
  });
  it('places every word along a straight line and fills the rest', () => {
    const words = ['FOYDA', 'TANNARX', 'SOLIQ', 'KREDIT', 'BREND', 'MARKETING'];
    const ws = makeWordSearch(words, 12, DIRS_HARD, rng(42));
    expect(ws.placed.map((p) => p.w).sort()).toEqual([...words].sort());
    for (const p of ws.placed) {
      expect(p.cells.map(([r, c]) => ws.grid[r][c]).join('')).toBe(p.w);
      expect(sameCells(lineCells(p.cells[0], p.cells[p.cells.length - 1])!, p.cells)).toBe(true);
    }
    expect(ws.grid.flat().every((ch) => ch.length >= 1)).toBe(true);
    expect(lineCells([0, 0], [2, 1])).toBeNull();
  });
});

describe('test generator and exam tickets', () => {
  const text =
    'Foyda — tushumdan barcha xarajatlar ayirilgandan keyin qolgan summa\nTannarx — mahsulotga ketgan xarajatlar yig‘indisi\nSoliq — davlat byudjetiga majburiy to‘lov\nKredit — foiz bilan qaytariladigan qarz\nBrend — mahsulotni ajratib turuvchi nom va belgi\n1. G‘oya\n2. Bozorni o‘rganish\n3. Biznes-reja\n\nKorxona foyda olish uchun ishlaydi. Har bir mahsulotning tannarx hisoblanadi.';
  it('reads definitions from text', () => {
    expect(textPairs(text).map((p) => p.a)).toEqual([
      'Foyda',
      'Tannarx',
      'Soliq',
      'Kredit',
      'Brend',
    ]);
  });
  it('builds every question type with a valid answer and no duplicates', () => {
    const types: GenType[] = [
      'single',
      'multi',
      'tf',
      'open',
      'match',
      'order',
      'blank',
      'situation',
      'calc',
      'image',
    ];
    const { qs } = generateTests({ text, bank: courseQuestions('m11'), types, n: 20, seed: 7 });
    expect(qs.length).toBe(20);
    expect(new Set(qs.map((q) => q.ty))).toEqual(new Set(types));
    for (const q of qs) {
      if (q.o) {
        expect(q.c!.length).toBeGreaterThan(0);
        expect(q.c!.every((i) => i >= 0 && i < q.o!.length)).toBe(true);
        expect(new Set(q.o).size).toBe(q.o.length);
      }
      expect(q.bloom).toBeTruthy();
    }
    expect(new Set(qs.map((q) => q.t)).size).toBe(qs.length);
    const calc = qs.find((q) => q.ty === 'calc')!;
    expect(calc.o).toHaveLength(4);
    const gift = giftExport(qs);
    expect(gift).toContain('::Q1::');
    expect(gift).toMatch(/\{T\}|\{F\}/);
    expect(gift).toContain('->');
  });
  it('spreads questions evenly over tickets without repeats inside a ticket', () => {
    const bank = (p: string, n: number) =>
      Array.from({ length: n }, (_, i) => ({ t: p + (i + 1), d: 1 + (i % 3) }));
    const tickets = makeTickets([bank('N', 10), bank('A', 5), []], 10, [2, 1, 0], 5);
    expect(tickets).toHaveLength(10);
    for (const t of tickets) {
      expect(t).toHaveLength(3);
      expect(new Set(t.map((q) => q.t)).size).toBe(3);
    }
    const uses = new Map<string, number>();
    tickets.flat().forEach((q) => uses.set(q.t, (uses.get(q.t) || 0) + 1));
    // 10 ta nazariy savol 20 joyga — har biri 2 marta; 5 ta amaliy 10 joyga — har biri 2 marta
    expect([...uses.values()].every((n) => n === 2)).toBe(true);
  });
});

describe('Latin ↔ Cyrillic', () => {
  it('follows Uzbek spelling rules both ways', () => {
    expect(toCyrillic('O‘zbekiston shahar yer eshik choy G‘ayrat')).toBe(
      'Ўзбекистон шаҳар ер эшик чой Ғайрат',
    );
    expect(toLatin('Ўзбекистон шаҳар ер эшик чой Ғайрат')).toBe(
      'O‘zbekiston shahar yer eshik choy G‘ayrat',
    );
    expect(toLatin('ШАҲАР')).toBe('SHAHAR');
  });
});
