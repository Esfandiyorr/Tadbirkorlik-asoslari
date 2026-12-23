import { test, expect } from '@playwright/test';

/* 🛠 Asl baza to'xtatilganda ham saytda umumiy «texnik ishlar» yo'lagi chiqmaydi (egasining qarori, 2026-12-23):
   sahifa odatdagidek ochiladi. Xabar faqat baza kerak bo'lgan amalning o'zida (kirish, yuborish) ko'rinadi. */
test('no site-wide maintenance notice is shown while the database is down', async ({ page }) => {
  try {
    expect((await page.request.post('/api/status', { data: { db: 'down' } })).ok()).toBe(true);
    expect(await (await page.request.get('/api/status')).json()).toEqual({ db: 'down' });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.guest-features')).toBeVisible();
    await page.waitForTimeout(1500); // xabar kechikib chiqmasligiga ishonch
    await expect(page.getByText(/texnik ishlar/i)).toHaveCount(0);
    // tepada bo'sh joy ham qolmaydi: ish maydoni ekranning eng yuqorisidan boshlanadi
    expect((await page.locator('.app-workspace').boundingBox())!.y).toBe(0);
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
});
