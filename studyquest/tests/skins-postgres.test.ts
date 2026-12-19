import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/server/auth';
import { managePremium } from '@/lib/server/premium';
import { setSkin, setSkinConfig, skinView } from '@/lib/server/skins';
import { closePool, query } from '@/lib/server/unistay/db';
import { moduleDisabled } from '@/lib/server/unistay/mode';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* 🎨 06: dizayn tanlovi mustaqil rejimda PostgreSQL'da saqlanadi va «server qayta ishga tushgach» (ulanishlar
   hovuzi yangidan) ham o'sha holat qaytadi. Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov bazasi:
   UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_MODULES',
];
const saved: Record<string, string | undefined> = {};
const DAY = 86400000;
const now = Date.UTC(2026, 11, 1, 9, 0);

async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
const who = (id: string, role = 'student', classId = 'SN-101') =>
  ({
    id,
    uid: id,
    role,
    name: 'Sinov Talaba',
    classId,
    learnerType: 'university',
  }) as unknown as Actor;
async function status(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (x) => x,
  );
  // yopiq modul — API'da 404 MODULE_DISABLED
  if (moduleDisabled(e)) return 'MODULE_DISABLED';
  expect(e).toBeInstanceOf(ApiError);
  return (e as ApiError).status;
}

describe.skipIf(!APP_URL || !OWNER_URL)('06: Premium dizaynlar (PostgreSQL)', () => {
  const admin = who('sinov_admin', 'admin');
  const ali = who('sinov_ali');
  const vali = who('sinov_vali', 'student', 'SN-202');

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    delete process.env.UNISTAY_MODULES;
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
  });
  afterAll(async () => {
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('the choice, the period and the module setting live in the database and survive a restart', async () => {
    // modul sukut bo'yicha yopiq: obunachi ham saqlay olmaydi
    await managePremium(
      admin,
      { op: 'grant', uid: ali.id, name: ali.name, group: ali.classId, days: 30 },
      now,
    );
    expect(await skinView(ali, now)).toMatchObject({ module: false, open: false, skin: 'asl' });
    expect(await status(setSkin(ali, { skin: 'daftar' }, now))).toBe('MODULE_DISABLED');

    // sinov guruhi ochiladi — faqat SN-101
    await setSkinConfig(admin, { mode: 'pilot', groups: ['SN-101'] }, now);
    await setSkin(ali, { skin: 'daftar', hero: '/skins/daftar/hero-girl.webp' }, now);
    expect(await status(setSkin(vali, { skin: 'daftar' }, now))).toBe('MODULE_DISABLED');

    // «server qayta ishga tushdi»: ulanishlar hovuzi yangidan, xotirada hech narsa yo'q
    await closePool();
    expect(await skinView(ali, now + DAY)).toMatchObject({
      module: true,
      open: true,
      skin: 'daftar',
      choice: 'daftar',
      hero: '/skins/daftar/hero-girl.webp',
    });
    const rows = await query<{ v: Record<string, unknown> }>(
      `select data #> '{skinConfig}' as v from documents where collection = 'site' and id = 'root'`,
    );
    expect(rows[0].v).toMatchObject({ mode: 'pilot', groups: ['SN-101'] });

    // obuna tugadi — asl dizayn, tanlov bazada qoladi; uzilishdan keyin qayta obuna — talaba o'zi yoqadi
    const later = now + 31 * DAY;
    expect(await skinView(ali, later)).toMatchObject({ skin: 'asl', open: false });
    await managePremium(
      admin,
      { op: 'grant', uid: ali.id, name: ali.name, group: ali.classId, days: 30 },
      later,
    );
    expect(await skinView(ali, later)).toMatchObject({ skin: 'asl', open: true, renew: true });
    await setSkin(ali, { skin: 'daftar' }, later);
    await closePool();
    expect(await skinView(ali, later)).toMatchObject({
      skin: 'daftar',
      hero: '/skins/daftar/hero-girl.webp',
    });

    // darhol yopish: UNISTAY_MODULES=-skins — asl dizayn, tanlov o'chmaydi
    process.env.UNISTAY_MODULES = '-skins';
    expect(await skinView(ali, later)).toMatchObject({ module: false, skin: 'asl' });
    delete process.env.UNISTAY_MODULES;
    expect(await skinView(ali, later)).toMatchObject({ skin: 'daftar' });
  });
});
