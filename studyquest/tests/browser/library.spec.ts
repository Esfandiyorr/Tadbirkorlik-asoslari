import { test, expect, type Page } from '@playwright/test';

/* Yangi menyu: 🏆 reyting kurs ichida; o'rnida 📚 Kutubxona va 💼 Pullik xizmatlar (tests/browser/services.spec.ts). */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
const act = (page: Page, action: string, input: unknown) =>
  page.request.post('/api/platform', { data: { action, input } });

test('the leaderboard lives inside the course and the menu offers the library and paid services', async ({
  page,
}) => {
  // 💼 bo'lim ochiq bo'lsa menyuda ko'rinadi (vaqtincha yopish — tests/browser/services.spec.ts)
  await as(page, 'demo-admin');
  await page.request.post('/api/services', {
    data: { scope: 'admin', input: { op: 'show', shown: true } },
  });
  await as(page, 'demo-student');
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  const side = page.locator('.sidebar nav');
  await expect(side.locator('a[href="#library"]')).toHaveText('Kutubxona');
  await expect(side.locator('a[href="#services"]')).toHaveText('Pullik xizmatlar');
  await expect(side.locator('a[href="#ranking"]')).toHaveCount(0);
  // kurs ichida ikki bo'lim: Mavzular va Reyting
  await side.locator('a[href="#courses"]').click();
  await page.locator('.course-card').first().click();
  await expect(page.getByRole('tab', { name: 'Mavzular' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('.course-learning-list')).toBeVisible();
  await page.getByRole('tab', { name: 'Reyting' }).click();
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#course\/[^/]+\/ranking$/);
  await expect(page.locator('.rk-page.is-embedded')).toBeVisible();
  await expect(page.locator('.course-learning-list')).toHaveCount(0);
  await expect(page.locator('.course-banner')).toBeVisible();
  // eski havola (#ranking) ham shu yerga olib keladi
  await page.goto('/#ranking', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.rk-page.is-embedded')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Reyting' })).toHaveAttribute('aria-selected', 'true');
  await as(page, 'demo-admin');
  await page.request.post('/api/services', {
    data: { scope: 'admin', input: { op: 'show', shown: false } },
  });
});

