import { readFileSync } from 'node:fs';
import { test, expect, type Locator, type Page } from '@playwright/test';
import { BASE, cms, cmsReset, cmsThemes, openStudio, overflow, person } from './studio-helper';

/* 🖌 10.3: dizayn konstruktori. Yangi dizayn nusxadan yaratiladi, ranglar/shrift/tugma/bo'limlar o'zgaradi,
   talaba o'zi tanlaydi va qaytadi; Premium, versiya, eksport/import va bayram rejasi. */
test.beforeEach(async ({ page }) => cmsReset(page.request));
test.afterEach(async ({ page }) => cmsReset(page.request));

const editor = (page: Page) => page.locator('.st-theme');
async function create(page: Page, name: string, from = 'Standart') {
  const studio = await openStudio(page, 'Yangi dizayn yaratish');
  await studio.getByRole('radio', { name: from, exact: true }).click();
  await studio.getByLabel('Yangi dizayn nomi').fill(name);
  await studio.getByRole('button', { name: 'Yaratish va tahrirlash' }).click();
  await expect(editor(page).getByRole('heading', { name })).toBeVisible();
  return editor(page);
}
const tab = (page: Page, name: string) =>
  editor(page)
    .getByRole('navigation', { name: 'Dizayn sozlamalari' })
    .getByRole('button', { name })
    .click();
