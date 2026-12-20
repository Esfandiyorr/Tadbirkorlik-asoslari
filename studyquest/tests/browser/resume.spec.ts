import { test, expect, type Page } from '@playwright/test';

/* ▶️ 08: «Davom etish». Bo'lim standart yopiq; ochilgach dars sahifasi joriy slaydni serverga yozadi, bosh sahifa
   (ikkala dizaynda) aynan o'sha kurs, mavzu va slaydni ochadi — boshqa qurilmada ham. Bir nechta kursda — oxirgi
   davom ettirilgan kurs. Hali boshlamaganga ochiq kurslar tavsiya qilinadi. */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
async function resume(admin: Page, mode: 'off' | 'all') {
  expect((await admin.request.post('/api/learn', { data: { part: 'resume', mode } })).ok()).toBe(
    true,
  );
}
/** Darsni ochib, n-slaydga (0 dan) o'tadi va server yozuvini kutadi. */
async function read(page: Page, lesson: string, n: number) {
  // bo'lim holati 60 soniya keshda turadi — to'liq qayta yuklab yangisini olamiz
  await page.goto('/#lesson/' + lesson, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.native-document > .inner')).toBeVisible();
  const select = page.locator('.reader-controls').getByRole('combobox');
  await expect(select).toBeEnabled();
  const saved = page.waitForResponse(
    (r) =>
      r.url().endsWith('/api/learn') &&
      r.request().method() === 'POST' &&
      r.request().postData()?.includes(`"slide":${n}`) === true,
  );
  await select.selectOption(String(n));
  expect((await saved).ok()).toBe(true);
}

test('continue where you stopped: closed by default, exact slide on another device, last course first, suggestions, both designs', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const base = test.info().project.use.baseURL;
  const admin = await (await browser.newContext({ baseURL: base })).newPage();
  await as(admin, 'demo-admin');
  await resume(admin, 'off');
  await as(page, 'demo-student');

  // yopiq: yozilmaydi va bosh sahifada ko'rinmaydi
  const closed = await page.request.post('/api/learn', {
    data: { op: 'place', lesson: 'm13', slide: 5 },
  });
  expect(closed.status()).toBe(404);
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.home-banner')).toBeVisible();
  await expect(page.getByTestId('resume-card')).toHaveCount(0);

  await resume(admin, 'all');
  try {
    // hali hech narsa o'qimagan (o'qituvchi) — ochiq kurslar tavsiyasi
    const fresh = await (await browser.newContext({ baseURL: base })).newPage();
    await as(fresh, 'demo-teacher');
    await fresh.goto('/#home', { waitUntil: 'domcontentloaded' });
    const start = fresh.getByTestId('resume-card');
    await expect(start).toHaveClass(/is-start/);
    await expect(start).toContainText('siz uchun ochiq kurslar');
    await expect(start).toContainText('Tadbirkorlik asoslari');
    await expect(start.getByRole('link', { name: /Boshlash/ }).first()).toHaveAttribute(
      'href',
      /#lesson\//,
    );
    await fresh.close();

    // talaba 13-mavzuning 6-slaydida to'xtadi
    await read(page, 'm13', 5);
    // boshqa qurilma: o'sha joy serverdan
    const phone = await (
      await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 } })
    ).newPage();
    await as(phone, 'demo-student');
    await phone.goto('/#home', { waitUntil: 'domcontentloaded' });
    const card = phone.getByTestId('resume-card');
    await expect(card).toContainText('13-mavzu');
    await expect(card).toContainText('6-slayd / 18');
    expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await card.getByRole('link', { name: /Davom etish/ }).click();
    await expect(phone).toHaveURL(/#lesson\/m13\/6$/);
    await expect(phone.locator('.native-document')).toHaveAttribute('data-native-index', '5');
    await phone.close();

    // Daftar dizayni: «Bugungi ishlar»da va asosiy tugmada
    expect(
      (
        await admin.request.post('/api/skin', {
          data: { mode: 'all', groups: [], access: 'all' },
        })
      ).ok(),
    ).toBe(true);
    expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
    try {
      await page.goto('/#home', { waitUntil: 'domcontentloaded' });
      await page.reload({ waitUntil: 'domcontentloaded' });
      const row = page.locator('.dh-tasks li').filter({ hasText: '13-mavzu' });
      await expect(row).toContainText('6-slayd');
      await expect(row).toContainText('Davom etish');
      await expect(page.locator('.dh-actions a.dh-link')).toHaveAttribute('href', '#lesson/m13/6');
    } finally {
      await page.request.put('/api/skin', { data: { skin: 'asl' } });
      await admin.request.post('/api/skin', {
        data: { mode: 'off', access: 'premium', default: 'asl' },
      });
    }

    // bir nechta kurs: oxirgi davom ettirilgani ko'rsatiladi (administrator pullik kursni ham ochadi)
    await read(admin, 'm2', 3);
    await read(admin, 'r1', 1);
    await admin.goto('/#home', { waitUntil: 'domcontentloaded' });
    const last = admin.getByTestId('resume-card');
    await expect(last).toContainText('Restoran xodimlari malakasini oshirish');
    await expect(last).toContainText('2-slayd');
    await read(admin, 'm2', 4);
    await admin.goto('/#home', { waitUntil: 'domcontentloaded' });
    await expect(admin.getByTestId('resume-card')).toContainText('Tadbirkorlik asoslari');
    await expect(admin.getByTestId('resume-card')).toContainText('5-slayd');
  } finally {
    await resume(admin, 'off');
    await admin.close();
  }
});