test('the administrator fills the library; premium resources open only with Premium', async ({
  page,
  browser,
}) => {
  await as(page, 'demo-admin');
  await page.goto('/#library', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.lib-card').filter({ hasText: 'Odam bo‘lish qiyin' })).toHaveAttribute(
    'href',
    'https://mutolaa.com/uz/book/odam-bo-lish-qiyin',
  );
  await expect(
    page.getByRole('link', { name: 'Mutolaa’da eng ko‘p o‘qilgan kitoblar' }),
  ).toHaveAttribute('href', 'https://mutolaa.com/uz/book-bucket/17');
  await page.getByRole('button', { name: 'Manba qo‘shish' }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#admin');
  const form = page.locator('.bo-section .bo-form');
  await form.getByLabel('Turi').selectOption('guide');
  await form.getByLabel('Muallif yoki manba').fill('TerDU');
  await form.getByLabel('Nomi', { exact: true }).fill('Biznes-reja tuzish qo‘llanmasi');
  await form.getByLabel(/Qisqa izoh/).fill('Bosqichma-bosqich, namunalar bilan');
  await form.getByLabel('Havola').fill('example.uz/reja');
  await expect(form.getByText('Havola https:// bilan boshlansin.')).toBeVisible();
  await form.getByLabel('Havola').fill('https://example.uz/reja');
  await form.getByLabel('Rasm', { exact: true }).setInputFiles('public/terdu-logo.png');
  await form.getByRole('button', { name: /Kutubxonaga qo‘shish/ }).click();
  await expect(page.locator('.bo-lib-list')).toContainText('Biznes-reja tuzish qo‘llanmasi');
  await form.getByLabel('Turi').selectOption('template');
  await form.getByLabel('Nomi', { exact: true }).fill('Moliyaviy model namunasi');
  await form.getByLabel('Havola').fill('https://example.uz/model');
  await form.getByLabel(/Faqat obunachilar uchun/).check();
  await form.getByRole('button', { name: /Kutubxonaga qo‘shish/ }).click();
  await expect(page.locator('.bo-lib-list')).toContainText('Moliyaviy model namunasi');

  // talaba: ochiq manba havola bo'lib ochiladi, 💎 manba — «obuna» oynasini chiqaradi
  const student = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(student, 'demo-student');
  await student.goto('/#library', { waitUntil: 'domcontentloaded' });
  const cards = student.locator('.lib-card');
  const open = cards.filter({ hasText: 'Biznes-reja tuzish qo‘llanmasi' });
  await expect(open).toHaveAttribute('href', 'https://example.uz/reja');
  await expect(open.locator('.lib-cover img')).toHaveAttribute('src', /^\/api\/site\/img\/lb-/);
  const locked = cards.filter({ hasText: 'Moliyaviy model namunasi' });
  await expect(locked).toContainText('Obuna bilan ochiladi');
  expect(await locked.getAttribute('href')).toBeNull();
  await locked.click();
  const offer = student.getByRole('dialog', { name: /Obuna bilan ko‘proq imkoniyat/ });
  await expect(offer).toBeVisible();
  await offer.locator('.premium-offer-actions').getByRole('button', { name: 'Yopish' }).click();
  // qidiruv va tur bo'yicha saralash
  await student.getByLabel('Kutubxonadan qidirish').fill('moliyaviy model namunasi');
  await expect(cards).toHaveCount(1);
  await expect(locked).toBeVisible();
  await student.getByLabel('Kutubxonadan qidirish').fill('');
  await student
    .locator('.lib-kinds')
    .getByRole('button', { name: /Qo‘llanma/ })
    .click();
  await expect(open).toBeVisible();
  await expect(locked).toHaveCount(0);

  // administrator obuna beradi — 💎 manba ochiladi
  const me = (await (await student.request.get('/api/platform')).json()).user;
  expect(
    (await act(page, 'premiumAdmin', { op: 'grant', uid: me.id, name: me.name, days: 30 })).ok(),
  ).toBe(true);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.premium-badge')).toContainText('Obuna');
  await expect(
    student.locator('.lib-card').filter({ hasText: 'Moliyaviy model namunasi' }),
  ).toHaveAttribute('href', 'https://example.uz/model');
  await student.context().close();

  // tozalash
  await act(page, 'premiumAdmin', { op: 'revoke', uid: me.id });
  for (const title of ['Biznes-reja tuzish qo‘llanmasi', 'Moliyaviy model namunasi']) {
    const row = page.locator('.bo-lib-list li').filter({ hasText: title });
    page.once('dialog', (d) => void d.accept());
    await row.getByRole('button', { name: /O‘chirish/ }).click();
    await expect(row).toHaveCount(0);
  }
});

test('a guest reads a book on mobile and resumes the same chapter and position', async ({
  page,
}) => {
  const id = 'reader-test-book';
  const chapters = ['Birinchi bob', 'Ikkinchi bob', 'Uchinchi bob'];
  await page.route('**/api/platform?view=library', async (route) => {
    const response = await route.fetch();
    const view = await response.json();
    await route.fulfill({
      response,
      json: {
        ...view,
        items: [
          ...view.items,
          { id, kind: 'book', h: 'Sinov kitobi', language: 'en', textEdition: true, at: 0 },
        ],
      },
    });
  });
  await page.route(`**/library-books/${id}/contents.json`, (route) =>
    route.fulfill({ json: { chapters } }),
  );
  await page.route(`**/library-books/${id}/chapter-*.json`, (route) =>
    route.fulfill({
      json: '<p>Bu matn kitob o‘quvchisini sinash uchun yozilgan.</p>'.repeat(20),
    }),
  );
  await page.setViewportSize({ width: 390, height: 760 });
  await page.goto('/#library', { waitUntil: 'domcontentloaded' });
  const book = page.locator('.lib-card').filter({ hasText: 'Sinov kitobi' });
  await page.getByLabel('Kitob tili').selectOption('uz');
  await expect(book).toHaveCount(0);
  await expect(page.locator('.lib-card').filter({ hasText: 'O‘tkan kunlar' })).toBeVisible();
  await page.getByLabel('Kitob tili').selectOption('en');
  await book.click();
  await expect(page.getByRole('heading', { name: chapters[0] })).toBeVisible();
  await page.getByLabel('Mundarija').selectOption('2');
  await expect(page.getByRole('heading', { name: chapters[2] })).toBeVisible();
  await page.getByRole('button', { name: 'Matnni kattalashtirish' }).click();
  await expect(page.locator('.book-article')).toHaveCSS('font-size', '20px');
  await page.getByLabel('O‘qish foni').selectOption('paper');
  await page.locator('.book-scroll').evaluate((el) => {
    el.scrollTop = 160;
  });
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) || '{}').offset,
        'sq-reading:' + id,
      ),
    )
    .toBeGreaterThan(0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: chapters[2] })).toBeVisible();
  await expect(page.locator('.book-article')).toHaveCSS('font-size', '20px');
  await expect(page.getByLabel('O‘qish foni')).toHaveValue('paper');
  expect(await page.locator('.book-scroll').evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('link', { name: 'Kutubxona', exact: true }).click();
  await page.getByRole('link', { name: /O‘qishni davom ettirish/ }).click();
  await expect(page.getByRole('heading', { name: chapters[2] })).toBeVisible();
});

