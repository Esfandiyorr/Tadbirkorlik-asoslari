import { describe, expect, it } from 'vitest';
import {
  distance,
  enough,
  fold,
  match,
  parseQuery,
  sealed,
  type SearchDoc,
} from '../lib/search-match';

/* 🔎 13: yozuv va moslik qoidalari (bazasiz) */
const doc = (id: string, title: string, more: Partial<SearchDoc> = {}): SearchDoc => ({
  id,
  kind: 'lesson',
  title,
  state: 'open',
  href: '#' + id,
  ...more,
});
const find = (docs: SearchDoc[], q: string) => match(docs, parseQuery(q)).map((m) => m.doc.id);

describe('bir so‘zning turli yozilishi', () => {
  it('lotin, kirill, apostrof va bosh harf bir xil ko‘rinishga keladi', () => {
    for (const v of [
      'O‘qituvchi',
      'oʻqituvchi',
      "o'qituvchi",
      'O`QITUVCHI',
      'oqituvchi',
      'ўқитувчи',
      'ЎҚИТУВЧИ',
    ])
      expect(fold(v), v).toBe('oqituvchi');
    expect(fold('Bizning  «G‘oya»  — ғоя')).toBe('bizning goya goya');
    expect(fold('маълумот')).toBe(fold("ma'lumot"));
    expect(fold('Ер ва ёш')).toBe(fold('Yer va yosh'));
    expect(fold('ҳисобот')).toBe(fold('xisobot'));
    expect(fold('лицензия')).toBe(fold('litsenziya'));
    expect(fold('й ё ў')).toBe('y yo o');
  });
  it('masofa: tushib qolgan, ortiqcha, almashgan harf va o‘rin almashishi', () => {
    expect(distance('reia', 'reja', 1)).toBe(1);
    expect(distance('markteing', 'marketing', 2)).toBe(1);
    expect(distance('bzines', 'biznes', 1)).toBe(1);
    expect(distance('kitob', 'maktab', 1)).toBe(2);
  });
});

describe('so‘rov', () => {
  it('mavzu raqami va yordamchi so‘zlar', () => {
    expect(parseQuery('6').number).toBe(6);
    expect(parseQuery('6-mavzu').number).toBe(6);
    expect(parseQuery('mavzu 6').number).toBe(6);
    expect(parseQuery('тема 6').number).toBe(6);
    expect(parseQuery('biznes 6').number).toBeNull();
    expect(parseQuery('biznes reja qanday').words).toEqual(['biznes', 'reja']);
    expect(parseQuery('va').words).toEqual(['va']);
    expect(enough(parseQuery('b'))).toBe(false);
    expect(enough(parseQuery('   ,. '))).toBe(false);
    expect(enough(parseQuery('7'))).toBe(true);
  });
});

