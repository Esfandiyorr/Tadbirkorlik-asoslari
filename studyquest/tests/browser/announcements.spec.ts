import { test, expect, type Page } from '@playwright/test';
import { fillAnnouncement, openAnnouncements, removeAnnouncement } from './announce-helper';

/* 📢 10-7: e'lon tanlangan guruhga yetib boradi, boshqalarga yo'q; nashrdan oldin ko'rib chiqiladi; «Bugun»da
   ko'rinadi; telefon, qorong'i rejim va tarmoq xatosi. */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}

test('an announcement for one group reaches that group only and shows on their home page', async ({
  page,
  browser,
}) => {
  await as(page, 'demo-admin');
  const panel = await openAnnouncements(page);
  const look = await fillAnnouncement(page, {
    h: 'AP-223 uchun seminar',
    t: 'Seshanba 14:00, 214-xona.',
    to: 'Guruh',
    group: 'AP-223',
    level: 'Muhim',
  });
  // kimlarga borishi — haqiqiy ro'yxatdan
  await expect(look.getByLabel('Kimlarga boradi')).toContainText('AP-223 guruhi');
  await expect(look.getByLabel('Kimlarga boradi')).toContainText(/Ro‘yxatda \d+ kishi/);
  await expect(look.getByLabel('E’lon ko‘rinishi')).toContainText('MUHIM E’LON');
  // orqaga qaytilsa yozilgani saqlanadi
  await look.getByRole('button', { name: 'Orqaga' }).click();
  const form = page.getByRole('dialog', { name: 'Yangi e’lon' });
  await expect(form.getByLabel('Sarlavha')).toHaveValue('AP-223 uchun seminar');
  await form.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  await look.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(panel.locator('.news-admin-list')).toContainText('Guruh: AP-223');

  // ochiq ro'yxatda yo'q (mehmon va boshqa guruh ko'rmaydi)
  const open = await (await page.request.get('/api/platform?view=news')).text();
  expect(open).not.toContain('AP-223 uchun seminar');
  const visit = async (id: string, skin = '') => {
    const p = await (
      await browser.newContext({ baseURL: test.info().project.use.baseURL })
    ).newPage();
    await as(p, id);
    if (skin) await p.request.post('/api/skin', { data: { skin } });
    await p.goto('/#home', { waitUntil: 'domcontentloaded' });
    return p;
  };
  const student = await visit('demo-student');
  const card = student
    .locator('.home-banner')
    .getByRole('button', { name: /AP-223 uchun seminar/ });
  await expect(card).toBeVisible();
  await card.click();
  const dialog = student.getByRole('dialog', { name: 'AP-223 uchun seminar' });
  await expect(dialog).toContainText('214-xona');
  await student.keyboard.press('Escape');
  await expect(student.locator('.sidebar-news')).toContainText('AP-223 uchun seminar');
  await student.context().close();
  const teacher = await visit('demo-teacher');
  await expect(teacher.locator('.home-banner')).toBeVisible();
  await teacher.waitForTimeout(1500);
  await expect(teacher.getByText('AP-223 uchun seminar')).toHaveCount(0);
  await teacher.context().close();

  // arxivlangach talabada qolmaydi
  await removeAnnouncement(page, 'AP-223 uchun seminar');
  const again = await visit('demo-student');
  await expect(again.locator('.home-banner')).toBeVisible();
  await again.waitForTimeout(1500);
  await expect(again.getByText('AP-223 uchun seminar')).toHaveCount(0);
  await again.context().close();
});

