import { test, expect, type Browser, type Page } from '@playwright/test';

/* 📊 Bosh sahifadagi ko'rsatkichlar kim qarayotganiga moslashadi: bitta kurs, bir nechta kurs, kurs o'qimaydigan
   odam; serverdan kelmasa — «Ma'lumot olinmadi» va «Qayta urinish» («0» emas). Tanlash qoidalari —
   tests/home-facts.test.ts; bu yerda ekran va havolalar. Shaxsiy holat javobni o'zgartirib beriladi. */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Shape = { platform?: (d: any) => void; learn?: Record<string, unknown> };
const BASE = () => test.info().project.use.baseURL;
const main = 'tad-asoslari';

async function skins(browser: Browser, mode: 'all' | 'off') {
  const ctx = await browser.newContext({ baseURL: BASE() });
  await ctx.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  const data = mode === 'all' ? { mode } : { mode, access: 'premium', default: 'asl' };
  expect((await ctx.request.post('/api/skin', { data })).ok()).toBe(true);
  await ctx.close();
}
async function open(page: Page, skin: 'asl' | 'daftar', shape: Shape, broken = { on: false }) {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.route(
    (u) => u.pathname === '/api/skin',
    async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), choice: skin, skin } });
    },
  );
  await page.route(
    (u) => u.pathname === '/api/platform' && !u.search,
    async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch();
      const d = await response.json();
      // boshqa sinovlar qoldirgan kurslar aralashmasin
      d.courses = d.courses.filter((c: any) => c.id === main || c.extra);
      const ids = new Set(d.courses.map((c: any) => c.id));
      d.lessons = d.lessons.filter((l: any) => ids.has(l.courseId));
      d.progress = [];
      shape.platform?.(d);
      await route.fulfill({ response, json: d });
    },
  );
  await page.route(
    (u) => u.pathname === '/api/learn',
    async (route) => {
      if (broken.on) return route.fulfill({ status: 503, json: { error: 'baza' } });
      const response = await route.fetch();
      await route.fulfill({
        response,
        json: { ...(await response.json()), resume: null, mine: {}, ...shape.learn },
      });
    },
  );
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
}
/** Kurs o'qimaydigan, guruhi yo'q odam (mustaqil rejim: guruh tanlab yoki guruhsiz darrov boshlay oladi). */
const alone = (d: any) => {
  d.course = { ok: false, pending: null, join: true };
  Object.assign(d.user, { learnerType: 'independent', classId: '', academicPoints: 0 });
  for (const h of Object.values(d.user.readingHistory) as any[])
    Object.assign(h, { status: 'new', seconds: 0, seenSlides: 0, correctAnswers: 0 });
  d.lessonAccess = {};
  d.servicesShown = true;
};
const place = { course: 'restoran', courseTitle: '', lesson: 'r4', lessonTitle: '', topic: 4 };
const reading = { open: true, by: { restoran: { ...place, slide: 3, slides: 20, at: 9 } } };

test.beforeAll(({ browser }) => skins(browser, 'all'));
test.afterAll(({ browser }) => skins(browser, 'off'));

test('one course: points, group rank and topics read, each opens its page', async ({ page }) => {
  await open(page, 'daftar', {});
  const box = page.locator('.dh-stats');
  await expect(box.locator('.dh-stat dt a')).toHaveText([
    'Umumiy ball',
    'Guruh reytingi',
    'O‘qilgan mavzu',
  ]);
  await expect(box.locator('.dh-stat').nth(2)).toContainText('Tadbirkorlik asoslari');
  // butun joy bosiladi (raqamning o'zi ham)
  const number = box.locator('.dh-stat').nth(2).locator('dd');
  await number.scrollIntoViewIfNeeded();
  const at = (await number.boundingBox())!;
  await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
  await expect(page).toHaveURL(new RegExp('#course/' + main));
});

test('a figure can be pressed at once, while the page is still coming in', async ({ page }) => {
  await open(page, 'daftar', {});
  const third = page.locator('.dh-stats .dh-stat').nth(2);
  await expect(third.locator('dt a')).toBeVisible();
  // kirish animatsiyasi 200 ms: uni qotirib, raqamning o'rtasida nima bosilishini tekshiramiz
  const under = await third.evaluate((el) => {
    const dd = el.querySelector<HTMLElement>('dd')!;
    dd.style.animation = 'd-rise 200ms ease-out -100ms paused both';
    const r = dd.getBoundingClientRect(),
      hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return [getComputedStyle(dd).animationName, hit?.closest('a')?.getAttribute('href') || ''];
  });
  expect(under).toEqual(['d-rise', '#course/' + main]);
});

test('two courses: both are there, the rank moves under the points', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'daftar', { learn: { resume: reading } });
  const box = page.locator('.dh-stats');
  await expect(box.locator('.dh-stat dt a')).toHaveText([
    'Umumiy ball',
    'To‘xtagan mavzuingiz',
    'O‘qilgan mavzu',
  ]);
  await expect(box.locator('.dh-stat').first()).toContainText(/AP-223 guruhida \d+-o‘rin/);
  await expect(box.locator('.dh-stat').nth(1)).toContainText('4/12');
  await expect(box.getByRole('link', { name: 'To‘xtagan mavzuingiz' })).toHaveAttribute(
    'href',
    '#lesson/r4/4',
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
});

test('no course: own order and book, otherwise what is open on the site — never zeros', async ({
  page,
}) => {
  const mine: Record<string, unknown> = { library: 57, services: 21 };
  await open(page, 'daftar', { platform: alone, learn: { mine } });
  const box = page.locator('.dh-stats');
  await expect(box.locator('.dh-stat dt a')).toHaveText([
    'Mavzu o‘qish mumkin',
    'Kitob va qo‘llanma',
    'Xizmat turi',
  ]);
  await expect(box.locator('dd')).toHaveText(['15 ta', '57 ta', '21 ta']);
  await expect(box).not.toContainText('Umumiy ball');
  mine.order = { n: 1, title: 'Logotip dizayni', stage: 'review' };
  mine.book = { id: 'kitob', title: 'Biznes-reja', percent: 34 };
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(box.locator('dd')).toHaveText(['Tayyor', '34%', '15 ta']);
  await expect(box.getByRole('link', { name: 'Buyurtmangiz' })).toHaveAttribute(
    'href',
    '#services/mine',
  );
});

test('the standard design uses the same choice', async ({ page }) => {
  await open(page, 'asl', { learn: { resume: reading } });
  const cards = page.locator('.stats-grid .stat-card');
  await expect(cards.locator('small')).toHaveText([
    'Umumiy ball',
    'To‘xtagan mavzuingiz',
    'O‘qilgan mavzular',
    'O‘qish vaqti',
  ]);
  await expect(cards.nth(1)).toHaveAttribute('href', '#lesson/r4/4');
});

test('when the data does not arrive it says so and can be asked again', async ({ page }) => {
  const broken = { on: true };
  await open(
    page,
    'daftar',
    { platform: alone, learn: { mine: { library: 57, services: 21 } } },
    broken,
  );
  const box = page.locator('.dh-stats');
  await expect(box.getByRole('alert')).toContainText('Ma’lumot olinmadi');
  await expect(box.locator('dd').filter({ hasText: /^0/ })).toHaveCount(0);
  broken.on = false;
  await box.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(box.getByRole('alert')).toHaveCount(0);
  await expect(box.locator('dd')).toHaveText(['15 ta', '57 ta', '21 ta']);
});
