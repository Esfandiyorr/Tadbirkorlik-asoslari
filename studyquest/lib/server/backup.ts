import 'server-only';
import { gzipSync } from 'node:zlib';
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { del, list, put } from '@vercel/blob';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { z } from 'zod';
import type { UserRecord } from 'firebase-admin/auth';
import type { Actor } from '../types';
import { administrator, ApiError, check } from './auth';
import {
  adminApp,
  authAdmin,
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
     oxirgi 14 ta TO'LIQ nusxa saqlanadi. Kalit: BACKUP_KEY yoki CRON_SECRET (Vercel sozlamalarida).
   Fayl tuzilishi: { version, at, source, complete, sources, redacted, rtdb, firestore: { kolleksiya: { id: hujjat } },
   auth: [hisoblar] }.
   • sources — har manbaning alohida holati: Realtime Database, Firestore, kirish tizimi identifikatorlari va
     fayllar (sayt rasmlari, to'lov cheklari, kutubxona PDF'lari, xizmat fayllari — asl bazada base64 bo'laklar).
     Bitta manba o'qilmasa ham qolganlari saqlanadi, lekin nusxa «qisman» (complete: false) deb belgilanadi.
   • Qisman nusxa oxirgi to'liq nusxaning o'rnini egallamaydi: u alohida joyga (backups/partial-…) yoziladi va
     to'liq nusxalar sonini kamaytirmaydi.
   • Ko'chirish eksportiga PIN va parol izlari (keys, owners, pk, pwSalt), tokenlar, bildirishnoma kalitlari va
     cheklarning maxfiy kodlari TUSHMAYDI (redactSecrets). Yangi bazada talabalar parolni qayta o'rnatadi.
   Ochish, tekshirish va yangi bazaga tiklash: scripts/backup-open.mjs, scripts/backup-restore.mjs. */

export const KEEP_DAYS = 14;
/** qisman nusxalar (biror manba o'qilmagan) — alohida, oxirgi 7 tasi */
export const KEEP_PARTIAL = 7;
const PREFIX = 'backups/unistay-';
const PARTIAL_PREFIX = 'backups/partial-unistay-';
const MAGIC = Buffer.from('USB1');
/** bitta manbani o'qish uchun eng uzoq kutish (Google javob bermasa zaxira osilib qolmaydi) */
const SOURCE_TIMEOUT = 90_000;

export type SourceStatus = {
  status: 'ok' | 'partial' | 'missing';
  /** nega o'qilmadi: unavailable — baza to'xtatilgan, timeout — javob kelmadi, error — boshqa xato */
  reason?: 'unavailable' | 'timeout' | 'error' | 'rtdb';
  /** yozuvlar soni: RTDB — yuqori bo'limlar, Firestore — hujjatlar, auth — hisoblar, fayllar — fayllar */
  count?: number;
  bytes?: number;
  /** Firestore: o'qib bo'lmagan kolleksiyalar */
  failed?: string[];
  /** fayllar: zaxiraga kirmaydigan tashqi ombordagi (Cloudflare R2) kitoblar soni */
  external?: number;
};
export type BackupSources = {
  rtdb: SourceStatus;
  firestore: SourceStatus;
  auth: SourceStatus;
  files: SourceStatus;
};

export type BackupFile = {
  version: 1;
  at: number;
  source: 'demo' | 'firebase';
  /** hamma manba to'liq o'qildimi */
  complete: boolean;
  sources: BackupSources;
  /** olib tashlangan maxfiy maydonlar: qoidalar va soni */
  redacted: { rules: string[]; removed: number };
  rtdb: unknown;
  rtdbMissing?: 'unavailable' | 'timeout' | 'error';
  firestore: Record<string, Record<string, unknown>>;
  /** kirish tizimidagi hisoblar; olib bo'lmasa — authMissing */
  auth?: AuthAccount[];
  authMissing?: 'error';
};
export type AuthAccount = {
  uid: string;
  email?: string;
  emailVerified?: boolean;
  displayName?: string;
  photoURL?: string;
  phoneNumber?: string;
  disabled?: boolean;
  providers: { providerId: string; uid: string; email?: string; displayName?: string }[];
  created?: number;
  lastSignIn?: number;
  claims?: Record<string, unknown>;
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

/** Vaqt chegarasi: Google javob bermasa zaxira cheksiz kutmaydi. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    p,
    new Promise<never>((_, no) => {
      timer = setTimeout(() => no(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}
const reasonOf = (e: unknown): SourceStatus['reason'] =>
  dbUnavailable(e)
    ? 'unavailable'
    : (e as { code?: string } | null)?.code === 'TIMEOUT'
      ? 'timeout'
      : 'error';
const bytesOf = (v: unknown) => Buffer.byteLength(JSON.stringify(v ?? null));

/** Firestore: har kolleksiya alohida o'qiladi — biri o'qilmasa qolganlari saqlanadi (failed ro'yxatida). */
async function readFirestore(
  timeout = SOURCE_TIMEOUT,
): Promise<{ data: BackupFile['firestore']; status: SourceStatus }> {
  const out: BackupFile['firestore'] = {};
  const failed: string[] = [];
  if (demo()) {
    const repo = await repository();
    for (const c of Object.keys(initialState()))
      try {
        const rows = await withTimeout(repo.list(c), timeout);
        out[c] = Object.fromEntries(rows.map((r) => [String(r.id), plain(r)]));
      } catch {
        failed.push(c);
      }
  } else {
    const db = getFirestore(adminApp());
    let cols: { id: string; get: () => Promise<{ docs: { id: string; data: () => unknown }[] }> }[];
    try {
      cols = await withTimeout(db.listCollections(), timeout);
    } catch (e) {
      return { data: {}, status: { status: 'missing', reason: reasonOf(e) } };
    }
    for (const col of cols)
      try {
        const snap = await withTimeout(col.get(), timeout);
        out[col.id] = Object.fromEntries(snap.docs.map((d) => [d.id, plain(d.data())]));
      } catch {
        failed.push(col.id);
      }
  }
  const count = Object.values(out).reduce((n, docs) => n + Object.keys(docs).length, 0);
  return {
    data: out,
    status: {
      status: failed.length ? 'partial' : 'ok',
      count,
      bytes: bytesOf(out),
      ...(failed.length ? { failed } : {}),
    },
  };
}

/* ---------- 🔐 Ko'chirish eksportidan maxfiy maydonlarni olib tashlash ---------- */

/** Butunlay olinmaydigan bo'limlar (asl baza yo'li → nega). */
const SECRET_PATHS: [string[], string][] = [
  [['keys'], 'foydalanuvchi parol va PIN izlari'],
  [['owners'], 'kirgan qurilmalar (parol izi nusxasi bilan)'],
  [['site', 'push', 'vapid'], 'bildirishnoma imzo kaliti'],
  [['site', 'push', 'subs'], 'bildirishnoma obunalari (maxfiy kalit)'],
];
/** Firestore'dan olinmaydigan kolleksiyalar: chekni tekshirish kodlari (izlari) va vaqtinchalik hisoblagich. */
const SECRET_COLLECTIONS = ['accountHelpReceipts', 'accountHelpRate'];
/** Har qanday joyda uchrasa olib tashlanadigan maydon nomlari (parol, PIN, tuz, token, kalit). */
export const SECRET_FIELD =
  /^(pk|pin|pinhash|pincode|pwsalt|salt|password|passwordhash|passwordsalt|passhash|secret|token|idtoken|refreshtoken|accesstoken|privatekey|apikey|recoverycodes?|totpsecret)$/i;

/** Ko'chirish eksportini tozalash: o'zgartirilgan nusxa va olib tashlangan maydonlar soni (asl obyekt o'zgarmaydi). */
export function redactSecrets(rtdb: unknown, firestore: BackupFile['firestore']) {
  let removed = 0;
  const scrub = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(scrub);
    if (!v || typeof v !== 'object') return v;
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (SECRET_FIELD.test(k)) {
        removed++;
        continue;
      }
      out[k] = scrub(x);
    }
    return out;
  };
  let tree = scrub(rtdb) as Record<string, unknown> | null;
  for (const [path] of SECRET_PATHS) {
    let node: Record<string, unknown> | null = tree;
    for (const key of path.slice(0, -1))
      node = node && typeof node[key] === 'object' ? (node[key] as Record<string, unknown>) : null;
    const last = path[path.length - 1];
    if (node && last in node) {
      // nusxa ustida ishlanadi: scrub() yangi obyektlar yaratgan
      delete node[last];
      removed++;
    }
  }
  if (tree && !Object.keys(tree).length) tree = {};
  const fs: BackupFile['firestore'] = {};
  for (const [col, docs] of Object.entries(firestore)) {
    if (SECRET_COLLECTIONS.includes(col)) {
      removed += Object.keys(docs).length;
      continue;
    }
    fs[col] = scrub(docs) as Record<string, unknown>;
  }
  return {
    rtdb: rtdb === null || rtdb === undefined ? rtdb : tree,
    firestore: fs,
    redacted: {
      rules: [
        ...SECRET_PATHS.map(([p, why]) => p.join('/') + ' — ' + why),
        ...SECRET_COLLECTIONS.map((c) => 'firestore/' + c + ' — chek tekshirish kodlari'),
        'har qanday joyda: pk, pin, pwSalt, salt, password*, token*, secret, privateKey, apiKey',
      ],
      removed,
    },
  };
}

/** Asl bazadagi fayllar (base64 bo'laklar): sayt rasmlari, kutubxona PDF'lari, xizmat fayllari, to'lov cheklari. */
const FILE_SECTIONS = [
  'blob',
  'libfile',
  'serviceFiles',
  'serviceSamples',
  'courseReceipts',
  'premiumReceipts',
];
export function filesStatus(rtdb: unknown, rtdbStatus: SourceStatus): SourceStatus {
  if (rtdbStatus.status !== 'ok') return { status: 'missing', reason: 'rtdb' };
  const site = ((rtdb as { site?: Record<string, unknown> } | null)?.site || {}) as Record<
    string,
    unknown
  >;
  let count = 0,
    bytes = 0;
  for (const s of FILE_SECTIONS) {
    const sec = site[s];
    if (!sec || typeof sec !== 'object') continue;
    count += Object.keys(sec).length;
    bytes += bytesOf(sec);
  }
  const library = (site.library || {}) as Record<string, { file?: { store?: string } } | null>;
  const external = Object.values(library).filter((x) => x?.file?.store === 'r2').length;
  return { status: 'ok', count, bytes, ...(external ? { external } : {}) };
}

const time = (s?: string) => (s && Date.parse(s)) || undefined;
/** Kirish tizimi yozuvi → zaxira: faqat kim ekanini bildiruvchi maydonlar, parol xeshi va tuzi olinmaydi. */
export function authAccount(u: UserRecord): AuthAccount {
  const keep = <T extends object>(o: T) =>
    Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null)) as T;
  return keep({
    uid: u.uid,
    email: u.email,
    emailVerified: u.emailVerified || undefined,
    displayName: u.displayName,
    photoURL: u.photoURL,
    phoneNumber: u.phoneNumber,
    disabled: u.disabled || undefined,
    providers: (u.providerData || []).map((p) =>
      keep({ providerId: p.providerId, uid: p.uid, email: p.email, displayName: p.displayName }),
    ),
    created: time(u.metadata?.creationTime),
    lastSignIn: time(u.metadata?.lastSignInTime),
    claims: u.customClaims && Object.keys(u.customClaims).length ? u.customClaims : undefined,
  });
}
type UserLister = (
  max: number,
  next?: string,
) => Promise<{ users: UserRecord[]; pageToken?: string }>;
/** Barcha hisoblar — 1000 tadan sahifalab. */
export async function readAccounts(lister: UserLister) {
  const out: AuthAccount[] = [];
  let next: string | undefined;
  do {
    const page = await lister(1000, next);
    out.push(...page.users.map(authAccount));
    next = page.pageToken;
  } while (next);
  return out;
}

