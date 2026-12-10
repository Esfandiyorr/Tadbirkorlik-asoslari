import { test, expect, type Page } from '@playwright/test';

/* ✨ Jonli dizayn (app/motion.css): kirish sahifasi va bosh sahifa jonlanadi, lekin animatsiyalar tugagach hamma narsa
   to‘liq ko‘rinadi, sahifa ekrandan kengaymaydi va qurilmada «harakatni kamaytirish» yoqilgan bo‘lsa — hech narsa qimirlamaydi. */
const animation = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).animationName);
const pseudoAnimation = (page: Page, selector: string, pseudo: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el, p) => getComputedStyle(el, p).animationName, pseudo);

test('the sign-in page comes alive and settles fully visible inside a 320px screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#login');
  await expect(page.getByLabel('Ism familiya')).toBeVisible();
  // bezak belgilar ekran o‘qiydigan dasturlardan yashirin
  await expect(page.locator('.la-floaters')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.la-floater')).toHaveCount(6);
  expect(await animation(page, '.la-floater')).toContain('mv-bob');
  expect(await animation(page, '.la-brand')).toBe('mv-drop');
  expect(await pseudoAnimation(page, '.la-submit', '::after')).toBe('mv-sheen');
  // kirish animatsiyalari tugagach: sarlavha va tugmalar to‘liq ko‘rinadi
  await expect(page.locator('.la-brand')).toHaveCSS('opacity', '1');
  await expect(page.getByRole('button', { name: 'Kirish', exact: true })).toHaveCSS('opacity', '1');
  await expect(page.getByRole('button', { name: 'Mehmon' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
});

test('the guest home and the student home animate their banners', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/#home');
  await expect(page.locator('.guest-hero')).toBeVisible();
  expect(await animation(page, '.guest-hero h1 span')).toBe('mv-flow');
  expect(await pseudoAnimation(page, '.guest-hero .course-hero-art', '::after')).toBe('mv-sheen');
  await expect(page.locator('.guest-hero')).toHaveCSS('opacity', '1');

  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.reload();
  await expect(page.locator('.home-banner')).toBeVisible();
  expect(await pseudoAnimation(page, '.home-banner', '::before')).toBe('mv-sheen');
  await expect(page.locator('.home-banner')).toHaveCSS('opacity', '1');
});

test('nothing moves when the device asks for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/#login');
  await expect(page.getByLabel('Ism familiya')).toBeVisible();
  // belgilar joyida qoladi (bezak), lekin qimirlamaydi
  await expect(page.locator('.la-floater')).toHaveCount(6);
  expect(await animation(page, '.la-floater')).toBe('none');
  expect(await animation(page, '.la-brand')).toBe('none');
  expect(await pseudoAnimation(page, '.la-submit', '::after')).toBe('none');

  await page.goto('/#home');
  await expect(page.locator('.guest-hero')).toBeVisible();
  expect(await animation(page, '.guest-hero')).toBe('none');
  expect(await animation(page, '.guest-hero h1 span')).toBe('none');
  expect(await pseudoAnimation(page, '.course-hero-art', '::after')).toBe('none');
});
