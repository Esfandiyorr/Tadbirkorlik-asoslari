import { test, expect, type Page } from '@playwright/test';

/* 📢 E'lonlar: qo'ng'iroqcha menyusidagi «E'lonlar» ro'yxati (e'lonlar, takliflar va yaqin jonli test — to'liq matni bilan),
   yangi e'lonning bir martalik katta oynasi va ⚡ jonli test oynasi (boshlanishidan 20 daqiqa oldin). */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
/** Jonli test jadvalini soxtalashtirish: asl bazadagi kahoot/idx o'rniga. */
async function withLive(page: Page, inMinutes: number, type: 'quiz' | 'yz' = 'quiz') {
  const now = Date.now();
  await page.route('**/api/platform?view=news', async (route) => {
    const response = await route.fetch(),
      body = await response.json();
    body.live = {
      d: 'demo-game',
      open: now + (inMinutes - 15) * 60000,
      start: now + inMinutes * 60000,
      end: now + (inMinutes + 15) * 60000,
      type,
      nq: 12,
      qsec: 15,
    };
    await route.fulfill({ response, json: body });
  });
}

/** Qo'ng'iroqcha → «E'lonlar» ro'yxatini ochish. */
async function openInbox(page: Page) {
  const menu = page.locator('.notification-menu');
  if (!(await menu.isVisible()))
    await page.getByRole('button', { name: 'Bildirishnomalar' }).click();
  await menu.locator('.ds-menu-row').click();
  return page.getByRole('dialog', { name: /E’LONLAR/ });
}
/** «Sayt boshqaruvi»ning kerakli bo'limini to'g'ridan-to'g'ri ochish. */
async function adminSection(page: Page, section: 'news' | 'promo') {
  await page.goto('/#admin', { waitUntil: 'domcontentloaded' });
  await page.evaluate((s) => {
    sessionStorage.setItem('sq-bo-section', s);
    sessionStorage.setItem('sq-staff-tab', 'site');
  }, section);
  await page.reload({ waitUntil: 'domcontentloaded' });
  const panel = page.locator(section === 'news' ? '.news-manage' : '.promo-manage');
  await expect(panel).toBeVisible();
  return panel;
}
async function newPage(
  browser: import('@playwright/test').Browser,
  id: string,
  viewport?: { width: number; height: number },
) {
  const p = await (
    await browser.newContext({
      baseURL: test.info().project.use.baseURL,
      ...(viewport ? { viewport } : {}),
    })
  ).newPage();
  await as(p, id);
  await p.goto('/#home', { waitUntil: 'domcontentloaded' });
  return p;
}

