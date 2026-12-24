import path from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { test, expect, type APIRequestContext, type Page } from '@playwright/test';
import { openStudio, unfold } from './studio-helper';

/* 🎨 06: Premium «Daftar» dizayni. Modul o'chiq holatda ro'yxatga olingan (menyu, qidiruv, havola va API —
   hammasida yopiq), faol obunachi ko'rib chiqadi, bekor qiladi, qo'llaydi va asl dizaynga qaytadi; muddat tugashi,
   ikki qurilma, bitta qurilmada hisob almashishi va server ishlamay qolishi. Asl dizaynda Premium rasm va
   shriftlar yuklanmaydi. */

const dir = path.join(__dirname, '..', 'artifacts', 'skins');
mkdirSync(dir, { recursive: true });

async function as(r: APIRequestContext, id: string) {
  await r.post('/api/auth/demo', { data: { id } });
}
async function admin(page: Page) {
  const r = page.context().browser()!.newContext({ baseURL: 'http://127.0.0.1:3200' });
  const c = await r;
  await as(c.request, 'demo-admin');
  return c;
}
async function setup(page: Page, o: { mode: 'off' | 'pilot' | 'all'; premium: boolean }) {
  const a = await admin(page);
  expect(
    (
      await a.request.post('/api/skin', {
        data: { mode: o.mode, groups: o.mode === 'pilot' ? ['AP-223'] : [] },
      })
    ).ok(),
  ).toBe(true);
  await as(page.request, 'demo-student');
  const me = (await (await page.request.get('/api/platform')).json()).user;
  await a.request.post('/api/platform', {
    data: { action: 'premiumAdmin', input: { op: 'revoke', uid: me.id } },
  });
  if (o.premium)
    expect(
      (
        await a.request.post('/api/platform', {
          data: {
            action: 'premiumAdmin',
            input: { op: 'grant', uid: me.id, name: me.name, days: 30 },
          },
        })
      ).ok(),
    ).toBe(true);
  return { a, me };
}
async function cleanup(page: Page) {
  const a = await admin(page);
  await as(page.request, 'demo-student');
  const me = (await (await page.request.get('/api/platform')).json()).user;
  await a.request.post('/api/platform', {
    data: { action: 'premiumAdmin', input: { op: 'revoke', uid: me.id } },
  });
  await a.request.post('/api/skin', { data: { mode: 'off', access: 'premium', default: 'asl' } });
  await a.close();
}
/** Asosiy fan mavzulari sahifasi (mavzu muqovalari shu yerda). */
async function topics(page: Page) {
  const d = await (await page.request.get('/api/platform')).json();
  const c = d.courses.find((x: { extra?: boolean }) => !x.extra) || d.courses[0];
  return '/#course/' + c.id;
}
const skinOf = (page: Page) => page.evaluate(() => document.documentElement.dataset.skin || '');
const premiumAssets = (urls: string[]) =>
  urls.filter((u) => u.includes('/skins/daftar/') && !u.endsWith('/skins/daftar/preview.webp'));

test.afterEach(async ({ page }) => cleanup(page));

