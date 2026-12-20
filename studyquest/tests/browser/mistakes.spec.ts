import { test, expect, type Page } from '@playwright/test';

/* 📕 08: «Xatolarim daftari». Bo'lim standart yopiq. Ochilgach: taqdimotdagi mavzu testida xato javob serverga
   yoziladi (internet uzilsa — keyinroq), mashqda o'sha mavzuning boshqa savollari, to'g'ri javob va izoh faqat
   javobdan keyin, qayta yuklansa o'sha mashq. «Ertasi kun» kartasi ikkala dizaynda (kun hisobi unit sinovida —
   bu yerda server javobining faqat sanasi o'zgartiriladi). */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
async function mistakes(admin: Page, mode: 'off' | 'all') {
  expect((await admin.request.post('/api/learn', { data: { part: 'mistakes', mode } })).ok()).toBe(
    true,
  );
}
/** Demo talaba testni ball bilan ishlay oladigan holatda (native.spec.ts dagi kabi). */
async function scoredDemo(page: Page) {
  await page.route('**/legacy/demo-guard.js', async (route) => {
    const response = await route.fetch();
    const body = (await response.text())
      .replace(
        'var memory = new Map();',
        'var memory = new Map(); memory.set("terdu_acc",JSON.stringify(Object.fromEntries(Array.from({length:15},(_,i)=>["m"+(i+1),{lim:false,at:Date.now()}]))));',
      )
      .replace("learnerType: 'independent'", "learnerType: 'university'")
      .replace("status: 'pending'", "status: 'ok'")
      .replace('t.read = true', 't.read = false');
    await route.fulfill({ response, body });
  });
}
type Q = { q: string; a: string[]; c: number };
/** Ko'rinishda apostroflar ‘ ’ ga aylanadi — solishtirish uchun bir xil qilinadi. */
const norm = (s: string) =>
  s
    .replace(/[’‘ʻʼ`']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

test('mistakes from a topic test become a next-day practice with other questions and explanations', async ({
  page,
  browser,
  context,
}) => {
  test.setTimeout(180_000);
  const base = test.info().project.use.baseURL;
  const admin = await (await browser.newContext({ baseURL: base })).newPage();
  await as(admin, 'demo-admin');
  await mistakes(admin, 'off');
  await as(page, 'demo-student');

  // yopiq: API, to'g'ridan-to'g'ri havola va bosh sahifa
  expect(
    (
      await page.request.post('/api/mistakes', {
        data: { op: 'answer', t: 'm1', qi: 0, ai: 0, v: '' },
      })
    ).status(),
  ).toBe(404);
  await page.goto('/#mashq', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Bu bo‘lim hozircha yoqilmagan' })).toBeVisible();
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.home-banner')).toBeVisible();
  await expect(page.getByTestId('practice-card')).toHaveCount(0);

  await mistakes(admin, 'all');
  try {
    // 1-mavzu testi: 3 ta xato (bittasi internet uzilganda), 1 ta to'g'ri
    await scoredDemo(page);
    await page.goto('/#lesson/m1', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.native-document > .inner')).toBeVisible();
    const select = page.locator('.reader-controls').getByRole('combobox');
    const last = (await select.locator('option').count()) - 1;
    await select.selectOption(String(last));
    const bank = (
      (await (await page.request.get('/legacy/quiz/m1.json')).json()) as {
        questions: Q[];
      }
    ).questions;
    await page.locator('.native-document #qtGo').click();
    await page
      .locator('.native-dialog')
      .getByRole('button', { name: 'Davom etish', exact: true })
      .click();
    const boxes = page.locator('.native-document .qbox');
    await expect(boxes).toHaveCount(15);
    const wrongTexts: string[] = [];
    async function reply(n: number, right: boolean, offline = false) {
      const box = boxes.nth(n);
      const text = norm(await box.locator('.q').innerText());
      const q = bank.find((x) => text.endsWith(norm(x.q)))!;
      expect(q, text).toBeTruthy();
      if (!right) wrongTexts.push(norm(q.q));
      const labels = (await box.locator('button.opt').allInnerTexts()).map(norm);
      const at = labels.findIndex((l) => l.endsWith(norm(q.a[q.c])));
      expect(at).toBeGreaterThanOrEqual(0);
      const option = box.locator('button.opt').nth(right ? at : (at + 1) % labels.length);
      const saved = page.waitForResponse(
        (r) =>
          r.url().endsWith('/api/mistakes') &&
          r.request().method() === 'POST' &&
          r.request().postData()?.includes('"answer"') === true,
      );
      if (offline) await context.setOffline(true);
      await option.click();
      await expect(box.locator('.fb')).toContainText(right ? 'To‘g‘ri' : 'Noto‘g‘ri');
      if (offline) {
        // javob qurilmada navbatda turadi, aloqa tiklanganda yuboriladi
        await expect
          .poll(() => page.evaluate(() => localStorage.getItem('sq-mist-demo-student') || ''))
          .toContain('"t":"m1"');
        await context.setOffline(false);
      }
      expect((await saved).ok()).toBe(true);
    }
    await reply(0, false);
    await reply(1, false);
    await reply(2, false, true);
    await reply(3, true);
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('sq-mist-demo-student')))
      .toBeNull();
    await page.unroute('**/legacy/demo-guard.js');

    // bugungi xato — bugun «Bugun»da emas (ertaga taklif qilinadi)
    await page.goto('/#home', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.home-banner')).toBeVisible();
    await expect(page.getByTestId('practice-card')).toHaveCount(0);

    // daftar va mashq
    await page.goto('/#mashq', { waitUntil: 'domcontentloaded' });
    const topic = page.locator('.mx-topics li').filter({ hasText: '1-mavzu' });
    await expect(topic).toContainText(/\d+ ta xato/);
    await page.getByRole('button', { name: /Mashqni boshlash|Yana mashq qilish/ }).click();
    const qs = page.locator('.mx-q');
    await expect(qs.first()).toBeVisible();
    const count = await qs.count();
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(6);
    // xato qilingan savollarning o'zi mashqda yo'q; javob va izoh oldindan berilmaydi
    for (const t of (await page.locator('.mx-text').allInnerTexts()).map(norm))
      expect(wrongTexts.some((w) => w.includes(t) || t.includes(w))).toBe(false);
    await expect(page.locator('.mx-fb')).toHaveCount(0);
    await expect(page.locator('.mx-opt.is-right')).toHaveCount(0);
    await qs.first().locator('.mx-opt').first().click();
    await expect(qs.first().locator('.mx-fb')).toBeVisible();
    await expect(qs.first().locator('.mx-opt.is-right')).toHaveCount(1);
    await expect(qs.first().locator('.mx-opt').first()).toBeDisabled();
    // qayta yuklansa — o'sha mashq, javob saqlangan
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.mx-q').first().locator('.mx-fb')).toBeVisible();
    await expect(page.locator('.mx-progress')).toContainText(`1 / ${count} savol`);
    // telefon o'lchami
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    for (let i = 1; i < count; i++) {
      await page.locator('.mx-q').nth(i).locator('.mx-opt').nth(1).click();
      await expect(page.locator('.mx-q').nth(i).locator('.mx-fb')).toBeVisible();
    }
    await expect(page.locator('.mx-progress')).toContainText('Mashq yakunlandi');
    await expect(page.locator('.mx-progress')).toContainText('Ball berilmaydi');

    // ertasi kun: server javobida faqat sana siljitiladi — karta ikkala dizaynda
    await page.route('**/api/learn', async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch();
      const body = await response.json();
      body.mistakes = { ...body.mistakes, due: 3, when: 'kecha', today: false, active: false };
      await route.fulfill({ response, json: body });
    });
    await page.goto('/#home', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    const card = page.getByTestId('practice-card');
    await expect(card).toContainText('Bugun 5 daqiqa mashq qiling');
    await expect(card).toContainText(
      'Kecha 3 ta savolda xato qilgansiz. Ularni takrorlab, bilimingizni mustahkamlang.',
    );
    await expect(card.getByRole('link', { name: /Mashqni boshlash/ })).toHaveAttribute(
      'href',
      '#mashq',
    );
    expect(
      (
        await admin.request.post('/api/skin', {
          data: { mode: 'all', groups: [], access: 'all' },
        })
      ).ok(),
    ).toBe(true);
    expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      const row = page.locator('.dh-tasks li').filter({ hasText: 'Bugun 5 daqiqa mashq qiling' });
      await expect(row).toContainText('Kecha 3 ta savolda xato qilgansiz');
      await expect(row).toContainText('Mashq');
      await row.getByRole('button').click();
      await expect(page).toHaveURL(/#mashq$/);
    } finally {
      await page.request.put('/api/skin', { data: { skin: 'asl' } });
      await admin.request.post('/api/skin', {
        data: { mode: 'off', access: 'premium', default: 'asl' },
      });
      await page.unroute('**/api/learn');
    }

    // boshqa foydalanuvchi bu daftarni ko'rmaydi
    const other = await (await browser.newContext({ baseURL: base })).newPage();
    await as(other, 'demo-teacher');
    const view = await (await other.request.get('/api/mistakes')).json();
    expect(view.topics).toEqual([]);
    expect(view.session).toBeNull();
    await other.close();
  } finally {
    await context.setOffline(false);
    await mistakes(admin, 'off');
    await admin.close();
  }
});
