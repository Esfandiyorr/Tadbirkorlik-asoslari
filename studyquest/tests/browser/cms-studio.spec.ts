import { test, expect } from '@playwright/test';
import { cms, cmsReset, cmsState, openStudio, overflow, person } from './studio-helper';

/* 🎨 10.1: «Dizayn va kontent» studiyasi — asosiy ekran, matnlar, rasmlar, muqovalar, tarix, tiklash, vakolat. */
const PARTS = [
  'Sayt matnlari',
  'Rasmlar kutubxonasi',
  'Logotip va brend',
  'Kurs muqovalari',
  'Sahifalarni tahrirlash',
  'Dizaynlar kutubxonasi',
  'Yangi dizayn yaratish',
  'Qoralamalar',
  'Rejalashtirilgan o‘zgarishlar',
  'O‘zgarishlar tarixi',
  'Tiklash va zaxira',
];
test.beforeEach(async ({ page }) => cmsReset(page.request));
test.afterEach(async ({ page }) => cmsReset(page.request));

test('the first screen shows four actions; every section opens on a computer and a phone', async ({
  page,
}) => {
  test.setTimeout(120000);
  for (const phone of [false, true]) {
    const p = await person(page, 'demo-admin', phone);
    const errors: string[] = [];
    p.on('pageerror', (e) => errors.push(e.message));
    // administratorning birinchi sahifasi o'zgarmagan
    await p.goto('/#admin', { waitUntil: 'domcontentloaded' });
    await expect(p.getByRole('button', { name: 'Vazifa qo‘shish' })).toBeVisible();
    await p.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
    await p.locator('.bo-card-btn').filter({ hasText: 'Dizayn va kontent' }).click();
    const main = p.locator('.st-main li b');
    await expect(main).toHaveText([
      'Matnni o‘zgartirish',
      'Rasmni almashtirish',
      'Saytni tahrirlash',
      'Dizaynlarim',
    ]);
    await expect(p.locator('.st-parts')).toBeHidden();
    await p.getByText('Studiyaning hamma bo‘limlari').click();
    await expect(p.locator('.st-parts b')).toHaveText(PARTS);
    await p.locator('.st-parts button').first().click();
    for (const part of PARTS) {
      await p.locator('.st-head select').selectOption({ label: part });
      await expect(p.locator('.st-head h3')).toHaveText(part);
      await expect(p.locator('.studio .skeleton')).toHaveCount(0);
      expect(await overflow(p), part).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
    await p.context().close();
  }
});

test('texts: search, change one place, previous version, default, history — nothing gets lost', async ({
  page,
}) => {
  test.setTimeout(120000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  const student = await person(page, 'demo-student');
  const label = student.locator('.sidebar a[href="#library"]');
  const shows = async (text: string) => {
    await student.goto('/#home', { waitUntil: 'domcontentloaded' });
    await student.reload({ waitUntil: 'domcontentloaded' });
    await expect(label).toHaveText(text);
  };
  const studio = await openStudio(page, 'Sayt matnlari');
  await studio.getByLabel('Matn qidirish').fill('kutubxona');
  // qayerda nechta uchrashi oldindan ko'rinadi
  await expect(studio.getByRole('status').first()).toContainText(/\d+ ta yozuv: .+ — \d/);
  await studio
    .getByRole('combobox', { name: 'Sahifa', exact: true })
    .selectOption({ label: 'Menyular va navigatsiya' });
  // bir xil ikki yozuv qayerda turgani bilan farqlanadi
  await expect(studio.locator('.st-row').filter({ hasText: 'Pastki menyu (telefon)' })).toHaveCount(
    1,
  );
  const row = studio.locator('.st-row').filter({ hasText: 'Asosiy menyu (kompyuter)' });
  const edit = page.getByRole('dialog', { name: 'Matnni o‘zgartirish' });
  const change = async (v: string) => {
    await row.click();
    await edit.locator('textarea').fill(v);
    await edit.getByRole('button', { name: 'Nashr qilish' }).click();
    await expect(edit).toBeHidden();
  };
  await change('Kitoblar javoni');
  await shows('Kitoblar javoni');
  await change('Kitob olami');
  await shows('Kitob olami');
  // oldingi versiya
  await row.click();
  await edit.getByRole('button', { name: 'Oldingi versiyalar' }).click();
  const past = page.getByRole('dialog', { name: 'Oldingi versiyalar' });
  await expect(past.locator('li').first()).toContainText('Kitob olami');
  await past.getByRole('button', { name: 'Oldingi versiyani tiklash' }).click();
  await expect(past).toBeHidden();
  await shows('Kitoblar javoni');
  // standart holat — alohida tugma
  await row.click();
  await edit.getByRole('button', { name: 'Standartga qaytarish' }).click();
  await page
    .getByRole('dialog', { name: 'Standartga qaytarish' })
    .getByRole('button', { name: 'Standartga qaytarish' })
    .click();
  await shows('Kutubxona');
  // tarixda to'rttala o'zgarish turibdi; standartdan keyin ham avvalgisini qaytarish mumkin
  await studio.locator('.st-head select').selectOption({ label: 'O‘zgarishlar tarixi' });
  await expect(studio).toContainText('Kitob olami');
  await student.context().close();
});

test('course cover: upload with crop, phone and computer preview, only this place changes, then the original returns', async ({
  page,
}) => {
  test.setTimeout(120000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  const student = await person(page, 'demo-student');
  const studio = await openStudio(page, 'Kurs muqovalari');
  const cell = studio.locator('.st-grid button').filter({ hasText: /^1\./ }).first();
  await cell.click();
  const image = page.getByRole('dialog').last();
  await expect(image).toContainText('tavsiya:');
  await image.locator('input[type=file]').setInputFiles('public/skins/daftar/cover-team.webp');
  await expect(image.locator('.st-crop-frame')).toBeVisible();
  await expect(image.locator('.st-shots figure')).toHaveCount(2);
  await image.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(image).toBeHidden();
  await expect(cell).toContainText('Almashtirilgan');
  await student.goto('/#course/tad-asoslari', { waitUntil: 'domcontentloaded' });
  const covers = student.locator('.lesson-card .topic-art');
  await expect(covers.first()).toHaveClass(/has-photo/);
  await expect(covers.first().locator('.topic-art-photo img')).toHaveAttribute(
    'src',
    /\/api\/site\/img\//,
  );
  // qolgan mavzular o'z chizilgan muqovasida
  await expect(student.locator('.lesson-card .topic-art-scene img')).toHaveCount(14);
  // kutubxonada qayerda turgani ko'rinadi; ishlatilayotgan rasm o'chirilmaydi
  await studio.locator('.st-head select').selectOption({ label: 'Rasmlar kutubxonasi' });
  const media = (await (await page.request.get('/api/cms?view=media')).json()).items[0];
  expect(media.uses.length).toBeGreaterThan(0);
  const drop = await page.request.post('/api/cms', {
    data: { op: 'media.delete', id: media.id, v: media.v },
  });
  expect(drop.ok()).toBe(false);
  // asl rasm
  await studio.locator('.st-head select').selectOption({ label: 'Kurs muqovalari' });
  await cell.click();
  await image.getByRole('button', { name: 'Asl rasmni tiklash' }).click();
  await page
    .getByRole('dialog', { name: 'Standartga qaytarish' })
    .getByRole('button', { name: 'Standartga qaytarish' })
    .click();
  await expect(cell).not.toContainText('Almashtirilgan');
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.lesson-card .topic-art-scene img').first()).toHaveAttribute(
    'src',
    '/covers/m1.svg',
  );
  await student.context().close();
});

test('closed trial: published changes stay with the staff until the chief administrator opens them; the safe view always works', async ({
  page,
}) => {
  const ref = { kind: 'text', key: 'menu.library.label', lang: 'uz', design: '*' };
  const { saved } = await cms<{ saved: string[] }>(page.request, {
    op: 'draft',
    items: [{ ...ref, value: 'Sinov javoni', expect: 0 }],
  });
  const d = (await cmsState(page.request)).drafts[0];
  await cms(page.request, { op: 'publish', ids: [{ id: saved[0], v: d.v, base: 0 }] });
  const student = await person(page, 'demo-student');
  const open = async (path = '/#home') => {
    await student.goto('about:blank');
    await student.goto(path, { waitUntil: 'domcontentloaded' });
    return expect(student.locator('.sidebar a[href="#library"]'));
  };
  await (await open()).toHaveText('Kutubxona');
  await page.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('.sidebar a[href="#library"]')).toHaveText('Sinov javoni');
  // bosh administrator ochadi
  const studio = await openStudio(page, 'Tiklash va zaxira');
  await studio
    .locator('.st-modes li')
    .filter({ hasText: 'Hammaga ochiq' })
    .getByRole('button', { name: 'Shunga o‘tkazish' })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Ha, o‘tkazish' }).click();
  await expect.poll(async () => (await cmsState(page.request)).cfg.mode).toBe('all');
  await (await open()).toHaveText('Sinov javoni');
  // xavfsiz ko'rinish: havolaning o'zi bilan ham standart holat ochiladi
  await (await open('/?xavfsiz=1#home')).toHaveText('Kutubxona');
  // shu oynada saqlanadi, chiqish esa bitta tugma
  await (await open()).toHaveText('Kutubxona');
  await student.getByRole('button', { name: 'Odatdagi ko‘rinish' }).click();
  await expect(student.locator('.sidebar a[href="#library"]')).toHaveText('Sinov javoni');
  await expect(student.getByRole('button', { name: 'Odatdagi ko‘rinish' })).toHaveCount(0);

  // buzilgan nashr (server tekshiruvidan o'tmaydigan qiymat sun'iy yuboriladi) sahifani yiqitadi — sayt o'zi
  // standart ko'rinishda qayta ochiladi, o'quvchi ishlayveradi
  let broken = true;
  await student.route('**/api/site/cms', async (route) => {
    const r = await route.fetch();
    const v = await r.json();
    if (broken) v.layers['*'].texts.uz['menu.library.label'] = { buzilgan: true };
    await route.fulfill({ response: r, json: v });
  });
  await (await open()).toHaveText('Kutubxona');
  await expect(student.getByText('Standart ko‘rinish yoqilgan')).toBeVisible();
  await expect(student.getByText('Nimadir xato ketdi')).toHaveCount(0);
  await student.locator('.sidebar a[href="#courses"]').click();
  await expect(student.getByRole('heading', { level: 1 })).toBeVisible();
  // administrator tuzatgach — odatdagi ko'rinishga qaytiladi (qurilmadagi buzilgan nusxa qolmagan)
  broken = false;
  await student.getByRole('button', { name: 'Odatdagi ko‘rinish' }).click();
  await expect(student.locator('.sidebar a[href="#library"]')).toHaveText('Sinov javoni');
  await student.context().close();
});

test('Arena o‘yini muqovasi: almashtirilsa Arenada darhol ko‘rinadi, asl rasm qaytadi', async ({
  page,
}) => {
  test.setTimeout(120000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  const arena = (mode: string) =>
    page.request.post('/api/learn', { data: { part: 'arena', mode } });
  expect((await arena('all')).ok()).toBe(true);
  const student = await person(page, 'demo-student');
  try {
    const cover = student.locator('.ar-game.g-race .ar-cover-img');
    const open = async (src: RegExp) => {
      await expect(async () => {
        await student.goto('/?t=' + Date.now() + '#arena', { waitUntil: 'domcontentloaded' });
        await expect(cover).toHaveAttribute('src', src, { timeout: 4000 });
      }).toPass({ timeout: 30000 });
      await expect
        .poll(() => cover.evaluate((x) => (x as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
    };
    await open(/\/arena\/jamoaviy-poyga\.webp/);
    const studio = await openStudio(page, 'Logotip va brend');
    const cell = studio.locator('.st-grid button').filter({ hasText: 'Jamoaviy poyga' });
    await cell.click();
    const image = page.getByRole('dialog').last();
    await image.locator('input[type=file]').setInputFiles('public/skins/daftar/cover-team.webp');
    await image.getByRole('button', { name: 'Nashr qilish' }).click();
    await expect(cell).toContainText('Almashtirilgan');
    await open(/\/api\/site\/img\//);
    await cell.click();
    await image.getByRole('button', { name: 'Asl rasmni tiklash' }).click();
    await page
      .getByRole('dialog', { name: 'Standartga qaytarish' })
      .getByRole('button', { name: 'Standartga qaytarish' })
      .click();
    await expect(cell).not.toContainText('Almashtirilgan');
    await open(/\/arena\/jamoaviy-poyga\.webp/);
  } finally {
    await arena('off');
    await student.context().close();
  }
});
