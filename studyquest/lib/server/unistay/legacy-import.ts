import 'server-only';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import type { PoolClient } from 'pg';
import type { Actor } from '../../types';
import { allows } from '../../unistay/permissions';
import { ApiError } from '../auth';
import { forbiddenMessage, permit } from './access';
import { userRecord } from './accounts';
import { audit } from './audit';
import { mapError, pool, query } from './db';
import { groupAssigned } from './course-groups';
import { fileStore, type FileStore } from './files';
import {
  assignmentKey,
  BLOCKING,
  bundleActors,
  combine,
  exportSchema,
  fingerprint,
  groupKey,
  LEGACY_COURSE,
  legacyScores,
  MAN_PTS,
  matchActor,
  parseRegistry,
  sha256,
  stageExport,
  type Bundle,
  type ExportFile,
  type MatchResult,
  type Person,
  type ScoreRow,
  type Staged,
  type TotalCheck,
} from './legacy-map';
import { checkSecondFactor, mfaStatus } from './mfa';
import { Conflict } from './mode';
import { verifyPassword } from './password';
import { hit, requireNotLimited } from './sessions';

/* 🗂 Eski (Firebase) akkaunt va ballarni nazorat bilan import qilish — 05-topshiriq (modul `legacy-import`,
   faqat administrator). Tartib:
   1. Yuklash: brauzer eksport faylini 4 MB lik bo'laklarda yuboradi (import_uploads), oxirida SHA-256 solishtiriladi.
      Shu fayl avval yuklangan bo'lsa (bekor qilinmagan partiyada) — yangi partiya ochilmaydi, eskisi qaytadi.
   2. Asl fayl egasining OCHIQ kaliti bilan shifrlanib saqlanadi (import_originals; zaxira bilan bir xil USB2
      formati, ochish — scripts/unistay-import-open.mjs). Har manba alohida oraliq jadvalga: RTDB, Firestore, Auth,
      fayllar. Parol, PIN, token izlari olinmaydi (legacy-map.ts).
   3. Moslash: tasdiqlangan eski ID, tasdiqlangan pochta, universitet reyestri (ism + guruh — faqat «nomzod»).
      Bir nechta nomzod, bloklangan profil, mos kelmagan hisob va yo'q qiymat — administrator ko'rib chiqadi.
   4. Yozuvsiz sinov (reja): eski, yangi, takroriy, nizoli va yakuniy natija; guruhlar kesimida hisob, ball va fayl
      nazorat summasi. Reja izi (SHA-256) tasdiqlanadi — orada qaror o'zgarsa tasdiq qabul qilinmaydi.
   5. Tasdiq: parol + 2FA kodi qayta so'raladi. Yozish 20 talik kichik tranzaksiyalarda; uzilsa — o'sha joydan davom
      etadi (yozilgan qator qayta yozilmaydi). Har yozuv import_writes jurnaliga tushadi.
   6. Bekor qilish (parol + 2FA): AYNAN shu partiya yozganlari o'chadi. Yangi tizimda keyin yozilgan natijalar
      (point_events, attempts, progress) tegilmaydi; import yaratgan hisobda keyin faollik bo'lsa — hisob qoladi.
   Eski parollar ko'chirilmaydi: yangi hisob parolsiz yaratiladi, kirish — taklif havolasi yoki tasdiqlangan pochta
   orqali tiklash (shaxs tasdiqlangan yo'l). */

const MB = 1024 * 1024;
/** brauzer bitta so'rovda yuboradigan bo'lak (proxy.ts 10 MB dan katta tanani qirqadi) */
export const PART_BYTES = 4 * MB;
const APPLY_CHUNK = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SHA = /^[0-9a-f]{64}$/;
export const LOGIN = /^[a-z0-9._@-]{3,120}$/;
const LEARNER_ROLES = ['student', 'independent'];

const fail = (status: number, message: string, code?: string): never => {
  throw new ApiError(status, message, code);
};
const need = (value: unknown, status: number, message: string, code?: string) => {
  if (!value) fail(status, message, code);
};

/* ---------------------------------- sozlamalar va shifr ---------------------------------- */

function ownerKey(b64?: string) {
  if (!b64) return null;
  try {
    const der = Buffer.from(b64.trim(), 'base64');
    const key = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
    if (key.asymmetricKeyType !== 'x25519') return null;
    return { key, der, id: sha256(der).slice(0, 16) };
  } catch {
    return null;
  }
}

export function importSettings(env: Record<string, string | undefined> = process.env) {
  const maxMb = Math.min(Math.max(Math.floor(Number(env.UNISTAY_IMPORT_MAX_MB) || 100), 1), 1024);
  return {
    maxMb,
    maxBytes: maxMb * MB,
    /** siqilgan fayl yoyilgandagi chegara (gzip bombasidan himoya) */
    unpackedMax: Math.min(maxMb * 4 * MB, 480 * MB),
    key: ownerKey(env.UNISTAY_BACKUP_PUBLIC_KEY),
  };
}

/* Zaxira arxivi bilan bir xil format (scripts/unistay-backup.mjs: sealStream/openStream):
   'USB2' | u32 sarlavha uzunligi | sarlavha (JSON) | bo'laklar (u32 uzunlik | belgi | AES-256-GCM matn + teg). */
const MAGIC = Buffer.from('USB2');
const SEAL_INFO = 'unistay-backup-v2';
export function sealOriginal(
  body: Buffer,
  recipient: NonNullable<ReturnType<typeof ownerKey>>,
  meta: Record<string, string | number>,
) {
  const eph = crypto.generateKeyPairSync('x25519');
  const ephDer = eph.publicKey.export({ type: 'spki', format: 'der' });
  const salt = crypto.randomBytes(16);
  const key = Buffer.from(
    crypto.hkdfSync(
      'sha256',
      crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: recipient.key }),
      salt,
      Buffer.concat([Buffer.from(SEAL_INFO), ephDer, recipient.der]),
      32,
    ),
  );
  const header = Buffer.from(
    JSON.stringify({
      format: 'unistay-backup',
      version: 2,
      keyId: recipient.id,
      eph: ephDer.toString('base64'),
      salt: salt.toString('base64'),
      chunk: MB,
      ...meta,
    }),
  );
  const aad = crypto.createHash('sha256').update(header).digest();
  const len = Buffer.alloc(4);
  len.writeUInt32BE(header.length, 0);
  const out: Buffer[] = [MAGIC, len, header];
  for (let off = 0, n = 0; ; off += MB, n++) {
    const final = off + MB >= body.length;
    const iv = Buffer.alloc(12);
    iv.writeBigUInt64BE(BigInt(n), 4);
    const c = crypto.createCipheriv('aes-256-gcm', key, iv);
    c.setAAD(Buffer.concat([aad, Buffer.from([final ? 1 : 0])]));
    const sealed = Buffer.concat([
      c.update(body.subarray(off, off + MB)),
      c.final(),
      c.getAuthTag(),
    ]);
    const head = Buffer.alloc(5);
    head.writeUInt32BE(sealed.length, 0);
    head[4] = final ? 1 : 0;
    out.push(head, sealed);
    if (final) break;
  }
  return Buffer.concat(out);
}

/* ---------------------------------- baza yordamchilari ---------------------------------- */

