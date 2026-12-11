import 'server-only';
import { gzipSync } from 'node:zlib';
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { del, list, put } from '@vercel/blob';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, ApiError, check } from './auth';
import {
  adminApp,
  demo,
  initialState,
  legacyDb,
  legacyDatabaseUrl,
  repository,
} from './repository';
import { siteSnapshot } from './site-content';
import { dbStatus, dbUnavailable } from './db-health';

/* 💾 Zaxira nusxalar. Google asl bazani to'xtatganda barcha ma'lumot qulflanib qoldi — endi nusxa Google'dan
   tashqarida ham turadi:
   • «Hozir yuklab olish» — administrator butun bazani (.json.gz) kompyuteriga oladi, hech qanday sozlamasiz;
   • har kuni avtomatik (Vercel Cron → /api/backup) — Vercel Blob xotirasiga, AES-256-GCM bilan shifrlangan,
     oxirgi 14 kun saqlanadi. Kalit: BACKUP_KEY yoki CRON_SECRET (Vercel sozlamalarida).
   Fayl tuzilishi: { version, at, source, rtdb, firestore: { kolleksiya: { id: hujjat } } }.
   Ochish va yangi bazaga tiklash: scripts/backup-open.mjs, scripts/backup-restore.mjs. */

export const KEEP_DAYS = 14;
const PREFIX = 'backups/unistay-';
const MAGIC = Buffer.from('USB1');

export type BackupFile = {
  version: 1;
  at: number;
  source: 'demo' | 'firebase';
  rtdb: unknown;
  rtdbMissing?: 'unavailable' | 'error';
  firestore: Record<string, Record<string, unknown>>;
};

const secret = () => process.env.BACKUP_KEY || process.env.CRON_SECRET || '';
export function backupConfig() {
  return {
    blob: !!process.env.BLOB_READ_WRITE_TOKEN,
    key: secret().length >= 16,
    cron: !!process.env.CRON_SECRET,
  };
}
export const backupKey = (s: string) =>
  Buffer.from(hkdfSync('sha256', s, 'unistay-backup', 'v1', 32));
const keyId = (key: Buffer) => createHash('sha256').update(key).digest('hex').slice(0, 8);

/** Shifrlash: 'USB1' + kalit izi (8) + iv (12) + teg (16) + shifrlangan matn. */
export function sealBackup(plain: Buffer, key: Buffer) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', key, iv),
    body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([MAGIC, Buffer.from(keyId(key)), iv, c.getAuthTag(), body]);
}
export function openBackup(sealed: Buffer, key: Buffer) {
  check(sealed.subarray(0, 4).equals(MAGIC), 400, 'Bu zaxira fayli emas.');
  check(
    sealed.subarray(4, 12).toString() === keyId(key),
    400,
    'Zaxira boshqa kalit bilan yopilgan.',
  );
  const d = createDecipheriv('aes-256-gcm', key, sealed.subarray(12, 24));
  d.setAuthTag(sealed.subarray(24, 40));
  return Buffer.concat([d.update(sealed.subarray(40)), d.final()]);
}

/** Firestore turlarini JSON'ga: vaqt — { __time: ms }, baytlar — base64, havola — yo'l. */
export function plain(v: unknown): unknown {
  if (v instanceof Timestamp) return { __time: v.toMillis() };
  if (Buffer.isBuffer(v) || v instanceof Uint8Array)
    return { __bytes: Buffer.from(v).toString('base64') };
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') {
    const ref = v as { path?: unknown; firestore?: unknown; latitude?: unknown };
    if (typeof ref.path === 'string' && ref.firestore) return { __ref: ref.path };
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  }
  return v;
}

async function readFirestore() {
  const out: BackupFile['firestore'] = {};
  if (demo()) {
    const repo = await repository();
    for (const c of Object.keys(initialState())) {
      const rows = await repo.list(c);
      out[c] = Object.fromEntries(rows.map((r) => [String(r.id), plain(r)]));
    }
    return out;
  }
  const db = getFirestore(adminApp());
  for (const col of await db.listCollections()) {
    const snap = await col.get();
    out[col.id] = Object.fromEntries(snap.docs.map((d) => [d.id, plain(d.data())]));
  }
  return out;
}

