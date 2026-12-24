#!/usr/bin/env node
/* ⏱ UniStay navbat ishchisi (Docker'da «worker» xizmati). Vercel Cron va «javobdan keyin fonda» ishlar o'rniga:
   ilova ishni jobs jadvaliga qo'yadi (lib/server/unistay/jobs.ts), bu jarayon ularni navbat bilan bajaradi.
     • bir ishni ikki ishchi bir vaqtda olmaydi — `for update skip locked`;
     • xato bo'lsa kechiktirib qayta uriniladi (30 s, 1 daq, 2 daq … 1 soatgacha), max_attempts dan keyin — failed;
     • osilib qolgan ish (ishchi to'satdan to'xtagan) 10 daqiqadan keyin qayta olinadi;
     • kunlik xizmat ishlari (eski seanslarni tozalash va h.k.) shu yerda rejalashtiriladi — dedupe_key bilan
       har kuni bittadan;
     • kunlik zaxira (backup.daily) — zaxira sozlangan bo'lsa (UNISTAY_BACKUP_DIR va UNISTAY_BACKUP_PUBLIC_KEY),
       Toshkent vaqti bilan UNISTAY_BACKUP_TIME da (sukut 03:30). Muvaffaqiyatsiz yoki qisman bo'lsa —
       backup.alert: audit jurnaliga yoziladi va (pochta sozlangan bo'lsa) UNISTAY_BACKUP_ALERT_TO ga xat.
   Ulanish — DATABASE_URL (ilova roli). SIGTERM kelsa joriy ishni tugatib chiqadi. */
import crypto from 'node:crypto';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { backupConfigured, backupRunAt, runLogged } from './unistay-backup.mjs';

const STALE_LOCK = "interval '10 minutes'";

/** Kunlik xizmat ishlari: nom → bajaruvchi. Ish yukida shaxsiy ma'lumot yo'q. */
export const HANDLERS = {
  /** muddati o'tgan va bekor qilingan seanslar (xeshlar) o'chiriladi */
  'sessions.cleanup': async (db) => {
    const r = await db.query(
      `delete from sessions
        where expires_at < now() - interval '1 day'
           or (revoked_at is not null and revoked_at < now() - interval '7 days')`,
    );
    return { removed: r.rowCount };
  },
  /** bajarilgan ishlar 30 kun saqlanadi */
  'jobs.cleanup': async (db) => {
    const r = await db.query(
      `delete from jobs where done_at is not null and done_at < now() - interval '30 days'`,
    );
    return { removed: r.rowCount };
  },
  /** foydalanish sonlari (jamlangan, shaxsiy ma'lumotsiz) 400 kun saqlanadi */
  'usage.cleanup': async (db) => {
    const r = await db.query(`delete from usage_counts where day < current_date - 400`);
    return { removed: r.rowCount };
  },
  /** kunlik zaxira (scripts/unistay-backup.mjs); xato yoki qisman — ogohlantirish ishi */
  'backup.daily': async (db, payload) => {
    try {
      // payload.by — «Hozir zaxiralash» ni bosgan administrator id si (jurnal uchun)
      const startedBy = typeof payload?.by === 'string' ? payload.by.slice(0, 140) : null;
      const r = await runLogged(db, { startedBy, log: (m) => console.log('zaxira: ' + m) });
      if (r.status !== 'ok') await alertLater(db, r.id);
      return { archive: r.archive, status: r.status };
    } catch (e) {
      await alertLater(db, e?.runId ?? null).catch(() => {});
      throw e;
    }
  },
  /** ogohlantirish: audit jurnali + (sozlangan bo'lsa) mas'ul shaxsga xat. Xat matnida shaxsiy ma'lumot yo'q. */
  'backup.alert': async (db, payload) => sendBackupAlert(db, payload.run ?? null),
};
export const DAILY = ['sessions.cleanup', 'jobs.cleanup', 'usage.cleanup'];

/** Zaxira ogohlantirishi kuniga bir marta (dedupe_key), keyingi muvaffaqiyatsizliklar shu xatga qo'shiladi. */
async function alertLater(db, run) {
  await db.query(
    `insert into jobs (kind, payload, dedupe_key, max_attempts) values ('backup.alert', $1, $2, 5)
     on conflict (dedupe_key) do nothing`,
    [JSON.stringify({ run }), 'backup.alert:' + today()],
  );
}

/** @param {any} db @param {number | null} run @param {Record<string, string | undefined>} [env]
    @param {(env: any, mail: { to: string, subject: string, text: string }) => Promise<void>} [send] */
export async function sendBackupAlert(db, run, env = process.env, send = mailTransport) {
  const row = run
    ? (await db.query('select id, status, started_at, error from backup_runs where id = $1', [run]))
        .rows[0]
    : null;
  await db.query(
    "insert into audit_log (actor_id, action, target, meta) values (null, 'backup.alert', $1, $2)",
    [row ? String(row.id) : null, JSON.stringify({ status: row?.status || 'failed' })],
  );
  const to = env.UNISTAY_BACKUP_ALERT_TO || '';
  if (!to || !env.UNISTAY_MAIL_URL) return { mailed: false };
  await send(env, {
    to,
    subject:
      'UniStay: zaxira ' + (row?.status === 'partial' ? 'qisman bajarildi' : 'muvaffaqiyatsiz'),
    text: [
      'Kunlik zaxira ' + (row?.status === 'partial' ? 'QISMAN bajarildi.' : 'BAJARILMADI.'),
      row ? 'Vaqt (UTC): ' + new Date(row.started_at).toISOString() : '',
      row?.error ? 'Sabab: ' + row.error : '',
      '',
      'Tafsilot: administrator paneli → Zaxiralar. Qo‘lda qayta urinish: docs/unistay/UZCLOUD.md, «Zaxira».',
    ]
      .filter((x) => x !== '')
      .join('\n'),
  });
  if (row) await db.query('update backup_runs set alerted_at = now() where id = $1', [row.id]);
  return { mailed: true };
}

