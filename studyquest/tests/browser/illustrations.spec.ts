import path from 'node:path';
import { mkdirSync } from 'node:fs';
import {
  test,
  expect,
  type APIRequestContext,
  type Browser,
  type CDPSession,
  type Page,
} from '@playwright/test';
import { openStudio, unfold } from './studio-helper';

/* 🖼 07: bosh sahifa rasmi (bosib turib o'ngga surish), rasm tanlash, bir martalik ko'rsatma, internetsiz saqlash,
   hisob almashishi, administrator kutubxonasi va 27 ta mavzu muqovasi. Telefon — Chromium emulyatsiyasi (haqiqiy
   Android/iPhone emas). Hisoblar — demo (o'ylab topilgan). */

const BASE = 'http://127.0.0.1:3200';
// skrinshotlar git'ga tushmaydi; hujjatdagilari (docs/unistay/screenshots-07) shulardan tanlab olingan
const shots = path.join(__dirname, '..', 'artifacts', 'screenshots-07');

async function as(r: APIRequestContext, id: string) {
  await r.post('/api/auth/demo', { data: { id } });
}
async function adminContext(browser: Browser, viewport = { width: 1366, height: 900 }) {
  const c = await browser.newContext({ baseURL: BASE, viewport });
  await as(c.request, 'demo-admin');
  return c;
}
/** Daftar ochiq, demo talaba — faol obunachi va Daftar qo'llangan. */
async function subscriber(browser: Browser, page: Page) {
  const a = await adminContext(browser);
  expect((await a.request.post('/api/skin', { data: { mode: 'all' } })).ok()).toBe(true);
  await as(page.request, 'demo-student');
  const me = (await (await page.request.get('/api/platform')).json()).user;
  await a.request.post('/api/platform', {
    data: { action: 'premiumAdmin', input: { op: 'grant', uid: me.id, name: me.name, days: 30 } },
  });
  expect((await page.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
  return { a, me };
}
async function cleanup(browser: Browser) {
  const a = await adminContext(browser);
  const s = await browser.newContext({ baseURL: BASE });
  await as(s.request, 'demo-student');
  const me = (await (await s.request.get('/api/platform')).json()).user;
  await a.request.post('/api/platform', {
    data: { action: 'premiumAdmin', input: { op: 'revoke', uid: me.id } },
  });
  await a.request.post('/api/skin', { data: { mode: 'off', access: 'premium', default: 'asl' } });
  // test qo'shgan rasmlar o'chiriladi, tayyor rasmlar asliga qaytadi
  const lib = await (await a.request.get('/api/illustrations')).json();
  for (const x of lib.items as {
    id: string;
    builtin: boolean;
    version: number;
    status: string;
  }[]) {
    if (!x.builtin)
      await a.request.post('/api/illustrations', {
        data: { op: 'delete', id: x.id, confirm: true },
      });
    else {
      if (x.version > 0)
        await a.request.post('/api/illustrations', { data: { op: 'revert', id: x.id, to: 0 } });
      if (x.status !== 'active')
        await a.request.post('/api/illustrations', {
          data: { op: 'update', id: x.id, status: 'active' },
        });
    }
  }
  await a.request.post('/api/illustrations', {
    data: { op: 'default', skin: 'daftar', hero: 'random' },
  });
  await a.close();
  await s.close();
}
const hero = (page: Page) => page.locator('.dh-pic-stage');
const serverHero = async (page: Page) => (await (await page.request.get('/api/skin')).json()).hero;
async function home(page: Page) {
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(hero(page)).toBeVisible();
  await expect(hero(page)).toHaveClass(/hs-idle/);
}

/* ---------- barmoq bilan (CDP orqali haqiqiy touch hodisalari) ---------- */
type Pt = [number, number];
const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', pts: Pt[]) =>
  cdp.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: pts.map(([x, y], id) => ({ x, y, id })),
  });
