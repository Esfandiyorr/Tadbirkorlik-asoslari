import { test, expect } from '@playwright/test';

test('course progress belongs to its course and does not change saved grades', async ({ page }) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  const before = await (await page.request.get('/api/platform')).json();
  await page.goto('/#courses');
  // katalog kartasi: nomi, mavzular soni, o'quvchi holati va bitta amal
  const cards = page.locator('.ds-course-card');
  await expect(cards.filter({ hasText: 'Tadbirkorlik asoslari' })).toContainText('15 ta mavzu');
  await expect(
    cards.filter({ hasText: 'Tadbirkorlik asoslari' }).locator('.ds-course-go'),
  ).toHaveText(/Davom etish/);
  await page.goto('/#course/tad-asoslari');
  await expect(page.locator('.ds-course-head')).toContainText('186,5 / 1500');
  await page.goto('/#course/restoran');
  await expect(page.locator('.ds-course-head')).not.toContainText('186,5');
  const after = await (await page.request.get('/api/platform')).json();
  expect(after.user.academicPoints).toBe(before.user.academicPoints);
  expect(after.user.readingHistory).toEqual(before.user.readingHistory);
});

for (const width of [320, 390])
  test(`continue action is above the bottom navigation at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
    await page.goto('/#home');
    // «O'qishni davom ettirish» — birinchi ekranda, pastki menyudan yuqorida
    const action = page.locator('.ds-home-continue .ds-row').first();
    await expect(action).toBeVisible();
    const button = (await action.boundingBox())!,
      nav = (await page.locator('.bottom-nav').boundingBox())!;
    expect(button.y).toBeGreaterThan(0);
    expect(button.y + button.height).toBeLessThan(nav.y);
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
  });

test('topics are compact rows and public lesson plans work without granting course access', async ({
  page,
}) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.goto('/#course/tad-asoslari');
  // asosiy fan: bitta ro'yxat, filtrlarsiz; har qatorda raqam, nom, holat va bitta amal
  await expect(page.locator('.course-learning-list .filter-row')).toHaveCount(0);
  const first = page.locator('.lesson-card').first();
  await expect(first.locator('.ds-lesson-num')).toHaveText('1-mavzu');
  await expect(first).toContainText('Tadbirkorlik tafakkuri');
  await expect(first.locator('.lesson-link')).toHaveCount(1);
  await page.goto('/#course/restoran');
  const plan = page
    .locator('.lesson-item')
    .filter({ hasText: 'Menyu va allergenlar bilan ishlash' })
    .locator('.lesson-plan-preview');
  const group = page
    .locator('.course-module')
    .filter({ hasText: 'Menyu bilan ishlash va xalqaro xizmat amaliyoti' });
  if ((await group.getAttribute('open')) === null) await group.locator(':scope > summary').click();
  await plan.locator('summary').click();
  await expect(plan).toContainText('Yong‘oqqa allergiyasi bor mehmon');
  expect((await page.request.get('/api/platform?view=legacyLesson&lesson=r5')).status()).toBe(403);
});

/* 🏠 Bosh sahifa: salomlashish, bo'limlarga havolalar va «🔔 Eslatmalar» — administrator yozganlari va avtomatik
   (bugungi jonli o'yin); eslatma bo'lmasa — bo'lim ko'rinmaydi; kursga ruxsat kartalari bosh sahifada yo'q. */
test('the home page greets the student and shows the reminders the administrator controls', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  // administrator (oldinroq): avtomatik «bugungi mavzular» eslatmasi o'chiriladi — aks holda yakshanba kuni
  // (demo talabaning ochiq mavzusi muddati bugun tugaydi) bo'sh holat ko'rinmaydi
  const admin = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await admin.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  const remind = (input: Record<string, unknown>) =>
    admin.request.post('/api/platform', { data: { action: 'reminders', input } });
  await remind({ op: 'auto', topics: false, live: true });
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.route('**/api/platform?view=news', (route) => route.continue());
  await page.goto('/#home');
  await expect(page.locator('.ds-home-head h1')).toHaveText('Salom, Madina!');
  const box = page.locator('.ds-notices');
  // eslatma yo'q — bo'lim ham yo'q
  await expect(page.locator('.ds-home-continue')).toBeVisible();
  await expect(box).toHaveCount(0);
  await expect(page.locator('.ds-home .course-gate')).toHaveCount(0);
  // bo'limlarga havolalar: faqat ochiq bo'limlar (pullik xizmatlar demoda yopiq); guruh chati yo'q
  await expect(page.locator('.ds-shortcuts a')).toHaveText([/Kurslar/, /Kutubxona/, /Arena/]);

  // administrator: Sayt boshqaruvi → 📢 E'lonlar → 🔔 eslatmalar (guruhga, havola bilan)
  try {
    await admin.goto('/#admin', { waitUntil: 'domcontentloaded' });
    await admin.locator('.bo-card-btn').filter({ hasText: 'E’lonlar' }).first().click();
    const rem = admin.locator('.reminders-admin');
    await expect(rem).toContainText('Hozircha o‘zingiz yozgan eslatma yo‘q.');
    await rem.getByLabel(/Qisqa matn/).fill('Ertaga 9:00 da seminar');
    await rem.getByLabel(/Havola/).fill('#courses');
    // kimga: guruhlar ro'yxatidan belgilanadi
    await rem.getByRole('radio', { name: /Guruhlarga/ }).check();
    await rem.getByRole('checkbox', { name: /AP-223/ }).check();
    await rem.getByRole('button', { name: 'Eslatma qo‘shish' }).click();
    await expect(rem.locator('.reminders-list li')).toContainText('Ertaga 9:00 da seminar');
    await expect(rem.locator('.reminders-list li')).toContainText('👥 AP-223');
    // boshqa guruhga yozilgani bu talabaga chiqmaydi
    await remind({ op: 'add', t: 'FIZ-123 uchun eslatma', group: 'FIZ-123' });

    await page.reload();
    await expect(box.locator('.ds-notice')).toHaveCount(1);
    await expect(box).toContainText('Ertaga 9:00 da seminar');
    await expect(box).not.toContainText('FIZ-123');
    await box.getByRole('button', { name: /Ertaga 9:00 da seminar/ }).click();
    await expect.poll(() => new URL(page.url()).hash).toBe('#courses');

    // bugungi jonli test (Toshkent kuni ichida) ham eslatma — ikkalasi birga, vaqti bo'yicha
    const now = Date.now();
    const tashkentHour = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Tashkent',
        hour: '2-digit',
        hour12: false,
      }).format(now),
    );
    if (tashkentHour < 23) {
      await page.unroute('**/api/platform?view=news');
      await page.route('**/api/platform?view=news', async (route) => {
        const response = await route.fetch(),
          body = await response.json();
        body.live = {
          d: 'demo-game',
          open: now - 60000,
          start: now + 30 * 60000,
          end: now + 45 * 60000,
          type: 'quiz',
          nq: 5,
          qsec: 15,
        };
        await route.fulfill({ response, json: body });
      });
      await page.goto('/#home');
      await page.reload();
      await page
        .getByRole('button', { name: 'Tushunarli' })
        .click({ timeout: 10000 })
        .catch(() => {});
      await expect(box.locator('.ds-notice')).toHaveCount(2);
      const live = box.locator('.ds-notice').first();
      await expect(live).toContainText('Jonli test');
      await expect(live.locator('em')).toHaveText(/\d\d:\d\d da/);
      // administrator avtomatik jonli o'yin eslatmasini o'chiradi
      await remind({ op: 'auto', live: false });
      await page.reload();
      await expect(box.locator('.ds-notice')).toHaveCount(1);
      await expect(box).not.toContainText('Jonli test');
    }
  } finally {
    const view = await (await admin.request.get('/api/platform?view=reminders')).json();
    for (const r of view.items || []) await remind({ op: 'remove', id: r.id });
    await remind({ op: 'auto', live: true, topics: true });
    await admin.context().close();
  }
});

/* 📱 Telefonda (va ilovada) asosiylari: pastki menyu — ko'pi bilan 5 ta band (lib/modules.ts), qolgani ☰ menyuda;
   bosh sahifada bannerlar, statistika va reklama kartalari yo'q. */
test('on a phone the app shows the essentials: home, courses, library and profile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.goto('/#home');
  const nav = page.locator('.bottom-nav a');
  // Grantlar hali ochilmagan, pullik xizmatlar yopiq (demo) — o'rnida Kutubxona va Arena
  await expect(nav).toHaveText(['Asosiy', 'Kurslar', 'Kutubxona', 'Arena', 'Profil']);
  await expect(page.locator('.premium-card')).toHaveCount(0);
  await expect(page.locator('.ds-stats')).toHaveCount(0);
  // birinchi ekranda: salomlashish, bo'limlar va o'qishni davom ettirish
  await expect(page.locator('.ds-home-head h1')).toBeInViewport();
  await expect(page.locator('.ds-shortcut.is-courses')).toBeInViewport();
  await expect(page.locator('.ds-home-continue .ds-row').first()).toBeInViewport();
  // «Kurslar» — katalog; pastki menyuda «Kurslar» belgilangan
  await page.locator('.ds-shortcut.is-courses').click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#courses');
  await expect(nav.filter({ hasText: 'Kurslar' })).toHaveAttribute('aria-current', 'page');
  await page.locator('.ds-course-card').filter({ hasText: 'Tadbirkorlik asoslari' }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#course/tad-asoslari');
  await expect(page.locator('.lesson-card').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  // «Kutubxona» — pastki menyudan
  await nav.filter({ hasText: 'Kutubxona' }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#library');
  await expect(nav.filter({ hasText: 'Kutubxona' })).toHaveAttribute('aria-current', 'page');
  // ☰ menyuda qolganlari ham bor
  await page.getByRole('button', { name: 'Menyu' }).click();
  await expect(page.locator('.sidebar nav').first()).toContainText('Arena');
  // guruh chati yo'q — administratorga «Adminga xabar» orqali yoziladi
  await expect(page.locator('.sidebar')).not.toContainText(/chat/i);
});