/** Butun ma'lumot. Biror manba (asl baza, Firestore, kirish tizimi) ishlamasa ham qolganlari saqlanadi —
    sources da har birining holati, complete: false. Maxfiy maydonlar olib tashlanadi (redactSecrets). */
export async function collectBackup(
  now = Date.now(),
  timeout = SOURCE_TIMEOUT,
): Promise<BackupFile> {
  const fsPart = await readFirestore(timeout);
  let rtdb: unknown = null,
    rtdbStatus: SourceStatus,
    authPart: { auth?: AuthAccount[]; authMissing?: 'error' },
    authStatus: SourceStatus;
  if (demo()) {
    rtdb = { site: siteSnapshot() };
    rtdbStatus = { status: 'ok' };
    authPart = { auth: [] };
    authStatus = { status: 'ok', count: 0 };
  } else {
    try {
      const auth = await withTimeout(
        readAccounts((max, next) => authAdmin().listUsers(max, next)),
        timeout,
      );
      authPart = { auth };
      authStatus = { status: 'ok', count: auth.length };
    } catch (e) {
      authPart = { authMissing: 'error' };
      authStatus = { status: 'missing', reason: reasonOf(e) };
    }
    try {
      rtdb = (await withTimeout(legacyDb().ref('/').get(), timeout)).val();
      rtdbStatus = { status: 'ok' };
    } catch (e) {
      rtdbStatus = { status: 'missing', reason: reasonOf(e) };
    }
  }
  const files = filesStatus(rtdb, rtdbStatus);
  const clean = redactSecrets(rtdb, fsPart.data);
  if (rtdbStatus.status === 'ok') {
    rtdbStatus.count =
      clean.rtdb && typeof clean.rtdb === 'object' ? Object.keys(clean.rtdb).length : 0;
    rtdbStatus.bytes = bytesOf(clean.rtdb);
  }
  const sources: BackupSources = {
    rtdb: rtdbStatus,
    firestore: fsPart.status,
    auth: authStatus,
    files,
  };
  return {
    version: 1,
    at: now,
    source: demo() ? 'demo' : 'firebase',
    complete: Object.values(sources).every((x) => x.status === 'ok'),
    sources,
    redacted: clean.redacted,
    rtdb: rtdbStatus.status === 'ok' ? clean.rtdb : null,
    ...(rtdbStatus.status === 'ok'
      ? {}
      : { rtdbMissing: rtdbStatus.reason as 'unavailable' | 'timeout' | 'error' }),
    firestore: clean.firestore,
    ...authPart,
  };
}
export const packBackup = (f: BackupFile) => gzipSync(Buffer.from(JSON.stringify(f)));
export const backupName = (at: number) =>
  'unistay-zaxira-' + new Date(at + 5 * 3600_000).toISOString().slice(0, 10) + '.json.gz';

