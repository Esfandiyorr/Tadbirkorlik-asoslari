import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { expect, request, test, type Browser, type Locator, type Page } from '@playwright/test';
import { STANDALONE_PORT } from '../../playwright.standalone.config';
import { base32Decode, totp } from '../../lib/server/unistay/totp';
import { dense, pdfPages } from '../fixtures/pdf';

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

/** Mavzu testini to'liq to'g'ri ishlash: javoblar brauzerda yo'q — sinov ularni bazadan oladi. */
async function solveQuiz(page: Page, submit: string | RegExp) {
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
  await page.getByRole('button', { name: submit }).click();
  await expect(page.locator('.quiz-result h2')).toHaveText('100%');
}

test('bo‘sh bazadan: kirish → dars → test → qayta ishga tushirish → natija saqlangan', async ({
  page,
}) => {
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));

  // Firebase kalitisiz: sayt ochiladi, mustaqil rejim, login-parol oynasi
  const guest = await (await page.request.get('/api/platform')).json();
  expect(guest.mode).toBe('standalone');
  expect(guest.enabledModules).toEqual([
    'auth',
    'account',
    'accounts',
    'signup',
    'course-groups',
    'course-access',
    'courses',
    'quizzes',
    'lesson-points',
    'ranking',
  ]);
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
  expect(nav).toEqual(['#home', '#courses', '#badges']);

  // dars: 7-mavzu ochiladi, taqdimot serverdan (ruxsat cookie'si bilan) yuklanadi
  const lessonFile = page.waitForResponse(
    (r) => r.url().includes('/legacy/mavzu-7.html') && r.status() === 200,
  );
  await page.goto('/#lesson/m7');
  await lessonFile;
  await expect(page.locator('iframe[src*="mavzu-7.html"]')).toBeVisible();

  await solveQuiz(page, /Javoblarni topshirish/);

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
    // 06: Premium dizaynlar — o'chiq holatda ro'yxatga olingan
    '/api/skin',
  ]) {
    const r = await page.request.get(url);
    expect(r.status(), url).toBe(404);
    expect((await r.json()).code, url).toBe('MODULE_DISABLED');
  }
  const action = await page.request.post('/api/platform', {
    data: { action: 'role', input: {} },
  });
  expect(action.status()).toBe(404);
  await page.goto('/#dizaynlar');
  await expect(page.locator('.feature-closed')).toContainText('yoqilmagan');
  expect(await page.evaluate(() => document.documentElement.dataset.skin || '')).toBe('');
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

/* ───────────── 05: eski akkauntlar importi ───────────── */

const IM = { login: 'qabul.import', name: 'Sinov Importchi', password: 'i-parol-' + hex() };

test('05: import — modul yopiq/ochiq, ikki marta yuklash, nizolarni hal qilish, sinov, tasdiq, eski tarix, bekor qilish', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  // sun'iy eksport va reyestr (serverdagi kabi CLI bilan)
  const dir = path.join(ROOT, 'tests/artifacts/standalone-import');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const made = spawnSync(
    process.execPath,
    [
      'scripts/unistay-legacy-sample.mjs',
      path.join(dir, 'eksport.json.gz'),
      path.join(dir, 'reyestr.csv'),
      '--students',
      '24',
    ],
    { cwd: ROOT, encoding: 'utf8' },
  );
  expect(made.status, made.stderr).toBe(0);
  const exportFile = fs.readFileSync(path.join(dir, 'eksport.json.gz'));
  const csv = fs.readFileSync(path.join(dir, 'reyestr.csv'), 'utf8');
  // oxirgi reyestr qatori — oddiy talaba; u yangi tizimda allaqachon bor (parol bilan) — eski tarixini ko'radi
  const [sid, fullName, group] = csv.trim().split('\n').pop()!.split(',');
  const S = { login: sid, password: 's-parol-' + hex() };

  // modul sukut bo'yicha yopiq: menyuda yo'q, API (o'qish ham, yuklash ham) 404
  extraEnv = {};
  await stopServer();
  await startServer();
  cli(['--login', IM.login, '--name', IM.name, '--role', 'admin'], IM.password);
  cli(['--login', S.login, '--name', fullName, '--role', 'student', '--group', group], S.password);
  await signInAs(page, IM);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  await expect(page.locator('aside.sidebar a[href="#import"]')).toHaveCount(0);
  for (const [url, method] of [
    ['/api/legacy-import', 'GET'],
    ['/api/legacy-import?mine=1', 'GET'],
    ['/api/legacy-import', 'POST'],
  ] as const) {
    const r = await call(
      page,
      url,
      method,
      method === 'POST' ? { action: 'plan', batch: 1 } : undefined,
    );
    expect(r.status).toBe(404);
    expect(r.json.code).toBe('MODULE_DISABLED');
  }
  // to'g'ridan-to'g'ri havola — «yoqilmagan», qidiruvda ham yo'q
  await page.goto('/#import');
  await expect(page.locator('.feature-closed')).toContainText('Bu bo‘lim hozircha yoqilmagan');
  await expect(page.locator('[data-import]')).toHaveCount(0);
  const search = page.locator('input[type="search"]').first();
  await search.fill('Import');
  await expect(page.locator('#search-results [role="option"]', { hasText: 'Import' })).toHaveCount(
    0,
  );
  await search.fill('');

  extraEnv = {
    UNISTAY_MODULES: '+legacy-import',
    UNISTAY_BACKUP_PUBLIC_KEY: crypto
      .generateKeyPairSync('x25519')
      .publicKey.export({ format: 'der', type: 'spki' })
      .toString('base64'),
  };
  await stopServer();
  await startServer();
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));

  // talaba: menyuda yo'q, administrator API si 403, o'z tarixi hali bo'sh
  const sCtx = await browser.newContext();
  const pageS = await sCtx.newPage();
  await signInAs(pageS, S);
  await expect(pageS.locator('aside.sidebar')).toBeVisible();
  await expect(pageS.locator('aside.sidebar a[href="#import"]')).toHaveCount(0);
  deniedClean(await call(pageS, '/api/legacy-import'));
  deniedClean(await call(pageS, '/api/legacy-import', 'POST', { action: 'registry', csv }));
  expect((await call(pageS, '/api/legacy-import?mine=1')).json).toEqual({ imported: false });
  await pageS.goto('/#import');
  await expect(pageS.locator('[data-import]')).toHaveCount(0);

  // admin: avval 2FA
  await page.goto('/#import');
  await page.reload();
  await expect(page.locator('[data-import="mfa"]')).toBeVisible();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const secret = base32Decode(setup.json.secret as string);
  expect((await call(page, '/api/auth/mfa', 'PATCH', { code: totp(secret) })).status).toBe(200);
  const adminId = await userId(IM.login);
  const freshCode = async () => {
    await owner((c) => c.query('update user_mfa set last_step = 0 where user_id = $1', [adminId]));
    return totp(secret);
  };
  await page.reload();
  await expect(page.locator('[data-import="list"]')).toBeVisible();

  // reyestr va eksport fayli (bo'laklab yuklanadi); o'sha faylni ikkinchi marta — yangi partiya yo'q
  await page.locator('input[data-input="registry"]').setInputFiles({
    name: 'reyestr.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  await expect(page.locator('[data-note]')).toContainText('Reyestr: 22 qator');
  const upload = () =>
    page.locator('input[data-input="export"]').setInputFiles({
      name: 'eksport.json.gz',
      mimeType: 'application/gzip',
      buffer: exportFile,
    });
  await upload();
  await expect(page.locator('[data-note]')).toContainText('Fayl qabul qilindi: №1 partiya');
  await expect(page.locator('[data-card="review"]')).toContainText('Importni tekshirish · №1');
  await expect(page.locator('[data-fact="sources"]')).toContainText('talabalar 24');
  await upload();
  await expect(page.locator('[data-note]')).toContainText('Bu fayl avval yuklangan — №1 partiya');
  await expect(page.locator('li[data-batch]')).toHaveCount(1);

  // ismdoshlar: ikkalasi nizo, har biri boshqa Student ID ga bog'lanadi (aralashmaydi)
  const twins = page.locator('li[data-outcome="conflict"]', { hasText: 'Sardor Ismdoshov' });
  await expect(twins).toHaveCount(2);
  const first = (await twins.first().locator('[data-link]').first().getAttribute('data-link'))!;
  await twins.first().locator(`[data-link="${first}"]`).click();
  await expect(twins).toHaveCount(1);
  const second = twins.first().locator('[data-link]:not([data-link="' + first + '"])');
  const secondId = (await second.getAttribute('data-link'))!;
  expect(secondId).not.toBe(first);
  await second.click();
  await expect(twins).toHaveCount(0);
  // umumiy ball yo'q / mos emas — reyestrdagi yagona nomzodga; bloklangan — o'tkazib yuborish
  for (const who of ['Bosh Ballov', 'Mos Kelmasov']) {
    const row = page.locator('li[data-actor]', { hasText: who });
    await expect(row).toContainText(/umumiy ball (yo‘q|mos emas)/);
    await row.locator('[data-link]').click();
    await expect(row).toHaveCount(0);
  }
  await page
    .locator('li[data-actor]', { hasText: 'Bloklangan Profilov' })
    .locator('[data-skip]')
    .click();
  // reyestrda yo'q — yangi hisob; mustaqil va faqat Google — o'tkazib yuborish
  const ghost = page.locator('li[data-actor]', { hasText: 'Notanish Reyestrsizov' });
  await ghost.getByPlaceholder('yangi login').fill('notanish.qabul');
  await ghost.getByRole('button', { name: 'Yangi hisob' }).click();
  await expect(ghost).toHaveCount(0);
  for (const who of ['Mustaqil Oquvchiyev', 'Faqat Google']) {
    await page.locator('li[data-actor]', { hasText: who }).locator('[data-skip]').click();
    await expect(page.locator('li[data-actor]', { hasText: who })).toHaveCount(0);
  }
  // qolgan nomzodlar — bir bosishda (tasdiqlanmagan profil hal qilinmay qoladi)
  await page.locator('[data-bulk="all"]').click();
  await expect(page.locator('li[data-actor]')).toHaveCount(1);
  await expect(page.locator('li[data-actor]')).toContainText('Kutayotgan Tasdiqsizov');
  await page.locator('[data-filter="all"]').click();
  await page.locator('[data-card="review"]').screenshot({ path: path.join(dir, 'review.png') });
  await page.locator('[data-filter="open"]').click();

  // yozuvsiz sinov
  await page.locator('[data-action="plan"]').click();
  const sum = (k: string) => page.locator(`[data-sum="${k}"] dd`);
  await expect(sum('old')).toHaveText('25');
  await expect(sum('pending')).toHaveText('1');
  await expect(sum('skip')).toHaveText('3');
  await expect(sum('create')).toHaveText('1');
  await expect(sum('final')).toHaveText('21');
  await expect(page.locator('[data-table="groups"] tbody tr')).toHaveCount(3);
  const legacyRows = () =>
    owner(async (c) =>
      Number((await c.query('select count(*) as n from legacy_accounts')).rows[0].n),
    );
  expect(await legacyRows()).toBe(0);

  // tasdiq: noto'g'ri parol — rad; to'g'ri parol + 2FA — yoziladi, solishtirish mos
  await page.locator('[data-action="apply"]').click();
  const form = page.locator('form[data-confirm="apply"]');
  await form.locator('#im-password').fill('notogri-parol');
  await form.locator('#im-code').fill(await freshCode());
  await form.getByRole('button', { name: 'Tasdiqlash' }).click();
  await expect(page.locator('[data-card="setup"] [data-note]')).toContainText('Parol noto‘g‘ri');
  expect(await legacyRows()).toBe(0);
  await form.locator('#im-password').fill(IM.password);
  await form.locator('#im-code').fill(await freshCode());
  await form.getByRole('button', { name: 'Tasdiqlash' }).click();
  await expect(page.locator('[data-result]')).toContainText('Yozildi: 21 hisob');
  await expect(page.locator('[data-card="report"] h2')).toHaveText('Solishtirish: hammasi mos');
  await expect(page.locator('[data-table="report"] tbody tr')).toHaveCount(3);
  await expect(page.locator('[data-table="report"] tbody tr.is-bad')).toHaveCount(0);
  expect(await legacyRows()).toBe(21);
  for (const card of ['plan', 'report'])
    await page.locator(`[data-card="${card}"]`).screenshot({ path: path.join(dir, `${card}.png`) });
  // telefonda: alohida oyna (o'lchamni o'zgartirish o'rtasida suratga olmaslik uchun)
  const phoneCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: await page.context().storageState(),
  });
  const phone = await phoneCtx.newPage();
  await phone.goto('/#import');
  await phone.locator('li[data-batch]').first().getByRole('button', { name: 'Ochish' }).click();
  await expect(phone.locator('[data-card="report"] h2')).toHaveText('Solishtirish: hammasi mos');
  expect(
    await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
  // qator ichidagi tugmalar kartadan chiqib ketmaydi
  expect(
    await phone.evaluate(() =>
      Array.from(document.querySelectorAll('.import-row')).every((row) => {
        const box = row.getBoundingClientRect();
        return Array.from(row.querySelectorAll('button, input')).every(
          (el) => el.getBoundingClientRect().right <= box.right + 0.5,
        );
      }),
    ),
  ).toBe(true);
  for (const card of ['review', 'plan'])
    await phone
      .locator(`[data-card="${card}"]`)
      .screenshot({ path: path.join(dir, `${card}-mobile.png`) });
  await phoneCtx.close();

  // talaba profilida eski tarix — yangi natijadan alohida
  await pageS.goto('/#profile');
  await pageS.reload();
  const legacy = pageS.locator('[data-card="legacy"]');
  await expect(legacy).toBeVisible();
  await expect(legacy).toContainText('Eski platformadagi tarix');
  await expect(legacy.locator('[data-fact="total"]')).not.toHaveText('');
  await expect(legacy.locator('[data-fact="xp"]')).toContainText('yangi 0');

  // bekor qilish: aynan shu partiya; bor hisob (talaba) qoladi, uning eski tarixi yo'qoladi
  await page.locator('[data-action="rollback"]').click();
  const rb = page.locator('form[data-confirm="rollback"]');
  await rb.locator('#im-password').fill(IM.password);
  await rb.locator('#im-code').fill(await freshCode());
  await rb.getByRole('button', { name: 'Bekor qilish' }).click();
  await expect(page.locator('[data-result]')).toContainText('Bekor qilindi: 21 hisob');
  await expect(page.locator('[data-fact="status"]')).toHaveText('bekor qilingan');
  expect(await legacyRows()).toBe(0);
  await pageS.reload();
  await expect(pageS.locator('aside.sidebar')).toBeVisible();
  await expect(pageS.locator('[data-card="legacy"]')).toHaveCount(0);
  expect((await call(pageS, '/api/legacy-import?mine=1')).json).toEqual({ imported: false });
  await sCtx.close();

  const audit = await owner(async (c) =>
    (
      await c.query(`select action from audit_log where action like 'import.%' order by id`)
    ).rows.map((r) => r.action as string),
  );
  for (const a of [
    'import.registry',
    'import.staged',
    'import.duplicate_upload',
    'import.decision',
    'import.bulk_confirm',
    'import.dry_run',
    'import.apply_denied',
    'import.approved',
    'import.applied',
    'import.rolled_back',
  ])
    expect(audit).toContain(a);
  expect([...hosts].filter((h) => FOREIGN.test(h))).toEqual([]);
  extraEnv = {};
});

/* ───────────── 10.1–10.3: «Dizayn va kontent» mustaqil serverda ───────────── */

const K = { login: 'qabul.kontent', name: 'Sinov Kontentchi', password: 'k-parol-' + hex() };
const KS = { login: 'qabul.oquvchi', name: 'Sinov Oquvchi', password: 'o-parol-' + hex() };

