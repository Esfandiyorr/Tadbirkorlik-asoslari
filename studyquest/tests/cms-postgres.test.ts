import crypto from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closePool, query } from '@/lib/server/unistay/db';
import { cmsHistory, cmsState } from '@/lib/server/cms/service';
import { currentLive } from '@/lib/server/cms/live';
import { mediaList, uploadMedia } from '@/lib/server/cms/media';
import { readMedia } from '@/lib/server/media-files';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { T0, chief, cmsScenarios, draft, editor, png, publishAll, text } from './cms-scenarios';

/* 🧩 10.1–10.3 PostgreSQL'da (UZCLOUD rejimi): xuddi shu ssenariylar, qayta ishga tushish va tarix himoyasi.
   Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov bazasi. */
const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_MODULES',
  'UNISTAY_FILES_DIR',
];
const saved: Record<string, string | undefined> = {};
async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
const files = mkdtempSync(join(tmpdir(), 'unistay-cms-'));

describe.skipIf(!APP_URL || !OWNER_URL)('kontent serveri (PostgreSQL)', () => {
  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES = '+cms,+content,+skins';
    process.env.UNISTAY_FILES_DIR = files;
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
  });
  beforeEach(async () => {
    delete (globalThis as { __sqCmsLive?: unknown }).__sqCmsLive;
    await owner(async (c) => {
      await c.query('truncate cms_records, cms_history');
      await c.query(`delete from documents where collection = 'site'`);
    });
  });
  afterAll(async () => {
    await closePool();
    rmSync(files, { recursive: true, force: true });
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  cmsScenarios();

  it('server qayta ishga tushganda nashr, qoralama, tarix va rasm joyida', async () => {
    const key = 'notify.video.text';
    await draft(chief, text(key), 'Saqlanadigan matn');
    await publishAll(chief, T0);
    await draft(editor, text(key), 'Qoralama');
    const m = (await uploadMedia(chief, { name: 'Doimiy' }, await png(500, 400), T0)).item;
    await closePool();
    delete (globalThis as { __sqCmsLive?: unknown }).__sqCmsLive;
    expect((await currentLive()).layers['*'].texts.uz![key]).toBe('Saqlanadigan matn');
    expect((await cmsState(chief)).drafts[0].value).toBe('Qoralama');
    expect((await cmsHistory(chief, { key })).rows).toHaveLength(1);
    expect((await mediaList(chief, {})).items[0].id).toBe(m.id);
    expect((await readMedia(m.src.split('/').pop()!))!.type).toBe('image/webp');
  });

  it('ilova tarixni o‘zgartira yoki o‘chira olmaydi; parallel yozuvlar yo‘qolmaydi', async () => {
    await draft(chief, text('notify.video.text'), 'Bir');
    await publishAll(chief, T0);
    await expect(query('update cms_history set note = $1', ['x'])).rejects.toThrow(/permission/i);
    await expect(query('delete from cms_history')).rejects.toThrow(/permission/i);
    const keys = [
      'topic-open.title',
      'topic-read.title',
      'live-soon.title',
      'race-soon.title',
      'live-new.title',
    ];
    const vars = ['{number}', '{number}', '{time}', '{time}', '{day} {time}'];
    await Promise.all(
      keys.map((k, i) => draft(i % 2 ? chief : editor, text('notify.' + k), 'Parallel ' + vars[i])),
    );
    expect((await cmsState(chief)).drafts).toHaveLength(5);
  });

  it('ikki bosqichli kirishsiz administrator ham kira olmaydi', async () => {
    const plain = { ...chief, mfaReady: false } as typeof chief;
    await expect(cmsState(plain)).rejects.toMatchObject({ status: 403, code: 'MFA_REQUIRED' });
  });

  it('baza uzilsa — xotiradagi oxirgi nashr beriladi', async () => {
    await draft(chief, text('notify.video.text'), 'Oxirgi nashr');
    await publishAll(chief, T0);
    await closePool();
    process.env.DATABASE_URL = 'postgres://yoq:yoq@127.0.0.1:1/yoq';
    try {
      expect((await currentLive()).layers['*'].texts.uz!['notify.video.text']).toBe('Oxirgi nashr');
      delete (globalThis as { __sqCmsLive?: unknown }).__sqCmsLive;
      await expect(currentLive()).rejects.toThrow();
    } finally {
      await closePool();
      process.env.DATABASE_URL = APP_URL;
    }
  });
});
