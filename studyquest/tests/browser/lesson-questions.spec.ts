import { test, expect, type Page } from '@playwright/test';

/* 💬 08: «Savol berish» — dars ichidan o'qituvchiga savol. Bo'lim standart yopiq (menyu, to'g'ridan-to'g'ri havola,
   API va dars paneli), administrator sinov guruhiga ochadi; savolga kurs, mavzu va slayd biriktirilib oldindan
   ko'rsatiladi; internet uzilsa savol qurilmada qoladi va aloqa tiklanganda bir marta yuboriladi; boshqa xodim
   ko'ra olmaydi; javob «Bugun»da (ikkala dizaynda) chiqadi va «Darsga qaytish» o'sha slaydni ochadi. */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
const RUN = Date.now().toString(36).slice(-5);
async function learn(admin: Page, mode: 'off' | 'pilot' | 'all') {
  const r = await admin.request.post('/api/learn', {
    data: { part: 'ask', mode, groups: mode === 'pilot' ? ['AP-223'] : [] },
  });
  expect(r.ok()).toBe(true);
}
type Item = {
  ref: string;
  last: string;
  status: string;
  slide?: number;
  topic: number;
  /** muammo xabari (10): dars savoli emas */
  kind?: string;
};
const mine = async (page: Page) =>
  ((await (await page.request.get('/api/lesson-questions')).json()).items as Item[]).filter((i) =>
    i.last.includes(RUN),
  );