test('10.x: kontent — administrator matn va logotipni almashtiradi, server qayta ishga tushsa ham, baza o‘qilmasa ham sayt ishlaydi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  page.setDefaultTimeout(20_000);
  // modul sukut bo'yicha yopiq: API 404, ochiq nashr bo'sh
  extraEnv = {};
  await stopServer();
  await startServer();
  cli(['--login', K.login, '--name', K.name, '--role', 'admin'], K.password);
  cli(
    ['--login', KS.login, '--name', KS.name, '--role', 'student', '--group', 'AP-KON'],
    KS.password,
  );
  await signInAs(page, K);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  expect((await call(page, '/api/cms?view=state')).status).toBe(404);
  expect((await call(page, '/api/site/cms')).status).toBe(404);

  // bazada boshqa sinovlarning administratori ham bor: bosh administrator server sozlamasida aniq ko'rsatiladi
  const chief = { STUDYQUEST_ADMIN_UIDS: await userId(K.login) };
  extraEnv = { UNISTAY_MODULES: '+admin,+cms,+content,+skins', ...chief };
  await stopServer();
  await startServer();
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  // ikki bosqichli kirishsiz administratorga ham ochilmaydi
  await page.reload();
  expect((await call(page, '/api/cms?view=state')).status).toBe(403);
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const secret = base32Decode(setup.json.secret as string);
  expect((await call(page, '/api/auth/mfa', 'PATCH', { code: totp(secret) })).status).toBe(200);

  // vizual muharrir (haqiqiy yig'ilgan sayt): yozuv va logotip shu sahifaning o'zida almashtiriladi
  await page.goto('/#home');
  await page.reload();
  await page.locator('.sidebar nav').getByText('Saytni tahrirlash').click();
  const panel = page.getByRole('complementary', { name: 'Saytni tahrirlash' });
  await expect(panel.locator('.cv-hint')).toBeVisible();
  await page.locator('.sidebar a[href="#courses"]').click();
  await panel.locator('textarea').fill('Darslar olami');
  await page.locator('.sidebar .sq-brand img').first().click();
  const image = page.getByRole('dialog');
  await image.locator('input[type=file]').setInputFiles('tests/fixtures/white-bg.png');
  await image.getByRole('button', { name: 'Sahifada qo‘llash' }).click();
  await expect(panel).toContainText('1 ta matn o‘zgartirildi. 1 ta rasm almashtirildi.');
  await panel.getByRole('button', { name: 'Nashr qilish' }).click();
  const publish = page.getByRole('dialog', { name: 'Nashr qilish' });
  await publish.getByRole('button', { name: 'Nashr qilish (2)' }).click();
  await expect(publish).toBeHidden();
  await panel.getByRole('button', { name: 'Tahrirlashdan chiqish' }).click();
  await expect(panel).toHaveCount(0);

  // talaba: yopiq sinovda standart ko'rinish, API esa yopiq
  const ctx = await browser.newContext();
  const student = await ctx.newPage();
  student.on('request', (r) => hosts.add(new URL(r.url()).host));
  await signInAs(student, KS);
  const label = student.locator('.sidebar a[href="#courses"]');
  const logo = student.locator('.sidebar .sq-brand img').first();
  await expect(label).toHaveText('Kurslar');
  deniedClean(await call(student, '/api/cms?view=state'));
  deniedClean(await call(student, '/api/cms', 'POST', { op: 'mode', mode: 'all' }));

  // yana ikki tugma yozuvi va yangi dizayn — API orqali (muharrirda yuqorida sinaldi)
  const op = async (body: Record<string, unknown>) => {
    const r = await call(page, '/api/cms', 'POST', body);
    expect(r.status, r.text).toBe(200);
    return r.json;
  };
  const word = { kind: 'text', lang: 'uz', design: '*', expect: 0 };
  await op({
    op: 'draft',
    items: [
      { ...word, key: 'login.log-in-3.button', value: 'Saytga kirish' },
      { ...word, key: 'lesson.submit-answers.button', value: 'Ishni topshiraman' },
    ],
  });
  const drafts = (await call(page, '/api/cms?view=state')).json.drafts as {
    id: string;
    v: number;
  }[];
  await op({ op: 'publish', ids: drafts.map(({ id, v }) => ({ id, v, base: 0 })) });
  type Made = { theme: { id: string; v: number; spec: { colors: { light: { page: string } } } } };
  let { theme } = (await op({ op: 'theme.create', from: 'asl', name: 'Bahor' })) as Made;
  theme.spec.colors.light.page = '#eaf7ee';
  ({ theme } = (await op({
    op: 'theme.save',
    id: theme.id,
    v: theme.v,
    spec: theme.spec,
    access: { mode: 'all' },
  })) as Made);
  await op({ op: 'theme.publish', id: theme.id, v: theme.v });

  // hammaga ochiladi; server BUTUNLAY qayta ishga tushadi (yangi jarayon — xotirada hech narsa qolmaydi)
  await op({ op: 'mode', mode: 'all' });
  expect((await call(student, '/api/skin', 'PUT', { skin: theme.id })).status).toBe(200);
  await stopServer();
  await startServer();
  await student.reload();
  await expect(label).toHaveText('Darslar olami');
  await expect(logo).toHaveAttribute('src', /^\/api\/site\/img\//);
  expect(
    await logo.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth)),
  ).toBeGreaterThan(50);
  await label.click();
  await expect(student).toHaveURL(/#courses$/);

  // yangi dizayn va yangi yozuvlar ostida: chiqish, qayta kirish, dars, test va ball avvalgidek
  const design = () => student.evaluate(() => document.documentElement.dataset.design || '');
  await expect.poll(design).toBe(theme.id);
  await student.goto('/#profile');
  await student
    .locator('.page-heading')
    .getByRole('button', { name: /Chiqish/ })
    .click();
  await student.locator('#us-login').fill(KS.login);
  await student.locator('#us-password').fill(KS.password);
  await student.getByRole('button', { name: 'Saytga kirish' }).click();
  await expect(student.locator('aside.sidebar')).toBeVisible();
  await expect.poll(design).toBe(theme.id); // tanlov hisobda
  await student.goto('/#lesson/m7');
  await expect(student.locator('iframe[src*="mavzu-7.html"]')).toBeVisible();
  await solveQuiz(student, 'Ishni topshiraman');
  const uid = await userId(KS.login);
  const score = () =>
    owner(async (c) => ({
      attempts: Number(
        (await c.query('select count(*) from attempts where user_id = $1', [uid])).rows[0].count,
      ),
      points: (await c.query('select * from point_events where user_id = $1 order by id', [uid]))
        .rows,
    }));
  const earned = await score();
  expect(earned.attempts).toBe(1);
  expect(earned.points.length).toBeGreaterThan(0);

  // baza kontentni bermayapti va server ham yangi: oldin kirgan odamda oxirgi nashr, yangi kelganda standart
  // ko'rinish; kirish va darslar ishlayveradi
  await owner((c) => c.query('revoke select on cms_records from unistay_app'));
  try {
    await stopServer();
    await startServer();
    expect((await fetch(BASE + '/api/site/cms')).status).toBeGreaterThanOrEqual(500);
    await student.goto('/#home');
    await student.reload();
    await expect(label).toHaveText('Darslar olami');
    const guest = await browser.newContext();
    const fresh = await guest.newPage();
    await signInAs(fresh, KS);
    await expect(fresh.locator('.sidebar a[href="#courses"]')).toHaveText('Kurslar');
    await fresh.goto('/#courses');
    await expect(fresh.getByRole('heading', { level: 1 })).toBeVisible();
    await guest.close();
  } finally {
    await owner((c) => c.query('grant select on cms_records to unistay_app'));
  }

  // modulni o'chirish — darhol standart ko'rinish; yozuvlar o'chmaydi, qayta yoqilsa hammasi joyida
  extraEnv = { UNISTAY_MODULES: '+admin,+content,+skins', ...chief };
  await stopServer();
  await startServer();
  await student.goto('/#home');
  await student.reload();
  await expect(label).toHaveText('Kurslar');
  extraEnv = { UNISTAY_MODULES: '+admin,+cms,+content,+skins', ...chief };
  await stopServer();
  await startServer();
  await student.reload();
  await expect(label).toHaveText('Darslar olami');
  await expect.poll(design).toBe(theme.id);
  expect(await score()).toEqual(earned); // kontent bilan bog'liq hech bir amal ballga tegmagan
  await ctx.close();
  expect([...hosts].filter((h) => FOREIGN.test(h))).toEqual([]);
});

