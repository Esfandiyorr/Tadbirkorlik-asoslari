import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { expect, request, test, type Page } from '@playwright/test';
import { STANDALONE_PORT } from '../../playwright.standalone.config';
import { base32Decode, totp } from '../../lib/server/unistay/totp';

/* 🐘 02-topshiriq qabul sinovi (brauzer): BO'SH bazadan ishga tushirish, Firebase/Vercel kalitlarisiz.
   Talaba kiradi → darsni ochadi → testga javob beradi → server TO'XTATILIB qayta ishga tushiriladi → talaba
   chiqib qayta kiradi va oldingi natijani ko'radi. Yopiq modulga to'g'ridan-to'g'ri so'rov ishlamaydi.
   Butun sinov davomida brauzer Google, Firebase yoki Vercel manzillariga bitta ham so'rov yubormaydi.
   03-topshiriq (ikkinchi sinov): sun'iy talabalar A va B — A boshqa talabaning bahosi, fayli va ma'lumotini
   ko'rmaydi; bekor qilingan seans qayta ishlamaydi; ruxsat xatosi yopiq maydonlarni ko'rsatmaydi.
   Sinov bazasi TOZALANADI. Ma'lumotlar sun'iy. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const MODE = process.env.UNISTAY_TEST_SERVER === 'dev' ? 'dev' : 'start';
const ROOT = path.resolve(__dirname, '../..');
const STANDALONE = path.join(ROOT, '.next/standalone');
const BASE = 'http://127.0.0.1:' + STANDALONE_PORT;
const LOGIN = 'qabul.talaba';
const PASSWORD = 'qabul-parol-' + crypto.randomBytes(4).toString('hex');
const FOREIGN = /google|gstatic|firebase|vercel/i;

test.skip(!APP_URL || !OWNER_URL, 'UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL kerak');

const serverEnv = () => {
  const env: NodeJS.ProcessEnv = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    NODE_ENV: MODE === 'start' ? 'production' : 'development',
    UNISTAY_BACKEND: 'postgres',
    DATABASE_URL: APP_URL,
    PLATFORM_ACCESS_SECRET: 'qabul-sinovi-' + crypto.randomBytes(16).toString('hex'),
    UNISTAY_FILES_DIR: path.join(ROOT, 'tests/artifacts/standalone-files'),
    PORT: String(STANDALONE_PORT),
    HOSTNAME: '127.0.0.1',
    NEXT_TELEMETRY_DISABLED: '1',
  };
  // Firebase/Vercel kalitlari ataylab berilmaydi
  return env;
};
const SECRET = serverEnv().PLATFORM_ACCESS_SECRET;

let server: ChildProcess | null = null;
let extraEnv: Record<string, string> = {};
/** Server chiqishining oxiri — sinov yiqilsa jurnalga chiqariladi (CI da sababni ko'rish uchun). */
let serverLog = '';
const remember = (d: Buffer) => (serverLog = (serverLog + d.toString('utf8')).slice(-8000));
const health = () =>
  fetch(BASE + '/api/health')
    .then((r) => r.ok)
    .catch(() => false);
async function startServer() {
  const env = { ...serverEnv(), PLATFORM_ACCESS_SECRET: SECRET, ...extraEnv };
  serverLog = '';
  const child =
    MODE === 'start'
      ? spawn(process.execPath, ['server.js'], {
          cwd: STANDALONE,
          env,
          detached: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
      : spawn(
          'npx',
          ['next', 'dev', '--port', String(STANDALONE_PORT), '--hostname', '127.0.0.1'],
          {
            cwd: ROOT,
            env,
            detached: true,
            stdio: ['ignore', 'pipe', 'pipe'],
          },
        );
  child.stdout?.on('data', remember);
  child.stderr?.on('data', remember);
  child.on('exit', (code, signal) => (serverLog += `\n[server to‘xtadi: ${code ?? signal}]`));
  server = child;
  const until = Date.now() + 180_000;
  while (Date.now() < until) {
    if (child.exitCode !== null || child.signalCode !== null)
      throw new Error('Server ishga tushmay to‘xtadi:\n' + serverLog);
    if (await health()) {
      // javob aynan YANGI jarayondan: bir oz kutib, u hali tirikligini tekshiramiz
      await new Promise((r) => setTimeout(r, 300));
      if (child.exitCode === null && child.signalCode === null) return;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Server ishga tushmadi:\n' + serverLog);
}
async function stopServer() {
  const child = server;
  server = null;
  if (!child?.pid) return;
  const gone = new Promise<void>((r) =>
    child.exitCode !== null || child.signalCode !== null ? r() : child.once('exit', () => r()),
  );
  const wait = (ms: number) =>
    Promise.race([
      gone.then(() => true),
      new Promise<boolean>((r) => setTimeout(() => r(false), ms)),
    ]);
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {}
  if (!(await wait(15_000))) {
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {}
    await wait(5_000);
  }
  // port bo'shaguncha (eski jarayon javob bermay qolguncha)
  const until = Date.now() + 10_000;
  while (Date.now() < until && (await health())) await new Promise((r) => setTimeout(r, 200));
}
test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus && serverLog)
    console.log('--- server jurnali (oxiri) ---\n' + serverLog);
});

async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}

