import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { ART_NAMES, artSrc, emojiArt } from '@/lib/emoji-art';
import { visualPath } from '@/lib/site-visuals';

/* 🎨 Emoji o'rnidagi chizilgan rasmlar: har bir nom uchun public/art da fayl bor, fayllar toza SVG (skript va
   tashqi havolasiz), ko'rinish belgisi (U+FE0F) bo'lsa ham, bo'lmasa ham topiladi, chizilmagan emoji o'zicha qoladi. */
const dir = join(__dirname, '..', 'public', 'art');

it('every drawn picture has a clean SVG file and every file is used', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.svg'));
  expect(new Set(files)).toEqual(new Set(ART_NAMES.map((name) => name + '.svg')));
  for (const file of files) {
    const svg = readFileSync(join(dir, file), 'utf8');
    expect(
      svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"'),
      file,
    ).toBe(true);
    expect(svg, file).not.toMatch(/<script|on[a-z]+=|href=|<image|<foreignObject/i);
    // har bir ishlatilgan gradient yoki kesim e'lon qilingan
    for (const [, id] of svg.matchAll(/url\(#([\w-]+)\)/g))
      expect(svg, file).toContain(`id="${id}"`);
  }
});

it('finds pictures with or without the emoji variation selector and leaves unknown emoji alone', () => {
  expect(emojiArt('🚀')).toBe(artSrc('rocket'));
  expect(emojiArt('🏷️')).toBe(artSrc('tag'));
  expect(emojiArt('🏷')).toBe(artSrc('tag'));
  expect(emojiArt('⚖')).toBe(artSrc('scales'));
  expect(emojiArt('👨‍🍳')).toBe(artSrc('chef'));
  expect(emojiArt('🦄')).toBeUndefined();
  expect(emojiArt('Matn')).toBeUndefined();
});

it('uses a place-specific picture where the same emoji means something else', () => {
  expect(emojiArt('🧪')).toBe(artSrc('flask'));
  expect(emojiArt('🧪', visualPath('home', 'guest-2'))).toBe(artSrc('checklist'));
  // administrator emojini o'zgartirsa va u chizilmagan bo'lsa — o'sha emoji qoladi
  expect(emojiArt('🦄', visualPath('home', 'guest-2'))).toBeUndefined();
});