test('UZCLOUD: pastki qism, menyu joyi va «Bizning jamoa» — bazada saqlanadi, to‘lov ulanmaguncha obuna taklifi yo‘q', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  const KT = {
    login: 'qabul.jamoa.admin',
    name: 'Jamoa Administratori',
    password: 'jamoa-parol-' + crypto.randomBytes(4).toString('hex'),
  };
  cli(['--login', KT.login, '--name', KT.name, '--role', 'admin'], KT.password);
  const hosts = new Set<string>();
  // kontent moduli yopiq: havolalar va sahifalar ishlaydi, boshqaruv va yangiliklar havolasi yo'q
  extraEnv = {};
  await stopServer();
  await startServer();
  await page.goto('/team');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bizning jamoa');
  await expect(page.locator('.team-card')).toHaveCount(0);
  await signInAs(page, KT);
  const foot = page.locator('.site-footer');
  await expect(foot.getByRole('link', { name: 'Loyiha haqida' })).toBeVisible();
  await expect(foot.getByRole('link', { name: 'So‘nggi yangiliklar' })).toHaveCount(0);
  await expect(page.locator('.site-footer-hint')).toHaveCount(0);
  expect((await call(page, '/api/platform?view=siteContacts')).status).toBe(404);

  // modul yoqildi: administrator odam va tarmoq havolasini kiritadi
  extraEnv = {
    UNISTAY_MODULES: '+admin,+content',
    STUDYQUEST_ADMIN_UIDS: await userId(KT.login),
  };
  await stopServer();
  await startServer();
  await page.reload();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const secret = base32Decode(setup.json.secret as string);
  expect((await call(page, '/api/auth/mfa', 'PATCH', { code: totp(secret) })).status).toBe(200);
  await page.goto('/#admin/contacts');
  await page.reload();
  const box = page.locator('.bo-contacts');
  await box.getByRole('button', { name: 'Odam qo‘shish' }).click();
  await box.getByLabel('Ism va familiya').fill('Namuna Birinchi');
  await box.getByLabel('Lavozimi', { exact: true }).fill('Dizayner');
  await box.locator('.team-form input[type=file]').setInputFiles('public/icon-192.png');
  await box.locator('.team-form').getByRole('button', { name: 'Saqlash' }).click();
  await expect(box.locator('.team-admin-list img')).toBeVisible();
  await box.getByRole('tab', { name: 'Aloqa va tarmoqlar' }).click();
  await box.getByLabel('Telegram').fill('@namuna_kanal');
  await box.getByRole('button', { name: 'Saqlash' }).click();
  await expect(page.locator('.toast').last()).toContainText('Saqlandi');
  // ✈️ menyudagi «Travel» tugmasi boshida o'chiq; yoqilsa administratorning menyusida darhol chiqadi
  await expect(page.locator('.side-foot .travel-link')).toHaveCount(0);
  await box.getByRole('tab', { name: 'Travel tugmasi' }).click();
  await box.getByLabel('Menyuda ko‘rsatish').check();
  await expect(page.locator('.side-foot .travel-link')).toBeVisible();

  // server qayta ishga tushsa ham mehmon hammasini ko'radi
  await stopServer();
  await startServer();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guest = await ctx.newPage();
  guest.on('request', (r) => hosts.add(new URL(r.url()).host));
  await guest.goto('/team');
  await expect(guest.locator('.team-card h3')).toHaveText(['Namuna Birinchi']);
  await expect
    .poll(() =>
      guest.locator('.team-card img').evaluate((e) => (e as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(guest.locator('.site-footer-social a')).toHaveAttribute(
    'href',
    'https://t.me/namuna_kanal',
  );
  await guest.goto('/privacy');
  await expect(guest.locator('.legal-doc')).toContainText('UZCLOUD');
  await expect(guest.locator('.legal-doc')).not.toContainText('Firebase');

  // foydalanuvchi: menyu chapda, tepaga ko'chadi va shunday qoladi; obuna taklifi chiqmaydi
  await signInAs(guest, { login: LOGIN, password: PASSWORD });
  await expect(guest.locator('html')).toHaveAttribute('data-menu', 'side');
  await expect(guest.locator('.travel-link')).toHaveAttribute('href', 'https://travel.unistay.uz/');
  await expect(guest.locator('.site-footer-social a')).toHaveCount(1);
  await expect(guest.locator('.premium-side')).toHaveCount(0);
  await expect(guest.getByText('Obuna bo‘ling')).toHaveCount(0);
  await guest.getByRole('button', { name: 'Menyuni tepaga o‘tkazish' }).click();
  await guest.reload();
  await expect(guest.locator('.app-header nav a[href="#courses"]')).toBeVisible();
  await expect(guest.locator('aside.sidebar')).toHaveCount(0);
  expect((await call(guest, '/api/platform?view=siteContacts')).status).toBe(403);
  await ctx.close();
  expect([...hosts].filter((h) => FOREIGN.test(h))).toEqual([]);
});

test('UZCLOUD: o‘zi ro‘yxatdan o‘tish → kursda guruh tanlash → o‘qituvchi tasdiqlaydi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  extraEnv = {};
  await stopServer();
  await startServer();
  const TJ = {
    login: 'qabul.guruh.ustoz',
    name: 'Guruh Ustozi',
    password: 'ustoz-parol-' + crypto.randomBytes(4).toString('hex'),
  };
  const NEW = {
    login: 'yangi.odam',
    password: 'yangi-parol-' + crypto.randomBytes(4).toString('hex'),
  };
  cli(['--login', TJ.login, '--name', TJ.name, '--role', 'teacher'], TJ.password);
  cli(['--login', TJ.login, '--assign-group', 'AP-JOIN']);
  // administrator «Kursdagi guruhlar» da belgilagan guruh
  await owner((c) =>
    c.query(
      `insert into groups (id, title, data)
       values ('AP-JOIN', 'AP-JOIN', '{"id":"AP-JOIN","title":"AP-JOIN","selectable":true}')
       on conflict (id) do update set data = groups.data || '{"selectable":true}'`,
    ),
  );

  // ── istalgan odam o'zi ro'yxatdan o'tadi va darhol kiradi ──
  const ctx = await browser.newContext();
  const user = await ctx.newPage();
  await user.goto('/#login');
  await user.getByRole('button', { name: 'Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting' }).click();
  await user.locator('#us-first').fill('Yangi');
  await user.locator('#us-last').fill('Odam');
  await user.locator('#us-new-login').fill(NEW.login);
  await user.locator('#us-new-password').fill(NEW.password);
  await user.locator('#us-repeat').fill(NEW.password + 'x');
  await user.locator('button.la-submit').click();
  await expect(user.locator('p.la-error')).toContainText('Parollar bir xil emas');
  await user.locator('#us-repeat').fill(NEW.password);
  await user.locator('button.la-submit').click();
  await expect(user.locator('aside.sidebar')).toBeVisible();
  expect((await ctx.cookies()).find((c) => c.name === 'us-session')).toMatchObject({
    httpOnly: true,
    sameSite: 'Strict',
  });

  // ── hali kurs o'qimaydi: bosh sahifada «0 ball» emas, boshlash mumkin bo'lgan kurs turadi ──
  const facts = user.locator('.stats-grid .stat-card');
  await expect(facts.filter({ hasText: 'Mavzu o‘qish mumkin' })).toHaveAttribute(
    'href',
    '#course/tad-asoslari',
  );
  await expect(facts.filter({ hasText: 'Umumiy ball' })).toHaveCount(0);

  // ── kurs: guruh tanlanmaguncha darslar yopiq; tanlagach — darhol ochiladi ──
  await user.goto('/#lesson/m7');
  const gate = user.locator('.course-gate');
  await expect(gate).toContainText('Kursni boshlash');
  await expect(gate.getByRole('button', { name: 'Guruhim yo‘q' })).toBeVisible();
  await gate.getByLabel('Guruhingiz').selectOption('AP-JOIN');
  const lessonFile = user.waitForResponse(
    (r) => r.url().includes('/legacy/mavzu-7.html') && r.status() === 200,
  );
  await gate.getByRole('button', { name: 'Guruh bilan boshlash' }).click();
  await lessonFile;
  await expect(user.locator('iframe[src*="mavzu-7.html"]')).toBeVisible();
  // so'rov o'qituvchida; foydalanuvchi hali guruhda emas
  await user.goto('/#course/tad-asoslari');
  await expect(user.locator('.course-gate-pending')).toContainText(
    'AP-JOIN guruhiga qo‘shilish so‘rovi',
  );
  expect((await call(user, '/api/course-group')).json).toMatchObject({
    group: '',
    entry: { ok: true, group: 'AP-JOIN' },
  });

  // ── o'qituvchi: 2FA yoqadi va «Hisoblar» da so'rovni tasdiqlaydi ──
  await signInAs(page, TJ);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  await page.goto('/#profile');
  const mfa = page.locator('[data-card="mfa"]');
  await mfa.getByRole('button', { name: 'Sozlash' }).click();
  await expect(mfa.locator('img.mfa-qr')).toBeVisible();
  const secret = base32Decode(
    ((await mfa.locator('[data-secret]').textContent()) || '').replace(/\s/g, ''),
  );
  await mfa.getByLabel('Ilovadagi kod').fill(totp(secret));
  await mfa.getByRole('button', { name: 'Yoqish' }).click();
  await mfa.getByRole('button', { name: 'Yozib oldim' }).click();
  await page.goto('/#hisoblar');
  const requests = page.locator('[data-card="group-requests"]');
  await expect(requests).toContainText('Yangi Odam');
  await expect(requests).toContainText('AP-JOIN');
  await requests.getByRole('button', { name: 'Tasdiqlash' }).click();
  await expect(requests).toHaveCount(0);
  await expect(page.locator('[data-card="students"]')).toContainText('Yangi Odam');

  // ── foydalanuvchi endi guruhda: so'rov kartochkasi yo'q ──
  await user.reload();
  await expect(user.locator('.course-gate-pending')).toHaveCount(0);
  expect((await call(user, '/api/course-group')).json).toMatchObject({
    group: 'AP-JOIN',
    entry: { ok: true, via: 'student' },
  });
  await ctx.close();
});

test('UZCLOUD ball: o‘qituvchi mavzuni ochadi → slayd va test bali serverda → reyting va «Ballar»', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  extraEnv = {};
  await stopServer();
  await startServer();
  const pass = () => 'ball-parol-' + crypto.randomBytes(4).toString('hex');
  const TB = { login: 'ball.ustoz', name: 'Ball Ustozi', password: pass() };
  const A1 = { login: 'ball.bir', name: 'Birinchi Oquvchi', password: pass() };
  const A2 = { login: 'ball.ikki', name: 'Ikkinchi Oquvchi', password: pass() };
  const X1 = { login: 'ball.begona', name: 'Begona Oquvchi', password: pass() };
  cli(['--login', TB.login, '--name', TB.name, '--role', 'teacher'], TB.password);
  cli(['--login', TB.login, '--assign-group', 'AP-BALL']);
  for (const [who, group] of [
    [A1, 'AP-BALL'],
    [A2, 'AP-BALL'],
    [X1, 'AP-CHET'],
  ] as const)
    cli(
      ['--login', who.login, '--name', who.name, '--role', 'student', '--group', group],
      who.password,
    );
  const points = async (login: string) =>
    Number(
      (
        await owner((c) =>
          c.query(
            `select p.points from lesson_points p join users u on u.id = p.user_id
              where u.login = $1 and p.lesson_id = 'm1'`,
            [login],
          ),
        )
      ).rows[0]?.points ?? -1,
    );

  // ── o'qituvchi: 2FA → «Ballar» → 1-mavzuni ball uchun ochadi ──
  await signInAs(page, TB);
  await expect(page.locator('aside.sidebar a[href="#ballar"]')).toBeVisible();
  await page.goto('/#ballar');
  await expect(page.locator('[data-points="mfa"]')).toBeVisible();
  await page.goto('/#profile');
  const mfa = page.locator('[data-card="mfa"]');
  await mfa.getByRole('button', { name: 'Sozlash' }).click();
  await expect(mfa.locator('img.mfa-qr')).toBeVisible();
  const secret = base32Decode(
    ((await mfa.locator('[data-secret]').textContent()) || '').replace(/\s/g, ''),
  );
  await mfa.getByLabel('Ilovadagi kod').fill(totp(secret));
  await mfa.getByRole('button', { name: 'Yoqish' }).click();
  await mfa.getByRole('button', { name: 'Yozib oldim' }).click();
  await page.goto('/#ballar');
  const topicRow = page.locator('.topic-access li').filter({ hasText: 'Tadbirkorlik tafakkuri' });
  await topicRow.getByRole('button', { name: 'Hammaga ochiq' }).click();
  await expect(topicRow).toContainText('Ball beriladi');

  // ── o'quvchi: slaydlar va test ──
  const ctx = await browser.newContext();
  const user = await ctx.newPage();
  const outside = new Set<string>();
  user.on('request', (r) => outside.add(new URL(r.url()).host));
  await signInAs(user, A1);
  await expect(user.locator('aside.sidebar')).toBeVisible();
  await user.goto('/#lesson/m1');
  await expect(user.locator('.native-document > .inner')).toBeVisible();
  await expect.poll(() => points(A1.login)).toBe(1.7); // 1-slayd: 30 / 18
  for (let i = 0; i < 8; i++) await user.getByRole('button', { name: 'Keyingi' }).click();
  await expect.poll(() => points(A1.login)).toBeGreaterThanOrEqual(15); // 9 ta slayd
  const select = user.locator('.reader-controls').getByRole('combobox');
  await select.selectOption(String((await select.locator('option').count()) - 1)); // 10-slayd
  const bank = (
    (await (await user.request.get('/legacy/quiz/m1.json')).json()) as {
      questions: { q: string; a: string[]; c: number }[];
    }
  ).questions;
  const norm = (v: string) =>
    v
      .replace(/['‘’ʻʼ`´]/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  await user.locator('.native-document #qtGo').click();
  await user
    .locator('.native-dialog')
    .getByRole('button', { name: 'Davom etish', exact: true })
    .click();
  const boxes = user.locator('.native-document .qbox');
  await expect(boxes).toHaveCount(15);
  const reply = async (n: number, right: boolean) => {
    const box = boxes.nth(n);
    const text = norm(await box.locator('.q').innerText());
    const q = bank.find((x) => text.endsWith(norm(x.q)))!;
    expect(q, text).toBeTruthy();
    const labels = (await box.locator('button.opt').allInnerTexts()).map(norm);
    const at = labels.findIndex((l) => l.endsWith(norm(q.a[q.c])));
    await box
      .locator('button.opt')
      .nth(right ? at : (at + 1) % labels.length)
      .click();
    await expect(box.locator('.fb')).toContainText(right ? 'To‘g‘ri' : 'Noto‘g‘ri');
  };
  await reply(0, true);
  await reply(1, true);
  await reply(2, false);
  // 10 slayd (16,7) + 2 to'g'ri javob (6,7) + bir necha soniya vaqt; noto'g'ri javob ball bermaydi
  await expect.poll(() => points(A1.login)).toBeGreaterThanOrEqual(23.3);
  expect(await points(A1.login)).toBeLessThan(24);

  // ── sahifa yangilansa: test javoblari va ball joyida, server qayta ishga tushsa ham ──
  const before = await points(A1.login);
  await stopServer();
  await startServer();
  await user.reload();
  await expect(user.locator('.native-document > .inner')).toBeVisible();
  await select.selectOption(String((await select.locator('option').count()) - 1));
  await expect(boxes).toHaveCount(15); // boshlangan test davom etadi
  await expect(user.locator('.native-document .qbox .fb').first()).toContainText('To‘g‘ri');
  expect(await points(A1.login)).toBeGreaterThanOrEqual(before);

  // ── kurs sahifasi va reyting ──
  await user.goto('/#course/tad-asoslari/ranking');
  const board = user.locator('.rk-page');
  await expect(board).toContainText(A1.name);
  await expect(board).toContainText(A2.name);
  await expect(board).not.toContainText(X1.name);

  // ── bitta kompyuterda ikkinchi odam: birinchisining testi va bali aralashmaydi ──
  await user.goto('/#profile');
  await user
    .locator('.page-heading')
    .getByRole('button', { name: /Chiqish/ })
    .click();
  await expect(user.locator('[data-auth="standalone"]')).toBeVisible();
  await signInAs(user, A2);
  await expect(user.locator('aside.sidebar')).toBeVisible();
  await user.goto('/#lesson/m1');
  await expect(user.locator('.native-document > .inner')).toBeVisible();
  await expect.poll(() => points(A2.login)).toBe(1.7);
  await select.selectOption(String((await select.locator('option').count()) - 1));
  await expect(user.locator('.native-document #qtGo')).toBeVisible(); // yangi test, begona javoblarsiz

  // ── o'qituvchi natijani ko'radi va amaliy baho qo'yadi ──
  const table = page.locator('[data-card="points"]');
  await table.getByRole('button', { name: 'Yangilash' }).click();
  const line = table.locator('tr').filter({ hasText: A1.name });
  await expect(line).toContainText('10 / 18');
  await expect(table).not.toContainText(X1.name);
  await line.getByLabel(/amaliy baho/).selectOption('5');
  await expect(line.locator('b')).toHaveText(/^3[34]/); // 23,x + 10
  await ctx.close();
  expect([...outside].filter((h) => FOREIGN.test(h))).toEqual([]);
});

test('UZCLOUD 11: guruhsiz odam xizmat, kitob va darsni ochadi; sonlar jamlanadi; bitta bo‘lim ishlamasa qolgani ochiladi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  const pass = () => 'yol-parol-' + crypto.randomBytes(4).toString('hex');
  const KS = { login: 'yol.admin', name: 'Yol Admini', password: pass() };
  const TS = { login: 'yol.ustoz', name: 'Yol Ustozi', password: pass() };
  const NEW = { login: 'yol.odam', password: pass() };
  cli(['--login', KS.login, '--name', KS.name, '--role', 'admin'], KS.password);
  cli(['--login', TS.login, '--name', TS.name, '--role', 'teacher'], TS.password);
  const chief = await userId(KS.login);
  const env = (extra: string) => ({
    UNISTAY_MODULES: '+admin,+library,+services' + extra,
    STUDYQUEST_ADMIN_UIDS: chief,
  });
  extraEnv = env(',+usage-stats');
  await stopServer();
  await startServer();
  const counts = async () =>
    Object.fromEntries(
      (
        await owner((c) => c.query(`select path, step, kind, n from usage_counts order by 1, 2, 3`))
      ).rows.map((r) => [`${r.path}.${r.step}${r.kind === 'error' ? '!' : ''}`, r.n]),
    );

  // ── administrator: xizmat ochadi va bitta kitob qo'yadi ──
  await signInAs(page, KS);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const secret = base32Decode(setup.json.secret as string);
  expect((await call(page, '/api/auth/mfa', 'PATCH', { code: totp(secret) })).status).toBe(200);
  for (const input of [
    { op: 'show', shown: true },
    { op: 'launch', open: true },
  ])
    expect((await call(page, '/api/services', 'POST', { scope: 'admin', input })).status).toBe(200);
  await page.evaluate(async (b64) => {
    const send = async (body: FormData) => {
      const r = await fetch('/api/site/library', { method: 'POST', body }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error);
      return v as { id: string; up?: string };
    };
    const act = (input: unknown) => {
      const f = new FormData();
      f.set('input', JSON.stringify(input));
      return send(f);
    };
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const begun = await act({
      op: 'add',
      kind: 'textbook',
      h: 'Yo‘l kitobi',
      access: 'signed',
      rights: 'own',
      state: 'published',
      upload: { size: bytes.length, pages: 3 },
    });
    const part = new FormData();
    part.set('book', begun.id);
    part.set('n', '0');
    part.set('up', begun.up || '');
    part.set('chunk', new Blob([bytes]), 'part.bin');
    await send(part);
    await act({ op: 'finish', id: begun.id });
  }, fs.readFileSync('tests/fixtures/book.pdf').toString('base64'));
  // xodimning o'zi bo'limlarni ochsa sanalmaydi
  await page.goto('/#library');
  await expect(page.getByText('Yo‘l kitobi').first()).toBeVisible();

  // ── yangi odam: ro'yxatdan o'tishda ham, kirganda ham guruh so'ralmaydi ──
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const user = await ctx.newPage();
  await user.goto('/#login');
  await user.getByRole('button', { name: 'Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting' }).click();
  await expect(user.locator('[data-auth="standalone"] select')).toHaveCount(0);
  await expect(user.locator('[data-auth="standalone"]')).not.toContainText(
    /talaba|guruhingizni tanlang/i,
  );
  await user.locator('#us-first').fill('Namuna');
  await user.locator('#us-last').fill('Yolchi');
  await user.locator('#us-new-login').fill(NEW.login);
  await user.locator('#us-new-password').fill(NEW.password);
  await user.locator('#us-repeat').fill(NEW.password);
  await user.locator('button.la-submit').click();
  await expect(user.locator('.app-header, .topbar').first()).toBeVisible();
  await expect(user.locator('main h1').first()).toBeVisible();
  await expect(user.locator('main')).not.toContainText(/talaba/i);

  // ── kursga yozilmasdan: xizmat buyurtmasi va kitob ──
  await user.goto('/#services');
  await user.locator('.svc-card').filter({ hasText: 'Taqdimot' }).first().click();
  const form = user.getByRole('dialog', { name: /Taqdimot/ });
  await form.getByLabel('Mavzu yoki ish nomi').fill('Namuna mavzu');
  await form.getByLabel(/Nima kerak/).fill('Sinov uchun yozilgan namuna matn, 12 ta slayd');
  await form.getByRole('button', { name: /Taklif so‘rash/ }).click();
  await expect.poll(() => new URL(user.url()).hash).toBe('#services/mine');
  await user.goto('/#library');
  await user.getByText('Yo‘l kitobi').first().click();
  await expect.poll(() => new URL(user.url()).hash).toMatch(/^#library\/[^/]+$/);
  await user.goto('/' + new URL(user.url()).hash.replace('#library/', '#library/read/'));
  await expect(user.locator('canvas').first()).toBeVisible();

  // ── kurs: «Guruhim yo'q» bilan ham dars darhol ochiladi ──
  await user.goto('/#courses');
  await expect(user.locator('main a[href^="#course/"], main .course-card').first()).toBeVisible();
  await user.goto('/#course/tad-asoslari');
  await expect(user.locator('main h1').first()).toBeVisible();
  await user.goto('/#lesson/m1');
  await user.locator('.course-gate').getByRole('button', { name: 'Guruhim yo‘q' }).click();
  await expect(user.locator('.native-document > .inner')).toBeVisible();
  const whole = {
    'book.done': 1,
    'book.look': 1,
    'book.pick': 1,
    'book.read': 1,
    'lesson.done': 1,
    'lesson.look': 1,
    'lesson.open': 1,
    'lesson.pick': 1,
    'service.done': 1,
    'service.fill': 1,
    'service.look': 1,
    'service.pick': 1,
  };
  await expect.poll(counts, { timeout: 15_000 }).toEqual(whole);
  // sahifa yangilansa — o'sha tashrif, son o'zgarmaydi
  await user.goto('/#library');
  await user.reload();
  await expect(user.getByText('Yo‘l kitobi').first()).toBeVisible();

  // ── yangi oyna — yangi tashrif: xizmatni tanladi, lekin buyurtma bermadi ──
  const again = await ctx.newPage();
  await again.goto('/#services');
  await again.locator('.svc-card').filter({ hasText: 'Taqdimot' }).first().click();
  await expect(again.getByRole('dialog', { name: /Taqdimot/ })).toBeVisible();
  await expect
    .poll(counts, { timeout: 15_000 })
    .toEqual({ ...whole, 'service.look': 2, 'service.pick': 2 });

  // ── bitta bo'limning fayli kelmadi: faqat o'sha joyda xabar, menyu va qolgan sahifa ishlaydi ──
  const poor = await ctx.newPage();
  await poor.goto('/#home');
  await expect(poor.locator('main h1').first()).toBeVisible();
  await poor.waitForTimeout(1500); // bosh sahifaning o‘z bo‘laklari kelib bo‘lsin
  await poor.route('**/_next/static/chunks/**', (r) => r.abort());
  await poor.evaluate(() => (location.hash = 'library'));
  await expect(poor.getByTestId('part-failed')).toContainText('Bu bo‘lim yuklanmadi');
  await poor.evaluate(() => (location.hash = 'home'));
  await expect(poor.locator('main h1').first()).toBeVisible();
  await expect(poor.getByTestId('part-failed')).toHaveCount(0);
  await poor.unroute('**/_next/static/chunks/**');
  await poor.evaluate(() => (location.hash = 'library'));
  const book = poor.getByText('Yo‘l kitobi').first();
  // bo'lim o'zi ham qayta urinadi: tugma ko'rinib turgan bo'lsagina bosiladi
  await expect(async () => {
    const retry = poor.getByRole('button', { name: 'Qayta urinish' });
    if (await retry.isVisible()) await retry.click({ timeout: 1000 }).catch(() => {});
    await expect(book).toBeVisible({ timeout: 3000 });
  }).toPass({ timeout: 40_000 });
  await expect.poll(async () => (await counts())['book.look!'], { timeout: 15_000 }).toBe(1);

  // ── administrator: sonlar sahifasi; o'qituvchi va foydalanuvchiga yopiq ──
  await page.goto('/#admin/usage');
  const stats = page.getByTestId('usage-stats');
  const service = stats.locator('[data-path="service"]');
  await expect(service.getByTestId('started')).toHaveText('2');
  await expect(service.getByTestId('finished')).toContainText('1');
  await expect(service.locator('[data-step="pick"]')).toContainText('1 tasi shu yerda to‘xtagan');
  await expect(stats.locator('[data-path="book"] .us-errors')).toContainText('Texnik xato');
  await expect(stats.locator('[data-path="lesson"]').getByTestId('finished')).toContainText('100%');
  expect((await call(user, '/api/admin/usage')).status).toBe(403);
  const tctx = await browser.newContext();
  const teacher = await tctx.newPage();
  await signInAs(teacher, TS);
  await expect(teacher.locator('aside.sidebar')).toBeVisible();
  expect((await call(teacher, '/api/admin/usage')).status).toBe(403);
  await tctx.close();

  // ── modul o'chiq: kartochka, manzil va API yopiq, brauzer ham hech narsa yubormaydi ──
  extraEnv = env('');
  await stopServer();
  await startServer();
  const posted: string[] = [];
  const calm = await ctx.newPage();
  calm.on('request', (r) => posted.push(new URL(r.url()).pathname));
  await calm.goto('/#library');
  await expect(calm.getByText('Yo‘l kitobi').first()).toBeVisible();
  await calm.waitForTimeout(2500);
  expect(posted).not.toContain('/api/usage');
  expect((await call(calm, '/api/usage', 'POST', { e: [['book', 'look', 'step']] })).status).toBe(
    404,
  );
  await page.goto('/#admin');
  await page.reload();
  await expect(page.locator('main h1').first()).toBeVisible();
  await expect(page.getByText('Foydalanish statistikasi')).toHaveCount(0);
  await page.goto('/#admin/usage');
  await expect(page.getByTestId('usage-stats')).toHaveCount(0);
  expect((await call(page, '/api/admin/usage')).status).toBe(404);
  await ctx.close();
});

test('UZCLOUD 12: yangi hisob → buyurtma → guruh so‘rovi → guruh almashdi: «Bugun» va kabinet faqat o‘zinikini ko‘rsatadi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  const pass = () => 'kabinet-parol-' + crypto.randomBytes(4).toString('hex');
  const KA = { login: 'kabinet.admin', name: 'Kabinet Admini', password: pass() };
  const MATE = { login: 'kabinet.dosh', name: 'Guruhdosh Namuna', password: pass() };
  const NEW = { login: 'kabinet.odam', password: pass() };
  cli(['--login', KA.login, '--name', KA.name, '--role', 'admin'], KA.password);
  cli(
    ['--login', MATE.login, '--name', MATE.name, '--role', 'student', '--group', 'KB-1'],
    MATE.password,
  );
  const env = (extra: string) => ({
    UNISTAY_MODULES: '+admin,+library,+services' + extra,
    STUDYQUEST_ADMIN_UIDS: '',
  });
  extraEnv = { ...env(',+my-cabinet'), STUDYQUEST_ADMIN_UIDS: await userId(KA.login) };
  await stopServer();
  await startServer();
  await signInAs(page, KA);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const code = totp(base32Decode(setup.json.secret as string));
  expect((await call(page, '/api/auth/mfa', 'PATCH', { code })).status).toBe(200);
  const boss = async (url: string, body: unknown) =>
    expect((await call(page, url, 'POST', body)).status, url).toBe(200);
  const service = (input: unknown) => boss('/api/services', { scope: 'admin', input });
  await service({ op: 'show', shown: true });
  await service({ op: 'launch', open: true });
  for (const group of ['KB-1', 'KB-2'])
    await boss('/api/accounts', { action: 'courseGroup', group, on: true });

  // ── yangi hisob: uchta ixtiyoriy boshlanish; nol ball, guruh talabi va majburiy dars yo'q ──
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const user = await ctx.newPage();
  await user.goto('/#login');
  await user.getByRole('button', { name: 'Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting' }).click();
  await user.locator('#us-first').fill('Namuna');
  await user.locator('#us-last').fill('Kabinetchi');
  await user.locator('#us-new-login').fill(NEW.login);
  await user.locator('#us-new-password').fill(NEW.password);
  await user.locator('#us-repeat').fill(NEW.password);
  await user.locator('button.la-submit').click();
  const today = user.getByTestId('today');
  await expect(today.locator('.td-start a b')).toHaveText([
    'Kutubxonani ochish',
    'Xizmatlarni ko‘rish',
    'Kurslarni ko‘rish',
  ]);
  await expect(user.locator('main')).not.toContainText(/Umumiy ball|guruhingiz/i);
  await expect(user.getByRole('dialog')).toHaveCount(0);

  // ── faqat buyurtmasi bor odam: administrator yozgach javob birinchi kartada, o'qilgach yo'qoladi ──
  const odam = await userId(NEW.login);
  const input = {
    op: 'order',
    kind: 'taqdimot',
    title: 'Namuna taqdimot',
    text: 'Sinov uchun yozilgan namuna matn',
    contact: '@namuna',
  };
  expect((await call(user, '/api/services', 'POST', { input })).status).toBe(200);
  const feed = async (p: Page) => (await call(p, '/api/cabinet')).json as Record<string, any>;
  const order = (await feed(user)).orders.v[0].id as string;
  await service({ op: 'msg', uk: odam, id: order, text: 'Nechta slayd kerak?' });
  await user.reload();
  await expect(today.locator('.td-first h3')).toHaveText('Namuna taqdimot');
  await today.locator('.td-first').getByRole('link', { name: 'Xabarni o‘qish' }).click();
  await expect(user).toHaveURL(new RegExp('#services/mine/' + order));
  await expect(user.locator('#buyurtma-' + order)).toContainText('Nechta slayd kerak?');
  await expect.poll(async () => (await feed(user)).orders.v[0].need).toBeUndefined();

  // ── guruh so'rovi kutilmoqda: dars ochiq va o'z bali bor, guruh reytingi yopiq ──
  await user.goto('/#lesson/m1');
  const gate = user.locator('.course-gate');
  await gate.getByLabel('Guruhingiz').selectOption('KB-1');
  await gate.getByRole('button', { name: 'Guruh bilan boshlash' }).click();
  await expect(user.locator('.native-document > .inner')).toBeVisible();
  // ball ochilmagan mavzuga yoziladi: ochilgan m1 da birinchi slayd saqlansa, server ballni qayta hisoblaydi
  await owner((c) =>
    c.query(`insert into lesson_points (user_id, lesson_id, points) values ($1, 'm2', 41)`, [odam]),
  );
  const SCORE = /^4[1-4](,\d)? ball/; // 41 va m1 dan yig'ilgani (birinchi slayd va o'qish vaqti)
  await user.goto('/#profile');
  await user.reload();
  const cabinet = user.getByTestId('cabinet');
  const group = cabinet.locator('[data-box="group"] .cb-group');
  await expect(group).toHaveAttribute('data-state', 'pending');
  await expect(cabinet.locator('.cb-score')).toHaveText(SCORE);
  await user.goto('/#ranking');
  await expect(user.getByTestId('no-group-ranking')).toBeVisible();
  const board = async () =>
    ((await call(user, '/api/platform?view=academic')).json.leaderboard as { name: string }[]).map(
      (r) => r.name,
    );
  expect(await board()).toEqual([]);

  // ── tasdiqlandi, keyin administrator boshqa guruhga o'tkazdi: eski guruh yo'qoladi, ball qoladi ──
  await boss('/api/accounts', {
    action: 'groupRequest',
    userId: odam,
    group: 'KB-1',
    approve: true,
  });
  expect(await board()).toContain(MATE.name);
  await boss('/api/accounts', {
    action: 'group',
    userId: odam,
    group: 'KB-2',
    reason: 'Sinov: guruh almashdi',
  });
  expect(await board()).not.toContain(MATE.name);
  await user.goto('/#profile');
  await user.reload();
  await expect(group).toHaveAttribute('data-state', 'approved');
  await expect(group).toContainText('KB-2');
  await expect(group).not.toContainText('KB-1');
  await expect(cabinet.locator('.cb-score')).toHaveText(SCORE);

  // ── boshqa odam begona buyurtma va suhbatni ko'rmaydi; kirmagan odamga manzil yopiq ──
  const mctx = await browser.newContext();
  const mate = await mctx.newPage();
  await signInAs(mate, MATE);
  await expect(mate.locator('aside.sidebar')).toBeVisible();
  expect((await feed(mate)).orders.v).toEqual([]);
  await mctx.close();
  const none = await browser.newContext();
  expect((await none.request.get(BASE + '/api/cabinet')).status()).toBe(401);
  await none.close();

  // ── hisobdan chiqish kabinetning o'zida: seans serverda ham yopiladi ──
  const octx = await browser.newContext();
  const leaver = await octx.newPage();
  await signInAs(leaver, MATE);
  await leaver.goto('/#profile');
  // profil rasmi: qo'yiladi, qayta ochilganda ham turadi, boshqa odamga berilmaydi
  const face = leaver.locator('.cb-head .cb-face img');
  await leaver.getByRole('button', { name: 'Rasm qo‘yish' }).click();
  const photo = leaver.getByRole('dialog', { name: 'Profil rasmi' });
  await photo.locator('input[type=file]').setInputFiles('public/skins/daftar/cover-crm-360.webp');
  await photo.getByRole('button', { name: 'Saqlash' }).click();
  await expect(photo).toHaveCount(0);
  await expect(face).toBeVisible();
  await leaver.reload();
  await expect(face).toBeVisible();
  await expect.poll(() => face.evaluate((i) => (i as HTMLImageElement).naturalWidth)).toBe(512);
  expect((await user.request.get(BASE + '/api/cabinet/photo')).status()).toBe(404);
  await leaver.locator('.cb-head').getByRole('button', { name: 'Chiqish' }).click();
  await expect(leaver.getByTestId('cabinet')).toHaveCount(0);
  await expect
    .poll(async () => (await leaver.request.get(BASE + '/api/cabinet')).status())
    .toBe(401);
  expect((await leaver.request.get(BASE + '/api/cabinet/photo')).status()).toBe(401);
  await octx.close();

  // ── modul o'chiq: manzil yopiq, bosh sahifa va profil avvalgidek ──
  extraEnv = env('');
  await stopServer();
  await startServer();
  const asked: string[] = [];
  user.on('request', (r) => asked.push(new URL(r.url()).pathname));
  await user.reload();
  await expect(user.locator('.profile-hero')).toBeVisible();
  await expect(cabinet).toHaveCount(0);
  await user.goto('/#home');
  await expect(user.locator('.home-banner')).toBeVisible();
  await expect(today).toHaveCount(0);
  expect(asked).not.toContain('/api/cabinet');
  expect((await call(user, '/api/cabinet')).status).toBe(404);
  await ctx.close();
});

test('UZCLOUD 13: bitta qidiruv — lotin, kirill va xatoli so‘z; bosganda aniq joy; begona e’lon va pullik matn chiqmaydi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  const pass = () => 'qidiruv-parol-' + crypto.randomBytes(4).toString('hex');
  const KA = { login: 'qidiruv.admin', name: 'Qidiruv Admini', password: pass() };
  const ONE = { login: 'qidiruv.bir', name: 'Birinchi Namuna', password: pass() };
  const TWO = { login: 'qidiruv.ikki', name: 'Ikkinchi Namuna', password: pass() };
  cli(['--login', KA.login, '--name', KA.name, '--role', 'admin'], KA.password);
  cli(
    ['--login', ONE.login, '--name', ONE.name, '--role', 'student', '--group', 'QD-1'],
    ONE.password,
  );
  cli(
    ['--login', TWO.login, '--name', TWO.name, '--role', 'student', '--group', 'QD-2'],
    TWO.password,
  );
  const env = (extra: string) => ({
    UNISTAY_MODULES: '+admin,+library,+services,+content,+announcements' + extra,
    STUDYQUEST_ADMIN_UIDS: '',
  });
  extraEnv = { ...env(',+smart-search'), STUDYQUEST_ADMIN_UIDS: await userId(KA.login) };
  await stopServer();
  await startServer();
  await signInAs(page, KA);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const code = totp(base32Decode(setup.json.secret as string));
  expect((await call(page, '/api/auth/mfa', 'PATCH', { code })).status).toBe(200);
  const service = async (input: unknown) =>
    expect((await call(page, '/api/services', 'POST', { scope: 'admin', input })).status).toBe(200);
  await service({ op: 'show', shown: true });
  await service({ op: 'launch', open: true });
  const made = await page.evaluate(async () => {
    const f = new FormData();
    f.set(
      'input',
      JSON.stringify({
        op: 'add',
        h: 'Zangoriqayiq uchrashuvi',
        t: 'Faqat birinchi guruh uchun yig‘ilish',
        aud: { kind: 'group', id: 'QD-1' },
        publish: true,
      }),
    );
    const r = await fetch('/api/announcements', { method: 'POST', body: f });
    return { status: r.status, json: await r.json() };
  });
  expect(made.status, JSON.stringify(made.json)).toBe(200);
  const news = made.json.id as string;

  const search = async (p: Page, q: string, more: object = {}) => {
    const r = await call(p, '/api/search', 'POST', { q, ui: 'uz', ...more });
    expect(r.status, q).toBe(200);
    return r.json as unknown as {
      hits: { id: string; state: string; text?: string }[];
      total: number;
    };
  };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const one = await ctx.newPage();
  await signInAs(one, ONE);
  const box = one.getByRole('combobox', { name: 'Saytdan qidirish' }).locator('visible=true');
  const options = one.locator('.smart-results [role="option"]');
  await expect(box).toBeVisible();

  // ── uch xil yozuv va xato bilan: bir xil mavzu ──
  for (const q of ['biznes reja', 'бизнес режа', 'biznes reia']) {
    await box.fill(q);
    await expect(options.filter({ hasText: 'Biznes-reja tuzish' }).first()).toBeVisible();
  }
  // ── dars matnidan: bosilsa aynan o'sha slayd ochiladi ──
  await box.fill('drel sotib olmaydi');
  await expect(options.first()).toContainText('slayd');
  await options.first().click();
  await expect(one).toHaveURL(/#lesson\/m2\/4$/);
  await expect(one.locator('.native-document > .inner')).toBeVisible();
  await one.goto('/#home'); // dars ichida menyu yo'q
  await expect(box).toHaveValue('');
  // ── xizmat: narxi bilan, bosilsa o'sha karta ajratib ko'rsatiladi ──
  await box.fill('taqdimot');
  await options
    .filter({ has: one.locator('.smart-price') })
    .first()
    .click();
  await expect(one).toHaveURL(/#services\/xizmat\/[\w-]+$/);
  await expect(one.locator('.svc-card.is-target')).toBeInViewport();
  // ── guruhga atalgan e'lon: egasiga chiqadi va o'sha e'lon ochiladi ──
  await box.fill('zangoriqayiq');
  await expect(options).toHaveCount(1);
  await options.first().click();
  await expect(one).toHaveURL(new RegExp('#yangiliklar/' + news + '$'));
  await expect(one.locator('#elon-' + news)).toContainText('Zangoriqayiq');

  // ── begona guruh, mehmon: natija ham, son ham yo'q; pullik dars matni topilmaydi ──
  const empty = { hits: [], total: 0, more: false, kinds: {}, langs: {}, states: {} };
  const ctx2 = await browser.newContext();
  const two = await ctx2.newPage();
  await signInAs(two, TWO);
  await expect(two.locator('aside.sidebar')).toBeVisible();
  const ctx3 = await browser.newContext();
  const guest = await ctx3.newPage();
  await guest.goto('/#home');
  for (const p of [two, guest])
    for (const q of ['zangoriqayiq', 'зангориқайиқ', 'Zangoriqayiq uchrashuvi'])
      expect(await search(p, q)).toEqual(empty);
  for (const p of [one, two, guest])
    for (const q of ['liqillasa oyog‘i sozlanadi', 'molton ostki mato'])
      expect(await search(p, q)).toEqual(empty);
  const paid = (await search(guest, 'stol servirovkasi')).hits[0];
  expect(paid).toMatchObject({ id: 'lesson:r3', state: 'locked' });
  expect(paid).not.toHaveProperty('text');
  // kirmagan odam ham menyudan qidira oladi
  const open = guest.getByRole('combobox', { name: 'Saytdan qidirish' }).locator('visible=true');
  await open.fill('maxfiylik');
  await expect(guest.locator('.smart-results [role="option"]').first()).toContainText('Maxfiylik');
  await guest.locator('.smart-results [role="option"]').first().click();
  await expect(guest).toHaveURL(/\/privacy\?lang=uz$/);

  // ── topilmasa: filtrni tozalash taklifi ──
  await one.goto('/#home');
  await box.fill('biznes');
  await one
    .locator('.smart-kinds')
    .getByRole('button', { name: /^Mavzu/ })
    .click();
  await box.fill('maxfiylik siyosati');
  await expect(one.locator('.smart-note')).toContainText('Hech narsa topilmadi');
  await one.getByRole('button', { name: 'Filtrlarni tozalash' }).click();
  await expect(options.first()).toContainText('Maxfiylik siyosati');

  // ── qidirilgan so'z server jurnalida ham, bazada ham qolmaydi ──
  const secret = 'izqolmasin' + crypto.randomBytes(3).toString('hex');
  expect(await search(one, secret)).toEqual(empty);
  expect(serverLog).not.toContain(secret);
  await ctx2.close();
  await ctx3.close();

  // ── modul o'chiq: manzil yopiq, menyuda avvalgi qidiruv ──
  extraEnv = env('');
  await stopServer();
  await startServer();
  await one.reload();
  await expect(one.locator('.search-box input:visible')).toHaveCount(1);
  await expect(one.locator('.smart-search')).toHaveCount(0);
  const shut = await call(one, '/api/search', 'POST', { q: 'biznes', ui: 'uz' });
  expect([shut.status, shut.json.code]).toEqual([404, 'MODULE_DISABLED']);
  await one.locator('.search-box input:visible').fill('6-mavzu');
  await expect(one.locator('#search-results [role="option"]').first()).toContainText(
    'Biznes-model',
  );
  await ctx.close();
});

/* ───────────── 14–16.1: xizmat, to'lov, o'qituvchi, taklif (hamma narx va foiz — sinov misoli) ───────────── */

const TRADE =
  '+admin,+admin-tasks,+services,+finance,+files,+teaching,+teacher-courses,+trial-lessons,+order-care,' +
  '+earnings,+promo-codes,+referral,+teacher-apply,+my-cabinet';
const PAID_COURSE = 'restoran';
type Chief = { page: Page; sure: () => { password: string; code: string } };
/** Administrator kiradi, ikki bosqichli kirishni yoqadi va moliyani sozlaydi (rekvizit, usul, ulush, muddatlar). */
async function openShop(page: Page, login: string): Promise<Chief> {
  const who = { login, name: 'Savdo Admini', password: 'savdo-parol-' + hex() };
  cli(['--login', who.login, '--name', who.name, '--role', 'admin'], who.password);
  extraEnv = { UNISTAY_MODULES: TRADE, STUDYQUEST_ADMIN_UIDS: await userId(who.login) };
  await stopServer();
  await startServer();
  await signInAs(page, who);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const on = await call(page, '/api/auth/mfa', 'PATCH', {
    code: totp(base32Decode(setup.json.secret as string)),
  });
  expect(on.status, on.text).toBe(200);
  const codes = [...(on.json.recoveryCodes as string[])];
  const sure = () => ({ password: who.password, code: codes.pop()! });
  const finance = async (body: object) => {
    const r = await call(page, '/api/finance', 'POST', { ...body, ...sure() });
    expect(r.status, r.text).toBe(200);
  };
  const desk = async () =>
    (await call(page, '/api/finance')).json as {
      v: number;
      data: Record<string, unknown>;
      methods: { bank: boolean };
    };
  await finance({
    op: 'requisites',
    receiver: 'SINOV QABUL QILUVCHI',
    card: '8600 0000 0000 0007',
    account: '',
    bank: 'Sinov bank',
    mfo: '',
    inn: '',
    note: '',
  });
  if (!(await desk()).methods.bank)
    await finance({ op: 'methods', v: (await desk()).v, bank: true, click: false, payme: false });
  const now = await desk();
  await finance({
    op: 'settings',
    v: now.v,
    data: {
      ...now.data,
      docDays: 30,
      referral: {
        percent: 15,
        days: 60,
        wait: 0,
        kinds: ['course', 'service'],
        min: 0,
        by: 'platform',
      },
    },
  });
  for (const kind of ['course', 'service'])
    await finance({
      op: 'share',
      scope: 'platform',
      kind,
      ref: '',
      percent: 80,
      by: 'shared',
      from: '',
      reason: 'Sinov kelishuvi',
    });
  return { page, sure };
}
async function newcomer(browser: Browser, first: string, start = '/#login', phone = true) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 390, height: 844 } } : {});
  const p = await ctx.newPage();
  await p.goto(start);
  if (!start.includes('#login')) {
    // havoladagi belgi saqlanib, manzildan olib tashlanadi
    await expect.poll(() => p.url()).not.toContain('taklif=');
    await p.goto('/#login');
  }
  const login = 'savdo.' + hex(),
    password = 'odam-parol-' + hex();
  await p.getByRole('button', { name: 'Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting' }).click();
  await p.locator('#us-first').fill(first);
  await p.locator('#us-last').fill('Sinovov');
  await p.locator('#us-new-login').fill(login);
  await p.locator('#us-new-password').fill(password);
  await p.locator('#us-repeat').fill(password);
  await p.locator('button.la-submit').click();
  await expect.poll(async () => (await call(p, '/api/platform')).json.user).toBeTruthy();
  return { ctx, page: p, login, password, id: await userId(login) };
}
/** «To'lov qildim» shakli: kim nomidan, taxminiy vaqt (bugun, Toshkent) va yuborish. */
async function claimInUi(page: Page, payer: string) {
  const win = page.locator('.pw');
  await win.getByRole('button', { name: /To‘lov qildim/ }).click();
  await win.locator('.pw-form input').first().fill(payer);
  await win.getByLabel('Taxminiy vaqt').fill('00:01');
  await win.getByRole('button', { name: 'Tekshirishga yuborish' }).click();
  await expect(win).toContainText('Tekshirilmoqda');
}
/** Administrator «Bugungi ishlar» dagi to'lovni ochadi, bankdagi tushumni yozadi va tasdiqlaydi. */
async function approveInUi(page: Page, buyer: string, opRef: string) {
  await page.goto('/#ishlar');
  await page.reload();
  const row = page.locator('.dk-row').filter({ hasText: 'To‘lov' }).filter({ hasText: buyer });
  await expect(row).toHaveCount(1);
  await row.getByRole('link').first().click();
  const card = page.locator('.fn-claim');
  await expect(card).toContainText(buyer);
  await card.getByRole('button', { name: 'Tasdiqlash' }).click();
  await card.getByLabel(/Bank operatsiyasi raqami/).fill(opRef);
  await card.getByLabel(/Bankda tushumni tekshirdim/).check();
  await card.getByRole('button', { name: /Tasdiqlash/ }).click();
}

