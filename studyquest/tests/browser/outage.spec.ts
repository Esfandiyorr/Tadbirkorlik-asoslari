import { test, expect, type Page, type Route } from '@playwright/test';

/* 🌩 04-01 qabul sinovi (demo): Google bazasi to'xtaganda bog'liq bo'lmagan sahifalar ochiladi; test javobi
   serverga yetmasa — «Qurilmada saqlandi» (yoki «Saqlanmadi»), qayta yuklashda tiklanadi, qayta yuborilganda
   ikki marta hisoblanmaydi; to'lov natijasi noma'lum bo'lsa — qayta yuborish tugmasi o'chadi. */

async function as(page: Page, id: string) {
  expect((await page.request.post('/api/auth/demo', { data: { id } })).ok()).toBe(true);
}
const act = (page: Page, action: string, input: unknown) =>
  page.request.post('/api/platform', { data: { action, input } });
const exam = (page: Page, scope: 'me' | 'admin', input: unknown) =>
  page.request.post('/api/exam', { data: { scope, input } });
const svc = (page: Page, scope: 'me' | 'admin', input: unknown) =>
  page.request.post('/api/services', { data: { scope, input } });
const RECEIPT = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const actionOf = (route: Route) => {
  try {
    return (route.request().postDataJSON() as { action?: string; input?: { op?: string } }) || {};
  } catch {
    return {};
  }
};

/** O'qituvchi/admin yangi test yaratadi (har ishga tushirishda yangi — urinishlar soni tugamasin). */
async function newQuiz(page: Page) {
  await as(page, 'demo-admin');
  const id = 'uzilish-' + Date.now().toString(36);
  const r = await act(page, 'saveQuiz', {
    id,
    lessonId: 'm1',
    title: 'Uzilish sinovi',
    passingScore: 50,
    attempts: 5,
    timeLimit: 600,
    randomize: false,
    questions: [
      {
        id: 's1',
        type: 'choice',
        prompt: 'Tadbirkor kim?',
        options: ['Tavakkal qiluvchi', 'Faqat xaridor'],
        answer: 'Tavakkal qiluvchi',
        explanation: 'Tadbirkor tavakkal qiladi.',
      },
      {
        id: 's2',
        type: 'boolean',
        prompt: 'Biznes-reja kerakmi?',
        answer: true,
        explanation: 'Ha.',
      },
    ],
  });
  expect(r.status(), await r.text()).toBe(200);
  return id;
}

test('Google bazasi to‘xtaganda: bosh sahifa, kurslar va ochiq dars ochiladi, umumiy xabar chiqmaydi', async ({
  page,
}) => {
  await as(page, 'demo-student');
  try {
    expect((await page.request.post('/api/status', { data: { db: 'down' } })).ok()).toBe(true);
    for (const hash of ['', '#courses', '#lesson/m1']) {
      await page.goto('/' + hash, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('main')).toBeVisible();
      await page.waitForTimeout(1500); // xabar kechikib chiqmasligiga ishonch
      await expect(page.getByText('Texnik ishlar olib borilmoqda')).toHaveCount(0);
      await expect(page.locator('.error-state')).toHaveCount(0);
    }
    await expect(page.locator('main')).toContainText(/Tadbirkorlik/);
  } finally {
    await page.request.post('/api/status', { data: { db: null } });
  }
});

test('test javobi serverga yetmasa — qurilmada saqlanadi, qayta yuklashda tiklanadi, keyin yuboriladi', async ({
  page,
}) => {
  const quiz = await newQuiz(page);
  await as(page, 'demo-student');
  await page.goto('/#quiz/' + quiz, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Boshlash|Begin|Начать/ }).click();
  await page.getByLabel('Tavakkal qiluvchi').check();
  await page.getByLabel('To‘g‘ri', { exact: true }).check();
  await expect(page.locator('[data-save="device"]')).toContainText('Qurilmada saqlandi');

  // aloqa uziladi: javob serverga yetmaydi
  const cut = async (route: Route) =>
    actionOf(route).action === 'submitQuiz'
      ? route.abort('internetdisconnected')
      : route.fallback();
  await page.route('**/api/platform', cut);
  await page.getByRole('button', { name: 'Javoblarni topshirish' }).click();
  const status = page.locator('[data-unsent]');
  await expect(status).toHaveAttribute('data-save', 'device');
  await expect(status).toContainText('serverga yetmadi');
  await expect(status).toContainText('Qurilmada saqlandi');
  await expect(page.locator('.quiz-result')).toHaveCount(0); // soxta «0 ball» yo'q
  await page.screenshot({ path: 'tests/artifacts/outage-quiz-unsent.png' });

  // sahifa qayta ochiladi — javoblar qurilmadan tiklanadi
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('Tavakkal qiluvchi')).toBeChecked();
  await expect(page.getByLabel('To‘g‘ri', { exact: true })).toBeChecked();
  await expect(page.locator('[data-save="device"]')).toBeVisible();

  // aloqa tiklandi
  await page.unroute('**/api/platform', cut);
  await page.getByRole('button', { name: 'Javoblarni topshirish' }).click();
  await expect(page.locator('.quiz-result h2')).toHaveText('100%');
  const left = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith('sq-answers:')),
  );
  expect(left).toEqual([]);
});