test('the administrator posts announcements and students read them in the bell menu', async ({
  page,
  browser,
}) => {
  await as(page, 'demo-admin');
  const panel = await adminSection(page, 'news');
  const long =
    'Hurmatli talabalar! ' +
    'Seshanba kuni soat 14:00 da 7-mavzu bo‘yicha amaliy mashg‘ulot bo‘ladi. '.repeat(6) +
    '\nOxirgi qator: biznes-model kanvasini olib keling.';
  for (const [h, t] of [
    ['Muhim e’lon', long],
    ['', 'Reytingda 1–10-o‘ringa chiqing va avatar tanlang'],
  ]) {
    if (h) await panel.getByLabel('Sarlavha').fill(h);
    await panel.getByLabel('E’lon matni').fill(t);
    // bu e'lonlar faqat ro'yxatda (katta oynasiz)
    await panel.getByRole('checkbox', { name: /katta oynada ko‘rsatish/ }).uncheck();
    await panel.getByRole('button', { name: /E’lon joylash/ }).click();
    await expect(panel.locator('.news-admin-list')).toContainText(t.slice(0, 30));
  }

  const s = await newPage(browser, 'demo-student');
  // yangi e'lon bor — qo'ng'iroqchada belgi; yon menyuda e'lonlar qutisi yo'q
  await expect(s.locator('.ds-bell .ds-dot')).toBeVisible();
  await expect(s.locator('.sidebar')).not.toContainText('Muhim e’lon');
  await s.getByRole('button', { name: 'Bildirishnomalar' }).click();
  const row = s.locator('.notification-menu .ds-menu-row');
  await expect(row).toContainText('E’lonlar');
  await expect(row.locator('em.is-new')).toHaveText('2');
  const list = await openInbox(s);
  // uzun e'lon ham to'liq matni bilan
  await expect(list.getByRole('heading', { name: 'Muhim e’lon' })).toBeVisible();
  await expect(list).toContainText('Oxirgi qator: biznes-model kanvasini olib keling.');
  await expect(list).toContainText('Reytingda 1–10-o‘ringa chiqing');
  await expect(list.locator('.news-list-item.is-new')).toHaveCount(2);
  // ro'yxat ichida bosish uni yopmaydi; Esc yopadi
  await list.getByRole('heading', { name: 'Muhim e’lon' }).click();
  await expect(list).toBeVisible();
  await s.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  // ko'rilgach — umumiy soni (yangi emas), qo'ng'iroqchadagi belgi yo'qoladi; sahifa yangilansa ham
  await expect(s.locator('.ds-bell .ds-dot')).toHaveCount(0);
  await s.reload({ waitUntil: 'domcontentloaded' });
  await s.getByRole('button', { name: 'Bildirishnomalar' }).click();
  await expect(row.locator('em')).toHaveText('2');
  await expect(row.locator('em.is-new')).toHaveCount(0);
  // tashqariga bosilsa ro'yxat yopiladi
  const again = await openInbox(s);
  await s.mouse.click(5, 400);
  await expect(again).toHaveCount(0);
  await s.context().close();

  // Tozalash: e'lonlarni o'chirish.
  for (let i = 0; i < 2; i++) {
    await panel
      .getByRole('button', { name: /O‘chirish/ })
      .first()
      .click();
    await expect(panel.locator('.news-admin-list li:not(.muted)')).toHaveCount(1 - i);
  }
});