test('15 + 16.1: guruhsiz odam promokod bilan to‘laydi → admin bankdan tasdiqlaydi → kurs ochiladi; taklif mukofoti; modul yopilsa — yopiq', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  const hosts = new Set<string>();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  const chief = await openShop(page, 'savdo.admin1');
  const shop = await call(page, '/api/platform', 'POST', {
    action: 'courseAccessAdmin',
    input: {
      op: 'shop',
      course: PAID_COURSE,
      price: '100 000',
      how: '',
      paid: true,
      groups: [],
    },
  });
  expect(shop.status, shop.text).toBe(200);
  const s = chief.sure();
  const promo = await call(page, '/api/promo-codes', 'POST', {
    op: 'save',
    id: '',
    v: 0,
    code: 'SINOV20',
    percent: 20,
    startDay: new Date(Date.now() - 86400_000).toISOString().slice(0, 10),
    startTime: '00:00',
    endDay: '',
    endTime: '',
    max: null,
    perUser: 1,
    first: true,
    courses: null,
    services: [],
    groups: [],
    by: 'shared',
    note: '',
    password: s.password,
    code2: s.code,
  });
  expect(promo.status, promo.text).toBe(200);

  // ── taklif qiluvchi havolasini oladi; do'sti shu havola bilan yangi hisob ochadi ──
  const host = await newcomer(browser, 'Taklifchi');
  await host.page.goto('/#taklif');
  const link = await host.page.locator('.iv-link input').inputValue();
  expect(link).toContain('?taklif=');
  const buyer = await newcomer(browser, 'Xaridor', link.replace(/^https?:\/\/[^/]+/, ''));

  // ── to'lov oynasi: kod summadan oldin tekshiriladi, chegirma aniq ko'rinadi ──
  const b = buyer.page;
  await b.goto('/#course/' + PAID_COURSE);
  await b.locator('.pw-panel button').first().click();
  const win = b.locator('.pw');
  await win.getByLabel(/Promokod/).fill('YOQKOD');
  await win.getByRole('button', { name: 'Qo‘llash' }).click();
  await expect(win.getByRole('alert')).toContainText(/promokod/i);
  await win.getByLabel(/Promokod/).fill('sinov20');
  await win.getByRole('button', { name: 'Qo‘llash' }).click();
  await expect(win).toContainText('80 000 so‘m');
  await win.getByRole('button', { name: /To‘lashga o‘tish/ }).click();
  await expect(win).toContainText('8600 0000 0000 0007');
  // to'lovgacha dars yopiq: havola orqali ham, API orqali ham
  const lessonUrl = '/api/platform?view=legacyLesson&lesson=r1';
  expect((await call(b, lessonUrl)).status).toBe(403);
  await claimInUi(b, 'Karim Sinovov');
  expect((await call(b, lessonUrl)).status).toBe(403);

  // ── admin tasdiqlaydi: bitta tushum, bitta huquq; ustma-ust bosish ikkinchisini yaratmaydi ──
  await approveInUi(page, 'Xaridor', 'QABUL-0001');
  await expect.poll(async () => (await call(b, lessonUrl)).status).toBe(200);
  const money = await owner((c) =>
    c.query(`select kind, amount, payee_share, platform_share from ledger order by id`),
  );
  expect(money.rows).toEqual([
    { kind: 'income', amount: '8000000', payee_share: '0', platform_share: '8000000' },
  ]);
  await b.goto('/#xaridlar');
  await expect(b.locator('main')).toContainText('To‘langan');
  await b.goto('/#profile');
  await expect(b.locator('[data-box="pays"], .cb-tiles')).toContainText(/To‘langan/);
  // ishlar ro'yxatida qolmadi
  await page.goto('/#ishlar');
  await page.reload();
  await expect(page.locator('.dk-list')).toBeVisible();
  await expect(page.locator('.dk-row').filter({ hasText: 'Xaridor' })).toHaveCount(0);

  // ── taklif mukofoti: bitta, faqat egasida; do'stning ismi va xaridi ko'rsatilmaydi ──
  await host.page.reload();
  await expect(host.page.locator('.iv')).toContainText('−15%');
  await expect(host.page.locator('.iv')).toContainText('Tayyor');
  await expect(host.page.locator('.iv')).not.toContainText('Xaridor');
  // begona odam moliya bo'limini ham, promokodlarni ham ko'rmaydi
  for (const url of ['/api/finance', '/api/promo-codes', '/api/referral?view=desk'])
    expect((await call(host.page, url)).status, url).toBeGreaterThanOrEqual(403);

  // ── modullar yopilsa: manzil va API yopiq, sotib olingan kurs esa ochiq qoladi ──
  extraEnv = { ...extraEnv, UNISTAY_MODULES: '+admin,+services,+my-cabinet' };
  await stopServer();
  await startServer();
  for (const url of [
    '/api/pay',
    '/api/finance',
    '/api/promo-codes',
    '/api/referral',
    '/api/teacher-apply',
    '/api/teacher-courses',
    '/api/order-care',
    '/api/earnings',
    '/api/trial-lesson?id=m1',
  ]) {
    const r = await call(b, url);
    expect([url, r.status, r.json.code]).toEqual([url, 404, 'MODULE_DISABLED']);
  }
  expect((await call(b, lessonUrl)).status).toBe(200);
  for (const part of ['taklif', 'ariza', 'xaridlar', 'daromad', 'muharrir']) {
    await b.goto('/#' + part);
    await b.reload();
    await expect(b.locator('main h1, main h2').first()).toBeVisible();
    await expect(b.locator('.iv, .ta, .er, .cx-editor'), part).toHaveCount(0);
  }
  expect([...hosts].filter((h) => FOREIGN.test(h))).toEqual([]);
  await host.ctx.close();
  await buyer.ctx.close();
});

