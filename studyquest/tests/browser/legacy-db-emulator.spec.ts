import { test, expect, type BrowserContext } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { pbkdf2Sync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { studentPath, studentsAnswer } from '../../lib/legacy-students';

/* 🔐 Eski sahifalar (ro'yxatdan o'tish, kirish, ball saqlash) yangi qoidalar bilan haqiqiy Realtime Database
   emulyatorida: talabalar ro'yxati bazadan to'g'ridan-to'g'ri o'qilmaydi (sayt serveri orqali), yozuvlar esa
   database.rules.json tekshiruvidan o'tadi. Mahalliy Java emulyatori kerak:
   LIVE_RTDB_EMULATOR=1 npx playwright test tests/browser/legacy-db-emulator.spec.ts */

test.skip(
  process.env.LIVE_RTDB_EMULATOR !== '1',
  'LIVE_RTDB_EMULATOR=1 (mahalliy RTDB emulyatori) kerak',
);
test.describe.configure({ mode: 'serial' });

const NS = 'tadbirkorlik-asoslari-default-rtdb';
const TEACHER = 'teacher@example.com';
let port = 0,
  emulator: ChildProcess | undefined;
const emu = (p: string, q = '') => `http://127.0.0.1:${port}/${p}.json?ns=${NS}${q}`;
const owner = { Authorization: 'Bearer owner' };
async function read(p: string) {
  return (await fetch(emu(p), { headers: owner })).json();
}
async function write(p: string, v: unknown) {
  const r = await fetch(emu(p), { method: 'PUT', headers: owner, body: JSON.stringify(v) });
  expect(r.ok).toBe(true);
}
const nrm = (x: string) =>
  String(x || '')
    .toLowerCase()
    .replace(/[^a-zЀ-ӿ']/g, '');
const passwordKey = (n: string, sn: string, pw: string, salt: string) =>
  'p2:' +
  pbkdf2Sync(pw, `terdu-password-v2|${nrm(n)}|${nrm(sn)}|${salt}`, 600000, 32, 'sha256').toString(
    'hex',
  );
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** Emulyator imzosiz tokenni qabul qiladi (haqiqiy bazada Google imzosi tekshiriladi). */
function anonToken(uid: string) {
  const now = Math.floor(Date.now() / 1000);
  return (
    b64({ alg: 'none', typ: 'JWT' }) +
    '.' +
    b64({
      sub: uid,
      user_id: uid,
      aud: 'tadbirkorlik-asoslari',
      iss: 'https://securetoken.google.com/tadbirkorlik-asoslari',
      iat: now,
      exp: now + 3600,
      firebase: { sign_in_provider: 'anonymous', identities: {} },
    }) +
    '.'
  );
}

test.beforeAll(async () => {
  const server = createServer();
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  port = (server.address() as { port: number }).port;
  await new Promise<void>((r) => server.close(() => r()));
  const jar = path.resolve(
    __dirname,
    '../../../tests/.cache/firebase-database-emulator-v4.11.2.jar',
  );
  expect(fs.existsSync(jar), 'RTDB emulator jar (tests/database-rules.test.ts downloads it)').toBe(
    true,
  );
  emulator = spawn('java', ['-Xmx256m', '-jar', jar, '--port', String(port)], { stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    try {
      ready = (await fetch(emu(''))).status < 500;
    } catch {}
    if (!ready) await new Promise((r) => setTimeout(r, 250));
  }
  expect(ready).toBe(true);
  const rules = fs
    .readFileSync(path.resolve(__dirname, '../../database.rules.json'), 'utf8')
    .split('SIZNING_GMAIL@gmail.com')
    .join(TEACHER);
  const r = await fetch(`http://127.0.0.1:${port}/.settings/rules.json?ns=${NS}`, {
    method: 'PUT',
    headers: owner,
    body: rules,
  });
  expect(r.ok).toBe(true);
  // oldingi hisob: o'z paroli bilan (authVersion 2); eski yozuvda email ham qolgan
  const salt = 'c0ffee00c0ffee00c0ffee00c0ffee00';
  const key = passwordKey('Bobur', 'Karimov', 'Parol12345', salt);
  await write('', {
    students: {
      s_bobur: {
        id: 's_bobur',
        name: 'Bobur',
        surname: 'Karimov',
        group: 'AP-223',
        learnerType: 'university',
        status: 'ok',
        authVersion: 2,
        pwSalt: salt,
        at: 1,
        total: 0,
        email: 'bobur@example.com',
      },
    },
    keys: { s_bobur: key },
    // 1-mavzu shu hafta ball beradigan rejimda ochiq (o'qituvchi darsda ochgandek)
    meta: { platformPolicy: { open: true }, access: { m1: { m: 'open', mt: Date.now() } } },
  });
});
test.afterAll(() => {
  emulator?.kill('SIGTERM');
});

/** Bazaga ketgan so'rovlar (xato bo'lsa sababini ko'rish uchun). */
const log: string[] = [];
/** Brauzerni emulyatorga ulaydi; bazaga to'g'ridan-to'g'ri ketgan talabalar ro'yxati so'rovlarini yozib boradi. */
async function wire(ctx: BrowserContext) {
  const direct: string[] = [];
  log.length = 0;
  let n = 0;
  await ctx.route(/^https:\/\/[^/]+\.(firebasedatabase\.app|firebaseio\.com)\//, async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (req.method() === 'GET' && u.pathname.startsWith('/students')) direct.push(u.pathname);
    const q = new URLSearchParams(u.search);
    q.set('ns', NS);
    const response = await route.fetch({ url: `http://127.0.0.1:${port}${u.pathname}?${q}` });
    log.push(
      req.method() +
        ' ' +
        u.pathname +
        ' ' +
        response.status() +
        (req.method() === 'GET' ? '' : ' ' + (req.postData() || '').slice(0, 600)),
    );
    await route.fulfill({ response });
  });
  await ctx.route('https://identitytoolkit.googleapis.com/**', (route) => {
    const uid = 'anon' + ++n + Math.random().toString(36).slice(2, 8);
    return route.fulfill({
      json: { idToken: anonToken(uid), refreshToken: 'r-' + uid, localId: uid, expiresIn: '3600' },
    });
  });
  await ctx.route('https://securetoken.googleapis.com/**', (route) => {
    const uid = /refresh_token=r-([^&]+)/.exec(route.request().postData() || '')?.[1] || 'x';
    return route.fulfill({
      json: {
        id_token: anonToken(uid),
        refresh_token: 'r-' + uid,
        user_id: uid,
        expires_in: '3600',
      },
    });
  });
  // sayt serveri (/api/legacy-db) — haqiqiy bazadan o'qiydigan qismi emulyatordan o'qiydi
  await ctx.route('**/api/legacy-db?**', async (route) => {
    const q = new URL(route.request().url()).searchParams,
      rest = studentPath(q.get('p') || '');
    if (!rest) return route.fulfill({ status: 400, json: { error: 'Invalid path' } });
    const value = await read(['students', ...rest].join('/'));
    return route.fulfill({ json: studentsAnswer(rest, value, q.get('shallow') === '1') });
  });
  // dev server eski sahifalarni demo nusxada beradi (bazasiz) — bu test uchun haqiqiy rejim yoqiladi
  await ctx.route('**/legacy/*.html*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      'window.STUDYQUEST_DEMO_COPY=true',
      'window.STUDYQUEST_DEMO_COPY=false',
    );
    await route.fulfill({ response, body });
  });
  await ctx.route(
    /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|www\.gstatic\.com|apis\.google\.com)\//,
    (r) => r.abort(),
  );
  return direct;
}
/** Eski sahifa faqat platforma ichidagi oynada (iframe) ishlaydi — to'g'ridan-to'g'ri ochilsa platformaga o'tadi. */
async function open(ctx: BrowserContext, src: string) {
  await ctx.route('**/__sq-test-host*', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body:
        '<!doctype html><meta charset="utf-8"><iframe id="f" style="width:1200px;height:900px" src="' +
        new URL(route.request().url()).searchParams.get('src') +
        '"></iframe>',
    }),
  );
  const page = await ctx.newPage();
  const probe = page.waitForResponse((r) =>
    r.url().includes('/api/legacy-db?p=students&shallow=1'),
  );
  await page.goto('/__sq-test-host?src=' + encodeURIComponent(src));
  expect((await probe).status()).toBe(200);
  const frame = page.frameLocator('#f');
  const handle = (await (await page.$('#f'))!.contentFrame())!;
  await handle.waitForFunction(() => !!(window as { RT?: unknown }).RT);
  return { page, frame, handle };
}

