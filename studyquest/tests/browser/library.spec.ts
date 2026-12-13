import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

/* Menyu: 🏆 reyting kurs ichida; menyuda 📚 Kutubxona va 💼 Xizmatlar (tests/browser/services.spec.ts). */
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
  await expect(side.locator('a[href="#services"]')).toHaveText('Xizmatlar');
  await expect(side.locator('a[href="#ranking"]')).toHaveCount(0);
  // kurs ichida ikki bo'lim: Mavzular va Reyting
  await side.locator('a[href="#courses"]').click();
  await page.locator('.ds-course-card').first().click();
  await expect(page.getByRole('tab', { name: 'Mavzular' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.locator('.course-learning-list')).toBeVisible();
  await page.getByRole('tab', { name: 'Reyting' }).click();
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#course\/[^/]+\/ranking$/);
  await expect(page.locator('.rk-page.is-embedded')).toBeVisible();
  await expect(page.locator('.course-learning-list')).toHaveCount(0);
  await expect(page.locator('.ds-course-head')).toBeVisible();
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
  // 🔥 tayyor katalog: Mutolaa'ning eng ko'p o'qilgan 20 kitobi
  const catalog = page.locator('.lib-card');
  await expect(catalog).toHaveCount(20);
  await page
    .locator('.lib-side')
    .getByRole('button', { name: /Eng ko‘p o‘qilgan/ })
    .click();
  await expect(page.locator('.lib-list-head h2')).toHaveText('Eng ko‘p o‘qilgan');
  await expect(catalog).toHaveCount(20);
  // qidiruvda tutuq belgisi farq qilmaydi: O'tkan = O‘tkan
  await page.getByLabel('Kutubxonadan qidirish').fill("o'tkan kunlar");
  await expect(catalog).toHaveCount(1);
  await catalog.click();
  await expect(page.locator('.lib-sheet')).toContainText('Mutolaa’da eng ko‘p o‘qilgan');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Kitob qo‘shish' }).click();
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
  await expect(page.locator('.bo-lib-list li')).toHaveCount(22);

  // talaba: karta bosilsa — manba haqida oyna; ochiq manbada havola, 💎 manbada — «obuna» oynasi
  const student = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(student, 'demo-student');
  await student.goto('/#library', { waitUntil: 'domcontentloaded' });
  const cards = student.locator('.lib-card');
  await expect(cards).toHaveCount(22);
  const open = cards.filter({ hasText: 'Biznes-reja tuzish qo‘llanmasi' });
  await expect(open.locator('.lib-cover img')).toHaveAttribute('src', /^\/api\/site\/img\/lb-/);
  await open.click();
  const sheet = student.locator('.lib-sheet');
  await expect(sheet).toContainText('Bosqichma-bosqich, namunalar bilan');
  await expect(sheet.getByRole('link', { name: /Havolani ochish/ })).toHaveAttribute(
    'href',
    'https://example.uz/reja',
  );
  await student.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  const locked = cards.filter({ hasText: 'Moliyaviy model namunasi' });
  await expect(locked).toContainText('Obuna bilan');
  await locked.click();
  await expect(sheet.getByRole('link', { name: /Havolani ochish/ })).toHaveCount(0);
  await sheet.getByRole('button', { name: /Obuna bilan ochiladi/ }).click();
  const offer = student.getByRole('dialog', { name: /Obuna bilan ko‘proq imkoniyat/ });
  await expect(offer).toBeVisible();
  await offer.locator('.premium-offer-actions').getByRole('button', { name: 'Yopish' }).click();
  await student.keyboard.press('Escape');
  // qidiruv va tur bo'yicha saralash
  await student.getByLabel('Kutubxonadan qidirish').fill('moliyaviy');
  await expect(cards).toHaveCount(1);
  await student.getByLabel('Kutubxonadan qidirish').fill('');
  await student.getByLabel('Turi', { exact: true }).selectOption({ label: 'Qo‘llanma' });
  await expect(cards).toHaveCount(1);

  // administrator obuna beradi — 💎 manba ochiladi
  const me = (await (await student.request.get('/api/platform')).json()).user;
  expect(
    (await act(page, 'premiumAdmin', { op: 'grant', uid: me.id, name: me.name, days: 30 })).ok(),
  ).toBe(true);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.premium-badge')).toContainText('Obuna');
  await student.locator('.lib-card').filter({ hasText: 'Moliyaviy model namunasi' }).click();
  await expect(sheet.getByRole('link', { name: /Havolani ochish/ })).toHaveAttribute(
    'href',
    'https://example.uz/model',
  );
  await student.context().close();

  // tozalash
  await act(page, 'premiumAdmin', { op: 'revoke', uid: me.id });
  for (let i = 0; i < 2; i++) {
    page.once('dialog', (d) => void d.accept());
    await page
      .locator('.bo-lib-list')
      .getByRole('button', { name: /O‘chirish/ })
      .first()
      .click();
    await expect(page.locator('.bo-lib-list li:not(.muted)')).toHaveCount(21 - i);
  }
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
  const unlock = page.locator('.lib-sheet').getByRole('button', { name: /Obuna bilan ochiladi/ });
  await locked.click();
  await unlock.click();
  const offer = page.getByRole('dialog', { name: /Obuna bilan ko‘proq imkoniyat/ });
  await expect(offer.locator('.premium-plans')).toContainText('Click orqali');
  await expect(offer.locator('.premium-plans')).not.toContainText('so‘m / oy');
  await expect(offer.getByRole('button', { name: /To‘lov qildim/ })).toHaveCount(1);
  await offer.locator('.premium-offer-actions').getByRole('button', { name: 'Yopish' }).click();
  // Play Market ilovasi saytni /?src=play bilan ochadi — narx ham, to'lov yo'riqnomasi ham yo'q (Google qoidasi)
  await page.goto('/?src=play#library', { waitUntil: 'domcontentloaded' });
  await locked.click();
  await unlock.click();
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

test('a PDF book is uploaded, read inside the site and the reading shows up in the statistics', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await as(page, 'demo-admin');
  await page.goto('/#admin', { waitUntil: 'domcontentloaded' });
  await page
    .locator('.bo-card-btn')
    .filter({ has: page.locator('b', { hasText: /^Kutubxona$/ }) })
    .click();
  const form = page.locator('.bo-section .bo-form');
  await form.getByLabel('Turi').selectOption('book');
  await form.getByLabel(/Kitob fayli \(PDF\)/).setInputFiles('tests/fixtures/book.pdf');
  // nomi fayl nomidan, sahifalar soni PDF ning o'zidan
  await expect(form.getByLabel('Nomi', { exact: true })).toHaveValue('book');
  await expect(form).toContainText('3 bet');
  await form.getByLabel('Nomi', { exact: true }).fill('Sinov kitobi');
  await form.getByLabel('Muallif yoki manba').fill('Unistay');
  await form.getByRole('button', { name: /Kutubxonaga qo‘shish/ }).click();
  const row = page.locator('.bo-lib-list li').filter({ hasText: 'Sinov kitobi' });
  await expect(row).toContainText('📖 PDF · 3 bet');
  await expect(page.locator('.lib-admin-stats')).toContainText('Hali hech kim');

  const student = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(student, 'demo-student');
  await student.goto('/#library', { waitUntil: 'domcontentloaded' });
  // hali hech narsa o'qilmagan — statistika bo'limi ko'rinmaydi (bo'sh maslahat kartasi yo'q)
  await expect(student.locator('.lib-stats')).toHaveCount(0);
  const card = student.locator('.lib-card').filter({ hasText: 'Sinov kitobi' });
  await expect(card).toContainText('3 bet');
  await card.click();
  const sheet = student.locator('.lib-sheet');
  await expect(sheet).toContainText('PDF');
  await sheet.getByRole('button', { name: /O‘qishni boshlash/ }).click();
  await expect.poll(() => new URL(student.url()).hash).toMatch(/^#library\/read\//);
  // 📖 o'qish oynasi: sahifa chizildi, keyingi betga o'tish
  const reader = student.locator('.reader');
  await expect(reader).toHaveAttribute('role', 'dialog');
  await expect(reader).toHaveAttribute('aria-label', 'Sinov kitobi');
  await expect(reader.locator('.reader-page.is-drawn canvas').first()).toBeVisible();
  await expect(reader.locator('.reader-count')).toHaveText('1 / 3');
  await reader.getByRole('button', { name: 'Keyingi bet' }).click();
  await expect(reader.locator('.reader-count')).toHaveText('2 / 3');
  // fon: tungi
  await reader.getByRole('button', { name: 'Tungi fon' }).click();
  await expect(reader).toHaveClass(/is-dark/);
  await reader.getByRole('button', { name: 'Kutubxonaga qaytish' }).click();
  await expect(reader).toHaveCount(0);
  // joy saqlandi — «Davom ettirish (2-bet)»
  await expect(sheet.getByRole('button', { name: /Davom ettirish \(2-bet\)/ })).toBeVisible();
  await student.keyboard.press('Escape');
  await expect(student.locator('.lib-shelf')).toContainText('Sinov kitobi');
  await expect(student.locator('.lib-stats')).toContainText('Mening o‘qishim');
  await expect(student.locator('.lib-week-col')).toHaveCount(7);
  // qayta ochilganda — o'sha betdan
  await student.locator('.lib-cont').first().click();
  await expect(reader.locator('.reader-resume')).toContainText('2-betdan davom etyapsiz');
  await expect(reader.locator('.reader-count')).toHaveText('2 / 3');
  await reader.getByRole('button', { name: 'Kutubxonaga qaytish' }).click();
  await expect(sheet).toBeVisible();
  await student.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  // ❤️ sevimlilar: chap menyudagi «Sevimlilar» — saqlanadi
  await card.getByRole('button', { name: /Sevimlilarga qo‘shish: Sinov kitobi/ }).click();
  await expect(card.getByRole('button', { name: /Sevimlilardan olish/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await student.reload({ waitUntil: 'domcontentloaded' });
  await student
    .locator('.lib-side')
    .getByRole('button', { name: /Sevimlilar/ })
    .click();
  await expect(student.locator('.lib-list-head h2')).toHaveText('Sevimlilar');
  await expect(student.locator('.lib-card')).toHaveCount(1);
  await expect(student.locator('.lib-card')).toContainText('Sinov kitobi');
  await student
    .locator('.lib-side')
    .getByRole('button', { name: /O‘qib chiqilganlar/ })
    .click();
  await expect(student.locator('.lib-card')).toHaveCount(0);
  await student.context().close();

  // administrator statistikada ko'radi
  await page.reload({ waitUntil: 'domcontentloaded' });
  const stats = page.locator('.lib-admin-stats');
  await expect(stats).toContainText('Sinov kitobi');
  await expect(stats).toContainText('Madina Ergasheva');
  // tozalash
  const list = (await (await page.request.get('/api/platform?view=library')).json()) as {
    items: { id: string; h: string }[];
  };
  for (const x of list.items.filter((i) => i.h === 'Sinov kitobi'))
    await act(page, 'library', { op: 'remove', id: x.id });
});

test('a catalog PDF link opens in the site reader; if the host refuses, the source link is offered', async ({
  page,
}) => {
  const url = 'https://kutubxona.samduuf.uz/download/4942';
  const pdf = readFileSync('tests/fixtures/book.pdf');
  let allow = true;
  await page.route(url, (route) =>
    allow
      ? route.fulfill({
          status: 200,
          body: pdf,
          headers: { 'content-type': 'application/pdf', 'access-control-allow-origin': '*' },
        })
      : route.abort(),
  );
  await as(page, 'demo-student');
  await page.goto('/#library/popular-o-tkan-kunlar', { waitUntil: 'domcontentloaded' });
  const sheet = page.locator('.lib-sheet');
  await expect(sheet.getByRole('link', { name: /Manba saytida ochish/ })).toHaveAttribute(
    'href',
    url,
  );
  await sheet.getByRole('button', { name: /O‘qishni boshlash/ }).click();
  const reader = page.locator('.reader');
  await expect(reader).toHaveAttribute('aria-label', 'O‘tkan kunlar');
  await expect(reader.locator('.reader-page.is-drawn canvas').first()).toBeVisible();
  await expect(reader.locator('.reader-count')).toHaveText('1 / 3');
  await reader.getByRole('button', { name: 'Keyingi bet' }).click();
  await expect(reader.locator('.reader-count')).toHaveText('2 / 3');
  await reader.getByRole('button', { name: 'Kutubxonaga qaytish' }).click();
  // joy serverda saqlandi
  await expect(sheet.getByRole('button', { name: /Davom ettirish \(2-bet\)/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.lib-shelf')).toContainText('O‘tkan kunlar');
  // manba sayti ruxsat bermasa — o'sha saytda ochish havolasi
  allow = false;
  await page.goto('/#library/read/popular-o-tkan-kunlar', { waitUntil: 'domcontentloaded' });
  await expect(reader.locator('[role=alert]')).toContainText('ruxsat bermadi');
  await expect(reader.getByRole('link', { name: /Manba saytida ochish/ })).toHaveAttribute(
    'href',
    url,
  );
});
