import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Actor } from '../../types';
import { ApiError, check } from '../auth';
import { permit } from './access';
import { audit } from './audit';
import { query } from './db';
import { enqueue } from './jobs';
import { checkSecondFactor, mfaStatus } from './mfa';
import { verifyPassword } from './password';
import { hit, requireNotLimited } from './sessions';

/* 💾 «Zaxiralar» sahifasi (mustaqil rejim, faqat administrator; modul `backups`). Zaxirani ishchi yozadi
   (scripts/unistay-backup.mjs, «backup.daily»), bu yerda:
   • holat: oxirgi muvaffaqiyatli zaxira, manbalar (jadvallar, qatorlar, fayllar), hajm, SHA-256, ikkinchi nusxa,
     oxirgi tiklash sinovi va xato matni — backup_runs jurnalidan;
   • diskdagi arxivlar ro'yxati (asosiy va ikkinchi papka);
   • «Hozir zaxiralash» — navbatga ish qo'yadi (ishchi bajaradi);
   • yuklab olish — parol va 2FA kodi QAYTA so'raladi, har urinish audit jurnaliga yoziladi. Arxiv shifrlangan,
     uni faqat egasidagi yopiq kalit ochadi.
   Ilova zaxira papkasini faqat o'qiydi (compose.yaml: `:ro`). */

const NAME = /^unistay-(\d{8})-(\d{6})(-qisman)?\.usb2$/;
/** Shu muddatdan uzoq to'liq zaxira bo'lmasa — «eskirgan» (kuniga bir marta + 12 soat zaxira). */
export const STALE_HOURS = 36;

const dir = () => process.env.UNISTAY_BACKUP_DIR || '';
const copyDir = () => process.env.UNISTAY_BACKUP_COPY_DIR || '';

function keyId(b64: string) {
  try {
    const der = Buffer.from(b64.trim(), 'base64');
    const key = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
    if (key.asymmetricKeyType !== 'x25519') return null;
    return crypto.createHash('sha256').update(der).digest('hex').slice(0, 16);
  } catch {
    return null;
  }
}

export function backupSettings(env: Record<string, string | undefined> = process.env) {
  const key = env.UNISTAY_BACKUP_PUBLIC_KEY ? keyId(env.UNISTAY_BACKUP_PUBLIC_KEY) : null;
  return {
    configured: !!(env.UNISTAY_BACKUP_DIR && key),
    dir: !!env.UNISTAY_BACKUP_DIR,
    key: env.UNISTAY_BACKUP_PUBLIC_KEY ? (key ? 'ok' : 'bad') : 'missing',
    keyId: key,
    copy: !!env.UNISTAY_BACKUP_COPY_DIR,
    time: env.UNISTAY_BACKUP_TIME || '03:30',
    keep: env.UNISTAY_BACKUP_KEEP || '7d,4w,3m',
    alert: !!(env.UNISTAY_BACKUP_ALERT_TO && env.UNISTAY_MAIL_URL),
  };
}

type Run = {
  id: string;
  started_at: Date;
  finished_at: Date | null;
  status: 'running' | 'ok' | 'partial' | 'failed';
  started_by: string | null;
  archive: string | null;
  size: string | null;
  sha256: string | null;
  sources: {
    rows?: number;
    tables?: Record<string, { rows: number }>;
    files?: { count: number; bytes: number; missing: number };
  };
  copy: string | null;
  error: string | null;
  restore_tested_at: Date | null;
  restore_ms: number | null;
  restore_status: string | null;
  alerted_at: Date | null;
};
const time = (d: Date | null) => (d ? d.getTime() : null);
function runView(r: Run) {
  const tables = r.sources?.tables || {};
  return {
    id: Number(r.id),
    startedAt: time(r.started_at)!,
    finishedAt: time(r.finished_at),
    status: r.status,
    manual: !!r.started_by,
    archive: r.archive,
    size: r.size === null ? null : Number(r.size),
    sha256: r.sha256,
    sources: {
      tables: Object.keys(tables).length,
      rows: r.sources?.rows ?? null,
      accounts: tables.users?.rows ?? null,
      scores: tables.point_events?.rows ?? null,
      files: r.sources?.files ?? null,
    },
    copy: r.copy,
    error: r.error,
    restore: r.restore_tested_at
      ? { at: time(r.restore_tested_at)!, ms: r.restore_ms, status: r.restore_status }
      : null,
    alerted: !!r.alerted_at,
  };
}

