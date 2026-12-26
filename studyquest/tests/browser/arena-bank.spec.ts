import path from 'node:path';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { test, expect, type Browser, type Page } from '@playwright/test';

/* 📚 Arena: o'yin kartalari va «Savollar blankasi». Odam o'z savollaridan rasmli blanka tuzib kutubxonaga qo'yadi,
   boshqa odam uni topib yakka o'ynaydi, uchinchisi do'stini havola bilan chaqiradi. Hammasi sinov (demo)
   ma'lumotlarida. Ruxsat va rasm qoidalari — tests/arena-bank.test.ts, baza — tests/arena-postgres.test.ts. */
test.skip(
  process.env.NEXT_PUBLIC_ARENA_OLD_GAMES === 'open',
  'Eski o‘yinlar qayta ochilgan — bu sinovlar yangi Arena uchun',
);

const dir = path.join(__dirname, '..', 'artifacts', 'arena');
mkdirSync(dir, { recursive: true });
const base = 'http://127.0.0.1:3200';
const origin = { Origin: base };
const wide = { width: 1280, height: 860 },
  phone = { width: 390, height: 844 };

async function user(browser: Browser, id: string, viewport = wide) {
  const ctx = await browser.newContext({ baseURL: base, viewport });
  const page = await ctx.newPage();
  await page.request.post('/api/auth/demo', { data: { id } });
  return page;
}
async function arenaMode(browser: Browser, mode: 'off' | 'all') {
  const a = await user(browser, 'demo-admin');
  expect((await a.request.post('/api/learn', { data: { part: 'arena', mode } })).ok()).toBe(true);
  await expect
    .poll(async () => (await (await a.request.get('/api/arena')).json()).open, { timeout: 15000 })
    .toBe(mode === 'all');
  await a.context().close();
}
const picture = (background: string) =>
  sharp({ create: { width: 800, height: 500, channels: 3, background } })
    .png()
    .toBuffer();
