import { describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import registry from '../lib/cms/texts.generated.json';
import { EXTRA_TEXTS, type TextDef } from '../lib/cms/extra-texts';
import { cmsText, fill, setCms, varsOf } from '../lib/cms/runtime';
import { collect, registryText } from '../scripts/cms-keys.mjs';

/* 🔑 10.1: matn kalitlari. Ro'yxat koddan yig'iladi (npm run cms:keys) — kod bilan har doim mos bo'lsin. */
const all = [...(registry.texts as unknown as TextDef[]), ...EXTRA_TEXTS];

describe('matn kalitlari ro‘yxati', () => {
  it('ro‘yxat kod bilan mos, kalitsiz matn yo‘q', () => {
    const r = collect() as { list: TextDef[]; problems: string[]; missing: string[] };
    expect(r.problems).toEqual([]);
    expect(r.missing).toEqual([]);
    expect(fs.readFileSync('lib/cms/texts.generated.json', 'utf8') === registryText(r.list)).toBe(
      true,
    );
  });
  it('har kalit bitta marta uchraydi, sahifasi va bo‘limi bor', () => {
    const keys = all.map((x) => x.key);
    expect(keys.length).toBeGreaterThan(1800);
    expect(new Set(keys).size).toBe(keys.length);
    const pages = Object.keys(registry.pages);
    for (const x of all) {
      expect(pages, x.key).toContain(x.p);
      expect(x.s, x.key).not.toBe('');
      expect(x.key).toMatch(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/);
    }
  });
  it('bir xil matnli tugmalar alohida kalitga ega', () => {
    const same = all.filter((x) => x.d[0] === 'Davom etish');
    expect(same.length).toBeGreaterThan(3);
    expect(new Set(same.map((x) => x.key)).size).toBe(same.length);
  });
  it('o‘zgaruvchilar uch tilda bir xil va ro‘yxatda ko‘rsatilgan', () => {
    for (const x of all) {
      const used = new Set(x.d.flatMap((t) => (t ? varsOf(t) : [])));
      expect([...used].sort(), x.key).toEqual([...(x.v || [])].sort());
    }
  });
  it('ro‘yxatda shaxsiy ma’lumot yo‘q', () => {
    const text = JSON.stringify(all);
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.\w{2,}/);
    expect(text).not.toMatch(/\+998\d{9}/);
  });
});

describe('matnni ko‘rsatish', () => {
  it('kalitsiz va kalitli matn tahrir bo‘lmasa kodning o‘zi', () => {
    expect(cmsText('uz', 'Salom', 'Hi', 'Привет')).toBe('Salom');
    expect(cmsText('ru', 'Salom', 'Hi', 'Привет', 'home.hi.text')).toBe('Привет');
    expect(cmsText('en', '{count} ta', '{count} items', '', 'home.n.text', { count: 3 })).toBe(
      '3 items',
    );
  });
  it('o‘zgaruvchi faqat berilgan nomlarga qo‘yiladi', () => {
    expect(fill('Salom, {name}! {boshqa}', { name: 'Ali {count}' })).toBe(
      'Salom, Ali {count}! {boshqa}',
    );
  });
  it('yangi kodda standart matn o‘zgarsa ham administratorning matni ustun; olib tashlansa — yangi standart', () => {
    vi.stubGlobal('window', {});
    const now = () => cmsText('uz', 'Yangi standart nom', 'New', 'Новый', 'menu.library.label');
    setCms({ live: { uz: { 'menu.library.label': 'Kitob olami' } } });
    expect(now()).toBe('Kitob olami');
    setCms({ live: {} });
    expect(now()).toBe('Yangi standart nom');
    vi.unstubAllGlobals();
  });
});