/** Oddiy (read committed) tranzaksiya, qayta urinishsiz: ichida diskka yozish bo'lgani uchun. */
async function inTx<T>(f: (c: PoolClient) => Promise<T>): Promise<T> {
  let c: PoolClient;
  try {
    c = await pool().connect();
  } catch (e) {
    throw mapError(e);
  }
  try {
    await c.query('begin');
    const r = await f(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e instanceof ApiError ? e : mapError(e);
  } finally {
    c.release();
  }
}

/** Ko'p qatorli insert (jadval va ustun nomlari — shu fayldagi o'zgarmaslar). */
async function insertMany(
  c: PoolClient,
  table: string,
  cols: string[],
  rows: unknown[][],
  suffix = '',
) {
  const per = Math.max(1, Math.min(500, Math.floor(20000 / cols.length)));
  let count = 0;
  for (let i = 0; i < rows.length; i += per) {
    const values: unknown[] = [];
    const tuples = rows
      .slice(i, i + per)
      .map((r) => '(' + r.map((v) => (values.push(v), '$' + values.length)).join(',') + ')');
    const res = await c.query(
      `insert into ${table} (${cols.join(',')}) values ${tuples.join(',')} ${suffix}`,
      values,
    );
    count += res.rowCount || 0;
  }
  return count;
}

type BatchRow = {
  id: string;
  file_sha256: string;
  file_size: string;
  origin: string;
  exported_at: Date | null;
  export_complete: boolean;
  sources: Record<string, unknown>;
  status: 'staged' | 'applying' | 'applied' | 'rolling_back' | 'rolled_back';
  plan: Plan | null;
  plan_sha256: string | null;
  planned_at: Date | null;
  approved_sha256: string | null;
  approved_at: Date | null;
  report: Report | null;
  created_at: Date;
  finished_at: Date | null;
  rolled_back_at: Date | null;
  error: string | null;
};
type MatchRow = {
  actor: string;
  outcome: MatchResult['outcome'];
  reasons: string[];
  evidence: MatchResult['evidence'];
  target_user: string | null;
  target_student_id: string | null;
  candidates: Person[];
  decision: 'link' | 'create' | 'skip' | null;
  decision_student_id: string | null;
  decision_user: string | null;
  decision_login: string | null;
  decided_at: Date | null;
  applied_at: Date | null;
  applied_user: string | null;
};

async function getBatch(id: number) {
  const [b] = await query<BatchRow>('select * from import_batches where id = $1', [id]);
  if (!b) fail(404, 'Partiya topilmadi.');
  return b!;
}
const existingBatch = async (fileSha: string) =>
  Number(
    (
      await query<{ id: string }>(
        `select id from import_batches where file_sha256 = $1 and status <> 'rolled_back'`,
        [fileSha],
      )
    )[0]?.id || 0,
  ) || null;

/** Qaror yoki reyestr o'zgarsa saqlangan reja eskiradi — qayta sinov kerak. */
async function invalidatePlans(batch?: number) {
  await query(
    `update import_batches set plan = null, plan_sha256 = null, planned_at = null
      where status in ('staged', 'applied') and ($1::bigint is null or id = $1)`,
    [batch ?? null],
  );
}

/* ---------------------------------- 1. yuklash va oraliq jadvallar ---------------------------------- */

/** Bitta bo'lak (≤ 4 MB). Shu bo'lak qayta yuborilsa — almashtiriladi (yuklash uzilsa davom etadi). */
export async function uploadPart(a: Actor, uploadId: string, part: number, body: Buffer) {
  permit(a, 'imports', 'create');
  const s = importSettings();
  need(UUID.test(uploadId), 400, 'Yuklash identifikatori noto‘g‘ri.');
  need(
    Number.isInteger(part) && part >= 0 && part < Math.ceil(s.maxBytes / PART_BYTES),
    400,
    'Bo‘lak raqami noto‘g‘ri.',
  );
  need(body.length > 0 && body.length <= PART_BYTES, 413, 'Bo‘lak juda katta.');
  await query(`delete from import_uploads where created_at < now() - interval '1 day'`);
  const [u] = await query<{ other: string | null; total: string }>(
    `select max(created_by) filter (where created_by <> $2) as other,
            coalesce(sum(length(data)) filter (where part <> $3), 0) as total
       from import_uploads where upload_id = $1`,
    [uploadId, a.id, part],
  );
  need(!u?.other, 404, 'Topilmadi.');
  need(
    Number(u?.total || 0) + body.length <= s.maxBytes,
    413,
    `Fayl ${s.maxMb} MB dan katta bo‘lmasin.`,
  );
  await query(
    `insert into import_uploads (upload_id, part, data, created_by) values ($1, $2, $3, $4)
       on conflict (upload_id, part) do update set data = excluded.data, created_at = now()
       where import_uploads.created_by = excluded.created_by`,
    [uploadId, part, body, a.id],
  );
  return { part, size: body.length };
}

/** Yuklash tugadi: bo'laklar yig'iladi, SHA-256 solishtiriladi, fayl oraliq jadvallarga yoziladi. */
export async function finishUpload(
  a: Actor,
  p: { uploadId: string; parts: number; sha256: string },
) {
  permit(a, 'imports', 'create');
  need(UUID.test(p.uploadId) && SHA.test(p.sha256), 400, 'So‘rov noto‘g‘ri.');
  const rows = await query<{ part: number; data: Buffer; created_by: string }>(
    'select part, data, created_by from import_uploads where upload_id = $1 order by part',
    [p.uploadId],
  );
  need(rows.length && rows.every((r) => r.created_by === a.id), 404, 'Yuklangan fayl topilmadi.');
  need(
    rows.length === p.parts && rows.every((r, i) => r.part === i),
    400,
    'Faylning hamma bo‘laklari yetib kelmagan. Qayta yuklang.',
  );
  const bytes = Buffer.concat(rows.map((r) => r.data));
  need(
    sha256(bytes) === p.sha256,
    400,
    'Fayl yuklashda buzildi (nazorat summasi mos emas). Qayta yuklang.',
  );
  await query('delete from import_uploads where upload_id = $1', [p.uploadId]);
  return stageFile(a, bytes);
}

function summarize(file: ExportFile, staged: Staged) {
  const part = (rows: { sha256: string }[]) => ({
    rows: rows.length,
    sha256: fingerprint(rows.map((r) => r.sha256).sort()),
  });
  const cols = new Map<string, Staged['docs']>();
  for (const d of staged.docs) cols.set(d.collection, [...(cols.get(d.collection) || []), d]);
  const exported = JSON.stringify(file.sources || {});
  return {
    export: exported.length <= 20_000 ? file.sources : {},
    rtdb: Object.fromEntries(
      (['students', 'examRuns', 'examCerts'] as const).map((s) => [
        s,
        part(staged.rtdb.filter((r) => r.section === s)),
      ]),
    ),
    firestore: Object.fromEntries([...cols].sort().map(([k, v]) => [k, part(v)])),
    auth: part(staged.auth),
    files: { ...part(staged.files), bytes: staged.files.reduce((k, f) => k + f.size, 0) },
    skipped: staged.skipped,
  };
}

/** Eksport fayli → yangi partiya (asl fayl shifrlangan, har manba alohida oraliq jadvalda) → moslash. */
export async function stageFile(a: Actor, bytes: Buffer) {
  permit(a, 'imports', 'create');
  const s = importSettings();
  need(
    bytes.length > 0 && bytes.length <= s.maxBytes,
    413,
    `Fayl ${s.maxMb} MB dan katta bo‘lmasin.`,
  );
  const fileSha = sha256(bytes);
  const dup = await existingBatch(fileSha);
  if (dup) {
    await audit('import.duplicate_upload', a.id, String(dup));
    return { batch: dup, duplicate: true };
  }
  if (!s.key)
    fail(
      400,
      'Asl eksport faqat shifrlangan holda saqlanadi: avval UNISTAY_BACKUP_PUBLIC_KEY ni sozlang.',
      'IMPORT_KEY',
    );
  let file: ExportFile;
  try {
    const text =
      bytes[0] === 0x1f && bytes[1] === 0x8b
        ? zlib.gunzipSync(bytes, { maxOutputLength: s.unpackedMax }).toString('utf8')
        : bytes.toString('utf8');
    file = exportSchema.parse(JSON.parse(text));
  } catch {
    return fail(
      400,
      'Fayl eski platforma eksporti emas yoki buzilgan (.json yoki .json.gz kerak).',
      'IMPORT_FORMAT',
    );
  }
  const staged = stageExport(file);
  const auth = [...new Map(staged.auth.map((x) => [x.uid, x])).values()];
  const sources = summarize(file, { ...staged, auth });
  const exportedAt =
    Number.isFinite(file.at) && file.at > 0 && file.at < 4102444800000 ? new Date(file.at) : null;
  const sealed = sealOriginal(bytes, s.key!, {
    kind: 'legacy-import',
    sha256: fileSha,
    size: bytes.length,
  });
  let id: number;
  try {
    id = await inTx(async (c) => {
      const batch = Number(
        (
          await c.query<{ id: string }>(
            `insert into import_batches
               (file_sha256, file_size, origin, exported_at, export_complete, sources, created_by)
             values ($1, $2, $3, $4, $5, $6, $7) returning id`,
            [
              fileSha,
              bytes.length,
              file.source,
              exportedAt,
              file.complete,
              JSON.stringify(sources),
              a.id,
            ],
          )
        ).rows[0].id,
      );
      for (let off = 0, part = 0; off < sealed.length; off += MB, part++)
        await c.query('insert into import_originals (batch_id, part, data) values ($1, $2, $3)', [
          batch,
          part,
          sealed.subarray(off, off + MB),
        ]);
      await insertMany(
        c,
        'import_rtdb',
        ['batch_id', 'section', 'key', 'record', 'email', 'sha256'],
        staged.rtdb.map((r) => [
          batch,
          r.section,
          r.key,
          JSON.stringify(r.record),
          r.email,
          r.sha256,
        ]),
      );
      await insertMany(
        c,
        'import_fs_docs',
        ['batch_id', 'collection', 'doc_id', 'record', 'sha256'],
        staged.docs.map((d) => [batch, d.collection, d.docId, JSON.stringify(d.record), d.sha256]),
      );
      await insertMany(
        c,
        'import_auth_accounts',
        ['batch_id', 'uid', 'record', 'sha256'],
        auth.map((x) => [batch, x.uid, JSON.stringify(x.record), x.sha256]),
      );
      for (const f of staged.files)
        await c.query(
          `insert into import_files (batch_id, file_key, section, actor, content_type, size, sha256, data)
           values ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [batch, f.fileKey, f.section, f.actor, f.contentType, f.size, f.sha256, f.data],
        );
      return batch;
    });
  } catch (e) {
    if (e instanceof Conflict) {
      const again = await existingBatch(fileSha);
      if (again) return { batch: again, duplicate: true };
    }
    throw e;
  }
  await rematch(id);
  await audit('import.staged', a.id, String(id), {
    size: bytes.length,
    students: sources.rtdb.students.rows,
    docs: staged.docs.length,
    auth: auth.length,
    files: staged.files.length,
  });
  return { batch: id, duplicate: false };
}

/* ---------------------------------- reyestr ---------------------------------- */

/** Universitet reyestri (CSV: student_id, full_name, group). Bor Student ID yangilanadi, yangisi qo'shiladi. */
export async function importRegistry(a: Actor, csv: string) {
  permit(a, 'imports', 'update');
  const { rows, errors } = parseRegistry(csv);
  if (!rows.length) fail(400, errors[0] || 'Reyestrda yaroqli qator yo‘q.');
  await inTx((c) =>
    insertMany(
      c,
      'student_registry',
      ['student_id', 'full_name', 'group_id'],
      rows.map((r) => [r.studentId, r.fullName, r.group]),
      `on conflict (student_id) do update set full_name = excluded.full_name,
         group_id = excluded.group_id, updated_at = now()`,
    ),
  );
  await invalidatePlans();
  const open = await query<{ id: string }>(
    `select id from import_batches where status in ('staged', 'applied') order by id`,
  );
  for (const b of open) await rematch(Number(b.id));
  await audit('import.registry', a.id, null, { rows: rows.length, errors: errors.length });
  return { rows: rows.length, errors };
}

/* ---------------------------------- 2. moslash ---------------------------------- */

async function loadBundles(batch: number): Promise<Bundle[]> {
  const [rtdb, docs, auth, files] = await Promise.all([
    query<{
      section: 'students' | 'examRuns' | 'examCerts';
      key: string;
      record: Record<string, unknown>;
      email: string | null;
      sha256: string;
    }>(
      'select section, key, record, email, sha256 from import_rtdb where batch_id = $1 order by section, key',
      [batch],
    ),
    query<{ collection: string; doc_id: string; record: Record<string, unknown>; sha256: string }>(
      'select collection, doc_id, record, sha256 from import_fs_docs where batch_id = $1 order by collection, doc_id',
      [batch],
    ),
    query<{ uid: string; record: Record<string, unknown> }>(
      'select uid, record from import_auth_accounts where batch_id = $1 order by uid',
      [batch],
    ),
    query<{
      file_key: string;
      actor: string | null;
      sha256: string;
      size: number;
      content_type: string;
    }>(
      'select file_key, actor, sha256, size, content_type from import_files where batch_id = $1 order by file_key',
      [batch],
    ),
  ]);
  return bundleActors({
    rtdb,
    docs: docs.map((d) => ({
      collection: d.collection,
      docId: d.doc_id,
      record: d.record,
      sha256: d.sha256,
    })),
    auth,
    files: files.map((f) => ({
      fileKey: f.file_key,
      actor: f.actor,
      sha256: f.sha256,
      size: Number(f.size),
      contentType: f.content_type,
    })),
  }).sort((x, y) => (x.actor < y.actor ? -1 : x.actor > y.actor ? 1 : 0));
}

async function matchContext(bundles: Bundle[], batch: number) {
  const actors = bundles.map((b) => b.actor);
  const emails = [...new Set(bundles.flatMap((b) => b.verifiedEmails))];
  const [registry, students, identities, emailRows, taken, previous, inactive] = await Promise.all([
    query<{
      student_id: string;
      full_name: string;
      group_id: string | null;
      user_id: string | null;
      status: string | null;
    }>(
      `select r.student_id, r.full_name, r.group_id, u.id as user_id, u.status
           from student_registry r left join users u on u.login = r.student_id`,
    ),
    query<{
      id: string;
      login: string;
      display_name: string;
      group_id: string | null;
      status: string;
    }>(
      `select id, login, display_name, group_id, status from users
          where role = 'student' and login is not null
            and not exists (select 1 from student_registry r where r.student_id = users.login)`,
    ),
    query<{ subject: string; user_id: string }>(
      `select subject, user_id from external_identities
          where provider = 'legacy' and verified_at is not null and subject = any($1)`,
      [actors],
    ),
    query<{ id: string; email: string }>(
      'select id, email from users where email = any($1) and email_verified_at is not null',
      [emails],
    ),
    query<{ user_id: string; actor: string }>(
      `select user_id, actor from legacy_accounts
         union select user_id, subject from external_identities where provider = 'legacy'`,
    ),
    query<{ actor: string; source_sha256: string }>(
      'select actor, source_sha256 from legacy_accounts where actor = any($1) and batch_id <> $2',
      [actors, batch],
    ),
    query<{ id: string; status: string }>(`select id, status from users where status <> 'active'`),
  ]);
  const people: Person[] = [
    ...registry.map((r) => ({
      studentId: r.student_id,
      userId: r.user_id,
      name: r.full_name,
      group: r.group_id,
      status: r.status ?? undefined,
    })),
    ...students.map((u) => ({
      studentId: u.login,
      userId: u.id,
      name: u.display_name,
      group: u.group_id,
      status: u.status,
    })),
  ];
  return {
    people,
    identity: new Map(identities.map((r) => [r.subject, r.user_id])),
    emailUsers: new Map(emailRows.map((r) => [r.email, r.id])),
    taken: new Map(taken.map((r) => [r.user_id, r.actor])),
    previous: new Map(previous.map((r) => [r.actor, r.source_sha256])),
    userStatus: new Map(inactive.map((r) => [r.id, r.status])),
  };
}

/** Har eski foydalanuvchini moslash va natijani yozish (administrator qarori saqlanadi; yozilgani o'zgarmaydi). */
export async function rematch(batch: number) {
  const b = await getBatch(batch);
  if (b.status !== 'staged' && b.status !== 'applied') return;
  const bundles = await loadBundles(batch);
  const ctx = await matchContext(bundles, batch);
  const results = bundles.map((x) => {
    const prev = ctx.previous.get(x.actor);
    return {
      actor: x.actor,
      m: matchActor(x, legacyScores(x).check, {
        people: ctx.people,
        identityUser: ctx.identity.get(x.actor) ?? null,
        emailUsers: ctx.emailUsers,
        taken: ctx.taken,
        userStatus: ctx.userStatus,
        previous: prev ? { sha: prev } : null,
      }),
    };
  });
  // ikki eski hisob bitta odamga tushsa — ikkalasi ham nizo (admin tanlaydi)
  const keyOf = (m: MatchResult) =>
    m.targetUser ? 'u:' + m.targetUser : m.targetStudentId ? 's:' + m.targetStudentId : null;
  const count = new Map<string, number>();
  for (const r of results)
    if (r.m.outcome !== 'duplicate' && keyOf(r.m))
      count.set(keyOf(r.m)!, (count.get(keyOf(r.m)!) || 0) + 1);
  for (const r of results)
    if (r.m.outcome !== 'duplicate' && (count.get(keyOf(r.m) || '') || 0) > 1)
      r.m = { ...r.m, outcome: 'conflict', reasons: ['same_person', ...r.m.reasons] };
  await inTx((c) =>
    insertMany(
      c,
      'import_matches',
      [
        'batch_id',
        'actor',
        'outcome',
        'reasons',
        'evidence',
        'target_user',
        'target_student_id',
        'candidates',
      ],
      results.map((r) => [
        batch,
        r.actor,
        r.m.outcome,
        r.m.reasons,
        r.m.evidence,
        r.m.targetUser,
        r.m.targetStudentId,
        JSON.stringify(r.m.candidates),
      ]),
      `on conflict (batch_id, actor) do update set outcome = excluded.outcome, reasons = excluded.reasons,
         evidence = excluded.evidence, target_user = excluded.target_user,
         target_student_id = excluded.target_student_id, candidates = excluded.candidates
       where import_matches.applied_at is null`,
    ),
  );
}

/* ---------------------------------- administrator qarorlari ---------------------------------- */

export type Decision =
  | { actor: string; decision: 'link'; studentId?: string; userId?: string }
  | { actor: string; decision: 'create'; login: string }
  | { actor: string; decision: 'skip' | null };

async function openBatch(batch: number) {
  const b = await getBatch(batch);
  need(
    b.status === 'staged' || b.status === 'applied',
    409,
    'Bu partiyada hozir qaror o‘zgartirib bo‘lmaydi.',
  );
  return b;
}

/** Bitta eski hisob bo'yicha qaror: bog'lash (Student ID yoki hisob), yangi hisob, o'tkazib yuborish, bekor. */
export async function decide(a: Actor, batch: number, p: Decision) {
  permit(a, 'imports', 'update');
  await openBatch(batch);
  const [m] = await query<MatchRow>(
    'select * from import_matches where batch_id = $1 and actor = $2',
    [batch, p.actor],
  );
  need(m, 404, 'Topilmadi.');
  need(!m.applied_at, 409, 'Bu hisob allaqachon yozilgan.');
  need(m.outcome !== 'duplicate', 409, 'Bu hisob avval aynan shu holatda import qilingan.');
  if (m.reasons.includes('changed_since_import'))
    need(
      p.decision === 'skip' || p.decision === null,
      409,
      'Bu hisob boshqa partiyada import qilingan va keyin o‘zgargan: o‘tkazib yuboring yoki avval o‘sha partiyani bekor qiling.',
    );
  let sid: string | null = null,
    uid: string | null = null,
    login: string | null = null;
  if (p.decision === 'link') {
    if (p.studentId) {
      const id = p.studentId.trim().toLowerCase();
      const [r] = await query('select 1 from student_registry where student_id = $1', [id]);
      if (r) sid = id;
      else {
        const [u] = await query<{ id: string }>(
          'select id from users where login = $1 and role = any($2)',
          [id, LEARNER_ROLES],
        );
        need(u, 404, 'Bu Student ID reyestrda ham, hisoblar orasida ham yo‘q.');
        uid = u.id;
      }
    } else if (p.userId) {
      const [u] = await query<{ id: string }>(
        'select id from users where id = $1 and role = any($2)',
        [p.userId, LEARNER_ROLES],
      );
      need(u, 404, 'Hisob topilmadi.');
      uid = u.id;
    } else if (m.target_user) uid = m.target_user;
    else if (m.target_student_id) sid = m.target_student_id;
    else fail(400, 'Kimga bog‘lashni tanlang (Student ID).');
  } else if (p.decision === 'create') {
    login = p.login.trim().toLowerCase();
    need(LOGIN.test(login), 400, 'Login: 3–120 belgi (lotin harf, raqam, . _ - @).');
    const [r] = await query('select 1 from student_registry where student_id = $1', [login]);
    need(!r, 409, 'Bu Student ID reyestrda bor — «Bog‘lash»ni tanlang.');
    const [u] = await query('select 1 from users where login = $1', [login]);
    need(!u, 409, 'Bu login band.');
  }
  await query(
    `update import_matches set decision = $3, decision_student_id = $4, decision_user = $5,
            decision_login = $6, decided_by = $7, decided_at = now()
      where batch_id = $1 and actor = $2`,
    [batch, p.actor, p.decision, sid, uid, login, p.decision ? a.id : null],
  );
  await invalidatePlans(batch);
  await audit('import.decision', a.id, `${batch}/${p.actor}`, { decision: p.decision ?? 'clear' });
  return { ok: true };
}

/** Reyestrdan bitta nomzodi bor hisoblarni (guruh bo'yicha yoki hammasini) bir bosishda tasdiqlash. */
export async function confirmCandidates(a: Actor, batch: number, group: string | null) {
  permit(a, 'imports', 'update');
  await openBatch(batch);
  const rows = await query<MatchRow>(
    `select * from import_matches where batch_id = $1 and outcome = 'candidate' and decision is null
        and applied_at is null`,
    [batch],
  );
  const pick = rows.filter(
    (m) => group === null || groupKey(m.candidates[0]?.group) === groupKey(group),
  );
  if (pick.length)
    await query(
      `update import_matches set decision = 'link', decision_student_id = target_student_id,
              decision_user = case when target_student_id is null then target_user end,
              decided_by = $3, decided_at = now()
        where batch_id = $1 and actor = any($2) and decision is null`,
      [batch, pick.map((m) => m.actor), a.id],
    );
  await invalidatePlans(batch);
  await audit('import.bulk_confirm', a.id, String(batch), { count: pick.length });
  return { count: pick.length };
}

/* ---------------------------------- 3. yozuvsiz sinov (reja) ---------------------------------- */

export type PlanRow = {
  actor: string;
  name: string;
  group: string;
  learnerType: Bundle['learnerType'];
  legacyStatus: Bundle['status'];
  outcome: MatchResult['outcome'];
  reasons: string[];
  action: 'link' | 'create' | 'skip' | 'duplicate' | 'pending' | 'applied';
  target: {
    userId: string | null;
    studentId: string | null;
    login: string | null;
    name: string | null;
    group: string | null;
  } | null;
  /** nega yozilmaydi (pending) */
  why: string[];
  old: {
    academic: number;
    manualGrades: number;
    manualPoints: number;
    practice: number;
    xp: number;
    certificates: number;
    total: number | null;
    check: TotalCheck;
    components: number;
    files: number;
  };
  fresh: { xp: number; attempts: number } | null;
  xp: ReturnType<typeof combine> | null;
  sourceSha: string;
};
export type PlanGroup = {
  group: string;
  accounts: number;
  points: number;
  xp: number;
  scores: number;
  files: number;
  filesSha: string;
  totals: { match: number; mismatch: number; missing: number };
};
export type Plan = {
  sha: string;
  at: number;
  summary: {
    old: number;
    link: number;
    create: number;
    duplicate: number;
    pending: number;
    skip: number;
    applied: number;
    final: number;
  };
  groups: PlanGroup[];
  rows: PlanRow[];
};

const round1 = (n: number) => Math.round(n * 10) / 10;
function oldStats(b: Bundle, sc: ReturnType<typeof legacyScores>): PlanRow['old'] {
  const sum = (f: (r: ScoreRow) => boolean, v: (r: ScoreRow) => number = (r) => r.value ?? 0) =>
    round1(sc.rows.filter(f).reduce((k, r) => k + v(r), 0));
  return {
    academic: sum((r) => r.kind === 'academic'),
    manualGrades: sc.rows.filter((r) => r.rule === 'manual-grade').length,
    manualPoints: sum(
      (r) => r.rule === 'manual-grade',
      (r) => (r.value ?? 0) * MAN_PTS,
    ),
    practice: sc.rows.filter((r) => r.kind === 'practice').length,
    xp: sum((r) => r.kind === 'xp'),
    certificates: sc.rows.filter((r) => r.kind === 'certificate').length,
    total: sc.total,
    check: sc.check,
    components: sc.components,
    files: b.files.length,
  };
}
const xpKey = (e: { course_id: string | null; kind: string; target: string }) =>
  assignmentKey({
    course: e.course_id || LEGACY_COURSE,
    topic: e.target,
    attempt: 0,
    rule: 'xp:' + e.kind,
  });

export async function computePlan(batch: number): Promise<Plan> {
  const bundles = await loadBundles(batch);
  const matches = await query<MatchRow>('select * from import_matches where batch_id = $1', [
    batch,
  ]);
  const mBy = new Map(matches.map((m) => [m.actor, m]));
  const sids = [
    ...new Set(
      matches.flatMap((m) => [m.decision_student_id, m.target_student_id]).filter(Boolean),
    ),
  ];
  const uids = [
    ...new Set(
      matches.flatMap((m) => [m.decision_user, m.target_user, m.applied_user]).filter(Boolean),
    ),
  ] as string[];
  const logins = [...new Set(matches.map((m) => m.decision_login).filter(Boolean))];
  const reg = await query<{
    student_id: string;
    full_name: string;
    group_id: string | null;
    user_id: string | null;
  }>(
    `select r.student_id, r.full_name, r.group_id, u.id as user_id
       from student_registry r left join users u on u.login = r.student_id
      where r.student_id = any($1)`,
    [sids],
  );
  for (const r of reg) if (r.user_id && !uids.includes(r.user_id)) uids.push(r.user_id);
  const [users, loginRows, takenRows] = await Promise.all([
    query<{
      id: string;
      login: string | null;
      display_name: string;
      group_id: string | null;
      status: string;
      role: string;
    }>('select id, login, display_name, group_id, status, role from users where id = any($1)', [
      uids,
    ]),
    query<{ login: string }>('select login from users where login = any($1)', [logins]),
    query<{ user_id: string; actor: string }>(
      `select user_id, actor from legacy_accounts
       union select user_id, subject from external_identities where provider = 'legacy'`,
    ),
  ]);
  const regBy = new Map(reg.map((r) => [r.student_id, r]));
  const userBy = new Map(users.map((u) => [u.id, u]));
  const loginTaken = new Set(loginRows.map((r) => r.login));
  const takenBy = new Map<string, Set<string>>();
  for (const t of takenRows)
    takenBy.set(t.user_id, (takenBy.get(t.user_id) || new Set()).add(t.actor));

  const rows: PlanRow[] = bundles.map((b) => {
    const m = mBy.get(b.actor)!;
    const sc = legacyScores(b);
    let action: PlanRow['action'];
    let target: PlanRow['target'] = null;
    const why: string[] = [];
    const fromUser = (id: string | null) => {
      const u = id ? userBy.get(id) : undefined;
      return u
        ? {
            userId: u.id,
            studentId: null,
            login: u.login,
            name: u.display_name,
            group: u.group_id,
          }
        : null;
    };
    const fromRegistry = (sid: string) => {
      const r = regBy.get(sid);
      if (!r) return null;
      const u = fromUser(r.user_id);
      return u
        ? { ...u, studentId: sid }
        : { userId: null, studentId: sid, login: sid, name: r.full_name, group: r.group_id };
    };
    if (!m) action = 'pending';
    else if (m.applied_at) {
      action = 'applied';
      target = fromUser(m.applied_user);
    } else if (m.outcome === 'duplicate') action = 'duplicate';
    else if (m.decision === 'skip') action = 'skip';
    else if (m.decision === 'link' || (!m.decision && m.outcome === 'linked')) {
      action = 'link';
      const sid = m.decision ? m.decision_student_id : null;
      const uid = m.decision ? m.decision_user : m.target_user;
      target = sid ? fromRegistry(sid) : fromUser(uid);
      if (!target) why.push('target_missing');
    } else if (m.decision === 'create') {
      action = 'create';
      target = {
        userId: null,
        studentId: null,
        login: m.decision_login,
        name: b.name,
        group: b.learnerType === 'university' ? b.group : null,
      };
      if (m.decision_login && loginTaken.has(m.decision_login)) why.push('login_taken');
    } else {
      action = 'pending';
      why.push(...(m.reasons.filter((r) => BLOCKING.has(r)) || []));
      if (!why.length) why.push('needs_decision');
    }
    if (m && !m.applied_at && (action === 'link' || action === 'create')) {
      if (m.reasons.includes('changed_since_import')) why.push('changed_since_import');
      const u = target?.userId ? userBy.get(target.userId) : undefined;
      if (u) {
        if (u.status !== 'active') why.push('target_blocked');
        if (!LEARNER_ROLES.includes(u.role)) why.push('target_role');
        if ([...(takenBy.get(u.id) || [])].some((x) => x !== b.actor)) why.push('target_taken');
      }
    }
    if (why.length && action !== 'pending') action = 'pending';
    return {
      actor: b.actor,
      name: b.name,
      group: b.group,
      learnerType: b.learnerType,
      legacyStatus: b.status,
      outcome: m?.outcome ?? 'conflict',
      reasons: m?.reasons ?? [],
      action,
      target,
      why: [...new Set(why)],
      old: oldStats(b, sc),
      fresh: null,
      xp: null,
      sourceSha: b.sourceSha,
    };
  });
  // bitta odamga ikki eski hisob yozilmasin
  const tkey = (r: PlanRow) =>
    r.target?.userId
      ? 'u:' + r.target.userId
      : r.target?.studentId
        ? 's:' + r.target.studentId
        : r.target?.login
          ? 'l:' + r.target.login
          : null;
  const seen = new Map<string, number>();
  for (const r of rows)
    if (['link', 'create', 'applied'].includes(r.action) && tkey(r))
      seen.set(tkey(r)!, (seen.get(tkey(r)!) || 0) + 1);
  for (const r of rows)
    if ((r.action === 'link' || r.action === 'create') && (seen.get(tkey(r) || '') || 0) > 1) {
      r.action = 'pending';
      r.why = [...new Set(['same_person', ...r.why])];
    }
  // yangi tizimdagi natijalar: XP (point_events) va urinishlar — faqat ko'rsatish va yakuniy hisob uchun
  const targets = [...new Set(rows.map((r) => r.target?.userId).filter(Boolean))] as string[];
  const [events, attempts] = await Promise.all([
    query<{
      user_id: string;
      course_id: string | null;
      kind: string;
      target: string;
      points: number;
    }>(
      'select user_id, course_id, kind, target, points from point_events where user_id = any($1)',
      [targets],
    ),
    query<{ user_id: string; n: string }>(
      'select user_id, count(*) as n from attempts where user_id = any($1) group by user_id',
      [targets],
    ),
  ]);
  const evBy = new Map<string, typeof events>();
  for (const e of events) evBy.set(e.user_id, [...(evBy.get(e.user_id) || []), e]);
  const atBy = new Map(attempts.map((x) => [x.user_id, Number(x.n)]));
  const bBy = new Map(bundles.map((b) => [b.actor, b]));
  for (const r of rows) {
    const ev = r.target?.userId ? evBy.get(r.target.userId) || [] : [];
    r.fresh = r.target?.userId
      ? { xp: ev.reduce((k, e) => k + e.points, 0), attempts: atBy.get(r.target.userId) || 0 }
      : r.target
        ? { xp: 0, attempts: 0 }
        : null;
    if (r.action === 'link' || r.action === 'create' || r.action === 'applied') {
      const oldXp = legacyScores(bBy.get(r.actor)!)
        .rows.filter((x) => x.kind === 'xp')
        .map((x) => ({ key: assignmentKey(x), value: x.value }));
      r.xp = combine(
        oldXp,
        ev.map((e) => ({ key: xpKey(e), value: e.points })),
        true,
      );
    }
  }
  const count = (k: PlanRow['action']) => rows.filter((r) => r.action === k).length;
  const summary = {
    old: rows.length,
    link: count('link'),
    create: count('create'),
    duplicate: count('duplicate'),
    pending: count('pending'),
    skip: count('skip'),
    applied: count('applied'),
    final: count('link') + count('create') + count('applied'),
  };
  const groups = new Map<string, PlanGroup & { shas: string[] }>();
  for (const r of rows) {
    if (!['link', 'create', 'applied'].includes(r.action)) continue;
    const b = bBy.get(r.actor)!;
    const g = groups.get(r.group) || {
      group: r.group,
      accounts: 0,
      points: 0,
      xp: 0,
      scores: 0,
      files: 0,
      filesSha: '',
      totals: { match: 0, mismatch: 0, missing: 0 },
      shas: [],
    };
    g.accounts++;
    g.points = round1(g.points + r.old.components);
    g.xp = round1(g.xp + r.old.xp);
    g.scores += legacyScores(b).rows.length;
    g.files += b.files.length;
    g.shas.push(...b.files.map((f) => f.sha256));
    if (r.old.check !== 'none') g.totals[r.old.check]++;
    groups.set(r.group, g);
  }
  const groupList = [...groups.values()]
    .map(({ shas, ...g }) => ({ ...g, filesSha: fingerprint(shas.sort()) }))
    .sort((x, y) => (x.group < y.group ? -1 : x.group > y.group ? 1 : 0));
  const sha = fingerprint(
    rows.map((r) => [
      r.actor,
      r.action,
      r.target?.userId ?? null,
      r.target?.studentId ?? null,
      r.target?.login ?? null,
      r.sourceSha,
    ]),
  );
  return { sha, at: Date.now(), summary, groups: groupList, rows };
}

/** «Yozuvsiz sinov»: hech narsa yozilmaydi, faqat reja va uning izi saqlanadi. */
export async function dryRun(a: Actor, batch: number) {
  permit(a, 'imports', 'update');
  await openBatch(batch);
  const plan = await computePlan(batch);
  await query(
    `update import_batches set plan = $2, plan_sha256 = $3, planned_at = now()
      where id = $1 and status in ('staged', 'applied')`,
    [batch, JSON.stringify(plan), plan.sha],
  );
  await audit('import.dry_run', a.id, String(batch), {
    link: plan.summary.link,
    create: plan.summary.create,
    pending: plan.summary.pending,
  });
  return plan;
}

/* ---------------------------------- 4. tasdiq va yozish ---------------------------------- */

async function reauth(
  a: Actor,
  p: { password: string; code: string },
  denied: string,
  target: string,
) {
  requireNotLimited(['password', a.id]);
  const [user] = await query<{ password_hash: string | null }>(
    'select password_hash from users where id = $1',
    [a.id],
  );
  if (!(await verifyPassword(user?.password_hash, p.password))) {
    hit('password', a.id);
    await audit(denied, a.id, target, { reason: 'password' });
    fail(400, 'Parol noto‘g‘ri.');
  }
  if ((await mfaStatus(a.id)).enabled && !(await checkSecondFactor(a.id, p.code))) {
    hit('password', a.id);
    await audit(denied, a.id, target, { reason: 'mfa' });
    fail(400, 'Ikki bosqichli kirish kodi noto‘g‘ri.', 'MFA_CODE');
  }
}

type Stats = { accounts: number; users: number; scores: number; files: number; skipped: number };
const ledger = (c: PoolClient, batch: number, actor: string, kind: string, ref: string) =>
  c.query('insert into import_writes (batch_id, actor, kind, ref) values ($1, $2, $3, $4)', [
    batch,
    actor,
    kind,
    ref,
  ]);

async function createUser(
  c: PoolClient,
  u: {
    login: string;
    name: string;
    group: string;
    learnerType: 'university' | 'independent';
    email: string | null;
  },
) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const role = u.learnerType === 'university' && u.group ? 'student' : 'independent';
  const rec = { ...userRecord({ id, name: u.name, role, group: u.group }), legacyImported: true };
  if (u.group)
    await c.query(
      `insert into groups (id, title, data) values ($1, $1, jsonb_build_object('id', $1::text, 'title', $1::text))
         on conflict (id) do nothing`,
      [u.group],
    );
  await c.query(
    `insert into users (id, login, display_name, role, group_id, learner_type, email, email_verified_at, data)
     values ($1, $2, $3, $4, $5, $6, $7, case when $7::text is null then null else now() end, $8)`,
    [
      id,
      u.login,
      rec.name,
      role,
      rec.classId || null,
      rec.learnerType,
      u.email,
      JSON.stringify(rec),
    ],
  );
  // eski tizimdagi guruhli hisob — asosiy kurs o'quvchisi
  if (rec.classId) await groupAssigned(c, id, rec.classId);
  return id;
}

/** Bitta eski hisobni yozish (tranzaksiya ichida). Holat rejadan keyin o'zgargan bo'lsa — yozilmaydi, nizo bo'ladi. */
async function applyRow(
  c: PoolClient,
  batch: number,
  r: PlanRow,
  b: Bundle,
  store: FileStore,
  placed: string[],
  stats: Stats,
) {
  const [m] = (
    await c.query<{ applied_at: Date | null }>(
      'select applied_at from import_matches where batch_id = $1 and actor = $2 for update',
      [batch, r.actor],
    )
  ).rows;
  if (!m || m.applied_at) return;
  const refuse = async (reason: string) => {
    stats.skipped++;
    await c.query(
      `update import_matches set outcome = 'conflict', reasons = array_prepend($3::text, reasons),
              decision = null, decided_by = null, decided_at = null
        where batch_id = $1 and actor = $2`,
      [batch, r.actor, reason],
    );
  };
  const [prev] = (await c.query('select 1 from legacy_accounts where actor = $1', [r.actor])).rows;
  if (prev) return refuse('already_imported');
  let userId = r.target?.userId ?? null;
  let created = false;
  if (!userId) {
    const login = (r.action === 'link' ? r.target?.studentId : r.target?.login) || '';
    const [u] = (await c.query<{ id: string }>('select id from users where login = $1', [login]))
      .rows;
    if (u && r.action === 'create') return refuse('login_taken');
    if (u) userId = u.id;
    else {
      const verified = r.action === 'create' && b.verifiedEmails.includes(login) ? login : null;
      const emailFree =
        verified &&
        !(await c.query('select 1 from users where email = $1', [verified])).rows.length;
      userId = await createUser(c, {
        login,
        name: r.target?.name || b.name || login,
        group:
          r.action === 'link'
            ? r.target?.group || ''
            : b.learnerType === 'university'
              ? b.group
              : '',
        learnerType: r.action === 'link' ? 'university' : b.learnerType,
        email: emailFree ? verified : null,
      });
      created = true;
      stats.users++;
      await ledger(c, batch, r.actor, 'user', userId);
    }
  }
  const [u] = (
    await c.query<{ status: string; role: string }>(
      'select status, role from users where id = $1 for update',
      [userId],
    )
  ).rows;
  if (!u || u.status !== 'active') return refuse('target_blocked');
  if (!LEARNER_ROLES.includes(u.role)) return refuse('target_role');
  if (!created) {
    const other = (
      await c.query(
        `select 1 from legacy_accounts where user_id = $1 and actor <> $2
         union all select 1 from external_identities where provider = 'legacy' and user_id = $1 and subject <> $2`,
        [userId, r.actor],
      )
    ).rows;
    if (other.length) return refuse('target_taken');
  }
  const ident = (
    await c.query<{ id: string }>(
      `insert into external_identities (user_id, provider, subject, verified_at)
       values ($1, 'legacy', $2, now()) on conflict do nothing returning id`,
      [userId, r.actor],
    )
  ).rows[0];
  if (ident) await ledger(c, batch, r.actor, 'identity', String(ident.id));
  else {
    const [mine] = (
      await c.query(
        `select 1 from external_identities where provider = 'legacy' and subject = $1 and user_id = $2`,
        [r.actor, userId],
      )
    ).rows;
    if (!mine) throw new ApiError(409, 'Eski ID boshqa hisobga bog‘langan.');
  }
  const sc = legacyScores(b);
  const s = b.student as Record<string, unknown> | null;
  const reg = Number(s?.at ?? b.user?.createdAt);
  await c.query(
    `insert into legacy_accounts (user_id, actor, batch_id, group_id, learner_type, legacy_status,
       registered_at, total, total_check, components, source_sha256)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      userId,
      r.actor,
      batch,
      b.group || null,
      b.learnerType,
      b.status,
      Number.isFinite(reg) && reg > 0 && reg < 4102444800000 ? new Date(reg) : null,
      sc.total,
      sc.check,
      sc.components,
      b.sourceSha,
    ],
  );
  await ledger(c, batch, r.actor, 'account', r.actor);
  stats.accounts++;
  const inserted = await insertMany(
    c,
    'legacy_scores',
    [
      'batch_id',
      'user_id',
      'kind',
      'course_id',
      'topic',
      'attempt',
      'source',
      'source_id',
      'rule',
      'value',
      'max',
      'at',
      'data',
    ],
    sc.rows.map((x) => [
      batch,
      userId,
      x.kind,
      x.course,
      x.topic,
      x.attempt,
      x.source,
      x.sourceId,
      x.rule,
      x.value,
      x.max,
      x.at && x.at > 0 && x.at < 4102444800000 ? new Date(x.at) : null,
      JSON.stringify(x.data),
    ]),
    'on conflict do nothing',
  );
  stats.scores += inserted;
  await ledger(c, batch, r.actor, 'score', `${inserted}/${sc.rows.length}`);
  for (const f of b.files) {
    const [row] = (
      await c.query<{ data: Buffer; content_type: string; sha256: string }>(
        'select data, content_type, sha256 from import_files where batch_id = $1 and file_key = $2',
        [batch, f.fileKey],
      )
    ).rows;
    if (!row) continue;
    const put = await store.place(row.data);
    placed.push(put.id);
    if (put.sha256 !== row.sha256) throw new Error('Fayl nazorat summasi mos emas');
    await c.query(
      `insert into files (id, owner_id, purpose, content_type, size, sha256)
       values ($1, $2, 'legacy-receipt', $3, $4, $5)`,
      [put.id, userId, row.content_type, put.size, put.sha256],
    );
    await ledger(c, batch, r.actor, 'file', put.id);
    stats.files++;
  }
  await c.query(
    'update import_matches set applied_at = now(), applied_user = $3 where batch_id = $1 and actor = $2',
    [batch, r.actor, userId],
  );
}

/** Tasdiqlash va yozish. Partiya «applying» holatida qolgan bo'lsa (uzilish) — tasdiqlangan rejaning yozilmagan
    qismidan davom etadi. opts.stopAfterChunks — faqat sinov uchun (uzilishni taqlid qiladi). */
export async function applyBatch(
  a: Actor,
  batch: number,
  p: { planSha: string; password: string; code: string },
  opts: { stopAfterChunks?: number } = {},
) {
  permit(a, 'imports', 'update');
  need(SHA.test(p.planSha), 400, 'Reja izi noto‘g‘ri.');
  await reauth(a, p, 'import.apply_denied', String(batch));
  const b = await getBatch(batch);
  let plan: Plan;
  if (b.status === 'applying') {
    if (!b.plan || b.approved_sha256 !== p.planSha)
      fail(409, 'Tasdiqlangan reja boshqa. Sahifani yangilang.', 'PLAN_CHANGED');
    plan = b.plan!;
    await audit('import.resumed', a.id, String(batch));
  } else {
    need(
      b.status === 'staged' || b.status === 'applied',
      409,
      'Bu partiyani endi yozib bo‘lmaydi.',
    );
    plan = await computePlan(batch);
    if (plan.sha !== p.planSha)
      fail(
        409,
        'Reja o‘zgargan (yangi qaror, reyestr yoki hisob). Yozuvsiz sinovni qayta ko‘ring.',
        'PLAN_CHANGED',
      );
    need(
      plan.summary.link + plan.summary.create > 0,
      400,
      'Yoziladigan hisob yo‘q: avval nizolarni hal qiling.',
    );
    const moved = await query(
      `update import_batches set status = 'applying', plan = $2, plan_sha256 = $3, planned_at = now(),
              approved_sha256 = $3, approved_by = $4, approved_at = now(), error = null
        where id = $1 and status = $5 returning id`,
      [batch, JSON.stringify(plan), plan.sha, a.id, b.status],
    );
    if (moved.length !== 1)
      fail(409, 'Partiya holati o‘zgardi. Sahifani yangilang.', 'PLAN_CHANGED');
    await audit('import.approved', a.id, String(batch), {
      link: plan.summary.link,
      create: plan.summary.create,
      plan: plan.sha.slice(0, 16),
    });
  }
  const todo = plan.rows.filter((r) => r.action === 'link' || r.action === 'create');
  const bundles = new Map((await loadBundles(batch)).map((x) => [x.actor, x]));
  const store = fileStore();
  const stats: Stats = { accounts: 0, users: 0, scores: 0, files: 0, skipped: 0 };
  let chunks = 0;
  for (let i = 0; i < todo.length; i += APPLY_CHUNK) {
    const placed: string[] = [];
    try {
      await inTx(async (c) => {
        const [st] = (
          await c.query<{ status: string }>(
            'select status from import_batches where id = $1 for update',
            [batch],
          )
        ).rows;
        if (st?.status !== 'applying') throw new ApiError(409, 'Partiya yozish holatida emas.');
        for (const r of todo.slice(i, i + APPLY_CHUNK)) {
          const bundle = bundles.get(r.actor);
          if (bundle) await applyRow(c, batch, r, bundle, store, placed, stats);
        }
      });
      chunks++;
      if (opts.stopAfterChunks !== undefined && chunks >= opts.stopAfterChunks)
        if (i + APPLY_CHUNK < todo.length)
          throw new ApiError(503, 'Yozish uzildi (sinov).', 'IMPORT_INTERRUPTED');
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'IMPORT_INTERRUPTED'))
        await Promise.all(placed.map((id) => store.discard(id).catch(() => {})));
      const msg = e instanceof Error ? e.message.slice(0, 300) : 'Noma’lum xato';
      await query('update import_batches set error = $2 where id = $1', [batch, msg]).catch(
        () => {},
      );
      await audit('import.interrupted', a.id, String(batch), { done: Math.min(i, todo.length) });
      throw e;
    }
  }
  const report = await verifyBatch(batch);
  await query(
    `update import_batches set status = 'applied', finished_at = now(), report = $2, error = null
      where id = $1 and status = 'applying'`,
    [batch, JSON.stringify(report)],
  );
  await audit('import.applied', a.id, String(batch), {
    accounts: stats.accounts,
    users: stats.users,
    files: stats.files,
    skipped: stats.skipped,
    ok: report.ok,
  });
  return { status: 'applied' as const, stats, report };
}

/* ---------------------------------- solishtirish (guruh kesimida) ---------------------------------- */

type Side = {
  accounts: number;
  points: number;
  xp: number;
  scores: number;
  files: number;
  filesSha: string;
};
export type Report = {
  at: number;
  ok: boolean;
  groups: { group: string; expected: Side; actual: Side; ok: boolean }[];
  totals: { match: number; mismatch: number; missing: number };
};

/** Yozilgandan keyin: eksportdagi (kutilgan) va bazadagi (haqiqiy) hisob, ball, XP va fayl nazorat summasi. */
export async function verifyBatch(batch: number): Promise<Report> {
  const bundles = await loadBundles(batch);
  const applied = new Set(
    (
      await query<{ actor: string }>(
        'select actor from import_matches where batch_id = $1 and applied_at is not null',
        [batch],
      )
    ).map((r) => r.actor),
  );
  const empty = (): Side & { shas: string[] } => ({
    accounts: 0,
    points: 0,
    xp: 0,
    scores: 0,
    files: 0,
    filesSha: '',
    shas: [],
  });
  const expected = new Map<string, ReturnType<typeof empty>>();
  const totals = { match: 0, mismatch: 0, missing: 0 };
  for (const b of bundles) {
    if (!applied.has(b.actor)) continue;
    const sc = legacyScores(b);
    const g = expected.get(b.group) || empty();
    g.accounts++;
    g.points = round1(g.points + sc.components);
    g.xp = round1(
      g.xp + sc.rows.filter((r) => r.kind === 'xp').reduce((k, r) => k + (r.value ?? 0), 0),
    );
    g.scores += sc.rows.length;
    g.files += b.files.length;
    g.shas.push(...b.files.map((f) => f.sha256));
    expected.set(b.group, g);
    if (sc.check !== 'none') totals[sc.check]++;
  }
  const [acc, pts, files] = await Promise.all([
    query<{ g: string; n: string }>(
      `select coalesce(group_id, '') as g, count(*) as n from legacy_accounts where batch_id = $1 group by 1`,
      [batch],
    ),
    query<{ g: string; points: string; xp: string; n: string }>(
      `select coalesce(a.group_id, '') as g,
              coalesce(sum(case when s.kind = 'academic' then s.value
                                when s.rule = 'manual-grade' then s.value * $2
                                when s.rule = 'live-prize' then s.value else 0 end), 0) as points,
              coalesce(sum(case when s.kind = 'xp' then s.value else 0 end), 0) as xp,
              count(*) as n
         from legacy_scores s join legacy_accounts a on a.user_id = s.user_id and a.batch_id = s.batch_id
        where s.batch_id = $1 group by 1`,
      [batch, MAN_PTS],
    ),
    query<{ g: string; id: string }>(
      `select coalesce(a.group_id, '') as g, w.ref as id
         from import_writes w join legacy_accounts a on a.actor = w.actor and a.batch_id = w.batch_id
        where w.batch_id = $1 and w.kind = 'file'`,
      [batch],
    ),
  ]);
  const actual = new Map<string, ReturnType<typeof empty>>();
  const side = (g: string) => actual.get(g) || (actual.set(g, empty()), actual.get(g)!);
  for (const r of acc) side(r.g).accounts = Number(r.n);
  for (const r of pts) {
    const s = side(r.g);
    s.points = round1(Number(r.points));
    s.xp = round1(Number(r.xp));
    s.scores = Number(r.n);
  }
  // fayllar diskdan qayta o'qiladi: bazadagi SHA-256 bilan mos kelmasa — sanalmaydi
  const store = fileStore();
  for (const f of files) {
    const got = await store.get(f.id).catch(() => null);
    if (!got) continue;
    const s = side(f.g);
    s.files++;
    s.shas.push(got.meta.sha256);
  }
  const fin = (x: ReturnType<typeof empty>): Side => {
    const { shas, ...rest } = x;
    return { ...rest, filesSha: fingerprint([...shas].sort()) };
  };
  const keys = [...new Set([...expected.keys(), ...actual.keys()])].sort();
  const groups = keys.map((g) => {
    const e = fin(expected.get(g) || empty());
    const a = fin(actual.get(g) || empty());
    return { group: g, expected: e, actual: a, ok: stableEq(e, a) };
  });
  return { at: Date.now(), ok: groups.every((g) => g.ok), groups, totals };
}
const stableEq = (x: Side, y: Side) =>
  x.accounts === y.accounts &&
  x.points === y.points &&
  x.xp === y.xp &&
  x.scores === y.scores &&
  x.files === y.files &&
  x.filesSha === y.filesSha;

/* ---------------------------------- 5. bekor qilish ---------------------------------- */

/** AYNAN shu partiya yozganlarini o'chirish (parol + 2FA). Keyin yozilgan yangi natijalar tegilmaydi. */
export async function rollbackBatch(
  a: Actor,
  batch: number,
  p: { password: string; code: string },
) {
  permit(a, 'imports', 'delete');
  await reauth(a, p, 'import.rollback_denied', String(batch));
  const b = await getBatch(batch);
  need(
    ['applied', 'applying', 'rolling_back'].includes(b.status),
    409,
    'Bu partiya yozilmagan yoki allaqachon bekor qilingan.',
  );
  await query(`update import_batches set status = 'rolling_back' where id = $1`, [batch]);
  const writes = await query<{ kind: string; ref: string }>(
    'select kind, ref from import_writes where batch_id = $1',
    [batch],
  );
  const refs = (k: string) => writes.filter((w) => w.kind === k).map((w) => w.ref);
  const result = await inTx(async (c) => {
    const scores = (await c.query('delete from legacy_scores where batch_id = $1', [batch]))
      .rowCount;
    const accounts = (await c.query('delete from legacy_accounts where batch_id = $1', [batch]))
      .rowCount;
    await c.query(
      `delete from external_identities where provider = 'legacy' and id = any($1::bigint[])`,
      [refs('identity')],
    );
    const files = (
      await c.query<{ id: string }>('delete from files where id = any($1) returning id', [
        refs('file'),
      ])
    ).rows.map((r) => r.id);
    // shu partiya yaratgan hisoblar: keyin faollik bo'lsa (parol qo'ygan, ball, urinish …) — hisob qoladi
    const users = refs('user');
    const kept = (
      await c.query<{ id: string }>(
        `select id from users u where id = any($1) and (
           password_hash is not null
           or exists (select 1 from sessions s where s.user_id = u.id)
           or exists (select 1 from point_events x where x.user_id = u.id)
           or exists (select 1 from attempts x where x.user_id = u.id)
           or exists (select 1 from progress x where x.user_id = u.id)
           or exists (select 1 from enrollments x where x.user_id = u.id)
           or exists (select 1 from corrections x where x.user_id = u.id)
           or exists (select 1 from legacy_accounts x where x.user_id = u.id)
           or exists (select 1 from files x where x.owner_id = u.id and x.deleted_at is null))`,
        [users],
      )
    ).rows.map((r) => r.id);
    const removed = (
      await c.query('delete from users where id = any($1) and not (id = any($2))', [users, kept])
    ).rowCount;
    await c.query(
      'update import_matches set applied_at = null, applied_user = null where batch_id = $1',
      [batch],
    );
    await c.query(
      `update import_batches set status = 'rolled_back', rolled_back_by = $2, rolled_back_at = now(),
              error = null where id = $1`,
      [batch, a.id],
    );
    return {
      scores: scores || 0,
      accounts: accounts || 0,
      files: files.length,
      usersRemoved: removed || 0,
      usersKept: kept.length,
      fileIds: files,
    };
  });
  const store = fileStore();
  for (const id of result.fileIds) await store.discard(id).catch(() => {});
  const { fileIds: _ids, ...out } = result;
  void _ids;
  await audit('import.rolled_back', a.id, String(batch), out);
  return out;
}

/* ---------------------------------- ko'rinishlar ---------------------------------- */

const ms = (d: Date | null) => (d ? new Date(d).getTime() : null);

export async function importView(a: Actor, batchId?: number) {
  permit(a, 'imports', 'read');
  const s = importSettings();
  const [reg] = await query<{ n: string; groups: string; at: Date | null }>(
    'select count(*) as n, count(distinct group_id) as groups, max(updated_at) as at from student_registry',
  );
  const batches = await query<BatchRow & { actors: string; applied: string; open: string }>(
    `select b.*,
            (select count(*) from import_matches m where m.batch_id = b.id) as actors,
            (select count(*) from import_matches m where m.batch_id = b.id and m.applied_at is not null) as applied,
            (select count(*) from import_matches m where m.batch_id = b.id and m.applied_at is null
                and m.decision is null and m.outcome in ('candidate', 'new', 'conflict')) as open
       from import_batches b order by b.id desc limit 20`,
  );
  const list = batches.map((b) => ({
    id: Number(b.id),
    sha256: b.file_sha256,
    size: Number(b.file_size),
    origin: b.origin,
    exportedAt: ms(b.exported_at),
    complete: b.export_complete,
    status: b.status,
    createdAt: ms(b.created_at)!,
    finishedAt: ms(b.finished_at),
    rolledBackAt: ms(b.rolled_back_at),
    error: b.error,
    actors: Number(b.actors),
    applied: Number(b.applied),
    open: Number(b.open),
  }));
  return {
    settings: {
      keyConfigured: !!s.key,
      keyId: s.key?.id ?? null,
      maxMb: s.maxMb,
      partBytes: PART_BYTES,
    },
    registry: {
      rows: Number(reg?.n || 0),
      groups: Number(reg?.groups || 0),
      at: ms(reg?.at ?? null),
    },
    batches: list,
    batch: batchId ? await batchDetail(batchId) : null,
  };
}
export type ImportView = Awaited<ReturnType<typeof importView>>;

async function batchDetail(id: number) {
  const b = await getBatch(id);
  const bundles = await loadBundles(id);
  const matches = new Map(
    (await query<MatchRow>('select * from import_matches where batch_id = $1', [id])).map((m) => [
      m.actor,
      m,
    ]),
  );
  const rows = bundles.map((x) => {
    const m = matches.get(x.actor);
    const sc = legacyScores(x);
    return {
      actor: x.actor,
      name: x.name,
      group: x.group,
      learnerType: x.learnerType,
      legacyStatus: x.status,
      total: sc.total,
      check: sc.check,
      components: sc.components,
      files: x.files.length,
      outcome: m?.outcome ?? 'conflict',
      reasons: m?.reasons ?? [],
      evidence: m?.evidence ?? null,
      targetUser: m?.target_user ?? null,
      targetStudentId: m?.target_student_id ?? null,
      candidates: m?.candidates ?? [],
      decision: m?.decision ?? null,
      decisionStudentId: m?.decision_student_id ?? null,
      decisionUser: m?.decision_user ?? null,
      decisionLogin: m?.decision_login ?? null,
      applied: !!m?.applied_at,
    };
  });
  const by = (o: string) => rows.filter((r) => r.outcome === o).length;
  return {
    id: Number(b.id),
    status: b.status,
    sha256: b.file_sha256,
    size: Number(b.file_size),
    origin: b.origin,
    exportedAt: ms(b.exported_at),
    complete: b.export_complete,
    sources: b.sources,
    createdAt: ms(b.created_at)!,
    finishedAt: ms(b.finished_at),
    rolledBackAt: ms(b.rolled_back_at),
    error: b.error,
    counts: {
      all: rows.length,
      linked: by('linked'),
      candidate: by('candidate'),
      new: by('new'),
      conflict: by('conflict'),
      duplicate: by('duplicate'),
      decided: rows.filter((r) => r.decision).length,
      applied: rows.filter((r) => r.applied).length,
    },
    plan: b.plan,
    approvedSha: b.status === 'applying' ? b.approved_sha256 : null,
    report: b.report,
    rows,
  };
}

/** Talabaning o'z eski tarixi: yangi natijalardan alohida (umumiy ball faqat solishtirish uchun). */
export async function myLegacy(a: Actor) {
  // faqat o'z yozuvi o'qiladi: «Baho, ball, urinish» ruxsati bo'lsa yetarli (xodim uchun ham 2FA talab qilinmaydi —
  // boshqa birovning ma'lumoti berilmaydi)
  need(allows(a.role, 'grades', 'read'), 403, forbiddenMessage);
  const [acc] = await query<{
    group_id: string | null;
    learner_type: string | null;
    total: string | null;
    total_check: TotalCheck;
    components: string;
    imported_at: Date;
    registered_at: Date | null;
  }>(
    `select group_id, learner_type, total, total_check, components, imported_at, registered_at
       from legacy_accounts where user_id = $1 order by imported_at limit 1`,
    [a.id],
  );
  if (!acc) return { imported: false as const };
  const [scores, events] = await Promise.all([
    query<{
      kind: ScoreRow['kind'];
      course_id: string;
      topic: string;
      attempt: number;
      rule: string;
      value: string | null;
      max: string | null;
      at: Date | null;
      data: Record<string, unknown>;
    }>(
      `select kind, course_id, topic, attempt, rule, value, max, at, data from legacy_scores
        where user_id = $1 order by kind, course_id, topic, attempt, rule`,
      [a.id],
    ),
    query<{ course_id: string | null; kind: string; target: string; points: number }>(
      'select course_id, kind, target, points from point_events where user_id = $1',
      [a.id],
    ),
  ]);
  const num = (v: string | null) => (v === null ? null : Number(v));
  const view = (k: ScoreRow['kind']) =>
    scores
      .filter((r) => r.kind === k)
      .map((r) => ({
        course: r.course_id,
        topic: r.topic,
        attempt: r.attempt,
        rule: r.rule,
        value: num(r.value),
        max: num(r.max),
        at: ms(r.at),
        passed: typeof r.data?.passed === 'boolean' ? (r.data.passed as boolean) : null,
      }));
  const xp = combine(
    scores
      .filter((r) => r.kind === 'xp')
      .map((r) => ({
        key: assignmentKey({
          course: r.course_id,
          topic: r.topic,
          attempt: r.attempt,
          rule: r.rule,
        }),
        value: num(r.value),
      })),
    events.map((e) => ({ key: xpKey(e), value: e.points })),
    true,
  );
  return {
    imported: true as const,
    importedAt: ms(acc.imported_at)!,
    registeredAt: ms(acc.registered_at),
    group: acc.group_id,
    total: num(acc.total),
    totalCheck: acc.total_check,
    components: Number(acc.components),
    academic: view('academic'),
    manual: view('manual'),
    practice: view('practice'),
    certificates: view('certificate'),
    xp,
  };
}
export type MyLegacy = Awaited<ReturnType<typeof myLegacy>>;