const loaded = (page: Page, css: string) =>
  expect
    .poll(() =>
      page
        .locator(css)
        .evaluateAll(
          (xs) => xs.length > 0 && xs.every((x) => (x as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
const fits = async (page: Page, what: string) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    what,
  ).toBe(true);

test.beforeAll(async ({ browser }) => arenaMode(browser, 'all'));
test.afterAll(async ({ browser }) => arenaMode(browser, 'off'));

test('Arena bosh sahifasi: uch o‘yin muqovasi, profil paneli va blankalar — kompyuter va telefonda', async ({
  browser,
}) => {
  for (const size of [wide, phone]) {
    const s = await user(browser, 'demo-student', size);
    const errors: string[] = [];
    s.on('pageerror', (e) => errors.push(e.message));
    await s.goto('/#arena', { waitUntil: 'domcontentloaded' });
    await expect(s.locator('.ar-games .ar-game')).toHaveCount(3);
    for (const name of ['Jonli test', 'Jamoaviy poyga', 'Logoni top'])
      await expect(s.locator('.ar-games')).toContainText(name);
    await loaded(s, '.ar-games img');
    await expect(s.locator('.ar-me')).toContainText('-daraja');
    await expect(s.locator('.ar-sets .ar-set-new')).toBeVisible();
    await fits(s, 'arena');
    if (size === wide) {
      // panel o'yinlar yonida, telefonda — ostida
      const [g, m] = [
        (await s.locator('.ar-games').boundingBox())!,
        (await s.locator('.ar-me').boundingBox())!,
      ];
      expect(m.x).toBeGreaterThan(g.x + g.width - 1);
    }
    for (const [css, to, title] of [
      ['.g-live', '#arena/blanka', 'Savollar blankasi'],
      ['.g-race', '#arena/blanka/poyga', 'blanka'],
      ['.g-logo', '#arena/yangi/brand', 'O‘yin tashkil etish'],
    ]) {
      await s.goto('/#arena', { waitUntil: 'domcontentloaded' });
      await s.locator('.ar-game' + css).click();
      await expect.poll(() => new URL(s.url()).hash).toBe(to);
      await expect(s.locator('.ar-room-title')).toContainText(title);
    }
    expect(errors).toEqual([]);
    await s.context().close();
  }
});

test('blanka tuzish: nom, yo‘nalish, muqova, rasmli savol → kutubxona → boshqa odam yakka o‘ynaydi', async ({
  browser,
}) => {
  const title = 'Ingliz tili: Unit ' + Date.now().toString().slice(-6);
  const s = await user(browser, 'demo-student', phone);
  await s.goto('/#arena/blanka/yangi', { waitUntil: 'domcontentloaded' });
  await s.getByLabel('Blanka nomi').fill(title);
  await s.locator('.ar-setform .ar-cats').getByRole('button', { name: 'Tillar' }).click();
  const file = async (n: string, color: string) => ({
    name: n + '.png',
    mimeType: 'image/png',
    buffer: await picture(color),
  });
  await s
    .locator('.ar-setform-cover input[type=file]')
    .setInputFiles(await file('muqova', '#1d4ed8'));
  await expect(s.locator('.ar-setform-cover img')).toHaveAttribute('src', /\/api\/arena\/rasm\//);

  const card = (i: number) => s.locator('.ar-qedit > li').nth(i);
  const fill = async (i: number, q: string, a: string[]) => {
    await card(i).locator('textarea').fill(q);
    for (const [k, x] of a.entries())
      await card(i)
        .getByPlaceholder('Variant ' + 'ABCD'[k])
        .fill(x);
  };
  await fill(0, 'Rasmda qaysi rang?', ['Green', 'Red', 'Blue']);
  await card(0)
    .locator('input[type=file]')
    .setInputFiles(await file('savol', '#16a34a'));
  await loaded(s, '.ar-qedit .ar-q-img');
  await fill(1, '“Dog” so‘zining tarjimasi?', ['It', 'Mushuk']);
  // to'liq bo'lmagan savol belgilanadi, blanka saqlanmaydi
  await card(2).locator('textarea').fill('“Run” fe’lining o‘tgan zamoni?');
  await s.getByLabel('Kutubxonaga qo‘yish').check();
  await s.getByRole('button', { name: 'Blankani saqlash' }).click();
  await expect(s.locator('.ar-err').first()).toBeVisible();
  // sahifa yangilansa yozilgani yo'qolmaydi
  await s.waitForTimeout(600);
  await s.reload({ waitUntil: 'domcontentloaded' });
  await expect(s.getByLabel('Blanka nomi')).toHaveValue(title);
  await fill(2, '“Run” fe’lining o‘tgan zamoni?', ['ran', 'runned', 'run']);
  await fits(s, 'muharrir');
  await s.getByRole('button', { name: 'Blankani saqlash' }).click();
  await expect(s.locator('.ar-setpage h1')).toHaveText(title);
  await expect(s.locator('.ar-set-meta')).toContainText('Kutubxonada');
  const id = new URL(s.url()).hash.split('/').pop()!;

  // boshqa odam: qidiruv → blanka → «O'zim ishlayman»; javoblar oldindan yuborilmaydi
  const b = await user(browser, 'demo-admin', phone);
  await b.goto('/#arena/blanka', { waitUntil: 'domcontentloaded' });
  await b.locator('.ar-search input').fill(title.toUpperCase());
  await expect(b.locator('.ar-sets a.ar-set:not(.ar-set-new)')).toHaveCount(1);
  await loaded(b, '.ar-sets img');
  const open = await (await b.request.get('/api/arena?blanka=' + id)).text();
  expect(open).toContain('Rasmda qaysi rang?');
  expect(open).not.toMatch(/Green|runned|"c":/);
  await b.locator('.ar-sets a.ar-set:not(.ar-set-new)').click();
  await b.getByRole('button', { name: 'O‘zim ishlayman' }).click();
  for (let i = 0; i < 3; i++) {
    await expect(b.locator('.ar-q-n')).toContainText(`Savol ${i + 1}/3`);
    if (await b.getByText('Rasmda qaysi rang?').count()) await loaded(b, '.ar-q .ar-q-img');
    await b
      .locator('.ar-opt', { hasText: /Green|It$|ran$/ })
      .first()
      .click();
    await expect(b.locator('.ar-review-me.is-ok')).toBeVisible();
    await b
      .locator('.ar-actions')
      .getByRole('button', { name: i < 2 ? 'Keyingi savol' : /Natija|Yakunlash/ })
      .click();
  }
  await expect(b.locator('.ar-result')).toContainText('3/3');
  await expect(b.locator('.ar-result')).toContainText('faqat sizga');
  await fits(b, 'natija');

  // kutubxonadan olindi — boshqalar uchun yo'q
  await s.goto('/#arena/blanka/' + id, { waitUntil: 'domcontentloaded' });
  await s.getByRole('button', { name: 'Kutubxonadan olish' }).click();
  await expect(s.locator('.ar-set-meta')).toContainText('Faqat siz');
  expect((await b.request.get('/api/arena?blanka=' + id)).status()).toBe(404);
  await s.request.post('/api/arena', { data: { op: 'dropSet', id }, headers: origin });
  await s.context().close();
  await b.context().close();
});

test('do‘stlarni chaqirish: tashkilotchi ham o‘ynaydi, do‘sti havola bilan kiradi', async ({
  browser,
}) => {
  const s = await user(browser, 'demo-student');
  // oldingi sinovdan qolgan ochiq xonalar chegaraga yetkazmasin
  const home = await (await s.request.get('/api/arena')).json();
  for (const r of home.active || [])
    await s.request.post('/api/arena', { data: { op: 'cancel', room: r.id }, headers: origin });
  await s.goto('/#arena/blanka', { waitUntil: 'domcontentloaded' });
  await s.locator('.ar-sets .ar-set', { hasText: 'Mantiqiy savollar' }).first().click();
  await s.getByRole('button', { name: 'O‘yin tashkil etish' }).click();
  await expect(s.locator('.ar-picked')).toContainText('Mantiqiy savollar');
  await s.locator('.ar-grid2 input[type=number]').fill('3');
  await expect(s.getByLabel('Men ham o‘ynayman')).toBeChecked();
  await s.getByRole('button', { name: 'Xonani ochish' }).click();
  await expect(s.locator('.ar-code')).toBeVisible();
  const code = (await s.locator('.ar-code').innerText()).replace(/\D/g, '');
  // ikkinchi xona ochilmaydi — ochiq xonaga qaytish tugmasi chiqadi
  const room = new URL(s.url()).hash;
  await s.goto('/#arena/yangi/brand', { waitUntil: 'domcontentloaded' });
  await expect(s.getByRole('button', { name: 'Xonani ochish' })).toBeDisabled();
  await s.getByRole('button', { name: 'Ochiq xonaga o‘tish' }).click();
  await expect.poll(() => new URL(s.url()).hash).toBe(room);
  const share = await s.locator('.ar-code-box a[href*="t.me/share"]').getAttribute('href');
  expect(decodeURIComponent(share!)).toContain('#arena/kod/' + code);

  const f = await user(browser, 'demo-admin', phone);
  await f.goto('/#arena/kod/' + code, { waitUntil: 'domcontentloaded' });
  await f.locator('.ar-join-nick').fill('Burgut');
  await f.locator('.ar-join').getByRole('button', { name: 'Kirish' }).click();
  await expect(f.locator('.ar-wait')).toBeVisible();
  await expect(s.locator('.ar-count b')).toHaveText('2');
  await s.getByRole('button', { name: 'Boshlash' }).click();
  // tashkilotchi javobini beradi; do'sti hali bermagan — to'g'ri javob ikkalasiga ham chiqmaydi
  await s.locator('.ar-opt').first().click();
  await expect(s.locator('.ar-accepted')).toBeVisible();
  await expect(s.locator('.ar-review')).toHaveCount(0);
  await expect(f.locator('.ar-review')).toHaveCount(0);
  // hamma javob berdi — savol o'zi yopiladi
  await f.locator('.ar-opt').first().click();
  await expect(f.locator('.ar-review')).toBeVisible();
  await expect(s.locator('.ar-review')).toBeVisible();
  s.once('dialog', (d) => d.accept());
  await s.getByRole('button', { name: 'Hozir yakunlash' }).click();
  await expect(f.locator('.ar-result')).toContainText('ballsiz');
  await expect(s.locator('.ar-result')).toBeVisible();
  await f.context().close();
  await s.context().close();
});

test('moderatsiya: yashirilgan blanka kutubxonadan ketadi, sababi egasiga ko‘rinadi', async ({
  browser,
}) => {
  const s = await user(browser, 'demo-student');
  const made = await s.request.post('/api/arena', {
    data: {
      op: 'saveSet',
      title: 'Yashiriladigan blanka',
      cat: 'fun',
      shared: true,
      by: '',
      qs: [1, 2, 3].map((n) => ({ q: 'Sinov savoli ' + n, a: ['Ha', 'Yo‘q'], c: 0 })),
    },
    headers: origin,
  });
  const { set } = await made.json();
  const a = await user(browser, 'demo-admin');
  await a.goto('/#arena/blanka/' + set, { waitUntil: 'domcontentloaded' });
  a.once('dialog', (d) => d.accept('Savollari takrorlangan'));
  await a.getByRole('button', { name: 'Yashirish' }).click();
  await expect(a.getByRole('button', { name: 'Kutubxonaga qaytarish' })).toBeVisible();
  await s.goto('/#arena/blanka/' + set, { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.ar-err').first()).toContainText('Savollari takrorlangan');
  const refuse = await s.request.post('/api/arena', {
    data: { op: 'hideSet', id: set, why: null },
    headers: origin,
  });
  expect(refuse.status()).toBe(403);
  await s.request.post('/api/arena', { data: { op: 'dropSet', id: set }, headers: origin });
  await a.context().close();
  await s.context().close();
});

test('dizaynlar: Arena ikkala dizaynda, tungi rejimda, rus va ingliz tilida buzilmaydi', async ({
  browser,
}) => {
  const a = await user(browser, 'demo-admin');
  await a.request.post('/api/skin', { data: { mode: 'all', access: 'all' } });
  const s = await user(browser, 'demo-student', phone);
  try {
    for (const [skin, theme, lang] of [
      ['asl', 'dark', 'ru'],
      ['daftar', 'light', 'en'],
      ['daftar', 'dark', 'ru'],
    ]) {
      expect((await s.request.put('/api/skin', { data: { skin } })).ok()).toBe(true);
      for (const r of ['arena', 'arena/blanka', 'arena/blanka/yangi', 'arena/yangi/classic']) {
        await s.goto('/#' + r, { waitUntil: 'domcontentloaded' });
        await s.evaluate(
          ([t, l]) => {
            localStorage.setItem('sq-theme', t);
            localStorage.setItem('sq-lang', l);
          },
          [theme, lang],
        );
        await s.reload({ waitUntil: 'domcontentloaded' });
        await expect(s.locator('.ar-hub, .ar-bank, .ar-create')).toBeVisible();
        await fits(s, [skin, theme, lang, r].join(' '));
      }
      if (skin === 'daftar') await expect(s.locator('html')).toHaveAttribute('data-skin', 'daftar');
    }
  } finally {
    await s.request.put('/api/skin', { data: { skin: 'asl' } });
    await a.request.post('/api/skin', { data: { mode: 'off', access: 'premium', default: 'asl' } });
    await s.context().close();
    await a.context().close();
  }
});
