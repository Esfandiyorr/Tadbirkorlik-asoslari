import { test, expect, type Page } from '@playwright/test';

/* Mavzu muqovalari: har mavzuning o'z chizilgan sahnasi (public/covers, scripts/topic-covers.mjs);
   admin «Matnlar va rasmlar» bo'limidan o'rniga haqiqiy foto yuklay oladi va asl holiga qaytaradi. */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
}
/** «Matnlar va rasmlar» bo'limidagi rasmlar ro'yxati (bo'lim allaqachon ochiq bo'lishi ham mumkin). */
async function pictures(page: Page) {
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  const directory = page.getByRole('region', { name: 'Rasmlar va stikerlar' }),
    card = page.locator('.bo-card-btn').filter({ hasText: 'Matnlar va rasmlar' });
  await expect(directory.or(card).first()).toBeVisible();
  if (!(await directory.isVisible())) await card.click();
  await directory.getByRole('combobox').selectOption('/visuals/topics/m1-cover');
  return directory;
}

test('every topic card shows its own drawn cover', async ({ page }) => {
  await as(page, 'demo-student');
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  const scenes = page.locator('.lesson-card .topic-art-scene img');
  await expect(scenes).toHaveCount(15);
  const sources = await scenes.evaluateAll((images) =>
    images.map((image) => image.getAttribute('src')),
  );
  expect(sources).toEqual(Array.from({ length: 15 }, (_, i) => `/covers/m${i + 1}.svg`));
  for (const index of [0, 7, 14]) {
    const image = scenes.nth(index);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
  // sahna sarlavha yozuvi ustiga tushmaydi: muqovaning yuqori qismida turadi
  const cover = page.locator('.lesson-card .mini-cover').first();
  const [box, scene] = [await cover.boundingBox(), await scenes.first().boundingBox()];
  expect(scene!.y + scene!.height).toBeLessThan(box!.y + box!.height * 0.7);
  // kichik stikerlar chizilgan sahna bilan birga takrorlanmaydi
  await expect(page.locator('.lesson-card .topic-art-emoji')).toHaveCount(0);
});

test('admin can replace a topic cover with a photo and restore the drawing', async ({
  page,
  browser,
}) => {
  await as(page, 'demo-admin');
  const student = await browser.newPage({ baseURL: test.info().project.use.baseURL });
  const editor = page.getByRole('dialog', { name: /Rasmni almashtirish/ });
  try {
    const directory = await pictures(page);
    await expect(directory.locator('.bo-visual-preview img')).toHaveAttribute(
      'src',
      '/covers/m1.svg',
    );
    await directory.getByRole('button', { name: 'Rasmni almashtirish' }).click();
    await editor.locator('input[type=file]').setInputFiles('tests/fixtures/white-bg.png');
    await editor.getByRole('button', { name: 'Saqlash' }).click();
    await expect(editor).toBeHidden();

    await as(student, 'demo-student');
    await student.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
    const first = student.locator('.lesson-card .topic-art').first();
    await expect(first).toHaveClass(/has-photo/);
    await expect(first.locator('.topic-art-photo img')).toHaveAttribute(
      'src',
      /\/api\/site\/img\//,
    );
    // qolgan mavzular o'z chizilgan muqovasida qoladi
    await expect(student.locator('.lesson-card .topic-art-scene img')).toHaveCount(14);
  } finally {
    const directory = await pictures(page);
    await directory.getByRole('button', { name: 'Rasmni almashtirish' }).click();
    const reset = editor.getByRole('button', { name: 'Asl holiga qaytarish' });
    if (await reset.isVisible()) await reset.click();
    await expect(editor).toBeHidden();
    await student.close();
  }
  // asl holiga qaytgach yana chizilgan muqova ko'rinadi
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.lesson-card .topic-art-scene img').first()).toHaveAttribute(
    'src',
    '/covers/m1.svg',
  );
});
