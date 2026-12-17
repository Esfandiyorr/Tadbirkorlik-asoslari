import { defineConfig } from '@playwright/test';

/* 🐘 Mustaqil (UZCLOUD) rejim qabul sinovi. Server sinovning o'zida ishga tushiriladi va qayta ishga tushiriladi
   (tests/browser-standalone/standalone.spec.ts), shuning uchun webServer yo'q. Kerak:
     UNISTAY_TEST_DATABASE_URL (unistay_app) va UNISTAY_TEST_MIGRATE_URL (unistay_owner) — SINOV bazasi, tozalanadi;
     UNISTAY_TEST_SERVER=start (oldindan `UNISTAY_BACKEND=postgres NEXT_OUTPUT=standalone npm run build`)
       yoki dev (next dev). */
export const STANDALONE_PORT = Number(process.env.UNISTAY_TEST_PORT) || 3204;
export default defineConfig({
  testDir: './tests/browser-standalone',
  timeout: 240000,
  expect: { timeout: 20000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:' + STANDALONE_PORT,
    headless: true,
    launchOptions: process.env.SQ_BROWSER_EXECUTABLE
      ? { executablePath: process.env.SQ_BROWSER_EXECUTABLE }
      : {},
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  outputDir: 'tests/artifacts/standalone',
});