/** Diskdagi arxivlar (nomi, vaqti, hajmi, to'liq/qisman, ikkinchi joyda bormi). */
async function archives() {
  const read = async (d: string) =>
    d ? (await fsp.readdir(d).catch(() => [] as string[])).filter((n) => NAME.test(n)) : [];
  const [main, copies] = await Promise.all([read(dir()), read(copyDir())]);
  const copied = new Set(copies);
  const out = [];
  for (const name of main) {
    const m = NAME.exec(name)!;
    const st = await fsp.stat(path.join(dir(), name)).catch(() => null);
    if (!st) continue;
    out.push({
      name,
      at: Date.UTC(
        +m[1].slice(0, 4),
        +m[1].slice(4, 6) - 1,
        +m[1].slice(6, 8),
        +m[2].slice(0, 2),
        +m[2].slice(2, 4),
        +m[2].slice(4, 6),
      ),
      size: st.size,
      complete: !m[3],
      copied: copied.has(name),
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Umumiy holat: ok | stale (36 soatdan beri to'liq zaxira yo'q) | failed (oxirgi urinish xato) | off. */
export function overall(
  settings: { configured: boolean },
  lastOk: { finishedAt: number | null } | null,
  last: { status: string } | null,
  now = Date.now(),
) {
  if (!settings.configured) return 'off' as const;
  if (last && (last.status === 'failed' || last.status === 'partial')) return 'failed' as const;
  if (!lastOk?.finishedAt || now - lastOk.finishedAt > STALE_HOURS * 3600_000)
    return 'stale' as const;
  return 'ok' as const;
}

export async function backupsView(a: Actor) {
  permit(a, 'backups', 'read');
  const settings = backupSettings();
  const runs = (
    await query<Run>('select * from backup_runs order by started_at desc, id desc limit 20')
  ).map(runView);
  const [lastOkRow] = await query<Run>(
    `select * from backup_runs where status = 'ok' order by started_at desc, id desc limit 1`,
  );
  const [restoreRow] = await query<Run>(
    `select * from backup_runs where restore_tested_at is not null
      order by restore_tested_at desc limit 1`,
  );
  const lastOk = lastOkRow ? runView(lastOkRow) : null;
  const last = runs.find((r) => r.status !== 'running') || null;
  const [queued] = await query<{ n: string }>(
    `select count(*) as n from jobs where kind = 'backup.daily' and done_at is null and failed_at is null
        and run_at <= now() + interval '1 minute'`,
  );
  return {
    settings,
    state: overall(settings, lastOk, last),
    staleHours: STALE_HOURS,
    lastOk,
    last,
    restore: restoreRow ? runView(restoreRow).restore : null,
    running: runs.some((r) => r.status === 'running') || Number(queued?.n || 0) > 0,
    runs: runs.slice(0, 10),
    archives: await archives(),
  };
}
export type BackupsView = Awaited<ReturnType<typeof backupsView>>;

/** «Hozir zaxiralash»: ishchiga ish (bir daqiqada bittadan ortiq emas). */
export async function requestBackup(a: Actor) {
  permit(a, 'backups', 'create');
  check(backupSettings().configured, 400, 'Zaxira hali sozlanmagan (kalit yoki papka yo‘q).');
  const minute = new Date().toISOString().slice(0, 16);
  const id = await enqueue(
    'backup.daily',
    { by: a.id },
    { dedupeKey: 'backup.manual:' + minute, maxAttempts: 1 },
  );
  await audit('backup.requested', a.id);
  return { queued: id !== null };
}

/** Yuklab olish: parol (+ 2FA kodi, yoqilgan bo'lsa — xodimda doim) qayta tekshiriladi va audit yoziladi.
    Natija — shifrlangan arxiv fayli oqimi. */
export async function openDownload(
  a: Actor,
  input: { archive: string; password: string; code: string },
) {
  permit(a, 'backups', 'read');
  check(NAME.test(input.archive), 400, 'Arxiv nomi noto‘g‘ri.');
  requireNotLimited(['password', a.id]);
  const [user] = await query<{ password_hash: string | null }>(
    'select password_hash from users where id = $1',
    [a.id],
  );
  if (!(await verifyPassword(user?.password_hash, input.password))) {
    hit('password', a.id);
    await audit('backup.download_denied', a.id, input.archive, { reason: 'password' });
    throw new ApiError(400, 'Parol noto‘g‘ri.');
  }
  if ((await mfaStatus(a.id)).enabled) {
    if (!(await checkSecondFactor(a.id, input.code))) {
      hit('password', a.id);
      await audit('backup.download_denied', a.id, input.archive, { reason: 'mfa' });
      throw new ApiError(400, 'Ikki bosqichli kirish kodi noto‘g‘ri.', 'MFA_CODE');
    }
  }
  const file = path.join(dir(), input.archive);
  const st = await fsp.stat(file).catch(() => null);
  check(!!dir() && !!st?.isFile(), 404, 'Arxiv topilmadi.');
  await audit('backup.download', a.id, input.archive, { size: st!.size });
  return { name: input.archive, size: st!.size, stream: fs.createReadStream(file) };
}

/** /api/health uchun: faqat holat so'zi (vaqt, xato matni yo'q). */
export async function backupHealth() {
  const settings = backupSettings();
  if (!settings.configured) return 'off' as const;
  try {
    const [lastOk] = await query<{ finished_at: Date | null }>(
      `select finished_at from backup_runs where status = 'ok' order by started_at desc limit 1`,
    );
    const [last] = await query<{ status: string }>(
      `select status from backup_runs where status <> 'running' order by started_at desc limit 1`,
    );
    return overall(
      settings,
      lastOk ? { finishedAt: time(lastOk.finished_at) } : null,
      last || null,
    );
  } catch {
    return 'unknown' as const;
  }
}
