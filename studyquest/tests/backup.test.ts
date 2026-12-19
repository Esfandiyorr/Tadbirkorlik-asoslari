import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gunzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Timestamp } from 'firebase-admin/firestore';

const blob = vi.hoisted(() => ({
  saved: [] as { pathname: string; body: Buffer; opts: Record<string, unknown> }[],
  listed: [] as { url: string; pathname: string; size: number; uploadedAt: Date }[],
  deleted: [] as string[],
}));
vi.mock('@vercel/blob', () => ({
  put: async (pathname: string, body: Buffer, opts: Record<string, unknown>) => {
    blob.saved.push({ pathname, body, opts });
    const url = 'https://store.public.blob.vercel-storage.com/' + pathname + '-x';
    blob.listed.push({ url, pathname, size: body.length, uploadedAt: new Date() });
    return { url, pathname };
  },
  list: async ({ prefix }: { prefix: string }) => ({
    blobs: blob.listed.filter((b) => b.pathname.startsWith(prefix)),
  }),
  del: async (urls: string[]) => {
    blob.deleted.push(...urls);
  },
}));

import type { UserRecord } from 'firebase-admin/auth';
import { NextRequest } from 'next/server';
import {
  authAccount,
  backupKey,
  backupName,
  collectBackup,
  cronAllowed,
  expiredBackups,
  openBackup,
  plain,
  readAccounts,
  redactSecrets,
  runBackup,
  sealBackup,
  type StoredBackup,
} from '../lib/server/backup';
import { siteUpdate, resetSiteMemory } from '../lib/server/site-content';
import { repository } from '../lib/server/repository';
import { demoCookie } from '../lib/server/auth';
import { POST as backupPost, GET as backupGet } from '../app/api/backup/route';

beforeEach(() => {
  vi.stubEnv('STUDYQUEST_DEMO', 'true');
  blob.saved.length = 0;
  blob.listed.length = 0;
  blob.deleted.length = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetSiteMemory();
});

