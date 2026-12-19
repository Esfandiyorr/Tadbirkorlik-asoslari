import crypto from 'node:crypto';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/server/auth';
import { managePremium } from '@/lib/server/premium';
import { setHomeArt, setSkin, setSkinConfig, skinView } from '@/lib/server/skins';
import {
  addIllustration,
  illustrations,
  manageIllustration,
  readMedia,
} from '@/lib/server/illustrations';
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
  'UNISTAY_FILES_DIR',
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

const files = mkdtempSync(join(tmpdir(), 'unistay-illus-'));

describe.skipIf(!APP_URL || !OWNER_URL)(
  '06–07: Premium dizaynlar va rasmlar kutubxonasi (PostgreSQL)',
  () => {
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
      process.env.UNISTAY_FILES_DIR = files;
      await closePool();
      await owner(async (c) => {
        const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
        for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
        await migrate(c);
      });
    });
    afterAll(async () => {
      await closePool();
      rmSync(files, { recursive: true, force: true });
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
      // 07: 06 dagi fayl yo'li rolga aylanadi (girl)
      expect(await skinView(ali, now + DAY)).toMatchObject({
        module: true,
        open: true,
        skin: 'daftar',
        choice: 'daftar',
        hero: 'girl',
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
        hero: 'girl',
      });

      // darhol yopish: UNISTAY_MODULES=-skins — asl dizayn, tanlov o'chmaydi
      process.env.UNISTAY_MODULES = '-skins';
      expect(await skinView(ali, later)).toMatchObject({ module: false, skin: 'asl' });
      delete process.env.UNISTAY_MODULES;
      expect(await skinView(ali, later)).toMatchObject({ skin: 'daftar' });
    });

    it('07: uploaded pictures go to the file store, their metadata to PostgreSQL, and both survive a restart', async () => {
      const body = await sharp({
        create: {
          width: 1200,
          height: 780,
          channels: 4,
          background: { r: 250, g: 236, b: 220, alpha: 1 },
        },
      })
        .png()
        .toBuffer();
      const v = await addIllustration(
        admin,
        { skin: 'daftar', kind: 'hero', name: 'Sinov rasmi' },
        body,
        null,
        now,
      );
      const own = v.items.find((x) => !x.builtin)!;
      const key = own.src.split('/').pop()!;
      expect(key).toMatch(/^il-/);
      // bayt bazada emas: «files» jadvalida qator (sha256 bilan), fayl esa UNISTAY_FILES_DIR ichida
      const rows = await query<{ purpose: string; content_type: string; size: number }>(
        `select purpose, content_type, size from files where id = $1 and deleted_at is null`,
        [key.slice(3)],
      );
      expect(rows).toEqual([
        expect.objectContaining({ purpose: 'illustration', content_type: 'image/webp' }),
      ]);
      expect(existsSync(join(files, key.slice(3, 5), key.slice(3)))).toBe(true);
      const doc = await query<{ v: Record<string, { name: string; versions: unknown[] }> }>(
        `select data #> '{illus,items}' as v from documents where collection = 'site' and id = 'root'`,
      );
      expect(doc[0].v[own.id]).toMatchObject({ name: 'Sinov rasmi' });
      expect(JSON.stringify(doc[0].v)).not.toMatch(/"d":"/); // base64 blob emas

      // talaba tanlaydi; «server qayta ishga tushdi» — hammasi joyida
      await setHomeArt(ali, { hero: own.id, hint: true }, now);
      await closePool();
      expect((await illustrations()).find((x) => x.id === own.id)?.src).toBe(own.src);
      expect(await skinView(ali, now)).toMatchObject({ hero: own.id, hint: false });
      expect((await readMedia(key))?.bytes.subarray(8, 12).toString('latin1')).toBe('WEBP');
      // ruxsatsiz kalit yoki boshqa maqsaddagi fayl berilmaydi
      expect(await readMedia('il-../../etc/passwd')).toBeNull();

      // o'chirish: qator belgilanadi, fayl diskdan o'chadi, talaba standart rasmni ko'radi
      await manageIllustration(admin, { op: 'delete', id: own.id, confirm: true }, now);
      expect(await readMedia(key)).toBeNull();
      expect(existsSync(join(files, key.slice(3, 5), key.slice(3)))).toBe(false);
      const view = await skinView(ali, now);
      expect(view.art?.items.some((x) => x.id === own.id)).toBe(false);
    });
  },
);