test.beforeAll(async () => {
  test.setTimeout(240_000);
  if (MODE === 'start') {
    if (!fs.existsSync(path.join(STANDALONE, 'server.js')))
      throw new Error(
        'Avval: UNISTAY_BACKEND=postgres NEXT_OUTPUT=standalone npm run build (yoki UNISTAY_TEST_SERVER=dev)',
      );
    // Docker obrazidagi kabi: statik fayllar, public va migratsiyalar server.js yonida
    fs.cpSync(path.join(ROOT, '.next/static'), path.join(STANDALONE, '.next/static'), {
      recursive: true,
    });
    fs.cpSync(path.join(ROOT, 'public'), path.join(STANDALONE, 'public'), { recursive: true });
    fs.cpSync(path.join(ROOT, 'db'), path.join(STANDALONE, 'db'), { recursive: true });
  }
  // bo'sh baza → migratsiya (serverdagi kabi, CLI orqali)
  await owner(async (c) => {
    const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
    for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
  });
  const migrated = spawnSync(process.execPath, ['scripts/unistay-migrate.mjs'], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, NODE_ENV: 'test', UNISTAY_MIGRATE_DATABASE_URL: OWNER_URL },
    encoding: 'utf8',
  });
  expect(migrated.status, migrated.stderr).toBe(0);
  expect(migrated.stdout).toContain('0001_core.sql');
  // talabani serverdagi skript yaratadi (parol muhitdan, ekranga chiqmaydi)
  const made = spawnSync(
    process.execPath,
    [
      'scripts/unistay-user.mjs',
      '--login',
      LOGIN,
      '--name',
      'Qabul Sinovchi',
      '--role',
      'student',
      '--group',
      'AP-QABUL',
    ],
    {
      cwd: ROOT,
      env: { ...process.env, DATABASE_URL: APP_URL, UNISTAY_USER_PASSWORD: PASSWORD },
      encoding: 'utf8',
    },
  );
  expect(made.status, made.stderr).toBe(0);
  expect(made.stdout + made.stderr).not.toContain(PASSWORD);
  await startServer();
});
test.afterAll(async () => {
  await stopServer();
});

async function signIn(page: Page) {
  await page.goto('/#login');
  await page.locator('#us-login').fill(LOGIN);
  await page.locator('#us-password').fill(PASSWORD);
  await page.locator('button.la-submit').click();
  await expect(page.locator('aside.sidebar')).toBeVisible();
  await expect(page.getByText('Qabul', { exact: false }).first()).toBeVisible();
}