async function drag(page: Page, cdp: CDPSession, from: Pt, to: Pt, hold: number, steps = 8) {
  await touch(cdp, 'touchStart', [from]);
  if (hold) await page.waitForTimeout(hold);
  for (let i = 1; i <= steps; i++)
    await touch(cdp, 'touchMove', [
      [from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps],
    ]);
  await touch(cdp, 'touchEnd', []);
}

test.describe.configure({ mode: 'serial' });
test.afterAll(async ({ browser }) => cleanup(browser));

test('the first visit shows the tip once; a phone swipe needs a 300 ms hold, one tap or a scroll never swaps, two taps open the picker', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    baseURL: BASE,
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await subscriber(browser, page);
  const fresh = (await (await page.request.get('/api/skin')).json()).hint as boolean;
  await home(page);
  const tip = page
    .getByRole('note')
    .filter({ hasText: 'Rasmni almashtirish uchun ustiga 2 marta bosing' });
  // ko'rsatma faqat birinchi marta (shu serverda oldin yopilgan bo'lsa — qaytib chiqmaydi)
  await expect(tip).toHaveCount(fresh ? 1 : 0);
  if (fresh) {
    await expect(tip.locator('.dh-hint-tap circle')).toHaveCount(3);
    // asosiy matn va tugmalarni yopmaydi
    const t = (await tip.boundingBox())!;
    const cta = (await page.locator('.dh-primary').boundingBox())!;
    expect(t.y > cta.y + cta.height || t.y + t.height < cta.y).toBe(true);
  }
  // brauzer qo'li: sahifa vertikal suriladi va ikki barmoq bilan kattalashtiriladi
  expect(await hero(page).evaluate((e) => getComputedStyle(e).touchAction)).toBe(
    'pan-y pinch-zoom',
  );
  expect(await hero(page).locator('img').getAttribute('draggable')).toBe('false');

  const cdp = await ctx.newCDPSession(page);
  const b = (await hero(page).boundingBox())!;
  const mid: Pt = [b.x + b.width * 0.3, b.y + b.height / 2];
  const first = (await hero(page).getAttribute('data-hero'))!;
  // 1) oddiy bosish — almashmaydi
  await drag(page, cdp, mid, mid, 60, 1);
  await page.waitForTimeout(400);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // ikki marta tegish — tanlash oynasi ochiladi, rasm hali almashmagan
  await drag(page, cdp, mid, mid, 40, 1);
  await drag(page, cdp, mid, mid, 40, 1);
  await expect(page.getByRole('dialog', { name: 'Bosh sahifa rasmi' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  // 2) ushlamasdan tez surish — almashmaydi
  await drag(page, cdp, mid, [mid[0] + b.width * 0.5, mid[1]], 0);
  await page.waitForTimeout(400);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  // 3) vertikal surish — sahifa aylanadi, rasm almashmaydi
  await page.evaluate(() => window.scrollTo(0, 0));
  const y0 = await page.evaluate(() => window.scrollY);
  await drag(page, cdp, [mid[0], mid[1] + 60], [mid[0], mid[1] - 240], 0, 12);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(y0 + 40);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(300);
  const c = (await hero(page).boundingBox())!;
  const at: Pt = [c.x + c.width * 0.3, c.y + c.height / 2];
  // 4) ikki barmoq — bekor
  await touch(cdp, 'touchStart', [at, [at[0] + 60, at[1]]]);
  await page.waitForTimeout(350);
  await touch(cdp, 'touchMove', [
    [at[0] + 150, at[1]],
    [at[0] + 210, at[1]],
  ]);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(400);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  // 5) bosib turib, ozgina (20% dan kam) surish — joyiga qaytadi
  await drag(page, cdp, at, [at[0] + c.width * 0.1, at[1]], 380, 4);
  await page.waitForTimeout(400);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  // 6) 300 ms bosib turib o'ngga surish — keyingi rasm, ko'rsatma yo'qoladi, hisobga yoziladi
  await touch(cdp, 'touchStart', [at]);
  await page.waitForTimeout(380);
  await expect(hero(page)).toHaveClass(/hs-armed/);
  for (let i = 1; i <= 8; i++)
    await touch(cdp, 'touchMove', [[at[0] + (c.width * 0.45 * i) / 8, at[1]]]);
  await touch(cdp, 'touchEnd', []);
  await expect(hero(page)).not.toHaveAttribute('data-hero', first);
  const second = (await hero(page).getAttribute('data-hero'))!;
  await expect(tip).toHaveCount(0);
  await expect.poll(() => serverHero(page)).toBe(second);
  expect((await (await page.request.get('/api/skin')).json()).hint).toBe(false);
  // qayta ochilganda ko'rsatma yo'q, tanlangan rasm — o'sha
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(hero(page)).toHaveAttribute('data-hero', second);
  await expect(tip).toHaveCount(0);
  mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: path.join(shots, 'phone-390-home.png') });
  expect(errors).toEqual([]);
  await ctx.close();
});

