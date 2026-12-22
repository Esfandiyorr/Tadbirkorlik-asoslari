import { test, expect, type Page, type Browser } from '@playwright/test';

/* 🎮 O'yin maydoni (EduMetod): talaba tuzgan jonli test (boshlovchi + telefonlar bitta sinov bazasida), so'rovnoma,
   katalog administratori va yakka vositalar. Jonli baza o'rniga https://arena.test (demo rejimida window.__sqArenaBase). */
type Tree = Record<string, any>;
async function fakeArena(page: Page, db: Tree) {
  const at = (path: string[], make = false) => {
    let node: Tree = db;
    for (const key of path.slice(0, -1)) {
      if (typeof node[key] !== 'object' || node[key] === null) {
        if (!make) return null;
        node[key] = {};
      }
      node = node[key];
    }
    return node;
  };
  const resolve = (v: any): any =>
    Array.isArray(v)
      ? v.map(resolve)
      : v && typeof v === 'object'
        ? v['.sv'] === 'timestamp'
          ? Date.now()
          : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x)]))
        : v;
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
  await page.addInitScript(() => {
    (window as unknown as { __sqArenaBase: string }).__sqArenaBase = 'https://arena.test';
  });
  await page.route('https://arena.test/**', async (route) => {
    const req = route.request(),
      path = decodeURIComponent(new URL(req.url()).pathname)
        .replace(/^\/|\.json$/g, '')
        .split('/');
    const method = req.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const parent = at(path, method === 'PUT' || method === 'PATCH'),
      key = path[path.length - 1];
    let body: any = null;
    if (method === 'GET') body = parent ? (parent[key] ?? null) : null;
    else if (method === 'PUT') body = parent![key] = resolve(req.postDataJSON());
    else if (method === 'PATCH') {
      const v = resolve(req.postDataJSON());
      parent![key] = {
        ...(typeof parent![key] === 'object' && parent![key] ? parent![key] : {}),
        ...v,
      };
      body = v;
    } else if (method === 'DELETE' && parent) delete parent[key];
    return route.fulfill({ status: 200, headers: cors, json: body ? structuredClone(body) : body });
  });
}
const hash = (page: Page) => new URL(page.url()).hash;
/** 🔒 09: eski o'yinlar (talaba tuzgan PIN'li jonli test ham) yopilgan — lib/arena/closed.ts. */
const OLD_GAMES = process.env.NEXT_PUBLIC_ARENA_OLD_GAMES === 'open';
async function phone(browser: Browser, db: Tree) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  await fakeArena(page, db);
  return page;
}

