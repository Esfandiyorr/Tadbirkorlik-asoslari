import { test, expect, type Browser, type Page } from '@playwright/test';

/* ✅ 10: «Bugungi ishlar» — administrator kirganda birinchi ochiladi; kartadagi son ro'yxat bilan bir xil; vazifa
   qo'shish, biriktirish, rejalashtirish, bajarish; ikki administrator; tarmoq xatosi; telefon va qorong'i rejim. */
const RUN = Date.now().toString(36).slice(-5);
async function open(browser: Browser, id: string, width = 1280) {
  const c = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width, height: 844 },
  });
  const page = await c.newPage();
  await page.request.post('/api/auth/demo', { data: { id } });
  return page;
}
const post = (page: Page, data: object) => page.request.post('/api/admin/tasks', { data });
const row = (page: Page, text: string) => page.locator('.dk-row').filter({ hasText: text });

test('administrator lands on the desk once and every counter opens a list of the same length', async ({
  browser,
}) => {
  const page = await open(browser, 'demo-admin');
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('h1')).toContainText('Xayrli');
  await expect(page).toHaveURL(/#admin$/);
  await expect(page.locator('.dk-date')).toContainText(
    /yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentabr|oktabr|noyabr|dekabr/,
  );
  // keyin «Bosh sahifa» odatdagidek ochiladi
  await page.locator('.sidebar').getByRole('link', { name: 'Bosh sahifa' }).click();
  await expect(page.locator('.dk')).toHaveCount(0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.dk')).toHaveCount(0);
  await page.locator('.sidebar a[href="#admin"]').click();

  await post(page, {
    op: 'add',
    rid: 'tile' + RUN + '1',
    title: 'Kechikkan ' + RUN,
    section: 'manual',
    due: Date.now() - 3600_000,
    urgent: false,
    who: '',
  });
  await post(page, {
    op: 'add',
    rid: 'tile' + RUN + '2',
    title: 'Shoshilinch ' + RUN,
    section: 'manual',
    due: null,
    urgent: true,
    who: '',
  });
  await page.getByRole('button', { name: 'Yangilash' }).click();
  await expect(page.locator('.dk-top')).toContainText(RUN);
  await expect(page.locator('[data-tile="submissions"]')).toContainText('Hali yo‘q');
  for (const id of ['today', 'overdue', 'unanswered', 'orders', 'review', 'files', 'errors']) {
    const tile = page.locator(`[data-tile="${id}"]`);
    const n = Number((await tile.locator('strong').innerText()).trim());
    await tile.click();
    await expect(page.locator('#dk-list-h')).toContainText(`— ${n} ta`);
    await expect(page.locator('.dk-row')).toHaveCount(Math.min(n, 15));
  }
  await page.context().close();
});

test('a task is created, planned, assigned and finished; the second administrator sees a clear conflict', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const [page, other] = await Promise.all([
    open(browser, 'demo-admin'),
    open(browser, 'demo-admin'),
  ]);
  const title = 'Hisobot ' + RUN;
  await page.goto('/#admin', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Vazifa qo‘shish' }).click();
  const form = page.getByRole('dialog', { name: 'Yangi vazifa' });
  await form.getByLabel('Vazifa nomi').fill(title);
  // tarmoq uzilsa — oyna yopilmaydi, matn turadi
  await page.context().setOffline(true);
  await form.getByRole('button', { name: 'Qo‘shish' }).click();
  await expect(form.getByLabel('Vazifa nomi')).toHaveValue(title);
  await page.context().setOffline(false);
  await form.getByRole('button', { name: 'Qo‘shish' }).click();
  await expect(form).toBeHidden();
  await page.getByPlaceholder('Nomi yoki foydalanuvchi bo‘yicha qidiring').fill(title);
  await expect(page.locator('.dk-row')).toHaveCount(1);

  // ikkinchi administrator eski holatni ochib turibdi
  await other.goto('/#admin', { waitUntil: 'domcontentloaded' });
  await other.getByPlaceholder('Nomi yoki foydalanuvchi bo‘yicha qidiring').fill(title);
  await expect(row(other, title)).toHaveCount(1);

  await row(page, title).getByRole('button', { name: 'Biriktirish' }).click();
  const assign = page.getByRole('dialog', { name: 'Biriktirish' });
  await assign.getByLabel('Mas’ul xodim').selectOption('demo-teacher');
  await assign.getByRole('button', { name: 'Biriktirish' }).click();
  await expect(row(page, title)).not.toContainText('Biriktirilmagan');

  await row(other, title).getByRole('button', { name: 'Keyinga rejalashtirish' }).click();
  await other.getByRole('button', { name: 'Ertaga', exact: true }).click();
  await expect(
    other
      .locator('.toast, [role="status"]')
      .filter({ hasText: /boshqa xodim/i })
      .first(),
  ).toBeVisible();
  await expect(row(other, title)).not.toContainText('Biriktirilmagan'); // birinchining ishi saqlangan

  await row(other, title).getByRole('button', { name: 'Keyinga rejalashtirish' }).click();
  await other.getByRole('button', { name: 'Ertaga', exact: true }).click();
  await expect(row(other, title)).toContainText('Rejalashtirilgan');
  await row(other, title).getByRole('button', { name: 'Bajarildi' }).click();
  await other.getByRole('dialog').getByRole('button', { name: 'Bajarildi' }).click();
  await expect(row(other, title)).toHaveCount(0);
  await other.getByRole('button', { name: /^Bajarilgan/ }).click();
  await expect(row(other, title)).toContainText('Bajarildi');
  await row(other, title).getByRole('button', { name: 'O‘chirish' }).click();
  const del = other.getByRole('dialog', { name: 'Vazifani o‘chirish' });
  await expect(del).toContainText('Buni qaytarib bo‘lmaydi');
  await del.getByRole('button', { name: 'O‘chirish' }).click();
  await expect(row(other, title)).toHaveCount(0);
  await Promise.all([page.context().close(), other.context().close()]);
});

test('server failure shows “Ma’lumot olinmadi” instead of zero; students get no desk; phone and dark fit', async ({
  browser,
}) => {
  const page = await open(browser, 'demo-admin', 390);
  await page.addInitScript(() => localStorage.setItem('sq-theme', 'dark'));
  let broken = true;
  await page.route('**/api/admin/tasks', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    if (broken)
      return route.fulfill({ status: 503, json: { error: 'Xizmat vaqtincha ishlamayapti' } });
    const r = await route.fetch();
    const body = await r.json();
    return route.fulfill({ json: { ...body, failed: ['orders', 'library'] } });
  });
  await page.goto('/#admin', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.dk-tile')).toHaveCount(0);
  await expect(page.getByRole('alert').filter({ hasText: 'Ma’lumot olinmadi' })).toBeVisible();
  broken = false;
  await page.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(page.locator('[data-tile="orders"]')).toContainText('Ma’lumot olinmadi');
  await expect(page.locator('[data-tile="review"]')).toContainText('Ma’lumot olinmadi');
  await expect(page.locator('[data-tile="orders"] strong')).not.toHaveText('0');
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThan(2);
  }
  await page.context().close();

  const student = await open(browser, 'demo-student');
  expect((await student.request.get('/api/admin/tasks')).status()).toBe(403);
  expect(
    (
      await post(student, {
        op: 'add',
        rid: 'hack000001',
        title: 'Yo‘q',
        section: 'manual',
        due: null,
        urgent: false,
        who: '',
      })
    ).status(),
  ).toBe(403);
  await student.goto('/#ishlar', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('main')).toContainText('ruxsat yo‘q');
  await expect(student.locator('.sidebar a[href="#ishlar"]')).toHaveCount(0);
  await student.context().close();
});
