import { test, expect, type Locator, type Page } from '@playwright/test';

/* 🎯 Yakuniy testga tayyorgarlik (08 dan hamma uchun bepul): administrator savollarni yuklaydi va ba'zisini «faqat
   imtihon uchun» belgilaydi → talaba mashq qiladi (javob darhol tekshiriladi) → yakuniy sinov (javoblar serverda ham
   saqlanadi, sahifa yangilansa vaqt qaytadan boshlanmaydi) → 60 % va undan ko'p — QR-kodli sertifikat. 💎 Premium:
   istalgan summa + chek skrinshoti, administrator 1 oy yoki 1 yilga ochadi, obunachi profil bezagini tanlaydi. */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
const exam = (page: Page, scope: 'me' | 'admin', input: unknown) =>
  page.request.post('/api/exam', { data: { scope, input } });
const svc = (page: Page, scope: 'me' | 'admin', input: unknown) =>
  page.request.post('/api/services', { data: { scope, input } });
/** Har ishga tushirishda yangi savol matni (kalitlari ham yangi) — oldingi natijalar aralashmasin. */
const RUN = Date.now().toString(36).slice(-4);
/** n ta savol (to'g'ri javob — B). */
const block = (topic: number, n: number) =>
  Array.from(
    { length: n },
    (_, i) =>
      `${i + 1}. ${topic}-mavzu, ${i + 1}-savol (${RUN})?\nA) Yo‘q\n*B) Ha, to‘g‘ri\nC) Bilmayman`,
  ).join('\n\n');
