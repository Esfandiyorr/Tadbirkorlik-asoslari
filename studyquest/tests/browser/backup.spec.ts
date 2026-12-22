import { test, expect } from '@playwright/test';
import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

/* 💾 Administrator butun bazani bir tugma bilan yuklab oladi; avtomatik zaxira uchun qadamlar ko'rinadi. */
test('the administrator downloads a full backup and sees how to turn on daily copies', async ({
  page,
}) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await page.locator('.bo-hub').getByText('Texnik sozlamalar').click();
  await page.locator('.bo-card-btn').filter({ hasText: 'Zaxira nusxalar' }).click();
  const box = page.locator('.bo-backup');
  await expect(box.locator('.bo-app-steps li.is-ok')).toHaveCount(1); // baza ishlayapti
  await expect(box.locator('.bo-app-steps li.is-todo')).toHaveCount(2); // Blob va kalit yo'q
  await expect(box.locator('.bo-backup-setup li')).toHaveCount(3);
  await expect(box.getByRole('button', { name: 'Hozir zaxiralash' })).toHaveCount(0);

  const [file] = await Promise.all([
    page.waitForEvent('download'),
    box.getByRole('button', { name: 'Zaxirani yuklab olish' }).click(),
  ]);
  expect(file.suggestedFilename()).toMatch(/^unistay-zaxira-\d{4}-\d{2}-\d{2}\.json\.gz$/);
  const backup = JSON.parse(gunzipSync(readFileSync((await file.path())!)).toString());
  expect(backup.version).toBe(1);
  expect(backup.source).toBe('demo');
  expect(Object.keys(backup.firestore)).toContain('users');
  expect(backup.auth).toEqual([]); // demo: kirish tizimi yo'q, lekin qism bor
  await expect(box.locator('.bo-backup-has li')).toHaveCount(4); // 3 qism + «faylga tushmaydi»
  expect(backup.complete).toBe(true);
  expect(Object.keys(backup.sources)).toEqual(['rtdb', 'firestore', 'auth', 'files']);

  // talaba va mehmon zaxirani ololmaydi
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  const denied = await page.request.post('/api/backup', { data: { op: 'download' } });
  expect(denied.status()).toBe(403);
  const cron = await page.request.get('/api/backup');
  expect([401, 503]).toContain(cron.status());
});