test('bo‘sh bazadan: kirish → dars → test → qayta ishga tushirish → natija saqlangan', async ({
  page,
}) => {
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));

  // Firebase kalitisiz: sayt ochiladi, mustaqil rejim, login-parol oynasi
  const guest = await (await page.request.get('/api/platform')).json();
  expect(guest.mode).toBe('standalone');
  expect(guest.enabledModules).toEqual(['auth', 'account', 'accounts', 'courses', 'quizzes']);
  await page.goto('/#login');
  await expect(page.locator('[data-auth="standalone"]')).toBeVisible();
  await page.locator('#us-login').fill(LOGIN);
  await page.locator('#us-password').fill('notogri-parol-1');
  await page.locator('button.la-submit').click();
  await expect(page.locator('p.la-error')).toContainText('Login yoki parol noto‘g‘ri');

  await signIn(page);
  const cookie = (await page.context().cookies()).find((c) => c.name === 'us-session');
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict' });

  // menyu: faqat yoqilgan bo'limlar
  const nav = await page
    .locator('aside.sidebar nav a')
    .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(nav).toEqual(['#home', '#courses']);

  // dars: 7-mavzu ochiladi, taqdimot serverdan (ruxsat cookie'si bilan) yuklanadi
  const lessonFile = page.waitForResponse(
    (r) => r.url().includes('/legacy/mavzu-7.html') && r.status() === 200,
  );
  await page.goto('/#lesson/m7');
  await lessonFile;
  await expect(page.locator('iframe[src*="mavzu-7.html"]')).toBeVisible();

  // test: javoblar brauzerda yo'q — sinov ularni bazadan oladi (talaba to'g'ri javob bergan holat)
  const key = await owner(
    async (c) =>
      (
        await c.query(
          `select data from documents where collection = 'quizKeys' and id = 'entrepreneurship-check'`,
        )
      ).rows[0].data as {
        questions: {
          prompt: string;
          type: string;
          answer?: unknown;
          accepted?: string[];
        }[];
      },
  );
  await page.goto('/#quiz/entrepreneurship-check');
  await page.getByRole('button', { name: /Boshlash/ }).click();
  for (const q of key.questions) {
    const card = page.locator('.question-card').filter({ hasText: q.prompt });
    if (q.type === 'choice')
      await card.locator('label.answer-option', { hasText: String(q.answer) }).click();
    else if (q.type === 'boolean')
      await card
        .locator('label.answer-option', { hasText: q.answer ? /^To‘g‘ri$/ : /^Noto‘g‘ri$/ })
        .click();
    else if (q.type === 'short') await card.locator('input').fill(q.accepted![0]);
    else if (q.type === 'matching')
      for (const [pair, value] of Object.entries(q.answer as Record<string, string>))
        await card
          .locator('label.matching-row', { hasText: pair })
          .locator('select')
          .selectOption(value);
  }
  await page.getByRole('button', { name: /Javoblarni topshirish/ }).click();
  await expect(page.locator('.quiz-result h2')).toHaveText('100%');

  // ⏹ server to'xtatiladi va qayta ishga tushiriladi
  await stopServer();
  expect(
    await fetch(BASE + '/api/health')
      .then(() => 'up')
      .catch(() => 'down'),
  ).toBe('down');
  await startServer();

  // seans saqlangan; chiqish va qayta kirish
  await page.goto('/#profile');
  await page
    .locator('.page-heading')
    .getByRole('button', { name: /Chiqish/ })
    .click();
  // chiqish serverda yakunlanganini kutamiz (kirish oynasi qaytadi), keyin eski ruxsat tekshiriladi
  await expect(page.locator('[data-auth="standalone"]')).toBeVisible();
  expect((await page.request.get('/api/platform?view=legacyLesson&lesson=m7')).status()).toBe(401);
  await signIn(page);
  await page.goto('/#quiz/entrepreneurship-check');
  await expect(page.locator('.attempt-history')).toContainText('100%');

  // yopiq modullar: menyuda yo'q, havola bilan — yopiq, API — 404
  await page.goto('/#arena');
  await expect(page.locator('.feature-closed')).toBeVisible();
  await page.goto('/#teacher');
  await expect(page.locator('.feature-closed')).toContainText('yoqilmagan');
  for (const url of [
    '/api/exam',
    '/api/admin-access',
    '/api/backup',
    '/api/site/news',
    '/api/platform?view=leaderboard',
    '/api/platform?view=staff',
  ]) {
    const r = await page.request.get(url);
    expect(r.status(), url).toBe(404);
    expect((await r.json()).code, url).toBe('MODULE_DISABLED');
  }
  const action = await page.request.post('/api/platform', {
    data: { action: 'role', input: {} },
  });
  expect(action.status()).toBe(404);
  expect((await page.request.get('/poyga')).status()).toBe(404);

  // tashqi xizmatlarga birorta ham so'rov yo'q
  expect([...hosts].filter((h) => FOREIGN.test(h))).toEqual([]);
  expect([...hosts]).toEqual(['127.0.0.1:' + STANDALONE_PORT]);
});

/* ───────────── 03: akkauntlar va talaba maxfiyligi ───────────── */

const hex = () => crypto.randomBytes(5).toString('hex');
const A = { login: 'qabul.a', name: 'Sinov Talaba A', password: 'a-parol-' + hex() };
const B = { login: 'qabul.b', name: 'Sinov Talaba B', password: 'b-parol-' + hex() };
const T = { login: 'qabul.ustoz', name: 'Sinov Ustoz', password: 't-parol-' + hex() };
const ADMIN = { login: 'qabul.admin', name: 'Sinov Admin', password: 'admin-parol-' + hex() };
const PRIVATE_KEY = /"(password\w*|pin\w*|phone\w*|push\w*|secret\w*|token\w*)"\s*:/i;

function cli(args: string[], password?: string) {
  const r = spawnSync(process.execPath, ['scripts/unistay-user.mjs', ...args], {
    cwd: ROOT,
    env: {
      ...process.env,
      DATABASE_URL: APP_URL,
      ...(password ? { UNISTAY_USER_PASSWORD: password } : {}),
    },
    encoding: 'utf8',
  });
  expect(r.status, r.stderr).toBe(0);
  if (password) expect(r.stdout + r.stderr).not.toContain(password);
}

