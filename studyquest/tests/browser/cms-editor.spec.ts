import { test, expect, type Page } from '@playwright/test';
import { cms, cmsReset, cmsState, openStudio, overflow, person } from './studio-helper';

/* ✏️ 10.2: vizual muharrir. Administrator sahifaning o'zida yozuv va rasm ustiga bosadi; qoralama, nashr,
   bekor qilish, ikki administrator, telefon ko'rinishi, talaba rasmlari va ruxsatlar. */
const panel = (page: Page) => page.getByRole('complementary', { name: 'Saytni tahrirlash' });
const field = (page: Page) => panel(page).locator('textarea');
async function openEditor(page: Page, hash = '#home') {
  await page.goto('/' + hash, { waitUntil: 'domcontentloaded' });
  const menu = page.getByRole('button', { name: /menyu/i }).first();
  const go = page.locator('.sidebar nav').getByText('Saytni tahrirlash');
  await expect(page.locator('.app-main')).toBeVisible();
  await expect(go).toBeAttached();
  if (!(await go.isVisible()) || (page.viewportSize()?.width || 0) < 760) await menu.click();
  await go.click();
  await expect(panel(page).locator('.cv-hint')).toBeVisible();
}

test.beforeEach(async ({ page }) => cmsReset(page.request));
test.afterEach(async ({ page }) => cmsReset(page.request));

