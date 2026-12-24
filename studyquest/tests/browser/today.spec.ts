import { test, expect, type Browser, type Page } from '@playwright/test';

/* 📌 12: «Bugun» va shaxsiy kabinet ekranda: yangi hisob, faqat buyurtmasi bor odam, guruhsiz o'quvchi, javob
   kutayotgan odam va ikki kursi bor odam. Tartib qoidalari — tests/today.test.ts, server tekshiruvlari —
   tests/cabinet-postgres.test.ts; bu yerda ko'rinish va havolalar. Shaxsiy holat javobni o'zgartirib beriladi. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const BASE = () => test.info().project.use.baseURL;
const main = 'tad-asoslari';
const ok = (v: unknown) => ({ ok: true, v });
const day = (n: number) => new Date(Date.now() + 18e6 + n * 864e5).toISOString().slice(0, 10);
const empty = () => ({
  orders: ok([]) as unknown,
  asks: ok([]) as unknown,
  chat: ok(null) as unknown,
  books: ok([]) as unknown,
  certs: ok([]) as unknown,
});
type Shape = {
  skin?: 'asl' | 'daftar';
  /** modul yopiq — saytdagi avvalgi holat */
  off?: boolean;
  platform?: (d: any) => void;
  feed?: ReturnType<typeof empty>;
  resume?: Record<string, unknown>;
};
/** Kursga kirmagan yangi odam. */
const alone = (d: any) => {
  d.course = { ok: false, pending: null, join: true };
  Object.assign(d.user, { learnerType: 'independent', classId: '', academicPoints: 0 });
  for (const h of Object.values(d.user.readingHistory) as any[])
    Object.assign(h, { status: 'new', seconds: 0, seenSlides: 0, correctAnswers: 0 });
  d.earned = [];
  d.lessonAccess = {};
};
async function skins(browser: Browser, mode: 'all' | 'off') {
  const ctx = await browser.newContext({ baseURL: BASE() });
  await ctx.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  const data = mode === 'all' ? { mode } : { mode, access: 'premium', default: 'asl' };
  expect((await ctx.request.post('/api/skin', { data })).ok()).toBe(true);
  await ctx.close();
}
async function open(page: Page, shape: Shape, view = 'home') {
  const calls = { cabinet: 0, seen: [] as string[] };
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.route(
    (u) => u.pathname === '/api/skin',
    async (route) => {
      if (route.request().method() !== 'GET') return route.continue();
      const response = await route.fetch();
      const skin = shape.skin || 'asl';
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
      d.servicesShown = true;
      d.lessonAccess = {};
      if (shape.off) delete d.cabinet;
      else d.cabinet = true;
      shape.platform?.(d);
      await route.fulfill({ response, json: d });
    },
  );
  await page.route(
    (u) => u.pathname === '/api/learn',
    async (route) => {
      const response = await route.fetch();
      const by = shape.resume || {};
      const last = Object.values(by)[0] || null;
      await route.fulfill({
        response,
        json: { ...(await response.json()), mistakes: null, resume: { open: true, last, by } },
      });
    },
  );
  await page.route(
    (u) => u.pathname === '/api/cabinet',
    async (route) => {
      if (route.request().method() === 'POST') {
        calls.seen.push(route.request().postDataJSON().seen);
        return route.fulfill({ json: { ok: true } });
      }
      calls.cabinet++;
      await route.fulfill({ json: shape.feed || empty() });
    },
  );
  await page.goto('/#' + view, { waitUntil: 'domcontentloaded' });
  return calls;
}
const fits = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
const place = (course: string, lesson: string, topic: number, slide: number, at: number) => ({
  [course]: {
    course,
    courseTitle: 'Kurs',
    lesson,
    lessonTitle: 'Mavzu nomi',
    topic,
    slide,
    slides: 20,
    at,
  },
});

test.beforeAll(({ browser }) => skins(browser, 'all'));
test.afterAll(({ browser }) => skins(browser, 'off'));

