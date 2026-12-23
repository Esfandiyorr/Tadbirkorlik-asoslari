import { test, expect, type Page } from '@playwright/test';

/* 📚 08: kurs va mavzu sahifasi, dars oynasi.
   Kurs sahifasida xulosa (o'qituvchi, o'zlashtirish, tugatilgan mavzular, «Davom etish», testlar, sertifikat
   shartlari) va har mavzu ostida yig'iladigan bo'limlar: hammasi yopiq, materiali yo'q bo'lim chiqmaydi, band
   darsning o'sha slaydini ochadi. O'zlashtirish — faqat mavzu testi (60 %). Dars fayli ochilmasa — sahifa
   to'xtamaydi: «Qayta urinish» va «Muammo haqida xabar berish». */

async function as(page: Page, id: string) {
  expect((await page.request.post('/api/auth/demo', { data: { id } })).ok()).toBe(true);
}
const filter = (page: Page, name: string) =>
  page.locator('.lesson-status-filter').getByRole('button', { name, exact: true });
const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('course page: overview, mastery is the topic test, collapsible sections open the exact slide', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await as(page, 'demo-student');
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  const ov = page.getByTestId('course-overview');
  await expect(ov).toBeVisible();
  await expect(ov).toContainText('Fan o‘qituvchisi');

  // o'zlashtirish = mavzu testida 60 % va undan ko'p; kartochkalardagi belgi va filtr shu songa teng
  const mastery = ov.getByTestId('co-mastery');
  await expect(mastery).toContainText('mavzu testida 60% va undan yuqori');
  const mastered = Number(/(\d+) \/ 15 mavzu testida/.exec(await mastery.innerText())![1]);
  await expect(page.locator('.lesson-item .mastery-chip')).toHaveCount(mastered);
  await expect(ov.getByTestId('co-done')).toContainText(`${mastered} / 15`);
  await expect(ov.getByTestId('co-done')).toContainText('mavzu testi kerak');
  await filter(page, 'O‘zlashtirilgan').click();
  await expect(page.locator('.lesson-item')).toHaveCount(mastered);
  // o'qib chiqilgan (barcha slaydlar) — alohida holat
  await filter(page, 'O‘qib chiqilgan').click();
  const read = Number(
    /O‘qib chiqilgan \(barcha slaydlar\): (\d+)/.exec(
      await ov.getByTestId('co-done').innerText(),
    )![1],
  );
  await expect(page.locator('.lesson-item')).toHaveCount(read);
  await filter(page, 'Barcha holatlar').click();
  await expect(page.locator('.lesson-item')).toHaveCount(15);

  await expect(ov.getByTestId('co-tests')).toContainText('Mavzu testlari: 15');
  await expect(ov.getByTestId('co-tests')).toContainText('Mustaqil topshiriqlar');
  const cert = ov.getByTestId('co-cert');
  await expect(cert).toContainText('60% va undan yuqori natija — QR-kodli sertifikat');
  await expect(cert.getByRole('link')).toHaveAttribute('href', '#course/tad-asoslari/exam');

  // mavzu tarkibi: yopiq; ochilganda faqat materiali bor bo'limlar, ular ham yopiq
  const card = page.locator('.lesson-item').first();
  const ts = card.getByTestId('topic-sections');
  await expect(ts).not.toHaveAttribute('open', /.*/);
  await expect(ts.locator('.topic-section').first()).toBeHidden();
  await ts.locator('summary').first().click();
  const sections = ts.locator('.topic-section');
  await expect(sections.locator('.ts-title')).toHaveText([
    'Dars taqdimoti',
    'Nazariy ma’lumot',
    'Muhim tushunchalar',
    'Amaliy misollar',
    'Mustaqil topshiriq',
    'Mavzu testi',
    'Qo‘shimcha materiallar',
  ]);
  // 1-mavzuda lug'at va yechilgan masala yo'q — bo'limi ham yo'q; «Savol berish» bo'limi standart yopiq
  await expect(ts.locator('[data-section=glossary], [data-section=solved]')).toHaveCount(0);
  await expect(ts.locator('[data-section=ask]')).toHaveCount(0);
  for (let i = 0; i < 7; i++) await expect(sections.nth(i)).not.toHaveAttribute('open', /.*/);
  const theory = ts.locator('[data-section=theory]'),
    tests = ts.locator('[data-section=test]');
  await theory.locator('summary').click();
  await expect(theory).toHaveAttribute('open', '');
  await expect(theory.locator('.ts-item')).toHaveCount(10);
  // bir vaqtda bitta bo'lim ochiq
  await tests.locator('summary').click();
  await expect(tests).toHaveAttribute('open', '');
  await expect(theory).not.toHaveAttribute('open', /.*/);
  await expect(tests).toContainText('Sahifani ochish yoki oxirgi slaydga o‘tish yetarli emas');
  const go = tests.locator('a.ts-item');
  await expect(go).toHaveAttribute('href', '#lesson/m1/18');
  await go.click();
  await expect(page.locator('.reader-counter')).toHaveText('18 / 18');

  // «Davom etish» — kurs xulosasidan aynan o'sha joy
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  const current = page.getByTestId('co-current');
  await expect(current).toBeVisible();
  const href = (await current.getByRole('link').getAttribute('href'))!;
  expect(href).toMatch(/^#lesson\/m\d+\/\d+$/);
  // tugma matni binafsha fonda oq (umumiy `a { color: inherit }` bosib ketmasin)
  await expect(current.getByRole('link')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await current.getByRole('link').click();
  await expect(page.locator('.reader-counter')).toHaveText(
    new RegExp('^' + href.split('/').pop() + ' / \\d+$'),
  );

  // «Savol berish» bo'limi — bo'lim yoqilganda (talabaga)
  const admin = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(admin, 'demo-admin');
  const ask = (mode: 'off' | 'all') =>
    admin.request.post('/api/learn', { data: { part: 'ask', mode } });
  expect((await ask('all')).ok()).toBe(true);
  try {
    await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const box = page.locator('.lesson-item').first().getByTestId('topic-sections');
    await box.locator('summary').first().click();
    const askBox = box.locator('[data-section=ask]');
    await expect(askBox).toHaveCount(1);
    await askBox.locator('summary').click();
    await expect(askBox.getByRole('button', { name: /Savol berish/ })).toBeVisible();
    // o'qituvchiga bu bo'lim ko'rinmaydi (savolni talaba beradi)
    const teacher = await (
      await browser.newContext({ baseURL: test.info().project.use.baseURL })
    ).newPage();
    await as(teacher, 'demo-teacher');
    await teacher.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
    const tbox = teacher.locator('.lesson-item').first().getByTestId('topic-sections');
    await tbox.locator('summary').first().click();
    await expect(tbox.locator('.topic-section').first()).toBeVisible();
    await expect(tbox.locator('[data-section=ask]')).toHaveCount(0);
    // o'qituvchida shaxsiy o'zlashtirish yo'q; testlar va sertifikat shartlari bor
    const tov = teacher.getByTestId('course-overview');
    await expect(tov.getByTestId('co-tests')).toContainText('Mavzu testlari: 15');
    await expect(tov.getByTestId('co-mastery')).toHaveCount(0);
    await expect(tov.getByTestId('co-done')).toHaveCount(0);
    await expect(tov.getByTestId('co-cert')).toBeVisible();
    await teacher.context().close();
  } finally {
    await ask('off');
    await admin.context().close();
  }
  expect(errors).toEqual([]);
});

test('second course (paid): locked outline without links, entry conditions; admin gets links; guest sees conditions', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  await as(page, 'demo-student');
  await page.goto('/#course/restoran', { waitUntil: 'domcontentloaded' });
  const ov = page.getByTestId('course-overview');
  await expect(ov).toBeVisible();
  // o'zlashtirish bu kursda kuzatilmaydi — karta chiqmaydi; to'lovsiz «Davom etish» yo'q
  await expect(ov.getByTestId('co-mastery')).toHaveCount(0);
  await expect(ov.getByTestId('co-current')).toHaveCount(0);
  await expect(ov.getByTestId('co-cert')).toContainText('Imtihonga kirish uchun');
  await expect(ov.getByTestId('co-tests')).toContainText('Yakuniy imtihonlar: 2');
  const ts = page.locator('.lesson-item').first().getByTestId('topic-sections');
  await ts.locator('summary').first().click();
  await ts.locator('[data-section=theory] summary').click();
  await expect(ts.locator('[data-section=theory] .ts-item.is-locked').first()).toBeVisible();
  await expect(ts.locator('a.ts-item')).toHaveCount(0);
  // pullik darsning fayli ruxsatsiz berilmaydi (havola yo'q bo'lsa ham to'g'ridan-to'g'ri so'rov)
  const direct = await page.request.get('/api/platform?view=legacyLesson&lesson=r1');
  expect(direct.ok()).toBe(false);

  const admin = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(admin, 'demo-admin');
  await admin.goto('/#course/restoran', { waitUntil: 'domcontentloaded' });
  const ats = admin.locator('.lesson-item').first().getByTestId('topic-sections');
  await ats.locator('summary').first().click();
  await ats.locator('[data-section=task] summary').click();
  // rejadagi amaliy topshiriq matni va slayd havolalari
  await expect(ats.locator('[data-section=task] a.ts-item').first()).toHaveAttribute(
    'href',
    /^#lesson\/r1\/\d+$/,
  );
  await expect(admin.getByTestId('co-current').getByRole('link')).toHaveText('Boshlash');
  await admin.context().close();

  const guest = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await guest.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  const gov = guest.getByTestId('course-overview');
  await expect(gov.getByTestId('co-cert')).toBeVisible();
  await expect(gov.getByTestId('co-mastery')).toHaveCount(0);
  await guest.context().close();
});

