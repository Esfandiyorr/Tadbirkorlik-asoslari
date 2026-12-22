import { describe, expect, it } from 'vitest';
import {
  BASES,
  BASE_SPEC,
  BLOCKS,
  LOCKED_BLOCKS,
  cleanBlocks,
  cleanSpec,
  contrast,
  contrastIssues,
  specProblems,
  themeVars,
  usedFonts,
} from '../lib/cms/theme';

/* 🎨 10.3: dizayn sozlamalari — xavfsiz chegaralar, kontrast va CSS o'zgaruvchilari. */
describe('dizayn sozlamalari', () => {
  it('tayyor asoslar o‘qiladi va o‘z tekshiruvidan o‘tadi', () => {
    for (const b of BASES) {
      expect(contrastIssues(BASE_SPEC[b]), b).toEqual([]);
      expect(specProblems(BASE_SPEC[b]), b).toEqual([]);
      expect(cleanSpec(BASE_SPEC[b])).toEqual(BASE_SPEC[b]);
    }
  });
  it('kontrast WCAG formulasi bo‘yicha', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });
  it('o‘qib bo‘lmaydigan rang nashrni to‘xtatadi, tugma foni — faqat ogohlantiradi', () => {
    const s = structuredClone(BASE_SPEC.asl);
    s.colors.light.text = '#dddddd';
    s.colors.light.button = '#f0f0f0';
    s.colors.light.buttonText = '#111111';
    const list = contrastIssues(s);
    expect(list.some((x) => x.fg === 'text' && x.block)).toBe(true);
    expect(list.find((x) => x.fg === 'button')?.block).toBe(false);
  });
  it('kod, noma’lum maydon va chegaradan tashqari qiymat qabul qilinmaydi', () => {
    const bad = structuredClone(BASE_SPEC.asl) as unknown as Record<string, never>;
    Object.assign(bad, { css: 'body{display:none}', script: 'alert(1)' });
    Object.assign((bad.colors as { light: object }).light, {
      page: 'url(javascript:alert(1))',
      card: 'red;}body{display:none',
    });
    Object.assign(bad.shape as object, { buttonHeight: 10, cardRadius: 999 });
    const found = specProblems(bad);
    expect(found).toEqual(
      expect.arrayContaining([
        'css',
        'script',
        'colors.light.page',
        'colors.light.card',
        'shape.buttonHeight',
        'shape.cardRadius',
      ]),
    );
    const clean = cleanSpec(bad);
    expect(clean.colors.light.page).toBe(BASE_SPEC.asl.colors.light.page);
    expect(clean.shape.buttonHeight).toBe(44);
    expect(clean.shape.cardRadius).toBe(32);
    expect(JSON.stringify(themeVars(clean, false))).not.toMatch(/javascript|display|;/);
  });
  it('dekorativ shrift oddiy matn va tugmada tanlanmaydi', () => {
    const s = structuredClone(BASE_SPEC.asl);
    s.fonts.body.font = 'caveat';
    s.fonts.deco.font = 'caveat';
    const clean = cleanSpec(s);
    expect(clean.fonts.body.font).toBe('system');
    expect(clean.fonts.deco.font).toBe('caveat');
    expect(usedFonts(clean)).toEqual(['caveat']);
  });
  it('majburiy bo‘limlar yashirilmaydi, tushib qolgan bo‘lim oxiriga qo‘shiladi', () => {
    const b = cleanBlocks({ order: ['arena', 'today', 'arena'], hidden: ['today', 'services'] });
    expect(b.order.slice(0, 2)).toEqual(['arena', 'today']);
    expect([...b.order].sort()).toEqual([...BLOCKS].sort());
    expect(b.hidden).toEqual(['services']);
    for (const x of LOCKED_BLOCKS)
      expect(cleanBlocks({ order: [], hidden: [x] }).hidden).toEqual([]);
  });
});