const publish = async (page: Page) => {
  await editor(page).getByRole('button', { name: 'Nashr qilish' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(page.locator('.toast')).toContainText('nashr qilindi');
};
const look = (page: Page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    return {
      design: document.documentElement.dataset.design || '',
      skin: document.documentElement.dataset.skin || '',
      page: s.getPropertyValue('--page').trim().toLowerCase(),
    };
  });

test('a design is built from a copy, unreadable colours are refused, a student tries, applies and leaves it', async ({
  page,
}) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await cms(page.request, { op: 'mode', mode: 'all' });
  const form = await create(page, 'Bahor');
  const id = (await cmsThemes(page.request)).themes.find(
    (t) => t.name === 'Bahor' && t.status !== 'archived',
  )!.id;
  // rang: HEX kodi; o'qib bo'lmaydigan matn rangida nashr to'xtaydi
  const color = (name: string) => form.getByLabel(`${name}: HEX kodi`);
  await color('Asosiy matn').fill('#f4f4f4');
  await expect(form.locator('.st-warn')).toContainText('nashr qilinmaydi');
  await form.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(page.locator('.toast')).toContainText('o‘qilmaydigan ranglarni');
  await color('Asosiy matn').fill('#1d2b22');
  await color('Asosiy fon').fill('#eaf7ee');
  // jonli namuna yonida: hali saqlanmagan rang ham ko'rinadi (o'zbekcha harflar bilan)
  const frame = page.frameLocator('.st-theme-live iframe');
  await expect
    .poll(
      () =>
        frame
          .locator('html')
          .evaluate((e) => getComputedStyle(e).getPropertyValue('--page').trim().toLowerCase()),
      { timeout: 30000 },
    )
    .toBe('#eaf7ee');
  // qorong'i rejim alohida
  await form.getByRole('button', { name: 'Qorong‘i rejim' }).click();
  await color('Asosiy fon').fill('#0f1a14');
  // shrift, tugma, bo'limlar
  await tab(page, 'Shriftlar');
  await form.getByRole('radio', { name: 'Nunito' }).check();
  await expect(form.locator('.st-font-sample')).toContainText('O‘zbekiston, G‘ayrat, Shahar, Choy');
  await form.getByLabel('Qaysi yozuvlar').selectOption({ label: 'Oddiy matn' });
  await expect(form.locator('.st-fonts input:disabled').first()).toBeAttached();
  await tab(page, 'Tugma va kartochka');
  await form.getByRole('button', { name: 'Kapsula' }).click();
  await tab(page, 'Bo‘limlar');
  await form.getByRole('button', { name: 'Bo‘limlar tartibini o‘zgartirish' }).click();
  await form.getByRole('button', { name: 'Kurslar: yuqoriga' }).click();
  await form.getByRole('button', { name: /^Kitob.*yashirish|^Kutubxona.*yashirish/ }).click();
  await tab(page, 'Nomi va kimga');
  await form.getByRole('radio', { name: /Hamma/ }).check();
  await publish(page);

  // asl dizayn o'zgarmagan, talabaga majburan qo'yilmagan
  const student = await person(page, 'demo-student');
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.app-main h2').first()).toBeVisible();
  expect((await look(student)).design).toBe('');
  await student.goto('/#profile', { waitUntil: 'domcontentloaded' });
  const settings = student.locator('#dizaynlar');
  await settings.getByRole('radio', { name: /Bahor/ }).click();
  await settings.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  await expect.poll(async () => (await look(student)).page).toBe('#eaf7ee');
  // ko'rib chiqish hech narsa saqlamaydi
  expect((await (await student.request.get('/api/skin')).json()).design).toBeFalsy();
  await settings.getByRole('button', { name: 'Qo‘llash' }).click();
  await expect
    .poll(async () => (await (await student.request.get('/api/skin')).json()).design?.id)
    .toBe(id);
  // yangilanganda, qorong'i rejimda va boshqa qurilmada ham saqlanadi
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(async () => (await look(student)).design).toBe(id);
  await expect(student.locator('.cms-arranged')).toBeVisible();
  const order = await student
    .locator('[data-cms-block]')
    .evaluateAll((l) => l.map((x) => (x as HTMLElement).dataset.cmsBlock));
  // «Kurslar» «Ball»dan oldinga chiqdi, kutubxona yashirildi, majburiy bo'limlar joyida
  expect(order).toContain('today');
  expect(order).not.toContain('library');
  if (order.includes('points'))
    expect(order.indexOf('courses')).toBeLessThan(order.indexOf('points'));
  // shrift va tugma shakli saytning o'zida ham qo'llangan
  const css = (l: Locator, prop: 'fontFamily' | 'borderTopLeftRadius') =>
    l.evaluate((e, k) => getComputedStyle(e)[k], prop);
  expect(await css(student.locator('.app-main h1, .app-main h2').first(), 'fontFamily')).toContain(
    'Nunito',
  );
  expect(await overflow(student)).toBeLessThanOrEqual(0);
  // tugma — Profilda: bosh sahifadagi yagona tugma («Yoqish») faqat bildirishnomani qo'llaydigan brauzerda chiqadi
  await student.goto('/#profile', { waitUntil: 'domcontentloaded' });
  const button = student
    .locator('.app-main')
    .getByRole('button', { name: 'Saqlash', exact: true })
    .first();
  await expect(button).toBeVisible();
  expect(parseFloat(await css(button, 'borderTopLeftRadius'))).toBeGreaterThan(18);
  expect(await overflow(student)).toBeLessThanOrEqual(0);
  const phone = await person(page, 'demo-student', true);
  await phone.addInitScript(() => localStorage.setItem('sq-theme', 'dark'));
  await phone.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect.poll(async () => (await look(phone)).design).toBe(id);
  await expect(phone.locator('html')).toHaveClass(/dark/);
  await expect.poll(async () => (await look(phone)).page).toBe('#0f1a14');
  expect(await overflow(phone)).toBeLessThanOrEqual(0);
  // darslar dizayndan mustaqil ochiladi
  await student.goto('/#lesson/m1', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.reader-counter')).toHaveText('1 / 18');
  // vaqtincha o'chirish: standartga qaytadi, tanlov esda qoladi
  const t = (await cmsThemes(page.request)).themes.find((x) => x.id === id)!;
  await cms(page.request, { op: 'theme.status', id, v: t.v, status: 'off' });
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.app-main h2').first()).toBeVisible();
  await expect.poll(async () => (await look(student)).design).toBe('');
  const off = (await cmsThemes(page.request)).themes.find((x) => x.id === id)!;
  await cms(page.request, { op: 'theme.status', id, v: off.v, status: 'published' });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(async () => (await look(student)).design).toBe(id);
  // standartga o'zi qaytadi
  await student.goto('/#profile', { waitUntil: 'domcontentloaded' });
  await settings.getByRole('button', { name: 'Asl dizaynga qaytish' }).click();
  await expect.poll(async () => (await look(student)).design).toBe('');
  await student.context().close();
  await phone.context().close();
});

test('versions are restored, a design is exported and comes back only as a draft', async ({
  page,
}, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1100, height: 900 });
  const form = await create(page, 'Kuzgi', 'Daftar');
  await publish(page);
  const color = form.getByLabel('Asosiy fon: HEX kodi');
  const first = await color.inputValue();
  await color.fill('#f7efe0');
  await publish(page);
  await tab(page, 'Versiyalar');
  await expect(form.locator('.st-versions li')).toHaveCount(2);
  await form.locator('.st-versions li').nth(1).getByRole('button', { name: 'Tiklash' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tiklash' }).click();
  await expect(page.locator('.toast')).toContainText('1-versiya tiklandi');
  await expect(form.locator('.st-versions li')).toHaveCount(3);
  await tab(page, 'Ranglar');
  await expect(color).toHaveValue(first);
  // saqlanmagan o'zgarish bilan chiqish
  await color.fill('#ffffff');
  await form.getByRole('button', { name: 'Dizaynlar', exact: true }).click();
  await page
    .getByRole('dialog', { name: /Saqlanmagan o‘zgarishlar/ })
    .getByRole('button', { name: 'Saqlamasdan chiqish' })
    .click();
  // eksport
  const card = page.locator('.st-designs li').filter({ hasText: 'Kuzgi' });
  const wait = page.waitForEvent('download');
  await card.getByRole('button', { name: 'Eksport' }).click();
  const file = info.outputPath('kuzgi.json');
  await (await wait).saveAs(file);
  const pack = JSON.parse(readFileSync(file, 'utf8'));
  expect(pack).toMatchObject({ kind: 'unistay-dizayn' });
  expect(JSON.stringify(pack)).not.toMatch(/demo-admin|<script|javascript:/i);
  // import: qoralama bo'lib ochiladi, saytga o'zi chiqmaydi
  const studio = await openStudio(page, 'Yangi dizayn yaratish');
  await studio.locator('input[type=file]').setInputFiles(file);
  await expect(page.locator('.toast')).toContainText('qoralama bo‘lib qo‘shildi');
  await expect(editor(page).locator('.st-badge').first()).toHaveText('Qoralama');
  const all = (await cmsThemes(page.request)).themes.filter(
    (t) => /Kuzgi/.test(t.name) && t.status !== 'archived',
  );
  expect(all.map((t) => t.status).sort()).toEqual(['draft', 'published']);
  // buzilgan yoki kodli paket rad etiladi
  for (const bad of [{ kind: 'boshqa' }, { ...pack, js: 'alert(1)' }]) {
    const r = await page.request.post('/api/cms', {
      data: { op: 'theme.import', pack: bad },
      headers: { origin: BASE },
    });
    expect(r.status()).toBe(400);
  }
});

test('Premium design: closed without a subscription, returns to standard when it ends, chosen again after renewal', async ({
  page,
}) => {
  test.setTimeout(120000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  const made = await cms<{ theme: { id: string; v: number } }>(page.request, {
    op: 'theme.create',
    from: 'daftar',
    name: 'Oltin',
    desc: '',
  });
  const saved = await cms<{ theme: { id: string; v: number } }>(page.request, {
    op: 'theme.save',
    id: made.theme.id,
    v: made.theme.v,
    access: { mode: 'premium' },
  });
  const id = made.theme.id;
  await cms(page.request, { op: 'theme.publish', id, v: saved.theme.v });
  const student = await person(page, 'demo-student');
  const me = (await (await student.request.get('/api/platform')).json()).user;
  const premium = async (op: 'grant' | 'revoke') => {
    const r = await page.request.post('/api/platform', {
      data: {
        action: 'premiumAdmin',
        input: { op, uid: me.id, ...(op === 'grant' ? { name: me.name, days: 30 } : {}) },
      },
    });
    expect(r.ok(), await r.text()).toBe(true);
  };
  const put = () => student.request.put('/api/skin', { data: { skin: id } });
  try {
    await premium('revoke');
    expect((await put()).status()).toBe(403);
    await premium('grant');
    await student.goto('/#profile', { waitUntil: 'domcontentloaded' });
    const settings = student.locator('#dizaynlar');
    await settings.getByRole('radio', { name: /Oltin/ }).click();
    await settings.getByRole('button', { name: 'Qo‘llash' }).click();
    await expect.poll(async () => (await look(student)).design).toBe(id);
    // obuna tugadi: standart, xatosiz; tanlov esda
    await premium('revoke');
    await student.goto('/#home', { waitUntil: 'domcontentloaded' });
    await student.reload({ waitUntil: 'domcontentloaded' });
    await expect(student.locator('.app-main h2').first()).toBeVisible();
    expect(await look(student)).toMatchObject({ design: '', skin: '' });
    // yangilandi: qayta yoqish taklif qilinadi
    await premium('grant');
    await student.goto('/#profile', { waitUntil: 'domcontentloaded' });
    await student.reload({ waitUntil: 'domcontentloaded' });
    await expect(settings.locator('.skin-renew')).toContainText('Oltin');
  } finally {
    await student.request.put('/api/skin', { data: { skin: 'asl' } });
    await premium('revoke');
  }
  await student.context().close();
});

test('a holiday look comes by schedule, can be switched off, and the previous design returns', async ({
  page,
}) => {
  test.setTimeout(120000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  const made = await cms<{ theme: { id: string; v: number } }>(page.request, {
    op: 'theme.create',
    from: 'asl',
    name: 'Navro‘z',
    desc: '',
  });
  const id = made.theme.id;
  await cms(page.request, { op: 'theme.publish', id, v: made.theme.v });
  const student = await person(page, 'demo-student');
  await student.request.put('/api/skin', { data: { skin: 'asl' } });
  const studio = await openStudio(page, 'Rejalashtirilgan o‘zgarishlar');
  await studio.getByRole('button', { name: 'Yangi reja' }).click();
  const form = page.getByRole('dialog', { name: 'Yangi reja' });
  await form.getByLabel('Nomi', { exact: true }).fill('Navro‘z bayrami');
  await form.getByRole('combobox', { name: /^Dizayn/ }).selectOption({ label: 'Navro‘z' });
  // muddat boshlangan: bir soat oldin (Toshkent vaqti)
  const local = (ms: number) => new Date(ms + 5 * 3600_000).toISOString().slice(0, 16);
  await form.getByLabel(/^Boshlanishi/).fill(local(Date.now() - 3600_000));
  await form.getByRole('radio', { name: /^Vaqtincha standart/ }).check();
  await form.getByLabel('Banner matni (O‘zbekcha)').fill('Navro‘z muborak!');
  await form.getByRole('button', { name: 'Saqlash' }).click();
  await expect(form).toBeHidden();
  await expect(studio.locator('.st-plan')).toContainText('Navro‘z bayrami');
  await student.goto('/#home', { waitUntil: 'domcontentloaded' });
  await expect(student.locator('.cms-season')).toContainText('Navro‘z muborak!');
  await expect.poll(async () => (await look(student)).design).toBe(id);
  // o'zi o'chiradi — oldingi dizayni qaytadi, qayta yoqa oladi
  await student.getByRole('button', { name: 'Odatdagi ko‘rinish' }).click();
  await expect.poll(async () => (await look(student)).design).toBe('');
  await student.getByRole('button', { name: 'Bayram ko‘rinishini yoqish' }).click();
  await expect.poll(async () => (await look(student)).design).toBe(id);
  // bayram paytida o'zi dizayn tanlasa — tanlovi ustun, bayram ko'rinishi majburlanmaydi
  await student.request.put('/api/skin', { data: { skin: 'asl' } });
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.cms-season')).toBeVisible();
  await expect.poll(async () => (await look(student)).design).toBe('');
  // ustma-ust reja ogohlantiradi
  const twin = await cms<{ overlaps?: unknown[] }>(page.request, {
    op: 'plan.save',
    v: 0,
    title: 'Ikkinchi',
    design: id,
    start: Date.now(),
    end: Date.now() + 3600_000,
    audience: 'all',
    mode: 'offer',
    banner: { uz: 'Ikkinchi' },
    art: null,
    on: true,
    overlapOk: false,
  });
  expect(twin.overlaps?.length).toBe(1);
  // bayram tugadi (reja o'chirildi): banner yo'q, oldingi dizayn, shaxsiy tanlov joyida
  await studio.getByRole('button', { name: 'O‘chirib turish' }).click();
  await expect(studio.locator('.st-plan .st-badge')).toContainText(/chirilgan/);
  await student.reload({ waitUntil: 'domcontentloaded' });
  await expect(student.locator('.app-main h2').first()).toBeVisible();
  await expect(student.locator('.cms-season')).toHaveCount(0);
  expect(await look(student)).toMatchObject({ design: '', skin: '' });
  await student.context().close();
});

test('an untouched copy looks like its original: text sizes, spacing and colours stay the same', async ({
  page,
}) => {
  test.setTimeout(150000);
  await cms(page.request, { op: 'mode', mode: 'all' });
  const skins = (data: Record<string, string>) =>
    page.request.post('/api/skin', { data, headers: { origin: BASE } });
  await skins({ mode: 'all', access: 'all', default: 'asl' });
  type Box = Record<string, { size: number; color: string; own: string }>;
  const read = async (p: Page, skin: string): Promise<Box> => {
    expect((await p.request.put('/api/skin', { data: { skin } })).ok()).toBe(true);
    await p.goto('about:blank');
    // obuna kartasi alohida so'rov bilan keyin chiqadi — javobini kutmasdan o'lchansa, qatorlar soni farq qiladi
    const premium = p.waitForResponse((r) => r.url().includes('view=premium'));
    await p.goto('/#home', { waitUntil: 'domcontentloaded' });
    await premium;
    await expect(p.locator('.app-main h1').first()).toBeVisible();
    await expect(p.locator('.app-main h2').first()).toBeVisible();
    await expect
      .poll(async () => (await look(p)).design || (await look(p)).skin || 'asl')
      .toBe(skin);
    await p.evaluate(() => document.fonts.ready);
    // sahifa to'liq yig'ilgan: ketma-ket ikki o'lchov bir xil
    let last: Box = {};
    await expect
      .poll(async () => {
        const before = JSON.stringify(last);
        last = await measure(p);
        return JSON.stringify(last) === before;
      })
      .toBe(true);
    return last;
  };
  const measure = (p: Page): Promise<Box> =>
    p.evaluate(() => {
      const out: Box = {};
      type Box = Record<string, { size: number; color: string; own: string }>;
      for (const q of ['.app-main h1', '.app-main h2', '.sidebar nav a', '.app-main p', 'dd', 'li'])
        document.querySelectorAll<HTMLElement>(q).forEach((e, i) => {
          const s = getComputedStyle(e);
          if (e.offsetWidth)
            out[`${q}:${i}`] = {
              size: parseFloat(s.fontSize),
              color: s.color,
              own: e.textContent!.trim().slice(0, 30),
            };
        });
      return out;
    });
  try {
    for (const base of ['asl', 'daftar']) {
      const made = await cms<{ theme: { id: string; v: number; spec: unknown } }>(page.request, {
        op: 'theme.create',
        from: base,
        name: 'Nusxa ' + base,
      });
      const saved = await cms<typeof made>(page.request, {
        op: 'theme.save',
        id: made.theme.id,
        v: made.theme.v,
        spec: made.theme.spec,
        access: { mode: 'all' },
      });
      await cms(page.request, { op: 'theme.publish', id: saved.theme.id, v: saved.theme.v });
      for (const phone of [false, true]) {
        const p = await person(page, 'demo-student', phone);
        const was = await read(p, base),
          now = await read(p, made.theme.id);
        const moved = Object.keys(was)
          .filter((k) => !now[k] || Math.abs(now[k].size - was[k].size) > 1.05)
          .map((k) => `${k} «${was[k].own}»: ${was[k].size} → ${now[k]?.size}`);
        expect(moved, `${base}, ${phone ? 'telefon' : 'kompyuter'}`).toEqual([]);
        expect(now['.app-main h1:0'].color).toBe(was['.app-main h1:0'].color);
        expect(await overflow(p)).toBeLessThanOrEqual(0);
        await p.context().close();
      }
    }
  } finally {
    const p = await person(page, 'demo-student');
    await p.request.put('/api/skin', { data: { skin: 'asl' } });
    await p.context().close();
    await skins({ mode: 'off', access: 'premium', default: 'asl' });
  }
});