export type StoredBackup = {
  url: string;
  pathname: string;
  size: number;
  at: number;
  /** false — qisman nusxa (biror manba o'qilmagan) */
  complete: boolean;
};
async function stored(): Promise<StoredBackup[]> {
  const read = async (prefix: string, complete: boolean) =>
    (await list({ prefix, limit: 100 })).blobs.map((b) => ({
      url: b.url,
      pathname: b.pathname,
      size: b.size,
      at: new Date(b.uploadedAt).getTime(),
      complete,
    }));
  return [...(await read(PREFIX, true)), ...(await read(PARTIAL_PREFIX, false))].sort(
    (x, y) => y.at - x.at,
  );
}

/** Saqlash qoidasi: to'liq nusxalardan oxirgi KEEP_DAYS tasi, qisman nusxalardan oxirgi KEEP_PARTIAL tasi.
    Qisman nusxa hech qachon to'liq nusxani o'chirmaydi. O'chiriladiganlar ro'yxati qaytadi. */
export function expiredBackups(all: StoredBackup[]) {
  const by = (complete: boolean, keep: number) =>
    all
      .filter((b) => b.complete === complete)
      .sort((x, y) => y.at - x.at)
      .slice(keep);
  return [...by(true, KEEP_DAYS), ...by(false, KEEP_PARTIAL)].map((b) => b.url);
}

