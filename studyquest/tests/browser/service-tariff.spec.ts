import { expect, test, type Page } from '@playwright/test';

/* 🧮 14: tarif → hisob → bitta tasdiq oynasi → bitta buyurtma; qo'shimcha xarajat va yangi muddat faqat rozilik
   bilan; ijrochi sahifasi va namunaga ruxsat. Hamma narx sinov uchun o'ylab topilgan. */
const as = async (page: Page, id: string) => {
  const r = await page.request.post('/api/auth/demo', { data: { id } });
  expect(r.ok()).toBe(true);
};
const svc = async (page: Page, scope: string, input: Record<string, unknown>) => {
  const r = await page.request.post('/api/services', { data: { scope, input } });
  const v = await r.json();
  expect(r.ok(), JSON.stringify(v)).toBe(true);
  return v;
};
const KIND = 'taqdimot';

test('tarif, tasdiq oynasi, bitta buyurtma, qo‘shimcha xarajat, muddat va namuna ruxsati', async ({
  page,
  browser,
}) => {
  test.setTimeout(170_000);
  page.setDefaultTimeout(20_000);
  await as(page, 'demo-admin');
  await svc(page, 'admin', { op: 'show', shown: true });
  await svc(page, 'admin', { op: 'launch', open: true });
  const baseURL = test.info().project.use.baseURL;
  const student = await (await browser.newContext({ baseURL })).newPage();
  const worker = await (await browser.newContext({ baseURL })).newPage();
  student.setDefaultTimeout(20_000);
  worker.setDefaultTimeout(20_000);
  await as(student, 'demo-student');
  await as(worker, 'demo-teacher');
  const staff = await (await page.request.get('/api/admin/staff')).json();
  const person = staff.people.find((p: { id: string }) => p.id === 'demo-teacher');
  const duties = (list: string[], v: number) =>
    page.request.post('/api/admin/staff', {
      data: { op: 'duties', uid: 'demo-teacher', duties: list, v },
    });
  expect((await duties(['executor'], person.v)).ok()).toBe(true);
  try {
    // 🗂 administrator tarif kiritadi: 10 000 × slayd, ustiga «Izohlar» 2 000 har slaydga
    await page.goto('/#admin/services', { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: /Katalog/ }).click();
    await page.getByRole('button', { name: 'Tahrirlash: Taqdimot' }).click();
    const sheet = page.getByRole('dialog', { name: 'Xizmatni tahrirlash' });
    await sheet.getByRole('checkbox', { name: /Hajmga qarab/ }).check();
    await sheet.getByRole('button', { name: 'Saqlash' }).click();
    await expect(sheet.getByRole('alert')).toContainText('bir birlik narxini yozing');
    await sheet.getByLabel(/^Birlik/).selectOption('slayd');
    await sheet.getByLabel('Bir birlik narxi (so‘m)').fill('10000');
    await sheet.getByLabel('Eng kam hajm', { exact: true }).fill('5');
    await sheet.getByLabel('Eng ko‘p hajm').fill('40');
    await sheet.getByLabel(/Ish kunlari/).fill('3');
    await sheet.getByRole('button', { name: 'Qo‘shimcha qo‘shish' }).click();
    await sheet.getByLabel('Qo‘shimcha 1: nomi').fill('Izohlar');
    await sheet.getByLabel('Qo‘shimcha 1: narxi').fill('2000');
    await sheet.getByRole('checkbox', { name: /har birlikka/ }).check();
    // 5 × 10 000 = 50 000; hamma qo'shimcha bilan 60 000
    await expect(sheet.locator('.st-try')).toContainText('50 000 so‘m');
    await expect(sheet.locator('.st-try')).toContainText('60 000 so‘m');
    await sheet.getByRole('checkbox', { name: /Tarifni tasdiqlayman/ }).check();
    await sheet.getByRole('button', { name: 'Saqlash' }).click();
    await expect(sheet).toHaveCount(0);

    // 🧮 buyurtmachi: 8 slayd + izohlar = 96 000
    await student.goto('/#services', { waitUntil: 'domcontentloaded' });
    const card = student.locator('#xizmat-' + KIND);
    await expect(card).toContainText('10 000 so‘m / slayd');
    await card.click();
    const form = student.getByRole('dialog', { name: /Taqdimot/ });
    await form.getByLabel(/^Hajm/).fill('8');
    await form.getByRole('checkbox', { name: /Izohlar/ }).check();
    await expect(form.locator('.sq-sum')).toContainText('96 000 so‘m');
    await form.getByLabel('Mavzu yoki ish nomi').fill('Kafe taqdimoti');
    await form.getByLabel(/Nima kerak/).fill('Kafe uchun sakkiz slaydli taqdimot kerak');
    await form.getByRole('button', { name: 'Hisobni ko‘rish' }).click();
    const sure = student.getByRole('dialog', { name: 'Buyurtmani tekshiring' });
    for (const t of ['Nima olaman?', 'Qachon tayyor?', 'Jami', '96 000 so‘m'])
      await expect(sure).toContainText(t);
    await sure.getByRole('button', { name: 'Tasdiqlab buyurtma berish' }).dblclick();
    await expect(student).toHaveURL(/#services\/mine$/);
    const order = student.locator('.svc-order').filter({ hasText: 'Kafe taqdimoti' });
    await expect(order).toHaveCount(1);
    await order.getByText('Buyurtma tafsilotlari').click();
    await expect(order.locator('.sd-copy')).toContainText('96 000 so‘m');

    // ➕ qo'shimcha xarajat: rozi bo'lguncha jami o'zgarmaydi
    const mine = await (await student.request.get('/api/services')).json();
    const o = mine.orders.find((x: { title: string }) => x.title === 'Kafe taqdimoti');
    await page.goto(`/#ishlar/buyurtma/${o.uk}/${o.id}`, { waitUntil: 'domcontentloaded' });
    const desk = page.getByRole('region', { name: 'Buyurtma boshqaruvi' });
    await expect(desk).toContainText('Kelishilgan narx: 96 000 so‘m');
    await desk.getByLabel(/Ijrochi/).selectOption('demo-teacher');
    await expect(page.getByText('Ijrochi biriktirildi.')).toBeVisible();
    await desk.getByRole('button', { name: /Qo‘shimcha xarajat so‘rash/ }).click();
    await desk.getByLabel('Summa (so‘m)', { exact: true }).fill('14000');
    await desk.getByLabel('Nima uchun').fill('Yana bitta slayd va grafik');
    await desk.getByRole('button', { name: 'Buyurtmachiga yuborish' }).click();
    await expect(desk).toContainText('rozilik kutmoqda');
    await student.reload({ waitUntil: 'domcontentloaded' });
    await expect(order.locator('.os-price')).toContainText('+14 000 so‘m');
    await expect(order.locator('.os-price')).toContainText('110 000 so‘m');
    await order.getByRole('button', { name: 'Roziman' }).click();
    await expect(order.locator('.os-price')).toHaveCount(0);

    // 📅 ijrochi yangi muddat so'raydi, buyurtmachi rozi bo'ladi; ijrochi narxni ko'rmaydi
    await worker.goto('/#ishlar/buyurtma', { waitUntil: 'domcontentloaded' });
    await worker.getByRole('button', { name: /Kafe taqdimoti/ }).click();
    const job = worker.locator('.wo');
    await expect(job).not.toContainText('110 000');
    await job.getByRole('button', { name: 'Yangi muddat so‘rash' }).click();
    const later = new Date(Date.now() + 20 * 86400_000).toISOString().slice(0, 10);
    await job.getByLabel('Yangi muddat').fill(later);
    await job.getByLabel('Sababi').fill('Rasm manbalari kechikdi');
    await job.getByRole('button', { name: 'So‘rash', exact: true }).click();
    await expect(job).toContainText('javobini kutmoqda');
    await student.reload({ waitUntil: 'domcontentloaded' });
    await expect(order.locator('.os-price')).toContainText('Rasm manbalari kechikdi');
    await order.getByRole('button', { name: 'Roziman' }).click();
    await expect(order.locator('.os-price')).toHaveCount(0);
    const now = await (await student.request.get('/api/services')).json();
    expect(now.orders.find((x: { id: string }) => x.id === o.id)).toMatchObject({
      total: 110000,
      ready: later,
      deal: { total: 110000, ready: later },
    });

    // 🧑‍🔧 ijrochi sahifasi: administrator ochmaguncha hech kimga ko'rinmaydi
    await worker.goto('/#ishlar/buyurtma', { waitUntil: 'domcontentloaded' });
    await worker.getByRole('tab', { name: 'Mening sahifam' }).click();
    await worker.getByLabel('Ko‘rinadigan ism').fill('Taqdimot ustasi');
    await worker.getByRole('checkbox', { name: 'Taqdimot', exact: true }).check();
    await worker.getByRole('checkbox', { name: 'Buyurtmachilarga ko‘rsatilsin' }).check();
    await worker.getByRole('button', { name: 'Saqlash', exact: true }).click();
    await expect(worker.locator('.mm')).toContainText('tasdig‘ini kutmoqda');
    await worker.getByLabel('Yangi tajriba').fill('Besh yil taqdimot tayyorlash');
    await worker.getByRole('button', { name: 'Qo‘shish', exact: true }).click();
    await expect(worker.locator('.ma-rows')).toContainText('Besh yil');
    await student.goto('/#services', { waitUntil: 'domcontentloaded' });
    await expect(student.locator('.svc-card').first()).toBeVisible();
    await expect(student.getByText('Taqdimot ustasi')).toHaveCount(0);
    await page.goto('/#admin/services', { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: /Ijrochilar \(1\)/ }).click();
    await page.getByRole('button', { name: 'Sahifani ochish' }).click();
    await page.getByRole('button', { name: 'Tekshirdim, tasdiqlayman' }).click();
    await expect(page.getByRole('button', { name: /Tasdiqlangan/ })).toBeVisible();
    await student.reload({ waitUntil: 'domcontentloaded' });
    await student.getByRole('button', { name: /Taqdimot ustasi/ }).click();
    const maker = student.getByRole('dialog', { name: 'Taqdimot ustasi' });
    await expect(maker).toContainText('Hali baho yo‘q');
    await expect(maker).toContainText('Besh yil taqdimot tayyorlash');
    await student.keyboard.press('Escape');
    await expect(maker).toHaveCount(0);
  } finally {
    // asl holiga: tarif olib tashlanadi, buyurtma va vakolat yopiladi
    const v = await (await page.request.get('/api/services?admin=1')).json();
    for (const x of v.orders)
      await page.request.post('/api/services', {
        data: { scope: 'admin', input: { op: 'remove', uk: x.uk, id: x.id } },
      });
    const k = v.catalog.find((x: { id: string }) => x.id === KIND);
    await svc(page, 'admin', {
      op: 'service',
      id: KIND,
      v: k.v || 0,
      name: k.name[0],
      text: k.text[0],
      result: k.result?.[0] || 'Tayyor taqdimot',
      price: k.price,
      days: k.days || '',
      exec: '',
      dirs: k.dirs || [],
      tariff: null,
    });
    const again = await (await page.request.get('/api/admin/staff')).json();
    await duties([], again.people.find((p: { id: string }) => p.id === 'demo-teacher').v);
    await svc(page, 'admin', { op: 'launch', open: false });
    await student.context().close();
    await worker.context().close();
  }
});