test('16 + 16.1: ariza → tasdiq → o‘qituvchi kursi → nashr → bepul sinov darsi → sotib olish → o‘qituvchi ulushi', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  const chief = await openShop(page, 'savdo.admin2');

  // ── oddiy foydalanuvchi ariza yozadi: qoralama, hujjat, tekshirish, yuborish ──
  const t = await newcomer(browser, 'Ustozbek');
  const u = t.page;
  await u.goto('/#ariza');
  const form = u.locator('.ta-form');
  await u.getByRole('button', { name: 'Tekshirib chiqish' }).click();
  await expect(u.locator('.ta-bad').first()).toBeVisible();
  await form.getByLabel('Mutaxassisligingiz').fill('Buxgalter');
  await form.getByLabel('Ish tajribasi, yil').fill('6');
  await form.getByLabel('Qayerda va nima ish qilgansiz').fill('Savdo korxonasida bosh buxgalter');
  await form.getByLabel('Yo‘nalish').fill('Kichik biznesda soliqlar');
  await form.getByLabel(/^Namunaviy dars: mavzusi/).fill('Aylanma soliq: reja va bitta misol');
  await u.locator('.ta input[type=file]').setInputFiles({
    name: 'diplom.pdf',
    mimeType: 'application/pdf',
    buffer: fs.readFileSync('tests/fixtures/book.pdf'),
  });
  await expect(u.locator('.ta-files')).toContainText('diplom.pdf');
  await expect(u.locator('.ta-privacy')).toContainText('30 kun');
  await u.getByRole('button', { name: 'Tekshirib chiqish' }).click();
  await u.locator('.ta-agree input').check();
  await u.getByRole('button', { name: 'Arizani yuborish' }).click();
  await expect(u.locator('.ta')).toContainText('Arizangiz tekshirilmoqda');
  // ariza vakolat bermaydi; hujjat begonaga ochilmaydi
  expect((await call(u, '/api/teacher-courses')).status).toBe(403);
  const file = await u.locator('.ta-files a').first().getAttribute('href');
  const other = await newcomer(browser, 'Begona');
  expect((await call(other.page, file!)).status).toBeGreaterThanOrEqual(403);

  // ── administrator «Bugungi ishlar» dan ochadi va parol + kod bilan tasdiqlaydi ──
  await page.goto('/#ishlar');
  await page.reload();
  await page
    .locator('.dk-row')
    .filter({ hasText: 'O‘qituvchilik arizasi' })
    .getByRole('link')
    .first()
    .click();
  const card = page.locator('.fn-claim');
  await expect(card).toContainText('Ustozbek Sinovov');
  await card.getByRole('button', { name: 'Tasdiqlash' }).click();
  const s = chief.sure();
  await card.getByLabel('Parolingiz').fill(s.password);
  await card.getByLabel('Ilovadagi 6 xonali kod').fill(s.code);
  await card.getByRole('button', { name: 'O‘qituvchi qilish' }).click();
  await expect.poll(async () => (await call(u, '/api/teacher-apply')).json.already).toBe(true);
  await u.reload();
  await expect(u.locator('.ta')).toContainText('Siz o‘qituvchisiz');
  // ikki bosqichli kirishsiz bo'lim ochilmaydi, o'z kabineti esa ishlaydi
  expect((await call(u, '/api/teacher-courses')).json.code).toBe('MFA_REQUIRED');
  expect((await call(u, '/api/cabinet')).status).toBe(200);
  const setup = await call(u, '/api/auth/mfa', 'PUT');
  expect(
    (
      await call(u, '/api/auth/mfa', 'PATCH', {
        code: totp(base32Decode(setup.json.secret as string)),
      })
    ).status,
  ).toBe(200);

  // ── kurs: muharrirda ochiladi, ko'rikka boradi, administrator nashr qiladi ──
  await u.goto('/#muharrir');
  await u.reload();
  await expect(u.locator('main h1').first()).toBeVisible();
  const course = async (body: object, p = u) => {
    const r = await call(p, '/api/teacher-courses', 'POST', body);
    expect(r.status, r.text).toBe(200);
    return r.json as Record<string, never>;
  };
  const id = (await course({ op: 'create', title: 'Soliqni sodda tushunish' })).id as string;
  const view = (await call(u, '/api/teacher-courses?id=' + id)).json as Record<string, never>;
  const lesson = (n: number, trial = false) => ({
    id: 'l' + n,
    title: n + '-dars: soliq',
    about: 'Qisqa izoh',
    minutes: 5,
    pages: [{ id: 'p1', title: 'Kirish', body: `${n}-dars yopiqmatn${n}` }],
    files: [],
    ...(trial ? { trial: true } : {}),
  });
  const saved = await course({
    op: 'save',
    id,
    rev: view.rev,
    draft: {
      ...(view.draft as object),
      about: 'Yakka tartibdagi tadbirkor uchun soliq turlari va hisobot muddati.',
      lessons: [lesson(1, true), lesson(2, true), lesson(3)],
    },
  });
  await course({ op: 'submit', id, rev: saved.rev });
  // o'qituvchi o'z kursini nashr qila olmaydi
  expect(
    (await call(u, '/api/teacher-courses', 'POST', { op: 'publish', id, version: 1, trial: {} }))
      .status,
  ).toBeGreaterThanOrEqual(403);
  await course({ op: 'decide', id, version: 1, approve: true, note: '' }, page);
  const shop = await call(page, '/api/platform', 'POST', {
    action: 'courseAccessAdmin',
    input: { op: 'shop', course: id, price: '100 000', how: '', paid: true, groups: [] },
  });
  expect(shop.status, shop.text).toBe(200);
  await course({ op: 'publish', id, version: 1, trial: { l1: [], l2: [] } }, page);

  // ── mehmon: bepul darsni ko'radi, uchinchisi yopiq, oxirida narx va sotib olish ──
  const g = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await g.goto('/#course/' + id);
  await expect(g.locator('.cx-free')).toHaveCount(2);
  await g.getByRole('button', { name: 'Bepul darsni ko‘rish' }).click();
  await expect(g.locator('.cx-reader')).toContainText('yopiqmatn1');
  await expect(g.locator('.cx-end')).toContainText('100 000 so‘m');
  await expect(g.getByRole('button', { name: 'Kursni sotib olish' })).toBeVisible();
  const trial = (l: string) => call(g, `/api/trial-lesson?id=${id}-${l}`);
  expect([
    (await trial('l1')).status,
    (await trial('l2')).status,
    (await trial('l3')).status,
  ]).toEqual([200, 200, 404]);
  expect((await call(g, '/api/platform')).text).not.toContain('yopiqmatn3');
  await g.goto(`/#sinov/${id}-l3`);
  await expect(g.locator('.cx-reader')).toContainText('Bu dars endi bepul ochilmaydi');

  // ── xaridor: butun to'lov yo'li, keyin hamma dars ochiq, sinov darsida «Davom etish» ──
  const o = other.page;
  await o.goto('/#course/' + id);
  await o.locator('.pw-panel button').first().click();
  await o
    .locator('.pw')
    .getByRole('button', { name: /To‘lashga o‘tish/ })
    .click();
  await claimInUi(o, 'Begona Sinovov');
  await approveInUi(page, 'Begona', 'QABUL-0002');
  await expect
    .poll(async () => (await call(o, '/api/platform')).text)
    .toContain(`"${id}":{"ok":true`);
  await o.goto(`/#sinov/${id}-l1`);
  await o.reload();
  await expect(o.getByRole('button', { name: 'Davom etish' })).toBeVisible();
  await expect(o.getByRole('button', { name: 'Kursni sotib olish' })).toHaveCount(0);

  // ── o'qituvchi: o'z kabinetida shu sotuvning kelishuvi va ulushi (80 000 / 20 000) ──
  await u.goto('/#daromad/komissiya');
  await u.reload();
  await expect(u.locator('.er-deals')).toContainText('80 000 so‘m');
  await expect(u.locator('main')).not.toContainText('Begona Sinovov');
  await g.context().close();
  await t.ctx.close();
  await other.ctx.close();
});

