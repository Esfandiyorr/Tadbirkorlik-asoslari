import { test, expect, type Page } from '@playwright/test';

/* Mavzu muqovalari: har mavzuning o'z chizilgan sahnasi (public/covers, scripts/topic-covers.mjs);
   admin o'rniga foto yuklashi va asl holiga qaytarishi — cms-studio.spec.ts («Kurs muqovalari»). */
async function as(page: Page, id: string) {
  await page.request.post('/api/auth/demo', { data: { id } });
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
