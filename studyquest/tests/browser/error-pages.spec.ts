import { test, expect } from '@playwright/test';

/* 🧭 Mavjud bo'lmagan manzil — tushunarli 404 sahifasi va bosh sahifaga yo'l. */
test('an unknown address shows a friendly page with a way home', async ({ page }) => {
  const r = await page.goto('/bu-sahifa-yoq', { waitUntil: 'domcontentloaded' });
  expect(r?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sahifa topilmadi');
  await expect(page).toHaveTitle('Sahifa topilmadi · Unistay');
  await page.setViewportSize({ width: 360, height: 760 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole('link', { name: 'Bosh sahifaga qaytish' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.oops-page')).toHaveCount(0);
});
