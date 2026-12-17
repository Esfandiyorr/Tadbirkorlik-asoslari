import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { expect, test, type Page } from '@playwright/test';
import { STANDALONE_PORT } from '../../playwright.standalone.config';

/* 🐘 02-topshiriq qabul sinovi (brauzer): BO'SH bazadan ishga tushirish, Firebase/Vercel kalitlarisiz.
   Talaba kiradi → darsni ochadi → testga javob beradi → server TO'XTATILIB qayta ishga tushiriladi → talaba
   chiqib qayta kiradi va oldingi natijani ko'radi. Yopiq modulga to'g'ridan-to'g'ri so'rov ishlamaydi.
   Butun sinov davomida brauzer Google, Firebase yoki Vercel manzillariga bitta ham so'rov yubormaydi.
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
async function startServer() {
  const env = { ...serverEnv(), PLATFORM_ACCESS_SECRET: SECRET };
  server =
    MODE === 'start'
      ? spawn(process.execPath, ['server.js'], {
          cwd: STANDALONE,
          env,
          detached: true,
          stdio: 'ignore',
        })
      : spawn(
          'npx',
          ['next', 'dev', '--port', String(STANDALONE_PORT), '--hostname', '127.0.0.1'],
          {
            cwd: ROOT,
            env,
            detached: true,
            stdio: 'ignore',
          },
        );
  const until = Date.now() + 180_000;
  while (Date.now() < until) {
    const ok = await fetch(BASE + '/api/health')
      .then((r) => r.ok)
      .catch(() => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Server ishga tushmadi');
}
async function stopServer() {
  if (!server?.pid) return;
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {}
  const until = Date.now() + 20_000;
  while (Date.now() < until) {
    const up = await fetch(BASE + '/api/health')
      .then(() => true)
      .catch(() => false);
    if (!up) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  server = null;
}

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
  expect(guest.enabledModules).toEqual(['auth', 'courses', 'quizzes']);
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
  await page.getByRole('button', { name: /Chiqish/ }).click();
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