describe('backups', () => {
  it('seals with AES-GCM and refuses a wrong key or a foreign file', () => {
    const key = backupKey('a-long-secret-for-tests');
    const sealed = sealBackup(Buffer.from('salom'), key);
    expect(sealed.subarray(0, 4).toString()).toBe('USB1');
    expect(sealed.includes(Buffer.from('salom'))).toBe(false);
    expect(openBackup(sealed, key).toString()).toBe('salom');
    expect(() => openBackup(sealed, backupKey('another-long-secret!!'))).toThrow(/boshqa kalit/);
    expect(() => openBackup(Buffer.from('not a backup at all, really'), key)).toThrow(
      /zaxira fayli emas/,
    );
  });

  it('turns Firestore values into plain JSON', () => {
    expect(
      plain({ at: Timestamp.fromMillis(1700000000000), b: Buffer.from('hi'), list: [1, { x: 2 }] }),
    ).toEqual({ at: { __time: 1700000000000 }, b: { __bytes: 'aGk=' }, list: [1, { x: 2 }] });
  });

  it('collects the site tree and every collection', async () => {
    await siteUpdate({ 'news/n1': { title: 'Salom' } });
    const f = await collectBackup(1765000000000);
    expect(f.version).toBe(1);
    expect(f.source).toBe('demo');
    expect((f.rtdb as { site: { news: Record<string, unknown> } }).site.news.n1).toEqual({
      title: 'Salom',
    });
    expect(Object.keys(f.firestore)).toEqual(
      expect.arrayContaining(['users', 'courses', 'progress']),
    );
    expect(backupName(Date.UTC(2026, 11, 11, 20, 0))).toBe('unistay-zaxira-2026-12-12.json.gz');
    expect(f.auth).toEqual([]);
  });

  it('keeps who each sign-in account is, page by page, without password hashes', async () => {
    const user = (n: number) =>
      ({
        uid: 'u' + n,
        email: n === 1 ? 'teacher@example.com' : undefined,
        emailVerified: n === 1,
        displayName: 'User ' + n,
        disabled: false,
        passwordHash: 'secret-hash',
        passwordSalt: 'salt',
        customClaims: n === 1 ? { admin: true } : {},
        metadata: { creationTime: 'Mon, 01 Dec 2025 10:00:00 GMT', lastSignInTime: undefined },
        providerData: [{ providerId: 'google.com', uid: 'g' + n, email: 'teacher@example.com' }],
      }) as unknown as UserRecord;
    const pages: Record<string, { users: UserRecord[]; pageToken?: string }> = {
      first: { users: [user(1), user(2)], pageToken: 'p2' },
      p2: { users: [user(3)] },
    };
    const asked: (string | undefined)[] = [];
    const accounts = await readAccounts(async (max, next) => {
      expect(max).toBe(1000);
      asked.push(next);
      return pages[next || 'first'];
    });
    expect(asked).toEqual([undefined, 'p2']);
    expect(accounts.map((a) => a.uid)).toEqual(['u1', 'u2', 'u3']);
    expect(accounts[0]).toEqual({
      uid: 'u1',
      email: 'teacher@example.com',
      emailVerified: true,
      displayName: 'User 1',
      providers: [{ providerId: 'google.com', uid: 'g1', email: 'teacher@example.com' }],
      created: Date.UTC(2025, 11, 1, 10),
      claims: { admin: true },
    });
    expect(JSON.stringify(accounts)).not.toMatch(/secret-hash|salt/);
    expect(authAccount(user(2))).not.toHaveProperty('claims');
  });

  it('checks a backup offline and splits a big database into small writes', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'usb-'));
    const src = path.join(dir, 'b.json.gz');
    const big = 'x'.repeat(4000);
    writeFileSync(
      src,
      gzipSync(
        JSON.stringify({
          version: 1,
          at: Date.UTC(2026, 11, 14),
          source: 'firebase',
          rtdb: {
            site: { libfile: { b1: { 0: big, 1: big, 2: big } }, news: { n1: 'a' } },
            students: { s1: { name: 'Ali' } },
          },
          firestore: { users: { u1: { name: 'Ali' } }, courses: {} },
          auth: [{ uid: 'u1', providers: [] }],
        }),
      ),
    );
    const out = execFileSync('node', ['scripts/backup-restore.mjs', src, '--check'], {
      env: { ...process.env, BACKUP_WRITE_LIMIT: '5000' },
    }).toString();
    expect(out).toMatch(/site, students/);
    expect(out).toMatch(/5 ta yozuvda tiklanadi/); // 3 ta PDF bo'lagi + news + students
    expect(out).toMatch(/Firestore: 2 ta kolleksiya, 1 ta hujjat/);
    expect(out).toMatch(/hisoblari: 1 ta/);
  });

  it('needs Blob storage and a key before the daily copy runs', async () => {
    await expect(runBackup()).rejects.toThrow(/sozlanmagan/);
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_test');
    vi.stubEnv('CRON_SECRET', 'short');
    await expect(runBackup()).rejects.toThrow(/sozlanmagan/);
  });

  it('saves an encrypted daily copy and keeps only the last 14', async () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_test');
    vi.stubEnv('CRON_SECRET', 'a-long-cron-secret-123');
    for (let i = 0; i < 14; i++)
      blob.listed.push({
        url: 'https://old/' + i,
        pathname: 'backups/unistay-old-' + i,
        size: 10,
        uploadedAt: new Date(Date.now() - (i + 1) * 86400000),
      });
    await siteUpdate({ 'meta/x': 1 });
    const r = await runBackup();
    expect(r.rtdb).toBe('ok');
    expect(blob.saved).toHaveLength(1);
    expect(blob.saved[0].pathname).toMatch(/^backups\/unistay-\d{4}-\d{2}-\d{2}\.usb$/);
    expect(blob.saved[0].opts).toMatchObject({ access: 'public', addRandomSuffix: true });
    const opened = JSON.parse(
      gunzipSync(openBackup(blob.saved[0].body, backupKey('a-long-cron-secret-123'))).toString(),
    );
    expect(opened.rtdb.site.meta.x).toBe(1);
    expect(blob.deleted).toEqual(['https://old/13']);
  });

  it('lets only the Vercel cron call the daily job', () => {
    expect(() => cronAllowed('Bearer x')).toThrow(/CRON_SECRET/);
    vi.stubEnv('CRON_SECRET', 'a-long-cron-secret-123');
    expect(cronAllowed('Bearer a-long-cron-secret-123')).toBe(true);
    expect(cronAllowed('Bearer wrong')).toBe(false);
    expect(cronAllowed(null)).toBe(false);
  });

  it('opens a sealed copy with the offline script', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'usb-'));
    const src = path.join(dir, 'a.usb'),
      out = path.join(dir, 'a.json.gz');
    writeFileSync(src, sealBackup(Buffer.from('gz-bytes'), backupKey('a-long-cron-secret-123')));
    execFileSync('node', ['scripts/backup-open.mjs', src, out], {
      env: { ...process.env, CRON_SECRET: 'a-long-cron-secret-123' },
    });
    expect(readFileSync(out).toString()).toBe('gz-bytes');
  });

  it('keeps PIN, password hashes and tokens out of the transfer export', () => {
    const rtdb = {
      keys: { s1: 'p2:abc' },
      owners: { s1: { uidA: 'p2:abc' } },
      students: {
        s1: { name: 'Sinov', surname: 'Talaba', pk: 'old-pin-key', pwSalt: 'ff', total: 10 },
      },
      kahoot: { g1: { players: { p1: { name: 'X', token: 'guest-token' } } } },
      site: {
        push: { vapid: { pub: 'P', d: 'PRIVATE' }, subs: { a: { keys: { auth: 'x' } } }, log: [1] },
        news: { n1: { title: 'Salom' } },
      },
    };
    const firestore = {
      users: { u1: { name: 'Sinov', passwordHash: 'h', role: 'student' } },
      accountHelpReceipts: { r1: { requestId: 'q' } },
      accountHelp: { q: { status: 'new' } },
    };
    const out = redactSecrets(rtdb, firestore);
    const text = JSON.stringify(out.rtdb) + JSON.stringify(out.firestore);
    expect(text).not.toMatch(/p2:abc|old-pin-key|"ff"|guest-token|PRIVATE|passwordHash|"auth":"x"/);
    expect(out.rtdb).not.toHaveProperty('keys');
    expect(out.rtdb).not.toHaveProperty('owners');
    expect((out.rtdb as typeof rtdb).students.s1).toEqual({
      name: 'Sinov',
      surname: 'Talaba',
      total: 10,
    });
    expect((out.rtdb as typeof rtdb).site.news.n1.title).toBe('Salom');
    expect((out.rtdb as typeof rtdb).site.push).toEqual({ log: [1] });
    expect(out.firestore).not.toHaveProperty('accountHelpReceipts');
    expect(out.firestore.accountHelp).toEqual({ q: { status: 'new' } });
    // pk, pwSalt, token, passwordHash (4) + keys, owners, vapid, subs (4) + 1 chek kodi
    expect(out.redacted.removed).toBe(9);
    // asl obyekt o'zgarmaydi
    expect(rtdb.keys.s1).toBe('p2:abc');
  });

  it('reports each source separately and marks a full demo copy complete', async () => {
    await siteUpdate({
      'blob/b1': { t: 'image/png', d: 'AAAA', v: 1 },
      'push/vapid': { pub: 'P', d: 'D' },
    });
    const f = await collectBackup(1765000000000);
    expect(f.complete).toBe(true);
    expect(Object.keys(f.sources)).toEqual(['rtdb', 'firestore', 'auth', 'files']);
    expect(f.sources.rtdb.status).toBe('ok');
    expect(f.sources.firestore).toMatchObject({ status: 'ok' });
    expect(f.sources.firestore.count).toBeGreaterThan(0);
    expect(f.sources.auth).toEqual({ status: 'ok', count: 0 });
    expect(f.sources.files).toMatchObject({ status: 'ok', count: 1 });
    expect(JSON.stringify(f.rtdb)).not.toMatch(/"d":"D"/);
    expect(f.redacted.removed).toBeGreaterThan(0);
  });

  it('a partial copy is stored apart and never pushes out the last full copy', async () => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'vercel_blob_rw_test');
    vi.stubEnv('CRON_SECRET', 'a-long-cron-secret-123');
    for (let i = 0; i < 14; i++)
      blob.listed.push({
        url: 'https://full/' + i,
        pathname: 'backups/unistay-full-' + i,
        size: 10,
        uploadedAt: new Date(Date.now() - (i + 1) * 86400000),
      });
    const repo = await repository();
    const list = repo.list.bind(repo);
    vi.spyOn(repo, 'list').mockImplementation(async (c: string) => {
      if (c === 'progress') throw new Error('Firestore javob bermadi');
      return list(c);
    });
    const r = await runBackup();
    expect(r.complete).toBe(false);
    expect(r.sources.firestore).toMatchObject({ status: 'partial', failed: ['progress'] });
    expect(blob.saved[0].pathname).toMatch(/^backups\/partial-unistay-\d{4}-\d{2}-\d{2}\.usb$/);
    // 14 ta to'liq nusxa joyida qoladi — qisman nusxa ularni o'chirmaydi
    expect(blob.deleted).toEqual([]);
    const opened = JSON.parse(
      gunzipSync(openBackup(blob.saved[0].body, backupKey('a-long-cron-secret-123'))).toString(),
    );
    expect(opened.complete).toBe(false);
    expect(opened.firestore).not.toHaveProperty('progress');
    expect(opened.firestore).toHaveProperty('users');
  });

  it('retention: 14 full and 7 partial copies, separately', () => {
    const day = 86400000,
      now = Date.UTC(2026, 11, 19);
    const all: StoredBackup[] = [
      ...Array.from({ length: 16 }, (_, i) => ({
        url: 'f' + i,
        pathname: 'backups/unistay-' + i,
        size: 1,
        at: now - i * day,
        complete: true,
      })),
      ...Array.from({ length: 9 }, (_, i) => ({
        url: 'p' + i,
        pathname: 'backups/partial-unistay-' + i,
        size: 1,
        at: now - i * day + 1000,
        complete: false,
      })),
    ];
    expect(expiredBackups(all).sort()).toEqual(['f14', 'f15', 'p7', 'p8']);
    // faqat qisman nusxalar ko'paysa ham to'liq nusxa o'chmaydi
    expect(expiredBackups(all.filter((b) => !b.complete || b.url === 'f15'))).toEqual(['p7', 'p8']);
  });

  it('streams an export bigger than 4.5 MB to the administrator, not to a student', async () => {
    // 6 MB lik «rasm» — Vercel oddiy javobni 4,5 MB bilan cheklaydi, oqim esa o'tadi
    await siteUpdate({
      'blob/big': { t: 'image/png', d: randomBytes(4_500_000).toString('base64'), v: 1 },
    });
    const req = (id: string) =>
      new NextRequest('https://example.test/api/backup', {
        method: 'POST',
        headers: {
          origin: 'https://example.test',
          'content-type': 'application/json',
          cookie: 'sq-demo=' + demoCookie(id),
        },
        body: JSON.stringify({ op: 'download' }),
      });
    const r = await backupPost(req('demo-admin'));
    expect(r.status).toBe(200);
    expect(r.headers.get('X-Backup-Partial')).toBeNull();
    const reader = r.body!.getReader();
    const parts: Uint8Array[] = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
    }
    const body = Buffer.concat(parts);
    expect(parts.length).toBeGreaterThan(1); // bo'laklab keldi
    expect(body.length).toBe(Number(r.headers.get('X-Backup-Size')));
    const file = JSON.parse(gunzipSync(body).toString());
    expect(Buffer.byteLength(JSON.stringify(file))).toBeGreaterThan(4.5 * 1024 * 1024);
    expect(file.rtdb.site.blob.big.d.length).toBe(6_000_000);
    expect((await backupPost(req('demo-student'))).status).toBe(403);
  });

  it('the legacy route does not exist in standalone mode', async () => {
    vi.stubEnv('UNISTAY_BACKEND', 'postgres');
    expect((await backupGet(new NextRequest('https://example.test/api/backup'))).status).toBe(404);
  });

  it('refuses to restore a partial copy unless asked', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'usb-'));
    const src = path.join(dir, 'p.json.gz');
    writeFileSync(
      src,
      gzipSync(
        JSON.stringify({
          version: 1,
          at: Date.UTC(2026, 11, 14),
          source: 'firebase',
          complete: false,
          sources: {
            rtdb: { status: 'missing', reason: 'unavailable' },
            firestore: { status: 'ok', count: 0 },
            auth: { status: 'ok', count: 0 },
            files: { status: 'missing', reason: 'rtdb' },
          },
          redacted: { rules: [], removed: 3 },
          rtdb: null,
          firestore: {},
          auth: [],
        }),
      ),
    );
    const out = execFileSync('node', ['scripts/backup-restore.mjs', src, '--check']).toString();
    expect(out).toMatch(/QISMAN/);
    expect(out).toMatch(/Realtime Database: missing \(unavailable\)/);
    expect(out).toMatch(/maxfiy maydonlar: 3 ta/);
    let code = 0;
    try {
      execFileSync('node', ['scripts/backup-restore.mjs', src], {
        env: {
          ...process.env,
          FIREBASE_PROJECT_ID: 'x',
          FIREBASE_CLIENT_EMAIL: 'x@example.com',
          FIREBASE_PRIVATE_KEY: 'x',
          FIREBASE_DATABASE_URL: 'https://x.invalid',
        },
        stdio: 'pipe',
      });
    } catch (e) {
      code = (e as { status: number }).status;
    }
    expect(code).toBe(3);
  });
});