test('phone and the Daftar design: overview and sections fit, no sideways scroll; PDF failure keeps the page alive', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const base = test.info().project.use.baseURL;
  const phone = await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 } });
  const page = await phone.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await as(page, 'demo-student');
  const admin = await (await browser.newContext({ baseURL: base })).newPage();
  await as(admin, 'demo-admin');
  const check = async () => {
    await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('course-overview')).toBeVisible();
    const ts = page.locator('.lesson-item').nth(2).getByTestId('topic-sections');
    await ts.locator('summary').first().click();
    await ts.locator('[data-section=theory] summary').click();
    await expect(ts.locator('[data-section=theory] .ts-item').first()).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    return ts;
  };
  try {
    const ts = await check();
    // PDF ochilmadi: xabar chiqadi, sahifa ishlashda davom etadi
    await page.route('**/legacy/fayllar/**', (r) => r.fulfill({ status: 500, body: 'xato' }));
    await ts.locator('[data-section=extra] summary').click();
    await ts.getByRole('button', { name: 'Taqdimotning PDF nusxasini yuklab olish' }).click();
    await ts.locator('[data-section=test] summary').click();
    await expect(ts.locator('[data-section=test] .ts-item')).toBeVisible();
    await page.unroute('**/legacy/fayllar/**');

    // Daftar dizayni (administrator hammaga ochgan)
    expect(
      (await admin.request.post('/api/skin', { data: { mode: 'all', access: 'all' } })).ok(),
    ).toBe(true);
    expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
    await page.goto('/#home', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.skin || ''))
      .toBe('daftar');
    await check();
  } finally {
    await page.request.put('/api/skin', { data: { skin: 'asl' } });
    await admin.request.post('/api/skin', {
      data: { mode: 'off', access: 'premium', default: 'asl' },
    });
    await admin.context().close();
    await phone.close();
  }
  expect(errors).toEqual([]);
});

