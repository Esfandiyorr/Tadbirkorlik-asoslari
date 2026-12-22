import { test, expect, type Browser, type Page } from '@playwright/test';
import BANK from '../../lib/race-questions.json';

// 🔒 09: eski o'yinlar yopilgan (lib/arena/closed.ts). Bu sinovlar faqat ortga qaytarilganda
// (NEXT_PUBLIC_ARENA_OLD_GAMES=open) ishlaydi; yopiq holat — tests/browser/arena.spec.ts.
test.skip(process.env.NEXT_PUBLIC_ARENA_OLD_GAMES !== 'open', 'Eski o‘yin 09-bosqichda yopilgan');

/* 🏁 Jamoaviy poyga (/poyga): talabalar havola bilan kirib ismini yozadi — boshlanganda 2–5 kishilik jamoalarga
   avtomatik bo'linadi (yoki o'zlari tanlaydi); javoblar mashinalarni yuritadi; administrator bugungi jonli testni
   poyga bilan almashtiradi — u o'sha vaqtda o'zi boshlanadi. */
type Q = { q: string; a: string[]; c: number };
const bank = BANK as Q[];
const tashkent = (ms: number) => {
  const iso = new Date(ms + 18000000).toISOString();
  return { d: iso.slice(0, 10), t: iso.slice(11, 16) };
};
async function open(browser: Browser, who?: string, phone = false) {
  const context = await browser.newContext(
    phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : {},
  );
  const page = await context.newPage();
  if (who) await page.request.post('/api/auth/demo', { data: { id: who } });
  await page.goto('/poyga', { waitUntil: 'domcontentloaded' });
  return page;
}
/** Ko'rinib turgan savolning to'g'ri (yoki ataylab noto'g'ri) varianti. */
async function choose(page: Page, right: boolean) {
  const card = page.locator('.race-question');
  await expect(card).toBeVisible();
  const text = (await card.locator('h2').textContent())!.trim();
  const shown = (await card.locator('.race-opt span').allTextContents()).map((s) => s.trim());
  const q = bank.find((x) => x.q === text && x.a.every((o) => shown.includes(o)))!;
  expect(q, text).toBeTruthy();
  const pick = right ? q.a[q.c] : q.a.find((o, k) => k !== q.c)!;
  await card.locator('.race-opt').filter({ hasText: pick }).first().click();
}

