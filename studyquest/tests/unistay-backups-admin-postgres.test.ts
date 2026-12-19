import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { ApiError } from '@/lib/server/auth';
import { closePool, query } from '@/lib/server/unistay/db';
import { hashPassword } from '@/lib/server/unistay/password';
import {
  SESSION_COOKIE,
  login,
  markSessionMfa,
  resetLoginLimits,
  sessionActor,
} from '@/lib/server/unistay/sessions';
import { beginSetup, enableMfa } from '@/lib/server/unistay/mfa';
import { base32Decode, hotp, stepAt, totp } from '@/lib/server/unistay/totp';
import {
  STALE_HOURS,
  backupHealth,
  backupSettings,
  backupsView,
  openDownload,
  overall,
  requestBackup,
} from '@/lib/server/unistay/backups';
import { GET, POST } from '@/app/api/backups/route';
import { generateKeys } from '../scripts/unistay-backup.mjs';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* 💾 04-04 qabul sinovi: «Zaxiralar» sahifasi — faqat administrator (2FA bilan), holat va jurnal, yuklab olishda
   parol va 2FA kodi qayta so'raladi, har urinish audit jurnalida. Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov
   bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_BACKUP_DIR',
  'UNISTAY_BACKUP_COPY_DIR',
  'UNISTAY_BACKUP_PUBLIC_KEY',
  'UNISTAY_BACKUP_ALERT_TO',
  'UNISTAY_MAIL_URL',
];
const saved: Record<string, string | undefined> = {};
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');
const HOUR = 3600_000;