test('mouse and keyboard: a quick drag, a short hold or the context menu never swap; one swap per gesture', async ({
  browser,
  page,
}) => {
  await subscriber(browser, page);
  await home(page);
  const b = (await hero(page).boundingBox())!;
  const y = b.y + b.height / 2;
  const first = (await hero(page).getAttribute('data-hero'))!;
  // bosib turmasdan surish — rasm emas, hech narsa
  await page.mouse.move(b.x + b.width * 0.2, y);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.8, y, { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  // bosib turish paytida brauzer menyusi chiqmaydi; Esc yo'q — qo'yib yuborish = bekor (surilmagan)
  await page.mouse.move(b.x + b.width * 0.3, y);
  await page.mouse.down();
  await expect(hero(page)).toHaveClass(/hs-armed/);
  expect(
    await hero(page).evaluate((e) => {
      const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      e.dispatchEvent(ev);
      return ev.defaultPrevented;
    }),
  ).toBe(true);
  await page.mouse.up();
  await expect(hero(page)).toHaveClass(/hs-idle/);
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  // bitta uzun surish — faqat bitta almashish
  await page.mouse.move(b.x + b.width * 0.1, y);
  await page.mouse.down();
  await expect(hero(page)).toHaveClass(/hs-armed/);
  await page.mouse.move(b.x + b.width * 0.95, y, { steps: 10 });
  await page.mouse.up();
  await expect(hero(page)).toHaveClass(/hs-idle/);
  const second = (await hero(page).getAttribute('data-hero'))!;
  expect(second).not.toBe(first);
  // klaviatura: ← → almashtiradi, Enter tanlash oynasini ochadi
  await hero(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(hero(page)).toHaveAttribute('data-hero', first);
  await expect(hero(page)).toHaveClass(/hs-idle/);
  await page.keyboard.press('ArrowLeft');
  await expect(hero(page)).toHaveAttribute('data-hero', second);
  await expect.poll(() => serverHero(page)).toBe(second);
});

test('the picker, Kabinet settings, a second device, an account switch and offline sync keep the right picture', async ({
  browser,
  page,
}) => {
  await subscriber(browser, page);
  await home(page);
  // tanlash oynasi: neytral faqat shu yerda
  await hero(page).dblclick();
  const dlg = page.getByRole('dialog', { name: 'Bosh sahifa rasmi' });
  await expect(dlg.getByRole('radio')).toHaveCount(3);
  await dlg.getByRole('radio', { name: /Neytral/ }).click();
  await expect(dlg).toBeHidden();
  await expect(hero(page)).toHaveAttribute('data-hero', 'neutral');
  await expect.poll(() => serverHero(page)).toBe('neutral');
  // ikkinchi qurilma — o'sha rasm
  const other = await browser.newContext({ baseURL: BASE, viewport: { width: 1366, height: 900 } });
  const p2 = await other.newPage();
  await as(p2.request, 'demo-student');
  await home(p2);
  await expect(hero(p2)).toHaveAttribute('data-hero', 'neutral');
  await other.close();
  // Kabinet → Sozlamalar → Bosh sahifa rasmi
  await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
  const box = page.locator('#bosh-sahifa-rasmi');
  await expect(box.getByRole('heading', { name: 'Bosh sahifa rasmi' })).toBeVisible();
  await box.getByRole('radio', { name: /Talaba qiz/ }).click();
  await expect(page.locator('.toast')).toContainText('Rasm saqlandi');
  await expect(box.getByRole('radio', { name: /Talaba qiz/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  expect(await serverHero(page)).toBe('girl');

  // internet yo'q: rasm darhol almashadi, qurilmada kutadi, internet qaytganda hisobga yoziladi
  await home(page);
  const uid = (await (await page.request.get('/api/platform')).json()).user.id;
  await page.context().setOffline(true);
  await hero(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(hero(page)).toHaveAttribute('data-hero', 'boy');
  await expect(page.locator('.toast')).toContainText('Internet yo‘q');
  const pending = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) || 'null')?.hero ?? null,
      'sq-home-art:' + uid,
    );
  expect(await pending()).toBe('boy');
  await page.context().setOffline(false);
  expect(await serverHero(page)).toBe('girl');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(hero(page)).toHaveAttribute('data-hero', 'boy');
  await expect.poll(() => serverHero(page)).toBe('boy');
  await expect.poll(pending).toBeNull();

  // bitta brauzerda boshqa hisob: talabaning rasmi va kutayotgan tanlovi o'tmaydi
  await page.evaluate(
    (k) => localStorage.setItem(k, JSON.stringify({ hero: 'neutral', at: Date.now() })),
    'sq-home-art:' + uid,
  );
  await as(page.request, 'demo-teacher');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('.app-shell')).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(hero(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.dataset.skin || '')).toBe('');
  // talabaga qaytdi: kutayotgan tanlov faqat o'z hisobiga yoziladi
  await as(page.request, 'demo-student');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await home(page);
  await expect(hero(page)).toHaveAttribute('data-hero', 'neutral');
  await expect.poll(() => serverHero(page)).toBe('neutral');
});

test('reduced motion swaps at once; a weak device gets the light mode; the original design loads no Daftar art', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ baseURL: BASE, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'deviceMemory', { get: () => 1 }));
  const page = await ctx.newPage();
  await subscriber(browser, page);
  await home(page);
  expect(await page.evaluate(() => document.documentElement.dataset.lite)).toBe('1');
  const phases: string[] = [];
  await page.exposeFunction('seen', (c: string) => phases.push(c));
  await hero(page).evaluate((e) =>
    new MutationObserver(() =>
      (window as unknown as { seen: (c: string) => void }).seen(e.className),
    ).observe(e, {
      attributes: true,
    }),
  );
  const first = await hero(page).getAttribute('data-hero');
  await hero(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect(hero(page)).not.toHaveAttribute('data-hero', first!);
  expect(phases.some((c) => /hs-(out|in)/.test(c))).toBe(false);
  // tanlov serverga yozilsin: oyna erta yopilsa, keyingi sinovga oldingi rasm qolib ketardi
  await expect.poll(() => serverHero(page)).not.toBe(first);
  // doimiy bezak animatsiyalari to'xtagan, kirish animatsiyasi yo'q
  expect(await page.locator('.dh-hello').evaluate((e) => getComputedStyle(e).animationName)).toBe(
    'none',
  );
  await ctx.close();

  // asl dizayn: Daftar rasmlari, AVIF va ikonkalari so'ralmaydi
  const asl = await browser.newContext({ baseURL: BASE });
  const p = await asl.newPage();
  await as(p.request, 'demo-student');
  expect((await p.request.put('/api/skin', { data: { skin: 'asl' } })).ok()).toBe(true);
  const urls: string[] = [];
  p.on('request', (r) => urls.push(r.url()));
  for (const r of ['/#home', '/#course/tad-asoslari', '/#arena', '/#library'])
    await p.goto(r, { waitUntil: 'domcontentloaded' }).then(() => p.waitForTimeout(1500));
  expect(
    urls.filter((u) => u.includes('/skins/daftar/') && !u.endsWith('/skins/daftar/preview.webp')),
  ).toEqual([]);
  await asl.close();
});

