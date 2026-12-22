import { test, expect, type Browser, type Page } from '@playwright/test';

/* 🩺 10-8: «Tizim holati» — bittasi tekshirilmasa qolganlari turadi; server yiqilsa «Ma'lumot olinmadi» va qayta
   urinish; faqat administratorga; telefon va qorong'i rejimda sig'adi. */
async function open(browser: Browser, id: string, width = 1280, dark = false) {
  const c = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width, height: 844 },
  });
  await c.addInitScript((d) => localStorage.setItem('sq-theme', d ? 'dark' : 'light'), dark);
  const page = await c.newPage();
  await page.request.post('/api/auth/demo', { data: { id } });
  return page;
}
const card = (page: Page, id: string) => page.locator(`[data-check="${id}"]`);

test('administrator sees real states, plain advice and can recheck one service', async ({
  browser,
}) => {
  const page = await open(browser, 'demo-admin');
  await page.goto('/#ishlar/tizim', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Tizim holati' })).toBeVisible();
  await expect(card(page, 'server')).toContainText('Ishlayapti');
  await expect(card(page, 'database')).toContainText(/Javob vaqti/);
  // demo muhitda zaxira yo'q — vaqt ham, hajm ham o'ylab topilmaydi
  await expect(card(page, 'backup')).not.toContainText(/Hajmi|KB|MB/);
  // bitta tekshiruv yiqildi: qolganlari joyida, keyin o'zi tiklanadi
  await page.route('**/api/admin/system?id=files', (r) => r.abort());
  await card(page, 'files')
    .getByRole('button', { name: /^Qayta tekshirish/ })
    .click();
  await expect(
    card(page, 'files').getByRole('button', { name: /^Qayta tekshirish/ }),
  ).toBeEnabled();
  await expect(card(page, 'server')).toBeVisible();
  await page.unroute('**/api/admin/system?id=files');
  // tiklash sinovi: tasdiqdan keyin qayd etiladi
  await card(page, 'restore').getByRole('button', { name: 'Natijani qayd etish' }).click();
  const ask = page.getByRole('dialog', { name: 'Tiklash sinovi natijasi' });
  await expect(ask).toContainText('haqiqatan o‘tkazilgan');
  await ask.getByRole('button', { name: 'Qayd etish' }).click();
  await expect(ask).toHaveCount(0);
  await expect(card(page, 'restore')).toContainText('O‘tgan');
  await expect(card(page, 'restore')).toContainText('Sinov vaqti');
  await page.context().close();
});

test('server failure shows no made-up numbers and offers a retry', async ({ browser }) => {
  const page = await open(browser, 'demo-admin', 390);
  await page.route('**/api/admin/system', (r) =>
    r.fulfill({ status: 503, json: { error: 'Baza vaqtincha ishlamayapti.' } }),
  );
  await page.goto('/#ishlar/tizim', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Holatni olib bo‘lmadi' })).toBeVisible();
  await expect(page.locator('[data-check]')).toHaveCount(0);
  await page.unroute('**/api/admin/system');
  await page.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(card(page, 'server')).toBeVisible();
  await page.context().close();
});

test('teacher and student cannot open it by link or API', async ({ browser }) => {
  for (const id of ['demo-teacher', 'demo-student']) {
    const page = await open(browser, id);
    expect((await page.request.get('/api/admin/system')).status()).toBe(403);
    expect((await page.request.get('/api/admin/system?id=server')).status()).toBe(403);
    expect(
      (
        await page.request.post('/api/admin/system', { data: { op: 'restore', ok: true } })
      ).status(),
    ).toBe(403);
    await page.goto('/#ishlar/tizim', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('[data-check]')).toHaveCount(0);
    await page.context().close();
  }
});

test('phone and dark mode fit without sideways scrolling', async ({ browser }) => {
  for (const [width, dark] of [
    [360, false],
    [390, true],
  ] as const) {
    const page = await open(browser, 'demo-admin', width, dark);
    await page.goto('/#ishlar/tizim', { waitUntil: 'domcontentloaded' });
    await expect(card(page, 'server')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    const small = await page
      .locator('.sy button, .sy a')
      .evaluateAll((x) => x.filter((e) => e.getBoundingClientRect().height < 36).length);
    expect(small).toBe(0);
    await page.context().close();
  }
});