test('people can be picked by name and the choice is checked before publishing', async ({
  page,
}) => {
  await as(page, 'demo-admin');
  await openAnnouncements(page);
  await page.getByRole('button', { name: 'Yangi e’lon' }).click();
  const form = page.getByRole('dialog', { name: 'Yangi e’lon' });
  await form.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  await expect(form.getByRole('alert')).toHaveText('Sarlavhani yozing.');
  await form.getByLabel('Sarlavha').fill('Hujjat olib keling');
  await form.getByLabel('Qisqa matn').fill('Dekanatga pasport nusxasi kerak.');
  await form
    .getByRole('combobox', { name: 'Kimga' })
    .selectOption({ label: 'Tanlangan foydalanuvchilar' });
  await form.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  await expect(form.getByRole('alert')).toHaveText('Kamida bitta foydalanuvchini tanlang.');
  await form.getByLabel('Foydalanuvchi qidirish').fill('madina');
  await form.getByLabel('Topilganlar').getByRole('button').first().click();
  await expect(form.getByLabel('Tanlanganlar')).toContainText('Madina');
  await form.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  const look = page.getByRole('dialog', { name: 'Ko‘rib chiqish' });
  await expect(look.getByLabel('Kimlarga boradi')).toContainText('Ro‘yxatda 1 kishi');
  await page.keyboard.press('Escape');
});

test('phone: planned and draft states, network error keeps the text, dark mode fits', async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript(() => localStorage.setItem('sq-theme', 'dark'));
  const page = await context.newPage();
  await as(page, 'demo-admin');
  const panel = await openAnnouncements(page);
  await panel.getByRole('button', { name: 'Yangi e’lon' }).click();
  const form = page.getByRole('dialog', { name: 'Yangi e’lon' });
  await form.getByLabel('Sarlavha').fill('Ertangi dars');
  await form.getByLabel('Qisqa matn').fill('2-binoda bo‘ladi.');
  const at = new Date(Date.now() + 29 * 3600_000).toISOString().slice(0, 16);
  await form.getByLabel(/Boshlanish vaqti/).fill(at);
  await form.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  const look = page.getByRole('dialog', { name: 'Ko‘rib chiqish' });
  // server javob bermasa — xato va qayta urinish, 0 emas
  await page.route('**/api/announcements', (r) => r.abort());
  await look.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(look.getByRole('alert')).toContainText('Internet yoki server javob bermadi');
  await page.unroute('**/api/announcements');
  await look.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(look).toHaveCount(0);
  await expect(panel.getByRole('button', { name: /^Rejalashtirilgan 1/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(panel.locator('.news-admin-list')).toContainText('Ertangi dars');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
  // hali vaqti kelmagan — ochiq ro'yxatda yo'q
  expect(await (await page.request.get('/api/platform?view=news')).text()).not.toContain(
    'Ertangi dars',
  );
  await panel.getByRole('button', { name: 'Arxivlash: Ertangi dars' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Arxivlash' }).click();
  await expect(panel.getByRole('button', { name: /^Arxivda/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await panel.getByRole('button', { name: 'O‘chirish: Ertangi dars' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'O‘chirish' }).click();
  await expect(panel.locator('.news-admin-list')).not.toContainText('Ertangi dars');

  // ro'yxat olinmasa — «Ma'lumot olinmadi»
  await page.route('**/api/announcements?view=admin', (r) =>
    r.fulfill({ status: 500, json: { error: 'Server xatosi' } }),
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(panel).toContainText('Ma’lumot olinmadi');
  await page.unroute('**/api/announcements?view=admin');
  await panel.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(panel.getByRole('button', { name: /^Ko‘rinmoqda/ })).toBeVisible();
  await context.close();
});

test('only the administrator can manage announcements', async ({ page }) => {
  for (const id of ['demo-student', 'demo-teacher']) {
    await as(page, id);
    expect((await page.request.get('/api/announcements?view=admin')).status()).toBe(403);
    expect((await page.request.get('/api/announcements?view=people&q=a')).status()).toBe(403);
    const r = await page.request.post('/api/announcements', {
      multipart: {
        input: JSON.stringify({ op: 'add', h: 'Aa', t: 'Bb', aud: { kind: 'all' }, publish: true }),
      },
    });
    expect(r.status()).toBe(403);
  }
});
