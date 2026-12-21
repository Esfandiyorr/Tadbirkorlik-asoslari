import { test, expect } from '@playwright/test';

// 🔒 09: eski o'yinlar yopilgan (lib/arena/closed.ts). Bu sinovlar faqat ortga qaytarilganda
// (NEXT_PUBLIC_ARENA_OLD_GAMES=open) ishlaydi; yopiq holat — tests/browser/arena.spec.ts.
test.skip(process.env.NEXT_PUBLIC_ARENA_OLD_GAMES !== 'open', 'Eski o‘yin 09-bosqichda yopilgan');

test('the game arena keeps seven games and shows the EduMetod catalog', async ({ page }) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.goto('/#arena', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.edu-hero h1')).toContainText('Ta’limni interaktiv qiling');
  // «O'yinlar» bo'limida faqat qolgan 7 ta o'yin
  await page.locator('.edu-cat').filter({ hasText: 'O‘yinlar' }).first().click();
  const titles = page.locator('.edu-grid .edu-card-body b');
  await expect(titles).toHaveText([
    'Jamoaviy poyga',
    'Biznes',
    'Brendni top',
    'Puzzle',
    'Jonli test',
    'Yozuv marafoni',
    'Krossvord yasash',
  ]);
  // olib tashlangan o'yinlar hech qayerda yo'q
  await page.getByRole('button', { name: 'Tozalash' }).click();
  for (let i = 0; i < 6 && (await page.locator('.edu-more button').count()); i++)
    await page.locator('.edu-more button').click();
  const all = (await page.locator('.edu-grid .edu-card-body b').allTextContents()).join(' | ');
  for (const gone of [
    'Shashka',
    'Shaxmat',
    'To‘rttalik',
    'Sudoku',
    'Xotira kartalari',
    'Atama va ta’rif',
    'Foyda hisobi',
  ])
    expect(all).not.toContain(gone);
  for (const n of ['SWOT tahlil', 'So‘zlar buluti', 'Imtihon biletlari', 'Lex.uz', 'Titul varaq'])
    expect(all).toContain(n);
  // 🏁 jamoaviy poyga — alohida sahifa; Krossvord — eski arena ichida
  await page.getByRole('button', { name: 'Jamoaviy poyga', exact: true }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe('/poyga');
  await page.goto('/#arena', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Krossvord yasash', exact: true }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#arena/play/kross');
  await expect(page.locator('.native-arena .native-document')).toBeVisible();
  // olib tashlangan o'yin havolasi o'yin maydoniga qaytadi
  await page.goto('/#arena/play/create/dama', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.edu-hero')).toBeVisible();
  await expect(page.locator('.native-arena')).toHaveCount(0);
});

test('teachers and administrators enter the arena with their own player account', async ({
  page,
}) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-teacher' } });
  await page.goto('/#arena/play/puzzle', { waitUntil: 'domcontentloaded' });
  const arena = page.locator('.native-arena .native-document');
  await expect(arena).toContainText('Rasm tanlang');
  await expect(arena).not.toContainText('Mustaqil ta’lim');
  await expect(page.locator('.arena-note')).toContainText('o‘qituvchi sifatida');
  const player = await page.evaluate(() => JSON.parse(localStorage.getItem('terdu_staff_player')!));
  expect(player.id).toMatch(/^tc_/);
});

test('guess the brand: ten logos, timer, facts and a final score', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#arena/brand', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Boshlash/ }).click();
  await expect(page.locator('.bg-options button')).toHaveCount(4);
  await expect(page.locator('.bg-timer')).toBeVisible();
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('.bg-progress')).toContainText(i + 1 + ' / 10');
    await page.keyboard.press('1');
    await expect(page.locator('.bg-fact')).toBeVisible();
    await expect(page.locator('.bg-fact p')).not.toBeEmpty();
    await page.keyboard.press('Enter');
  }
  await expect(page.locator('.bg-done')).toContainText('10 tadan');
  await expect(page.locator('.bg-review > div')).toHaveCount(10);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