test('14 + 16.1: buyurtma → himoyalangan namuna → tuzatish → yangi versiya → to‘lov → asl fayl faqat xaridorga', async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  await openShop(page, 'savdo.admin3');
  const EX = { login: 'savdo.ijro', name: 'Ijrochi Sinovov', password: 'ijro-parol-' + hex() };
  cli(['--login', EX.login, '--name', EX.name, '--role', 'executor'], EX.password);
  const execId = await userId(EX.login);
  const admin = async (input: object) => {
    const r = await call(page, '/api/services', 'POST', { scope: 'admin', input });
    expect(r.status, r.text).toBe(200);
  };
  await admin({ op: 'show', shown: true });
  await admin({ op: 'launch', open: true });
  await owner((c) =>
    c.query(
      `update documents set data = jsonb_set(data, '{serviceCatalog}', $1::jsonb)
       where collection = 'site' and id = 'root'`,
      [JSON.stringify({ taqdimot: { price: { mode: 'fixed', amount: 150_000 }, at: 1 } })],
    ),
  );
  const boss = await newcomer(browser, 'Buyurtmachi'),
    alien = await newcomer(browser, 'Begonaxon');
  const b = boss.page;
  const made = await call(b, '/api/services', 'POST', {
    scope: 'me',
    input: { op: 'order', kind: 'taqdimot', title: 'Savdo tarixi', text: 'O‘n slayd, qisqa matn' },
  });
  expect(made.status, made.text).toBe(200);
  const uk = boss.id.replace(/[^A-Za-z0-9_-]/g, '_'),
    id = made.json.id as string;
  await admin({ op: 'stage', uk, id, to: 'accepted', was: 'new' });
  await admin({ op: 'assign', uk, id, to: execId, was: '' });

  // ── ijrochi faylni yuklaydi va ko'rib chiqishga yuboradi; administrator topshiradi ──
  const ctx = await browser.newContext();
  const x = await ctx.newPage();
  await signInAs(x, EX);
  await expect(x.locator('aside.sidebar')).toBeVisible();
  const setup = await call(x, '/api/auth/mfa', 'PUT');
  await call(x, '/api/auth/mfa', 'PATCH', {
    code: totp(base32Decode(setup.json.secret as string)),
  });
  const pdf = fs.readFileSync('tests/fixtures/book.pdf');
  const put = async (name: string, note: string) => {
    await x.goto(`/#ishlar/buyurtma/${uk}/${id}`);
    await x.reload();
    const input = x.locator('.svc-attach input[type=file], input[type=file]').first();
    await input.setInputFiles({ name, mimeType: 'application/pdf', buffer: pdf });
    await expect(x.locator('main')).toContainText(name);
    await x.getByLabel(/Bu versiyada nima o‘zgardi/).fill(note);
    await x.getByRole('button', { name: 'Ko‘rib chiqishga yuborish' }).click();
    await expect(x.locator('.cr-versions')).toContainText(note);
    await admin({ op: 'status', uk, id, status: 'review' });
  };
  await put('birinchi.pdf', 'Birinchi variant');

  // ── buyurtmachi: suv belgili namuna; asl fayl hech bir so'rovda qaytmaydi ──
  await b.goto('/#services/mine');
  await b.reload();
  const later = b.getByRole('button', { name: 'Keyinroq' });
  if (await later.isVisible().catch(() => false)) await later.click();
  await b.getByRole('button', { name: 'Namunani ko‘rish' }).click();
  const picture = b.locator('.cr-paper img').first();
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
  const orders = async (p: Page) => (await call(p, '/api/services')).text;
  const files = await owner(async (c) => {
    const r = await c.query(
      `select data #> array['serviceOrders', $1, $2] o from documents where collection = 'site' and id = 'root'`,
      [uk, id],
    );
    const o = r.rows[0].o as { files: Record<string, { side: string }> };
    return Object.entries(o.files)
      .filter(([, f]) => f.side === 'out')
      .map(([k]) => k);
  });
  expect(files.length).toBeGreaterThan(0);
  const chunk = (p: Page, f: string) =>
    call(p, `/api/services/file?o=${encodeURIComponent(uk + '/' + id)}&f=${f}&n=0`);
  for (const f of files) {
    expect((await chunk(b, f)).status).toBeGreaterThanOrEqual(403);
    expect((await chunk(alien.page, f)).status).toBe(404);
    expect(await orders(b)).not.toContain(f);
  }
  const src = (await picture.getAttribute('src'))!;
  if (!src.startsWith('blob:')) expect((await call(alien.page, src)).status).toBe(404);

  // ── tuzatish so'raladi, yangi versiya keladi ──
  await b.locator('dialog').getByRole('button', { name: 'Tuzatish so‘rash' }).click();
  await b.getByLabel('Nimani tuzatish kerak?').fill('Sarlavha kattaroq bo‘lsin');
  await b.getByRole('button', { name: 'Tuzatishni yuborish' }).click();
  await expect(b.locator('.cr-box')).toContainText('Tuzatish so‘ralgan');
  await expect(b.locator('.cr-box')).toContainText('Sarlavha kattaroq bo‘lsin');
  await put('ikkinchi.pdf', 'Sarlavha kattalashtirildi');

  // ── boshqa odam nomidan to'lov: tasdiqdan keyin asl fayl faqat xaridorga ochiladi ──
  await b.goto('/#home');
  await b.goto('/#services/mine');
  await b.reload();
  if (await later.isVisible().catch(() => false)) await later.click();
  await expect(b.locator('.cr-box')).toContainText('Sarlavha kattalashtirildi');
  await b.locator('.pw-panel button').first().click();
  const win = b.locator('.pw');
  await win.getByRole('button', { name: /To‘lashga o‘tish/ }).click();
  await claimInUi(b, 'Akasi Sinovov');
  await approveInUi(page, 'Buyurtmachi', 'QABUL-0003');
  await expect.poll(async () => (await orders(b)).includes('ikkinchi.pdf')).toBe(true);
  await b.goto('/#home');
  await b.goto('/#services/mine');
  await b.reload();
  if (await later.isVisible().catch(() => false)) await later.click();
  const [download] = await Promise.all([
    b.waitForEvent('download'),
    b
      .locator('.cr-box')
      .getByRole('button', { name: /ikkinchi\.pdf|Asl faylni/ })
      .first()
      .click(),
  ]);
  expect(fs.readFileSync((await download.path())!).equals(pdf)).toBe(true);
  for (const f of files) expect((await chunk(alien.page, f)).status).toBe(404);

  // ── ijrochi puli: tasdiqlangan tushumdan 80% ──
  await x.goto('/#daromad/komissiya');
  await x.reload();
  await expect(x.locator('.er-deals')).toContainText('120 000 so‘m');
  await ctx.close();
  await boss.ctx.close();
  await alien.ctx.close();
});