test('a student builds a quiz, hosts it live and classmates play by PIN on their phones', async ({
  page,
  browser,
}) => {
  test.skip(
    !OLD_GAMES,
    'Eski PIN’li jonli test 09-bosqichda yopilgan (yangi Arena — arena.spec.ts)',
  );
  test.setTimeout(150000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const db: Tree = {};
  await fakeArena(page, db);
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.goto('/#arena', { waitUntil: 'domcontentloaded' });
  await page
    .locator('.edu-hero')
    .getByRole('button', { name: /Jonli test tuzish/ })
    .click();
  await expect.poll(() => hash(page)).toBe('#arena/jonli');
  await page.getByRole('button', { name: /Yangi test/ }).click();
  await page.getByPlaceholder(/Test nomi/).fill('Narx bo‘yicha test');
  // matndan: bo'sh qator — savollar orasida, to'g'ri javob oldida «+»; HEMIS formati ham o'qiladi
  await page
    .locator('.edu-bulk textarea')
    .fill(
      '1. Foyda qanday hisoblanadi?\n+ Tushum − xarajatlar\nTushum + xarajatlar\nFaqat tushum\nFaqat xarajatlar\n\n' +
        '2. MVP nima?\nYakuniy mahsulot\n+ Eng sodda ishlaydigan variant\nReklama turi\nSoliq turi',
    );
  await page.getByRole('button', { name: 'Qo‘shish', exact: true }).click();
  await expect(page.locator('.edu-qlist > li')).toHaveCount(2);
  await expect(
    page.locator('.edu-qlist > li').first().locator('.edu-opt.is-right input.input'),
  ).toHaveValue('Tushum − xarajatlar');
  await page.getByRole('button', { name: /Saqlash/ }).click();
  const row = page.locator('.edu-quizlist li').filter({ hasText: 'Narx bo‘yicha test' });
  await expect(row).toContainText('2 ta savol');
  await row.getByRole('button', { name: /Jonli o‘tkazish/ }).click();
  await expect.poll(() => hash(page)).toMatch(/^#arena\/h\/quiz\/\d{6}$/);
  const pin = hash(page).split('/').pop()!;
  await expect(page.locator('.edu-bigpin')).toHaveText(pin.slice(0, 3) + ' ' + pin.slice(3));
  await expect(page.locator('.edu-share input')).toHaveValue(new RegExp('#arena/j/' + pin + '$'));
  // to'g'ri javoblar bazaga oldindan yozilmaydi
  expect(JSON.stringify(db.arena.edu[pin])).not.toContain('Tushum − xarajatlar');
  expect(db.arena.edu[pin].meta).toMatchObject({
    k: 'quiz',
    t: 'Narx bo‘yicha test',
    h: 'demo-student',
  });

  // ikki kursdosh — hisobsiz, telefondan PIN bilan
  const a = await phone(browser, db),
    b = await phone(browser, db);
  for (const [p, name] of [
    [a, 'Ali'],
    [b, 'Vali'],
  ] as const) {
    await p.goto('/#arena', { waitUntil: 'domcontentloaded' });
    await p.locator('.edu-hero .edu-pin input').fill(pin);
    await p.locator('.edu-hero .edu-pin').getByRole('button', { name: 'Kirish' }).click();
    await expect.poll(() => hash(p)).toBe('#arena/j/' + pin);
    await p.getByLabel('Ismingiz').fill(name);
    await p.locator('.edu-joinbox').getByRole('button', { name: 'Kirish', exact: true }).click();
    await expect(p.locator('.edu-wait')).toContainText('Siz o‘yindasiz');
  }
  await expect(page.locator('.edu-chips li')).toHaveCount(2);
  await page.getByRole('button', { name: /Boshlash/ }).click();
  // 1-savol: Ali to'g'ri, Vali noto'g'ri javob beradi
  for (const p of [a, b])
    await expect(p.locator('.edu-play-q')).toHaveText('Foyda qanday hisoblanadi?');
  await a.getByRole('button', { name: /Tushum − xarajatlar/ }).click();
  await b.getByRole('button', { name: /Tushum \+ xarajatlar/ }).click();
  // hamma javob berdi — javob o'zi ochiladi
  await expect(a.locator('.edu-result')).toContainText('To‘g‘ri!');
  await expect(b.locator('.edu-result')).toContainText('Noto‘g‘ri');
  await expect(a.locator('.edu-result')).toContainText('1-o‘rin');
  await expect(page.locator('.edu-ans.is-right')).toContainText('Tushum − xarajatlar');
  await page.getByRole('button', { name: /Keyingi savol/ }).click();
  await expect(a.locator('.edu-play-q')).toHaveText('MVP nima?');
  await a.getByRole('button', { name: /Eng sodda ishlaydigan variant/ }).click();
  await b.getByRole('button', { name: /Eng sodda ishlaydigan variant/ }).click();
  await expect(b.locator('.edu-result')).toContainText('To‘g‘ri!');
  await page.getByRole('button', { name: /Natijalar/ }).click();
  await expect(page.locator('.edu-podium')).toContainText('Ali');
  await expect(page.locator('.edu-table tbody tr').first()).toContainText('Ali');
  await expect(page.locator('.edu-table tbody tr').first()).toContainText('2 / 2');
  await expect(a.locator('.edu-final-line')).toContainText('1-o‘rin');
  await expect(b.locator('.edu-final-line')).toContainText('2-o‘rin');
  await a.screenshot({ path: 'tests/artifacts/edu-quiz-phone.png' });
  await page.screenshot({ path: 'tests/artifacts/edu-quiz-host.png' });
  expect(errors).toEqual([]);
});

test('a live poll: phones vote anonymously and the host sees the bars', async ({
  page,
  browser,
}) => {
  const db: Tree = {};
  await fakeArena(page, db);
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.goto('/#arena/t/poll', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Xona ochish/ }).click();
  await expect.poll(() => hash(page)).toMatch(/^#arena\/h\/poll\/\d{6}$/);
  const pin = hash(page).split('/').pop()!;
  const p = await phone(browser, db);
  await p.goto('/#arena/j/' + pin, { waitUntil: 'domcontentloaded' });
  // anonim xona — ism so'ralmaydi
  await expect(p.getByLabel('Ismingiz')).toHaveCount(0);
  await p.locator('.edu-joinbox').getByRole('button', { name: 'Kirish', exact: true }).click();
  await p.getByRole('button', { name: 'Juda foydali' }).click();
  await expect(p.locator('.edu-wait')).toContainText('Ovozingiz qabul qilindi');
  await expect(page.locator('.edu-bars li').first()).toContainText('100% · 1');
  await page.getByRole('button', { name: /Natijani ko‘rsatish/ }).click();
  await expect(p.locator('.edu-bars li').first()).toContainText('1');
});

test('the administrator adds a category and a useful site with a link; students see it', async ({
  page,
}) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await page.locator('.bo-hub .bo-card-btn').filter({ hasText: 'O‘yin maydoni katalogi' }).click();
  await expect(page.locator('.edu-admin')).toBeVisible();
  await page.getByRole('button', { name: /Yangi bo‘lim/ }).click();
  const catForm = page.locator('form.edu-admin-form');
  await catForm.getByLabel('Nomi').fill('Grantlar');
  await catForm.getByRole('button', { name: 'Saqlash' }).click();
  await expect(page.locator('.edu-admin-cats [aria-selected="true"]')).toContainText('Grantlar');
  await page.getByRole('button', { name: /Havola yoki o‘yin qo‘shish/ }).click();
  const form = page.locator('form.edu-admin-form');
  await form.getByLabel('Nomi').fill('Yoshlar grantlari');
  await form.getByLabel('Havola').fill('https://yoshlar.gov.uz');
  await form.getByLabel(/Qisqa matn/).fill('Talabalar uchun grant dasturlari');
  page.once('dialog', (d) => d.dismiss());
  await form.getByRole('button', { name: 'Saqlash' }).click();
  await expect(page.locator('.edu-admin-list li')).toContainText('Yoshlar grantlari');
  // noto'g'ri havola qabul qilinmaydi
  const api = await page.request.post('/api/site/edu', {
    data: { op: 'item', t: 'Yomon', url: 'javascript:alert(1)', cat: 'sites' },
    headers: { Origin: 'http://127.0.0.1:3200' },
  });
  expect(api.status()).toBe(400);
  // talaba ko'radi
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  await page.goto(OLD_GAMES ? '/#arena' : '/#arena/vositalar', { waitUntil: 'domcontentloaded' });
  await page
    .locator('.edu-cats')
    .getByRole('button', { name: /Barcha bo‘limlar/ })
    .click();
  await page.locator('.edu-cat').filter({ hasText: 'Grantlar' }).click();
  const card = page.getByRole('button', { name: /Yoshlar grantlari/ });
  await expect(card).toContainText('Talabalar uchun grant dasturlari');
  await page
    .context()
    .route('https://yoshlar.gov.uz/**', (r) =>
      r.fulfill({ contentType: 'text/html', body: '<title>ok</title>' }),
    );
  const opened = page.context().waitForEvent('page');
  await card.click();
  const tab = await opened;
  await tab.waitForURL(/yoshlar\.gov\.uz/);
  await tab.close();
  // tozalash: bo'lim va havola o'chiriladi
  await page.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  const data = await (await page.request.get('/api/site/edu?fresh=1')).json();
  const id = Object.keys(data.items).find((k) => data.items[k].t === 'Yoshlar grantlari')!;
  const cat = Object.keys(data.cats).find((k) => data.cats[k].t === 'Grantlar')!;
  const origin = { Origin: 'http://127.0.0.1:3200' };
  expect(
    (
      await page.request.post('/api/site/edu', { data: { op: 'itemDel', id }, headers: origin })
    ).ok(),
  ).toBe(true);
  expect(
    (
      await page.request.post('/api/site/edu', { data: { op: 'catDel', id: cat }, headers: origin })
    ).ok(),
  ).toBe(true);
});

test('students cannot change the catalog', async ({ page }) => {
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  const r = await page.request.post('/api/site/edu', {
    data: { op: 'hide', kind: 'item', id: 'matching', hidden: true },
    headers: { Origin: 'http://127.0.0.1:3200' },
  });
  expect(r.status()).toBe(403);
});

test('solo tools work without an account: matching, word search, calculators and Latin–Cyrillic', async ({
  page,
}) => {
  if (!OLD_GAMES) {
    // 09: o'yin ko'rinishidagi vositalar (mosini topish, so'z qidirish) yopilgan; hisoblash vositalari qoladi
    for (const r of ['arena/t/matching', 'arena/t/wordsearch']) {
      await page.goto('/#' + r, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('.ar-closed'), r).toBeVisible();
    }
  }
  if (OLD_GAMES)
    await page.addInitScript(() =>
      localStorage.setItem(
        'sq-edu-pairs',
        JSON.stringify([
          { a: 'Foyda', b: 'Tushum minus xarajat' },
          { a: 'Tannarx', b: 'Mahsulotga ketgan xarajatlar' },
          { a: 'Soliq', b: 'Majburiy to‘lov' },
        ]),
      ),
    );
  if (OLD_GAMES) {
    await page.goto('/#arena/t/matching', { waitUntil: 'domcontentloaded' });
    for (const [term, def] of [
      ['Foyda', 'Tushum minus xarajat'],
      ['Tannarx', 'Mahsulotga ketgan xarajatlar'],
      ['Soliq', 'Majburiy to‘lov'],
    ]) {
      await page.locator('.edu-match-term', { hasText: term }).click();
      await page.locator('.edu-match-def', { hasText: def }).click();
    }
    await expect(page.locator('.edu-win')).toContainText('Barchasi topildi');
    await page.goto('/#arena/t/wordsearch', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.edu-ws-grid span')).toHaveCount(144);
    await expect(page.locator('.edu-ws-words li')).toHaveCount(3);
  }
  await page.goto('/#arena/t/calc', { waitUntil: 'domcontentloaded' });
  // 30 mln ÷ (50 000 − 30 000) = 1 500 dona
  await expect(page.locator('.edu-calc-out')).toContainText('1 500 dona');
  await page.goto('/#arena/t/translit', { waitUntil: 'domcontentloaded' });
  await page.locator('.edu-two textarea').first().fill('O‘zbekiston shahar');
  await expect(page.locator('.edu-two textarea').nth(1)).toHaveValue('Ўзбекистон шаҳар');
});

test('the arena fits a phone screen without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.request.post('/api/auth/demo', { data: { id: 'demo-student' } });
  for (const r of OLD_GAMES
    ? ['arena', 'arena/jonli', 'arena/t/jeopardy', 'arena/t/swot', 'arena/t/timer']
    : ['arena', 'arena/vositalar', 'arena/yangi', 'arena/t/swot', 'arena/t/timer']) {
    await page.goto('/#' + r, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      r,
    ).toBe(true);
  }
  await page.goto(OLD_GAMES ? '/#arena' : '/#arena/vositalar', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.edu-hero')).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tests/artifacts/edu-arena-mobile.png', fullPage: true });
});
