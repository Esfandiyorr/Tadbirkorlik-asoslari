import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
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

import {
  backupKey,
  backupName,
  collectBackup,
  cronAllowed,
  openBackup,
  plain,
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
