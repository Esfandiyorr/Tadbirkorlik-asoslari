import { test, expect, type Browser, type Page } from '@playwright/test';

/* 🔗 Saytning pastki qismi, ochiq ma'lumot sahifalari, «Aloqa va jamoa» boshqaruvi va menyu joyi (chapda yoki
   tepada). Faqat demo, ism va aloqalar o'ylab topilgan. */
const BASE = 'http://127.0.0.1:3200';
const as = (page: Page, id: string) => page.request.post('/api/auth/demo', { data: { id } });
const save = (page: Page, input: object) =>
  page.request.post('/api/platform', { data: { action: 'siteContacts', input } });
const NONE = { op: 'contacts', links: {}, email: '', phone: '', address: '', hours: '' };
async function person(browser: Browser, id: string, more: object = {}) {
  const c = await browser.newContext({ baseURL: BASE, ...more });
  const page = await c.newPage();
  if (id) await as(page, id);
  return page;
}
async function clean(browser: Browser) {
  const page = await person(browser, 'demo-admin');
  const v = await (await page.request.get('/api/platform?view=siteContacts')).json();
  for (const m of v.team) await save(page, { op: 'remove', id: m.id });
  await save(page, NONE);
  await save(page, { op: 'travel', on: false, style: 'sunset' });
  await page.context().close();
}
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

test.describe.configure({ mode: 'serial' });
test.beforeAll(({ browser }) => clean(browser));
test.afterAll(({ browser }) => clean(browser));

