import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setLearnConfig } from '@/lib/server/learn-config';
import { resumeFeed, savePlace } from '@/lib/server/resume';
import { closePool } from '@/lib/server/unistay/db';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* ▶️ 08: «Davom etish» mustaqil rejimda (PostgreSQL): modul ro'yxatda yoqilmaguncha yozilmaydi, joy bazada saqlanadi
   va «server qayta ishga tushgach» ham o'sha joy, boshqa foydalanuvchi ko'rmaydi. Ma'lumotlar sun'iy. BAZA TOZALANADI —
   faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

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
const NOW = Date.UTC(2026, 11, 20, 9, 0);
const who = (id: string, role = 'student') =>
  ({ id, uid: id, role, name: 'Sinov', classId: 'SN-101' }) as unknown as Actor;

describe.skipIf(!APP_URL || !OWNER_URL)('08: davom etish (PostgreSQL)', () => {
  const admin = who('sinov_admin', 'admin');
  const ali = who('sinov_ali');
  const vali = who('sinov_vali');

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    delete process.env.UNISTAY_MODULES;
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    const c = new pg.Client({ connectionString: OWNER_URL });
    await c.connect();
    try {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    } finally {
      await c.end();
    }
  });
  afterAll(async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('stays closed until the module is enabled, then keeps the place across a restart', async () => {
    await setLearnConfig(admin, { part: 'resume', mode: 'all' }, NOW);
    // sozlama ochiq, lekin mustaqil rejimda modul ro'yxatda yoqilmagan
    await expect(
      savePlace(ali, { op: 'place', lesson: 'm13', slide: 5 }, NOW),
    ).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
    expect(await resumeFeed(ali)).toBeNull();

    process.env.UNISTAY_MODULES = '+lesson-resume';
    await savePlace(ali, { op: 'place', lesson: 'm13', slide: 5 }, NOW);
    await savePlace(ali, { op: 'place', lesson: 'm2', slide: 3 }, NOW + 1000);

    await closePool(); // «server qayta ishga tushdi»
    const feed = await resumeFeed(ali);
    expect(feed?.last).toMatchObject({ course: 'tad-asoslari', lesson: 'm2', slide: 3, topic: 2 });
    expect(Object.keys(feed?.by || {})).toEqual(['tad-asoslari']);
    expect(await resumeFeed(vali)).toEqual({ open: true, by: {} });

    // modul o'chirilsa — yana yopiq, ma'lumot o'chmaydi
    process.env.UNISTAY_MODULES = '-lesson-resume';
    expect(await resumeFeed(ali)).toBeNull();
    process.env.UNISTAY_MODULES = '+lesson-resume';
    expect((await resumeFeed(ali))?.last?.lesson).toBe('m2');
  });
});