test('a student asks from a lesson: closed by default, pilot, offline draft sent once, reply on Today in both designs, back to the slide', async ({
  page,
  browser,
}) => {
  test.setTimeout(150_000);
  const base = test.info().project.use.baseURL;
  const admin = await (await browser.newContext({ baseURL: base })).newPage();
  await as(admin, 'demo-admin');
  await as(page, 'demo-student');
  // oldingi ishga tushirishdan qolgan savollar yopiladi (javob sanog'iga aralashmasin)
  await learn(admin, 'pilot');
  const before = (await (await page.request.get('/api/lesson-questions')).json()).items as Item[];
  // 10: shu talaba oldinroq muammo xabari yuborgan bo'lsa (admin-questions.spec), uni bo'lim yopiq paytda ham ko'radi
  const reports = before.filter((i) => i.kind).map((i) => i.ref);
  for (const i of before)
    if (i.status !== 'closed')
      await page.request.post('/api/lesson-questions', { data: { op: 'close', ref: i.ref } });
  await learn(admin, 'off');

  // yopiq: API, to'g'ridan-to'g'ri havola, menyu va dars paneli
  const closed = await page.request.get('/api/lesson-questions');
  if (reports.length) {
    // faqat o'z muammo xabarlari, dars savollari emas
    expect(closed.status()).toBe(200);
    const own = (await closed.json()) as { open: boolean; items: Item[] };
    expect(own.open).toBe(false);
    expect(own.items.map((i) => i.ref).sort()).toEqual([...reports].sort());
  } else {
    expect(closed.status()).toBe(404);
    expect((await closed.json()).code).toBe('MODULE_DISABLED');
  }
  expect(
    (
      await page.request.post('/api/lesson-questions', {
        data: { op: 'ask', lesson: 'm1', text: 'Yopiq bo‘limga savol', rid: 'yopiq' + RUN + 'x' },
      })
    ).status(),
  ).toBe(404);
  await page.goto('/#savollar', { waitUntil: 'domcontentloaded' });
  if (reports.length) await expect(page.locator('.ask-list > li')).toHaveCount(reports.length);
  else await expect(page.getByText('Bu bo‘lim hozircha yoqilmagan')).toBeVisible();
  await expect(page.locator('a[href="#savollar"]')).toHaveCount(0);
  await page.goto('/#lesson/m1', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.native-document > .inner')).toBeVisible();
  await expect(page.locator('.reader-toolbar .ask-button')).toHaveCount(0);

  // administrator: Sayt boshqaruvi → 💬 Dars bo'limlari → sinov guruhi
  await admin.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await admin
    .getByRole('button', { name: /Dars bo‘limlari/ })
    .first()
    .click();
  const card = admin.locator('.learn-admin[data-part="ask"]');
  await card.getByText('Sinov guruhlari').click();
  await card.getByLabel(/Guruhlar/).fill('AP-223');
  await card.getByRole('button', { name: /Saqlash/ }).click();
  await expect(admin.getByText('Saqlandi').first()).toBeVisible();

  // talaba: 3-slaydda «Savol berish» — nima biriktirilishi yuborishdan oldin ko'rinadi
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.native-document > .inner')).toBeVisible();
  const select = page.locator('.reader-controls').getByRole('combobox');
  await expect(select).toBeEnabled();
  await select.selectOption('2');
  await page.locator('.reader-toolbar .ask-button').click();
  const dlg = page.getByRole('dialog', { name: 'O‘qituvchiga savol' });
  const ctx = dlg.getByTestId('ask-context');
  await expect(ctx).toContainText('Tadbirkorlik asoslari');
  await expect(ctx).toContainText('1-mavzu');
  await expect(ctx).toContainText('3-slayd');
  const text = `Bozor hajmini qanday hisoblaymiz? (${RUN})`;
  await dlg.getByLabel('Savolingiz').fill(text);

  // internet uzildi: savol qurilmada qoladi; aloqa tiklanganda o'zi va bir marta yuboriladi
  await page.context().setOffline(true);
  await dlg.getByRole('button', { name: 'Yuborish' }).click();
  await expect(dlg.locator('.ask-note.is-offline')).toBeVisible();
  await dlg.getByRole('button', { name: 'Keyinroq' }).click();
  await page.locator('.reader-toolbar .ask-button').click();
  await expect(dlg.getByLabel('Savolingiz')).toHaveValue(text); // qoralama saqlangan
  await dlg.getByRole('button', { name: 'Keyinroq' }).click();
  await page.context().setOffline(false);
  await expect(page.getByText(/Savolingiz yuborildi/).first()).toBeVisible();
  await expect.poll(async () => (await mine(page)).length).toBe(1);
  // o'sha qoralama yana yuborilsa ham — o'sha murojaat (ikkinchisi ochilmaydi)
  const [q] = await mine(page);
  expect(q).toMatchObject({ status: 'sent', topic: 1, slide: 2 });

  // o'qituvchi (unga yo'naltirilmagan) va boshqalar ko'ra olmaydi
  const teacher = await (await browser.newContext({ baseURL: base })).newPage();
  await as(teacher, 'demo-teacher');
  expect(
    (await teacher.request.get('/api/lesson-questions?ref=' + encodeURIComponent(q.ref))).status(),
  ).toBe(404);
  expect(
    (
      await teacher.request.post('/api/lesson-questions', {
        data: { op: 'reply', ref: q.ref, text: 'Begona javob', k: 'begona' + RUN },
      })
    ).status(),
  ).toBe(404);
  await teacher.close();

  // administrator (guruhga o'qituvchi biriktirilmagan — savol xodimlarga keldi) javob beradi
  await admin.goto('/#savollar', { waitUntil: 'domcontentloaded' });
  await expect(admin.getByRole('heading', { name: 'Qatnashchilar savollari' })).toBeVisible();
  await admin.locator('.ask-list a').filter({ hasText: RUN }).click();
  await expect(admin.locator('.ask-thread .ask-head .ask-chip')).toHaveText('Ko‘rib chiqilmoqda');
  await expect(admin.locator('.ask-thread .ask-head')).toContainText('3-slayd');
  await admin.getByLabel('Javobingiz').fill('Mijozlar soni × yillik xarid summasi bilan boshlang.');
  await admin.getByRole('button', { name: 'Javob berish' }).click();
  await expect(admin.locator('.ask-thread .ask-head .ask-chip')).toHaveText('Javob berildi');
  expect((await mine(page))[0]?.status ?? 'answered').toBe('answered');

  // «Bugun»: asl dizaynda eslatma kartasi
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.hb-reminders li.is-on')).toContainText('Savolingizga javob keldi');
  // Daftar dizaynida «Bugungi ishlar» ro'yxatida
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
    const row = page.locator('.dh-tasks li').filter({ hasText: 'Savolingizga javob keldi' });
    await expect(row).toBeVisible();
    await expect(row).toContainText('Savol-javob');
  } finally {
    await page.request.put('/api/skin', { data: { skin: 'asl' } });
    await admin.request.post('/api/skin', {
      data: { mode: 'off', access: 'premium', default: 'asl' },
    });
  }

  // kartani bosish yozishmani ochadi; «Darsga qaytish» — savol berilgan slayd
  await page.reload({ waitUntil: 'domcontentloaded' });
  const reply = page.locator('.hb-reminders li.is-on button');
  await expect(reply).toContainText('Savolingizga javob keldi');
  await page.locator('.hb-reminders').hover(); // sichqoncha ustida — eslatmalar aylanmaydi
  await reply.click();
  await expect(page).toHaveURL(new RegExp('#savollar/' + q.ref.replace(/[~]/g, '.')));
  await expect(page.locator('.ask-msgs li.is-staff')).toContainText('Mijozlar soni');
  await expect(page.locator('.ask-msgs li.is-student')).toContainText(RUN);
  // telefon o'lchamida ham sahifa sig'adi
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByTestId('ask-back-to-lesson').click();
  await expect(page).toHaveURL(/#lesson\/m1\/3$/);
  await expect(page.locator('.native-document')).toHaveAttribute('data-native-index', '2');

  // talaba savolni yopadi
  await page.goto('/#savollar/' + q.ref, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Savolni yopish' }).click();
  await expect(page.locator('.ask-thread .ask-head .ask-chip')).toHaveText('Yopildi');

  await learn(admin, 'off');
  await admin.close();
});