describe('moslik', () => {
  const docs = [
    doc('plan', 'Biznes reja tuzish', { topic: 6 }),
    doc('plan-full', 'Kichik biznes uchun moliyaviy reja', { topic: 12 }),
    doc('exact', 'Biznes reja', { kind: 'book' }),
    doc('teacher', 'O‘qituvchi uchun qo‘llanma', { kind: 'guide' }),
    doc('bank', 'Bank va kredit', { topic: 11 }),
    doc('tank', 'Tank haydash', { topic: 13 }),
    doc('market', 'Marketing asoslari', { topic: 8, words: 'Mijoz jalb qilish' }),
  ];
  it('«biznes reja», «бизнес режа» va «biznes reia» bir xil natija beradi', () => {
    for (const q of ['biznes reja', 'бизнес режа', 'biznes reia', '  BIZNES   Reja '])
      expect(find(docs, q).slice().sort(), q).toEqual(['exact', 'plan', 'plan-full']);
    for (const q of ['biznes reja', 'бизнес режа'])
      expect(find(docs, q), q).toEqual(['exact', 'plan', 'plan-full']);
  });
  it("«O‘qituvchi», «o'qituvchi», «ўқитувчи» va xatolisi", () => {
    for (const q of ['O‘qituvchi', "o'qituvchi", 'ўқитувчи', 'oqituvchi', 'oqtuvchi', 'o‘qituvci'])
      expect(find(docs, q), q).toEqual(['teacher']);
  });
  it('avval aniq nom, keyin nom boshi, so‘ng nom ichi, oxirida xatoli', () => {
    const list = [
      doc('typo', 'Rejja daftari'),
      doc('inside', 'Yillik reja'),
      doc('start', 'Reja tuzish'),
      doc('exact', 'Reja'),
      doc('body', 'Hisobot', { parts: [{ text: 'Bu yerda reja haqida yozilgan.' }] }),
    ];
    expect(find(list, 'reja')).toEqual(['exact', 'start', 'inside', 'typo', 'body']);
  });
  it('qisqa so‘zda birinchi harf farq qilsa chiqmaydi, raqamda xato hisobga olinmaydi', () => {
    expect(find(docs, 'bank')).toEqual(['bank']);
    expect(find([doc('a', '2024 yil'), doc('b', '2025 yil')], '2025')).toEqual(['b']);
  });
  it('mavzu raqami bilan topiladi', () => {
    expect(find(docs, '8')).toEqual(['market']);
    expect(find(docs, '8-mavzu')).toEqual(['market']);
  });
  it('qo‘shimchali so‘z: «rejani», «rejalar», «o‘qituvchilarga»', () => {
    expect(find(docs, 'biznes rejani')).toContain('plan');
    expect(find(docs, 'rejalar')).toContain('plan');
    expect(find(docs, 'o‘qituvchilarga')).toEqual(['teacher']);
  });
  it('qo‘shib yozilgan nom ham topiladi', () => {
    expect(find(docs, 'biznesreja')).toContain('plan');
  });
  it('parcha topilgan joydan olinadi va belgilanadi', async () => {
    const text =
      'Boshida boshqa gaplar bor. '.repeat(12) +
      'Muhim: pul oqimi hisoboti har oy tuziladi va tekshiriladi. ' +
      'Oxirida yana gaplar. '.repeat(10);
    const [m] = match(
      [doc('cash', 'Moliya', { parts: [{ text: 'Kirish' }, { text, slide: 4, href: '#x/3' }] })],
      parseQuery('пул оқими'),
    );
    const hit = await m.hit();
    expect(hit.slide).toBe(4);
    expect(hit.href).toBe('#x/3');
    expect(hit.text!.length).toBeLessThan(190);
    expect(hit.textMarks!.map(([s, e]) => hit.text!.slice(s, e))).toEqual(['pul', 'oqimi']);
  });
  it('🔒 yopiq materialdan faqat nomi: yashirin so‘z bo‘yicha topilmaydi va natijada chiqmaydi', async () => {
    const secret = doc('paid', 'Pullik dars', {
      state: 'locked',
      why: 'paid',
      words: 'yashirinkalit',
      parts: [{ text: 'Noyob ibora: shaffoftulki' }],
    });
    expect(find([secret], 'shaffoftulki')).toEqual([]);
    expect(find([secret], 'yashirinkalit')).toEqual([]);
    const [m] = match([secret], parseQuery('pullik dars'));
    expect(JSON.stringify(await m.hit())).not.toMatch(/shaffof|yashirin|Noyob/);
    expect(sealed(secret)).not.toHaveProperty('parts');
    expect(find([{ ...secret, state: 'open' }], 'shaffoftulki')).toEqual(['paid']);
  });
  it('uzun so‘rovda bitta ortiqcha so‘z natijani yo‘qotmaydi', () => {
    expect(find(docs, 'biznes reja tuzish namunalari')).toContain('plan');
    expect(find(docs, 'kosmik kema')).toEqual([]);
  });
});

describe('mavzu testi', () => {
  const docs = [
    doc('t1', '1-mavzu testi: Biznes g‘oya', { kind: 'test', topic: 1, order: 0 }),
    doc('l1', 'Biznes g‘oya', { topic: 1, order: 0 }),
    doc('t6', '6-mavzu testi: Biznes model', { kind: 'test', topic: 6, order: 5 }),
    doc('l6', 'Biznes model', { topic: 6, order: 5 }),
  ];
  it('test so‘ralsa — o‘sha mavzu testi birinchi, so‘ralmasa — mavzuning o‘zi', () => {
    for (const q of ['6-mavzu testi', 'test 6', 'тест 6', '6 тест'])
      expect(find(docs, q), q).toEqual(['t6', 'l6']);
    for (const q of ['6', '6-mavzu', 'dars 6']) expect(find(docs, q), q).toEqual(['l6', 't6']);
    expect(find(docs, 'biznes').map((x) => x[0])).toEqual(['l', 'l', 't', 't']);
    expect(find(docs, 'biznes test')[0][0]).toBe('t');
  });
});