test('a new student registers under the new rules; the record holds no private data', async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const direct = await wire(ctx);
  const { frame, handle } = await open(ctx, '/legacy/index.html?sqEmbed=account');
  await handle.evaluate(() => {
    (window as any).SQ_REG = { learnerType: 'university', group: 'AP-224' };
    (window as any).RT.auth('reg');
  });
  await frame.locator('#rtN').fill('Sardor');
  await frame.locator('#rtS').fill('Rahimov');
  await frame.locator('#rtGo').click();
  await expect
    .poll(async () =>
      Object.values((await read('students')) || {}).some((x: any) => x.name === 'Sardor'),
    )
    .toBe(true);
  const [id, rec] = Object.entries((await read('students')) as Record<string, any>).find(
    ([, x]) => x.name === 'Sardor',
  )!;
  expect(rec).toMatchObject({ surname: 'Rahimov', status: 'pending', group: 'AP-224' });
  expect(rec.pk).toBeUndefined();
  expect(rec.email).toBeUndefined();
  expect(typeof (await read('keys/' + id))).toBe('string');
  expect(Object.keys((await read('owners/' + id)) || {})).toHaveLength(1);
  expect(direct).toEqual([]);
  await ctx.close();
});

test('a student signs in on another device with their own password and keeps earning points', async ({
  browser,
}) => {
  const ctx = await browser.newContext();
  const direct = await wire(ctx);
  const { frame, handle } = await open(ctx, '/legacy/index.html?studyquest=login&sqEmbed=login');
  await expect(frame.locator('#lgN')).toBeVisible();
  // noto'g'ri parol — kirmaydi, qurilma bog'lanmaydi
  await frame.locator('#lgN').fill('Bobur');
  await frame.locator('#lgS').fill('Karimov');
  await frame.locator('#lgB').fill('Notogri1234');
  await frame.locator('#lgGo').click();
  await expect(frame.locator('#lgErr')).toContainText('noto‘g‘ri', { timeout: 30000 });
  expect(await read('owners/s_bobur')).toBeNull();
  // to'g'ri parol (ism-familiya tartibi boshqacha bo'lsa ham)
  await frame.locator('#lgN').fill('Karimov');
  await frame.locator('#lgS').fill('Bobur');
  await frame.locator('#lgB').fill('Parol12345');
  await frame.locator('#lgGo').click();
  await expect
    .poll(async () => Object.keys((await read('owners/s_bobur')) || {}).length, { timeout: 30000 })
    .toBe(1);
  await expect
    .poll(() => handle.evaluate(() => JSON.parse(localStorage.getItem('terdu_student') || '{}').id))
    .toBe('s_bobur');
  // talabaning brauzeriga eski yozuvdagi email ro'yxat orqali chiqmaydi (faqat yopiq priv dan)
  expect(
    await handle.evaluate(
      () => JSON.parse(localStorage.getItem('terdu_student') || '{}').email || '',
    ),
  ).toBe('');
  // dars sahifasida slayd ko'rildi — ball bazaga yoziladi (qoidalar egasining yozuvini qabul qiladi)
  // dars sahifasi ruxsat cookie'si bilan ochiladi (demo serverda administrator so'rovi beradi)
  await ctx.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  expect((await ctx.request.get('/api/platform?view=topicQuizzes&t=m1')).ok()).toBe(true);
  const lesson = await open(ctx, '/legacy/mavzu-1.html?sqEmbed=lesson');
  // dars boshlandi: mavzu ochilgan vaqt bazaga yozildi (egasining yozuvi qabul qilindi)
  await expect
    .poll(async () => typeof (await read('students/s_bobur/prog/m1/f')), { timeout: 30000 })
    .toBe('number');
  await lesson.handle.evaluate(() => {
    const rt = (window as any).RT;
    for (let i = 0; i < 4; i++) rt.slideSeen(i);
  });
  await expect
    .poll(async () => Object.keys((await read('students/s_bobur/prog/m1/sl')) || {}).length, {
      timeout: 45000,
    })
    .toBeGreaterThan(0)
    .catch((e) => {
      console.log('bazaga so‘rovlar:\n' + log.join('\n'));
      throw e;
    });
  expect(await read('students/s_bobur/total')).toBeGreaterThan(0);
  expect(await read('students/s_bobur/name')).toBe('Bobur');
  expect(direct).toEqual([]);
  await ctx.close();
});

test('an anonymous browser cannot read the student list from the database directly', async () => {
  const r = await fetch(emu('students'));
  expect(r.status).toBe(401);
});
