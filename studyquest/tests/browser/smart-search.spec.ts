import { expect, test, type Page } from '@playwright/test';
import type { SearchAnswer, SearchHit } from '../../lib/search';

/* 🔎 13: qidiruv oynasi (modul yoqilgan ko'rinish). Javoblar shu yerda yasaladi — bu sinov oynaning o'zini tekshiradi:
   kech kelgan eski javob, filtr, «Yana ko'rsatish», bo'sh natija, uzilish, eskirgan natijani bosish. Ruxsatlar haqiqiy
   server va baza bilan: tests/search-postgres.test.ts va tests/browser-standalone. */
type Body = { q?: string; open?: string; kind?: string; state?: string; from?: number; ui: string };
const hit = (n: number, more: Partial<SearchHit> = {}): SearchHit => ({
  id: 'book:b' + n,
  kind: 'book',
  title: n + '-kitob: biznes',
  marks: [[(n + '-kitob: ').length, (n + '-kitob: biznes').length]],
  state: 'open',
  href: '#library',
  ...more,
});
const answer = (hits: SearchHit[], more: Partial<SearchAnswer> = {}): SearchAnswer => ({
  hits,
  total: hits.length,
  more: false,
  kinds: { book: hits.length },
  langs: { uz: hits.length },
  states: { open: hits.length },
  ...more,
});
async function open(
  page: Page,
  reply: (b: Body) => unknown,
  user: string | null = 'demo-student',
  place = 'left',
) {
  const asked: Body[] = [];
  if (user) await page.request.post('/api/auth/demo', { data: { id: user } });
  await page.addInitScript((m) => localStorage.setItem('sq-menu', m), place);
  await page.route(
    (u) => u.pathname === '/api/platform' && !u.search,
    async (r) => {
      if (r.request().method() !== 'GET') return r.continue();
      const real = await r.fetch();
      await r.fulfill({ response: real, json: { ...(await real.json()), search: true } });
    },
  );
  await page.route('**/api/search', async (r) => {
    const b = r.request().postDataJSON() as Body;
    asked.push(b);
    const v = await reply(b);
    if (v === null) return r.abort();
    await r.fulfill({ json: v }).catch(() => {}); // so'rov brauzerda bekor qilingan bo'lishi mumkin
  });
  await page.goto('/#home');
  const box = page.getByRole('combobox', { name: 'Saytdan qidirish' }).locator('visible=true');
  await expect(box).toHaveCount(1);
  return { asked, box, options: page.locator('.smart-results [role="option"]') };
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('kech kelgan eski javob yangi so‘rov natijasiga aralashmaydi', async ({ page }) => {
  let slow = 0;
  const { box, options, asked } = await open(page, async (b) => {
    if (b.q === 'biznes') {
      slow++;
      await wait(1500);
      return answer([hit(1, { title: 'ESKI natija', marks: undefined })]);
    }
    return answer([hit(2, { title: 'Yangi natija', marks: undefined })]);
  });
  await box.fill('biznes');
  await expect.poll(() => slow).toBe(1);
  await box.fill('biznes reja');
  await expect(options).toHaveText([/Yangi natija/]);
  await page.waitForTimeout(1700);
  await expect(options).toHaveText([/Yangi natija/]);
  // boshqa so'z yozilishi bilan avvalgi ro'yxat darhol yo'qoladi (javobni kutmaydi)
  await box.fill('biznes');
  await expect(options).toHaveCount(0);
  await expect(page.locator('.smart-wait').first()).toBeVisible();
  await expect(options).toHaveText([/ESKI natija/]);
  // so'rov matni manzilga tushmaydi
  expect(page.url()).not.toContain('biznes');
  expect(asked.every((b) => b.ui === 'uz')).toBe(true);
});

test('filtrlar, «Yana ko‘rsatish» va bo‘sh natijada filtrni tozalash', async ({ page }) => {
  const same = {
    total: 10,
    kinds: { book: 9, news: 1 },
    states: { open: 9, locked: 1 },
    langs: { uz: 8, ru: 2 },
  };
  const { box, options, asked } = await open(page, (b) =>
    b.kind === 'news'
      ? answer([], { kinds: { book: 1 }, langs: {}, states: {} })
      : b.from
        ? answer([hit(8), hit(9), hit(10)], same)
        : answer(
            [1, 2, 3, 4, 5, 6, 7, 8].map((n) => hit(n)),
            { ...same, more: true },
          ),
  );
  await box.fill('biznes');
  await expect(options).toHaveCount(8);
  await expect(options.first().locator('mark')).toHaveText('biznes');
  await expect(page.locator('.smart-results [role="status"]')).toHaveText('10 ta natija');
  await page.getByRole('button', { name: 'Yana ko‘rsatish (2)' }).click();
  // 8-kitob ikkinchi sahifada takror keldi — ro'yxatda bitta qoladi
  await expect(options).toHaveCount(10);
  await expect(page.getByRole('button', { name: /Yana ko‘rsatish/ })).toHaveCount(0);
  await page.getByLabel('Holat', { exact: true }).selectOption('locked');
  await expect.poll(() => asked.at(-1)).toMatchObject({ q: 'biznes', state: 'locked' });
  await page.locator('.smart-kinds').getByRole('button', { name: /E’lon/ }).click();
  await expect(page.locator('.smart-note')).toContainText('Hech narsa topilmadi');
  expect(asked.at(-1)).toMatchObject({ kind: 'news', state: 'locked' });
  await page.getByRole('button', { name: 'Filtrlarni tozalash' }).click();
  await expect(options).toHaveCount(8);
  expect(asked.at(-1)).not.toHaveProperty('kind');
  expect(asked.at(-1)).not.toHaveProperty('state');
  await expect(box).toBeFocused();
  await box.press('Escape');
  await expect(page.locator('.smart-results')).toHaveCount(0);
});

test('uzilishda «0» emas, «Ma’lumot olinmadi» va «Qayta urinish» chiqadi', async ({ page }) => {
  let state: 'off' | 'part' | 'ok' = 'off';
  const { box, options } = await open(page, () =>
    state === 'off'
      ? null
      : state === 'part'
        ? answer([], { failed: ['service'], kinds: {}, langs: {}, states: {} })
        : answer([hit(1)]),
  );
  await box.fill('biznes');
  const panel = page.locator('.smart-results');
  await expect(panel.getByRole('alert')).toContainText('Ma’lumot olinmadi');
  await expect(panel).not.toContainText('Hech narsa topilmadi');
  await expect(panel).not.toContainText(/\b0\b/);
  state = 'part';
  await panel.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(panel.getByRole('alert')).toContainText('Ma’lumot olinmadi: Xizmat');
  await expect(panel).not.toContainText('Hech narsa topilmadi');
  state = 'ok';
  await panel.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(options).toHaveCount(1);
  await expect(panel.getByRole('alert')).toHaveCount(0);
});

test('eskirgan natija bosilganda avval qayta tekshiriladi', async ({ page }) => {
  await page.clock.install();
  let gone = false;
  const { box, options, asked } = await open(page, (b) => {
    if (b.open)
      return { hit: gone ? null : hit(1, { state: 'locked', why: 'paid', href: '#courses' }) };
    return gone ? answer([]) : answer([hit(1), hit(2)]);
  });
  await page.clock.runFor(2000);
  await box.fill('biznes');
  await page.clock.runFor(1000);
  await expect(options).toHaveCount(2);
  // ruxsat olib qo'yildi: eski manzilga emas, serverning hozirgi javobiga boradi
  await page.clock.fastForward(20_000);
  await options.first().click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#courses');
  expect(asked.at(-1)).toMatchObject({ open: 'book:b1' });
  await expect(box).toHaveValue('');
  // umuman yopildi: hech qayerga bormaydi, xabar chiqadi va ro'yxat yangilanadi
  await box.fill('biznes');
  await page.clock.runFor(1000);
  await expect(options).toHaveCount(2);
  gone = true;
  await page.clock.fastForward(20_000);
  await options.nth(1).click();
  await expect(page.getByText('Bu natija endi mavjud emas')).toBeVisible();
  await expect(options).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe('#courses');
});

test('klaviatura, tor oynadagi tepa menyu va telefon', async ({ page }) => {
  await page.setViewportSize({ width: 1120, height: 760 });
  const { box, options } = await open(
    page,
    () => answer([hit(1), hit(2, { href: '#library' }), hit(3, { href: '#courses' })]),
    'demo-student',
    'top',
  );
  // joy tor: faqat belgi, bosilsa yozish joyi ochiladi
  const icon = page.locator('.app-header .smart-search');
  expect((await icon.boundingBox())!.width).toBeLessThanOrEqual(46);
  await icon.locator('svg').first().click();
  await expect(box).toBeFocused();
  await box.pressSequentially('biznes');
  await expect(options).toHaveCount(3);
  await expect(options.first()).toHaveAttribute('aria-selected', 'true');
  await box.press('ArrowDown');
  await box.press('ArrowDown');
  await expect(options.nth(2)).toHaveAttribute('aria-selected', 'true');
  await expect(box).toHaveAttribute(
    'aria-activedescendant',
    (await options.nth(2).getAttribute('id'))!,
  );
  await box.press('Enter');
  await expect.poll(() => new URL(page.url()).hash).toBe('#courses');
  await expect(page.locator('.smart-results')).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 700 });
  const small = box;
  await small.fill('biznes');
  await expect(options).toHaveCount(3);
  const panel = (await page.locator('.smart-results').boundingBox())!;
  expect(panel.x).toBeGreaterThanOrEqual(0);
  expect(panel.x + panel.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  for (const o of await options.all()) expect((await o.boundingBox())!.height).toBeGreaterThan(43);
  // tashqariga bosilsa yopiladi
  await page.mouse.click(180, 690);
  await expect(page.locator('.smart-results')).toHaveCount(0);
});

test('modul yopiq: menyuda avvalgi qidiruv, API javob bermaydi', async ({ page }) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  const r = await page.request.post('/api/search', { data: { q: 'biznes', ui: 'uz' } });
  expect(r.status()).toBe(404);
  expect((await r.json()).code).toBe('MODULE_DISABLED');
  await page.goto('/#home');
  await expect(page.locator('.search-box input').first()).toBeAttached();
  await expect(page.locator('.smart-search')).toHaveCount(0);
});
