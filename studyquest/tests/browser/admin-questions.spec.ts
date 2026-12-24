import { test, expect, type Browser, type Page } from '@playwright/test';

/* 🛡 10: xodim vakolati va murojaatlar. Vakolatsiz foydalanuvchi begona murojaatni ko'rmaydi; administrator vakolat
   berib biriktiradi; ichki izoh talabaga chiqmaydi; yopilgan murojaat qayta ochiladi; internet uzilsa matn yo'qolmaydi. */
const RUN = Date.now().toString(36).slice(-5);
const q = (page: Page, data: object) => page.request.post('/api/lesson-questions', { data });
async function open(browser: Browser, id: string, width = 1280) {
  const c = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width, height: 844 },
  });
  const page = await c.newPage();
  await page.request.post('/api/auth/demo', { data: { id } });
  return page;
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThan(
    2,
  );
}

test('a library problem report is assigned, answered with a hidden staff note and reopened', async ({
  browser,
}) => {
  test.setTimeout(150_000);
  const [admin, student, teacher] = await Promise.all([
    open(browser, 'demo-admin'),
    open(browser, 'demo-student', 390),
    open(browser, 'demo-teacher'),
  ]);

  // talaba (telefon): savol bo'limi yopiq bo'lsa ham material haqida xabar yuboradi
  await student.goto('/#library', { waitUntil: 'domcontentloaded' });
  const first = student.locator('.lib-row, .lib-card, .lib-list article').first();
  await expect(first).toBeVisible();
  const list = await (await student.request.get('/api/platform?view=library')).json();
  const book = (list.items as { id: string; h: string }[])[0];
  await student.goto('/#library/' + book.id, { waitUntil: 'domcontentloaded' });
  const sheet = student.locator('.lib-sheet');
  await sheet.getByRole('button', { name: 'Muammo haqida xabar' }).click();
  const dlg = student.getByRole('dialog', { name: 'Muammo haqida xabar' });
  await expect(dlg).toContainText(book.h);
  await dlg.getByLabel('Nima ishlamadi?').fill('Havola ochilmayapti ' + RUN);
  await student.context().setOffline(true);
  await dlg.getByRole('button', { name: 'Yuborish' }).click();
  await expect(dlg.getByRole('alert')).toContainText('Matn saqlanib turibdi');
  await student.context().setOffline(false);
  await dlg.getByRole('button', { name: 'Yuborish' }).click();
  await expect(dlg).toContainText('Xabaringiz yuborildi');
  await fits(student);
  const view = (await (await student.request.get('/api/lesson-questions')).json()) as {
    items: { ref: string; last: string; kind: string }[];
  };
  const mine = view.items.filter((i) => i.last.includes(RUN));
  expect(mine).toHaveLength(1); // uzilishdan keyin ham bitta murojaat
  const ref = mine[0].ref;

  // o'qituvchiga hali biriktirilmagan — ko'rinmaydi
  expect(
    (await teacher.request.get('/api/lesson-questions?ref=' + encodeURIComponent(ref))).status(),
  ).toBe(404);
  // talaba xodim amallarini bajara olmaydi
  expect((await q(student, { op: 'note', ref, text: 'izoh', k: 'izoh00000' + RUN })).status()).toBe(
    403,
  );
  expect((await student.request.get('/api/lesson-questions?people=1')).status()).toBe(403);

  // administrator: ichki izoh va biriktirish
  await admin.goto('/#savollar/' + ref, { waitUntil: 'domcontentloaded' });
  const desk = admin.locator('.ask-desk');
  await expect(desk).toContainText('qatnashchiga ko‘rinmaydi');
  await desk.getByLabel('Ichki izoh', { exact: true }).fill('MAXFIY-' + RUN);
  await desk.getByRole('button', { name: 'Izohni saqlash' }).click();
  await expect(desk.locator('.ask-notes')).toContainText('MAXFIY-' + RUN);
  const people = (await (await admin.request.get('/api/lesson-questions?people=1')).json())
    .people as { id: string }[];
  expect(people.map((p) => p.id)).toContain('demo-teacher');
  await desk.getByLabel('Mas’ul xodim').selectOption('demo-teacher');
  await desk.getByRole('button', { name: 'Biriktirish' }).click();
  await expect(admin.getByText('Murojaat biriktirildi').first()).toBeVisible();
  // boshqa xodim eski holat bilan biriktirsa — rad etiladi
  const stale = await q(admin, { op: 'assign', ref, to: '', was: '' });
  expect(stale.status()).toBe(409);
  expect((await stale.json()).code).toBe('STALE');

  // o'qituvchi javob beradi va yopadi, keyin qayta ochadi
  await teacher.goto('/#savollar/' + ref, { waitUntil: 'domcontentloaded' });
  await teacher.getByLabel('Javobingiz').fill('Havola yangilandi');
  await teacher.getByRole('button', { name: 'Javob berish' }).click();
  await expect(teacher.locator('.ask-head .ask-chip')).toHaveText('Javob berildi');
  await teacher.getByRole('button', { name: 'Murojaatni yopish' }).click();
  await expect(teacher.locator('.ask-head .ask-chip')).toHaveText('Yopildi');
  await teacher.getByRole('button', { name: 'Qayta ochish' }).click();
  await expect(teacher.locator('.ask-head .ask-chip')).toHaveText('Ko‘rib chiqilmoqda');

  // talaba javobni ko'radi, ichki izoh — sahifada ham, serverda ham yo'q
  await student.goto('/#savollar/' + ref, { waitUntil: 'domcontentloaded' });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.ask-msgs')).toContainText('Havola yangilandi');
  await expect(student.locator('.ask-desk')).toHaveCount(0);
  const raw = await (
    await student.request.get('/api/lesson-questions?ref=' + encodeURIComponent(ref))
  ).text();
  expect(raw).not.toContain('MAXFIY');
  await fits(student);
  await teacher.setViewportSize({ width: 390, height: 844 });
  await fits(teacher);
  await q(admin, { op: 'close', ref });
  await Promise.all([admin, student, teacher].map((p) => p.context().close()));
});