test('a catalog PDF opens in the reader and remembers its page', async ({ page }) => {
  const url = 'https://kutubxona.samduuf.uz/download/4942';
  const id = 'popular-o-tkan-kunlar';
  await page.context().route(url, (route) =>
    route.fulfill({
      path: '../fayllar/M1-mavzu.pdf',
      contentType: 'application/pdf',
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  await page.goto('/#library', { waitUntil: 'domcontentloaded' });
  await page.locator('.lib-card').filter({ hasText: 'O‘tkan kunlar' }).click();
  await expect(page.locator('.book-pdf-sheet canvas')).toBeVisible();
  await page.getByRole('button', { name: 'Keyingi' }).click();
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) || '{}').part,
        'sq-reading:' + id,
      ),
    )
    .toBe(1);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.book-pdf-sheet canvas')).toBeVisible();
  await expect(page.locator('input[name="page"]')).toHaveValue('2');
  await page.context().unroute(url);
  await page.context().route(url, (route) => route.abort());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('link', { name: 'Asl PDFni ochish' })).toHaveAttribute('href', url);
});

test('inside the Play Market app the offer shows no price or payment instructions', async ({
  page,
}) => {
  await as(page, 'demo-admin');
  expect(
    (
      await act(page, 'premiumAdmin', {
        op: 'info',
        price: '25 000 so‘m / oy',
        how: 'Click orqali 8600 … kartaga o‘tkazing',
      })
    ).ok(),
  ).toBe(true);
  const added = await act(page, 'library', {
    op: 'add',
    kind: 'template',
    h: 'Play sinovi namunasi',
    link: 'https://example.uz/play',
    pro: true,
  });
  expect(added.ok()).toBe(true);
  await as(page, 'demo-student');
  // brauzerda: karta (to'lov yo'riqnomasi) va «To'lov qildim»
  await page.goto('/#library', { waitUntil: 'domcontentloaded' });
  const locked = page.locator('.lib-card').filter({ hasText: 'Play sinovi namunasi' });
  await locked.click();
  const offer = page.getByRole('dialog', { name: /Obuna bilan ko‘proq imkoniyat/ });
  await expect(offer.locator('.premium-plans')).toContainText('Click orqali');
  await expect(offer.locator('.premium-plans')).not.toContainText('so‘m / oy');
  await expect(offer.getByRole('button', { name: /To‘lov qildim/ })).toHaveCount(1);
  await offer.locator('.premium-offer-actions').getByRole('button', { name: 'Yopish' }).click();
  // Play Market ilovasi saytni /?src=play bilan ochadi — narx ham, to'lov yo'riqnomasi ham yo'q (Google qoidasi)
  await page.goto('/?src=play#library', { waitUntil: 'domcontentloaded' });
  await locked.click();
  await expect(offer).toContainText('saytda (www.tadbirkorlik-asoslari.uz) ochiladi');
  await expect(offer).not.toContainText('Click orqali');
  await expect(offer.getByRole('button', { name: /To‘lov qildim/ })).toHaveCount(0);
  await offer.locator('.premium-offer-actions').getByRole('button', { name: 'Yopish' }).click();
  // belgi shu oynada saqlanadi: ilova ichida boshqa bo'limga o'tilganda ham
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  expect(await page.evaluate(() => sessionStorage.getItem('sq-play'))).toBe('1');
  // asl holiga qaytarish
  await as(page, 'demo-admin');
  await act(page, 'premiumAdmin', { op: 'info', price: '', how: '' });
  const items = (await added.json()) as { items?: { id: string; h: string }[] };
  const id = (items.items || []).find((x) => x.h === 'Play sinovi namunasi')?.id;
  if (id) await act(page, 'library', { op: 'remove', id });
});
