/* 🗄 UniStay mustaqil bazasi: versiyali migratsiyalar.

   Fayllar: db/migrations/NNNN_nom.sql (raqam ketma-ket o'sadi). Har fayl bir marta, alohida tranzaksiyada bajariladi
   va schema_migrations jadvaliga versiya hamda SHA-256 nazorat summasi bilan yoziladi. Bajarilgan fayl keyin
   o'zgartirilsa yoki bazada koddan yangi versiya bo'lsa — ish to'xtaydi (jim tuzatish yo'q).
   Bir vaqtda ikki nusxa ishga tushsa, pg_advisory_lock ikkinchisini kuttiradi.

   Ishga tushirish (studyquest papkasidan):
     UNISTAY_MIGRATE_DATABASE_URL=postgres://... node scripts/unistay-migrate.mjs           — qo'llash
     UNISTAY_MIGRATE_DATABASE_URL=postgres://... node scripts/unistay-migrate.mjs --check   — faqat tekshirish
   Migratsiya egasi roli (unistay_owner) bilan ulaning; ilova roli (unistay_app) jadval yarata olmaydi. */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = path.dirname(fileURLToPath(import.meta.url));
export const MIGRATIONS_DIR = path.resolve(here, '../db/migrations');
const LOCK = 7_461_053_901; // ixtiyoriy doimiy son: faqat migratsiya qulfi uchun

/** Papkadagi migratsiyalar: [{ version, name, file, sql, checksum }] — versiya bo'yicha tartiblangan. */
export function listMigrations(dir = MIGRATIONS_DIR) {
  const out = [];
  for (const file of fs.readdirSync(dir).sort()) {
    if (!file.endsWith('.sql')) continue;
    const m = /^(\d{4})_([a-z0-9_]+)\.sql$/.exec(file);
    if (!m)
      throw new Error('Migratsiya fayli nomi noto‘g‘ri: ' + file + ' (kutilgan: 0001_nom.sql)');
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    out.push({
      version: Number(m[1]),
      name: m[2],
      file,
      sql,
      checksum: createHash('sha256').update(sql).digest('hex'),
    });
  }
  out.forEach((x, i) => {
    if (x.version !== i + 1)
      throw new Error(
        'Migratsiya raqamlari ketma-ket emas: ' + x.file + ' (kutilgan ' + (i + 1) + ')',
      );
  });
  return out;
}

async function ensureTable(client) {
  await client.query(`create table if not exists schema_migrations (
    version integer primary key,
    name text not null,
    checksum text not null,
    applied_at timestamptz not null default now()
  )`);
}

/** Bazadagi holatni koddagi ro'yxat bilan solishtiradi. Xato bo'lsa — Error (o'zgartirilgan yoki notanish versiya). */
export async function migrationStatus(client, dir = MIGRATIONS_DIR) {
  const files = listMigrations(dir);
  const exists = (await client.query(`select to_regclass('schema_migrations') as t`)).rows[0].t;
  const applied = exists
    ? (await client.query('select version, name, checksum from schema_migrations order by version'))
        .rows
    : [];
  for (const row of applied) {
    const f = files.find((x) => x.version === row.version);
    if (!f)
      throw new Error(
        'Bazada koddan yangi migratsiya bor (' +
          row.version +
          '_' +
          row.name +
          '). Kodni yangilang.',
      );
    if (f.checksum !== row.checksum)
      throw new Error('Bajarilgan migratsiya o‘zgartirilgan: ' + f.file + '. Yangi fayl qo‘shing.');
  }
  const done = new Set(applied.map((r) => r.version));
  return {
    applied: applied.map((r) => r.version),
    pending: files.filter((f) => !done.has(f.version)).map((f) => f.version),
    latest: files.length ? files[files.length - 1].version : 0,
  };
}

/** Kutilayotgan migratsiyalarni qo'llaydi. client — pg.Client yoki pg.PoolClient (ulangan).
    upTo — faqat shu versiyagacha (zaxiradan tiklashda: avval arxivdagi sxema, ma'lumot, keyin qolganlari). */
export async function migrate(
  client,
  { dir = MIGRATIONS_DIR, log = () => {}, upTo = Infinity } = {},
) {
  await client.query('select pg_advisory_lock($1)', [LOCK]);
  try {
    await ensureTable(client);
    const files = listMigrations(dir);
    const { pending } = await migrationStatus(client, dir);
    for (const f of files.filter((x) => pending.includes(x.version) && x.version <= upTo)) {
      await client.query('begin');
      try {
        await client.query(f.sql);
        await client.query(
          'insert into schema_migrations (version, name, checksum) values ($1, $2, $3)',
          [f.version, f.name, f.checksum],
        );
        await client.query('commit');
        log('qo‘llandi: ' + f.file);
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw new Error(f.file + ': ' + (e instanceof Error ? e.message : String(e)));
      }
    }
    return pending;
  } finally {
    await client.query('select pg_advisory_unlock($1)', [LOCK]).catch(() => {});
  }
}

async function main() {
  const url = process.env.UNISTAY_MIGRATE_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error('UNISTAY_MIGRATE_DATABASE_URL (yoki DATABASE_URL) berilmagan.');
    process.exit(2);
  }
  const client = new pg.Client({ connectionString: url, application_name: 'unistay-migrate' });
  await client.connect();
  try {
    if (process.argv.includes('--check')) {
      const s = await migrationStatus(client);
      console.log(
        'Bajarilgan: ' +
          (s.applied.join(', ') || '—') +
          '. Kutilmoqda: ' +
          (s.pending.join(', ') || '—'),
      );
      process.exit(s.pending.length ? 1 : 0);
    }
    const done = await migrate(client, { log: (m) => console.log(m) });
    console.log(
      done.length ? 'Migratsiyalar qo‘llandi: ' + done.join(', ') : 'Baza yangi — o‘zgarish yo‘q.',
    );
  } finally {
    await client.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main().catch((e) => {
    console.error('Migratsiya to‘xtadi:', e instanceof Error ? e.message : e);
    process.exit(1);
  });
