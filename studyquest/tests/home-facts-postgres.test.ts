import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setLearnConfig } from '@/lib/server/learn-config';
import { homeMine } from '@/lib/server/home-facts';
import { saveProgress } from '@/lib/server/library';
import { adminServices, manageServices } from '@/lib/server/services';
import { closePool } from '@/lib/server/unistay/db';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* 📊 Bosh sahifadagi ko'rsatkichlar mustaqil rejimda (PostgreSQL): yopiq modul manbasi umuman o'qilmaydi, ochilgach
   odamning o'z buyurtmasi va kitobi hamda umumiy sonlar keladi. Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov
   bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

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

describe.skipIf(!APP_URL || !OWNER_URL)('bosh sahifa ko‘rsatkichlari (PostgreSQL)', () => {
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

  it('reads nothing from closed modules, then only the asker’s own things and shared counts', async () => {
    expect(await homeMine(ali)).toEqual({});
    process.env.UNISTAY_MODULES = '+library,+services,+arena';
    // xizmatlar bo'limi hali ko'rsatilmagan, Arena qismi yopiq
    const start = await homeMine(ali);
    expect(Object.keys(start)).toEqual(['library']);
    expect(start.library).toBeGreaterThan(0);

    await adminServices(admin, { op: 'show', shown: true });
    await adminServices(admin, { op: 'launch', open: true });
    await setLearnConfig(admin, { part: 'arena', mode: 'all' }, NOW);
    const text = 'Sinov uchun yetarli uzun matn';
    await manageServices(
      ali,
      {
        op: 'order',
        kind: 'taqdimot',
        title: 'Sinov ishi',
        text,
        due: '2026-12-28',
        contact: '@x',
      },
      NOW,
    );
    const { LIBRARY_CATALOG } = await import('@/lib/library-catalog');
    let book = '';
    for (const b of LIBRARY_CATALOG) {
      const ok = await saveProgress(ali, { id: b.id, p: 30, n: 100, dt: 5 }, NOW).catch(() => null);
      if (!ok) continue;
      book = b.id;
      break;
    }
    expect(book).not.toBe('');
    const mine = await homeMine(ali);
    expect(mine.order).toEqual({ n: 1, title: 'Sinov ishi', stage: 'new', due: '2026-12-28' });
    expect(mine.book).toMatchObject({ id: book, percent: 30 });
    // bo'lim endigina ochildi — soni darrov keladi (yopiq holati xotirada saqlanmaydi)
    expect(mine.services).toBeGreaterThan(0);
    // Arena bali yo'q — «0» emas, umuman kelmaydi
    expect(mine).not.toHaveProperty('arena');
    const other = await homeMine(vali);
    expect(other).not.toHaveProperty('order');
    expect(other).not.toHaveProperty('book');
  });
});
