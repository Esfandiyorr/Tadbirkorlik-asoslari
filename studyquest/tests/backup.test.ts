import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gunzipSync } from 'node:zlib';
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
  list: async () => ({ blobs: blob.listed }),
  del: async (urls: string[]) => {
    blob.deleted.push(...urls);
  },
}));

import type { UserRecord } from 'firebase-admin/auth';
import {
  authAccount,
  backupKey,
  backupName,
  collectBackup,
  cronAllowed,
  openBackup,
  plain,
  readAccounts,
  runBackup,
  sealBackup,
} from '../lib/server/backup';
import { siteUpdate, resetSiteMemory } from '../lib/server/site-content';

beforeEach(() => {
  vi.stubEnv('STUDYQUEST_DEMO', 'true');
  blob.saved.length = 0;
  blob.listed.length = 0;
  blob.deleted.length = 0;
});
afterEach(() => {
  vi.unstubAllEnvs();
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
});
