import { readFileSync } from 'node:fs';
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
  await expect.poll(() => new URL(page.url()).hash).toMatch(/^#admin(\/site)?$/);
  const lb = page.locator('.lb');
  const form = page.getByRole('dialog', { name: 'Yangi material' });
  const save = (name: string) => form.getByRole('button', { name, exact: true }).click();
  await lb.getByRole('button', { name: 'Material qo‘shish' }).click();
  await form.getByLabel('Turi').selectOption('guide');
  await form.getByLabel('Muallif yoki manba').fill('TerDU');
  await form.getByLabel('Nomi', { exact: true }).fill('Biznes-reja tuzish qo‘llanmasi');
  await form.getByLabel('Qisqa tavsif').fill('Bosqichma-bosqich, namunalar bilan');
  await form.getByLabel('Yoki havola').fill('example.uz/reja');
  await save('Nashr qilish');
  await expect(form.getByText('Havola https:// bilan boshlansin.')).toBeVisible();
  await form.getByLabel('Yoki havola').fill('https://example.uz/reja');
  await form.getByLabel('Rasm', { exact: true }).setInputFiles('public/terdu-logo.png');
  await save('Nashr qilish');
  await expect(form).toHaveCount(0);
  await expect(lb.locator('.lb-list')).toContainText('Biznes-reja tuzish qo‘llanmasi');
  await lb.getByRole('button', { name: 'Material qo‘shish' }).click();
  await form.getByLabel('Turi').selectOption('template');
  await form.getByLabel('Nomi', { exact: true }).fill('Moliyaviy model namunasi');
  await form.getByLabel('Yoki havola').fill('https://example.uz/model');
  await form.getByLabel('Kim ocha oladi').selectOption('premium');
  await save('Nashr qilish');
  await expect(form).toHaveCount(0);
  await expect(lb.getByRole('button', { name: /^Hammasi/ })).toContainText('22');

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
  await student
    .locator('.lib-kinds')
    .getByRole('button', { name: /O‘quv qo‘llanma/ })
    .click();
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
  // ikkalasi tanlanadi va arxivlanadi — nechta material o'zgarishi oldindan ko'rinadi
  await lb.getByLabel('Material qidirish').fill('namuna');
  for (const name of ['Biznes-reja tuzish qo‘llanmasi', 'Moliyaviy model namunasi'])
    await lb.getByRole('checkbox', { name: 'Tanlash: ' + name }).check();
  await lb.getByRole('region', { name: 'Tanlanganlar' }).getByText('Arxivlash').click();
  const ask = page.getByRole('dialog', { name: 'Arxivlansinmi?' });
  await expect(ask).toContainText('2');
  await ask.getByRole('button', { name: 'Arxivlash' }).click();
  await expect(ask).toHaveCount(0);
  await expect(lb.getByRole('button', { name: /^Arxivda/ })).toContainText('2');
  // butunlay o'chirish — alohida tasdiq bilan
  await lb.getByRole('button', { name: /^Arxivda/ }).click();
  for (const name of ['Biznes-reja tuzish qo‘llanmasi', 'Moliyaviy model namunasi']) {
    await lb.getByRole('button', { name: 'O‘chirish: ' + name }).click();
    const sure = page.getByRole('dialog', { name: 'Butunlay o‘chirilsinmi?' });
    await expect(sure).toContainText('qaytarib bo‘lmaydi');
    await sure.getByRole('button', { name: 'O‘chirish', exact: true }).click();
    await expect(sure).toHaveCount(0);
  }
  await expect(lb.getByRole('button', { name: /^Hammasi/ })).toContainText('20');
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
    access: 'premium',
    state: 'published',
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
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await page
    .locator('.bo-card-btn')
    .filter({ has: page.locator('b', { hasText: /^Kutubxona$/ }) })
    .click();
  await page.getByRole('button', { name: 'Material qo‘shish' }).click();
  const form = page.getByRole('dialog', { name: 'Yangi material' });
  await form.getByLabel('Turi').selectOption('book');
  await form.getByLabel('Material fayli').setInputFiles('tests/fixtures/book.pdf');
  // nomi fayl nomidan, sahifalar soni PDF ning o'zidan
  await expect(form.getByLabel('Nomi', { exact: true })).toHaveValue('book');
  await expect(form).toContainText('3 bet');
  await form.getByLabel('Nomi', { exact: true }).fill('Sinov kitobi');
  await form.getByLabel('Muallif yoki manba').fill('Unistay');
  // huquqi ko'rsatilmagan fayl nashr qilinmaydi
  await form.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(form.getByRole('alert')).toContainText('foydalanish huquqini tanlang');
  await form.getByLabel('Foydalanish huquqi').selectOption('own');
  await form.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(form).toHaveCount(0);
  const row = page.locator('.lb-list li').filter({ hasText: 'Sinov kitobi' });
  await expect(row).toContainText('3 bet');
  await expect(row).toContainText('Nashr qilingan');
  await expect(page.locator('.lib-admin-stats')).toContainText('Hali hech kim');

  const student = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(student, 'demo-student');
  await student.goto('/#library', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.lib-stats')).toContainText('o‘qishni boshlang');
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

test('the librarian drafts, a moderator approves; course filter, download, a new version and closed links', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const baseURL = test.info().project.use.baseURL!;
  await as(page, 'demo-admin');
  const staff = await (await page.request.get('/api/admin/staff')).json();
  const v0 = staff.people.find((p: { id: string }) => p.id === 'demo-teacher').v;
  const duties = (list: string[], v: number) =>
    page.request.post('/api/admin/staff', {
      data: { op: 'duties', uid: 'demo-teacher', duties: list, v },
    });
  expect((await duties(['library'], v0)).ok()).toBe(true);
  const ids: string[] = [];
  const cu = await (await browser.newContext({ baseURL })).newPage();
  const su = await (await browser.newContext({ baseURL, acceptDownloads: true })).newPage();
  try {
    // 📝 kutubxona mas'uli: kurs va mavzuga bog'langan PDF qoralama sifatida saqlanadi
    await as(cu, 'demo-teacher');
    await cu.goto('/#ishlar/kutubxona', { waitUntil: 'domcontentloaded' });
    const lb = cu.locator('.lb');
    await lb.getByRole('button', { name: 'Material qo‘shish' }).click();
    const form = cu.getByRole('dialog', { name: 'Yangi material' });
    await form.getByLabel('Turi').selectOption('textbook');
    await form.getByLabel('Material fayli').setInputFiles('tests/fixtures/book.pdf');
    await form.getByLabel('Nomi', { exact: true }).fill('Marketing darsligi');
    await form.getByRole('combobox', { name: 'Kurs', exact: true }).selectOption({ index: 1 });
    await form.getByRole('combobox', { name: 'Mavzu' }).selectOption({ index: 1 });
    await form.getByLabel('Foydalanish huquqi').selectOption('open');
    await form.getByLabel('Huquq asosi').fill('CC BY 4.0');
    await form.getByLabel(/yuklab ola oladi/).check();
    await form.getByRole('button', { name: 'Qoralama saqlash' }).click();
    await expect(form).toHaveCount(0);
    const row = lb.locator('li').filter({ hasText: 'Marketing darsligi' });
    await expect(row).toContainText('Qoralama');
    const find = async () =>
      (
        (await (await page.request.get('/api/platform?view=libraryAdmin')).json()) as {
          items: { id: string; h: string; v: number; file?: { v: string } }[];
        }
      ).items.find((x) => x.h === 'Marketing darsligi')!;
    const id = (await find()).id;
    ids.push(id);

    // 🔒 qoralama talabaga ko'rinmaydi: ro'yxatda ham, havola bilan ham, API orqali ham
    await as(su, 'demo-student');
    await su.goto('/#library/' + id, { waitUntil: 'domcontentloaded' });
    await expect(su.locator('.lib-gone')).toContainText('topilmadi yoki yopilgan');
    expect((await su.request.get(`/api/site/library?book=${id}&n=0`)).status()).toBe(404);
    expect((await su.request.get('/api/platform?view=libraryAdmin')).status()).toBe(403);

    // 👁 mas'ul ko'rib chiqadi va tekshiruvga yuboradi; administrator «Bugungi ishlar»da ko'radi
    await row.getByRole('button', { name: /^Ko‘rish/ }).click();
    await expect(cu.locator('.reader .reader-page.is-drawn canvas').first()).toBeVisible();
    await cu.locator('.reader').getByRole('button', { name: 'Kutubxonaga qaytish' }).click();
    await row.getByRole('button', { name: /^Tekshiruvga/ }).click();
    await expect(row).toContainText('Tekshiruvda');
    await page.goto('/#ishlar', { waitUntil: 'domcontentloaded' });
    const task = page.locator('.dk-row').filter({ hasText: 'Marketing darsligi' }).first();
    await expect(task).toContainText('Tasdiq kutmoqda');
    await page.goto('/#ishlar/kutubxona/' + id, { waitUntil: 'domcontentloaded' });
    const only = page.locator('.lb-list li');
    await expect(only).toHaveCount(1);
    await only.getByRole('button', { name: /^Nashr qilish/ }).click();
    await expect(only).toContainText('Nashr qilingan');

    // 🎓 talaba: kurs va mavzu bo'yicha topadi, huquqini ko'radi va yuklab oladi
    await su.goto('/#library', { waitUntil: 'domcontentloaded' });
    await su.reload({ waitUntil: 'domcontentloaded' });
    await su.locator('.lib-list-tools').getByLabel('Kurs').selectOption({ index: 1 });
    await su.locator('.lib-list-tools').getByLabel('Mavzu').selectOption({ index: 1 });
    await expect(su.locator('.lib-card')).toHaveCount(1);
    await su.locator('.lib-card').click();
    const sheet = su.locator('.lib-sheet');
    await expect(sheet).toContainText('Ochiq litsenziya');
    await expect(sheet).not.toContainText('CC BY');
    const [file] = await Promise.all([
      su.waitForEvent('download'),
      sheet.getByRole('button', { name: 'Yuklab olish' }).click(),
    ]);
    expect(file.suggestedFilename()).toBe('Marketing darsligi.pdf');
    expect(readFileSync(await file.path()).equals(readFileSync('tests/fixtures/book.pdf'))).toBe(
      true,
    );

    // 🔄 yangi versiya: manzil o'sha, eski versiya so'ralsa — aralashmaydi
    const before = (await find()).file!.v;
    await lb.getByRole('button', { name: /^Hammasi/ }).click();
    await cu.reload({ waitUntil: 'domcontentloaded' });
    await row.getByRole('button', { name: /^Tahrirlash/ }).click();
    const edit = cu.getByRole('dialog', { name: 'Materialni tahrirlash' });
    await edit.getByLabel('Material fayli').setInputFiles({
      name: 'yangi.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.concat([
        readFileSync('tests/fixtures/book.pdf'),
        Buffer.from('\n% 2\n%%EOF\n'),
      ]),
    });
    await expect(edit).toContainText('yangi.pdf');
    await edit.getByRole('button', { name: 'Saqlash' }).click();
    await expect(edit).toHaveCount(0);
    expect((await find()).file!.v).not.toBe(before);
    // bu ulanish bir necha soniya bo'sh turgan: server uni yopayotgan paytga to'g'ri kelsa (ECONNRESET) qayta ulanadi
    const stale = await su.request.get(`/api/site/library?book=${id}&n=0&v=${before}`, {
      maxRetries: 2,
    });
    expect(stale.status()).toBe(409);
    await su.goto('/#library/read/' + id, { waitUntil: 'domcontentloaded' });
    await su.reload({ waitUntil: 'domcontentloaded' });
    await expect(su.locator('.reader .reader-count')).toHaveText('1 / 3');
  } finally {
    await cu.context().close();
    await su.context().close();
    for (const id of ids) await act(page, 'library', { op: 'remove', id });
    const again = await (await page.request.get('/api/admin/staff')).json();
    await duties([], again.people.find((p: { id: string }) => p.id === 'demo-teacher').v);
  }
});

test('when the library cannot be loaded the page says so and offers a retry', async ({ page }) => {
  let fail = true;
  await page.route('**/api/platform?view=library', (route) =>
    fail ? route.fulfill({ status: 503, json: { error: 'Baza javob bermadi' } }) : route.continue(),
  );
  await as(page, 'demo-student');
  await page.goto('/#library', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.lib-fail')).toContainText('Ma’lumot olinmadi');
  fail = false;
  await page.locator('.lib-fail').getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(page.locator('.lib-card').first()).toBeVisible();
  await expect(page.locator('.lib-fail')).toHaveCount(0);
});
