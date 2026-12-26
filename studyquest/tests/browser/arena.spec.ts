import path from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { test, expect, type Browser, type Page } from '@playwright/test';

/* 🏟 09: Arena «Jonli test». Hammasi sinov (demo) ma'lumotlarida: o'qituvchi xona ochadi, talaba kod (QR havolasi)
   bilan kiradi; «Javob qabul qilindi» faqat server tasdiqlaganda; yopilgach to'g'ri javob va guruh natijasi;
   yakunda shaxsiy natija va hisobot (CSV). Jamoaviy poyga formulasi, aloqa uzilib qaytishi, eski o'yinlar yopilgani,
   «Daftar» dizayni va modul yopiq holati. Server tomonidagi chuqur tekshiruvlar (40 ishtirokchi, ikki qurilma,
   parallel xonalar, kodni topish chegarasi) — tests/arena.test.ts va tests/arena-postgres.test.ts. */

const OLD_GAMES = process.env.NEXT_PUBLIC_ARENA_OLD_GAMES === 'open';
test.skip(
  OLD_GAMES,
  'Eski o‘yinlar qayta ochilgan (NEXT_PUBLIC_ARENA_OLD_GAMES=open) — bu sinovlar yopiq holat uchun',
);

const dir = path.join(__dirname, '..', 'artifacts', 'arena');
mkdirSync(dir, { recursive: true });
const base = 'http://127.0.0.1:3200';
const origin = { Origin: base };

async function user(browser: Browser, id: string, phone = false) {
  const ctx = await browser.newContext({
    baseURL: base,
    viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 860 },
  });
  const page = await ctx.newPage();
  await page.request.post('/api/auth/demo', { data: { id } });
  return page;
}
async function arenaMode(browser: Browser, mode: 'off' | 'all') {
  const a = await user(browser, 'demo-admin');
  expect((await a.request.post('/api/learn', { data: { part: 'arena', mode } })).ok()).toBe(true);
  // sozlama server nusxasida 5 soniyagacha keshlanadi
  await expect
    .poll(async () => (await (await a.request.get('/api/arena')).json()).open, { timeout: 15000 })
    .toBe(mode === 'all');
  await a.context().close();
}
type Created = { room: string; code: string };
async function api<T>(page: Page, body: Record<string, unknown>) {
  const r = await page.request.post('/api/arena', { data: body, headers: origin });
  expect(r.ok(), JSON.stringify(await r.json().catch(() => ({})))).toBe(true);
  return (await r.json()) as T;
}
/** O'qituvchining oldingi ochiq xonalari keyingi sinovga xalaqit bermasin. */
async function closeOpenRooms(page: Page) {
  const home = await (await page.request.get('/api/arena')).json();
  for (const r of home.active || [])
    await page.request.post('/api/arena', { data: { op: 'cancel', room: r.id }, headers: origin });
}

test.afterAll(async ({ browser }) => {
  await arenaMode(browser, 'off');
});