test('viewer: failed lesson → retry and report; failed file → retry; offline; focus mode, keys and text size', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await as(page, 'demo-student');
  let fail = true;
  await page.route('**/api/platform?view=legacyLesson*', (r) =>
    fail
      ? r.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Server vaqtincha javob bermadi' }),
        })
      : r.continue(),
  );
  await page.goto('/#lesson/m3', { waitUntil: 'domcontentloaded' });
  const failure = page.getByTestId('load-failure');
  await expect(failure).toContainText('Material ochilmadi');
  await expect(failure).toContainText('Server vaqtincha javob bermadi');
  // sahifaning qolgan qismi ishlaydi
  await expect(page.getByRole('button', { name: 'Kursga qaytish' })).toBeEnabled();
  const sent = page.waitForResponse(
    (r) => r.url().endsWith('/api/support') && r.request().method() === 'POST',
  );
  await failure.getByRole('button', { name: 'Muammo haqida xabar berish' }).click();
  const report = await sent;
  expect(report.ok()).toBe(true);
  const body = JSON.parse(report.request().postData()!);
  expect(body).toMatchObject({ action: 'send', input: { cat: 'tech' } });
  expect(body.input.text).toContain('3-mavzu');
  expect(body.input.text).toContain('Server vaqtincha javob bermadi');
  await expect(failure.getByRole('button', { name: 'Xabar yuborildi' })).toBeDisabled();
  fail = false;
  await failure.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(page.locator('.native-document > .inner')).toBeVisible();
  await expect(failure).toHaveCount(0);

  // klaviatura: End — oxirgi, Home — birinchi slayd
  await page.locator('.reader-heading').click();
  await page.keyboard.press('End');
  await expect(page.locator('.reader-counter')).toHaveText('15 / 15');
  await page.keyboard.press('Home');
  await expect(page.locator('.reader-counter')).toHaveText('1 / 15');
  await page.keyboard.press('PageDown');
  await expect(page.locator('.reader-counter')).toHaveText('2 / 15');
  // tez bosilgan tugma yo'qolmaydi: raqam ekranda yangilangan zahoti bosilgani ham hisobga olinadi
  await page.keyboard.press('End');
  await expect(page.locator('.reader-counter')).toHaveText('15 / 15');
  await page.evaluate(() => {
    const counter = document.querySelector('.reader-counter')!;
    new MutationObserver((_, watch) => {
      watch.disconnect();
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }),
      );
    }).observe(counter, { childList: true, characterData: true, subtree: true });
  });
  await page.keyboard.press('Home');
  await expect(page.locator('.reader-counter')).toHaveText('2 / 15');

  // matn o'lchami slaydga ham qo'llanadi
  await page.getByRole('button', { name: /O‘qish va qaydlar/ }).click();
  await page.locator('#reading-size').fill('24');
  await expect(page.locator('.reader-viewer')).toHaveAttribute('style', /--reader-zoom: ?1\.33/);
  await page.locator('#reading-size').fill('18');
  await page.getByRole('button', { name: /O‘qish va qaydlar/ }).click();

  // chalg'ituvchilarni yashirish — qurilmada eslab qolinadi
  const zen = page.getByRole('button', { name: 'Chalg‘ituvchilarni yashirish' });
  await zen.click();
  await expect(zen).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.reading-tools-bar')).toBeHidden();
  await expect(page.locator('.reader-controls')).toBeVisible();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.native-document > .inner')).toBeVisible();
  await expect(page.locator('.reading-tools-bar')).toBeHidden();
  await page.getByRole('button', { name: 'Chalg‘ituvchilarni yashirish' }).click();
  await expect(page.locator('.reading-tools-bar')).toBeVisible();

  // taqdimot fayli ochilmadi (server xato sahifasi) — kutish muddatidan keyin xabar, qayta urinish
  await page.route('**/legacy/mavzu-3.html*', (r) =>
    r.fulfill({ status: 503, contentType: 'text/html', body: '<h1>503</h1>' }),
  );
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  await page.goto('/#lesson/m3', { waitUntil: 'domcontentloaded' });
  await expect(failure).toContainText('Taqdimot fayli yuklanmadi', { timeout: 40_000 });
  await expect(page.locator('.reader-controls')).toBeVisible();
  await page.unroute('**/legacy/mavzu-3.html*');
  await failure.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(page.locator('.native-document > .inner')).toBeVisible();
  await expect(failure).toHaveCount(0);

  // internet yo'q: dars ochilmaydi, xabar yuborilmaydi (ogohlantirish); aloqa qaytgach — qayta urinish
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('course-overview')).toBeVisible();
  await context.setOffline(true);
  try {
    await page.evaluate(() => (location.hash = 'lesson/m5'));
    await expect(failure).toBeVisible({ timeout: 60_000 });
    await failure.getByRole('button', { name: 'Muammo haqida xabar berish' }).click();
    await expect(page.locator('.toast')).toContainText('Internet aloqasi yo‘q');
  } finally {
    await context.setOffline(false);
  }
  await failure.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(page.locator('.native-document > .inner')).toBeVisible();
  expect(errors).toEqual([]);
});