/** 1×1 PNG — to'lov cheki skrinshoti o'rnida */
const RECEIPT = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
/** Sodda to'lov formasi: summa → chek skrinshoti → «Chekni yuborish». */
async function payForm(box: Locator, amount: string, note = '') {
  const send = box.getByRole('button', { name: /Chekni yuborish/ });
  await expect(send).toBeDisabled();
  await box.getByLabel(/Qancha to‘ladingiz/).fill(amount);
  await box
    .locator('.receipt-pick input[type="file"]')
    .setInputFiles({ name: 'chek.png', mimeType: 'image/png', buffer: RECEIPT });
  await expect(box.locator('.receipt-drop img')).toBeVisible();
  if (note) await box.getByLabel('Izoh').fill(note);
  await send.click();
}
async function reset(page: Page) {
  for (let t = 1; t <= 15; t++) await exam(page, 'admin', { op: 'clear', topic: 'm' + t });
  const ex = await (await page.request.get('/api/exam?admin=1')).json();
  for (const b of ex.buyers as { uid: string }[])
    await exam(page, 'admin', { op: 'revoke', uid: b.uid });
  const v = await (await page.request.get('/api/services?admin=1')).json();
  for (const o of v.orders as { uk: string; id: string }[])
    await svc(page, 'admin', { op: 'remove', uk: o.uk, id: o.id });
}
test('final exam prep is free: upload questions, mark one exam-only, practise, resume the final after a reload, pass and get a certificate', async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);
  await as(page, 'demo-admin');
  await reset(page);
  const student = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(student, 'demo-student');

  // savollar hali yo'q: bo'lim ochiq (bepul), sotib olish yo'q
  await student.goto('/#course/tad-asoslari/exam', { waitUntil: 'domcontentloaded' });
  await expect(student.getByRole('tab', { name: 'Yakuniy test' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(student.locator('.ex-soon-box')).toContainText('Testlar tez orada yuklanadi');
  await expect(student.locator('.ex-locked')).toHaveCount(0);
  await expect(student.getByRole('button', { name: /Chekni yuborish/ })).toHaveCount(0);

  // administrator: Sayt boshqaruvi → 🎯 Yakuniy test savollari — matnni qo'yib saqlaydi
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await page
    .getByRole('button', { name: /Yakuniy test savollari/ })
    .first()
    .click();
  await expect(page.locator('.exa')).toContainText('hamma uchun bepul');
  const box = page.locator('.exa-topic');
  await expect(box).toContainText('1. ');
  await box.getByRole('textbox').fill(block(1, 3) + '\n\n4. Javobsiz savol?\nA) bir\nB) ikki');
  await expect(page.locator('.exa-parse')).toContainText('O‘qildi: 3 ta savol');
  await expect(page.locator('.exa-parse')).toContainText('4-savol');
  await box.getByRole('button', { name: /Saqlash/ }).click();
  await expect(page.getByText(/Saqlandi: 3 ta yangi/)).toBeVisible();
  await expect(page.locator('.exa-topics button').first()).toContainText('3');
  // 1-savol «faqat imtihon uchun»: mashqqa chiqmaydi
  await box.getByRole('button', { name: /Savollarni ko‘rish/ }).click();
  // katakcha server javobidan keyin belgilanadi (holat serverdan keladi)
  await page.locator('.exa-list > li').first().getByLabel('Faqat imtihon uchun').click();
  await expect(page.locator('.exa-list > li.is-exam')).toHaveCount(1);
  await expect(box.locator('h3')).toContainText('faqat imtihon: 1');
  const upload = async (t: number, n: number) =>
    expect(
      (
        await exam(page, 'admin', {
          op: 'import',
          topic: 'm' + t,
          text: block(t, n),
          replace: true,
        })
      ).ok(),
    ).toBe(true);
  for (const t of [2, 3]) await upload(t, 3);

  // mehmon: nimalar borligi va «bepul — kiring»
  const guest = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await guest.goto('/#course/tad-asoslari/exam', { waitUntil: 'domcontentloaded' });
  await expect(guest.locator('.ex-locked .ex-free')).toContainText('bepul');
  await expect(guest.locator('.ex-locked').getByRole('button', { name: 'Kirish' })).toBeVisible();
  await expect(guest.getByRole('button', { name: /Chekni yuborish/ })).toHaveCount(0);

  // talaba: to'lovsiz ochiq — 1-mavzu bo'yicha mashq (faqat imtihon savolisiz: 2 ta)
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.ex-tiles')).toContainText('0/8');
  // 19: savollar to'liq emas — sertifikat haqida oldindan aytiladi
  await expect(student.locator('.ex-partial')).toContainText('savollar to‘liq bo‘lgach');
  const topics = student.locator('.ex-topics li');
  await expect(topics).toHaveCount(15);
  await expect(topics.first()).toContainText('2 ta savol');
  await topics.first().getByRole('button', { name: 'Mashq' }).click();
  const run = student.locator('.ex-run');
  await expect(run.locator('legend')).toContainText('1-mavzu');
  await expect(run.locator('legend')).not.toContainText('1-savol');
  await run.getByRole('button', { name: /Yo‘q/ }).click();
  await expect(run.locator('.ex-feedback')).toContainText('To‘g‘ri javob: B) Ha, to‘g‘ri');
  await run.getByRole('button', { name: /Keyingi/ }).click();
  await expect(run.locator('legend')).not.toContainText('1-savol');
  await run.getByRole('button', { name: /Ha, to‘g‘ri/ }).click();
  await expect(run.locator('.ex-feedback')).toContainText('To‘g‘ri!');
  await run.getByRole('button', { name: /Chiqish/ }).click();
  await expect(student.locator('.ex-tiles')).toContainText('2/8');
  await expect(student.getByRole('button', { name: /Xatolar ustida ishlash/ })).toContainText(
    '1 ta savol',
  );

  // hamma mavzuga savol yuklandi: endi sertifikat beriladi
  for (let t = 4; t <= 15; t++) await upload(t, 3);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.ex-actions')).toBeVisible();
  await expect(student.locator('.ex-partial')).toHaveCount(0);

  // yakuniy sinov: 45 savol (faqat imtihon savoli ham), javoblar serverda ham saqlanadi
  student.once('dialog', (d) => void d.accept());
  await student.getByRole('button', { name: /Yakuniy sinov/ }).click();
  const final = student.locator('.ex-run.is-final');
  await expect(final.locator('.ex-timer')).toContainText(/(59|60):\d\d/);
  await expect(final.locator('fieldset')).toHaveCount(45);
  await expect(final.locator('legend').filter({ hasText: /(^|\D)1-mavzu, 1-savol/ })).toHaveCount(
    1,
  );
  const qs = await final.locator('fieldset').all();
  for (const q of qs.slice(0, 4)) await q.getByRole('button', { name: /Ha, to‘g‘ri/ }).click();
  await expect(final.locator('.ex-run-head')).toContainText('4/45');
  await expect(final.locator('[data-server]')).toContainText('serverda ham');
  // qurilma xotirasi tozalanib sahifa yangilansa ham — o'sha sinov, vaqt qaytadan boshlanmaydi, 4 javob serverdan
  await student.evaluate(() => {
    for (const k of Object.keys(localStorage))
      if (k.startsWith('sq-exam-')) localStorage.removeItem(k);
  });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(final.locator('.ex-run-head')).toContainText('4/45');
  await expect(final.locator('.ex-timer')).toContainText(/(59|60):\d\d/);
  for (const q of await final.locator('fieldset').all())
    await q.getByRole('button', { name: /Ha, to‘g‘ri/ }).click();
  await expect(final.locator('.ex-run-head')).toContainText('45/45');
  const finishing = student.waitForRequest(
    (r) =>
      r.url().endsWith('/api/exam') &&
      r.method() === 'POST' &&
      (r.postData() || '').includes('"finish"'),
  );
  await final.getByRole('button', { name: /Topshirish/ }).click();
  const done = student.locator('.ex-done');
  await expect(done).toContainText('45/45 · 100 %');
  await expect(done).toContainText('sertifikat oldingiz');
  // 08: o'sha topshirish qayta yuborilsa (javob kelmay qolib yana bosilgan) — natija va sertifikat bitta
  const runsNow = async () =>
    ((await (await student.request.get('/api/exam')).json()) as { runs: unknown[] }).runs.length;
  const before = await runsNow();
  const resent = await student.request.post('/api/exam', {
    data: (await finishing).postDataJSON(),
  });
  expect(resent.ok()).toBe(true);
  const repeat = (await resent.json()) as { again?: boolean; cert?: string; score: number };
  expect(repeat).toMatchObject({ again: true, score: 45, passed: true });
  expect(await runsNow()).toBe(before);
  await done.getByRole('button', { name: /Sertifikatni ko‘rish/ }).click();
  await expect.poll(() => new URL(student.url()).hash).toBe('#sertifikat/' + repeat.cert);
  const cert = student.locator('.cert');
  await expect(cert).toContainText('SERTIFIKAT');
  await expect(cert).toContainText(
    '«Tadbirkorlik asoslari» fanidan yakuniy testni muvaffaqiyatli topshirgani uchun berildi.',
  );
  // 19: ball va guruh chop etiladigan nusxaga faqat egasi tanlasa tushadi
  await expect(cert).not.toContainText('45 / 45');
  await student.getByLabel('Ball va guruhni ham yozish').check();
  await expect(cert).toContainText('45 / 45');
  await expect(cert.locator('.cert-qr svg')).toBeVisible();
  // QR-kod olib keladigan sahifa mehmonga ham ochiladi
  const url = student.url();
  await guest.goto(url, { waitUntil: 'domcontentloaded' });
  await expect(guest.locator('.cert-valid')).toContainText('Sertifikat haqiqiy');
  // mehmon faqat ism, kurs, sana va holatni ko'radi
  const facts = guest.locator('.cert-facts');
  await expect(facts.locator('dt')).toHaveText(['Ism', 'Kurs', 'Berilgan sana', 'Holati']);
  await expect(facts).toContainText('Amalda');
  await expect(guest.locator('.cert')).toHaveCount(0);
  await expect(guest.getByRole('button', { name: /Chop etish/ })).toHaveCount(0);

  // administrator sababi bilan bekor qiladi: QR endi «haqiqiy» demaydi, egasi sababini ko'radi
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('.exa-certs summary').click();
  await page
    .locator('.exa-certs')
    .getByLabel(/Sertifikat raqami/)
    .fill(repeat.cert!);
  await page.locator('.exa-certs').getByRole('button', { name: 'Bekor qilish…' }).click();
  await page
    .locator('.exa-certs')
    .getByLabel(/Sababi/)
    .fill('Sinov uchun bekor qilindi');
  await page
    .locator('.exa-certs')
    .getByRole('button', { name: 'Bekor qilish', exact: true })
    .click();
  await expect(page.locator('.exa-certs')).toContainText('bekor qilingan');
  await guest.reload({ waitUntil: 'domcontentloaded' });
  await expect(guest.locator('.cert-valid')).toContainText('Sertifikat bekor qilingan');
  await expect(facts).toContainText('Bekor qilingan:');
  await expect(guest.getByText('Sertifikat haqiqiy')).toHaveCount(0);
  await expect(guest.getByText('Sinov uchun bekor qilindi')).toHaveCount(0);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.cert-facts')).toContainText('Sinov uchun bekor qilindi');
  await expect(student.getByRole('button', { name: /Chop etish/ })).toHaveCount(0);
  await guest.goto('/#sertifikat/TA-NOPE-0000', { waitUntil: 'domcontentloaded' });
  await expect(guest.getByText('Sertifikat topilmadi')).toBeVisible();
  await guest.context().close();

  // telefon kengligida sig'adi
  await student.setViewportSize({ width: 380, height: 760 });
  await student.goto('/#course/tad-asoslari/exam', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.ex-actions')).toBeVisible();
  expect(await student.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    381,
  );
  await student.context().close();
  await reset(page);
});

test('Premium: a student submits payment, the administrator approves it, and the student uses Premium perks', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await as(page, 'demo-admin');
  await reset(page);
  await exam(page, 'admin', { op: 'import', topic: 'm1', text: block(1, 2), replace: true });
  const student = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(student, 'demo-student');
  // 💳 administrator karta va narxlarni yozgan
  const premiumAct = (input: Record<string, unknown>) =>
    page.request.post('/api/platform', { data: { action: 'premiumAdmin', input } });
  /** tekshirilmagan to'lovlarni rad etish — sinov shu serverda qayta ishga tushirilsa ham toza boshlanadi */
  const rejectFresh = async () => {
    const pm = await (await page.request.get('/api/platform?view=premiumAdmin')).json();
    for (const c of (pm.fresh || []) as { uid: string; id: string }[])
      await premiumAct({ op: 'reject', uid: c.uid, id: c.id });
  };
  await rejectFresh();
  expect(
    (
      await premiumAct({
        op: 'info',
        card: '8600 1234 5678 9012',
        holder: 'I. Sayfiddinov',
        how: 'Click yoki Payme orqali',
      })
    ).ok(),
  ).toBe(true);
  // obunasi yo'q: chap menyu pastida doimiy «Obuna bo'ling» kartasi — nimalar ochilishi bilan
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  const slide = student.locator('.sidebar .premium-side');
  await expect(slide).toContainText('Obuna bo‘ling');
  await expect(slide).toContainText('quyidagi xizmatlardan foydalaning');
  await expect(slide.locator('.premium-perks li')).toHaveCount(5);
  await expect(student.locator('.premium-side.is-home')).toBeHidden();
  await slide.getByRole('button', { name: /Obuna bo‘lish/ }).click();
  await expect(student.getByRole('dialog')).toContainText('Profil bezagi');
  await student.keyboard.press('Escape');
  // profilda ham: obuna bo'lganlarga nimalar ochiladi
  await student.goto('/#profile', { waitUntil: 'domcontentloaded' });
  const card = student.locator('.premium-card');
  const profileMark = student
    .locator('.profile-hero-id')
    .getByRole('img', { name: 'Faol Premium obuna' });
  await expect(card).toContainText('Obuna bo‘lganlarga quyidagilar ochiladi');
  await expect(profileMark).toHaveCount(0);
  await expect(card).toContainText('Profil bezagi');
  await card.getByRole('button', { name: /Obuna bo‘lish/ }).click();
  const offer = student.getByRole('dialog');
  await expect(offer).toContainText('Kutubxonadagi 💎');
  await expect(offer).not.toContainText('chegirma');
  const plans = offer.locator('.premium-plans');
  // 1) muddat (1 oy / 1 yil) va karta (nusxalash tugmasi bilan); narx ixtiyoriy
  await expect(plans.locator('.ps-card')).toContainText('8600 1234 5678 9012');
  await expect(plans.locator('.ps-card')).toContainText('I. Sayfiddinov');
  await expect(plans).toContainText('Narx ixtiyoriy');
  await expect(plans.getByRole('radio', { name: '1 oy' })).toHaveAttribute('aria-checked', 'true');
  await plans.getByRole('radio', { name: '1 yil' }).click();
  // 2) «To'lov qildim» → avval chek (katta maydon), keyin summa → «So'rov yuborish»
  await plans.getByRole('button', { name: /To‘lov qildim/ }).click();
  await expect(plans.locator('.ps-chosen')).toContainText('1 yil');
  await expect(plans.getByLabel(/To‘lov qilingan vaqt/)).toHaveCount(0);
  const send = plans.getByRole('button', { name: /So‘rov yuborish/ });
  await expect(send).toBeDisabled();
  await plans.getByLabel(/Qancha to‘ladingiz/).fill('20000');
  await expect(plans.getByLabel(/Qancha to‘ladingiz/)).toHaveValue('20 000');
  await expect(send).toBeDisabled(); // chek yuklanmagan
  await expect(plans).toContainText('Avval chekni yuklang');
  await plans
    .locator('.receipt-drop input[type="file"]')
    .setInputFiles({ name: 'chek.png', mimeType: 'image/png', buffer: RECEIPT });
  await expect(plans.locator('.receipt-drop img')).toBeVisible();
  await expect(plans.locator('.receipt-drop-bar')).toContainText('Chek yuklandi');
  await expect(plans).not.toContainText('Avval chekni yuklang');
  await send.click();
  // 3) to‘lov tekshiruvga yuboriladi
  await expect(student.getByText('💎 To‘lov tekshiruvga yuborildi.')).toBeVisible();
  await expect(plans.getByRole('status')).toContainText('To‘lov tekshiruvda');
  await expect(profileMark).toHaveCount(0);
  // administrator: 💳 To'lovlar — yangi obuna to'lovi, to'lov vaqti bilan: «Tasdiqlash»
  await page.goto('/#admin/payments', { waitUntil: 'domcontentloaded' });
  const fresh = page
    .locator('.payment-review-row')
    .filter({ hasText: 'Madina Ergasheva' })
    .filter({ hasText: 'Obuna' });
  await expect(fresh).toHaveCount(1);
  await expect(fresh).toContainText('20 000');
  await expect(fresh.getByRole('button', { name: /Chekni ko‘rish/ })).toBeVisible();
  await fresh.getByRole('button', { name: /Tasdiqlash/ }).click();
  await expect(fresh).toHaveCount(0);
  // 💎 Obuna sozlamalari: faqat karta va umumiy son (cheklar va obunachilar boshqa joyda)
  await page.getByRole('button', { name: 'Sayt boshqaruvi', exact: true }).click();
  await page.locator('.bo-card-btn').filter({ hasText: 'Obuna sozlamalari' }).click();
  await expect(page.locator('.pa-stats')).toContainText('20 000 so‘m');
  await expect(page.getByText('Qo‘lda obuna berish')).toHaveCount(0);
  // 👥 Foydalanuvchilar bilan ishlash → talaba → 💎 Obuna: boshlangan, qancha to'lagan, muddatni o'zgartirish
  await page
    .getByRole('button', { name: /Obunachilar \(Foydalanuvchilar bilan ishlash\)/ })
    .click();
  await page.getByRole('button', { name: /Foydalanuvchi bilan/ }).click();
  await page.getByLabel('Foydalanuvchini qidirish').fill('Madina');
  await page.locator('.hub-table').getByRole('button', { name: 'Madina Ergasheva' }).click();
  const sub = page
    .locator('.hub-card')
    .filter({ has: page.locator('h4', { hasText: /^💎 Obuna$/ }) });
  await expect(sub).toContainText('gacha');
  await expect(sub).toContainText('boshlangan');
  await expect(sub).toContainText('20 000 so‘m');
  const until = async () =>
    (await sub.locator('.hub-premium > span').first().innerText()).split(' · ')[0];
  const year = await until();
  // ⏳ muddatni o'zgartirish (boshlangan kunidan): 1 yil → 1 oy → yana 1 yil
  const term = sub.getByLabel(/obuna muddati/);
  await term.selectOption('30');
  await sub.getByRole('button', { name: 'Muddatni shunday qilish' }).click();
  await expect.poll(until).not.toBe(year);
  await term.selectOption('365');
  await sub.getByRole('button', { name: 'Muddatni shunday qilish' }).click();
  await expect.poll(until).toBe(year);

  // obunachi: 5 xil bezakdan birini tanlaydi
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(profileMark).toBeVisible();
  // 🏅 belgi ismdan keyin; bosib telefondan o'z rasmini qo'yadi, keyin asl belgiga qaytaradi
  await expect(student.locator('.profile-hero-id h2')).toHaveText(/Madina/);
  expect(
    await student.locator('.profile-hero-id h2').evaluate((h) => h.lastElementChild?.className),
  ).toContain('subscriber-mark');
  await expect(profileMark).toHaveAttribute('src', '/premium-belgi.webp');
  await student.locator('.profile-hero-id .subscriber-mark').click();
  const editor = student.getByRole('dialog', { name: 'Premium belgingiz' });
  await editor
    .locator('input[type="file"]')
    .setInputFiles({ name: 'belgi.png', mimeType: 'image/png', buffer: RECEIPT });
  await editor.getByRole('button', { name: 'Saqlash' }).click();
  await expect(editor).toBeHidden();
  await expect(profileMark).toHaveAttribute('src', /\/api\/site\/img\/pm-[0-9a-f]+\?v=/);
  await student.locator('.profile-hero-id .subscriber-mark').click();
  await editor.getByRole('button', { name: 'Asl belgiga qaytarish' }).click();
  await expect(editor).toBeHidden();
  await expect(profileMark).toHaveAttribute('src', '/premium-belgi.webp');
  const looks = card.getByRole('radio');
  await expect(looks).toHaveCount(12);
  await expect(looks.first()).toHaveAttribute('aria-checked', 'true');
  await card.getByRole('radio', { name: /Olovli/ }).click();
  await expect(card.getByRole('radio', { name: /Olovli/ })).toHaveAttribute('aria-checked', 'true');
  await student.goto('/#course/tad-asoslari/ranking', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.rk-row.me')).toHaveClass(/pm-olov/);
  await expect(student.locator('.rk-row.me .pm-chip')).toHaveText('🔥');
  // obunachiga «Obuna bo'ling» kartasi chiqmaydi
  await student.setViewportSize({ width: 390, height: 844 });
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  const homeMark = student
    .locator('.home-banner h1')
    .getByRole('img', { name: 'Faol Premium obuna' });
  await expect(homeMark).toBeInViewport();
  await expect(student.locator('.premium-side:not(.is-active)')).toHaveCount(0);
  // obunachiga chap menyuda «Premium faol» va «Imkoniyatlarim»: har imkoniyat qayerda ochilishi
  await student.setViewportSize({ width: 1280, height: 860 });
  const active = student.locator('.sidebar .premium-side.is-active');
  await expect(active).toContainText('Premium faol');
  await expect(active).toContainText('gacha');
  await active.getByRole('button', { name: 'Imkoniyatlarim' }).click();
  const perks = student.getByRole('dialog', { name: 'Premium imkoniyatlaringiz' });
  await expect(perks.locator('.premium-perks.is-links li')).toHaveCount(5);
  await expect(perks).toContainText('Profil → 💎 Premium');
  await perks.getByRole('link', { name: /Kutubxonadagi 💎/ }).click();
  await expect(perks).toBeHidden();
  await expect.poll(() => new URL(student.url()).hash).toBe('#library');
  await student.setViewportSize({ width: 390, height: 844 });
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  // ✖ noqonuniy obuna: administrator chiqarib tashlaydi — obuna yopiladi, o'zi qayta obuna bo'la olmaydi
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Foydalanuvchilar bilan ishlash', exact: true }).click();
  await page.getByRole('button', { name: /Foydalanuvchi bilan/ }).click();
  await page.getByLabel('Foydalanuvchini qidirish').fill('Madina');
  await page.locator('.hub-table').getByRole('button', { name: 'Madina Ergasheva' }).click();
  page.once('dialog', (d) => void d.accept());
  await sub.getByRole('button', { name: /Chiqarib tashlash/ }).click();
  await expect(sub).toContainText('chiqarilgan');
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(homeMark).toHaveCount(0);
  await student
    .locator('.premium-side.is-home')
    .getByRole('button', { name: /Obuna bo‘lish/ })
    .click();
  await expect(student.getByRole('dialog')).toContainText('Obunangizni administrator yopgan');
  await student.keyboard.press('Escape');
  // blokdan chiqariladi — endi chek bilan obuna bo'ladi; administrator chekni ko'radi
  await sub.getByRole('button', { name: 'Blokdan chiqarish' }).click();
  await expect(sub).toContainText('Obuna yo‘q');
  await student.reload({ waitUntil: 'domcontentloaded' });
  await student
    .locator('.premium-side.is-home')
    .getByRole('button', { name: /Obuna bo‘lish/ })
    .click();
  const again = student.getByRole('dialog').locator('.premium-plans');
  await again.getByRole('button', { name: /To‘lov qildim/ }).click();
  await again
    .locator('.receipt-pick input[type="file"]')
    .setInputFiles({ name: 'chek.png', mimeType: 'image/png', buffer: RECEIPT });
  await again.getByLabel(/Qancha to‘ladingiz/).fill('5000');
  await again.getByRole('button', { name: /So‘rov yuborish/ }).click();
  await expect(student.getByText('💎 To‘lov tekshiruvga yuborildi.')).toBeVisible();
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: 'Sayt boshqaruvi', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goto('/#admin/payments', { waitUntil: 'domcontentloaded' });
  // «Sayt boshqaruvi» oxirgi bo'limni (To'lovlar) eslab qoladi: manzil almashganda eski sahifadagi ro'yxat bir zum
  // ko'rinib turadi va chek oynasi u bilan birga yo'qoladi — shuning uchun yangi sahifa alohida yuklanadi
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(fresh).toHaveCount(1);
  await expect(fresh).toContainText('5 000');
  await expect(fresh).not.toContainText('To‘langan vaqti');
  await fresh.getByRole('button', { name: /Chekni ko‘rish/ }).click();
  await expect(page.getByRole('dialog').getByRole('img', { name: 'To‘lov cheki' })).toBeVisible();
  await page.keyboard.press('Escape');
  // tozalash: obunani olib tashlash, karta va narxlarni o'chirish
  const me = await (await page.request.get('/api/platform?view=premiumAdmin')).json();
  for (const g of me.grants as { uid: string }[]) await premiumAct({ op: 'revoke', uid: g.uid });
  await rejectFresh();
  await premiumAct({ op: 'info', card: '', holder: '', how: '' });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.hero-avatar:visible')).toBeVisible();
  await expect(homeMark).toHaveCount(0);
  await student.context().close();
  await reset(page);
});

test('the logo assignment is closed: no upload page or grading tab, old links open topic 8', async ({
  page,
}) => {
  await as(page, 'demo-student');
  await page.goto('/#topshiriq/m8', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.native-document')).toContainText('REKLAMA');
  await expect(page.getByRole('button', { name: 'Logotip topshirig‘i' })).toHaveCount(0);
  expect((await page.request.get('/api/task')).status()).toBe(404);
  await as(page, 'demo-admin');
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('button', { name: /Yakuniy test savollari/ }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Logotip topshirig/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Logotiplar/ })).toHaveCount(0);
  await expect(page.getByText('Baholanmagan logotiplar')).toHaveCount(0);
});

test('a fake receipt: the administrator rejects and blocks — paid services are refused, free exam prep stays open', async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await as(page, 'demo-admin');
  await reset(page);
  await exam(page, 'admin', { op: 'import', topic: 'm1', text: block(1, 2), replace: true });
  const student = await (
    await browser.newContext({ baseURL: test.info().project.use.baseURL })
  ).newPage();
  await as(student, 'demo-student');
  // 08 dan yakuniy test bepul — soxta chek Premium buyurtmasida («Buyurtmalarim»)
  expect((await svc(student, 'me', { op: 'buy', product: 'premium' })).ok()).toBe(true);
  expect((await svc(student, 'me', { op: 'buy', product: 'yakuniy-test' })).status()).toBe(410);
  // «Pullik xizmatlar tez orada» oynasi (bo'lim hali ishga tushmagan) shaklni to'smasin
  await student.addInitScript(() => localStorage.setItem('sq-svc-idea', '1'));
  await student.goto('/#services/mine', { waitUntil: 'domcontentloaded' });
  const mine = student.locator('.svc-mine');
  await payForm(mine, '10000');
  await expect(mine.locator('.pb.is-wait')).toBeVisible();
  // administrator: chek soxta (to'lov kelmagan) — rad etib bloklaydi
  await page.goto('/#admin/services', { waitUntil: 'domcontentloaded' });
  await page.locator('.svc-thread').filter({ hasText: 'Premium obuna' }).click();
  const chat = page.locator('.svc-chat');
  page.once('dialog', (d) => void d.accept());
  await chat.getByRole('button', { name: /Soxta chek — bloklash/ }).click();
  await expect(chat.locator('.os-badge')).toContainText('Bekor');
  // talabada: pullik xizmatlar yopiq
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.svc-banned')).toBeVisible();
  // bepul ta'lim (yakuniy testga tayyorgarlik) blokka bog'liq emas
  await student.goto('/#course/tad-asoslari/exam', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.ex-tiles')).toBeVisible();
  await expect(student.locator('.ex-locked')).toHaveCount(0);
  // administrator «To'lov yo'riqnomasi» bo'limida blokdan chiqaradi
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('tab', { name: /To‘lov yo‘riqnomasi/ }).click();
  const bans = page.locator('.svc-bans');
  await expect(bans).toContainText('Premium obuna');
  page.once('dialog', (d) => void d.accept());
  await bans.getByRole('button', { name: 'Blokdan chiqarish' }).click();
  await expect(bans).toHaveCount(0);
  expect((await svc(student, 'me', { op: 'buy', product: 'premium' })).ok()).toBe(true);
  await student.goto('/#services/mine', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.svc-banned')).toHaveCount(0);
  await expect(mine.getByRole('button', { name: /Chekni yuborish/ })).toBeVisible();
  await student.context().close();
  await reset(page);
});