test('auto teams: students only type a name, the start splits them into teams of 2–5 and answers move the cars', async ({
  browser,
}) => {
  const teacher = await open(browser, 'demo-teacher');
  // oldingi poyga hali ketayotgan bo'lsa «Yangi o'yin» va «To'xtatish» tasdiq so'raydi
  teacher.on('dialog', (d) => d.accept());
  await expect(teacher.getByRole('heading', { name: 'O‘qituvchi boshqaruvi' })).toBeVisible();
  // 🎲 Aralash — odatiy usul (oldingi sinov kutish xonasini boshqa usulda qoldirgan bo'lsa ham)
  await teacher.getByRole('radio', { name: /🎲 Aralash/ }).check();
  await expect(teacher.getByRole('radio', { name: /🎲 Aralash/ })).toBeChecked();
  await teacher.getByRole('button', { name: 'Yangi o‘yin' }).click();
  await expect(teacher.locator('.race-track.is-empty')).toContainText('avtomatik tuziladi');

  // 4 talaba: faqat ism — jamoa tanlanmaydi
  const names = ['Ali Valiyev', 'Bek', 'Gulnoza', 'Dilshod'];
  const students: Page[] = [];
  for (const [i, n] of names.entries()) {
    const p = await open(browser, undefined, i === 1);
    await expect(p.getByRole('heading', { name: 'Poygaga qo‘shiling' })).toBeVisible();
    await expect(p.locator('.race-team-btn')).toHaveCount(0);
    await p.getByLabel('Ismingiz').fill(n);
    await p.getByRole('button', { name: /Poygaga qo‘shilish/ }).click();
    await expect(p.locator('.race-lobby h2')).toContainText('Siz ro‘yxatdasiz');
    students.push(p);
  }
  await expect(students[0].locator('.race-joined li')).toHaveCount(4);
  await expect(teacher.locator('.race-host > .race-note')).toContainText('4 kishi qo‘shildi');
  expect(
    await students[1].evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  // boshlanadi — 4 kishi → 2 jamoa, 2 kishidan
  await teacher.getByRole('button', { name: 'Boshlash' }).click();
  await expect(teacher.locator('.race-lane')).toHaveCount(2);
  await expect(teacher.locator('.race-team-list')).toHaveCount(2);
  for (const list of await teacher.locator('.race-team-list ol').all())
    await expect(list.locator('li')).toHaveCount(2);
  const ali = students[0];
  await expect(ali.locator('.race-q-head')).toContainText('1 / 30');
  await expect(ali.locator('.race-myteam')).toContainText(/jamoa/);
  await expect(ali.locator('.race-lane.is-mine')).toHaveCount(1);
  await choose(ali, true);
  await expect(ali.locator('.race-fb')).toContainText(/To‘g‘ri! \+\d+ ball/);
  await expect
    .poll(async () =>
      (
        await teacher
          .locator('.race-car-pos')
          .evaluateAll((els) => els.map((e) => (e as HTMLElement).style.left))
      ).some((l) => !l.includes('* 0)')),
    )
    .toBe(true);

  // kech kelgan ham qo'shila oladi — darhol savol
  const late = await open(browser);
  await late.getByLabel('Ismingiz').fill('Kech qolgan');
  await late.getByRole('button', { name: /Poygaga qo‘shilish/ }).click();
  await expect(late.locator('.race-question')).toBeVisible();

  // o'qituvchi to'xtatadi — Ali jamoasi yutadi
  await teacher.getByRole('button', { name: 'To‘xtatish' }).click();
  await expect(ali.locator('.race-finish-card')).toContainText('yutdi!');
  await expect(ali.locator('.race-finish-card')).toContainText('jamoangiz g‘olib');
  await expect(teacher.locator('.race-lane.is-winner')).toHaveCount(1);
});

test('optional teams: the teacher picks «Optional» with 3 teams; students choose a team or «Mixed»', async ({
  browser,
}) => {
  const teacher = await open(browser, 'demo-teacher');
  teacher.on('dialog', (d) => d.accept());
  await teacher.getByRole('radio', { name: /Ixtiyoriy/ }).check();
  await teacher.getByLabel('Jamoalar soni').selectOption('3');
  await teacher.getByRole('button', { name: 'Yangi o‘yin' }).click();
  await expect(teacher.locator('.race-lane')).toHaveCount(3);
  // biri jamoani tanlaydi, ikkitasi — «🎲 Aralash»
  const ali = await open(browser);
  await ali.getByLabel('Ismingiz').fill('Ali');
  await expect(ali.locator('.race-team-btn')).toHaveCount(4);
  await ali.getByRole('button', { name: /Yashil jamoa/ }).click();
  await expect(ali.locator('.race-lobby h2')).toContainText('Yashil jamoa');
  const mixed: Page[] = [];
  for (const [i, n] of ['Bek', 'Gul'].entries()) {
    const p = await open(browser, undefined, i === 0);
    await p.getByLabel('Ismingiz').fill(n);
    await p.getByRole('button', { name: /Aralash/ }).click();
    await expect(p.locator('.race-lobby h2')).toContainText('Aralash');
    mixed.push(p);
  }
  expect(await mixed[0].evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
  // kutish xonasida jamoaga o'tish va qaytib aralashga
  await mixed[1].getByRole('button', { name: 'Ko‘k jamoaga o‘tish' }).click();
  await expect(mixed[1].locator('.race-lobby h2')).toContainText('Ko‘k jamoa');
  await mixed[1].getByRole('button', { name: /Aralashga o‘tish/ }).click();
  await expect(mixed[1].locator('.race-lobby h2')).toContainText('Aralash');
  await expect(teacher.locator('.race-team-list.is-mix li')).toHaveCount(2);
  await expect(teacher.locator('.race-host > .race-note')).toContainText('«Aralash»dagilar (2)');
  // boshlanadi — aralashdagilar bo'sh jamoalarga: har jamoada 1 kishi
  await teacher.getByRole('button', { name: 'Boshlash' }).click();
  await expect(teacher.locator('.race-team-list')).toHaveCount(3);
  for (const list of await teacher.locator('.race-team-list ol').all())
    await expect(list.locator('li')).toHaveCount(1);
  await expect(mixed[0].locator('.race-myteam')).toContainText(/Binafsha|Ko‘k/);
  await expect(ali.locator('.race-myteam')).toContainText('Yashil jamoa');
  // tozalash: keyingi sinovlar uchun aralash o'yin
  await teacher.getByRole('radio', { name: /🎲 Aralash/ }).check();
  await teacher.getByRole('button', { name: 'Yangi o‘yin' }).click();
  await expect(teacher.locator('.race-track.is-empty')).toBeVisible();
});

test('the teacher switches a waiting race between «Mixed» and «Optional»; students see it at once', async ({
  browser,
}) => {
  const teacher = await open(browser, 'demo-teacher');
  teacher.on('dialog', (d) => d.accept());
  await teacher.getByRole('radio', { name: /🎲 Aralash/ }).check();
  await teacher.getByRole('button', { name: 'Yangi o‘yin' }).click();
  const s = await open(browser);
  await s.getByLabel('Ismingiz').fill('Ali');
  await s.getByRole('button', { name: /Poygaga qo‘shilish/ }).click();
  await expect(s.locator('.race-lobby h2')).toContainText('Siz ro‘yxatdasiz');
  // kutish xonasidagi o'yin «Ixtiyoriy» bo'ladi — talaba jamoa tanlay oladi
  await teacher.getByRole('radio', { name: /Ixtiyoriy/ }).check();
  await expect(teacher.locator('.race-mode small')).toContainText('darhol qo‘llanadi');
  await expect(teacher.locator('.race-lane')).toHaveCount(2);
  await teacher.getByLabel('Jamoalar soni').selectOption('4');
  await expect(teacher.locator('.race-lane')).toHaveCount(4);
  await expect(s.locator('.race-lobby h2')).toContainText('Aralash');
  await s.getByRole('button', { name: 'To‘q sariq jamoaga o‘tish' }).click();
  await expect(s.locator('.race-lobby h2')).toContainText('To‘q sariq jamoa');
  // qaytadan «Aralash» — talaba yana faqat ro'yxatda
  await teacher.getByRole('radio', { name: /🎲 Aralash/ }).check();
  await expect(s.locator('.race-lobby h2')).toContainText('Siz ro‘yxatdasiz');
  await teacher.getByRole('button', { name: 'Yangi o‘yin' }).click();
});

test('the administrator replaces today’s live quiz with a race: it is announced and starts by itself at that time', async ({
  page,
  browser,
}) => {
  await page.route('**/api/platform?view=news', (route) => route.continue());
  await page.request.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  const live = (input: unknown) =>
    page.request.post('/api/platform', { data: { action: 'liveAdmin', input } });
  // jonli test: 45 daqiqadan keyin
  expect(
    (
      await live({
        op: 'import',
        questions: Array.from({ length: 5 }, (_, i) => ({
          t: `Poyga sinovi savoli ${i + 1}: qaysi javob to‘g‘ri?`,
          o: ['To‘g‘ri ' + i, 'Xato A' + i, 'Xato B' + i, 'Xato C' + i],
          c: 0,
          tp: 'm1',
        })),
      })
    ).ok(),
  ).toBe(true);
  const at = tashkent(Date.now() + 45 * 60000);
  const bankIds = (
    (await (await page.request.get('/api/platform?view=liveAdmin')).json()) as {
      bank: { id: string; t: string }[];
    }
  ).bank
    .filter((q) => q.t.startsWith('Poyga sinovi'))
    .map((q) => q.id);
  expect(
    (await live({ op: 'create', date: at.d, time: at.t, qsec: 15, note: '', ids: bankIds })).ok(),
  ).toBe(true);
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  await page.locator('.bo-card-btn').filter({ hasText: 'Jonli test' }).click();
  const row = page.locator('.bo-list li').filter({ hasText: at.t }).first();
  await expect(row).toContainText('Siz tuzgan o‘yin');
  page.once('dialog', (d) => d.accept());
  await row.getByRole('button', { name: /Poyga bilan almashtirish/ }).click();
  await expect(page.getByText(/Jonli test o‘rniga jamoaviy poyga qo‘yildi/)).toBeVisible();
  await expect(page.locator('.bo-list li').filter({ hasText: at.t })).toHaveCount(0);

  // e'lonlar: keyingi o'yin — poyga; talaba sahifasida boshlanish vaqti va teskari sanoq
  const news = await (await page.request.get('/api/platform?view=news')).json();
  expect(news.live).toMatchObject({ type: 'race' });
  const s = await open(browser, 'demo-student');
  await expect(s.locator('.race-plan')).toContainText(at.t);
  await expect(s.locator('.race-timer.is-soon')).toBeVisible();
  await s.getByLabel('Ismingiz').fill('Madina');
  await s.getByRole('button', { name: /Poygaga qo‘shilish/ }).click();
  await expect(s.locator('.race-lobby')).toContainText(`${at.t} da o‘zi boshlanadi`);
  // bosh sahifadagi «Eslatmalar»da ham poyga (agar bugun bo'lsa)
  if (at.d === tashkent(Date.now()).d) {
    await s.goto('/#home', { waitUntil: 'domcontentloaded' });
    await expect(s.locator('.home-banner')).toContainText('Jamoaviy poyga');
  }

  // tozalash: rejali poyga o'rniga oddiy o'yin (e'lonlarda poyga qolmasin)
  const t = await open(browser, 'demo-teacher');
  t.on('dialog', (d) => d.accept());
  await t.getByRole('button', { name: 'Yangi o‘yin' }).click();
  await expect(t.locator('.race-host > .race-note')).toContainText('Kutish xonasi');
  const after = await (await page.request.get('/api/platform?view=news')).json();
  expect(after.live?.type).not.toBe('race');
});
