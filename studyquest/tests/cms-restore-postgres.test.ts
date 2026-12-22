import crypto from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { closePool } from '@/lib/server/unistay/db';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { filePlace, filesConfig } from '../scripts/unistay-files.mjs';
import { dropAll, generateKeys, restoreBackup, runLogged } from '../scripts/unistay-backup.mjs';
import { chief, student } from './cms-scenarios';
import { contentPicture, expectFull, fillContent, worksAfterRestore } from './cms-backup-scenario';
import { s3Stub } from './s3-stub';

/* ♻️ 10.x (UZCLOUD): kontentni shifrlangan kunlik zaxiradan BOSHQA, bo'sh bazaga va bo'sh fayllar joyiga tiklash,
   so'ng ilovaning o'zi bilan o'qib solishtirish. Fayllar joyi — papka va S3-mos ombor (sinov uchun xotirada).
   Ma'lumot sun'iy; IKKALA BAZA HAM TOZALANADI — faqat sinov bazalari. */
const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const RESTORE_URL = process.env.UNISTAY_TEST_RESTORE_URL;
const S3_ENV = ['ENDPOINT', 'BUCKET', 'KEY_ID', 'SECRET', 'REGION', 'PREFIX'].map(
  (k) => 'UNISTAY_FILES_S3_' + k,
);
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_MODULES',
  'UNISTAY_FILES_DIR',
  ...S3_ENV,
];
const saved: Record<string, string | undefined> = {};
const root = fs.mkdtempSync(path.join(tmpdir(), 'unistay-kontent-'));
const keys = generateKeys();
const at = (name: string) => path.join(root, name);

describe.skipIf(!APP_URL || !OWNER_URL || !RESTORE_URL)('kontentni zaxiradan tiklash', () => {
  let stub: Awaited<ReturnType<typeof s3Stub>>;
  /** Ilovani boshqa baza va fayllar joyiga ulash (server qayta ishga tushgandek). */
  async function use(url: string, files: Record<string, string>) {
    await closePool();
    delete (globalThis as { __sqCmsLive?: unknown }).__sqCmsLive;
    for (const k of ['UNISTAY_FILES_DIR', ...S3_ENV]) delete process.env[k];
    Object.assign(process.env, { DATABASE_URL: url }, files);
  }
  const backup = async (name: string) => {
    const pool = new pg.Pool({ connectionString: APP_URL, max: 2 });
    try {
      return await runLogged(pool, {
        outDir: at(name),
        copyDir: '',
        publicKey: keys.publicKey,
      });
    } finally {
      await pool.end();
    }
  };
  const users = async (url: string) => {
    const c = new pg.Client({ connectionString: url });
    await c.connect();
    try {
      for (const u of [chief, student])
        await c.query(
          `insert into users (id, login, display_name, role, learner_type) values ($1, $1, $2, $3, 'university')
           on conflict do nothing`,
          [u.id, u.name, u.role],
        );
    } finally {
      await c.end();
    }
  };

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES = '+cms,+content,+skins';
    stub = await s3Stub();
  });
  beforeEach(async () => {
    await closePool();
    const c = new pg.Client({ connectionString: OWNER_URL });
    await c.connect();
    const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
    for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
    await migrate(c);
    await c.end();
    await dropAll(RESTORE_URL!);
    await users(OWNER_URL!);
    stub.state.down = false;
  });
  afterAll(async () => {
    await closePool();
    await dropAll(RESTORE_URL!);
    await stub.close();
    fs.rmSync(root, { recursive: true, force: true });
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  for (const [name, source, target] of [
    [
      'papka → papka',
      () => ({ UNISTAY_FILES_DIR: at('fayllar') }),
      () => ({ UNISTAY_FILES_DIR: at('tiklangan') }),
    ],
    [
      'S3-mos ombor → S3-mos ombor',
      () => ({ ...stub.env, UNISTAY_FILES_S3_PREFIX: 'asl' }),
      () => ({ ...stub.env, UNISTAY_FILES_S3_PREFIX: 'tiklangan' }),
    ],
    [
      'S3-mos ombor → papka',
      () => ({ ...stub.env, UNISTAY_FILES_S3_PREFIX: 'asl2' }),
      () => ({ UNISTAY_FILES_DIR: at('tiklangan2') }),
    ],
  ] as const)
    it(`${name}: matn, rasm, dizayn, qoralama, tarix, reja va foydalanuvchi tanlovi aynan qaytadi`, async () => {
      await use(APP_URL!, source());
      await fillContent();
      const before = await contentPicture();
      expectFull(before);
      const r = await backup('zaxira-' + Object.values(source()).at(-1)!.replace(/\W/g, ''));
      expect(r.status).toBe('ok');
      expect(r.manifest.tables.cms_records.rows).toBeGreaterThan(5);
      expect(r.manifest.files.count).toBeGreaterThanOrEqual(6);

      const report = await restoreBackup({
        archive: r.file,
        privateKey: keys.privateKey,
        target: RESTORE_URL!,
        filesDir: filePlace(filesConfig(target() as Record<string, string>)),
      });
      expect(report).toMatchObject({ ok: true, mismatched: [], files: { bad: 0 } });

      await use(RESTORE_URL!, target());
      expect(await contentPicture()).toEqual(before);
      await worksAfterRestore();
    }, 60_000);

  it('fayllar ombori ishlamay qolsa — baza baribir saqlanadi, nusxa «qisman» deb belgilanadi', async () => {
    await use(APP_URL!, { ...stub.env, UNISTAY_FILES_S3_PREFIX: 'asl3' });
    await fillContent();
    stub.state.down = true;
    const r = await backup('zaxira-uzilish');
    expect(r.status).toBe('partial');
    expect(r.archive).toContain('-qisman');
    expect(r.manifest.tables.cms_records.rows).toBeGreaterThan(5);
    expect(r.manifest.files.missing.length).toBeGreaterThanOrEqual(6);
  }, 60_000);
});