test('a new announcement opens big for everyone until they press “Read”', async ({
  page,
  browser,
}) => {
  await as(page, 'demo-admin');
  const panel = await adminSection(page, 'news');
  await expect(panel.getByRole('checkbox', { name: /katta oynada ko‘rsatish/ })).toBeChecked();
  await panel.getByLabel('Sarlavha').fill('Dars ko‘chirildi');
  await panel
    .getByLabel('E’lon matni')
    .fill('Seshanba kungi dars chorshanba 10:00 ga ko‘chirildi.');
  await panel.getByRole('button', { name: /E’lon joylash/ }).click();
  await expect(panel.locator('.news-admin-list')).toContainText('📣');
  // e'lonni yozgan administratorga katta oyna chiqmaydi
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(await openInbox(page)).toContainText('Dars ko‘chirildi');
  await page.keyboard.press('Escape');
  await expect(page.locator('.news-pop')).toHaveCount(0);

  const open = async (id: string) => {
    const p = await (
      await browser.newContext({ baseURL: test.info().project.use.baseURL })
    ).newPage();
    await as(p, id);
    await p.goto('/#home', { waitUntil: 'domcontentloaded' });
    return p;
  };
  const student = await open('demo-student');
  const pop = student.getByRole('dialog', { name: 'Dars ko‘chirildi' });
  await expect(pop).toBeVisible();
  await expect(pop).toContainText('YANGI E’LON');
  await expect(pop).toContainText('chorshanba 10:00');
  await expect(pop.getByRole('button', { name: /O‘qildi/ })).toBeFocused();
  // «×» — keyinroq: hozir yopiladi, keyingi kirishda yana chiqadi
  await pop.getByRole('button', { name: 'Keyinroq o‘qiyman' }).click();
  await expect(pop).toHaveCount(0);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(pop).toBeVisible();
  // «O'qildi» — boshqa chiqmaydi, e'lon ro'yxatda qoladi (boshqa qurilmada ham)
  await pop.getByRole('button', { name: /O‘qildi/ }).click();
  await expect(pop).toHaveCount(0);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(await openInbox(student)).toContainText('Dars ko‘chirildi');
  await expect(student.locator('.news-pop')).toHaveCount(0);
  await student.context().close();
  const again = await open('demo-student');
  await expect(again.locator('.news-pop')).toHaveCount(0);
  await expect(await openInbox(again)).toContainText('Dars ko‘chirildi');
  await again.context().close();
  // boshqa foydalanuvchiga hali chiqadi
  const teacher = await open('demo-teacher');
  await expect(teacher.getByRole('dialog', { name: 'Dars ko‘chirildi' })).toBeVisible();
  await teacher.context().close();

  // Tozalash: «Sayt boshqaruvi» oxirgi ochilgan bo'limni eslab qoladi — e'lonlar bo'limi darhol ochiladi.
  await page.goto('/#admin', { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(panel).toBeVisible();
  await panel
    .getByRole('button', { name: /O‘chirish/ })
    .first()
    .click();
  await expect(panel.locator('.news-admin-list li:not(.muted)')).toHaveCount(0);
});

test('students see a small live quiz card twenty minutes before the start and may close it', async ({
  page,
}) => {
  await as(page, 'demo-student');
  await withLive(page, 10);
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  // 📣 Avval — tuzilgan o'yin haqida bir martalik katta e'lon (vaqti, savollar soni, kirish tugmasi).
  const big = page.getByRole('dialog', { name: /Jonli test — bugun/ });
  await expect(big).toContainText('JONLI TEST');
  await expect(big).toContainText('12 ta savol');
  await expect(big.getByRole('button', { name: /O‘yinga kirish/ })).toBeVisible();
  await big.getByRole('button', { name: 'Tushunarli' }).click();
  await expect(big).toBeHidden();
  const card = page.getByRole('dialog', { name: 'Jonli test bor!' });
  await expect(card).toContainText('Lobbi ochiq');
  await expect(card).toContainText('12 ta savol');
  await expect(card.locator('.kh-pop-meta b')).toHaveText(/⏱ (09|10):\d\d/);
  // Kichik kartochka: ekranni to'sib qo'ymaydi, sahifa ishlatiladi.
  const box = (await card.boundingBox())!;
  expect(box.width).toBeLessThan(400);
  await expect(card).toBeInViewport();
  await expect(page.locator('.ds-home-head h1')).toBeInViewport();
  await card.getByRole('button', { name: /O‘yinga kirish/ }).click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#arena/play/live');
  await expect(card).toBeHidden();
  await page.goto('/#ranking', { waitUntil: 'domcontentloaded' });
  await expect(card).toBeVisible();
  // Talaba qatnashmasligi mumkin: yopilgani qayta yuklanganda ham saqlanadi.
  await card.getByRole('button', { name: 'Qatnashmayman' }).click();
  await expect(card).toBeHidden();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(card).toBeHidden();
  await expect(big).toHaveCount(0); // katta e'lon — faqat bir marta
  // Fikrini o'zgartirsa — qo'ng'iroqchadagi «E'lonlar» ro'yxatidan kiradi.
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await (
    await openInbox(page)
  )
    .locator('.news-list-item.is-live')
    .getByRole('link', { name: /O‘yinga kirish/ })
    .click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#arena/play/live');
});

test('teachers close the card too, and a later game only shows its time', async ({ page }) => {
  await as(page, 'demo-teacher');
  await withLive(page, 15, 'yz');
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  // o'qituvchiga ham bir martalik katta e'lon («×» bilan yopilsa ham ko'rilgan hisoblanadi)
  const big = page.getByRole('dialog', { name: /Yozuv marafoni — bugun/ });
  await expect(big).toContainText('YOZUV MARAFONI');
  await big.getByRole('button', { name: 'Yopish' }).click();
  await expect(big).toBeHidden();
  const card = page.getByRole('dialog', { name: 'Yozuv marafoni bor!' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Yopish' }).click();
  await expect(card).toBeHidden();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(card).toBeHidden();
  await expect(big).toHaveCount(0);

  const later = await page.context().newPage();
  await as(later, 'demo-student');
  await withLive(later, 120);
  await later.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(later.locator('.kh-pop')).toHaveCount(0);
  // 2 soatdan keyingi o'yin ham tuzilgan zahoti katta e'londa chiqadi (kichik kartochka — 20 daqiqa qolganda)
  // (kechqurun 2 soatdan keyingi o'yin ertangi kunga o'tadi)
  const bigLater = later.getByRole('dialog', { name: /Jonli test — (bugun|ertaga)/ });
  await expect(bigLater).toContainText('Boshlanishiga');
  await expect(bigLater.getByRole('button', { name: /O‘yinga kirish/ })).toHaveCount(0);
});

test('the administrator posts offers and students see them in the announcements list', async ({
  page,
  browser,
}) => {
  // Bo'sh bo'lsa talaba hech narsa ko'rmaydi: yon menyuda e'lon yoki reklama qutilari yo'q.
  const s1 = await newPage(browser, 'demo-student');
  await expect(s1.locator('.ds-home-head h1')).toBeVisible();
  await expect(s1.locator('.sidebar .premium-side, .sidebar-news, .sidebar-promo')).toHaveCount(0);
  await s1.getByRole('button', { name: 'Bildirishnomalar' }).click();
  await expect(s1.locator('.notification-menu .ds-menu-row')).toHaveCount(0);
  await s1.context().close();

  // Administrator: Sayt boshqaruvi → «Reklama e'lonlari».
  await as(page, 'demo-admin');
  const panel = await adminSection(page, 'promo');
  await panel.getByRole('radio', { name: /Grant dasturi/ }).click();
  await panel.getByLabel('Sarlavha').fill('Yoshlar grant dasturi');
  await panel
    .getByLabel('Matn', { exact: true })
    .fill('Startaplar uchun 50 mln so‘mgacha grant. Ariza 1-dekabrgacha.');
  await panel.getByLabel('Havola').fill('https://example.uz/grant');
  await panel.getByLabel('Tugma yozuvi').fill('Ariza topshirish');
  await panel.getByLabel('Rasm', { exact: true }).setInputFiles('public/terdu-logo.png');
  // Ko'rinishi: joylashdan oldin qanday chiqishi.
  const preview = panel.locator('.promo-preview');
  await expect(preview).toContainText('Yoshlar grant dasturi');
  await expect(preview.locator('img.promo-img')).toBeVisible();
  await panel.getByRole('button', { name: /E’lonni joylash/ }).click();
  await expect(panel.locator('.promo-admin-list')).toContainText('Yoshlar grant dasturi');
  await expect(panel.locator('.promo-admin-list img')).toHaveAttribute(
    'src',
    /^\/api\/site\/img\/pr-/,
  );
  await panel.getByRole('radio', { name: /Kurs/ }).click();
  await panel.getByLabel('Sarlavha').fill('Excel bo‘yicha bepul kurs');
  await panel.getByLabel('Havola').fill('#courses');
  // 📣 «katta oynada» belgisi odatda yoqilgan — bu taklif uchun o'chiriladi (faqat ro'yxatda turadi)
  const pop = panel.getByRole('checkbox', { name: /bir marta katta oynada/ });
  await expect(pop).toBeChecked();
  await pop.uncheck();
  await panel.getByRole('button', { name: /E’lonni joylash/ }).click();
  await expect(panel.locator('.promo-admin-list li')).toHaveCount(2);
  // joylagan administratorning o'ziga katta oyna chiqmaydi
  await expect(page.locator('.news-pop')).toHaveCount(0);

  // Talabaga grant taklifi saytga kirganda bir marta katta oynada chiqadi: rasm, matn va tugma bilan.
  const s2 = await newPage(browser, 'demo-student');
  const big = s2.getByRole('dialog', { name: 'Yoshlar grant dasturi' });
  await expect(big).toBeVisible();
  await expect(big).toContainText('YANGI TAKLIF · Grant dasturi');
  await expect(big.locator('img.news-pop-img')).toBeVisible();
  await expect(big.getByRole('link', { name: /Ariza topshirish/ })).toHaveAttribute(
    'href',
    'https://example.uz/grant',
  );
  // «×» bilan yopilsa ham — boshqa chiqmaydi (kurs taklifi esa katta oynaga umuman chiqmaydi)
  await big.getByRole('button', { name: 'Yopish' }).click();
  await expect(s2.locator('.news-pop')).toHaveCount(0);
  await s2.reload({ waitUntil: 'domcontentloaded' });
  await expect(s2.locator('.ds-home-head h1')).toBeVisible();
  await s2.waitForTimeout(1500);
  await expect(s2.locator('.news-pop')).toHaveCount(0);

  // Ikkala taklif «E'lonlar» ro'yxatida: rasm, to'liq matn va tugma bilan.
  const list = await openInbox(s2);
  const offers = list.locator('.news-list-item.is-promo');
  await expect(offers).toHaveCount(2);
  const grant = offers.filter({ hasText: 'Yoshlar grant dasturi' });
  await expect(grant.locator('.news-list-kind')).toContainText('Grant dasturi');
  await expect(grant).toContainText(
    'Startaplar uchun 50 mln so‘mgacha grant. Ariza 1-dekabrgacha.',
  );
  const cta = grant.getByRole('link', { name: /Ariza topshirish/ });
  await expect(cta).toHaveAttribute('href', 'https://example.uz/grant');
  await expect(cta).toHaveAttribute('target', '_blank');
  const img = grant.locator('img.news-reader-img');
  await expect(img).toHaveAttribute('src', /^\/api\/site\/img\/pr-[a-z0-9-]+\?v=/);
  expect(
    (await s2.request.get((await img.getAttribute('src'))!)).headers()['content-type'],
  ).toMatch(/^image\//);
  const course = offers.filter({ hasText: 'Excel bo‘yicha bepul kurs' });
  await course.getByRole('link', { name: /Batafsil/ }).click();
  await expect(list).toHaveCount(0);
  await expect.poll(() => new URL(s2.url()).hash).toBe('#courses');
  await s2.context().close();

  // Tozalash.
  for (let i = 0; i < 2; i++) {
    await panel
      .getByRole('button', { name: /O‘chirish/ })
      .first()
      .click();
    await expect(panel.locator('.promo-admin-list li:not(.muted)')).toHaveCount(1 - i);
  }
});

test('on phones the announcements list opens under the bell and fits the screen', async ({
  page,
  browser,
}) => {
  await as(page, 'demo-admin');
  const panel = await adminSection(page, 'news');
  await panel.getByLabel('Sarlavha').fill('1-ma’ruza topshirig‘i');
  await panel
    .getByLabel('E’lon matni')
    .fill('Topshiriqlar baholandi. Baho qo‘yilmagan bo‘lsa, dushanba 9:00 da 321-xonaga keling.');
  await panel.getByRole('checkbox', { name: /katta oynada ko‘rsatish/ }).uncheck();
  await panel.getByRole('button', { name: /E’lon joylash/ }).click();
  await expect(panel.locator('.news-admin-list')).toContainText('1-ma’ruza topshirig‘i');
  // taklif (reklama e'loni) ham shu ro'yxatga qo'shiladi
  const promoId = await page.evaluate(async () => {
    const r = await fetch('/api/platform', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'promo',
        input: { op: 'add', kind: 'grant', h: 'Yoshlar grant dasturi', t: '50 mln so‘mgacha.' },
      }),
    });
    return (await r.json()).id as string;
  });

  const phone = await newPage(browser, 'demo-student', { width: 390, height: 844 });
  // grant taklifi bir marta katta oynada — yopiladi
  const big = phone.getByRole('dialog', { name: 'Yoshlar grant dasturi' });
  await big.getByRole('button', { name: 'Yopish' }).click();
  await expect(phone.locator('.ds-bell .ds-dot')).toBeVisible();
  await phone.getByRole('button', { name: 'Bildirishnomalar' }).click();
  await expect(phone.locator('.notification-menu .ds-menu-row em')).toHaveText(/^[12]$/);
  const list = await openInbox(phone);
  await expect(list).toContainText('dushanba 9:00 da 321-xonaga keling');
  await expect(list.locator('.news-list-item.is-promo')).toContainText('Yoshlar grant dasturi');
  // ro'yxat ekranga sig'adi: sarlavha ostida, pastki menyudan yuqorida yoki ustida, gorizontal siljishsiz
  const box = (await list.boundingBox())!;
  const header = (await phone.locator('.ds-header').boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await phone.keyboard.press('Escape');
  await expect(list).toHaveCount(0);
  await expect(phone.locator('.ds-bell .ds-dot')).toHaveCount(0);
  await phone.context().close();

  await panel
    .getByRole('button', { name: /O‘chirish/ })
    .first()
    .click();
  await expect(panel.locator('.news-admin-list li:not(.muted)')).toHaveCount(0);
  await page.evaluate(async (id) => {
    await fetch('/api/platform', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'promo', input: { op: 'remove', id } }),
    });
  }, promoId);
});