const req = (token: string, init: { method?: string; body?: unknown } = {}) =>
  new NextRequest('https://example.test/api/backups', {
    method: init.method || 'GET',
    headers: {
      cookie: SESSION_COOKIE + '=' + token,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
async function user(loginName: string, role: string) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const data = { id, name: 'Sinov ' + role, role, classId: '', learnerType: 'independent' };
  await query(
    `insert into users (id, login, display_name, role, group_id, learner_type, password_hash, data)
     values ($1, $2, $3, $4, null, 'independent', $5, $6)`,
    [id, loginName, data.name, role, await hashPassword(PASSWORD), JSON.stringify(data)],
  );
  return id;
}
async function signIn(loginName: string) {
  const s = await login(loginName, PASSWORD, '198.51.100.9', 'Firefox · Linux');
  return { token: s.token, actor: s.mfa ? null : await sessionActor(req(s.token)) };
}
async function withMfa(loginName: string) {
  const s = await signIn(loginName);
  const setup = await beginSetup(s.actor!.id, loginName);
  const secret = base32Decode(setup.secret);
  await enableMfa(s.actor!.id, totp(secret));
  await markSessionMfa(s.actor!.sessionId);
  return { token: s.token, actor: await sessionActor(req(s.token)), secret };
}
async function failure(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (x) => x,
  );
  expect(e).toBeInstanceOf(ApiError);
  return e as ApiError & { code?: string };
}
const audits = (action: string) =>
  query<{ actor_id: string; target: string; meta: Record<string, unknown> }>(
    'select actor_id, target, meta from audit_log where action = $1 order by id',
    [action],
  );

describe.skipIf(!APP_URL || !OWNER_URL)('04-04: «Zaxiralar» sahifasi (PostgreSQL)', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unistay-zaxiralar-'));
  const dir = path.join(root, 'backups');
  const copy = path.join(root, 'backups-copy');
  const archive = 'unistay-20261219-223000.usb2';
  const partial = 'unistay-20261218-223000-qisman.usb2';
  const body = crypto.randomBytes(200_000);
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    delete process.env.UNISTAY_BACKUP_ALERT_TO;
    delete process.env.UNISTAY_MAIL_URL;
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(copy, { recursive: true });
    fs.writeFileSync(path.join(dir, archive), body);
    fs.writeFileSync(path.join(dir, partial), crypto.randomBytes(1000));
    fs.writeFileSync(path.join(copy, archive), body);
    fs.writeFileSync(path.join(dir, 'begona.txt'), 'ro‘yxatga tushmaydi');
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
    resetLoginLimits();
    ids.admin = await user('sinov.admin', 'admin');
    ids.second = await user('sinov.admin2', 'admin');
    ids.teacher = await user('sinov.ustoz', 'teacher');
    ids.student = await user('sinov.talaba', 'student');
  });
  afterAll(async () => {
    await closePool();
    fs.rmSync(root, { recursive: true, force: true });
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('sozlama holati: kalit yo‘q / buzuq / to‘g‘ri; umumiy holat qoidalari', () => {
    const { publicKey } = generateKeys();
    expect(backupSettings({}).key).toBe('missing');
    expect(
      backupSettings({ UNISTAY_BACKUP_DIR: '/x', UNISTAY_BACKUP_PUBLIC_KEY: 'yaroqsiz' }),
    ).toMatchObject({
      key: 'bad',
      configured: false,
    });
    const okSettings = backupSettings({
      UNISTAY_BACKUP_DIR: '/x',
      UNISTAY_BACKUP_PUBLIC_KEY: publicKey,
      UNISTAY_BACKUP_ALERT_TO: 'navbatchi@example.test',
    });
    expect(okSettings).toMatchObject({ key: 'ok', configured: true, copy: false, alert: false });
    expect(okSettings.keyId).toMatch(/^[0-9a-f]{16}$/);
    // Ed25519 kaliti (boshqa tur) qabul qilinmaydi
    const ed = crypto
      .generateKeyPairSync('ed25519')
      .publicKey.export({ format: 'der', type: 'spki' })
      .toString('base64');
    expect(backupSettings({ UNISTAY_BACKUP_DIR: '/x', UNISTAY_BACKUP_PUBLIC_KEY: ed }).key).toBe(
      'bad',
    );

    const now = Date.UTC(2026, 11, 20, 6);
    const on = { configured: true };
    expect(overall({ configured: false }, null, null, now)).toBe('off');
    expect(overall(on, null, null, now)).toBe('stale');
    expect(overall(on, { finishedAt: now - 2 * HOUR }, { status: 'ok' }, now)).toBe('ok');
    expect(overall(on, { finishedAt: now - (STALE_HOURS + 1) * HOUR }, { status: 'ok' }, now)).toBe(
      'stale',
    );
    expect(overall(on, { finishedAt: now - 2 * HOUR }, { status: 'failed' }, now)).toBe('failed');
    expect(overall(on, { finishedAt: now - 2 * HOUR }, { status: 'partial' }, now)).toBe('failed');
  });

  it('faqat 2FA yoqilgan administrator: talaba va o‘qituvchi 403, 2FA siz admin MFA_REQUIRED', async () => {
    const student = (await signIn('sinov.talaba')).actor!;
    expect((await failure(backupsView(student))).status).toBe(403);
    expect((await failure(requestBackup(student))).status).toBe(403);
    const teacher = (await withMfa('sinov.ustoz')).actor;
    expect((await failure(backupsView(teacher))).status).toBe(403);
    expect(
      (await failure(openDownload(teacher, { archive, password: PASSWORD, code: '' }))).status,
    ).toBe(403);
    const plain = (await signIn('sinov.admin2')).actor!;
    const e = await failure(backupsView(plain));
    expect(e).toMatchObject({ status: 403, code: 'MFA_REQUIRED' });
    // API orqali ham (sessiya kukisi bilan)
    const s = await signIn('sinov.talaba');
    const r = await GET(req(s.token));
    expect(r.status).toBe(403);
    expect(await r.text()).not.toContain('unistay-2026');
  });

  it('holat: sozlanmagan → «off»; jurnal va diskdagi arxivlar; eskirgan va xato holatlar', async () => {
    const admin = await withMfa('sinov.admin');
    ids.adminToken = admin.token;
    ids.secret = admin.secret.toString('base64');
    delete process.env.UNISTAY_BACKUP_DIR;
    delete process.env.UNISTAY_BACKUP_PUBLIC_KEY;
    delete process.env.UNISTAY_BACKUP_COPY_DIR;
    let v = await backupsView(admin.actor);
    expect(v.state).toBe('off');
    expect(v.archives).toEqual([]);
    expect(await backupHealth()).toBe('off');
    expect((await failure(requestBackup(admin.actor))).status).toBe(400);

    process.env.UNISTAY_BACKUP_DIR = dir;
    process.env.UNISTAY_BACKUP_COPY_DIR = copy;
    process.env.UNISTAY_BACKUP_PUBLIC_KEY = generateKeys().publicKey;
    v = await backupsView(admin.actor);
    expect(v.state).toBe('stale'); // hali bitta ham to'liq zaxira yo'q
    expect(await backupHealth()).toBe('stale');
    expect(v.archives.map((a) => [a.name, a.complete, a.copied, a.size])).toEqual([
      [archive, true, true, body.length],
      [partial, false, false, 1000],
    ]);

    const sources = {
      rows: 120,
      tables: { users: { rows: 31 }, point_events: { rows: 64 }, files: { rows: 4 } },
      files: { count: 4, bytes: 6_400_000, missing: 0 },
    };
    await query(
      `insert into backup_runs (started_at, finished_at, status, archive, size, sha256, sources, copy,
                                restore_tested_at, restore_ms, restore_status)
       values (now() - interval '3 hours', now() - interval '3 hours' + interval '40 seconds', 'ok', $1, $2,
               $3, $4, 'ok', now() - interval '2 hours', 412, 'ok')`,
      [archive, body.length, 'a'.repeat(64), JSON.stringify(sources)],
    );
    v = await backupsView(admin.actor);
    expect(v.state).toBe('ok');
    expect(await backupHealth()).toBe('ok');
    expect(v.lastOk).toMatchObject({
      status: 'ok',
      archive,
      size: body.length,
      copy: 'ok',
      manual: false,
      sources: { tables: 3, rows: 120, accounts: 31, scores: 64, files: sources.files },
    });
    expect(v.restore).toMatchObject({ ms: 412, status: 'ok' });
    expect(v.running).toBe(false);

    // keyingi urinish xato bo'ldi — sahifa xatoni va oxirgi muvaffaqiyatli zaxirani ko'rsatadi
    await query(
      `insert into backup_runs (started_at, finished_at, status, copy, error)
       values (now() - interval '1 hour', now() - interval '1 hour', 'failed', 'off', 'Disk to‘ldi')`,
    );
    v = await backupsView(admin.actor);
    expect(v.state).toBe('failed');
    expect(v.last).toMatchObject({ status: 'failed', error: 'Disk to‘ldi' });
    expect(v.lastOk?.archive).toBe(archive);
    expect(await backupHealth()).toBe('failed');
    expect(v.runs.map((r) => r.status)).toEqual(['failed', 'ok']);
  });

  it('«Hozir zaxiralash»: ishchiga bitta ish, audit yoziladi, ikkinchi bosish takrorlamaydi', async () => {
    const admin = await sessionActor(req(ids.adminToken));
    expect(await requestBackup(admin)).toEqual({ queued: true });
    expect(await requestBackup(admin)).toEqual({ queued: false });
    const jobs = await query<{ kind: string; payload: { by: string }; max_attempts: number }>(
      `select kind, payload, max_attempts from jobs where kind = 'backup.daily'`,
    );
    expect(jobs).toEqual([{ kind: 'backup.daily', payload: { by: ids.admin }, max_attempts: 1 }]);
    expect((await audits('backup.requested')).map((a) => a.actor_id)).toEqual([
      ids.admin,
      ids.admin,
    ]);
    expect((await backupsView(admin)).running).toBe(true);
    await query(`delete from jobs`);
  });

  it('yuklab olish: noto‘g‘ri parol yoki 2FA kodi rad etiladi va auditga tushadi; to‘g‘risi faylni beradi', async () => {
    const admin = await sessionActor(req(ids.adminToken));
    const secret = Buffer.from(ids.secret, 'base64');
    const code = () => hotp(secret, stepAt(Date.now()) + 1);

    const bad = await failure(
      openDownload(admin, { archive, password: 'xato-parol', code: code() }),
    );
    expect(bad.status).toBe(400);
    const wrongCode = await failure(
      openDownload(admin, { archive, password: PASSWORD, code: '000000' }),
    );
    expect(wrongCode).toMatchObject({ status: 400, code: 'MFA_CODE' });
    const noCode = await failure(openDownload(admin, { archive, password: PASSWORD, code: '' }));
    expect(noCode.code).toBe('MFA_CODE');
    // yo'l bilan chiqib ketish urinishi nom tekshiruvida to'xtaydi
    expect(
      (
        await failure(
          openDownload(admin, { archive: '../../etc/passwd', password: PASSWORD, code: code() }),
        )
      ).status,
    ).toBe(400);
    expect((await audits('backup.download_denied')).map((a) => a.meta.reason)).toEqual([
      'password',
      'mfa',
      'mfa',
    ]);
    resetLoginLimits();

    // API orqali: to'g'ri parol va kod — shifrlangan arxiv baytma-bayt
    const r = await POST(
      req(ids.adminToken, {
        method: 'POST',
        body: { action: 'download', archive, password: PASSWORD, code: code() },
      }),
    );
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toBe(`attachment; filename="${archive}"`);
    expect(r.headers.get('content-length')).toBe(String(body.length));
    expect(r.headers.get('cache-control')).toContain('no-store');
    expect(Buffer.from(await r.arrayBuffer()).equals(body)).toBe(true);
    const done = await audits('backup.download');
    expect(done).toEqual([{ actor_id: ids.admin, target: archive, meta: { size: body.length } }]);
    // xuddi shu kod qayta ishlamaydi (takror hujum)
    const replay = await failure(
      openDownload(admin, {
        archive,
        password: PASSWORD,
        code: hotp(secret, stepAt(Date.now()) + 1),
      }),
    );
    expect(replay.code).toBe('MFA_CODE');
    // diskda yo'q arxiv — 404 (parol va kod to'g'ri bo'lsa ham; ikkinchi admin — yangi kod qadami)
    resetLoginLimits();
    const other = await withMfa('sinov.admin2');
    const missing = await failure(
      openDownload(other.actor, {
        archive: 'unistay-20200101-000000.usb2',
        password: PASSWORD,
        code: hotp(other.secret, stepAt(Date.now()) + 1),
      }),
    );
    expect(missing.status).toBe(404);
    expect(await audits('backup.download')).toHaveLength(1);
  });

  it('ko‘p noto‘g‘ri paroldan keyin yuklab olish vaqtincha yopiladi', async () => {
    resetLoginLimits();
    const admin = await sessionActor(req(ids.adminToken));
    for (let i = 0; i < 5; i++)
      expect(
        (await failure(openDownload(admin, { archive, password: 'xato-' + i, code: '' }))).status,
      ).toBe(400);
    expect(
      (await failure(openDownload(admin, { archive, password: PASSWORD, code: '' }))).status,
    ).toBe(429);
    resetLoginLimits();
  });
});
