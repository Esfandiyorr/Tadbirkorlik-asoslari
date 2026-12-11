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
