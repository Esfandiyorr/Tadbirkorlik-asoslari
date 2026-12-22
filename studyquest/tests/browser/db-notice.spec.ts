import { test, expect } from '@playwright/test';

/* 🛠 Asl baza to'xtatilganda saytning tepasida «texnik ishlar» xabari chiqadi, baza qaytganda yo'qoladi. */
test('a maintenance notice appears while the database is down and goes away after', async ({
  page,
}) => {
  try {
    expect((await page.request.post('/api/status', { data: { db: 'down' } })).ok()).toBe(true);
    expect(await (await page.request.get('/api/status')).json()).toEqual({ db: 'down' });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    const notice = page.locator('.db-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('Texnik ishlar olib borilmoqda.');
    // kompyuter va planshet: yo'lak yon menyudagi logotipni yopmaydi va ish maydonini to'liq egallaydi
    for (const [width, height] of [
      [1366, 900],
      [1024, 768],
    ]) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(async () => {
          const bar = (await notice.boundingBox())!;
          const side = (await page.locator('.app-shell > .sidebar').boundingBox())!;
          return bar.x >= side.x + side.width && Math.round(bar.x + bar.width) === width;
        })
        .toBe(true);
    }
    // 09: mehmon kartasida yopilgan o'yinlar emas, hozirgi Arena yoziladi
    const cards = page.locator('.guest-features');
    await expect(cards).toContainText('Jonli test, jamoaviy poyga va «Brendni top»');
    await expect(cards).not.toContainText(/shashka|shaxmat|sudoku|puzzle/i);
    await page.setViewportSize({ width: 360, height: 760 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
  } finally {
    await page.request.post('/api/status', { data: { db: null } });
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.app-shell, .auth-shell, main').first()).toBeVisible();
  await expect(page.locator('.db-notice')).toHaveCount(0);
});