test('javob yetib borib, natija yo‘lda yo‘qolsa — qayta yuborish ikki marta hisoblanmaydi', async ({
  page,
}) => {
  const quiz = await newQuiz(page);
  await as(page, 'demo-student');
  await page.goto('/#quiz/' + quiz, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Boshlash|Begin|Начать/ }).click();
  await page.getByLabel('Tavakkal qiluvchi').check();
  // server qabul qiladi, lekin brauzerga «natija noma'lum» yetadi
  const lost = async (route: Route) => {
    if (actionOf(route).action !== 'submitQuiz') return route.fallback();
    await route.fetch();
    await route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'natija noma’lum', code: 'RESULT_UNKNOWN' }),
    });
  };
  await page.route('**/api/platform', lost);
  await page.getByRole('button', { name: 'Javoblarni topshirish' }).click();
  await expect(page.locator('[data-unsent]')).toBeVisible();
  await page.unroute('**/api/platform', lost);
  await page.getByRole('button', { name: 'Qayta yuborish' }).click();
  await expect(page.getByText('Javoblaringiz avval qabul qilingan')).toBeVisible();
  // serverda bitta topshirilgan urinish
  const state = await (await page.request.get('/api/platform')).json();
  const done = (state.attempts as { quizId: string; submittedAt?: number }[]).filter(
    (a) => a.quizId === quiz && a.submittedAt,
  );
  expect(done).toHaveLength(1);
});

test('brauzer xotirasi yopiq bo‘lsa — «Qurilmada saqlanmadi» ochiq aytiladi', async ({ page }) => {
  const quiz = await newQuiz(page);
  await as(page, 'demo-student');
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k.startsWith('sq-answers:')) throw new DOMException('to‘la', 'QuotaExceededError');
      return set.call(this, k, v);
    };
  });
  await page.goto('/#quiz/' + quiz, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Boshlash|Begin|Начать/ }).click();
  await page.getByLabel('Tavakkal qiluvchi').check();
  await expect(page.locator('[data-save="none"]')).toContainText('Qurilmada saqlanmadi');
  const cut = async (route: Route) =>
    actionOf(route).action === 'submitQuiz'
      ? route.abort('internetdisconnected')
      : route.fallback();
  await page.route('**/api/platform', cut);
  await page.getByRole('button', { name: 'Javoblarni topshirish' }).click();
  await expect(page.locator('[data-unsent]')).toContainText('Saqlanmadi');
  await page.unroute('**/api/platform', cut);
});

test('to‘lov natijasi noma’lum — qayta yuborish o‘chadi, holat tekshirilgach bitta to‘lov ko‘rinadi', async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);
  await as(page, 'demo-admin');
  const clear = async () => {
    for (let t = 1; t <= 15; t++) await exam(page, 'admin', { op: 'clear', topic: 'm' + t });
    const ex = await (await page.request.get('/api/exam?admin=1')).json();
    for (const b of ex.buyers as { uid: string }[])
      await exam(page, 'admin', { op: 'revoke', uid: b.uid });
    const v = await (await page.request.get('/api/services?admin=1')).json();
    for (const o of v.orders as { uk: string; id: string }[])
      await svc(page, 'admin', { op: 'remove', uk: o.uk, id: o.id });
  };
  await clear();
  try {
    const student = await (
      await browser.newContext({ baseURL: test.info().project.use.baseURL })
    ).newPage();
    await as(student, 'demo-student');
    // 08 dan yakuniy test bepul — to'lov shakli Premium buyurtmasida («Buyurtmalarim») sinaladi
    expect((await svc(student, 'me', { op: 'buy', product: 'premium' })).ok()).toBe(true);
    // «Pullik xizmatlar tez orada» oynasi (bo'lim hali ishga tushmagan) shaklni to'smasin
    await student.addInitScript(() => localStorage.setItem('sq-svc-idea', '1'));
    await student.goto('/#services/mine', { waitUntil: 'domcontentloaded' });
    const box = student.locator('.svc-mine');
    // «to'landi» so'rovi serverga yetadi, javobi esa yo'qoladi; aloqa bir muddat tiklanmaydi
    let offline = false;
    await student.route('**/api/services**', async (route) => {
      if (offline) return route.abort('internetdisconnected');
      if (actionOf(route).input?.op !== 'paid') return route.fallback();
      await route.fetch();
      offline = true;
      await route.abort('connectionreset');
    });
    await box.getByLabel(/Qancha to‘ladingiz/).fill('25000');
    await box
      .locator('.receipt-pick input[type="file"]')
      .setInputFiles({ name: 'chek.png', mimeType: 'image/png', buffer: RECEIPT });
    await box.getByRole('button', { name: /Chekni yuborish/ }).click();
    const unknown = box.locator('[data-outcome="unknown"]');
    await expect(unknown).toContainText('Qayta YUBORMANG');
    await expect(box.getByRole('button', { name: /Chekni yuborish/ })).toBeDisabled();
    await student.screenshot({ path: 'tests/artifacts/outage-payment-unknown.png' });
    // aloqa tiklandi: holat tekshiriladi — to'lov yetib borgan, qayta yuborish shart emas
    offline = false;
    await student.unroute('**/api/services**');
    await unknown.getByRole('button', { name: 'Holatni tekshirish' }).click();
    await expect(student.locator('[data-outcome="unknown"]')).toHaveCount(0);
    await expect(box.getByRole('status')).toContainText('Chekingiz yuborildi');
    // server: bitta buyurtma, bitta «to'landi»
    const v = await (await page.request.get('/api/services?admin=1')).json();
    expect(v.orders).toHaveLength(1);
    expect((v.orders as { paidAt?: number }[]).filter((o) => o.paidAt)).toHaveLength(1);
    await student.context().close();
  } finally {
    await clear().catch(() => {});
  }
});