/** Brauzerning o'zidan (shu sahifa cookie'si bilan) so'rov — talaba qo'lda yuborishi mumkin bo'lgan narsa. */
async function call(page: Page, url: string, method = 'GET', body?: unknown) {
  return page.evaluate(
    async ([url, method, body]) => {
      const r = await fetch(url as string, {
        method: method as string,
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await r.text();
      let json: Record<string, unknown> = {};
      try {
        json = JSON.parse(text);
      } catch {}
      return { status: r.status, text, json };
    },
    [url, method, body] as const,
  );
}

async function signInAs(page: Page, who: { login: string; password: string }) {
  await page.goto('/#login');
  await page.locator('#us-login').fill(who.login);
  await page.locator('#us-password').fill(who.password);
  await page.locator('button.la-submit').click();
}

const userId = (login: string) =>
  owner(
    async (c) =>
      (await c.query('select id from users where login = $1', [login])).rows[0].id as string,
  );

/** Ruxsat xatosi: faqat umumiy xabar, boshqa odamning hech qanday maydoni yo'q. */
function deniedClean(r: { status: number; text: string; json: Record<string, unknown> }) {
  expect([403, 404]).toContain(r.status);
  expect(Object.keys(r.json).every((k) => k === 'error' || k === 'code')).toBe(true);
  for (const s of [B.login, B.name, A.login, A.name]) expect(r.text).not.toContain(s);
}

test('03: A va B — boshqa talabaning bahosi, fayli va ma’lumoti ko‘rinmaydi; seans bekor qilinadi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  // yopiq fayllar moduli faqat shu sinovda yoqiladi (sukut bo'yicha o'chiq)
  extraEnv = { UNISTAY_MODULES: '+files' };
  await stopServer();
  await startServer();
  cli(['--login', T.login, '--name', T.name, '--role', 'teacher'], T.password);
  cli(['--login', T.login, '--assign-group', 'AP-A']);
  cli(['--login', ADMIN.login, '--name', ADMIN.name, '--role', 'admin'], ADMIN.password);
  cli(['--login', B.login, '--name', B.name, '--role', 'student', '--group', 'AP-B'], B.password);
  const bId = await userId(B.login);
  const hosts = new Set<string>();
  const watch = (p: Page) => p.on('request', (r) => hosts.add(new URL(r.url()).host));
  watch(page);

  // ── o'qituvchi: 2FA yoqilmaguncha talabalar ma'lumoti yo'q ──
  await signInAs(page, T);
  await expect(page.locator('aside.sidebar a[href="#hisoblar"]')).toBeVisible();
  await page.goto('/#hisoblar');
  await expect(page.locator('[data-accounts="mfa"]')).toBeVisible();
  const noMfa = await call(page, '/api/accounts');
  expect(noMfa.status).toBe(403);
  expect(noMfa.json.code).toBe('MFA_REQUIRED');
  expect(noMfa.json).not.toHaveProperty('students');

  // profil → ikki bosqichli kirishni sozlash (kodni sinov o'zi hisoblaydi — autentifikator ilova o'rnida)
  await page.goto('/#profile');
  const mfa = page.locator('[data-card="mfa"]');
  await mfa.getByRole('button', { name: 'Sozlash' }).click();
  await expect(mfa.locator('img.mfa-qr')).toBeVisible();
  const secret = base32Decode(
    ((await mfa.locator('[data-secret]').textContent()) || '').replace(/\s/g, ''),
  );
  await mfa.getByLabel('Ilovadagi kod').fill(totp(secret));
  await mfa.getByRole('button', { name: 'Yoqish' }).click();
  await expect(mfa.locator('[data-codes] li')).toHaveCount(10);
  const recovery = (await mfa.locator('[data-codes] code').allTextContents()).map((x) => x.trim());
  await mfa.getByRole('button', { name: 'Yozib oldim' }).click();
  await expect(mfa.locator('[data-mfa="on"]')).toContainText('10');

  // ── o'qituvchi talaba A ni yaratadi va bir martalik taklif havolasini oladi ──
  await page.goto('/#hisoblar');
  const create = page.locator('[data-card="create"]');
  await create.getByLabel('Ism va familiya').fill(A.name);
  await create.getByLabel('Login').fill(A.login);
  await create.getByLabel('Guruh').selectOption('AP-A');
  await create.getByRole('button', { name: /Yaratish/ }).click();
  const linkUrl = await page.locator('[data-link-url]').inputValue();
  expect(linkUrl).toMatch(/\/#taklif=[A-Za-z0-9_-]{20,}$/);
  // ro'yxatda faqat o'z guruhi: A bor, boshqa guruhdagi B yo'q
  await expect(page.locator(`[data-student="${A.login}"]`)).toBeVisible();
  await expect(page.locator(`[data-student="${B.login}"]`)).toHaveCount(0);
  const aId = await userId(A.login);

  // ── A havola orqali birinchi parolni qo'yadi va kiradi; kalit manzilda qolmaydi ──
  const aCtx = await browser.newContext();
  const pageA = await aCtx.newPage();
  watch(pageA);
  await pageA.goto(linkUrl);
  await expect(pageA.locator('[data-link="password"]')).toBeVisible();
  expect(pageA.url()).not.toContain('taklif=');
  await pageA.locator('#us-new').fill(A.password);
  await pageA.locator('#us-repeat').fill(A.password);
  await pageA.getByRole('button', { name: /Saqlash va kirish/ }).click();
  await expect(pageA.locator('aside.sidebar')).toBeVisible();
  await expect(pageA.locator('aside.sidebar a[href="#hisoblar"]')).toHaveCount(0);
  // havola ikkinchi marta ishlamaydi
  const again = await browser.newContext();
  const pageAgain = await again.newPage();
  await pageAgain.goto(linkUrl);
  await expect(pageAgain.locator('[data-link="bad"]')).toBeVisible();
  await again.close();

  // ── B fayl yuklaydi (faqat o'zi va o'z guruhi xodimi ko'radi) ──
  const bCtx = await browser.newContext();
  const pageB = await bCtx.newPage();
  watch(pageB);
  await signInAs(pageB, B);
  await expect(pageB.locator('aside.sidebar')).toBeVisible();
  const uploaded = await pageB.evaluate(async () => {
    const pdf = '%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n';
    const r = await fetch('/api/files?purpose=homework', {
      method: 'POST',
      body: new TextEncoder().encode(pdf),
    });
    return { status: r.status, json: await r.json() };
  });
  expect(uploaded.status, JSON.stringify(uploaded.json)).toBe(200);
  const fileId = uploaded.json.id as string;
  const bLink = await call(pageB, '/api/files?link=' + fileId);
  expect(bLink.status).toBe(200);
  const fileUrl = bLink.json.url as string;
  const own = await pageB.evaluate(async (u) => {
    const r = await fetch(u);
    return { status: r.status, type: r.headers.get('content-type') };
  }, fileUrl);
  expect(own).toEqual({ status: 200, type: 'application/pdf' });

  // ── A: boshqa talabaning bahosi, guruhi, fayli — yopiq; xato hech narsa oshkor qilmaydi ──
  deniedClean(await call(pageA, '/api/accounts?user=' + encodeURIComponent(bId)));
  deniedClean(await call(pageA, '/api/accounts?group=AP-B'));
  deniedClean(await call(pageA, '/api/accounts?view=deletion'));
  deniedClean(await call(pageA, '/api/files?link=' + fileId));
  const stolen = await call(pageA, fileUrl);
  expect(stolen.status).toBe(404);
  expect(stolen.text).not.toContain('%PDF');
  deniedClean(await call(pageA, '/api/accounts', 'POST', { action: 'link', userId: bId }));
  deniedClean(
    await call(pageA, '/api/accounts', 'POST', {
      action: 'group',
      userId: aId,
      group: 'AP-B',
      reason: 'o‘zim',
    }),
  );
  // buyurtmalar (14-topshiriq) hali yo'q — xizmatlar moduli yopiq
  expect((await call(pageA, '/api/platform?view=services')).status).toBe(404);
  // A ning platforma holatida boshqa talaba ham, yashirin maydon ham yo'q
  const state = await call(pageA, '/api/platform');
  expect(state.status).toBe(200);
  expect(state.text).not.toContain(B.login);
  expect(state.text).not.toContain(B.name);
  expect(state.text).not.toMatch(PRIVATE_KEY);
  // o'qituvchi ham boshqa guruh talabasining faylini ololmaydi
  deniedClean(await call(page, '/api/files?link=' + fileId));
  deniedClean(await call(page, '/api/accounts?user=' + encodeURIComponent(bId)));

  // ── reytingda ko'rinish — talabaning o'z tanlovi ──
  await pageA.goto('/#profile');
  await pageA.getByLabel('Platforma reytingida ko‘rinish').uncheck();
  await pageA
    .locator('form')
    .filter({ hasText: 'Ism va familiya' })
    .getByRole('button', { name: 'Saqlash' })
    .click();
  await expect
    .poll(async () => (await call(pageA, '/api/account')).json.rankingVisible)
    .toBe(false);

  // ── seanslar: ikkinchi qurilmadan chiqarish; bekor qilingan seans qayta ishlamaydi ──
  const a2Ctx = await browser.newContext();
  const pageA2 = await a2Ctx.newPage();
  await signInAs(pageA2, A);
  await expect(pageA2.locator('aside.sidebar')).toBeVisible();
  const a2Cookie = (await a2Ctx.cookies()).find((c) => c.name === 'us-session')!.value;
  await pageA.reload();
  const sessions = pageA.locator('[data-card="sessions"]');
  await expect(sessions.locator('li')).toHaveCount(2);
  await sessions.getByRole('button', { name: 'Boshqa qurilmalardan chiqish' }).click();
  await expect(sessions.locator('li')).toHaveCount(1);
  expect((await call(pageA2, '/api/account')).status).toBe(401);
  const replay = await request.newContext({
    baseURL: BASE,
    extraHTTPHeaders: { cookie: 'us-session=' + a2Cookie },
  });
  expect((await replay.get('/api/account')).status()).toBe(401);
  expect((await replay.get('/api/auth/sessions')).status()).toBe(401);
  await replay.dispose();
  await a2Ctx.close();

  // ── guruh almashsa o'qituvchining eski ruxsati darhol tugaydi; tuzatish sababi va mas'uli yoziladi ──
  await page.goto('/#hisoblar');
  await page
    .locator(`[data-student="${A.login}"]`)
    .getByRole('button', { name: 'Baholar' })
    .click();
  await expect(page.locator('[data-card="grades"]')).toContainText(A.name);
  const adminCtx = await browser.newContext();
  const pageAdmin = await adminCtx.newPage();
  watch(pageAdmin);
  await signInAs(pageAdmin, ADMIN);
  await expect(pageAdmin.locator('aside.sidebar')).toBeVisible();
  expect(
    (
      await call(pageAdmin, '/api/accounts', 'POST', {
        action: 'group',
        userId: aId,
        group: 'AP-B',
        reason: 'Sinov: guruh almashdi',
      })
    ).json.code,
  ).toBe('MFA_REQUIRED');
  const setup = await call(pageAdmin, '/api/auth/mfa', 'PUT');
  const adminSecret = base32Decode(setup.json.secret as string);
  expect(
    (await call(pageAdmin, '/api/auth/mfa', 'PATCH', { code: totp(adminSecret) })).status,
  ).toBe(200);
  const moved = await call(pageAdmin, '/api/accounts', 'POST', {
    action: 'group',
    userId: aId,
    group: 'AP-B',
    reason: 'Sinov: guruh almashdi',
  });
  expect(moved.status, moved.text).toBe(200);
  deniedClean(await call(page, '/api/accounts?user=' + encodeURIComponent(aId)));
  await page.reload();
  await expect(page.locator(`[data-student="${A.login}"]`)).toHaveCount(0);
  const fix = await owner(
    async (c) =>
      (await c.query('select field, reason, actor_id from corrections where user_id = $1', [aId]))
        .rows,
  );
  expect(fix).toEqual([
    { field: 'group', reason: 'Sinov: guruh almashdi', actor_id: await userId(ADMIN.login) },
  ]);
  await adminCtx.close();

  // ── CSRF: begona sayt nomidan yozish rad etiladi; HTTPS proksi (Caddy) orqali o'z sayti — o'tadi ──
  const evil = await page.request.post('/api/account', {
    headers: { origin: 'http://yomon.example' },
    data: { action: 'requestDeletion' },
  });
  expect(evil.status()).toBe(403);
  expect((await evil.json()).code).toBe('CSRF');
  const crossSite = await page.request.post('/api/auth/session', {
    headers: { 'sec-fetch-site': 'cross-site' },
    data: { login: A.login, password: A.password },
  });
  expect(crossSite.status()).toBe(403);
  const proxied = await page.request.post('/api/auth/session', {
    headers: {
      origin: 'https://127.0.0.1:' + STANDALONE_PORT,
      'x-forwarded-proto': 'https',
    },
    data: { login: A.login, password: 'notogri-parol-1' },
  });
  expect(proxied.status()).toBe(401);

  // ── chiqish: eski cookie qayta ishlamaydi ──
  const aCookie = (await aCtx.cookies()).find((c) => c.name === 'us-session')!.value;
  await pageA.goto('/#profile');
  await pageA
    .locator('.page-heading')
    .getByRole('button', { name: /Chiqish/ })
    .click();
  await expect(pageA.locator('[data-auth="standalone"]')).toBeVisible();
  const old = await request.newContext({
    baseURL: BASE,
    extraHTTPHeaders: { cookie: 'us-session=' + aCookie },
  });
  expect((await old.get('/api/account')).status()).toBe(401);
  await old.dispose();

  // ── o'qituvchi qayta kiradi: parol + zaxira kod (ikkinchi bosqich) ──
  await page.goto('/#profile');
  await page
    .locator('.page-heading')
    .getByRole('button', { name: /Chiqish/ })
    .click();
  await expect(page.locator('[data-auth="standalone"]')).toBeVisible();
  await signInAs(page, T);
  await expect(page.locator('[data-step="mfa"]')).toBeVisible();
  expect((await call(page, '/api/account')).status).toBe(401);
  await page.locator('#us-code').fill(recovery[0]);
  await page.getByRole('button', { name: 'Tasdiqlash' }).click();
  await expect(page.locator('aside.sidebar a[href="#hisoblar"]')).toBeVisible();

  // ── parolni unutdim: pochta ulanmagan — aniq yo'l-yo'riq ──
  const guest = await browser.newContext();
  const pageGuest = await guest.newPage();
  await pageGuest.goto('/#login');
  await pageGuest.getByRole('button', { name: 'Parolni unutdingizmi?' }).click();
  await pageGuest.locator('#us-forgot').fill(A.login);
  await pageGuest.getByRole('button', { name: 'Havola yuborish' }).click();
  await expect(pageGuest.locator('p.la-error')).toContainText('tiklash havolasini so‘rang');
  await guest.close();

  // audit jurnalida ism, login va parol yo'q
  const audit = await owner(async (c) =>
    JSON.stringify((await c.query('select * from audit_log')).rows),
  );
  for (const s of [A.name, B.name, A.password, B.password, T.password, A.login, B.login])
    expect(audit).not.toContain(s);

  await aCtx.close();
  await bCtx.close();
  expect([...hosts].filter((h) => FOREIGN.test(h))).toEqual([]);
});

/* ───────────── 04: «Zaxiralar» sahifasi ───────────── */

const Z = { login: 'qabul.zaxira', name: 'Sinov Zaxirachi', password: 'z-parol-' + hex() };

test('04: zaxiralar — faqat admin, ishchi zaxira qiladi, yuklab olishda parol va 2FA qayta so‘raladi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  const root = path.join(ROOT, 'tests/artifacts/standalone-backups');
  fs.rmSync(root, { recursive: true, force: true });
  const backupEnv = {
    UNISTAY_BACKUP_DIR: path.join(root, 'main'),
    UNISTAY_BACKUP_COPY_DIR: path.join(root, 'copy'),
    UNISTAY_BACKUP_PUBLIC_KEY: crypto
      .generateKeyPairSync('x25519')
      .publicKey.export({ format: 'der', type: 'spki' })
      .toString('base64'),
  };
  fs.mkdirSync(backupEnv.UNISTAY_BACKUP_DIR, { recursive: true });
  fs.mkdirSync(backupEnv.UNISTAY_BACKUP_COPY_DIR, { recursive: true });

  // modul sukut bo'yicha yopiq: to'g'ridan-to'g'ri API ham 404
  extraEnv = {};
  await stopServer();
  await startServer();
  cli(['--login', Z.login, '--name', Z.name, '--role', 'admin'], Z.password);
  await signInAs(page, Z);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  await expect(page.locator('aside.sidebar a[href="#zaxiralar"]')).toHaveCount(0);
  const closed = await call(page, '/api/backups');
  expect(closed.status).toBe(404);
  expect(closed.json.code).toBe('MODULE_DISABLED');

  extraEnv = { UNISTAY_MODULES: '+backups', ...backupEnv };
  await stopServer();
  await startServer();
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));

  // talaba: menyuda yo'q, API 403, sahifa manzili ochilmaydi
  const sCtx = await browser.newContext();
  const pageS = await sCtx.newPage();
  await signInAs(pageS, { login: LOGIN, password: PASSWORD });
  await expect(pageS.locator('aside.sidebar')).toBeVisible();
  await expect(pageS.locator('aside.sidebar a[href="#zaxiralar"]')).toHaveCount(0);
  deniedClean(await call(pageS, '/api/backups'));
  deniedClean(await call(pageS, '/api/backups', 'POST', { action: 'run' }));
  await pageS.goto('/#zaxiralar');
  await expect(pageS.locator('[data-backups]')).toHaveCount(0);
  await sCtx.close();

  // admin 2FA siz: sahifa profilga yo'naltiradi (server qayta ishga tushdi — sahifa ham qayta yuklanadi)
  await page.goto('/#zaxiralar');
  await page.reload();
  await expect(page.locator('aside.sidebar a[href="#zaxiralar"]')).toBeVisible();
  await expect(page.locator('[data-backups="mfa"]')).toBeVisible();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const secret = base32Decode(setup.json.secret as string);
  expect((await call(page, '/api/auth/mfa', 'PATCH', { code: totp(secret) })).status).toBe(200);
  await page.reload();
  const view = page.locator('[data-backups]');
  await expect(view).toHaveAttribute('data-backups', 'stale');
  await expect(page.locator('[data-card="settings"] li.is-ok').first()).toContainText(
    /ochiq kalit izi [0-9a-f]{16}/,
  );

  // «Hozir zaxiralash» → ishchi bajaradi (serverdagi kabi alohida jarayon)
  await page.getByRole('button', { name: 'Hozir zaxiralash' }).click();
  await expect(page.locator('[data-card="state"] [role="status"]')).toContainText('navbatga');
  const worker = spawn(process.execPath, ['scripts/unistay-worker.mjs'], {
    cwd: ROOT,
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'production',
      DATABASE_URL: APP_URL,
      UNISTAY_FILES_DIR: serverEnv().UNISTAY_FILES_DIR,
      UNISTAY_WORKER_IDLE_MS: '1000',
      UNISTAY_BACKUP_TIME: '03:30',
      ...backupEnv,
    },
    detached: true,
    stdio: 'ignore',
  });
  // ishchi ishga tushganda bugungi (o'tib ketgan) kunlik zaxirani ham bajaradi — ikkalasi tugashini kutamiz
  const manual = page.locator('li[data-run="ok"]', { hasText: 'qo‘lda' });
  try {
    await expect
      .poll(
        async () => {
          await page.reload();
          await expect(view).toBeVisible();
          return [
            await view.getAttribute('data-backups'),
            await manual.count(),
            await page.getByRole('button', { name: 'Hozir zaxiralash' }).count(),
          ];
        },
        { timeout: 90_000, intervals: [1000, 2000] },
      )
      .toEqual(['ok', 1, 1]);
  } finally {
    try {
      process.kill(-worker.pid!, 'SIGTERM');
    } catch {}
  }
  await expect(page.locator('[data-fact="status"]')).toHaveText('to‘liq');
  await expect(page.locator('[data-fact="sources"]')).toContainText('hisoblar:');
  const item = page.locator('li[data-archive]').first();
  await expect(item).toContainText('2-joyda bor');
  const name = (await item.getAttribute('data-archive'))!;
  expect(name).toMatch(/^unistay-\d{8}-\d{6}\.usb2$/);
  const onDisk = fs.readFileSync(path.join(backupEnv.UNISTAY_BACKUP_DIR, name));
  expect(onDisk.subarray(0, 4).toString()).toBe('USB2');
  expect(onDisk.includes(Buffer.from(Z.login))).toBe(false); // shifrlangan
  expect((await (await page.request.get('/api/health')).json()).backup).toBe('ok');

  // yuklab olish: noto'g'ri parol — rad; to'g'ri parol + 2FA kodi — fayl baytma-bayt
  await item.getByRole('button', { name: 'Yuklab olish' }).click();
  const confirm = page.locator('form[data-confirm]');
  await confirm.locator('#bk-password').fill('notogri-parol');
  await confirm.locator('#bk-code').fill(totp(secret, Date.now() + 30_000));
  await confirm.getByRole('button', { name: 'Yuklab olish' }).click();
  await expect(confirm.locator('[role="alert"]')).toContainText('Parol noto‘g‘ri');
  await confirm.locator('#bk-password').fill(Z.password);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    confirm.getByRole('button', { name: 'Yuklab olish' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(name);
  expect(fs.readFileSync((await download.path())!).equals(onDisk)).toBe(true);
  await expect(confirm).toHaveCount(0);

  const audit = await owner(
    async (c) =>
      (
        await c.query(
          `select action, target, meta from audit_log where action like 'backup.%' order by id`,
        )
      ).rows,
  );
  expect(audit.map((a) => a.action)).toEqual([
    'backup.requested',
    'backup.download_denied',
    'backup.download',
  ]);
  expect(audit[2]).toMatchObject({ target: name, meta: { size: onDisk.length } });
  expect(JSON.stringify(audit)).not.toContain(Z.password);
  expect([...hosts].filter((h) => FOREIGN.test(h))).toEqual([]);
  extraEnv = {};
});