test('the footer leads to every information page in three languages, without signing in', async ({
  page,
}) => {
  test.slow();
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const foot = page.locator('.site-footer');
  await expect(foot.getByRole('link')).toHaveText([
    'Loyiha haqida',
    'Bizning jamoa',
    'Biz bilan aloqa',
    'Brend qo‘llanmasi',
    'Hamkorlik',
    'Foydalanish shartlari',
    'Maxfiylik siyosati',
    'Hisobni o‘chirish',
    'So‘nggi yangiliklar',
    'Kurslar',
    'Kutubxona',
    'Telefon ilovasi',
  ]);
  // havola kiritilmagan — belgi ham yo'q
  await expect(page.locator('.site-footer-social')).toHaveCount(0);
  const pages: [string, string, string, string][] = [
    ['Loyiha haqida', '/about', 'О проекте', 'About the project'],
    ['Bizning jamoa', '/team', 'Наша команда', 'Our team'],
    ['Biz bilan aloqa', '/contact', 'Связаться с нами', 'Contact us'],
    ['Brend qo‘llanmasi', '/brand', 'Бренд-гайд', 'Brand guide'],
    ['Hamkorlik', '/partners', 'Сотрудничество', 'Partnership'],
    ['Foydalanish shartlari', '/terms', 'Условия использования', 'Terms of use'],
  ];
  for (const [uz, path, ru, en] of pages) {
    await foot.getByRole('link', { name: uz, exact: true }).click();
    await expect(page).toHaveURL(path + '?lang=uz');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(uz);
    await expect(foot.locator('[aria-current="page"]')).toHaveText(uz);
    for (const [name, title] of [
      ['Русский', ru],
      ['English', en],
    ]) {
      await page.locator('.legal-langs').getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(foot.locator('[aria-current="page"]')).toHaveText(title);
    }
    for (const width of [360, 820, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await fits(page), path + ' ' + width).toBe(true);
    }
    await page.locator('.legal-langs').getByRole('link', { name: 'O‘zbekcha' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(uz);
  }
  // yangiliklar ilova ichida ochiladi; olinmasa — «0» yoki bo'sh ro'yxat emas, xato va qayta urinish
  await page.route('**/api/platform?view=news', (r) => r.fulfill({ status: 500, body: '{}' }));
  await foot.getByRole('link', { name: 'So‘nggi yangiliklar' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('So‘nggi yangiliklar');
  await expect(page.locator('.news-page')).toContainText('Ma’lumot olinmadi');
  const again = page.getByRole('button', { name: 'Qayta urinish' });
  await expect(again).toBeVisible();
  await page.unroute('**/api/platform?view=news');
  // boshqa oyna (yon menyudagi e'lon) shu ma'lumotni o'zi qayta so'rab ulgursa, tugma bosilishidan oldin yo'qoladi
  await expect(async () => {
    if (await again.isVisible()) await again.click({ timeout: 1000 });
    await expect(page.locator('.news-page [role="alert"]')).toHaveCount(0, { timeout: 2000 });
  }).toPass({ timeout: 20_000 });
});

test('the administrator adds people with pictures and social links; everyone sees them', async ({
  browser,
}) => {
  test.slow();
  const admin = await person(browser, 'demo-admin');
  // sekin qurilma: rasm darhol tayyor bo'lmaydi — «Saqlash» uni kutadi, rasm tushib qolmaydi
  await admin.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...a) {
      setTimeout(() => real.apply(this, a), 700);
    };
  });
  await admin.goto('/#home', { waitUntil: 'domcontentloaded' });
  // havola kiritilmaguncha administratorga eslatma bor va u shu bo'limga olib boradi
  await admin.locator('.site-footer-hint').click();
  await expect(admin).toHaveURL(/#admin\/contacts$/);
  const box = admin.locator('.bo-contacts');
  await expect(box).toContainText('Hali hech kim qo‘shilmagan');
  const add = async (name: string, role: string, text: string, picture = false) => {
    await box.getByRole('button', { name: 'Odam qo‘shish' }).click();
    const form = box.locator('.team-form');
    await form.getByLabel('Ism va familiya').fill(name);
    await form.getByLabel('Lavozimi', { exact: true }).fill(role);
    await form.getByLabel('Nima vazifa qiladi', { exact: true }).fill(text);
    if (picture) {
      await form.locator('input[type=file]').setInputFiles('public/skins/daftar/hero-boy.webp');
      await expect(form.getByRole('button', { name: 'Rasm tayyorlanmoqda…' })).toBeDisabled();
    }
    await form.getByRole('button', { name: 'Saqlash' }).click();
    await expect(form).toHaveCount(0);
    await expect(box.locator('.team-admin-list')).toContainText(name);
  };
  await add('Namuna Birinchi', 'Fan o‘qituvchisi', 'Darslarni tayyorlaydi.', true);
  await add('Namuna Ikkinchi', 'Dizayner', 'Muqova chizadi.');
  await expect(box.locator('.team-admin-list li').first().locator('img')).toBeVisible();
  // tartib: ikkinchi odam yuqoriga chiqadi
  await box.getByRole('button', { name: 'Namuna Ikkinchi: yuqoriga' }).click();
  await expect(box.locator('.team-admin-list li').first()).toContainText('Namuna Ikkinchi');
  // tahrirlash: ruscha lavozim
  await box.getByRole('button', { name: 'Namuna Birinchi: tahrirlash' }).click();
  await box.locator('.team-form summary').click();
  await box.getByLabel('Русский: lavozimi').fill('Преподаватель');
  await box.locator('.team-form').getByRole('button', { name: 'Saqlash' }).click();
  await expect(box.locator('.team-form')).toHaveCount(0);

  // ijtimoiy tarmoqlar: noto'g'ri manzil saqlanmaydi
  await box.getByRole('tab', { name: 'Aloqa va tarmoqlar' }).click();
  await box.getByLabel('Telegram').fill('https://example.com/namuna');
  await expect(box.getByRole('alert')).toContainText('t.me');
  await expect(box.getByRole('button', { name: 'Saqlash' })).toBeDisabled();
  await box.getByLabel('Telegram').fill('@namuna_kanal');
  await box.getByLabel('Instagram').fill('instagram.com/namuna');
  await box.getByLabel('Email').fill('aloqa@example.com');
  await box.getByRole('button', { name: 'Saqlash' }).click();
  await expect(admin.locator('.toast').last()).toContainText('Saqlandi');

  const guest = await person(browser, '');
  await guest.goto('/team', { waitUntil: 'domcontentloaded' });
  const cards = guest.locator('.team-card');
  await expect(cards.locator('h3')).toHaveText(['Namuna Ikkinchi', 'Namuna Birinchi']);
  await expect(cards.nth(0)).toContainText('NI');
  await expect(cards.nth(1)).toContainText('Darslarni tayyorlaydi.');
  await expect
    .poll(() =>
      cards
        .nth(1)
        .locator('img')
        .evaluate((e) => (e as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await guest.goto('/team?lang=ru', { waitUntil: 'domcontentloaded' });
  await expect(cards.nth(1)).toContainText('Преподаватель');
  await expect(cards.nth(0)).toContainText('Dizayner');
  const icons = guest.locator('.site-footer-social a');
  await expect(icons).toHaveCount(2);
  await expect(icons.first()).toHaveAttribute('href', 'https://t.me/namuna_kanal');
  await expect(icons.first()).toHaveAttribute('rel', /noopener/);
  await guest.goto('/contact', { waitUntil: 'domcontentloaded' });
  await expect(guest.getByRole('link', { name: 'aloqa@example.com' })).toHaveAttribute(
    'href',
    'mailto:aloqa@example.com',
  );
  await expect(guest.locator('.contact-rows dt')).toHaveText(['Email']);

  // talaba: bo'lim ham, API ham yopiq; ilovadagi pastki qismda belgilar bor
  const student = await person(browser, 'demo-student');
  expect((await student.request.get('/api/platform?view=siteContacts')).status()).toBe(403);
  expect((await save(student, NONE)).status()).toBe(403);
  const file = { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('x') };
  expect(
    (await student.request.post('/api/site/team', { multipart: { id: 'ab', file } })).status(),
  ).toBe(403);
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.site-footer-social a')).toHaveCount(2);
  await expect(student.locator('.site-footer-hint')).toHaveCount(0);

  // olib tashlash
  await box.getByRole('tab', { name: 'Bizning jamoa' }).click();
  admin.once('dialog', (d) => void d.accept());
  await box.getByRole('button', { name: 'Namuna Ikkinchi: o‘chirish' }).click();
  await expect(box.locator('.team-admin-list li')).toHaveCount(1);
});

test('the menu stands on the left, folds to icons and moves to the top and back; the choice is kept', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await as(page, 'demo-student');
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  const side = page.locator('.sidebar'),
    root = page.locator('html');
  await expect(root).toHaveAttribute('data-menu', 'side');
  await expect(page.locator('.app-header')).toHaveCount(0);
  // qidiruv, bildirishnomalar, tungi rejim, til va profil ham chap ustunda
  await expect(side.locator('.search-box input')).toBeVisible();
  await expect(side.getByRole('button', { name: 'Bildirishnomalar' })).toBeVisible();
  await expect(side.locator('.language-switch')).toBeVisible();
  await side.locator('.header-profile').click();
  await expect(page).toHaveURL(/#profile$/);
  await expect(page.locator('.profile-avatar')).toBeVisible();

  // yig'ish: sahifa kengayadi, belgilar nomi ko'rsatkich bilan chiqadi
  const left = async () => (await page.locator('.app-main').boundingBox())!.x;
  const wide = await left();
  await page.getByRole('button', { name: 'Menyuni yig‘ish' }).click();
  await expect(root).toHaveAttribute('data-menu-mini', /.*/);
  await expect.poll(left).toBeLessThan(wide - 100);
  const books = side.locator('a[href="#library"]');
  await books.hover();
  await expect(books).toHaveAttribute('title', 'Kutubxona');
  await side.locator('.side-find').click();
  await expect(side.locator('.search-box input')).toBeFocused();
  await expect(root).not.toHaveAttribute('data-menu-mini', /.*/);

  // tepaga: saqlanadi, hamma narsa joyida
  await page.getByRole('button', { name: 'Menyuni tepaga o‘tkazish' }).click();
  await expect(root).toHaveAttribute('data-menu', 'top');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.app-header nav a[href="#library"]')).toBeVisible();
  await expect(side).toHaveCount(0);
  expect(await fits(page)).toBe(true);
  // Kabinet → «Menyu joyi»
  await page.locator('.daftar-cabinet').click();
  await expect(page.getByRole('radio', { name: /Tepada/ })).toBeChecked();
  await page.getByRole('radio', { name: /Chapda/ }).check();
  await expect(side).toBeVisible();
  await expect(root).toHaveAttribute('data-menu', 'side');
});

test('narrow windows keep a working menu whatever was chosen; the phone keeps the bottom menu and shows the footer', async ({
  browser,
}) => {
  const phone = await person(browser, 'demo-student', {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await phone.addInitScript(() => localStorage.setItem('sq-menu', 'top'));
  await phone.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(phone.locator('html')).toHaveAttribute('data-menu', 'phone');
  await expect(phone.locator('.bottom-nav')).toBeVisible();
  // eng pastga tushganda oxirgi qator pastki menyu ostida qolmaydi
  await expect
    .poll(async () => {
      // kartalar kelgan sari sahifa uzayadi — har safar yangi oxiriga tushiladi
      await phone.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const end = (await phone.locator('.site-footer-end').boundingBox())!,
        nav = (await phone.locator('.bottom-nav').boundingBox())!;
      return end.y + end.height <= nav.y;
    })
    .toBe(true);
  expect(await fits(phone)).toBe(true);
  // ☰ menyu ochiladi; dars va boshqaruv sahifalarida pastki qism ko'rinmaydi
  await phone.locator('.mobile-menu').click();
  await expect(phone.locator('.sidebar a[href="#library"]')).toBeInViewport();
  await phone.goto('/#arena', { waitUntil: 'domcontentloaded' });
  await expect(phone.locator('.site-footer')).toBeHidden();
  // «Menyu joyi» sozlamasi telefonda chiqmaydi
  await phone.goto('/#profile', { waitUntil: 'domcontentloaded' });
  await expect(phone.locator('.profile-avatar')).toBeVisible();
  await expect(phone.getByRole('radio', { name: /Tepada/ })).toHaveCount(0);

  const tablet = await person(browser, 'demo-student', { viewport: { width: 900, height: 800 } });
  await tablet.addInitScript(() => localStorage.setItem('sq-menu', 'top'));
  await tablet.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(tablet.locator('html')).toHaveAttribute('data-menu', 'side');
  await expect(tablet.locator('.sidebar a[href="#library"]')).toBeVisible();
  expect(await fits(tablet)).toBe(true);
});

test('one «Travel» button leads to the travel site from every menu place, and only the administrator turns it on', async ({
  browser,
}) => {
  test.slow();
  const u = await person(browser, 'demo-student', { viewport: { width: 1440, height: 900 } });
  const button = u.locator('.travel-link');
  await u.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(u.locator('.sidebar nav a').first()).toBeVisible();
  await expect(button).toHaveCount(0);
  expect((await save(u, { op: 'travel', on: true, style: 'sky' })).status()).toBe(403);
  // 🧑‍💼 administrator: yoqadi va ko'rinishini tanlaydi — o'zining menyusida darhol chiqadi
  const a = await person(browser, 'demo-admin', { viewport: { width: 1440, height: 900 } });
  await a.goto('/#admin/contacts', { waitUntil: 'domcontentloaded' });
  await a.getByRole('tab', { name: 'Travel tugmasi' }).click();
  const show = a.getByLabel('Menyuda ko‘rsatish');
  await expect(show).not.toBeChecked();
  await expect(a.locator('.side-foot .travel-link')).toHaveCount(0);
  await show.check();
  await expect(a.locator('.side-foot .travel-link.is-sunset')).toBeVisible();
  await a.getByRole('radio', { name: 'Osmon' }).check();
  await expect(a.locator('.side-foot .travel-link.is-sky')).toBeVisible();
  // 🧭 chapda: ustun pastida; bosilsa turfirma sayti yangi oynada ochiladi (tashqi saytga haqiqiy so'rov yuborilmaydi)
  await u.reload({ waitUntil: 'domcontentloaded' });
  await expect(button).toHaveText('Travel');
  await expect(button).toHaveClass(/is-sky/);
  await u
    .context()
    .route('https://travel.unistay.uz/**', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<h1>Turfirma</h1>' }),
    );
  const [trip] = await Promise.all([u.waitForEvent('popup'), button.click()]);
  await expect(trip).toHaveURL('https://travel.unistay.uz/');
  await trip.close();
  await expect(u).toHaveURL(/#home$/);
  // « ustun yig'ilganda — yozuvsiz, faqat samolyot; nomi sichqoncha ustida
  await u.getByRole('button', { name: 'Menyuni yig‘ish' }).click();
  await expect(button).toHaveText('');
  await expect(button).toHaveAttribute('title', 'Travel');
  expect((await button.boundingBox())!.width).toBe(44);
  await expect(button.locator('svg')).toBeVisible();
  // tepada: menyuning oxirida; tor oynada ham «Yana» ichiga tushmaydi. Til havola bilan birga boradi
  await u.evaluate(() => localStorage.setItem('sq-menu', 'top'));
  await u.reload({ waitUntil: 'domcontentloaded' });
  for (const width of [1100, 1560]) {
    await u.setViewportSize({ width, height: 800 });
    await expect(u.locator('.daftar-nav > :last-child')).toHaveText('Travel');
    await expect(button).toBeInViewport({ ratio: 1 });
    expect(await fits(u)).toBe(true);
  }
  await u.locator('.app-header .language-switch').selectOption('en');
  await expect(button).toHaveAttribute('href', 'https://travel.unistay.uz/?lang=en');
  await expect(button).toHaveAccessibleName('Travel — opens in a new window');
  // 📱 telefon: ☰ menyuda
  const t = await person(browser, 'demo-student', { viewport: { width: 360, height: 740 } });
  await t.goto('/#home', { waitUntil: 'domcontentloaded' });
  await t.locator('.mobile-menu').click();
  await expect(t.locator('.travel-link')).toHaveCount(1);
  await expect(t.locator('.travel-link')).toBeInViewport({ ratio: 1 });
  // o'chirilsa hamma joydan yo'qoladi
  await a.getByLabel('Menyuda ko‘rsatish').uncheck();
  await expect(a.locator('.side-foot .travel-link')).toHaveCount(0);
  await u.reload({ waitUntil: 'domcontentloaded' });
  await expect(u.locator('.daftar-nav a').first()).toBeVisible();
  await expect(button).toHaveCount(0);
  for (const p of [u, a, t]) await p.context().close();
});