/** Kunlik zaxira: yig'ish → siqish → shifrlash → Blob. To'liq va qisman nusxalar alohida saqlanadi. */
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
  const saved = await put((file.complete ? PREFIX : PARTIAL_PREFIX) + day + '.usb', body, {
    access: 'public',
    addRandomSuffix: true,
    contentType: 'application/octet-stream',
  });
  const old = expiredBackups(await stored());
  if (old.length) await del(old);
  return {
    url: saved.url,
    size: body.length,
    at: now,
    complete: file.complete,
    sources: file.sources,
    rtdb: file.rtdbMissing ? 'missing' : 'ok',
    collections: Object.keys(file.firestore).length,
    accounts: file.auth?.length ?? null,
  };
}

/** Saqlangan zaxirani ochib (.json.gz) qaytarish — faqat ro'yxatdagi manzillar. */
export async function storedBackup(a: Actor, url: string) {
  administrator(a);
  check(backupConfig().blob && backupConfig().key, 400, 'Avtomatik zaxira sozlanmagan.');
  const item = (await stored()).find((b) => b.url === url);
  check(!!item, 404, 'Zaxira topilmadi.');
  const r = await fetch(item!.url, { cache: 'no-store', signal: AbortSignal.timeout(120_000) });
  check(r.ok, 502, 'Zaxirani yuklab bo‘lmadi.');
  return {
    name: backupName(item!.at).replace('.json.gz', item!.complete ? '.json.gz' : '-qisman.json.gz'),
    body: openBackup(Buffer.from(await r.arrayBuffer()), backupKey(secret())),
  };
}

export async function freshBackup(a: Actor) {
  administrator(a);
  const file = await collectBackup();
  return {
    name: file.complete
      ? backupName(file.at)
      : backupName(file.at).replace('.json.gz', '-qisman.json.gz'),
    body: packBackup(file),
    complete: file.complete,
    sources: file.sources,
    rtdbMissing: !!file.rtdbMissing,
    accounts: file.auth?.length ?? null,
  };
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
  const lastFull = backups.find((b) => b.complete) || null;
  return {
    demo: demo(),
    config: cfg,
    backups,
    lastFull,
    error,
    db,
    keep: KEEP_DAYS,
    keepPartial: KEEP_PARTIAL,
  };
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