for (const skin of ['asl', 'daftar'] as const)
  test(`a new account starts from the library, services and optional courses (${skin})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, { skin, platform: alone });
    const card = page.getByTestId('today');
    await expect(card.locator('.td-start a b')).toHaveText([
      'Kutubxonani ochish',
      'Xizmatlarni ko‘rish',
      'Kurslarni ko‘rish',
    ]);
    // soxta nol ball, bo'sh reyting, guruh talabi va majburiy dars oynasi yo'q
    const text = page.locator('.app-main');
    await expect(text).not.toContainText('Umumiy ball');
    await expect(text).not.toContainText('Reyting');
    await expect(text).not.toContainText('Mening kurslarim');
    await expect(text).not.toContainText(/guruh/i);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await fits(page);
    await card.getByRole('link', { name: 'Kutubxonani ochish' }).click();
    await expect(page).toHaveURL(/#library$/);
  });

test('an order-only person sees the overdue order first, each row has one button', async ({
  page,
}) => {
  const feed = empty();
  feed.orders = ok([
    { id: 'o1', title: 'Taqdimot', stage: 'seen', active: true, at: 2, need: 'price' },
    { id: 'o2', title: 'Afisha', stage: 'work', active: true, at: 1, due: day(-2) },
  ]);
  feed.books = ok([{ id: 'kitob', title: 'Biznes-reja', at: 3, saved: true }]);
  await open(page, { platform: alone, feed });
  const card = page.getByTestId('today');
  await expect(card.locator('.td-first h3')).toHaveText('Afisha');
  await expect(card.locator('.td-first')).toContainText('Muddati 2 kun o‘tdi');
  await expect(card.locator('.td-first a')).toHaveAttribute('href', '#services/mine/o2');
  await expect(card.locator('.td-rows li b')).toHaveText(['Taqdimot', 'Biznes-reja']);
  for (const row of await card.locator('.td-rows li').all())
    await expect(row.locator('a, button')).toHaveCount(1);
  await expect(card.locator('.td-rows li').first().locator('a')).toHaveText('Narxni ko‘rish');
  await expect(page.locator('.app-main')).not.toContainText('Mening kurslarim');
});

test('a learner without a group: due today and the last lesson are one card; ranking stays shut', async ({
  page,
}) => {
  const shape: Shape = {
    platform: (d) => {
      alone(d);
      d.course = { ok: true, via: 'grant', group: 'SN-102' };
      d.user.academicPoints = 34;
      const due = Date.parse(day(0) + 'T23:59:00+05:00');
      d.lessonAccess = { m2: { state: 'score', due }, m3: { state: 'score', due: due + 864e5 } };
    },
    resume: place(main, 'm2', 2, 6, Date.now()),
  };
  await open(page, shape);
  const card = page.getByTestId('today');
  await expect(card.locator('.td-first a')).toHaveAttribute('href', '#lesson/m2/7');
  await expect(card.locator('.td-first')).toContainText('23:59');
  await expect(card.locator('.td-rows li')).toHaveCount(0);
  // o'sha mavzu pastdagi ro'yxatda takrorlanmaydi
  await expect(page.locator('.due-list .due-item')).toHaveCount(1);

  await page.goto('/#profile');
  const cab = page.getByTestId('cabinet');
  await expect(cab.locator('.cb-score')).toContainText('34');
  await expect(cab.locator('[data-box=group] [data-state=pending]')).toContainText('SN-102');
  await expect(cab.locator('[data-box=group]')).toContainText('Tasdiq kutilmoqda');
  await expect(cab.locator('[data-box=group] .cb-all')).toHaveAttribute('href', '#course/' + main);
  await expect(cab.locator('[data-box=deadlines] li')).toHaveCount(2);
  await expect(cab.locator('[data-box=courses] li a')).toHaveAttribute('href', '#lesson/m2/7');
  await page.goto('/#ranking');
  await expect(page.getByTestId('no-group-ranking')).toContainText('tasdiqlangach');
  await expect(page.locator('.rk-page')).toHaveCount(0);
});

test('a waiting person: the answer first, then what waits, each opens its own thread', async ({
  page,
}) => {
  const feed = empty();
  feed.asks = ok([
    { ref: 'x~1', title: 'Soliqlar', status: 'sent', at: 9, wait: true },
    { ref: 'x~2', title: 'Biznes-reja', status: 'answered', at: 5, reply: true },
  ]);
  feed.chat = ok({ at: 3, wait: true });
  await open(page, { platform: alone, feed });
  const card = page.getByTestId('today');
  await expect(card.locator('.td-first a')).toHaveAttribute('href', '#savollar/x~2');
  await expect(card.locator('.td-first a')).toHaveText('Javobni o‘qish');
  await expect(card.locator('.td-rows a')).toHaveText(['Suhbatni ochish', 'Suhbatni ochish']);
  await page.goto('/#profile');
  const box = page.locator('[data-box=asks]');
  await expect(box.locator('li')).toHaveCount(3);
  await expect(box.locator('li a').nth(1)).toHaveAttribute('href', '#savollar/x~1');
});

test('two courses: both open at the last slide, the cabinet leads to settings and back', async ({
  page,
}) => {
  const now = Date.now();
  const feed = empty();
  feed.books = ok([{ id: 'kitob', title: 'Biznes-reja', at: 3, page: 12, pages: 40 }]);
  feed.certs = ok([{ id: 'ABC-1', at: 5, pct: 84 }]);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(
    page,
    {
      skin: 'daftar',
      feed,
      platform: (d) => {
        d.paid = { ...d.paid, restoran: { ...d.paid?.restoran, ok: true } };
      },
      resume: { ...place('restoran', 'r4', 4, 3, now), ...place(main, 'm2', 2, 6, now - 9e5) },
    },
    'profile',
  );
  const cab = page.getByTestId('cabinet');
  await expect(cab.locator('[data-box=courses] li a')).toHaveCount(2);
  await expect(cab.locator('[data-box=courses] li a[href="#lesson/r4/4"]')).toBeVisible();
  await expect(cab.locator('[data-box=courses] li a[href="#lesson/m2/7"]')).toBeVisible();
  await expect(cab.locator('[data-box=saved] li a')).toHaveAttribute('href', '#library/read/kitob');
  await expect(cab.locator('[data-box=awards] li a')).toHaveAttribute('href', '#sertifikat/ABC-1');
  await expect(cab.locator('.cb-box h2')).toHaveText([
    'Kurslarim',
    'Guruhim',
    'Muddatlar',
    'Buyurtmalarim',
    'Savollarim',
    'Saqlanganlar',
    'Yutuqlar va sertifikatlar',
    'Sozlamalar',
  ]);
  await fits(page);
  await cab.getByRole('link', { name: 'Profil va xavfsizlik' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Sozlamalar' })).toBeVisible();
  await page.locator('.cb-back').click();
  await expect(cab).toBeVisible();
  // obunasi yo'q odamga «Sayt ko'rinishi» qatori chiqmaydi; to'g'ridan-to'g'ri havolada ham orqaga yo'l bor
  await expect(cab.getByRole('link', { name: 'Sayt ko‘rinishi' })).toHaveCount(0);
  await page.goto('/#dizaynlar');
  await expect(page.locator('.feature-closed')).toBeVisible();
  await page.locator('.cb-back').click();
  await expect(cab).toBeVisible();
  // hisobdan chiqish kabinetning o'zida: bir bosishda kirish oynasi qaytadi
  const out = cab.locator('.cb-head').getByRole('button', { name: 'Chiqish' });
  await expect(out).toBeInViewport();
  await out.click();
  await expect(page.getByPlaceholder('Parol')).toBeVisible();
  expect((await (await page.request.get('/api/platform')).json()).user ?? null).toBeNull();
});

test('a broken source says so and can be tried again; the rest stays', async ({ page }) => {
  const feed = empty();
  feed.orders = { ok: false };
  feed.asks = ok([{ ref: 'x~2', title: 'Biznes-reja', status: 'answered', at: 5, reply: true }]);
  const shape: Shape = { platform: alone, feed };
  await open(page, shape);
  const card = page.getByTestId('today');
  await expect(card.locator('.td-first h3')).toHaveText('Biznes-reja');
  await expect(card.locator('.td-lost')).toContainText('Ma’lumot olinmadi');
  await expect(card.locator('.td-start')).toHaveCount(0);
  feed.orders = ok([{ id: 'o1', title: 'Taqdimot', stage: 'new', active: true, at: 2 }]);
  await card.getByRole('button', { name: 'Qayta urinish' }).click();
  await expect(card.locator('.td-rows li b')).toHaveText('Taqdimot');
  await expect(card.locator('.td-lost')).toHaveCount(0);
});

test('with the module off the home page and the profile stay as they were', async ({ page }) => {
  const calls = await open(page, { off: true });
  await expect(page.locator('.home-banner')).toBeVisible();
  await expect(page.locator('.resume-card').first()).toBeVisible();
  await expect(page.getByTestId('today')).toHaveCount(0);
  await page.goto('/#profile');
  await expect(page.locator('.profile-hero')).toBeVisible();
  await expect(page.getByTestId('cabinet')).toHaveCount(0);
  expect(calls.cabinet).toBe(0);
});