test('the design module starts closed: no menu, search result, link or API', async ({ page }) => {
  const { a } = await setup(page, { mode: 'off', premium: true });
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.profile-hero')).toBeVisible();
  await expect(page.locator('#dizaynlar')).toHaveCount(0);
  // qidiruvda «Dizaynlar» chiqmaydi
  await page.locator('input[type="search"]').first().fill('dizayn');
  await expect(page.getByRole('option', { name: /dizayn/i })).toHaveCount(0);
  // to'g'ridan-to'g'ri havola
  await page.goto('/#dizaynlar', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.feature-closed')).toContainText('Bu bo‘lim hozircha yoqilmagan');
  // API: o'qish — asl dizayn; yozish — modul yo'qdek (404)
  expect(await (await page.request.get('/api/skin')).json()).toMatchObject({
    module: false,
    skin: 'asl',
  });
  const put = await page.request.put('/api/skin', { data: { skin: 'daftar' } });
  expect(put.status()).toBe(404);
  expect(await put.json()).toMatchObject({ code: 'MODULE_DISABLED' });
  expect(await skinOf(page)).toBe('');
  expect(premiumAssets(urls)).toEqual([]);

  // modul ochiq, lekin obuna yo'q: bo'lim, reklama yoki qulflangan karta ham yo'q; API — 403
  await a.request.post('/api/skin', { data: { mode: 'all' } });
  const me = (await (await page.request.get('/api/platform')).json()).user;
  await a.request.post('/api/platform', {
    data: { action: 'premiumAdmin', input: { op: 'revoke', uid: me.id } },
  });
  await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.profile-hero')).toBeVisible();
  await expect(page.locator('#dizaynlar')).toHaveCount(0);
  await page.goto('/#dizaynlar', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.feature-closed')).toBeVisible();
  expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).status()).toBe(403);
  expect((await page.request.put('/api/skin', { data: { skin: 'nomalum' } })).status()).toBe(400);
  // kirmagan foydalanuvchi yoza olmaydi; boshqa saytdan yuborilgan so'rov rad etiladi
  const guest = await page.context().browser()!.newContext({ baseURL: 'http://127.0.0.1:3200' });
  expect((await guest.request.put('/api/skin', { data: { skin: 'daftar' } })).status()).toBe(401);
  await guest.close();
  const cross = await page.request.put('/api/skin', {
    data: { skin: 'asl' },
    headers: { Origin: 'https://example.com' },
  });
  expect(cross.status()).toBe(403);
  const head = (await page.request.get('/api/skin')).headers();
  expect(head['cache-control']).toContain('private');
  expect(head['cache-control']).toContain('no-store');
  expect(premiumAssets(urls)).toEqual([]);
  await a.close();
});