async function mailTransport(env, mail) {
  const nodemailer = await import('nodemailer');
  const transport = nodemailer.createTransport(env.UNISTAY_MAIL_URL);
  try {
    await transport.sendMail({ from: env.UNISTAY_MAIL_FROM || undefined, ...mail });
  } finally {
    transport.close();
  }
}

/** Toshkent vaqti bo'yicha bugungi sana (kunlik ishlar kaliti uchun). */
export const today = (now = Date.now()) => new Date(now + 5 * 3600_000).toISOString().slice(0, 10);

export async function scheduleDaily(db, now = Date.now(), env = process.env) {
  for (const kind of DAILY)
    await db.query(
      `insert into jobs (kind, dedupe_key) values ($1, $2) on conflict (dedupe_key) do nothing`,
      [kind, kind + ':' + today(now)],
    );
  // zaxira — server jadvaliga moslangan vaqtda (o'tib ketgan bo'lsa — darhol), kuniga bitta, 3 urinish
  if (backupConfigured(env))
    await db.query(
      `insert into jobs (kind, run_at, dedupe_key, max_attempts) values ('backup.daily', $1, $2, 3)
       on conflict (dedupe_key) do nothing`,
      [backupRunAt(now, env.UNISTAY_BACKUP_TIME), 'backup.daily:' + today(now)],
    );
}

export async function claim(db, worker) {
  const r = await db.query(
    `update jobs j
        set locked_at = now(), locked_by = $1, attempts = j.attempts + 1
       from (select id from jobs
              where done_at is null and failed_at is null and run_at <= now()
                and (locked_at is null or locked_at < now() - ${STALE_LOCK})
              order by run_at, id
              for update skip locked
              limit 1) next
      where j.id = next.id
      returning j.id, j.kind, j.payload, j.attempts, j.max_attempts`,
    [worker],
  );
  return r.rows[0] || null;
}

export const backoffSeconds = (attempts) => Math.min(3600, 30 * 2 ** Math.max(0, attempts - 1));

export async function finish(db, job, error) {
  if (!error) {
    await db.query(
      'update jobs set done_at = now(), locked_at = null, locked_by = null, last_error = null where id = $1',
      [job.id],
    );
    return 'done';
  }
  const message = String(error instanceof Error ? error.message : error).slice(0, 500);
  if (job.attempts >= job.max_attempts) {
    await db.query(
      'update jobs set failed_at = now(), locked_at = null, locked_by = null, last_error = $2 where id = $1',
      [job.id, message],
    );
    return 'failed';
  }
  await db.query(
    `update jobs set locked_at = null, locked_by = null, last_error = $2,
            run_at = now() + make_interval(secs => $3) where id = $1`,
    [job.id, message, backoffSeconds(job.attempts)],
  );
  return 'retry';
}

/** Bitta ishni oladi va bajaradi. Ish bo'lmasa — null. */
export async function runOnce(db, worker, handlers = HANDLERS) {
  const job = await claim(db, worker);
  if (!job) return null;
  const handler = handlers[job.kind];
  let error = null;
  try {
    if (!handler) throw new Error('Noma’lum ish turi: ' + job.kind);
    await handler(db, job.payload || {});
  } catch (e) {
    error = e || new Error('xato');
  }
  return { id: Number(job.id), kind: job.kind, outcome: await finish(db, job, error) };
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL berilmagan');
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 2,
    application_name: 'unistay-worker',
  });
  pool.on('error', () => {});
  const worker = os.hostname() + ':' + process.pid + ':' + crypto.randomBytes(3).toString('hex');
  const idleMs = Math.max(1000, Number(process.env.UNISTAY_WORKER_IDLE_MS) || 5000);
  let stopping = false,
    lastSchedule = 0;
  const stop = () => (stopping = true);
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
  console.log('Ishchi ishga tushdi');
  while (!stopping) {
    try {
      if (Date.now() - lastSchedule > 10 * 60_000) {
        await scheduleDaily(pool);
        lastSchedule = Date.now();
      }
      const r = await runOnce(pool, worker);
      if (r) console.log(`ish ${r.id} (${r.kind}): ${r.outcome}`);
      else await new Promise((res) => setTimeout(res, idleMs));
    } catch (e) {
      // baza vaqtincha ishlamasa — kutib qayta urinadi (jarayon to'xtamaydi)
      console.error('Ishchi xatosi:', e instanceof Error ? e.message : e);
      await new Promise((res) => setTimeout(res, 15_000));
    }
  }
  await pool.end();
  console.log('Ishchi to‘xtadi');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href)
  main().catch((e) => {
    console.error('Xato:', e instanceof Error ? e.message : e);
    process.exit(1);
  });
