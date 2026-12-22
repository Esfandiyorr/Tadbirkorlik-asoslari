import { test, expect, type Browser } from '@playwright/test';

/* 🧑‍💼 10-2: «Xodimlar va vakolatlar» — bosh administrator vakolat beradi, xodim faqat o'z bo'limini ko'radi,
   ikki oynadan saqlansa ikkinchisi ogohlantiriladi, jurnalda qayd etiladi. */
async function open(browser: Browser, id: string, width = 1280, dark = false) {
  const c = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width, height: 844 },
  });
  await c.addInitScript((d) => {
    localStorage.setItem('sq-theme', d ? 'dark' : 'light');
    sessionStorage.setItem('sq-bo-section', 'staff');
    sessionStorage.setItem('sq-staff-tab', 'site');
  }, dark);
  const page = await c.newPage();
  await page.request.post('/api/auth/demo', { data: { id } });
  return page;
}
const staff = (page: Awaited<ReturnType<typeof open>>) =>
  page.request.get('/api/admin/staff').then((r) => r.json());

test('the chief gives and takes a duty; the person sees only that section', async ({ browser }) => {
  const page = await open(browser, 'demo-admin');
  const other = await open(browser, 'demo-admin');
  for (const p of [page, other]) {
    await p.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
    await p.getByLabel('Hisob nomi').fill('Madina');
    await p.getByRole('button', { name: 'Qidirish' }).click();
  }
  const row = (p: typeof page) =>
    p.locator('.ad-people li').filter({ hasText: 'Madina Ergasheva' }).first();
  await row(page)
    .getByRole('checkbox', { name: /^Kutubxona/ })
    .check();
  await row(other)
    .getByRole('checkbox', { name: /^Moderator/ })
    .check();
  await row(page).getByRole('button', { name: 'Saqlash' }).click();
  await expect(page.getByText('Saqlandi', { exact: true })).toBeVisible();
  // ikkinchi oyna eski ma'lumot bilan saqlay olmaydi
  const refused = other.waitForResponse(
    (r) => r.url().endsWith('/api/admin/staff') && r.request().method() === 'POST',
  );
  await row(other).getByRole('button', { name: 'Saqlash' }).click();
  expect((await refused).status()).toBe(409);
  expect(
    (await staff(page)).people.find((p: { name: string }) => p.name === 'Madina Ergasheva').duties,
  ).toEqual(['library']);
  await expect(page.locator('.ad-journal')).toBeVisible();

  // talaba faqat o'z bo'limini ko'radi: menyu, havola va API
  const student = await open(browser, 'demo-student');
  await student.goto('/#ishlar', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.dk')).toBeVisible();
  await student.goto('/#ishlar/kutubxona', { waitUntil: 'domcontentloaded' });
  await expect(student.getByRole('heading', { name: 'Kutubxona materiallari' })).toBeVisible();
  for (const [url, status] of [
    ['/api/admin/tasks', 200],
    ['/api/admin/system', 403],
    ['/api/admin/staff', 403],
    ['/api/services?admin=1', 403],
    ['/api/announcements?view=admin', 403],
  ] as const)
    expect((await student.request.get(url)).status(), url).toBe(status);

  // vakolat olinsa — o'sha zahoti yopiladi
  const me = (await staff(page)).people.find(
    (p: { name: string }) => p.name === 'Madina Ergasheva',
  );
  const off = await page.request.post('/api/admin/staff', {
    data: { op: 'duties', uid: me.id, duties: [], v: me.v },
  });
  expect(off.status()).toBe(200);
  expect((await student.request.get('/api/admin/tasks')).status()).toBe(403);
  await student.goto('/#home');
  await student.goto('/#ishlar', { waitUntil: 'domcontentloaded' });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.getByRole('heading', { name: 'Bu bo‘limga ruxsat yo‘q' })).toBeVisible();
  for (const p of [page, other, student]) await p.context().close();
});

test('fits phone and dark mode, and a failed load offers a retry', async ({ browser }) => {
  for (const dark of [false, true]) {
    const page = await open(browser, 'demo-admin', 375, dark);
    await page.route('**/api/admin/staff', (r) => r.abort());
    await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
    const again = page.getByRole('button', { name: 'Qayta urinish' }).first();
    await expect(again).toBeVisible();
    await expect(page.locator('.ad-people')).toHaveCount(0);
    await page.unroute('**/api/admin/staff');
    await again.click();
    await expect(page.locator('.ad-people li').first()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(0);
    await page.context().close();
  }
});