test('an active subscriber previews, cancels, applies, changes the picture and returns to the original', async ({
  page,
}) => {
  const { a } = await setup(page, { mode: 'all', premium: true });
  const urls: string[] = [];
  page.on('request', (r) => urls.push(r.url()));
  // asl dizaynda Premium rasm va shriftlar yuklanmaydi (bosh sahifa va kurs sahifasi)
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.home-banner')).toBeVisible();
  await page.goto(await topics(page), { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.topic-art').first()).toBeVisible();
  await expect(page.locator('.topic-art.is-skin')).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(premiumAssets(urls)).toEqual([]);
  expect(await skinOf(page)).toBe('');

  await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
  const box = page.locator('#dizaynlar');
  await expect(box).toBeVisible();
  await expect(box.getByRole('radio')).toHaveCount(2);
  await expect(box.getByRole('radio', { name: /Asl dizayn/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await box.getByRole('radio', { name: /Daftar/ }).click();
  // ko'rib chiqish — faqat shu oynada, hech narsa yozilmaydi
  await box.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  await expect.poll(() => skinOf(page)).toBe('daftar');
  expect((await (await page.request.get('/api/skin')).json()).choice).toBe('asl');
  const bar = page.getByRole('region', { name: 'Dizaynni ko‘rib chiqish' });
  await expect(bar).toBeVisible();
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.daftar-home')).toBeVisible();
  await bar.getByRole('button', { name: 'Bekor qilish' }).click();
  await expect.poll(() => skinOf(page)).toBe('');
  await expect(page.locator('.home-banner')).toBeVisible();
  expect((await (await page.request.get('/api/skin')).json()).choice).toBe('asl');

  // qo'llash — server tasdiqlagach
  await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
  await box.getByRole('radio', { name: /Daftar/ }).click();
  await box.getByRole('button', { name: 'Qo‘llash' }).click();
  await expect(page.locator('.toast')).toContainText('Dizayn saqlandi');
  await expect.poll(() => skinOf(page)).toBe('daftar');
  expect((await (await page.request.get('/api/skin')).json()).choice).toBe('daftar');
  await expect(box.getByRole('radio', { name: /Daftar/ })).toContainText('Hozirgi');

  // yangilanganda ham — server tasdiqlagan tanlov
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  const home = page.locator('.daftar-home');
  await expect(home).toBeVisible();
  await expect(home.locator('.dh-hello')).toContainText('Salom, Madina!');
  await expect(home.locator('.dh-date')).not.toBeEmpty();
  await expect(home.locator('.dh-stat')).toHaveCount(3);
  await expect(home.locator('.dh-stats')).toContainText('AP-223 guruhi');
  await expect(home.getByRole('heading', { name: 'Bugungi ishlar' })).toBeVisible();
  await expect(home.getByRole('heading', { name: 'E’lonlar' })).toBeVisible();
  // kursga oid batafsil ma'lumot bosh sahifada yo'q (faqat «Kurslar»da)
  await expect(home).not.toContainText('G‘oyadan ilk biznesgacha');
  // Daftar shriftlari endi yuklandi
  await expect.poll(() => urls.some((u) => u.includes('/skins/daftar/fonts/'))).toBe(true);
  // kompyuterda menyu chapda; foydalanuvchi tepaga o'tkazsa — yuqori menyu va «Kabinet»
  await expect(page.locator('.daftar-nav')).toHaveCount(0);
  await expect(page.locator('.sidebar nav a[aria-current="page"]')).toHaveText('Bosh sahifa');
  await page.getByRole('button', { name: 'Menyuni tepaga o‘tkazish' }).click();
  await expect(page.locator('.daftar-nav a[aria-current="page"]')).toHaveText('Bosh sahifa');
  await expect(page.locator('.app-shell > .sidebar')).toHaveCount(0);
  // rasm ostida tugma va nuqtalar yo'q: rasm ikki marta bosilganda almashtiriladi
  await expect(home.locator('.dh-pic button')).toHaveCount(await home.locator('.dh-hint').count());
  for (const el of [home.locator('.dh-primary'), page.locator('.daftar-cabinet')]) {
    const b = (await el.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  // klaviatura fokusi ko'rinadi (3 px chiziq)
  await page.keyboard.press('Shift');
  await home.locator('.dh-primary').focus();
  expect(
    await home.locator('.dh-primary').evaluate((e) => {
      const c = getComputedStyle(e);
      return e.matches(':focus-visible') && c.outlineStyle !== 'none' && parseFloat(c.outlineWidth);
    }),
  ).toBeGreaterThanOrEqual(3);

  // rasm (07): oddiy bosish almashtirmaydi; bosib turib o'ngga surish — keyingisi; ← → ham; tanlov saqlanadi
  const stage = home.locator('.dh-pic-stage');
  const first = (await stage.getAttribute('data-hero'))!;
  await stage.click();
  await page.waitForTimeout(450);
  await expect(stage).toHaveAttribute('data-hero', first);
  const b = (await stage.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.3, b.y + b.height / 2);
  await page.mouse.down();
  await expect(stage).toHaveClass(/hs-armed/);
  await page.mouse.move(b.x + b.width * 0.8, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(stage).not.toHaveAttribute('data-hero', first);
  const second = (await stage.getAttribute('data-hero'))!;
  // almashish tugaguncha (≈300 ms) yangi buyruq qabul qilinmaydi — bitta harakat, bitta almashish
  await expect(stage).toHaveClass(/hs-idle/);
  await stage.focus();
  await page.keyboard.press('ArrowRight');
  // boshlang'ich rasm navbatdan tashqarida (masalan, neytral) bo'lishi mumkin — faqat almashganini tekshiramiz
  await expect(stage).not.toHaveAttribute('data-hero', second);
  await expect(stage).toHaveClass(/hs-idle/);
  await page.keyboard.press('ArrowLeft');
  await expect(stage).toHaveAttribute('data-hero', second);
  await expect
    .poll(async () => (await (await page.request.get('/api/skin')).json()).hero, { timeout: 8000 })
    .toBe(second);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.dh-pic-stage')).toHaveAttribute('data-hero', second);

  // kurs sahifasida — dizaynning mavzu muqovalari
  await page.goto(await topics(page), { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.topic-art.is-skin img').first()).toHaveAttribute(
    'src',
    /\/skins\/daftar\/cover-/,
  );

  // asl dizaynga qaytish — har doim mumkin
  await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
  await box.getByRole('button', { name: 'Asl dizaynga qaytish' }).click();
  await expect(page.locator('.toast')).toContainText('Asl dizayn qaytarildi');
  await expect.poll(() => skinOf(page)).toBe('');
  expect(await (await page.request.get('/api/skin')).json()).toMatchObject({
    choice: 'asl',
    hero: second,
  });
  await a.close();
});

test('expiry, a second device, an account switch and an outage never leak or lose anything', async ({
  page,
  browser,
}) => {
  const { a, me } = await setup(page, { mode: 'all', premium: true });
  expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
  const course = await topics(page);
  await page.goto(course, { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.topic-art.is-skin').first()).toBeVisible();
  await page.evaluate(() => ((window as unknown as { __keep: number }).__keep = 7));
  // obuna olib qo'yildi: sahifaga qaytilganda qayta tekshiriladi — asl dizayn, sahifa qayta yuklanmaydi
  await a.request.post('/api/platform', {
    data: { action: 'premiumAdmin', input: { op: 'revoke', uid: me.id } },
  });
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => skinOf(page)).toBe('');
  expect(await page.evaluate(() => (window as unknown as { __keep: number }).__keep)).toBe(7);
  expect(new URL(page.url()).hash).toBe(course.slice(1));
  await expect(page.locator('.topic-art.is-skin')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('Obuna tugadi');

  // uzilishdan keyin qayta obuna: talaba o'zi qayta yoqadi
  await a.request.post('/api/platform', {
    data: { action: 'premiumAdmin', input: { op: 'grant', uid: me.id, name: me.name, days: 30 } },
  });
  const phone = await browser.newContext({
    baseURL: 'http://127.0.0.1:3200',
    viewport: { width: 390, height: 844 },
    storageState: await page.context().storageState(),
  });
  const other = await phone.newPage();
  await other.goto('/#profile', { waitUntil: 'domcontentloaded' });
  const box = other.locator('#dizaynlar');
  await expect(box.locator('.skin-renew')).toContainText('qayta yoqishingiz mumkin');
  expect(await skinOf(other)).toBe('');
  await box.getByRole('radio', { name: /Daftar/ }).click();
  await box.getByRole('button', { name: 'Qo‘llash' }).click();
  await expect.poll(() => skinOf(other)).toBe('daftar');
  // birinchi qurilma internet tiklanganda yangi tanlovni oladi
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => skinOf(page)).toBe('daftar');
  await phone.close();

  // bitta qurilmada hisob almashdi: oldingi hisob dizayni yangisida bir lahza ham chiqmaydi
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.daftar-home')).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { __skins: string[] };
    w.__skins = [];
    new MutationObserver(() => w.__skins.push(document.documentElement.dataset.skin || '')).observe(
      document.documentElement,
      { attributes: true, attributeFilter: ['data-skin'] },
    );
  });
  await page.locator('.demo-banner select').selectOption('teacher');
  await expect(page.locator('.home-banner')).toBeVisible();
  await page.waitForTimeout(1500);
  const log = await page.evaluate(() => (window as unknown as { __skins: string[] }).__skins);
  expect(log[0]).toBe('');
  expect(log.slice(1).filter(Boolean)).toEqual([]);
  expect(await skinOf(page)).toBe('');

  // server ishlamasa: asl dizayn, saqlangan tanlov o'chmaydi, yolg'on «obuna tugadi» yo'q
  await as(page.request, 'demo-student');
  await page.route('**/api/skin', (r) => r.fulfill({ status: 503, body: '{"error":"x"}' }));
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.home-banner')).toBeVisible();
  await page.waitForTimeout(800);
  expect(await skinOf(page)).toBe('');
  await expect(page.locator('body')).not.toContainText(/Obuna tugadi|obunangiz tugadi/i);
  await page.unroute('**/api/skin');
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => skinOf(page)).toBe('daftar');
  await a.close();
});

test('Daftar fits 320–1440 px, dark mode and 200% zoom; screenshots for the record', async ({
  browser,
  page,
}) => {
  const { a } = await setup(page, { mode: 'all', premium: true });
  expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
  const state = await page.context().storageState();
  const sizes: [string, number, number, boolean][] = [
    ['320', 320, 720, false],
    ['360', 360, 760, false],
    ['390', 390, 844, false],
    ['768', 768, 1024, false],
    ['1440', 1440, 900, false],
    ['1440-tun', 1440, 900, true],
    ['390-tun', 390, 844, true],
    // 200% masshtab: 1440 px ekran 2 baravar kattalashtirilganda — 720 px CSS kenglik
    ['zoom200', 720, 450, false],
  ];
  for (const [name, width, height, dark] of sizes) {
    const ctx = await browser.newContext({
      baseURL: 'http://127.0.0.1:3200',
      viewport: { width, height },
      deviceScaleFactor: name === 'zoom200' ? 2 : 1,
      storageState: state,
    });
    const p = await ctx.newPage();
    if (dark) await p.addInitScript(() => localStorage.setItem('sq-theme', 'dark'));
    await p.goto('/#home', { waitUntil: 'domcontentloaded' });
    const home = p.locator('.daftar-home');
    await expect(home).toBeVisible();
    await expect(home.locator('.dh-pic img')).toBeVisible();
    await p.waitForTimeout(600);
    // gorizontal siljish yo'q; sarlavha va asosiy tugma birinchi ekranda (rasm ostida qolmaydi)
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    await expect(home.locator('.dh-hello')).toBeInViewport();
    await expect(home.locator('.dh-primary')).toBeInViewport();
    if (width <= 760) {
      const hello = (await home.locator('.dh-hello').boundingBox())!;
      const pic = (await home.locator('.dh-pic').boundingBox())!;
      expect(pic.y).toBeGreaterThan(hello.y);
      expect(pic.height).toBeLessThanOrEqual(260);
    }
    expect(await p.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(dark);
    await p.screenshot({ path: path.join(dir, `daftar-${name}.png`), fullPage: true });
    await ctx.close();
  }
  // sozlamalar oynasi
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#dizaynlar img').first()).toBeVisible();
  await page.locator('#dizaynlar').screenshot({ path: path.join(dir, 'dizaynlar.png') });
  // alohida sahifadan kabinetga qaytish havolasi bor
  await page.goto('/#dizaynlar', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { level: 1, name: 'Dizaynlar' })).toBeVisible();
  await page.locator('.cb-back').click();
  await expect(page).toHaveURL(/#profile$/);
  await a.close();
});

test('the administrator opens designs to a pilot group and changes pictures only for that design', async ({
  page,
  browser,
}) => {
  const { a } = await setup(page, { mode: 'off', premium: true });
  const adminPage = await a.newPage();
  let extra: string[] = [];
  try {
    await openStudio(adminPage, 'Dizaynlar kutubxonasi');
    const card = adminPage.getByRole('region', { name: 'Dizaynlar', exact: true });
    await expect(card.getByRole('radio', { name: /Yopiq/ })).toBeChecked();
    await card.getByRole('radio', { name: /Sinov guruhlari/ }).check();
    await card.getByLabel('Guruhlar (vergul bilan)').fill('AP-223');
    await card.getByRole('button', { name: 'Saqlash' }).click();
    await expect(adminPage.locator('.toast')).toContainText('Saqlandi');
    expect((await (await a.request.get('/api/skin')).json()).config).toMatchObject({
      mode: 'pilot',
      groups: ['AP-223'],
    });
    // dizayn rasmlari (07) — «Rasmlar kutubxonasi»: m1 muqovasi almashtiriladi, yangi bosh sahifa rasmi qo'shiladi
    const studio = await openStudio(adminPage, 'Rasmlar kutubxonasi');
    await unfold(studio, 'Daftar dizayni illustratsiyalari (foydalanuvchi tanlaydigan rasmlar)');
    const lib = adminPage.locator('#dizayn-rasmlari');
    await expect(lib.getByRole('tab', { name: 'Bosh sahifa' })).toBeVisible();
    const sample = readFileSync(
      path.join(__dirname, '..', '..', 'public/skins/daftar/cover-shop.webp'),
    );
    const cover = await a.request.put('/api/illustrations', {
      multipart: {
        id: 'daftar-cover-tad-asoslari-m1',
        file: { name: 'm1.webp', mimeType: 'image/webp', buffer: sample },
      },
    });
    expect(cover.ok()).toBe(true);
    const added = await a.request.put('/api/illustrations', {
      multipart: {
        skin: 'daftar',
        kind: 'hero',
        name: 'Sinov bosh rasmi',
        file: {
          name: 'h.webp',
          mimeType: 'image/webp',
          buffer: readFileSync(
            path.join(__dirname, '..', '..', 'public/skins/daftar/hero-neutral.webp'),
          ),
        },
      },
    });
    expect(added.ok()).toBe(true);
    extra = (
      (await (await a.request.get('/api/illustrations')).json()).items as {
        id: string;
        builtin: boolean;
      }[]
    )
      .filter((x) => !x.builtin)
      .map((x) => x.id);
    expect(extra).toHaveLength(1);

    // sinov guruhidagi obunachi: Daftar muqovasi — yangi rasm; tanlash oynasida — 4 ta rasm (surishda — 2 ta)
    expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
    await page.goto(await topics(page), { waitUntil: 'domcontentloaded' });
    const m1 = page.locator('[data-se-visual="/skins/daftar/cover-shop.webp"] img').first();
    await expect(m1).toHaveAttribute('src', /\/api\/site\/img\//);
    await page.goto('/#home', { waitUntil: 'domcontentloaded' });
    await page.locator('.dh-pic-stage').dblclick();
    await expect(page.getByRole('dialog').getByRole('radio')).toHaveCount(4);
    await page.keyboard.press('Escape');
    // asl dizaynda muqova o'zgarmagan
    expect((await page.request.put('/api/skin', { data: { skin: 'asl' } })).ok()).toBe(true);
    const fresh = await browser.newContext({
      baseURL: 'http://127.0.0.1:3200',
      storageState: await page.context().storageState(),
    });
    const other = await fresh.newPage();
    await other.goto(await topics(other), { waitUntil: 'domcontentloaded' });
    await expect(other.locator('.topic-art').first()).toBeVisible();
    await expect(other.locator('[data-se-visual="/skins/daftar/cover-shop.webp"]')).toHaveCount(0);
    await expect(other.locator('[data-se-original="/covers/m1.svg"] img').first()).toHaveAttribute(
      'src',
      '/covers/m1.svg',
    );
    await fresh.close();
    // yopish — hamma asl dizaynda
    await openStudio(adminPage, 'Dizaynlar kutubxonasi');
    await card.getByRole('radio', { name: /Yopiq/ }).check();
    await card.getByRole('button', { name: 'Saqlash' }).click();
    await expect
      .poll(async () => (await (await page.request.get('/api/skin')).json()).module)
      .toBe(false);
  } finally {
    const manage = (input: object) => a.request.post('/api/illustrations', { data: input });
    await manage({ op: 'revert', id: 'daftar-cover-tad-asoslari-m1', to: 0 });
    for (const id of extra) await manage({ op: 'delete', id, confirm: true });
    await a.close();
  }
});

test('the administrator opens Daftar to everyone without Premium and makes it the default look', async ({
  page,
}) => {
  const { a } = await setup(page, { mode: 'off', premium: false });
  const adminPage = await a.newPage();
  try {
    await page.goto('/#home', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.app-main')).toBeVisible();
    expect(await skinOf(page)).toBe('');
    await openStudio(adminPage, 'Dizaynlar kutubxonasi');
    const card = adminPage.getByRole('region', { name: 'Dizaynlar', exact: true });
    await card.getByRole('radio', { name: /Hammaga/ }).check();
    await expect(card.getByRole('radio', { name: /Faqat Premium/ })).toBeChecked();
    await expect(card.getByRole('radio', { name: /^Asl dizayn/ })).toBeChecked();
    await card.getByRole('radio', { name: /Hamma foydalanuvchilar/ }).check();
    await card.getByRole('radio', { name: /^Daftar/ }).check();
    // hujjat uchun rasm: yopishqoq sarlavha blok ustiga tushmasin
    await adminPage.addStyleTag({ content: '.app-header{position:static!important}' });
    await card.screenshot({ path: path.join(dir, 'admin-dizaynlar.png') });
    await card.getByRole('button', { name: 'Saqlash' }).click();
    await expect(adminPage.locator('.toast').last()).toContainText('Saqlandi');
    expect((await (await a.request.get('/api/skin')).json()).config).toMatchObject({
      mode: 'all',
      access: 'all',
      default: 'daftar',
    });

    // obunasiz talaba: o'zi hech narsa tanlamasa ham Daftar (avval «Asl dizayn»ni tanlagan bo'lsa ham)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.daftar-home')).toBeVisible();
    expect(await skinOf(page)).toBe('daftar');
    await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
    const settings = page.locator('#dizaynlar');
    await expect(settings).toBeVisible();
    await expect(settings.locator('.skin-tag')).toHaveCount(0);
    await expect(settings.getByRole('radio', { name: /Daftar/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    // asl dizaynga qaytish — har doim mumkin
    await settings.getByRole('button', { name: 'Asl dizaynga qaytish' }).click();
    await expect(page.locator('.toast').last()).toContainText('Asl dizayn qaytarildi');
    await expect.poll(() => skinOf(page)).toBe('');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#dizaynlar')).toBeVisible();
    expect(await skinOf(page)).toBe('');

    // administrator yana «Faqat Premium» qilsa — obunasizda bo'lim ham, Daftar ham yo'q
    await card.getByRole('radio', { name: /Faqat Premium/ }).check();
    await card.getByRole('button', { name: 'Saqlash' }).click();
    await expect
      .poll(async () => (await (await a.request.get('/api/skin')).json()).config.access)
      .toBe('premium');
    const loaded = page.waitForResponse(
      (r) => r.url().includes('/api/skin') && r.request().method() === 'GET',
    );
    await page.reload({ waitUntil: 'domcontentloaded' });
    expect((await (await loaded).json()).open).toBe(false);
    await expect(page.locator('#dizaynlar')).toHaveCount(0);
    expect(await skinOf(page)).toBe('');
  } finally {
    await a.close();
  }
});

test('Daftar top menu: nothing overlaps at any width or language, the rest and staff sections are under «Yana»', async ({
  page,
}) => {
  const { a } = await setup(page, { mode: 'all', premium: true });
  await a.request.post('/api/skin', { data: { mode: 'all', access: 'all' } });
  expect((await a.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
  const p = await a.newPage();
  await p.addInitScript(() => localStorage.setItem('sq-menu', 'top'));
  await p.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(p.locator('.daftar-nav')).toBeVisible();
  const overlaps = () =>
    p.evaluate(() => {
      const box = [
        ...document.querySelectorAll(
          '.daftar-brand, .daftar-nav > a, .daftar-more > button, .app-header .search-wrap, .header-actions, .daftar-cabinet',
        ),
      ]
        .filter((e) => e.getClientRects().length)
        .map((e) => ({ t: e.textContent, b: e.getBoundingClientRect() }))
        .sort((x, y) => x.b.left - y.b.left);
      return box
        .filter((x, i) => (i && x.b.left < box[i - 1].b.right - 0.5) || x.b.right > innerWidth)
        .map((x) => x.t);
    });
  for (const lang of ['ru', 'uz']) {
    await p.setViewportSize({ width: 1300, height: 800 });
    await p.locator('.app-header .language-switch').selectOption(lang);
    for (const width of [1100, 1265, 1280, 1440, 1920]) {
      await p.setViewportSize({ width, height: 800 });
      await expect.poll(overlaps, { message: lang + ' ' + width }).toEqual([]);
    }
  }
  // 🖥 katta ekranda sahifa butun oynani egallaydi, rasm esa bir ekranga sig'adi
  const home = (await p.locator('.daftar-home').boundingBox())!;
  expect(home.width).toBeGreaterThan(1920 * 0.93);
  expect((await p.locator('.dh-pic-stage').boundingBox())!.height).toBeLessThan(700);
  const more = p.locator('.daftar-more');
  await more.getByRole('button', { name: 'Yana' }).click();
  await more.getByRole('link', { name: 'Boshqaruv' }).click();
  await expect(p).toHaveURL(/#admin/);
  await expect(more.getByRole('link', { name: 'Boshqaruv' })).toBeHidden();
  await a.request.put('/api/skin', { data: { skin: 'asl' } });
});