test('the administrator uploads, crops, tries, replaces, reverts, archives and deletes in the picture library', async ({
  browser,
  page,
}) => {
  await subscriber(browser, page);
  const a = await adminContext(browser);
  const admin = await a.newPage();
  // har xabar qancha ko'ringanini yozib boramiz: yangi xabarni oldingisining taymeri erta o'chirmasligi kerak
  await admin.addInitScript(() => {
    const log: [number, string | null][] = [];
    (window as unknown as { __toasts: typeof log }).__toasts = log;
    new MutationObserver(() => {
      const t = document.querySelector('.toast')?.textContent ?? null;
      if (!log.length || log[log.length - 1][1] !== t) log.push([performance.now(), t]);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  const studio = await openStudio(admin, 'Rasmlar kutubxonasi');
  await unfold(studio, 'Daftar dizayni illustratsiyalari (talaba tanlaydigan rasmlar)');
  const lib = admin.locator('#dizayn-rasmlari');
  await expect(lib.getByRole('heading', { name: 'Rasmlar kutubxonasi' })).toBeVisible();
  await expect(lib.locator('.ill-item')).toHaveCount(3);
  for (const [tab, n] of [
    ['Bo‘limlar', 5],
    ['Mavzu muqovalari', 15],
  ] as const) {
    await lib.getByRole('tab', { name: tab }).click();
    await expect(lib.locator('.ill-item')).toHaveCount(n);
  }
  await lib.getByRole('tab', { name: 'Bosh sahifa' }).click();
  // yangi rasm: fayl, nom, qirqish, kompyuter va telefonda sinash, saqlash
  await lib.getByRole('button', { name: 'Yangi rasm yuklash' }).click();
  const up = admin.locator('dialog.ill-dialog[open]').last();
  await up
    .locator('input[type=file]')
    .setInputFiles(path.join(__dirname, '..', '..', 'public/skins/daftar/hero-neutral.webp'));
  await up.getByLabel('Nomi').fill('Sinov kutubxona rasmi');
  await up.getByText('Rasmni qirqish').click();
  await expect(up.getByRole('slider', { name: /Qirqish ramkasi/ })).toBeVisible();
  await up.getByRole('slider', { name: /Qirqish ramkasi/ }).press('ArrowLeft');
  await up.getByRole('button', { name: 'Kompyuter va telefonda sinash' }).click();
  const tryIt = admin.getByRole('dialog', { name: /Sinab ko‘rish/ });
  await expect(tryIt.locator('figure')).toHaveCount(2);
  await tryIt.getByRole('button', { name: 'Yopish' }).click();
  await expect(tryIt).toBeHidden();
  await expect(up).toBeVisible();
  await up.getByRole('button', { name: 'Saqlash' }).click();
  await expect(admin.locator('.toast')).toContainText('Rasm qo‘shildi');
  const item = lib
    .locator('.ill-item')
    .filter({ has: admin.locator('.ill-badge', { hasText: 'Qo‘shilgan' }) });
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('v1');
  await expect(item.getByRole('button', { name: 'Oldingi rasmga qaytish' })).toHaveCount(0);
  // talaba uni tanlash oynasida ko'radi (surish navbatida emas) — sahifa keyingi ochilishida
  await home(page);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await home(page);
  await hero(page).dblclick();
  await page
    .getByRole('dialog')
    .getByRole('radio', { name: /Sinov kutubxona rasmi/ })
    .click();
  await expect.poll(() => serverHero(page)).toMatch(/^u/);
  // almashtirish → v2, oldingisiga qaytish → v1
  await item.getByRole('button', { name: 'Almashtirish' }).click();
  const rep = admin.locator('dialog.ill-dialog[open]').last();
  await rep
    .locator('input[type=file]')
    .setInputFiles(path.join(__dirname, '..', '..', 'public/skins/daftar/hero-girl.webp'));
  await rep.getByRole('button', { name: 'Saqlash' }).click();
  await expect(admin.locator('.toast')).toContainText('Rasm almashtirildi');
  await expect(item).toContainText('v2');
  await expect(item).toContainText('1 ta foydalanuvchi');
  await item.getByRole('button', { name: 'Oldingi rasmga qaytish' }).click();
  await expect(item).toContainText('v1');
  // arxiv: talaba standart rasmni ko'radi, tanlovi saqlanadi
  await item.getByRole('button', { name: 'Arxivlash' }).click();
  await expect(admin.locator('.toast')).toContainText('Arxivlandi');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await home(page);
  await expect(hero(page)).toHaveAttribute('data-hero', /^(boy|girl)$/);
  await lib.getByRole('tab', { name: 'Arxiv' }).click();
  const archived = lib
    .locator('.ill-item')
    .filter({ has: admin.locator('.ill-badge', { hasText: 'Qo‘shilgan' }) });
  // o'chirishdan oldin qayerda ishlatilgani ko'rsatiladi
  await archived.getByRole('button', { name: 'O‘chirish' }).click();
  const del = admin.getByRole('dialog', { name: 'Rasmni o‘chirish' });
  await expect(del).toContainText('1 ta foydalanuvchi');
  await del.getByRole('button', { name: 'Baribir o‘chirish' }).click();
  await expect(archived).toHaveCount(0);
  await lib.getByRole('tab', { name: 'Tarix' }).click();
  await expect(lib.locator('.ill-log li').first()).toContainText('Sinov kutubxona rasmi');
  // tayyor muqovani almashtirish va asliga qaytarish (talabaning kurs sahifasida ko'rinadi)
  await lib.getByRole('tab', { name: 'Mavzu muqovalari' }).click();
  const m1 = lib.locator('.ill-item').first();
  await m1.getByRole('button', { name: 'Almashtirish' }).click();
  const cov = admin.locator('dialog.ill-dialog[open]').last();
  await cov
    .locator('input[type=file]')
    .setInputFiles(path.join(__dirname, '..', '..', 'public/skins/daftar/cover-team.webp'));
  await cov.getByRole('button', { name: 'Saqlash' }).click();
  // versiya raqami doim o'sadi (tarixda oldingi almashtirishlar qolishi mumkin)
  await expect(m1).toContainText(/v[1-9]/);
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(
    page.locator('[data-se-visual="/skins/daftar/cover-shop.webp"] img').first(),
  ).toHaveAttribute('src', /\/api\/site\/img\/il-/);
  const ver = async () => Number(/v(\d+)/.exec((await m1.textContent()) || '')![1]);
  const replaced = await ver();
  await m1.getByRole('button', { name: 'Oldingi rasmga qaytish' }).click();
  // bitta oldingi versiyaga qaytadi (toza serverda — asl tayyor rasm, v0)
  await expect.poll(ver).toBeLessThan(replaced);
  // yana bossa — asl tayyor rasmgacha qaytadi; v0 da tugma yo'qoladi
  while ((await ver()) > 0) {
    const before = await ver();
    await m1.getByRole('button', { name: 'Oldingi rasmga qaytish' }).click();
    await expect.poll(ver).toBeLessThan(before);
  }
  await expect(m1.getByRole('button', { name: 'Oldingi rasmga qaytish' })).toHaveCount(0);
  mkdirSync(shots, { recursive: true });
  await admin.setViewportSize({ width: 1366, height: 1100 });
  await lib.getByRole('tab', { name: 'Bosh sahifa' }).click();
  await lib.screenshot({ path: path.join(shots, 'admin-library-1366.png') });
  // o'z-o'zidan yopilgan har bir xabar kamida 4 s ko'rindi (4,5 s; yangi xabar kelsa — almashadi)
  const toasts = await admin.evaluate(
    () => (window as unknown as { __toasts: [number, string | null][] }).__toasts,
  );
  const cut = toasts.flatMap(([t, s], i) =>
    s && toasts[i + 1]?.[1] === null && toasts[i + 1][0] - t < 4000
      ? [`${s} (${Math.round(toasts[i + 1][0] - t)} ms)`]
      : [],
  );
  expect(toasts.filter(([, s]) => s).length).toBeGreaterThan(3);
  expect(cut).toEqual([]);
  await a.close();
});

test('all 27 topics open in Daftar; a cover that fails to load falls back to the standard one', async ({
  browser,
  page,
}) => {
  await subscriber(browser, page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const d = await (await page.request.get('/api/platform')).json();
  const lessons = (d.lessons as { id: string; courseId: string; title: string }[]).filter((l) =>
    ['tad-asoslari', 'restoran'].includes(l.courseId),
  );
  expect(lessons).toHaveLength(27);
  for (const l of lessons) {
    await page.goto('/#lesson/' + l.id, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main :is(h1, h2)').first(), l.id).toContainText(
      l.title.slice(0, 16),
      {
        timeout: 15000,
      },
    );
  }
  // har ikkala kursda muqovalar: Daftar'da 15 ta dizayn muqovasi, restoranda — standart
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.topic-art.is-skin img')).toHaveCount(15);
  // muqovalar «lazy» — har birini ekranga olib kelamiz, shunda yuklanadi
  for (const img of await page.locator('.topic-art.is-skin img').all())
    await img.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      page
        .locator('.topic-art.is-skin img')
        .evaluateAll(
          (xs) =>
            xs.filter(
              (x) => (x as HTMLImageElement).complete && (x as HTMLImageElement).naturalWidth > 0,
            ).length,
        ),
    )
    .toBe(15);
  // telefon uchun kichik nusxa ham bor (srcset)
  expect(await page.locator('.topic-art.is-skin img').first().getAttribute('srcset')).toMatch(
    /-360\.webp 360w/,
  );
  await page.goto('/#course/restoran', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.topic-art').first()).toBeVisible();
  await expect(page.locator('.topic-art.is-skin')).toHaveCount(0);
  // rasm yuklanmasa — dars baribir ochiladi, o'rnida standart muqova
  await page.route(/\/skins\/daftar\/cover-shop/, (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-se-visual="/skins/daftar/cover-shop.webp"]')).toHaveCount(0);
  await expect(page.locator('.topic-art.is-skin')).toHaveCount(14);
  await page.locator('.lesson-card').first().click();
  await expect.poll(() => new URL(page.url()).hash).toBe('#lesson/m1');
  expect(errors).toEqual([]);
});

const WIDTHS = [320, 360, 375, 390, 414, 768, 1024, 1366, 1440, 1920];
test('Daftar home fits every width from 320 to 1920 px without sideways scroll or overlap; screenshots', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await subscriber(browser, page);
  mkdirSync(shots, { recursive: true });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const scheme of ['light', 'dark'] as const) {
    await page.goto('/#home', { waitUntil: 'domcontentloaded' });
    await page.evaluate((t) => localStorage.setItem('sq-theme', t), scheme);
    await page.reload({ waitUntil: 'domcontentloaded' });
    for (const w of WIDTHS) {
      if (scheme === 'dark' && ![390, 1366].includes(w)) continue;
      await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
      await home(page);
      expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(
        scheme === 'dark',
      );
      const m = await page.evaluate(() => {
        const r = (s: string) => document.querySelector(s)?.getBoundingClientRect();
        const pic = r('.dh-pic-stage')!,
          text = r('.dh-hero-text')!,
          stats = r('.dh-stats')!,
          img = document.querySelector('.dh-pic-stage img') as HTMLImageElement;
        const over = (a: DOMRect, b: DOMRect) =>
          a.left < b.right - 1 &&
          b.left < a.right - 1 &&
          a.top < b.bottom - 1 &&
          b.top < a.bottom - 1;
        return {
          scroll: document.documentElement.scrollWidth - window.innerWidth,
          overlap: over(pic, text) || over(pic, stats),
          fit: getComputedStyle(img).objectFit,
          // tungi rejimda rasm ranglari teskari qilinmaydi (invert yo'q), fon shaffof qoladi
          filter:
            getComputedStyle(img).filter +
            ' ' +
            getComputedStyle(img.closest('.dh-pic-stage')!).filter,
          order: [text.top, pic.top, stats.top],
          side: pic.left > text.left + 10,
        };
      });
      expect(m.scroll, `${w}px`).toBeLessThanOrEqual(0);
      expect(m.overlap, `${w}px`).toBe(false);
      expect(m.fit).toBe('contain');
      expect(m.filter).not.toMatch(/invert/);
      // telefonda: salom va tugma → rasm → ko'rsatkichlar; kompyuterda rasm o'ngda
      if (w < 1100) expect(m.order[0] < m.order[1] && m.order[1] < m.order[2], `${w}px`).toBe(true);
      else expect(m.side, `${w}px`).toBe(true);
      await page.screenshot({
        path: path.join(shots, `home-${w}${scheme === 'dark' ? '-dark' : ''}.png`),
      });
    }
  }
  await ctx.close();
});

test('the chosen picture changes nothing in the profile, avatar, points or rating; all 23 Daftar pictures load', async ({
  browser,
  page,
}) => {
  await subscriber(browser, page);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const profile = async () => {
    await page.goto('/#profile', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.profile-avatar')).toBeVisible();
    const user = (await (await page.request.get('/api/platform')).json()).user;
    return {
      avatar: await page.locator('.profile-avatar').innerText(),
      hero: await page.locator('.profile-hero').innerText(),
      user: [
        user.name,
        user.role,
        user.classId,
        user.points,
        user.academicPoints,
        user.leaderboardVisible,
      ],
    };
  };
  const stats = async () => {
    await home(page);
    // guruh reytingi alohida so'rov bilan keyinroq keladi — kelguncha kutamiz
    await expect(page.locator('.dh-stats')).toContainText('Guruh reytingi');
    return page.locator('.dh-stats').innerText();
  };
  const before = { ...(await profile()), stats: await stats() };
  // rasmni almashtirish (klaviatura) va tanlash oynasidan boshqasini tanlash
  const was = await serverHero(page);
  await hero(page).focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => serverHero(page)).not.toBe(was);
  await expect(hero(page)).toHaveClass(/hs-idle/);
  await hero(page).dblclick();
  await page.getByRole('dialog').getByRole('radio', { name: 'Neytral chizma' }).click();
  await expect.poll(() => serverHero(page)).toBe('neutral');
  const after = { stats: await stats(), ...(await profile()) };
  expect(after).toEqual(before);

  // 23 ta tayyor rasm (3 bosh sahifa, 5 bo'lim, 15 muqova): har bir o'lchami va formati brauzerda ochiladi
  const art = (await (await page.request.get('/api/skin')).json()).art.items as {
    kind: string;
    builtin: boolean;
    src: string;
    small?: string;
    avif?: string;
    avifSmall?: string;
    thumb?: string;
  }[];
  const builtin = art.filter((x) => x.builtin);
  expect(builtin).toHaveLength(23);
  expect(builtin.filter((x) => x.kind === 'hero')).toHaveLength(3);
  expect(builtin.filter((x) => x.kind === 'section')).toHaveLength(5);
  expect(builtin.filter((x) => x.kind === 'cover')).toHaveLength(15);
  const urls = [
    ...new Set(
      builtin.flatMap((x) => [x.src, x.small, x.avif, x.avifSmall, x.thumb].filter(Boolean)),
    ),
  ] as string[];
  const bad = await page.evaluate(
    (list) =>
      Promise.all(
        list.map(
          (u) =>
            new Promise<string | null>((done) => {
              const i = new Image();
              i.onload = () => done(i.naturalWidth > 0 ? null : u);
              i.onerror = () => done(u);
              i.src = u;
            }),
        ),
      ).then((r) => r.filter(Boolean)),
    urls,
  );
  expect(bad).toEqual([]);
  expect(urls.length).toBeGreaterThan(80);
  expect(errors).toEqual([]);
  // keyingi sinovlar uchun talabaga navbatdagi rasmni qaytaramiz
  // (avvalgisi 5-sinovda o'chirilgan kutubxona rasmi bo'lishi mumkin)
  const back = ['boy', 'girl'].includes(was) ? was : 'boy';
  expect((await page.request.patch('/api/skin', { data: { hero: back } })).ok()).toBe(true);
  await expect.poll(() => serverHero(page)).toBe(back);
});