test('Arena: savollar blankasi — modul yopiq: faqat o‘ziniki; ochiq: rasmli blanka kutubxonada, boshqa odam o‘ynaydi', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const arena = (mode: 'all' | 'off') =>
    owner((c) =>
      c.query(
        `insert into documents (collection, id, data) values ('site', 'root', $1::jsonb)
         on conflict (collection, id) do update set data = documents.data || $1::jsonb`,
        [JSON.stringify({ learnConfig: { arena: { mode, groups: [] } } })],
      ),
    );
  const modules = async (list: string) => {
    extraEnv = { UNISTAY_MODULES: list };
    await stopServer();
    await startServer();
  };
  const title = 'Zakovat: ' + hex();
  const qs = [1, 2, 3].map((n) => ({
    q: 'Sinov savoli ' + n,
    a: ['Togri javob', 'Xato bir', 'Xato ikki'],
    c: 0,
  }));

  // ── 1) kutubxona moduli yopiq: Arena ishlaydi, rasm va ulashish yo'q (oynada ham, serverda ham) ──
  await arena('all');
  await modules('+arena,+files');
  const ali = await newcomer(browser, 'Tuzuvchi'),
    bek = await newcomer(browser, 'Oyinchi');
  const a = ali.page,
    b = bek.page;
  await a.goto('/#arena');
  await expect(a.locator('.ar-games .ar-game')).toHaveCount(3);
  await a.goto('/#arena/blanka/yangi');
  await expect(a.getByLabel('Blanka nomi')).toBeVisible();
  await expect(a.locator('.ar-setform input[type=file], .ar-qedit input[type=file]')).toHaveCount(
    0,
  );
  await expect(a.getByLabel('Kutubxonaga qo‘yish')).toHaveCount(0);
  const png = fs.readFileSync('tests/fixtures/white-bg.png');
  const send = (p: Page) =>
    p.request.post('/api/arena/rasm', {
      data: png,
      headers: { 'Content-Type': 'image/png', Origin: BASE },
    });
  const shut = await send(a);
  expect([shut.status(), (await shut.json()).code]).toEqual([404, 'MODULE_DISABLED']);
  const set = { op: 'saveSet', title, cat: 'zakovat', by: 'Lochin', qs };
  const refused = await call(a, '/api/arena', 'POST', { ...set, shared: true });
  expect([refused.status, refused.json.code]).toEqual([404, 'MODULE_DISABLED']);
  const own = await call(a, '/api/arena', 'POST', { ...set, shared: false });
  expect(own.status, own.text).toBe(200);
  const id = own.json.set as string;
  expect((await call(b, '/api/arena?blanka=' + id)).status).toBe(404);

  // ── 2) modul ochildi: egasi muqova qo'yib kutubxonaga chiqaradi ──
  await modules('+arena,+files,+question-bank');
  await a.goto('/#arena/blanka/' + id + '/tahrir');
  await a.reload();
  await a
    .locator('.ar-setform-cover input[type=file]')
    .setInputFiles({ name: 'muqova.png', mimeType: 'image/png', buffer: png });
  await expect(a.locator('.ar-setform-cover img')).toHaveAttribute('src', /\/api\/arena\/rasm\//);
  await a.getByLabel('Kutubxonaga qo‘yish').check();
  await a.getByRole('button', { name: 'Blankani saqlash' }).click();
  await expect(a.locator('.ar-set-meta')).toContainText('Kutubxonada');
  const src = (await a.locator('.ar-setpage img').first().getAttribute('src'))!;

  // ── 3) boshqa odam topadi va yakka o'ynaydi; javob oldindan kelmaydi, kirmagan odam rasmni ocholmaydi ──
  await b.goto('/#arena/blanka');
  await b.reload();
  await b.locator('.ar-search input').fill(title);
  const tile = b.locator('.ar-sets a.ar-set:not(.ar-set-new)');
  await expect(tile).toHaveCount(1);
  await expect
    .poll(() => tile.locator('img').evaluate((x) => (x as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const card = await call(b, '/api/arena?blanka=' + id);
  expect(card.status).toBe(200);
  for (const hidden of ['Togri javob', ali.login, ali.id]) expect(card.text).not.toContain(hidden);
  expect((await fetch(BASE + src)).status).toBe(401);
  await tile.click();
  await b.getByRole('button', { name: 'O‘zim ishlayman' }).click();
  for (let i = 0; i < 3; i++) {
    await expect(b.locator('.ar-q-n')).toContainText(`Savol ${i + 1}/3`);
    await b.locator('.ar-opt', { hasText: 'Togri javob' }).click();
    await expect(b.locator('.ar-review-me.is-ok')).toBeVisible();
    await b
      .locator('.ar-actions')
      .getByRole('button', { name: i < 2 ? 'Keyingi savol' : /Natija|Yakunlash/ })
      .click();
  }
  await expect(b.locator('.ar-result')).toContainText('3/3');

  // ── 4) server qayta ishga tushdi: blanka, rasm va natija joyida ──
  await stopServer();
  await startServer();
  await b.goto('/#arena');
  await b.reload();
  await expect(b.locator('.ar-me')).toContainText('100%');
  expect((await b.request.get(src)).status()).toBe(200);

  // ── 5) administrator Arenani yopdi — blankalar va rasmlar ham yopiladi ──
  await arena('off');
  await stopServer();
  await startServer();
  expect((await b.request.get(src)).status()).toBe(404);
  expect((await call(b, '/api/arena?bank=all')).status).toBe(404);
  await ali.ctx.close();
  await bek.ctx.close();
});

/** Xodim kiradi va ikki bosqichli kirishni yoqadi (vakolatlar shundan keyin ishlaydi). */
async function staffIn(page: Page, login: string, name: string, role: string) {
  const who = { login, name, password: 'xodim-parol-' + hex() };
  cli(['--login', who.login, '--name', who.name, '--role', role], who.password);
  await signInAs(page, who);
  await expect(page.locator('aside.sidebar')).toBeVisible();
  const setup = await call(page, '/api/auth/mfa', 'PUT');
  const on = await call(page, '/api/auth/mfa', 'PATCH', {
    code: totp(base32Decode(setup.json.secret as string)),
  });
  expect(on.status, on.text).toBe(200);
  return userId(who.login);
}

test('17: grantlar — kirituvchi yozadi → admin manbani tekshirib chiqaradi → mehmon topadi → odam moslik, hujjat va eslatmani ko‘radi → modul yopilsa yopiq', async ({
  browser,
}) => {
  test.setTimeout(240_000);
  const grants = '+grant-ai,+admin-tasks,+staff-duties,+my-cabinet,+smart-search';
  const modules = async (list: string, admin = '') => {
    extraEnv = { UNISTAY_MODULES: list, STUDYQUEST_ADMIN_UIDS: admin };
    await stopServer();
    await startServer();
  };
  const day = (n: number) =>
    new Date(Date.now() + 5 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
  const title = 'Sinov stipendiyasi ' + hex();

  // ── 1) xodimlar: vakolatni administrator beradi ──
  await modules(grants);
  const chief = await browser.newContext(),
    desk = await browser.newContext();
  const c = await chief.newPage(),
    e = await desk.newPage();
  const adminId = await staffIn(c, 'grant.admin.' + hex(), 'Grant Admini', 'admin');
  const editorId = await staffIn(e, 'grant.kirit.' + hex(), 'Grant Kirituvchi', 'moderator');
  await modules(grants, adminId);
  expect((await call(e, '/api/grants?view=desk')).status).toBe(403);
  const people = (await call(c, '/api/admin/staff')).json.people as { id: string; v: number }[];
  const given = await call(c, '/api/admin/staff', 'POST', {
    op: 'duties',
    uid: editorId,
    duties: ['grant-editor'],
    v: people.find((x) => x.id === editorId)!.v,
  });
  expect(given.status, given.text).toBe(200);

  // ── 2) kirituvchi shaklni to'ldiradi va tekshiruvga yuboradi ──
  await e.goto('/#ishlar/grantlar/yangi');
  await e.reload();
  const form = e.locator('form').filter({ hasText: 'Rasmiy nomi' });
  await form.getByLabel('Tashkilot', { exact: true }).fill('Sinov jamg‘armasi');
  await form.getByLabel(/^Rasmiy nomi/).fill(title);
  await form.getByLabel(/^Rasmiy havola/).fill('https://www.example.org/stipendiya');
  await form.getByLabel('Davlat qo‘shish').selectOption({ label: 'Germaniya' });
  await form.getByLabel('Qisqa tavsif (o‘zbekcha)').fill('Sun’iy sinov yozuvi.');
  await form.getByLabel('Bakalavriatda o‘qiydigan').check();
  await form.getByLabel('Hamma yo‘nalish').check();
  await form.getByLabel(/^Manbada qanday yozilgan/).selectOption({ label: 'Aniq sana bor' });
  await form.getByLabel('Sana', { exact: true }).fill(day(10));
  await form.getByLabel('Til talabi').selectOption({ label: 'Talab bor' });
  await form.getByLabel('Til qo‘shish').selectOption({ label: 'Ingliz tili' });
  await form.getByLabel(/^Daraja/).selectOption('B2');
  await form.getByRole('button', { name: 'Hujjat qo‘shish' }).click();
  await form.getByRole('button', { name: 'Qoralamani saqlash' }).click();
  await expect(e).toHaveURL(/#ishlar\/grantlar\/g_/);
  const id = e.url().split('/').pop()!;
  await e.getByRole('button', { name: 'Tekshiruvga yuborish' }).click();
  await expect(e.getByRole('button', { name: 'Tekshiruvga yuborish' })).toHaveCount(0);
  await expect(e.getByRole('button', { name: 'Manbani tekshirish' })).toHaveCount(0);

  // ── 3) nashr qilinmagan yozuvni mehmon ko'rmaydi (ro'yxatda ham, to'g'ridan-to'g'ri ham) ──
  const guest = await browser.newContext();
  const g = await guest.newPage();
  await g.goto('/#grantlar');
  await expect(g.getByRole('heading', { name: 'Grantlar va stajirovkalar' })).toBeVisible();
  await expect(g.locator('.gr-card')).toHaveCount(0);
  expect((await call(g, '/api/grants?id=' + id)).status).toBe(404);
  expect((await call(g, '/api/grants?view=one&id=' + id)).status).toBe(401);

  // ── 4) administrator «Bugungi ishlar»dan ochadi, manbani belgilab tasdiqlaydi va chiqaradi ──
  await c.goto('/#ishlar');
  await c.reload();
  const row = c.locator('.dk-row').filter({ hasText: title });
  await expect(row).toHaveCount(1);
  await row.getByRole('link').first().click();
  await c.getByRole('button', { name: 'Manbani tekshirish' }).click();
  const sheet = c.getByRole('dialog');
  const confirm = sheet.getByRole('button', { name: 'Tasdiqlash' });
  await expect(confirm).toBeDisabled();
  for (const box of await sheet.getByRole('checkbox').all()) await box.check();
  await confirm.click();
  await c.getByRole('button', { name: 'Saytga chiqarish' }).click();
  await c.getByRole('dialog').getByRole('button', { name: 'Saytga chiqarish' }).click();
  await expect(c.getByRole('button', { name: 'Manbani qayta tekshirish' })).toBeVisible();

  // ── 5) mehmon topadi va filtrlaydi; saqlash uchun kirish kerak ──
  await g.reload();
  await expect(g.locator('.gr-card')).toHaveCount(1);
  await g.getByRole('button', { name: 'Stajirovka' }).click();
  await expect(g.locator('.gr-card')).toHaveCount(0);
  await g.getByRole('button', { name: 'Grant', exact: true }).click();
  await g.locator('.gr-card').click();
  await expect(g.getByRole('heading', { level: 1 })).toHaveText(title);
  await expect(g.getByRole('link', { name: 'Rasmiy sahifani ochish' })).toHaveAttribute(
    'href',
    'https://www.example.org/stipendiya',
  );
  await expect(g.getByRole('button', { name: 'Saqlash' })).toHaveCount(0);
  expect((await call(g, '/api/grants', 'POST', { op: 'save', id })).status).toBe(401);

  // ── 6) kurssiz odam (telefon): saqlaydi, moslik uchun rozilik bilan ma'lumot beradi ──
  const ali = await newcomer(browser, 'Izlovchi');
  const a = ali.page;
  await a.goto('/#grantlar/' + id);
  await a.getByRole('button', { name: 'Saqlash' }).click();
  const plan = a.getByTestId('grant-plan').first();
  await expect(plan).toContainText('0/1');
  await plan.getByRole('checkbox').first().check();
  await expect(plan).toContainText('1/1');
  await a.goto('/#grantlar/moslik');
  await a.getByLabel('Hozirgi bosqichingiz').selectOption({ label: 'Bakalavriatda o‘qiydigan' });
  await a.getByLabel('Til qo‘shish').selectOption({ label: 'Ingliz tili' });
  await a.getByLabel(/^Daraja/).selectOption('B1');
  const save = a.getByRole('button', { name: 'Saqlash', exact: true });
  await expect(save).toBeDisabled();
  await a.getByLabel(/saqlanishiga roziman/).check();
  await save.click();
  // saqlagach katalogga qaytadi: kartada moslik belgisi bor
  await expect(a.locator('.gr-card')).toContainText('Talab bajarilmagan');
  await a.goto('/#grantlar/' + id);
  const match = a.getByTestId('grant-match');
  await expect(match).toContainText('Talab bajarilmagan');
  await expect(match).toContainText('Bu grant yutish ehtimoli emas');
  expect(await match.innerText()).not.toMatch(/\d\s*%/);
  const remind = a.getByTestId('grant-remind');
  await remind.getByLabel(/^7 kun oldin/).check();
  await expect(remind.getByLabel(/^7 kun oldin/)).toBeChecked();
  // boshqa odam uning ro'yxatini ko'rmaydi
  const own = await call(c, '/api/grants?view=saved');
  expect(own.text).not.toContain(ali.id);
  expect(own.text).not.toContain(id);
  // bosh sahifa («Bugun»: 14 kun qolganda chiqadi) va kabinet
  await a.goto('/#home');
  await expect(a.locator('.td')).toContainText(title);
  await a.goto('/#profile');
  await expect(a.locator('[data-box="grants"]')).toContainText(title);

  // ── 7) manba o'zgardi: yangi sana tekshirilib chiqqach, saqlagan odam nima o'zgarganini ko'radi ──
  const now = (await call(e, '/api/grants?view=one&id=' + id)).json as {
    v: number;
    data: { deadline: { day: string } };
  };
  let v = now.v;
  const step = async (page: Page, body: object) => {
    const r = await call(page, '/api/grants', 'POST', { id, v, ...body });
    expect(r.status, r.text).toBe(200);
    v = r.json.v as number;
  };
  await step(e, {
    op: 'write',
    sample: false,
    data: { ...now.data, deadline: { ...now.data.deadline, day: day(30) } },
  });
  await step(e, { op: 'submit' });
  await step(c, { op: 'check', seen: ['official', 'deadline', 'needs', 'money'], self: false });
  await step(c, { op: 'publish' });
  await a.goto('/#grantlar/' + id);
  await a.reload();
  await expect(a.locator('.gr-changed')).toContainText('muddat');
  await a.getByRole('button', { name: 'Ko‘rdim' }).click();
  await expect(a.locator('.gr-changed')).toHaveCount(0);

  // ── 8) server qayta ishga tushdi: belgi, eslatma va moslik joyida ──
  await modules(grants, adminId);
  await a.reload();
  await expect(a.getByTestId('grant-plan').first()).toContainText('1/1');
  await expect(a.getByTestId('grant-remind').getByLabel(/^7 kun oldin/)).toBeChecked();

  // ── 9) modul yopiq: menyu, manzil, API va xodim bo'limi ham yopiq; ma'lumot o'chmaydi ──
  await modules('+admin-tasks,+staff-duties,+my-cabinet', adminId);
  await a.reload();
  await expect(a.locator('.feature-closed')).toBeVisible();
  await expect(a.locator('a[href="#grantlar"]')).toHaveCount(0);
  for (const p of [a, g, c]) {
    const shut = await call(p, '/api/grants');
    expect([shut.status, shut.json.code]).toEqual([404, 'MODULE_DISABLED']);
  }
  expect((await call(a, '/api/grants', 'POST', { op: 'unsave', id })).status).toBe(404);
  await c.goto('/#ishlar');
  await c.reload();
  await expect(c.locator('a[href="#ishlar/grantlar"]')).toHaveCount(0);
  for (const x of [chief, desk, guest, ali.ctx]) await x.close();
});

test('19: yutuqlar pasporti — odam rozilik berib savollarga javob beradi, administrator o‘qiydi; CV tuzadi; havola yopilgach ochilmaydi; bekor qilingan sertifikat haqiqiy emas', async ({
  browser,
}) => {
  test.setTimeout(270_000);
  const on = '+passport,+grant-ai,+exam,+admin-tasks,+staff-duties,+my-cabinet';
  const modules = async (list: string, admin = '') => {
    extraEnv = { UNISTAY_MODULES: list, STUDYQUEST_ADMIN_UIDS: admin };
    await stopServer();
    await startServer();
  };
  const NAME = 'Oʻgʻiloy Shahlo-Gʻunchaoy Toʻlqinjonovna Abduqahhorxoʻjayeva-Mirzoulugʻbekova';
  const PHONE = '+998 00 123 45 67';

  // ── 1) administrator savol qo'shadi; kursga yozilmagan odam rozilik berib javob beradi: hech narsa yuklamaydi ──
  await modules(on);
  const chief = await browser.newContext();
  const c = await chief.newPage();
  const adminId = await staffIn(c, 'pasport.admin.' + hex(), 'Pasport Admini', 'admin');
  await modules(on, adminId);
  await c.goto('/#ishlar');
  await c.getByRole('link', { name: 'Men haqimda: savol va javoblar' }).click();
  await c.getByRole('button', { name: 'Yangi savol' }).click();
  let form = c.getByRole('dialog');
  const three = async (legend: string, uz: string) => {
    const set = form.getByRole('group', { name: legend, exact: true });
    await set.getByLabel('O‘zbekcha').fill(uz);
    await set.getByLabel('Inglizcha').fill(uz + ' (en)');
    await set.getByLabel('Ruscha').fill(uz + ' (ru)');
  };
  await three('Savol', 'Qaysi vaqt qulay?');
  await three('1-variant', 'Ertalab');
  // uch tilda to'ldirilmaguncha saqlanmaydi
  await form.getByRole('button', { name: 'Savolni qo‘shish' }).click();
  await expect(form.getByRole('alert')).toContainText('uch tilda');
  await three('2-variant', 'Kechqurun');
  await form.getByRole('button', { name: 'Savolni qo‘shish' }).click();
  await expect(form).toHaveCount(0);
  const asks = c.locator('.aq-list > li');
  const askRow = (name: string) => asks.filter({ hasText: name });
  // «Yana nima qo'shmoqchisiz?» oxirida qoladi; yangi savol birinchiga ko'tariladi, bittasi yashiriladi
  await expect(asks).toHaveCount(15);
  await expect(asks.last()).toContainText('Yana nima qo‘shmoqchisiz?');
  for (let n = 13; n > 0; n--) {
    await c.getByRole('button', { name: 'Yuqoriga: Qaysi vaqt qulay?' }).click();
    await expect(asks.nth(n - 1)).toContainText('Qaysi vaqt qulay?');
  }
  await c.getByRole('button', { name: 'Yashirish: Qatnashish uchun pul to‘lay olasizmi?' }).click();
  await expect(askRow('pul to‘lay')).toContainText('Yashirilgan');

  const own = await newcomer(browser, 'Egasi');
  const a = own.page;
  await a.goto('/#pasport');
  await expect(a.getByRole('heading', { level: 1, name: 'Men haqimda va CV' })).toBeVisible();
  // kim o'qishini ko'rib, rozi bo'lmaguncha savol chiqmaydi va javob saqlanmaydi
  const start = a.getByRole('button', { name: 'Savollarni boshlash' });
  await expect(a.getByRole('heading', { name: 'Javoblaringizni kim o‘qiydi?' })).toBeVisible();
  await expect(start).toBeDisabled();
  const early = await call(a, '/api/passport', 'POST', { op: 'answer', key: 'time', value: '5' });
  expect([early.status, early.json.code]).toEqual([409, 'CONSENT']);
  await a.getByRole('checkbox', { name: /^Roziman/ }).check();
  await start.click();
  const HOURS = 'Faqat dam olish kuni';
  await expect(a.getByRole('heading', { level: 2, name: 'Qaysi vaqt qulay?' })).toBeFocused();
  await a.getByRole('radio', { name: 'Boshqa, o‘zim yozaman' }).check();
  await a.getByRole('button', { name: 'Saqlash va davom etish' }).click();
  await expect(a.locator('.pq').getByRole('alert')).toContainText('o‘z javobingizni yozing');
  await a.getByLabel('O‘z javobingiz').fill(HOURS);
  await a.getByRole('button', { name: 'Saqlash va davom etish' }).click();
  const IDEA = 'Qishloq maktabi uchun kutubxona ilovasi';
  const question = (name: string) => a.getByRole('heading', { level: 2, name });
  const forward = () => a.getByRole('button', { name: 'Saqlash va davom etish' }).click();
  await expect(question('Yaqin 1–2 yilda nimaga erishmoqchisiz?')).toBeVisible();
  await expect(a.locator('main input[type="file"]')).toHaveCount(0);
  await expect(a.getByRole('button', { name: 'Saqlash va davom etish' })).toBeDisabled();
  for (const x of ['Grant yoki stipendiya yutish', 'Ish topish', 'O‘z biznesimni boshlash'])
    await a.getByRole('checkbox', { name: x }).check();
  // ko'pi bilan uchta
  await expect(a.getByRole('checkbox', { name: 'Chet elda o‘qish' })).toBeDisabled();
  await forward();
  await expect(question('Ta’lim bosqichingiz qaysi?')).toBeFocused();
  await a.getByRole('radio', { name: 'Bakalavriatda o‘qiydigan' }).check();
  await forward();
  // qolganini o'tkazib yuboradi, faqat g'oyasini yozadi (yashirilgan savol chiqmaydi)
  for (let i = 0; i < 9; i++) {
    await expect(question('Qatnashish uchun pul to‘lay olasizmi?')).toHaveCount(0);
    const title = await a.locator('.pq h2').innerText();
    await a.getByRole('button', { name: 'O‘tkazib yuborish' }).click();
    await expect(a.locator('.pq h2')).not.toHaveText(title);
  }
  await expect(question('Amalga oshirmoqchi bo‘lgan g‘oyangiz bormi?')).toBeVisible();
  await a.locator('.pq textarea').fill(IDEA);
  await forward();
  await expect(question('Yana nima qo‘shmoqchisiz?')).toBeVisible();
  await a.getByRole('button', { name: 'O‘tkazib yuborish' }).click();
  await expect(question('Yana 10 ta savol qoldi')).toBeVisible();
  // o'zgartiradi, bittasini o'chiradi; sahifa yangilansa ham joyida
  await a.getByRole('button', { name: 'O‘zgartirish: Maqsadim' }).click();
  await a.getByRole('checkbox', { name: 'Ish topish' }).uncheck();
  await forward();
  await expect(a.locator('.pq-given')).not.toContainText('Ish topish');
  await a.reload();
  await expect(a.locator('.pq-given li')).toHaveCount(4);
  await expect(a.locator('.pq-given')).toContainText(HOURS);
  await expect(a.locator('.pq-given')).toContainText(
    'Grant yoki stipendiya yutish, O‘z biznesimni',
  );
  await expect(a.locator('.pq-given')).toContainText(IDEA);
  // grantlar: moslik oynasi shu javob bilan ochiladi, lekin rozilik berilmaguncha saqlanmagan
  await a.goto('/#grantlar/moslik');
  await expect(a.locator('.gr-form select').first()).toHaveValue('bachelor');
  await expect(a.locator('.gr-form .fn-check input')).not.toBeChecked();

  // ── 2) yozuvlarini qo'shadi: hammasi «o'zi kiritgan» ──
  await a.goto('/#pasport/yozuvlar');
  await expect(a.locator('.pp-item')).toHaveCount(0);
  await a.locator('.pp-about').getByRole('button', { name: 'Tahrirlash' }).click();
  let sheet = a.getByRole('dialog');
  await sheet.getByLabel(/^CV’dagi ism/).fill(NAME);
  await sheet.getByLabel('Kasb yoki maqsad').fill('Savdo bo‘yicha mutaxassis');
  await sheet.getByLabel('Telefon').fill(PHONE);
  await sheet.getByRole('button', { name: 'Saqlash' }).click();
  await expect(sheet).toHaveCount(0);
  const add = async (kind: string, fill: (d: Locator) => Promise<void>) => {
    await a
      .getByRole('group', { name: 'Yozuv qo‘shish' })
      .getByRole('button', { name: kind, exact: true })
      .click();
    sheet = a.getByRole('dialog');
    await fill(sheet);
    await sheet.getByRole('button', { name: 'Saqlash' }).click();
    await expect(sheet).toHaveCount(0);
  };
  await add('Ko‘nikma', (d) => d.getByRole('textbox').first().fill('Сотувчилик ва ҳисоб-китоб'));
  await add('Loyiha', (d) => d.getByRole('textbox').first().fill('Maktab uchun onlayn do‘kon'));
  await add('Boshqa sertifikat', (d) => d.getByRole('textbox').first().fill('Excel kursi'));
  await expect(a.locator('.pp-item')).toHaveCount(3);
  // ── 3) CV: telefon o'zi belgilamaguncha yo'q; ism va kirill matn PDFda butun; bo'sh bo'lim chiqmaydi ──
  await a.goto('/#pasport/cv');
  await a.getByRole('radio', { name: /^Grant uchun/ }).check();
  await a.getByRole('button', { name: 'Oldindan ko‘rish' }).click();
  await expect(a.locator('canvas[data-drawn]').first()).toBeVisible();
  const cvText = async () => {
    const [file] = await Promise.all([
      a.waitForEvent('download'),
      a.getByRole('button', { name: 'PDF yuklab olish' }).click(),
    ]);
    return (await pdfPages(fs.readFileSync(await file.path()))).map(dense);
  };
  const pages = await cvText();
  expect(pages).toHaveLength(1);
  // bir xil ko'rinadigan apostroflar bitta belgiga keltiriladi — harflar esa aynan
  const plain = (s: string) => dense(s).replace(/[ʻʼ‘’']/g, '’');
  expect(plain(pages[0])).toContain(plain(NAME));
  expect(pages[0]).toContain(dense('Сотувчилик ва ҳисоб-китоб'));
  expect(pages[0]).not.toContain(dense(PHONE));
  // savollarga javoblar CV'ga chiqmaydi
  for (const x of [IDEA, HOURS, 'stipendiya', 'Bakalavriatda'])
    expect(plain(pages[0])).not.toContain(plain(x));
  for (const empty of ['Ish tajribasi', 'Volontyorlik', own.login])
    expect(plain(pages[0])).not.toContain(plain(empty));
  await a.getByRole('checkbox', { name: /^Telefon/ }).check();
  expect((await cvText())[0]).toContain(dense(PHONE));
  await a.getByRole('button', { name: 'Tanlovni saqlash' }).click();
  await expect(a.locator('.pp-drafts li')).toHaveCount(1);

  // ── 4) boshqa hisob javob, qoralama va yozuvni ololmaydi; administrator faqat javobni o'z bo'limida o'qiydi ──
  const mine = (await call(a, '/api/passport')).json as unknown as {
    cvs: { id: string }[];
    items: { id: string; v: number }[];
  };
  const other = await newcomer(browser, 'Begona');
  const b = other.page;
  const theirs = await call(b, '/api/passport');
  for (const id of [mine.cvs[0].id, ...mine.items.map((i) => i.id)])
    expect(theirs.text).not.toContain(id);
  for (const p of [b, c]) {
    const r = await call(p, '/api/passport');
    expect(r.json).toMatchObject({ answers: {} });
    expect(r.text).not.toContain(IDEA);
  }
  for (const q of ['', '?view=people', '?view=texts&id=idea', '?view=person&id=' + own.id]) {
    const r = await call(b, '/api/passport/desk' + q);
    expect(r.status).toBe(403);
    expect(r.text).not.toContain(IDEA);
  }
  await b.goto('/#ishlar/men-haqimda');
  await expect(b.locator('.aq')).toHaveCount(0);
  await c.goto('/#ishlar/men-haqimda/natijalar');
  const result = (name: string) => c.locator('.aq-result').filter({ hasText: name });
  await expect(result('Yaqin 1–2 yilda')).toContainText('O‘z biznesimni boshlash1 · 100 %');
  await expect(result('Ta’lim bosqichingiz qaysi?')).toContainText('1 kishi javob bergan');
  await expect(c.locator('.aq')).not.toContainText(IDEA);
  await result('Amalga oshirmoqchi')
    .getByRole('link', { name: /^Yozilgan javoblar/ })
    .click();
  await expect(c.locator('.aq-texts')).toContainText(IDEA);
  await c.goto('/#ishlar/men-haqimda/odamlar');
  await c.getByRole('searchbox', { name: 'Ism yoki login' }).fill(own.login);
  await c.locator('.fn-rows a').filter({ hasText: own.login }).click();
  const person = c.locator('.aq-person');
  for (const x of [IDEA, HOURS, 'Bakalavriatda o‘qiydigan']) await expect(person).toContainText(x);
  // CV va yozuvlar administratorga ko'rinmaydi
  for (const x of [NAME, PHONE, 'Excel kursi']) await expect(person).not.toContainText(x);
  // javob berilgan savolning turi o'zgarmaydi va o'chirilmaydi
  await c.goto('/#ishlar/men-haqimda');
  await expect(askRow('Qaysi vaqt qulay?')).toContainText('1 kishi javob bergan');
  await expect(c.getByRole('button', { name: 'O‘chirish: Qaysi vaqt qulay?' })).toHaveCount(0);
  await c.getByRole('button', { name: 'Tahrirlash: Qaysi vaqt qulay?' }).click();
  form = c.getByRole('dialog');
  await expect(form.getByRole('radio', { name: 'O‘zi yozadi' })).toBeDisabled();
  await form.getByRole('button', { name: 'Bekor qilish' }).click();
  expect(
    (await call(b, '/api/passport', 'POST', { op: 'drop', id: mine.items[0].id })).status,
  ).toBe(404);

  // ── 5) havola: avval ommaviy nusxa, keyin manzil; mehmon faqat tanlanganini ko'radi ──
  await a.goto('/#pasport/havola');
  await expect(a.getByRole('button', { name: 'To‘g‘ri, havola yaratish' })).toHaveCount(0);
  await a.locator('[data-section="project"] .pp-check input').first().check();
  await a.locator('[data-section="document"] .pp-check input').first().check();
  await a.getByRole('button', { name: 'Ommaviy nusxani ko‘rish' }).click();
  await expect(a.getByRole('region', { name: 'Ommaviy nusxa' })).toContainText('Maktab uchun');
  await a.getByRole('button', { name: 'To‘g‘ri, havola yaratish' }).click();
  const address = await a.getByRole('textbox', { name: 'Havola manzili' }).inputValue();
  const guest = await browser.newContext();
  const g = await guest.newPage();
  await g.goto(address);
  const shown = g.locator('article.pf');
  await expect(shown).toContainText('Maktab uchun onlayn do‘kon');
  await expect(shown).toContainText('O‘zi kiritgan');
  await expect(shown).not.toContainText('UniStay tasdiqlagan');
  for (const secret of [PHONE, own.login, own.id, 'Сотувчилик', IDEA])
    expect(await g.locator('body').innerText()).not.toContain(secret);
  // begona sahifa manzilni bilmasa ham, bilsa ham — boshqa yozuvlarni so'rab ololmaydi
  const token = address.split('#portfolio/')[1];
  const open = (p: Page, key: string) =>
    p.evaluate(async (t) => {
      const r = await fetch('/api/passport?view=public', { headers: { 'X-Share': t } });
      return { status: r.status, cache: r.headers.get('cache-control'), text: await r.text() };
    }, key);
  const raw = await open(g, token);
  expect([raw.status, raw.cache]).toEqual([200, 'private, no-store']);
  for (const id of [own.id, own.login, IDEA, 'answers', ...mine.items.map((i) => i.id)])
    expect(raw.text).not.toContain(id);

  // ── 6) yangi manzil → eskisi yopiq; keyin yopiladi: ochiq turgan oyna, orqaga qaytish va yangi so'rov ham yopiq ──
  await a.getByRole('button', { name: 'Yangi manzil olish' }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Yangi manzil', exact: true }).click();
  const box = a.getByRole('textbox', { name: 'Havola manzili' });
  await expect(box).not.toHaveValue(address);
  const next = await box.inputValue();
  expect((await open(g, token)).status).toBe(404);
  await g.reload();
  await expect(g.getByText('Bu havola ishlamaydi')).toBeVisible();
  await g.goto(next);
  await expect(shown).toContainText('Maktab uchun onlayn do‘kon');
  await g.goto('/#kutubxona');
  await a.getByRole('button', { name: 'Havolani yopish' }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Yopish', exact: true }).last().click();
  await expect(a.getByText('Profilingiz yopiq')).toBeVisible();
  await g.goBack();
  await expect(g.getByText('Bu havola ishlamaydi')).toBeVisible();
  await expect(shown).toHaveCount(0);
  const shut = await open(g, next.split('#portfolio/')[1]);
  expect([shut.status, shut.cache]).toEqual([404, 'private, no-store']);

  // ── 7) sertifikat: savollar to'liq bo'lmasa berilmaydi; to'liq bo'lsa bitta va pasportda o'zi chiqadi ──
  const load = async (topic: number) => {
    const text = [1, 2, 3].map((n) => `${n}. ${topic}-mavzu ${n}-savol?\nA) yo‘q\n*B) ha`);
    const r = await call(c, '/api/exam', 'POST', {
      scope: 'admin',
      input: { op: 'import', topic: 'm' + topic, text: text.join('\n\n'), replace: true },
    });
    expect(r.status, r.text).toBe(200);
  };
  const final = async () => {
    const start = await call(a, '/api/exam', 'POST', {
      scope: 'me',
      input: { op: 'start', mode: 'final' },
    });
    expect(start.status, start.text).toBe(200);
    const run = start.json as { run: string; items: { id: string }[] };
    const end = await call(a, '/api/exam', 'POST', {
      scope: 'me',
      input: {
        op: 'finish',
        run: run.run,
        answers: Object.fromEntries(run.items.map((i) => [i.id, 1])),
      },
    });
    expect(end.status, end.text).toBe(200);
    return end.json as { pct: number; cert?: string };
  };
  for (let t = 1; t <= 14; t++) await load(t);
  expect((await final()).cert).toBeFalsy();
  await load(15);
  const cert = (await final()).cert!;
  expect(cert).toMatch(/^TA-/);
  await a.goto('/#pasport/yozuvlar');
  await a.reload();
  const platform = a.locator('.pp-platform');
  await expect(platform.getByText(cert)).toHaveCount(1);
  await expect(platform.locator('.pp-item')).toHaveCount(1);
  await g.goto('/#sertifikat/' + cert);
  await expect(g.locator('.cert-valid')).not.toHaveClass(/is-off/);
  const known = await call(g, '/api/exam?cert=' + cert);
  for (const secret of ['"pct"', '"group"', '"uid"', own.id, own.login, 'portfolio'])
    expect(known.text).not.toContain(secret);

  // ── 8) bekor qilindi: QR haqiqiy demaydi, CV va havolaga chiqmaydi ──
  const off = await call(c, '/api/exam', 'POST', {
    scope: 'admin',
    input: { op: 'cert-off', id: cert, why: 'Sinov uchun' },
  });
  expect(off.status, off.text).toBe(200);
  await g.reload();
  await expect(g.locator('.cert-valid.is-off')).toContainText('bekor qilingan');
  expect((await call(g, '/api/exam?cert=' + cert)).text).not.toContain('Sinov uchun');
  await a.reload();
  await expect(platform).toContainText('Bekor qilingan');
  await a.goto('/#pasport/cv');
  await expect(a.locator('[data-section="project"]').first()).toBeVisible();
  await expect(a.locator('[data-section="cert"]')).toHaveCount(0);

  // ── 9) server qayta ishga tushdi: hammasi joyida; modul yopilsa — menyu, manzil, API va havola yopiq ──
  await modules(on, adminId);
  await a.goto('/#pasport');
  await a.reload();
  await expect(a.locator('.pq-given')).toContainText(IDEA);
  await a.goto('/#pasport/yozuvlar');
  await expect(a.locator('.pp-own .pp-item')).toHaveCount(3);
  await modules('+exam,+admin-tasks,+staff-duties,+my-cabinet', adminId);
  await a.reload();
  await expect(a.locator('.feature-closed')).toBeVisible();
  await expect(a.locator('a[href^="#pasport"]')).toHaveCount(0);
  for (const p of [a, g, c])
    for (const url of ['/api/passport', '/api/passport/desk']) {
      const r = await call(p, url);
      expect([r.status, r.json.code]).toEqual([404, 'MODULE_DISABLED']);
    }
  await c.goto('/#ishlar');
  await c.reload();
  await expect(c.getByRole('button', { name: 'Vazifa qo‘shish' })).toBeVisible();
  await expect(c.locator('a[href="#ishlar/men-haqimda"]')).toHaveCount(0);
  expect((await open(g, token)).status).toBe(404);
  expect((await call(a, '/api/passport', 'POST', { op: 'close' })).status).toBe(404);
  for (const x of [chief, guest, own.ctx, other.ctx]) await x.close();
});
