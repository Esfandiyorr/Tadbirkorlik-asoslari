/* 📸 UniStay: dastlabki (o'zgarishdan oldingi) ekran tasvirlari. Faqat sun'iy demo hisoblar ishlatiladi:
   demo-student, demo-teacher, demo-admin (lib/seed.ts) va kirmagan mehmon. Haqiqiy talaba ma'lumoti kerak emas.

   Ishga tushirish (studyquest papkasidan):
     STUDYQUEST_DEMO=true PLATFORM_MAINTENANCE=false npm run dev -- --port 3200
     SQ_BROWSER_EXECUTABLE=/opt/pw-browsers/chromium node scripts/unistay-baseline.mjs [chiqish papkasi]

   Natija: <papka>/<ekran>-<telefon|kompyuter>.jpg (standart papka: ../docs/unistay/baseline). Keyingi
   bosqichlarda xuddi shu ro'yxat bilan qayta suratga olib, oldingi va keyingi holat solishtiriladi. */
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3200';
const OUT = resolve(process.argv[2] || '../docs/unistay/baseline');

/** [fayl nomi, demo hisob (null — mehmon), manzil] */
const SCREENS = [
  ['mehmon-kirish', null, '/#login'],
  ['talaba-bosh-sahifa', 'demo-student', '/#home'],
  ['talaba-kurs', 'demo-student', '/#course/tad-asoslari'],
  ['talaba-dars', 'demo-student', '/#lesson/m1'],
  ['talaba-imtihon', 'demo-student', '/#course/tad-asoslari/exam'],
  ['talaba-arena', 'demo-student', '/#arena'],
  ['talaba-xizmatlar', 'demo-student', '/#services'],
  ['talaba-kutubxona', 'demo-student', '/#library'],
  ['oqituvchi-panel', 'demo-teacher', '/#teacher'],
  ['admin-bugungi-ishlar', 'demo-admin', '/#admin'],
];
const SIZES = [
  ['telefon', { width: 390, height: 844 }],
  ['kompyuter', { width: 1440, height: 900 }],
];

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(
  process.env.SQ_BROWSER_EXECUTABLE ? { executablePath: process.env.SQ_BROWSER_EXECUTABLE } : {},
);
let failed = 0;
for (const [size, viewport] of SIZES) {
  for (const [name, user, path] of SCREENS) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, locale: 'uz-UZ' });
    const page = await context.newPage();
    try {
      if (user) await page.request.post(BASE + '/api/auth/demo', { data: { id: user } });
      await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(path.startsWith('/#lesson') ? 5000 : 2500);
      // Ishlab chiqish belgisi va demo ogohlantirishi suratga tushmasin.
      await page.addStyleTag({ content: 'nextjs-portal,.demo-banner{display:none!important}' });
      const file = join(OUT, `${name}-${size}.jpg`);
      await page.screenshot({ path: file, type: 'jpeg', quality: 62 });
      console.log('ok  ', file);
    } catch (e) {
      failed++;
      console.log('XATO', name, size, (e && e.message) || e);
    } finally {
      await context.close();
    }
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