test('a button label and the logo change on the page itself; students see them only after publishing', async ({
  page,
}) => {
  test.setTimeout(150000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  const student = await person(page, 'demo-student');
  await openEditor(page);
  const label = page.locator('.sidebar a[href="#library"]');
  // tugma va havola o'z ishini bajarmaydi — faqat tanlanadi
  await label.click();
  await expect(page).toHaveURL(/#home$/);
  await expect(field(page)).toHaveValue('Kutubxona');
  // har harfda so'rov ketmaydi, o'zgarish darhol shu oynada ko'rinadi
  const calls: string[] = [];
  page.on('request', (r) => r.url().includes('/api/cms') && calls.push(r.method()));
  await field(page).fill('');
  await field(page).pressSequentially('Kitoblar javoni', { delay: 15 });
  await expect(label).toContainText('Kitoblar javoni');
  expect(calls).toEqual([]);
  // bekor qilish va qayta bajarish
  await panel(page).getByRole('button', { name: 'Bekor qilish', exact: true }).click();
  await expect(label).toContainText('Kutubxona');
  await panel(page).getByRole('button', { name: 'Qayta bajarish' }).click();
  await expect(label).toContainText('Kitoblar javoni');

  // logotip: yuklash, kesish oynasi, sahifada qo'llash
  await page.locator('.sidebar .sq-brand img').first().click();
  const image = page.getByRole('dialog');
  await image.locator('input[type=file]').setInputFiles('tests/fixtures/white-bg.png');
  await expect(image.locator('.st-crop-frame')).toBeVisible();
  await expect(image.getByText('Telefon', { exact: true })).toBeVisible();
  await expect(image.getByText('Kompyuter', { exact: true })).toBeVisible();
  await image.getByRole('button', { name: 'Sahifada qo‘llash' }).click();
  await expect(page.locator('.sidebar .sq-brand img').first()).not.toHaveAttribute(
    'src',
    '/unistay-wordmark.svg',
  );
  await expect(panel(page)).toContainText('1 ta matn o‘zgartirildi. 1 ta rasm almashtirildi.');

  // qoralama: talabaga chiqmaydi
  await panel(page)
    .getByRole('button', { name: /Qoralamani saqlash/ })
    .click();
  await expect(page.locator('.toast')).toContainText('Qoralama saqlandi: 2 ta');
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.sidebar a[href="#library"]')).toHaveText('Kutubxona');
  await expect(student.locator('.sidebar .sq-brand img').first()).toHaveAttribute(
    'src',
    '/unistay-wordmark.svg',
  );

  // nashrdan oldin: xulosa, eski/yangi taqqoslash, qaysilarini chiqarishni tanlash
  await panel(page).getByRole('button', { name: 'Nashr qilish' }).click();
  const publish = page.getByRole('dialog', { name: 'Nashr qilish' });
  await expect(publish.getByRole('status')).toContainText('1 ta matn o‘zgartirildi.');
  await expect(publish.locator('.st-changes > li')).toHaveCount(2);
  await expect(publish.locator('.st-diff').filter({ hasText: 'Kitoblar javoni' })).toContainText(
    'Kutubxona',
  );
  await publish
    .locator('.st-changes > li')
    .filter({ hasNotText: 'Kitoblar' })
    .locator('input')
    .uncheck();
  await publish.getByRole('button', { name: 'Nashr qilish (1)' }).click();
  await expect(publish).toBeHidden();
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.sidebar a[href="#library"]')).toHaveText('Kitoblar javoni');
  await expect(student.locator('.sidebar .sq-brand img').first()).toHaveAttribute(
    'src',
    '/unistay-wordmark.svg',
  );
  // endi logotip ham
  await panel(page).getByRole('button', { name: 'Nashr qilish' }).click();
  await publish.getByRole('button', { name: 'Nashr qilish (1)' }).click();
  await expect(publish).toBeHidden();
  await student.reload({ waitUntil: 'domcontentloaded' });
  const logo = student.locator('.sidebar .sq-brand img').first();
  await expect(logo).toHaveAttribute('src', /^\/api\/site\/img\//);
  expect(
    (await student.request.get((await logo.getAttribute('src'))!)).headers()['content-type'],
  ).toMatch(/^image\//);

  // muharrirdan chiqilgach hamma tugma avvalgidek ishlaydi
  await panel(page).getByRole('button', { name: 'Tahrirlashdan chiqish' }).click();
  await expect(panel(page)).toHaveCount(0);
  await label.click();
  await expect(page).toHaveURL(/#library/);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(panel(page)).toHaveCount(0);
  await student.context().close();
});

test('identical labels stay independent; «everywhere» first lists the affected pages', async ({
  page,
}) => {
  await openEditor(page);
  await page.locator('.sidebar a[href="#library"]').click();
  const scope = panel(page).getByRole('group', { name: /Qayerda o‘zgarsin/ });
  await expect(scope.getByLabel('Faqat shu joyda')).toBeChecked();
  await field(page).fill('Kitoblarim');
  // pastdagi (telefon) menyudagi xuddi shu so'z o'zgarmaydi
  expect(await page.locator('.bottom-nav').textContent()).toContain('Kutubxona');
  await scope.getByLabel(/Barcha bog‘langan joylarda/).check();
  await expect(scope).toContainText(/O‘zgaradi: .+/);
  await expect(page.locator('.bottom-nav')).toContainText('Kitoblarim');
  await scope.getByLabel('Faqat shu joyda').check();
  await expect(page.locator('.bottom-nav')).toContainText('Kutubxona');
  // majburiy tekshiruv: bo'sh yozuv saqlanmaydi
  await field(page).fill('   ');
  await panel(page)
    .getByRole('button', { name: /Qoralamani saqlash/ })
    .click();
  await expect(page.locator('.toast')).toContainText('to‘g‘rilang');
  // saqlanmagan o'zgarish bilan chiqish: uchta yo'l
  await panel(page).getByRole('button', { name: 'Tahrirlashdan chiqish' }).click();
  const ask = page.getByRole('dialog', { name: /Saqlanmagan o‘zgarishlar/ });
  for (const name of ['Qoralamani saqlash', 'Saqlamasdan chiqish', 'Tahrirlashni davom ettirish'])
    await expect(ask.getByRole('button', { name })).toBeVisible();
  await ask.getByRole('button', { name: 'Tahrirlashni davom ettirish' }).click();
  await expect(panel(page)).toBeVisible();
  await panel(page).getByRole('button', { name: 'Tahrirlashdan chiqish' }).click();
  await ask.getByRole('button', { name: 'Saqlamasdan chiqish' }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.locator('.sidebar a[href="#library"]')).toHaveText('Kutubxona');
  expect((await cmsState(page.request)).drafts).toEqual([]);
});

test('the internet drops while editing: nothing typed is lost, and visitors keep the last published look', async ({
  page,
}) => {
  await cms(page.request, { op: 'mode', mode: 'all' });
  const ref = { kind: 'text', key: 'menu.library.label', lang: 'uz', design: '*' };
  const { saved } = await cms<{ saved: string[] }>(page.request, {
    op: 'draft',
    items: [{ ...ref, value: 'Kitob olami', expect: 0 }],
  });
  const d = (await cmsState(page.request)).drafts[0];
  await cms(page.request, { op: 'publish', ids: [{ id: saved[0], v: d.v, base: 0 }] });
  const student = await person(page, 'demo-student');
  const label = '.sidebar a[href="#library"]';
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(student.locator(label)).toHaveText('Kitob olami');

  await openEditor(page);
  await page.locator(label).click();
  await field(page).fill('Internetsiz yozilgan');
  await page.context().setOffline(true);
  await panel(page)
    .getByRole('button', { name: /Qoralamani saqlash/ })
    .click();
  await expect(page.locator('.toast')).toContainText('Internet yoki server javob bermadi');
  await expect(field(page)).toHaveValue('Internetsiz yozilgan');
  await expect(page.locator(label)).toContainText('Internetsiz yozilgan');
  await page.context().setOffline(false);
  await panel(page)
    .getByRole('button', { name: /Qoralamani saqlash/ })
    .click();
  await expect
    .poll(async () => (await cmsState(page.request)).drafts.map((x) => x.value))
    .toEqual(['Internetsiz yozilgan']);

  // server kontentni bermay qolsa: oldin kirgan odam oxirgi nashrni, yangi kelgan odam standart ko'rinishni ko'radi
  const down = (p: Page) => p.route('**/api/site/cms', (r) => r.abort());
  await down(student);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator(label)).toHaveText('Kitob olami');
  await student.locator(label).click();
  await expect(student).toHaveURL(/#library/);
  const fresh = await person(page, 'demo-student');
  await down(fresh);
  await fresh.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(fresh.locator(label)).toHaveText('Kutubxona');
  await student.context().close();
  await fresh.context().close();
});

test('two administrators at once: nobody’s work is overwritten silently', async ({ page }) => {
  await openEditor(page);
  await page.locator('.sidebar a[href="#library"]').click();
  await field(page).fill('Mening yozuvim');
  // shu orada boshqa oynada (boshqa administrator) o'sha yozuv o'zgardi
  const ref = { kind: 'text', key: 'menu.library.label', lang: 'uz', design: '*' };
  await cms(page.request, { op: 'draft', items: [{ ...ref, value: 'Uning yozuvi', expect: 0 }] });
  await panel(page)
    .getByRole('button', { name: /Qoralamani saqlash/ })
    .click();
  const clash = page.getByRole('dialog', { name: /Boshqa administrator/ });
  await expect(clash).toContainText('Uning yozuvi');
  await expect(clash).toContainText('Mening yozuvim');
  expect((await cmsState(page.request)).drafts[0].value).toBe('Uning yozuvi');
  await clash.getByRole('button', { name: 'Uning variantini qoldirish' }).click();
  await expect(clash).toBeHidden();
  await expect(page.locator('.sidebar a[href="#library"]')).toContainText('Uning yozuvi');
});
test('the student picture: boy, girl and neutral are replaced separately, hold-and-swipe still works', async ({
  page,
}) => {
  test.setTimeout(150000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  await page.request.post('/api/skin', {
    data: { mode: 'all', access: 'all', default: 'daftar' },
  });
  try {
    await openEditor(page);
    // administrator qaysi dizaynni tahrirlashini paneldan tanlaydi (o'z tanlovi o'zgarmaydi)
    await panel(page)
      .getByLabel(/qaysi dizaynda/)
      .selectOption({ label: 'Daftar' });
    const hero = page.locator('.dh-pic-stage').first();
    await hero.click();
    await expect(panel(page)).toContainText('profil avatari bunga bog‘liq emas');
    for (const name of ['Yigit', 'Qiz', 'Neytral'])
      await expect(
        panel(page).locator('.cv-heroes button').filter({ hasText: name }),
      ).toBeVisible();
    // muharrirda bosib-surish rasmni almashtirmaydi
    const now = await page.locator('[data-hero]').first().getAttribute('data-hero');
    await panel(page).locator('.cv-heroes button').filter({ hasText: 'Yigit' }).click();
    const image = page.getByRole('dialog');
    await image.locator('input[type=file]').setInputFiles('public/skins/daftar/hero-neutral.webp');
    await expect(image.locator('.st-crop-frame')).toBeVisible();
    await image.getByRole('button', { name: 'Sahifada qo‘llash' }).click();
    await expect(image).toBeHidden();
    expect(await page.locator('[data-hero]').first().getAttribute('data-hero')).toBe(now);
    await panel(page).getByRole('button', { name: 'Nashr qilish' }).click();
    await page
      .getByRole('dialog', { name: 'Nashr qilish' })
      .getByRole('button', { name: 'Nashr qilish (1)' })
      .click();
    await expect(page.locator('.toast').last()).toContainText(/nashr/i);
    const s = await cmsState(page.request);
    expect(s.items.filter((x) => x.kind === 'image').map((x) => x.key)).toEqual(['home.hero.boy']);

    // talaba: yigit rasmi yangi, qiz rasmi eski; bosib turib surish ishlaydi
    const student = await person(page, 'demo-student');
    await student.goto('/#home', { waitUntil: 'domcontentloaded' });
    const pic = student.locator('[data-hero]').first();
    await expect(pic).toHaveAttribute('data-hero', /^(boy|girl)$/);
    const src = async () => {
      const kind = await pic.getAttribute('data-hero');
      await expect
        .poll(() =>
          student
            .locator('.dh-pic-stage img')
            .evaluateAll((l) =>
              l.some((x) => (x as HTMLImageElement).currentSrc.includes('/api/site/img/')),
            ),
        )
        .toBe(kind === 'boy');
      return kind;
    };
    const first = await src();
    const b = (await student.locator('.dh-pic-stage').boundingBox())!;
    const y = b.y + b.height / 2;
    await student.mouse.move(b.x + b.width * 0.2, y);
    await student.mouse.down();
    await student.waitForTimeout(450);
    await student.mouse.move(b.x + b.width * 0.85, y, { steps: 10 });
    await student.mouse.up();
    await expect(pic).toHaveAttribute('data-hero', first === 'boy' ? 'girl' : 'boy');
    await student.waitForTimeout(700);
    await src();
    await student.context().close();
  } finally {
    await page.request.post('/api/skin', {
      data: { mode: 'off', access: 'premium', default: 'asl' },
    });
  }
});

test('phone: the panel sits below, keeps the page usable and moves home sections with buttons', async ({
  page,
}) => {
  const phone = await person(page, 'demo-admin', true);
  await openEditor(phone);
  const box = (await panel(phone).boundingBox())!;
  expect(box.width).toBe(390);
  expect(box.y).toBeGreaterThan(300);
  expect(await overflow(phone)).toBeLessThanOrEqual(0);
  for (const name of ['Oldindan ko‘rish', 'Nashr qilish', 'Tahrirlashdan chiqish'])
    expect(
      (await panel(phone).getByRole('button', { name }).first().boundingBox())!.height,
    ).toBeGreaterThanOrEqual(40);
  await panel(phone).getByRole('button', { name: 'Bo‘limlar joyini o‘zgartirish' }).click();
  const start = panel(phone).getByRole('button', { name: /tartibini o‘zgartirish/ });
  await start.or(panel(phone).locator('.st-blocks')).first().waitFor();
  if (await start.isVisible()) await start.click();
  const rows = panel(phone).locator('.st-blocks li b');
  const before = await rows.allTextContents();
  await panel(phone)
    .getByRole('button', { name: /: pastga$/ })
    .first()
    .click();
  const after = await rows.allTextContents();
  expect(after[1]).toContain(before[0].replace(/^\d+\. /, ''));
  // majburiy bo'limlarni yashirish tugmasi yo'q
  await expect(
    panel(phone)
      .getByRole('img', { name: /yashirib bo‘lmaydi/ })
      .first(),
  ).toBeVisible();
  await panel(phone)
    .getByRole('button', { name: /Qoralamani saqlash/ })
    .click();
  await expect(phone.locator('.toast')).toContainText('Qoralama saqlandi');
  expect((await cmsState(page.request)).drafts[0].kind).toBe('layout');
  await phone.context().close();
});

test('slide and course texts without a key are changed the old way, everywhere at once, and can be undone', async ({
  page,
}) => {
  test.setTimeout(120000);
  await openEditor(page);
  await page.getByRole('button', { name: 'Sahifani ko‘rish' }).click();
  await page.goto('/#lesson/m1', { waitUntil: 'domcontentloaded' });
  const slide = (t: string) => page.locator('.native-document').getByText(t, { exact: true });
  const title = slide('TADBIRKORLIK TAFAKKURI VA BIZNES IMKONIYATLARNI ANIQLASH');
  await expect(title).toBeVisible();
  await panel(page).getByRole('button', { name: 'Tahrirlash', exact: true }).click();
  await title.click();
  await expect(panel(page)).toContainText('birdan va darhol o‘zgaradi');
  await panel(page).getByRole('button', { name: 'Baribir almashtirish' }).click();
  const dialog = page.getByRole('dialog', { name: /Matnni o‘zgartirish/ });
  await dialog.getByLabel('Yangi matn').fill('TADBIRKORLIK TAFAKKURI VA IMKONIYATLAR');
  await dialog.getByRole('button', { name: 'Saqlash' }).click();
  await expect(slide('TADBIRKORLIK TAFAKKURI VA IMKONIYATLAR')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Tahrirlashdan chiqish' }).click();
  const studio = await openStudio(page, 'Sayt matnlari');
  const old = studio.locator('.st-legacy');
  await old.locator('summary').click();
  await old.getByRole('button', { name: /Asl holiga/ }).click();
  await expect(old.locator('.st-list li')).toHaveCount(0);
});

test('only staff with the permission get the editor and its API', async ({ page }) => {
  const student = await person(page, 'demo-student');
  await student.addInitScript(() => sessionStorage.setItem('sq-edit', '1'));
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.app-main h2').first()).toBeVisible();
  await expect(panel(student)).toHaveCount(0);
  await expect(student.getByText('Saytni tahrirlash')).toHaveCount(0);
  await student.goto('/#studiya', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.studio')).toHaveCount(0);
  for (const view of ['state', 'themes', 'media', 'history', 'live'])
    expect((await student.request.get('/api/cms?view=' + view)).status()).toBe(403);
  expect(
    (await student.request.post('/api/cms', { data: { op: 'mode', mode: 'all' } })).status(),
  ).toBe(403);
  const guest = await person(page, '');
  expect((await guest.request.get('/api/cms?view=state')).status()).toBe(401);
  // faqat matn vakolati berilgan xodim: qoralama yozadi, nashr tugmasi yopiq va sababi aytilgan
  const grant = (perms: string[]) => cms(page.request, { op: 'perms', uid: 'demo-teacher', perms });
  await grant(['view', 'text']);
  try {
    const teacher = await person(page, 'demo-teacher');
    await openEditor(teacher);
    await teacher.locator('.sidebar a[href="#library"]').click();
    await field(teacher).fill('O‘qituvchi yozgani');
    await expect(panel(teacher).getByRole('button', { name: 'Nashr qilish' })).toBeDisabled();
    await expect(panel(teacher)).toContainText('Sizda «Nashr qilish» vakolati yo‘q.');
    await panel(teacher)
      .getByRole('button', { name: /Qoralamani saqlash/ })
      .click();
    await expect(teacher.locator('.toast')).toContainText('Qoralama saqlandi: 1 ta');
    const d = (await cmsState(page.request)).drafts[0];
    expect(d.value).toBe('O‘qituvchi yozgani');
    const sent = await teacher.request.post('/api/cms', {
      data: { op: 'publish', ids: [{ id: d.id, v: d.v, base: 0 }] },
    });
    expect(sent.status()).toBe(403);
    await teacher.context().close();
  } finally {
    await grant([]);
  }
  await student.context().close();
  await guest.context().close();
});
