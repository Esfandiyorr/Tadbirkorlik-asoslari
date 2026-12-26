import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listMigrations, migrate } from '../scripts/unistay-migrate.mjs';
import {
  archiveName,
  backupRunAt,
  checkArchive,
  dropAll,
  generateKeys,
  keepPolicy,
  listArchives,
  placeArchive,
  planRetention,
  restoreBackup,
  runLogged,
} from '../scripts/unistay-backup.mjs';
import { runOnce, scheduleDaily, sendBackupAlert } from '../scripts/unistay-worker.mjs';

/* 💾 04-topshiriq qabul sinovi: kunlik zaxira → buzilgan arxiv rad etiladi → BO'SH bazaga tiklash → fayllar,
   hisoblar, ballar va bog'lanishlar solishtiriladi, tiklash vaqti o'lchanadi. Ma'lumotlar sun'iy (haqiqiy ism yo'q).
   Faqat sinov bazalari berilganda ishlaydi (IKKALASI HAM TOZALANADI — haqiqiy bazani bermang):
     UNISTAY_TEST_DATABASE_URL / UNISTAY_TEST_MIGRATE_URL — manba (ilova va egasi roli);
     UNISTAY_TEST_RESTORE_URL — boshqa, bo'sh baza (egasi roli), tiklash shu yerga. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const RESTORE_URL = process.env.UNISTAY_TEST_RESTORE_URL;
const HOUR = 3600_000;

async function withClient<T>(url: string, f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
const tableCount = (url: string) =>
  withClient(url, async (c) =>
    Number(
      (await c.query("select count(*) as n from pg_tables where schemaname = 'public'")).rows[0].n,
    ),
  );
const listFiles = (dir: string): string[] =>
  fs.existsSync(dir)
    ? fs
        .readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => d.name)
    : [];

describe.skipIf(!APP_URL || !OWNER_URL || !RESTORE_URL)(
  '04: zaxira va tiklash (PostgreSQL)',
  () => {
    let pool: pg.Pool;
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unistay-zaxira-'));
    const filesDir = path.join(root, 'files');
    const outDir = path.join(root, 'backups');
    const copyDir = path.join(root, 'backups-copy');
    const restoreFiles = path.join(root, 'restored-files');
    const keys = generateKeys();
    const keyFile = path.join(root, 'kalit.pem');
    const now = Date.UTC(2026, 11, 19, 22, 30); // Toshkent: 20-dekabr 03:30
    let full = '';
    const logins: string[] = [];
    const saved: Record<string, string | undefined> = {};
    const ENV = [
      'UNISTAY_FILES_DIR',
      'UNISTAY_BACKUP_DIR',
      'UNISTAY_BACKUP_COPY_DIR',
      'UNISTAY_BACKUP_PUBLIC_KEY',
      'UNISTAY_BACKUP_KEEP',
      'UNISTAY_BACKUP_TIME',
      'UNISTAY_BACKUP_ALERT_TO',
      'UNISTAY_MAIL_URL',
    ];

    async function putFile(id: string, body: Buffer, owner: string | null, deleted = false) {
      const sha = crypto.createHash('sha256').update(body).digest('hex');
      if (!deleted) {
        fs.mkdirSync(path.join(filesDir, id.slice(0, 2)), { recursive: true });
        fs.writeFileSync(path.join(filesDir, id.slice(0, 2), id), body);
      }
      await pool.query(
        `insert into files (id, owner_id, purpose, content_type, size, sha256, deleted_at)
       values ($1, $2, 'receipt', 'application/pdf', $3, $4, $5)`,
        [id, owner, body.length, sha, deleted ? new Date() : null],
      );
    }

    beforeAll(async () => {
      for (const k of ENV) saved[k] = process.env[k];
      for (const k of ENV) delete process.env[k];
      fs.writeFileSync(keyFile, keys.privateKey, { mode: 0o600 });
      await withClient(OWNER_URL!, async (c) => {
        const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
        for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
        await migrate(c);
      });
      await dropAll(RESTORE_URL!);
      pool = new pg.Pool({ connectionString: APP_URL, max: 3 });

      // 🌱 sun'iy ma'lumot: 30 talaba, 1 o'qituvchi, guruh, dars, urinish, ball, fayllar, audit, hujjatlar
      await pool.query(`insert into groups (id, title) values ('AP-SINOV', 'Sinov guruhi')`);
      const ids: string[] = [];
      for (let i = 0; i < 31; i++) {
        const id = 'u_sinov_' + String(i).padStart(2, '0');
        const login = 'zaxira-sinov-' + i;
        ids.push(id);
        logins.push(login);
        await pool.query(
          `insert into users (id, login, display_name, role, group_id, learner_type, password_hash, email, data)
         values ($1, $2, $3, $4, 'AP-SINOV', 'university', $5, $6, $7)`,
          [
            id,
            login,
            'Sinov Talaba ' + i,
            i === 30 ? 'teacher' : 'student',
            '$argon2id$v=19$m=19456,t=2,p=1$c2ludm92dHV6$sinovxeshi' + i,
            i < 3 ? login + '@example.com' : null,
            JSON.stringify({
              xp: i * 10,
              badges: ['birinchi', 'o‘zbekcha ʻbelgiʼ'],
              nested: { list: [1, [2, 3], { a: null }] },
              big: '9007199254740993',
            }),
          ],
        );
      }
      await pool.query(
        `insert into group_staff (group_id, user_id, created_by) values ('AP-SINOV', $1, null)`,
        [ids[30]],
      );
      await pool.query(
        `insert into external_identities (user_id, provider, subject) select id, 'legacy', 'eski-' || id from users`,
      );
      await pool.query(
        `insert into lessons (id, course_id, title, position, published) values ('l1', 'c1', 'Dars 1', 1, true)`,
      );
      for (const [n, id] of ids.slice(0, 30).entries()) {
        await pool.query(
          `insert into attempts (id, user_id, quiz_id, course_id, started_at, submitted_at, score, passed)
         values ($1, $2, 'q1', 'c1', now() - interval '1 hour', now(), $3, $4)`,
          ['a_' + id, id, 40 + n, 40 + n >= 60],
        );
        await pool.query(
          `insert into point_events (id, user_id, course_id, kind, target, points) values ($1, $2, 'c1', 'quiz', 'q1', $3)`,
          ['p_' + id, id, n * 3],
        );
        await pool.query(
          `insert into progress (id, user_id, lesson_id, course_id, completed) values ($1, $2, 'l1', 'c1', true)`,
          ['g_' + id, id],
        );
      }
      for (let i = 0; i < 40; i++)
        await pool.query(
          `insert into audit_log (actor_id, action, meta) values ($1, 'sinov.amal', $2)`,
          [ids[i % 31], JSON.stringify({ n: i })],
        );
      // jsonb ichida massiv — qiymat turi saqlanishi kerak
      await pool.query(
        `insert into documents (collection, id, data) values ('settings', 'massiv', '[1, "ikki", {"uch": [3]}]'::jsonb)`,
      );
      // zaxiraga kirmasligi kerak bo'lgan yozuvlar
      await pool.query(
        `insert into sessions (id, user_id, expires_at) values ($1, $2, now() + interval '1 day')`,
        ['a'.repeat(64), ids[0]],
      );
      await pool.query(
        `insert into auth_tokens (id, kind, user_id, expires_at) values ($1, 'reset', $2, now() + interval '1 hour')`,
        ['b'.repeat(64), ids[1]],
      );
      // fayllar: bittasi 6 MB (arxiv 4,5 MB dan katta), uchtasi kichik, bittasi o'chirilgan (diskda yo'q)
      await putFile('katta_fayl_000001', crypto.randomBytes(6 * 1024 * 1024), ids[0]);
      for (let i = 0; i < 3; i++)
        await putFile('kichik_fayl_00000' + i, crypto.randomBytes(1000 + i), ids[i + 1]);
      await putFile('ochirilgan_fayl_01', Buffer.from('eski'), ids[5], true);
      Object.assign(process.env, {
        UNISTAY_FILES_DIR: filesDir,
        UNISTAY_BACKUP_DIR: outDir,
        UNISTAY_BACKUP_COPY_DIR: copyDir,
        UNISTAY_BACKUP_PUBLIC_KEY: keys.publicKey,
      });
    });

    afterAll(async () => {
      await pool?.end();
      for (const k of ENV)
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      fs.rmSync(root, { recursive: true, force: true });
    });

    it('kunlik zaxira: oqim, shifr, manifest (hajm, son, SHA-256), ikkinchi joyga nusxa, jurnal', async () => {
      const r = await runLogged(pool, { now });
      full = r.file;
      expect(r.status).toBe('ok');
      expect(r.copy).toBe('ok');
      expect(r.archive).toBe(archiveName(now));
      expect(r.size).toBeGreaterThan(4.5 * 1024 * 1024);
      const m = r.manifest;
      expect(m.tables.users.rows).toBe(31);
      expect(m.tables.point_events.rows).toBe(30);
      expect(Object.keys(m.tables)).not.toEqual(
        expect.arrayContaining([
          'sessions',
          'auth_tokens',
          'jobs',
          'backup_runs',
          'schema_migrations',
        ]),
      );
      expect(Object.keys(m.tables)).not.toContain('sessions');
      expect(Object.keys(m.tables)).not.toContain('auth_tokens');
      expect(Object.keys(m.tables)).not.toContain('import_uploads');
      expect(m.files.count).toBe(4);
      expect(m.files.missing).toEqual([]);
      expect(m.files.list.map((f: { id: string }) => f.id)).not.toContain('ochirilgan_fayl_01');
      expect(m.schema).toEqual(listMigrations().map((m) => m.version));
      // arxiv manifestga mos; ikkinchi joydagi nusxa bir xil
      expect((await checkArchive(full)).ok).toBe(true);
      const copied = path.join(copyDir, r.archive);
      expect((await checkArchive(copied)).sha256).toBe(r.sha256);
      // ochiq matn yo'q: login, parol xeshi, fayl baytlari ko'rinmaydi
      const raw = fs.readFileSync(full);
      for (const needle of [logins[7], 'argon2id', 'Sinov Talaba', 'AP-SINOV'])
        expect(raw.includes(Buffer.from(needle))).toBe(false);
      const run = (await pool.query('select * from backup_runs order by id desc limit 1')).rows[0];
      expect(run).toMatchObject({ status: 'ok', archive: r.archive, copy: 'ok', error: null });
      expect(Number(run.size)).toBe(r.size);
      expect(run.sha256).toBe(r.sha256);
      expect(run.sources.tables.users.rows).toBe(31);
    });

    it('buzilgan, kesilgan va boshqa kalitga yopilgan arxiv tiklanmaydi — maqsad baza bo‘sh qoladi', async () => {
      const bad = path.join(root, 'buzilgan.usb2');
      const raw = fs.readFileSync(full);
      const flipped = Buffer.from(raw);
      flipped[Math.floor(raw.length / 2)] ^= 0x01;
      const attempt = async (file: string, key = keys.privateKey) =>
        restoreBackup({
          archive: file,
          privateKey: key,
          target: RESTORE_URL!,
          filesDir: restoreFiles,
        });

      fs.writeFileSync(bad, flipped);
      await expect(attempt(bad)).rejects.toThrow(/buzilgan|o‘zgartirilgan/);
      expect(await tableCount(RESTORE_URL!)).toBe(0);
      expect(listFiles(restoreFiles)).toEqual([]);

      fs.writeFileSync(bad, raw.subarray(0, raw.length - 5000));
      await expect(attempt(bad)).rejects.toThrow(/to‘liq emas/);
      expect(await tableCount(RESTORE_URL!)).toBe(0);
      expect(listFiles(restoreFiles)).toEqual([]);

      // oxirgi bo'lak o'rnida boshqa narsa: «oxirgi» belgisi yo'q — rad
      fs.writeFileSync(bad, Buffer.concat([raw.subarray(0, 8), Buffer.from('x')]));
      await expect(attempt(bad)).rejects.toThrow(/buzilgan|to‘liq emas/);

      await expect(attempt(full, generateKeys().privateKey)).rejects.toThrow(/boshqa kalit/);
      expect(await tableCount(RESTORE_URL!)).toBe(0);
      // kalitsiz tekshiruv ham buzilganini ko'radi
      fs.writeFileSync(bad, flipped);
      fs.copyFileSync(
        full.replace('.usb2', '.manifest.json'),
        bad.replace('.usb2', '.manifest.json'),
      );
      expect((await checkArchive(bad)).ok).toBe(false);
      // to'rt marta tiklashga urinadi: sekin mashinada (CI) 5 soniyaga sig'masligi mumkin
    }, 30_000);

    it('bo‘sh bazaga tiklash: fayllar, hisoblar, ballar va bog‘lanishlar mos; vaqt o‘lchanadi', async () => {
      const report = await restoreBackup({
        archive: full,
        privateKey: fs.readFileSync(keyFile, 'utf8'),
        target: RESTORE_URL!,
        filesDir: restoreFiles,
      });
      console.log(
        `tiklash: ${report.rows} qator, ${report.files.rows} fayl — ma'lumot ${report.restoredMs} ms, solishtirish bilan ${report.totalMs} ms`,
      );
      expect(report.ok).toBe(true);
      expect(report.mismatched).toEqual([]);
      expect(report.accounts).toBe(31);
      const points = (await pool.query('select sum(points)::int as s from point_events')).rows[0].s;
      expect(report.scores).toEqual({ events: 30, points });
      expect(report.attempts).toBe(30);
      expect(report.files).toEqual({ rows: 4, onDisk: 4, bad: 0, missingAtBackup: 0 });
      expect(report.links.orphanFiles).toBe(0);
      expect(report.restoredMs).toBeGreaterThan(0);
      expect(report.migrated).toEqual([]);

      // qator darajasida bir xil (turlar, jsonb massiv, unicode, katta son matni)
      const pick = (url: string) =>
        withClient(url, async (c) => {
          await c.query("set timezone = 'UTC'");
          return (
            await c.query(
              `select (select to_jsonb(u)::text from users u where login = $1) as u,
                    (select data::text from documents where id = 'massiv') as d,
                    (select count(*)::int from external_identities) as e`,
              [logins[2]],
            )
          ).rows[0];
        });
      expect(await pick(RESTORE_URL!)).toEqual(await pick(OWNER_URL!));
      await withClient(RESTORE_URL!, async (c) => {
        // seanslar va bir martalik havolalar tiklanmaydi — hamma qayta kiradi
        expect((await c.query('select count(*)::int as n from sessions')).rows[0].n).toBe(0);
        expect((await c.query('select count(*)::int as n from auth_tokens')).rows[0].n).toBe(0);
        // identifikator ketma-ketligi davom etadi
        const max = (await c.query('select max(id)::int as m from audit_log')).rows[0].m;
        const next = (
          await c.query(`insert into audit_log (action) values ('tiklash.sinov') returning id`)
        ).rows[0].id;
        expect(Number(next)).toBe(max + 1);
      });
      // fayl baytlari bir xil
      const a = fs.readFileSync(path.join(filesDir, 'ka', 'katta_fayl_000001'));
      const b = fs.readFileSync(path.join(restoreFiles, 'ka', 'katta_fayl_000001'));
      expect(b.equals(a)).toBe(true);
    });

    it('bo‘sh bo‘lmagan bazaga va bo‘sh bo‘lmagan papkaga tiklanmaydi', async () => {
      await expect(
        restoreBackup({
          archive: full,
          privateKey: keys.privateKey,
          target: OWNER_URL!,
          filesDir: '',
        }),
      ).rejects.toThrow(/bo‘sh emas/);
      await dropAll(RESTORE_URL!);
      await expect(
        restoreBackup({
          archive: full,
          privateKey: keys.privateKey,
          target: RESTORE_URL!,
          filesDir: restoreFiles,
        }),
      ).rejects.toThrow(/papkasi bo‘sh emas/);
      expect(await tableCount(RESTORE_URL!)).toBe(0);
      fs.rmSync(restoreFiles, { recursive: true, force: true });
    });

    it('fayl yo‘qolsa — qisman nusxa; u alohida saqlanadi va to‘liq nusxani o‘chirmaydi', async () => {
      const small = path.join(filesDir, 'ki', 'kichik_fayl_000002');
      const body = fs.readFileSync(small);
      fs.rmSync(small);
      try {
        const r = await runLogged(pool, { now: now + HOUR });
        expect(r.status).toBe('partial');
        expect(r.archive).toMatch(/-qisman\.usb2$/);
        expect(r.error).toMatch(/1 ta fayl/);
        expect(r.manifest.files.missing).toEqual(['kichik_fayl_000002']);
        const list = await listArchives(outDir);
        expect(list.map((x) => [x.name, x.complete])).toEqual([
          [archiveName(now + HOUR, true), false],
          [archiveName(now), true],
        ]);
        const run = (
          await pool.query('select status, error from backup_runs order by id desc limit 1')
        ).rows[0];
        expect(run.status).toBe('partial');
      } finally {
        fs.writeFileSync(small, body);
      }
    });

    it('o‘sha soniyadagi ikkinchi zaxira mavjud arxivni ustidan yozmaydi (nom keyingi soniyaga suriladi)', async () => {
      // past daraja: bir xil vaqt bilan ikki marta joylash — birinchi fayl o'zgarmaydi
      const tmpDir = fs.mkdtempSync(path.join(root, 'joy-'));
      const put = async (body: string) => {
        const t = path.join(tmpDir, '.t-' + body + '.tmp');
        fs.writeFileSync(t, body);
        return placeArchive(t, tmpDir, now, false);
      };
      const a = await put('birinchi');
      const b = await put('ikkinchi');
      expect([a.name, b.name]).toEqual([archiveName(now), archiveName(now + 1000)]);
      expect(fs.readFileSync(a.file, 'utf8')).toBe('birinchi');
      expect(fs.readFileSync(b.file, 'utf8')).toBe('ikkinchi');
      expect(fs.readdirSync(tmpDir).sort()).toEqual([a.name, b.name].sort());
      fs.rmSync(tmpDir, { recursive: true, force: true });
      // to'liq zaxira: kunlik va «Hozir zaxiralash» bir soniyada — ikkinchisi ham muvaffaqiyatli, jurnalda ikki nom
      const at = now + 2 * HOUR;
      const first = await runLogged(pool, { now: at });
      const second = await runLogged(pool, { now: at });
      try {
        expect([first.status, second.status]).toEqual(['ok', 'ok']);
        expect(second.archive).toBe(archiveName(at + 1000));
        expect((await checkArchive(second.file)).ok).toBe(true);
        const runs = await pool.query(
          'select archive, status from backup_runs order by id desc limit 2',
        );
        expect(runs.rows.map((r) => r.archive).sort()).toEqual(
          [first.archive, second.archive].sort(),
        );
        expect(fs.readdirSync(outDir).filter((n) => n.endsWith('.tmp'))).toEqual([]);
      } finally {
        for (const name of [first.archive, second.archive])
          for (const d of [outDir, copyDir])
            for (const f of [name, name.replace(/\.usb2$/, '.manifest.json')])
              fs.rmSync(path.join(d, f), { force: true });
      }
    });

    it('saqlash qoidasi: 7 kunlik, 4 haftalik, 3 oylik; qisman nusxa hisobga kirmaydi', () => {
      const start = Date.UTC(2026, 11, 19, 7, 0); // Toshkent: 19-dekabr 12:00 (shanba)
      const items = Array.from({ length: 120 }, (_, i) => ({
        name: archiveName(start - i * 24 * HOUR),
        at: start - i * 24 * HOUR,
        complete: true,
      }));
      items.push({ name: archiveName(start + HOUR, true), at: start + HOUR, complete: false });
      const plan = planRetention(items, keepPolicy('7d,4w,3m'));
      const kept = plan.keep.filter((n) => !n.includes('qisman')).map((n) => n.slice(8, 16));
      expect(kept.sort()).toEqual(
        [
          // 7 kun
          ...['19', '18', '17', '16', '15', '14', '13'].map((d) => '202612' + d),
          // 4 hafta (dushanbadan): 14–20 va 7–13 dekabr allaqachon bor, 30 noy–6 dek → 6, 23–29 noy → 29
          '20261206',
          '20261129',
          // 3 oy: dekabr bor, noyabr → 30, oktyabr → 31
          '20261130',
          '20261031',
        ].sort(),
      );
      expect(plan.keep).toContain(archiveName(start + HOUR, true));
      expect(plan.remove.length).toBe(items.length - plan.keep.length);
      // faqat qisman nusxalar ko'p bo'lsa ham to'liq nusxa qoladi
      const onlyPartial = [
        { name: archiveName(start - 100 * 24 * HOUR), at: start - 100 * 24 * HOUR, complete: true },
        ...Array.from({ length: 9 }, (_, i) => ({
          name: archiveName(start - i * HOUR, true),
          at: start - i * HOUR,
          complete: false,
        })),
      ];
      const p2 = planRetention(onlyPartial, keepPolicy('7d,4w,3m'));
      expect(p2.keep).toContain(onlyPartial[0].name);
      expect(p2.remove).toHaveLength(6);
      expect(keepPolicy('14d,8w,6m,2p')).toEqual({ daily: 14, weekly: 8, monthly: 6, partial: 2 });
      expect(keepPolicy('0d,x')).toMatchObject({ daily: 1, weekly: 4 });
    });

    it('ishchi: kunlik zaxira server vaqtida rejalashtiriladi; xatoda jurnal va ogohlantirish', async () => {
      expect(backupRunAt(now, '03:30').toISOString()).toBe('2026-12-19T22:30:00.000Z');
      expect(backupRunAt(now, '25:99').toISOString()).toBe('2026-12-19T22:30:00.000Z');
      await pool.query("delete from jobs where kind like 'backup.%'");
      await scheduleDaily(pool, now, { ...process.env, UNISTAY_BACKUP_TIME: '04:15' });
      const job = (
        await pool.query(`select run_at, max_attempts from jobs where kind = 'backup.daily'`)
      ).rows[0];
      expect(new Date(job.run_at).toISOString()).toBe('2026-12-19T23:15:00.000Z');
      expect(job.max_attempts).toBe(3);
      // sozlanmagan bo'lsa — rejalashtirilmaydi
      await pool.query("delete from jobs where kind like 'backup.%'");
      await scheduleDaily(pool, now, { ...process.env, UNISTAY_BACKUP_PUBLIC_KEY: '' });
      expect(
        (await pool.query(`select count(*)::int as n from jobs where kind = 'backup.daily'`))
          .rows[0].n,
      ).toBe(0);

      // noto'g'ri kalit bilan ish: xato → jurnalda failed → ogohlantirish ishi → qayta urinish
      process.env.UNISTAY_BACKUP_PUBLIC_KEY = 'buzuq';
      try {
        await pool.query('delete from jobs');
        await pool.query(
          `insert into jobs (kind, dedupe_key, max_attempts) values ('backup.daily', 'backup.daily:sinov', 3)`,
        );
        const r = await runOnce(pool, 'sinov-ishchi');
        expect(r).toMatchObject({ kind: 'backup.daily', outcome: 'retry' });
      } finally {
        process.env.UNISTAY_BACKUP_PUBLIC_KEY = keys.publicKey;
      }
      const failed = (
        await pool.query(`select id, status, error from backup_runs order by id desc limit 1`)
      ).rows[0];
      expect(failed.status).toBe('failed');
      expect(failed.error).toMatch(/PUBLIC_KEY/);
      const alert = (await pool.query(`select payload from jobs where kind = 'backup.alert'`)).rows;
      expect(alert).toHaveLength(1);
      expect(alert[0].payload.run).toBe(Number(failed.id));

      // ogohlantirish: pochta sozlanmagan — faqat audit; sozlangan — mas'ulga xat (shaxsiy ma'lumotsiz)
      expect(await sendBackupAlert(pool, Number(failed.id), {})).toEqual({ mailed: false });
      const sent: { to: string; subject: string; text: string }[] = [];
      expect(
        await sendBackupAlert(
          pool,
          Number(failed.id),
          {
            UNISTAY_MAIL_URL: 'smtp://sinov.invalid',
            UNISTAY_BACKUP_ALERT_TO: 'masul@example.com',
          },
          async (_env: unknown, mail: { to: string; subject: string; text: string }) => {
            sent.push(mail);
          },
        ),
      ).toEqual({ mailed: true });
      expect(sent[0].to).toBe('masul@example.com');
      expect(sent[0].subject).toMatch(/muvaffaqiyatsiz/);
      expect(sent[0].text).toMatch(/PUBLIC_KEY/);
      for (const l of logins) expect(sent[0].text).not.toContain(l);
      const audits = (
        await pool.query(`select count(*)::int as n from audit_log where action = 'backup.alert'`)
      ).rows[0].n;
      expect(audits).toBe(2);
      const marked = (
        await pool.query('select alerted_at from backup_runs where id = $1', [failed.id])
      ).rows[0];
      expect(marked.alerted_at).not.toBeNull();

      // to'g'ri kalit bilan qayta urinish muvaffaqiyatli
      await pool.query(`delete from jobs where kind = 'backup.alert'`);
      await pool.query(`update jobs set run_at = now() where kind = 'backup.daily'`);
      const ok = await runOnce(pool, 'sinov-ishchi');
      expect(ok).toMatchObject({ kind: 'backup.daily', outcome: 'done' });
      expect(
        (await pool.query('select status from backup_runs order by id desc limit 1')).rows[0]
          .status,
      ).toBe('ok');
    });
  },
);