test('a teacher runs a live quiz: QR-code join, server-confirmed answers, review, result and report', async ({
  browser,
}) => {
  await arenaMode(browser, 'all');
  const t = await user(browser, 'demo-teacher');
  await closeOpenRooms(t);
  await t.goto('/#arena', { waitUntil: 'domcontentloaded' });
  await expect(t.locator('.ar-hero h1')).toBeVisible();
  // «Jonli test» — Savollar blankasi (kurs mavzulari emas); mavzu bo'yicha o'yin pastdagi havolada qoldi
  await t.locator('.ar-game.g-live').click();
  await expect(t.locator('.ar-sets .ar-set').first()).toBeVisible();
  await expect(t.locator('.ar-topic-pick')).toHaveCount(0);
  await t.goto('/#arena/yangi/classic/mavzular', { waitUntil: 'domcontentloaded' });
  await expect(t.locator('.ar-form')).toBeVisible();
  const topics = t.locator('.ar-topic-pick input[type=checkbox]');
  await topics.nth(0).check();
  await topics.nth(1).check();
  await t.locator('.ar-grid2 input[type=number]').fill('3');
  await t.getByRole('button', { name: 'Xonani ochish' }).click();
  await expect(t.locator('.ar-code')).toBeVisible();
  const code = (await t.locator('.ar-code').innerText()).replace(/\D/g, '');
  expect(code).toMatch(/^[1-9]\d{5}$/);
  await expect(t.locator('.ar-code-box img.edu-qr')).toBeVisible();

  // talaba: QR havolasi (#arena/kod/<kod>) va taxallus
  const s = await user(browser, 'demo-student', true);
  const errors: string[] = [];
  s.on('pageerror', (e) => errors.push(e.message));
  await s.goto('/#arena/kod/' + code, { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.ar-join-code input')).toHaveValue(code);
  await s.locator('.ar-join-nick').fill('Lochin');
  await s.locator('.ar-join').getByRole('button', { name: 'Kirish' }).click();
  await expect(s.locator('.ar-wait')).toContainText('Kutish xonasi');
  // katta ekranda faqat taxallus (ism-familiya emas)
  await expect(t.locator('.ar-nicks')).toContainText('Lochin');
  await expect(t.locator('.ar-lobby')).not.toContainText('Ergasheva');
  await t.screenshot({ path: path.join(dir, 'host-lobby.png') });

  await t.getByRole('button', { name: 'Boshlash' }).click();
  await expect(s.locator('.ar-q-text')).toBeVisible();
  await expect(s.locator('.ar-q-n')).toContainText('Savol 1/3');
  // birinchi urinishda aloqa uziladi: javob «qabul qilindi» deb ko'rsatilmaydi
  await s.route('**/api/arena', (r) =>
    r.request().method() === 'POST' ? r.abort('internetdisconnected') : r.fallback(),
  );
  await s.locator('.ar-opt').first().click();
  await expect(s.locator('.ar-retry')).toContainText('hali qabul qilinmadi');
  await expect(s.locator('.ar-accepted')).toHaveCount(0);
  await s.unroute('**/api/arena');
  await s.getByRole('button', { name: 'Qayta yuborish' }).click();
  await expect(s.locator('.ar-accepted')).toContainText('Javob qabul qilindi');
  await expect(s.locator('.ar-opt').first()).toBeDisabled();
  await s.screenshot({ path: path.join(dir, 'player-accepted.png') });
  // savol ochiq paytda to'g'ri javob va izoh yuborilmaydi
  const id = new URL(s.url()).hash.split('/').pop()!;
  const live = await (await s.request.get('/api/arena?room=' + id)).json();
  expect(live.review).toBeNull();
  expect(JSON.stringify(live.question)).not.toMatch(/"c":|"e":/);
  await expect(t.locator('.ar-count')).toContainText('1/1');

  await t.getByRole('button', { name: 'Savolni yopish' }).click();
  await expect(t.locator('.ar-review')).toContainText('javob berganlar to‘g‘ri topdi');
  await expect(s.locator('.ar-review')).toBeVisible();
  await expect(s.locator('.ar-review-me')).toBeVisible();
  await expect(s.locator('.ar-opt.is-right')).toHaveCount(1);

  t.once('dialog', (d) => d.accept());
  await t.getByRole('button', { name: 'Hozir yakunlash' }).click();
  await expect(t.locator('.ar-final')).toContainText('Yakunlandi');
  await expect(s.locator('.ar-result')).toContainText('Sizning natijangiz');
  await expect(s.locator('.ar-result')).toContainText('Arena baliga qo‘shildi');
  await s.screenshot({ path: path.join(dir, 'player-result.png'), fullPage: true });

  // hisobot: faqat egasi; CSV'da taxallus bor, ism-familiya yo'q
  await t.getByRole('button', { name: 'Hisobot' }).click();
  await expect(t.locator('.ar-report .ar-stats')).toContainText('1ishtirokchi');
  await expect(t.locator('.ar-report')).toContainText('Lochin');
  const [file] = await Promise.all([
    t.waitForEvent('download'),
    t.getByRole('button', { name: /Ishtirokchilar \(Excel\)/ }).click(),
  ]);
  const csv = readFileSync((await file.path())!, 'utf8');
  expect(csv).toContain('Lochin');
  expect(csv).not.toContain('Ergasheva');
  expect((await s.request.get('/api/arena?report=' + id)).status()).toBe(403);
  await t.screenshot({ path: path.join(dir, 'host-report.png'), fullPage: true });

  // talaba bosh sahifasi: oxirgi natija va Arena bali (XP va bahodan alohida)
  await s.goto('/#arena', { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.ar-points')).toContainText('XP va bahoga qo‘shilmaydi');
  await expect(s.locator('.ar-rooms').first()).toContainText('/3');
  expect(errors).toEqual([]);
  await s.context().close();
  await t.context().close();
});

test('team race: even teams with a name, colour and icon; a round counts right answers / members', async ({
  browser,
}) => {
  await arenaMode(browser, 'all');
  const t = await user(browser, 'demo-teacher');
  await closeOpenRooms(t);
  const room = await api<Created>(t, {
    op: 'create',
    mode: 'race',
    source: 'topics',
    topics: ['m1'],
    count: 3,
    perQ: 30,
    teams: 2,
    show: 'each',
  });
  const s = await user(browser, 'demo-student', true);
  await api(s, { op: 'join', code: room.code, nick: 'Burgut' });
  // ikkinchi ishtirokchi (sinov uchun administrator hisobi)
  const a = await user(browser, 'demo-admin');
  await api(a, { op: 'join', code: room.code, nick: 'Sinov' });
  await t.goto('/#arena/xona/' + room.room, { waitUntil: 'domcontentloaded' });
  await expect(t.locator('.ar-count b')).toHaveText('2');
  await t.getByRole('button', { name: 'Boshlash' }).click();

  await s.goto('/#arena/xona/' + room.room, { waitUntil: 'domcontentloaded' });
  const badge = s.locator('.ar-room-head .ar-team-badge');
  await expect(badge).toBeVisible();
  await expect(badge).toContainText(/Raketa|Kompas/);
  await s.locator('.ar-opt').first().click();
  await expect(s.locator('.ar-accepted')).toBeVisible();
  // ikkinchisi javob bermaydi — uning jamoasi raundda 0 %
  await t.getByRole('button', { name: 'Savolni yopish' }).click();
  await expect(s.locator('.ar-teams li')).toHaveCount(2);
  const right = await s
    .locator('.ar-opt')
    .evaluateAll((xs) => xs.findIndex((x) => x.classList.contains('is-right')));
  const mine = (await s.locator('.ar-teams li.is-me .ar-team-avg b').innerText()).trim();
  expect(mine).toBe(right === 0 ? '100%' : '0%');
  const other = (await s.locator('.ar-teams li:not(.is-me) .ar-team-avg b').innerText()).trim();
  expect(other).toBe('0%');
  expect(await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  await s.screenshot({ path: path.join(dir, 'race-round.png'), fullPage: true });

  t.once('dialog', (d) => d.accept());
  await t.getByRole('button', { name: 'Hozir yakunlash' }).click();
  await expect(t.locator('.ar-final .ar-teams li')).toHaveCount(2);
  await t.getByRole('button', { name: 'Hisobot' }).click();
  await expect(t.locator('.ar-report .ar-teams li')).toHaveCount(2);
  await expect(t.locator('.ar-report .ar-table').last()).toContainText(/Raketa|Kompas/);
  for (const p of [t, s, a]) await p.context().close();
});

test('a student who loses the connection returns to the same question; the timer does not restart', async ({
  browser,
}) => {
  await arenaMode(browser, 'all');
  const t = await user(browser, 'demo-teacher');
  await closeOpenRooms(t);
  const room = await api<Created>(t, {
    op: 'create',
    mode: 'classic',
    source: 'topics',
    topics: ['m2'],
    count: 3,
    perQ: 60,
  });
  const s = await user(browser, 'demo-student', true);
  await api(s, { op: 'join', code: room.code });
  await api(t, { op: 'start', room: room.room });
  await s.goto('/#arena/xona/' + room.room, { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.ar-timer b')).toBeVisible();
  const before = Number(await s.locator('.ar-timer b').innerText());
  await s.context().setOffline(true);
  await expect(s.locator('.ar-offline')).toContainText('Aloqa uzildi');
  await s.waitForTimeout(3000);
  await s.context().setOffline(false);
  await expect(s.locator('.ar-offline')).toHaveCount(0, { timeout: 20000 });
  await expect(s.locator('.ar-q-n')).toContainText('Savol 1/3');
  const after = Number(await s.locator('.ar-timer b').innerText());
  expect(after).toBeLessThan(before);
  // sahifa qayta ochilsa ham vaqt serverdan — 60 dan qayta boshlanmaydi; yangi ishtirokchi qo'shilmaydi
  await s.reload({ waitUntil: 'domcontentloaded' });
  await expect(s.locator('.ar-timer b')).toBeVisible();
  expect(Number(await s.locator('.ar-timer b').innerText())).toBeLessThan(before);
  const host = await (await t.request.get('/api/arena?room=' + room.room)).json();
  expect(host.players).toBe(1);
  await api(t, { op: 'cancel', room: room.room });
  await s.context().close();
  await t.context().close();
});

test('old games are closed in the menu, links, pages and API; past results stay readable', async ({
  browser,
}) => {
  await arenaMode(browser, 'all');
  const s = await user(browser, 'demo-student');
  for (const r of [
    'arena/play/live',
    'arena/biznes',
    'arena/brand',
    'arena/puzzle',
    'arena/room/AB12',
    'arena/jonli',
    'arena/h/quiz/123456',
    'arena/t/krossvord',
    'arena/t/millionaire',
    'arena/c/games',
  ]) {
    await s.goto('/#' + r, { waitUntil: 'domcontentloaded' });
    await expect(s.locator('.ar-closed'), r).toContainText(
      'Eski natijalar va ballaringiz saqlangan',
    );
  }
  // eski sahifalar va eski API
  await s.goto('/poyga', { waitUntil: 'domcontentloaded' });
  await expect.poll(() => new URL(s.url()).hash).toBe('#arena/yopiq/poyga');
  await expect(s.locator('.ar-closed')).toContainText('Kunlik poyga yopildi');
  for (const u of ['/api/race', '/api/live']) {
    const w = await s.request.post(u, { data: { op: 'join' }, headers: origin });
    expect(w.status(), u).toBe(410);
    expect(await w.json()).toMatchObject({ code: 'GAME_CLOSED' });
    expect((await s.request.get(u)).status(), u).not.toBe(410);
  }
  // kunlik jonli test e'loni va eslatmasi yo'q
  const news = await (await s.request.get('/api/platform?view=news')).json();
  expect(news.live ?? null).toBeNull();
  // vositalar qoladi, o'yinlar yo'q
  await s.goto('/#arena/vositalar', { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.edu-hero h1')).toContainText('Darsda ishlatiladigan vositalar');
  await expect(s.locator('.edu-pin')).toHaveCount(0);
  const cats = await s.locator('.edu-cats').innerText();
  expect(cats).not.toMatch(/O‘yinlar|Interaktiv o‘yinlar/);
  const select = s.locator('.edu-all-head select');
  const options = await select.locator('option').allInnerTexts();
  expect(options.join('|')).not.toMatch(/O‘yinlar|Boshqa o‘yinlar/);
  await s.goto('/#arena/t/swot', { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.edu-tool-head')).toContainText('Dars vositalari');
  // menyu: «Arena», eski «O'yin maydoni» emas
  await s.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.sidebar nav')).toContainText('Arena');
  await s.context().close();
});

test('Arena works in the Daftar design and on a phone without sideways scrolling', async ({
  browser,
}) => {
  await arenaMode(browser, 'all');
  const a = await user(browser, 'demo-admin');
  expect((await a.request.post('/api/skin', { data: { mode: 'all', access: 'all' } })).ok()).toBe(
    true,
  );
  const s = await user(browser, 'demo-student', true);
  expect((await s.request.put('/api/skin', { data: { skin: 'daftar' } })).ok()).toBe(true);
  try {
    for (const r of [
      'arena',
      'arena/blanka',
      'arena/blanka/yangi',
      'arena/yangi/race',
      'arena/kod/123456',
      'arena/vositalar',
    ]) {
      await s.goto('/#' + r, { waitUntil: 'domcontentloaded' });
      await s.waitForTimeout(700);
      await expect(s.locator('html')).toHaveAttribute('data-skin', 'daftar');
      expect(
        await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        r,
      ).toBe(true);
    }
    await s.goto('/#arena', { waitUntil: 'domcontentloaded' });
    await expect(s.locator('.ar-hero h1')).toBeVisible();
    const font = await s.locator('.ar-hero h1').evaluate((h) => getComputedStyle(h).fontFamily);
    expect(font).toContain('Daftar');
    await s.screenshot({ path: path.join(dir, 'daftar-phone-home.png'), fullPage: true });
  } finally {
    await s.request.put('/api/skin', { data: { skin: 'asl' } });
    await a.request.post('/api/skin', { data: { mode: 'off', access: 'premium', default: 'asl' } });
    await s.context().close();
    await a.context().close();
  }
});

test('while the Arena part is closed students see a calm notice and the API refuses', async ({
  browser,
}) => {
  await arenaMode(browser, 'off');
  const s = await user(browser, 'demo-student');
  // sozlama server nusxasida 5 soniyagacha keshlanadi
  await expect
    .poll(async () => (await (await s.request.get('/api/arena')).json()).open, { timeout: 15000 })
    .toBe(false);
  await s.goto('/#arena', { waitUntil: 'domcontentloaded' });
  await expect(s.locator('.feature-closed')).toContainText('Arena hozircha yopiq');
  expect(await (await s.request.get('/api/arena')).json()).toMatchObject({ open: false });
  const j = await s.request.post('/api/arena', {
    data: { op: 'join', code: '123456' },
    headers: origin,
  });
  expect(j.status()).toBe(404);
  expect(await j.json()).toMatchObject({ code: 'MODULE_DISABLED' });
  // vositalar Arena qismiga bog'liq emas
  await s.getByRole('button', { name: /Dars vositalari/ }).click();
  await expect(s.locator('.edu-hero h1')).toContainText('Darsda ishlatiladigan vositalar');
  await s.context().close();
});