/** Butun ma'lumot. Asl baza to'xtatilgan bo'lsa ham Firestore qismi saqlanadi (rtdbMissing belgisi bilan). */
export async function collectBackup(now = Date.now()): Promise<BackupFile> {
  const firestore = await readFirestore();
  if (demo())
    return { version: 1, at: now, source: 'demo', rtdb: { site: siteSnapshot() }, firestore };
  try {
    const rtdb = (await legacyDb().ref('/').get()).val();
    return { version: 1, at: now, source: 'firebase', rtdb, firestore };
  } catch (e) {
    return {
      version: 1,
      at: now,
      source: 'firebase',
      rtdb: null,
      rtdbMissing: dbUnavailable(e) ? 'unavailable' : 'error',
      firestore,
    };
  }
}
export const packBackup = (f: BackupFile) => gzipSync(Buffer.from(JSON.stringify(f)));
export const backupName = (at: number) =>
  'unistay-zaxira-' + new Date(at + 5 * 3600_000).toISOString().slice(0, 10) + '.json.gz';

export type StoredBackup = { url: string; pathname: string; size: number; at: number };
async function stored(): Promise<StoredBackup[]> {
  const { blobs } = await list({ prefix: PREFIX, limit: 100 });
  return blobs
    .map((b) => ({
      url: b.url,
      pathname: b.pathname,
      size: b.size,
      at: new Date(b.uploadedAt).getTime(),
    }))
    .sort((x, y) => y.at - x.at);
}

/** Kunlik zaxira: yig'ish → siqish → shifrlash → Blob; 14 kundan eskilari o'chiriladi. */
export async function runBackup(now = Date.now()) {
  const cfg = backupConfig();
  check(
    cfg.blob && cfg.key,
    400,
    'Avtomatik zaxira hali sozlanmagan — bo‘limdagi qadamlarni bajaring.',
  );
  const file = await collectBackup(now),
    body = sealBackup(packBackup(file), backupKey(secret()));
  const day = new Date(now + 5 * 3600_000).toISOString().slice(0, 10);
  const saved = await put(PREFIX + day + '.usb', body, {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/octet-stream',
  });
  const all = await stored();
  const old = all.slice(KEEP_DAYS).map((b) => b.url);
  if (old.length) await del(old);
  return {
    url: saved.url,
    size: body.length,
    at: now,
    rtdb: file.rtdbMissing ? 'missing' : 'ok',
    collections: Object.keys(file.firestore).length,
  };
}

/** Saqlangan zaxirani ochib (.json.gz) qaytarish — faqat ro'yxatdagi manzillar. */
export async function storedBackup(a: Actor, url: string) {
  administrator(a);
  check(backupConfig().blob && backupConfig().key, 400, 'Avtomatik zaxira sozlanmagan.');
  const item = (await stored()).find((b) => b.url === url);
  check(!!item, 404, 'Zaxira topilmadi.');
  const r = await fetch(item!.url, { cache: 'no-store' });
  check(r.ok, 502, 'Zaxirani yuklab bo‘lmadi.');
  return {
    name: backupName(item!.at),
    body: openBackup(Buffer.from(await r.arrayBuffer()), backupKey(secret())),
  };
}

export async function freshBackup(a: Actor) {
  administrator(a);
  const file = await collectBackup();
  return { name: backupName(file.at), body: packBackup(file), rtdbMissing: !!file.rtdbMissing };
}

export async function backupView(a: Actor) {
  administrator(a);
  const cfg = backupConfig();
  let backups: StoredBackup[] = [],
    error = '';
  if (cfg.blob)
    try {
      backups = await stored();
    } catch {
      error = 'Saqlangan zaxiralar ro‘yxatini olib bo‘lmadi.';
    }
  const db = demo() ? 'ok' : await dbStatus(legacyDatabaseUrl());
  return { demo: demo(), config: cfg, backups, error, db, keep: KEEP_DAYS };
}
export type BackupView = Awaited<ReturnType<typeof backupView>>;

const input = z.discriminatedUnion('op', [z.object({ op: z.literal('run') }).strict()]);
export async function manageBackup(a: Actor, raw: unknown) {
  administrator(a);
  const p = input.parse(raw);
  if (p.op === 'run') await runBackup();
  return backupView(a);
}

/** Cron so'rovi: Vercel `Authorization: Bearer <CRON_SECRET>` yuboradi. */
export function cronAllowed(header: string | null) {
  const s = process.env.CRON_SECRET;
  if (!s) throw new ApiError(503, 'CRON_SECRET sozlanmagan.');
  return header === 'Bearer ' + s;
}
