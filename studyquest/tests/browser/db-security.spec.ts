import { test, expect, type Page } from '@playwright/test';

/* 🔐 Sayt boshqaruvi → Baza xavfsizligi (demo: namunaviy baza). Administrator Firebase konsoliga kirmasdan
   qoidalarni o'rnatadi, bazani tozalaydi va noma'lum (begona) bo'limni ko'rib, tasdiqlab o'chiradi. */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
const dbSec = (page: Page, input: unknown) =>
  page.request.post('/api/platform', { data: { action: 'dbSecurity', input } });

test.beforeEach(async ({ page }) => {
  await as(page, 'demo-admin');
  expect((await dbSec(page, { op: 'reset' })).ok()).toBe(true);
});
test.afterEach(async ({ page }) => {
  await as(page, 'demo-admin');
  await dbSec(page, { op: 'reset' });
});

test('the admin secures the database from the site: rules, cleanup, unknown sections', async ({
  page,
}) => {
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await page.locator('.bo-hub').getByText('Texnik sozlamalar').click(); // yig'ilgan guruh
  await page.locator('.bo-card-btn').filter({ hasText: 'Baza xavfsizligi' }).click();
  const box = page.locator('.bo-dbsec');
  await expect(box.getByText('Demo: haqiqiy baza emas')).toBeVisible();
  const steps = box.locator('.bo-app-steps li');
  await expect(steps.nth(0)).toHaveClass(/is-todo/);
  await expect(steps.nth(0)).toContainText('eski yoki ochiq');
  await expect(steps.nth(1)).toHaveClass(/is-todo/);
  await expect(steps.nth(2)).toContainText('1 ta noma’lum bo‘lim');

  // 1. qoidalar — sayt egasining hisobi bilan o'rnatiladi (Gmail qo'lda yozilmaydi)
  await box.getByRole('button', { name: 'Qoidalarni o‘rnatish' }).click();
  await expect(steps.nth(0)).toHaveClass(/is-ok/);
  await expect(box.getByRole('button', { name: 'Qoidalarni qayta o‘rnatish' })).toBeVisible();

  // 2. tozalash: chat, rasmlar, begona o'yin bo'limi, talaba yozuvidagi email va PIN izi
  await expect(box.locator('.bo-dbsec-list')).toContainText('chat (1), media (1)');
  await expect(box.locator('.bo-dbsec-list')).toContainText('evil');
  // qaytarib bo'lmaydigan amal: avval nechta yozuvga tegishi aytiladi; rad etilsa hech narsa o'chmaydi
  let asked = '';
  page.once('dialog', (d) => {
    asked = d.message();
    void d.dismiss();
  });
  await box.getByRole('button', { name: 'Tozalash' }).click();
  expect(asked).toContain('eski chat: 2 ta yozuv');
  expect(asked).toContain('Ortga qaytarib bo‘lmaydi');
  await expect(box.locator('.bo-dbsec-list')).toContainText('chat (1), media (1)');
  page.once('dialog', (d) => void d.accept());
  await box.getByRole('button', { name: 'Tozalash' }).click();
  await expect(box.getByRole('status')).toContainText('Tozalandi: chat, media, arena/evil');
  await expect(steps.nth(1)).toHaveClass(/is-ok/);
  await expect(box.locator('.bo-dbsec-list')).not.toContainText('chat (1)');

  // 3. noma'lum bo'lim: namuna ko'rinadi, nomini yozmaguncha o'chirilmaydi
  const node = box.locator('.bo-dbsec-nodes li').filter({ hasText: 'phish' });
  await expect(node.locator('.bo-dbsec-sample')).toContainText('victim@example.com');
  await node.getByRole('button', { name: 'O‘chirish' }).click();
  const forGood = node.getByRole('button', { name: 'Butunlay o‘chirish' });
  await expect(forGood).toBeDisabled();
  await node.getByRole('textbox').fill('phis');
  await expect(forGood).toBeDisabled();
  await node.getByRole('textbox').fill('phish');
  await forGood.click();
  await expect(box.getByRole('status')).toContainText('O‘chirildi: phish');
  await expect(steps.nth(2)).toHaveClass(/is-ok/);
  await expect(box.locator('.bo-dbsec-nodes')).toHaveCount(0);

  // sayt ishlatadigan bo'limlar o'chirilmaydi — server ham rad etadi
  const r = await dbSec(page, { op: 'drop', key: 'students', confirm: 'students' });
  expect(r.status()).toBe(400);
});

test('only the administrator can open the database security tool', async ({ page }) => {
  await as(page, 'demo-student');
  expect((await page.request.get('/api/platform?view=dbSecurity')).status()).toBe(403);
  expect((await dbSec(page, { op: 'publish' })).status()).toBe(403);
});
