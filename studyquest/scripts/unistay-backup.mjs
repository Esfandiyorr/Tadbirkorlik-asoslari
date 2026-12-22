#!/usr/bin/env node
/* 💾 UniStay mustaqil (UZCLOUD) rejimi zaxirasi: PostgreSQL ma'lumotlari, yopiq fayllar va ular orasidagi bog'lanishlar.

   Qanday ishlaydi (ishchi har kuni «backup.daily» ishi bilan chaqiradi, qo'lda ham bo'ladi):
   1. Bitta izchil kesim: `repeatable read read only` tranzaksiyada har jadval kursor bilan o'qiladi — zaxira
      davomida yozilgan narsa arxivni buzmaydi. Jadvallar tashqi kalitlar tartibida yoziladi (tiklashda shu tartib).
   2. Har qator `to_jsonb(...)::text` ko'rinishida (turlar yo'qolmaydi, katta sonlar buzilmaydi), har jadval uchun
      qatorlar soni va SHA-256 hisoblanadi. Keyin fayllar: files jadvalidagi har tirik fayl diskdan o'qilib,
      SHA-256 bazadagisi bilan solishtiriladi (mos kelmasa yoki yo'q bo'lsa — nusxa «qisman»).
   3. Oqim: yozuvlar → gzip → shifr → disk. Butun arxiv xotiraga yig'ilmaydi.
   4. Shifr: egasining OCHIQ kaliti (X25519, UNISTAY_BACKUP_PUBLIC_KEY) bilan har arxiv uchun yangi kalit kelishiladi
      (ECDH + HKDF), ma'lumot 1 MB lik AES-256-GCM bo'laklarda; har bo'lak tartib raqami va «oxirgi» belgisi bilan
      tasdiqlanadi — kesilgan, o'zgartirilgan yoki almashtirilgan bo'lak aniqlanadi. YOPIQ kalit serverda
      saqlanmaydi: server buzilsa ham eski arxivlarni ochib bo'lmaydi.
   5. Arxiv yonida manifest (.manifest.json): hajm, SHA-256, jadvallar bo'yicha qator soni va SHA-256, fayllar
      ro'yxati (tasodifiy id, hajm, SHA-256). Shaxsiy ma'lumot yo'q.
   6. Ikkinchi mustaqil joyga nusxa (UNISTAY_BACKUP_COPY_DIR — boshqa disk) va nusxaning SHA-256 tekshiruvi.
   7. Saqlash qoidasi (sukut: 7 kunlik, 4 haftalik, 3 oylik — UNISTAY_BACKUP_KEEP="7d,4w,3m"). Qisman nusxalar
      alohida (oxirgi 3 tasi) va to'liq nusxani hech qachon siqib chiqarmaydi.
   Zaxiraga kirmaydi: seanslar, bir martalik havolalar, navbat va zaxira jurnalining o'zi (tiklangandan keyin hamma
   qayta kiradi). Parol xeshlari va 2FA kalitlari (yopiq holda) KIRADI — aks holda tiklangan bazaga hech kim kira
   olmaydi; arxiv shifrlangani shuning uchun. 2FA kalitlari PLATFORM_ACCESS_SECRET bilan yopilgan: tiklash uchun
   eski .env dagi qiymat ham kerak.

   Buyruqlar (studyquest papkasidan yoki Docker'da `docker compose run --rm worker node scripts/unistay-backup.mjs …`):
     keygen <yopiq-kalit-fayli>            — kalit juftligi: yopiq kalit faylga (egasi oflayn saqlaydi), ochiq kalit ekranga
     run                                   — hozir zaxiralash (DATABASE_URL, UNISTAY_FILES_DIR, UNISTAY_BACKUP_DIR …)
     check <arxiv> [--key <yopiq-kalit>]   — kalitsiz: manifest bilan SHA-256; kalit bilan: to'liq ochib tekshirish
     restore <arxiv> --key <fayl> --target <egasi-url> [--files <papka>|s3]
                                           — BO'SH bazaga tiklash, solishtirish va vaqtni o'lchash
     drill [arxiv|latest] --key <fayl> --target <egasi-url> [--files <papka|s3>] [--keep]
                                           — tiklash sinovi: tiklaydi, solishtiradi, natijani asosiy bazaga yozadi
                                             (DATABASE_URL), so'ng sinov bazasini tozalaydi (--keep bo'lmasa) */
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform, pipeline as streamPipeline } from 'node:stream';
import { StringDecoder } from 'node:string_decoder';
import { pipeline } from 'node:stream/promises';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { diskPlace, filePlace, filesConfig } from './unistay-files.mjs';
import { listMigrations, migrate } from './unistay-migrate.mjs';

export const MAGIC = Buffer.from('USB2');
export const CHUNK = 1 << 20;
const INFO = 'unistay-backup-v2';
const BLOB_PIECE = 384 * 1024;
const LOCK = 7_461_053_902; // faqat zaxira qulfi: ikki zaxira bir vaqtda ishlamaydi
/** Zaxiraga kirmaydigan jadvallar (import_uploads — yuklanayotgan faylning vaqtinchalik bo'laklari). */
export const SKIP_TABLES = [
  'schema_migrations',
  'sessions',
  'auth_tokens',
  'jobs',
  'backup_runs',
  'import_uploads',
];
const NAME = /^unistay-(\d{8})-(\d{6})(-qisman)?\.usb2$/;

/* ---------------------------------- 🔐 kalitlar ---------------------------------- */

const keyIdOf = (der) => crypto.createHash('sha256').update(der).digest('hex').slice(0, 16);

/** Yangi kalit juftligi: publicKey — .env ga (UNISTAY_BACKUP_PUBLIC_KEY), privateKey — egasida, serverda EMAS. */
export function generateKeys() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('x25519');
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return {
    publicKey: der.toString('base64'),
    privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    keyId: keyIdOf(der),
  };
}
export function publicKeyFrom(b64) {
  const der = Buffer.from(String(b64 || '').trim(), 'base64');
  let key;
  try {
    key = crypto.createPublicKey({ key: der, format: 'der', type: 'spki' });
  } catch {
    throw new Error('UNISTAY_BACKUP_PUBLIC_KEY noto‘g‘ri (keygen chiqargan qatorni qo‘ying)');
  }
  if (key.asymmetricKeyType !== 'x25519') throw new Error('Zaxira kaliti X25519 emas');
  return { key, der, id: keyIdOf(der) };
}
export function privateKeyFrom(pem) {
  let key;
  try {
    key = crypto.createPrivateKey(pem);
  } catch {
    throw new Error('Yopiq kalit fayli o‘qilmadi');
  }
  if (key.asymmetricKeyType !== 'x25519') throw new Error('Yopiq kalit X25519 emas');
  const der = crypto.createPublicKey(key).export({ type: 'spki', format: 'der' });
  return { key, der, id: keyIdOf(der) };
}
const derive = (shared, salt, ephDer, recipientDer) =>
  Buffer.from(
    crypto.hkdfSync(
      'sha256',
      shared,
      salt,
      Buffer.concat([Buffer.from(INFO), ephDer, recipientDer]),
      32,
    ),
  );
const nonce = (n) => {
  const iv = Buffer.alloc(12);
  iv.writeBigUInt64BE(BigInt(n), 4);
  return iv;
};

/* ------------------------------ 🔒 shifrlangan oqim ------------------------------ */
/* Fayl: 'USB2' | u32 sarlavha uzunligi | sarlavha (JSON) | bo'laklar…
   Bo'lak: u32 uzunlik | 1 bayt belgi (0 — davomi bor, 1 — oxirgi) | shifrlangan matn + 16 bayt teg.
   AAD = SHA-256(sarlavha) + belgi; nonce = bo'lak tartib raqami. */

export function sealStream(recipient, meta = {}) {
  const eph = crypto.generateKeyPairSync('x25519');
  const ephDer = eph.publicKey.export({ type: 'spki', format: 'der' });
  const salt = crypto.randomBytes(16);
  const key = derive(
    crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: recipient.key }),
    salt,
    ephDer,
    recipient.der,
  );
  const header = Buffer.from(
    JSON.stringify({
      format: 'unistay-backup',
      version: 2,
      keyId: recipient.id,
      eph: ephDer.toString('base64'),
      salt: salt.toString('base64'),
      chunk: CHUNK,
      ...meta,
    }),
  );
  const aad = crypto.createHash('sha256').update(header).digest();
  let n = 0,
    started = false,
    pending = Buffer.alloc(0);
  const frame = (plain, final) => {
    const c = crypto.createCipheriv('aes-256-gcm', key, nonce(n++));
    c.setAAD(Buffer.concat([aad, Buffer.from([final ? 1 : 0])]));
    const body = Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]);
    const head = Buffer.alloc(5);
    head.writeUInt32BE(body.length, 0);
    head[4] = final ? 1 : 0;
    return Buffer.concat([head, body]);
  };
  const start = (t) => {
    if (started) return;
    started = true;
    const len = Buffer.alloc(4);
    len.writeUInt32BE(header.length, 0);
    t.push(Buffer.concat([MAGIC, len, header]));
  };
  return new Transform({
    transform(chunk, _enc, cb) {
      start(this);
      pending = pending.length ? Buffer.concat([pending, chunk]) : chunk;
      while (pending.length > CHUNK) {
        this.push(frame(pending.subarray(0, CHUNK), false));
        pending = pending.subarray(CHUNK);
      }
      cb();
    },
    flush(cb) {
      start(this);
      this.push(frame(pending, true));
      cb();
    },
  });
}

/** Shifrni ochish. onHeader(header) — sarlavha o'qilganda. Kesilgan, o'zgartirilgan yoki boshqa kalitga
    yopilgan arxiv — xato (va hech narsa «yarim ochilgan» holda qolmaydi: chaqiruvchi tranzaksiyani bekor qiladi). */
export function openStream(recipientPrivate, onHeader = () => {}) {
  let buf = Buffer.alloc(0),
    header = null,
    key = null,
    aad = null,
    n = 0,
    done = false;
  return new Transform({
    transform(chunk, _enc, cb) {
      try {
        buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
        if (!header) {
          if (buf.length < 8) return cb();
          if (!buf.subarray(0, 4).equals(MAGIC)) throw new Error('Bu UniStay zaxira arxivi emas');
          const len = buf.readUInt32BE(4);
          if (len > 64 * 1024) throw new Error('Arxiv sarlavhasi buzilgan');
          if (buf.length < 8 + len) return cb();
          const raw = buf.subarray(8, 8 + len);
          try {
            header = JSON.parse(raw.toString());
          } catch {
            throw new Error('Arxiv sarlavhasi buzilgan');
          }
          if (header.format !== 'unistay-backup' || header.version !== 2)
            throw new Error('Noma’lum arxiv versiyasi');
          if (header.keyId !== recipientPrivate.id)
            throw new Error('Arxiv boshqa kalit bilan yopilgan (kalit izi ' + header.keyId + ')');
          const ephDer = Buffer.from(header.eph, 'base64');
          const eph = crypto.createPublicKey({ key: ephDer, format: 'der', type: 'spki' });
          key = derive(
            crypto.diffieHellman({ privateKey: recipientPrivate.key, publicKey: eph }),
            Buffer.from(header.salt, 'base64'),
            ephDer,
            recipientPrivate.der,
          );
          aad = crypto.createHash('sha256').update(raw).digest();
          buf = buf.subarray(8 + len);
          onHeader(header);
        }
        while (buf.length >= 5) {
          if (done) throw new Error('Arxiv oxiridan keyin ortiqcha ma’lumot bor');
          const len = buf.readUInt32BE(0),
            flag = buf[4];
          if (len < 16 || len > CHUNK + 16 || flag > 1) throw new Error('Arxiv buzilgan');
          if (buf.length < 5 + len) break;
          const body = buf.subarray(5, 5 + len);
          const d = crypto.createDecipheriv('aes-256-gcm', key, nonce(n++));
          d.setAAD(Buffer.concat([aad, Buffer.from([flag])]));
          d.setAuthTag(body.subarray(len - 16));
          let plain;
          try {
            plain = Buffer.concat([d.update(body.subarray(0, len - 16)), d.final()]);
          } catch {
            throw new Error('Arxiv buzilgan yoki o‘zgartirilgan (tekshiruv summasi mos emas)');
          }
          buf = buf.subarray(5 + len);
          if (flag === 1) done = true;
          if (plain.length) this.push(plain);
        }
        cb();
      } catch (e) {
        cb(e);
      }
    },
    flush(cb) {
      if (!header)
        return cb(
          new Error(
            buf.length >= 4 && buf.subarray(0, 4).equals(MAGIC)
              ? 'Arxiv to‘liq emas (kesilgan)'
              : 'Bu UniStay zaxira arxivi emas',
          ),
        );
      if (!done || buf.length)
        return cb(new Error('Arxiv to‘liq emas (kesilgan yoki yozish tugamagan)'));
      cb();
    },
  });
}

/** Arxivdagi yozuvlar (JSON qatorlar) — kalit bilan ochib, siqilganini yoyib, qatorma-qator. */
export async function* readRecords(file, recipientPrivate, onHeader) {
  // pipeline: istalgan bosqichdagi xato (fayl, shifr, gzip) oxirgi oqimni ham to'xtatadi — o'qish xato bilan tugaydi
  const lines = streamPipeline(
    fs.createReadStream(file),
    openStream(recipientPrivate, onHeader),
    zlib.createGunzip(),
    () => {},
  );
  const text = new StringDecoder('utf8');
  let rest = '';
  for await (const chunk of lines) {
    rest += text.write(chunk);
    let i;
    while ((i = rest.indexOf('\n')) >= 0) {
      const line = rest.slice(0, i);
      rest = rest.slice(i + 1);
      if (line) yield JSON.parse(line);
    }
  }
  rest += text.end();
  if (rest.trim()) throw new Error('Arxiv oxiri buzilgan');
}

/* ------------------------------ 🗄 baza tuzilishi ------------------------------ */

const ident = (s) => '"' + String(s).replace(/"/g, '""') + '"';

/** public sxemadagi jadvallar: nomi, asosiy kalit ustunlari, kimga tayanadi (tashqi kalitlar). */
export async function tables(client) {
  const { rows } = await client.query(`
    select c.relname::text as name,
      (select array_agg(a.attname::text order by k.ord)
         from pg_index i
         cross join lateral unnest(i.indkey) with ordinality k(attnum, ord)
         join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum
        where i.indrelid = c.oid and i.indisprimary) as pk,
      (select array_agg(distinct f.relname::text)
         from pg_constraint fk join pg_class f on f.oid = fk.confrelid
        where fk.conrelid = c.oid and fk.contype = 'f' and fk.confrelid <> c.oid) as refs
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
    order by c.relname`);
  return rows.map((r) => ({ name: r.name, pk: r.pk || [], refs: r.refs || [] }));
}

/** Tashqi kalitlar tartibi: avval murojaat qilinadigan jadval, keyin unga tayanadigan. */
export function dependencyOrder(list) {
  const byName = new Map(list.map((t) => [t.name, t]));
  const out = [],
    state = new Map();
  const visit = (t) => {
    if (state.get(t.name) === 2) return;
    if (state.get(t.name) === 1) throw new Error('Jadvallar orasida aylana bog‘lanish: ' + t.name);
    state.set(t.name, 1);
    for (const r of t.refs) if (byName.has(r)) visit(byName.get(r));
    state.set(t.name, 2);
    out.push(t);
  };
  for (const t of [...list].sort((a, b) => a.name.localeCompare(b.name))) visit(t);
  return out;
}

const orderBy = (t) => (t.pk.length ? t.pk.map((c) => 'x.' + ident(c)).join(', ') : 'j');

/** Bitta jadvalning qatorlari (matn) — asosiy kalit tartibida, kursor bilan. */
async function* tableRows(client, t, batch = 1000) {
  const cursor = 'unistay_' + crypto.randomBytes(4).toString('hex');
  await client.query(
    `declare ${cursor} no scroll cursor for
       select to_jsonb(x)::text as j from ${ident(t.name)} x order by ${orderBy(t)}`,
  );
  try {
    for (;;) {
      const r = await client.query(`fetch ${batch} from ${cursor}`);
      for (const row of r.rows) yield row.j;
      if (r.rows.length < batch) break;
    }
  } finally {
    await client.query(`close ${cursor}`).catch(() => {});
  }
}

/** Jadval bo'yicha qatorlar soni va SHA-256 (tiklangandan keyin solishtirish uchun ham shu funksiya). */
export async function tableDigest(client, t) {
  const h = crypto.createHash('sha256');
  let rows = 0;
  for await (const j of tableRows(client, t)) {
    h.update(j);
    h.update('\n');
    rows++;
  }
  return { rows, sha256: h.digest('hex') };
}

/* ------------------------------ 💾 zaxira yaratish ------------------------------ */

const pad = (n, w = 2) => String(n).padStart(w, '0');
/** Arxiv nomi (UTC vaqt bilan): unistay-YYYYMMDD-HHMMSS[-qisman].usb2 */
export function archiveName(at, partial = false) {
  const d = new Date(at);
  return (
    'unistay-' +
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    '-' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    (partial ? '-qisman' : '') +
    '.usb2'
  );
}
export function parseArchiveName(name) {
  const m = NAME.exec(name);
  if (!m) return null;
  const [d, t] = [m[1], m[2]];
  return {
    name,
    at: Date.UTC(
      +d.slice(0, 4),
      +d.slice(4, 6) - 1,
      +d.slice(6, 8),
      +t.slice(0, 2),
      +t.slice(2, 4),
      +t.slice(4, 6),
    ),
    complete: !m[3],
  };
}

/** Fayllar joyi: papka yo'li, tayyor joy (scripts/unistay-files.mjs — papka yoki S3-mos ombor) yoki yo'q.
    @typedef {import('./unistay-files.mjs').FilePlace} FilePlace */
/** @param {string | FilePlace | null | undefined} v @returns {FilePlace | null} */
const placeOf = (v) => (typeof v === 'string' ? (v ? diskPlace(v) : null) : v || null);
const configured = () => (filesConfig().kind === 'none' ? null : filePlace());

const sha256Of = (b) => crypto.createHash('sha256').update(b).digest('hex');
const sha256File = (file) =>
  new Promise((ok, no) => {
    const h = crypto.createHash('sha256');
    fs.createReadStream(file)
      .on('error', no)
      .on('data', (c) => h.update(c))
      .on('end', () => ok(h.digest('hex')));
  });

/** Zaxira yozuvlari (har biri JSON qator). stats — jarayonda to'ldiriladi (manifest uchun). */
async function* backupRecords(client, { place, created, stats }) {
  await client.query('begin isolation level repeatable read read only');
  let open = true;
  try {
    await client.query("set local timezone = 'UTC'");
    await client.query("set local statement_timeout = '10min'");
    await client.query('set local idle_in_transaction_session_timeout = 0');
    const schema = (
      await client.query('select version, name, checksum from schema_migrations order by version')
    ).rows;
    const list = dependencyOrder(
      (await tables(client)).filter((t) => !SKIP_TABLES.includes(t.name)),
    );
    stats.schema = schema.map((s) => s.version);
    yield JSON.stringify({
      k: 'meta',
      format: 2,
      created,
      schema,
      tables: list.map((t) => t.name),
    }) + '\n';
    for (const t of list) {
      const h = crypto.createHash('sha256');
      let rows = 0;
      yield JSON.stringify({ k: 'table', t: t.name }) + '\n';
      const prefix = '{"k":"r","t":' + JSON.stringify(t.name) + ',"j":';
      for await (const j of tableRows(client, t)) {
        h.update(j);
        h.update('\n');
        rows++;
        yield prefix + j + '}\n';
      }
      stats.tables[t.name] = { rows, sha256: h.digest('hex') };
      stats.rows += rows;
    }
    const files = list.some((t) => t.name === 'files')
      ? (
          await client.query(
            'select id, size, sha256 from files where deleted_at is null order by id',
          )
        ).rows
      : [];
    await client.query('commit');
    open = false;
    // fayllar o'zgarmaydi (har biri yangi tasodifiy id bilan yoziladi) — kesimdan keyin o'qish xavfsiz
    let failed = 0;
    for (const f of files) {
      /** @type {Buffer | null} */
      let body = null;
      // ombor javob bermay qolsa (ketma-ket 3 xato) qolganlari kutilmaydi: baza baribir saqlanadi, nusxa «qisman»
      if (place && failed < 3)
        try {
          body = await place.get(f.id);
          failed = 0;
        } catch {
          failed++;
        }
      if (!body) {
        stats.files.missing.push(f.id);
        yield JSON.stringify({ k: 'fmiss', id: f.id, reason: 'yo‘q' }) + '\n';
        continue;
      }
      yield JSON.stringify({ k: 'f', id: f.id, size: Number(f.size), sha256: f.sha256 }) + '\n';
      for (let i = 0; i < body.length; i += BLOB_PIECE)
        yield JSON.stringify({
          k: 'b',
          d: body.subarray(i, i + BLOB_PIECE).toString('base64'),
        }) + '\n';
      const sum = sha256Of(body);
      const ok = sum === f.sha256 && body.length === Number(f.size);
      yield JSON.stringify({ k: 'fe', id: f.id, sha256: sum, ok }) + '\n';
      if (ok) {
        stats.files.count++;
        stats.files.bytes += body.length;
        stats.files.list.push({ id: f.id, size: body.length, sha256: sum });
      } else stats.files.missing.push(f.id);
    }
    yield JSON.stringify({
      k: 'end',
      tables: stats.tables,
      rows: stats.rows,
      files: {
        count: stats.files.count,
        bytes: stats.files.bytes,
        missing: stats.files.missing.length,
      },
    }) + '\n';
  } finally {
    if (open) await client.query('rollback').catch(() => {});
  }
}

/** Oqimdan o'tgan baytlar soni va SHA-256. */
function meter() {
  const h = crypto.createHash('sha256');
  const t = new Transform({
    transform(chunk, _e, cb) {
      h.update(chunk);
      t.bytes += chunk.length;
      cb(null, chunk);
    },
  });
  t.bytes = 0;
  t.digest = () => h.digest('hex');
  return t;
}

async function copyVerified(src, dir, sha) {
  await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
  const dest = path.join(dir, path.basename(src));
  const temp = dest + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  await fsp.copyFile(src, temp);
  if (sha && (await sha256File(temp)) !== sha) {
    await fsp.rm(temp, { force: true });
    throw new Error('nusxaning SHA-256 mos emas');
  }
  await fsp.rename(temp, dest);
  return dest;
}

/** Saqlash qoidasini o'qish: "7d,4w,3m" (kun, hafta, oy) + qisman nusxalar soni. */
export function keepPolicy(raw = '') {
  const p = { daily: 7, weekly: 4, monthly: 3, partial: 3 };
  for (const part of String(raw).split(',')) {
    const m = /^\s*(\d{1,3})\s*([dwmp])\s*$/i.exec(part);
    if (!m) continue;
    const n = Math.min(Number(m[1]), 400);
    p[{ d: 'daily', w: 'weekly', m: 'monthly', p: 'partial' }[m[2].toLowerCase()]] = n;
  }
  if (p.daily < 1) p.daily = 1; // oxirgi to'liq nusxa har doim qoladi
  return p;
}

const TZ = 5 * 3600_000; // Toshkent vaqti bo'yicha kun, hafta, oy
const dayKey = (at) => new Date(at + TZ).toISOString().slice(0, 10);
const monthKey = (at) => new Date(at + TZ).toISOString().slice(0, 7);
function weekKey(at) {
  const d = new Date(at + TZ);
  const day = (d.getUTCDay() + 6) % 7; // dushanba — 0
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return monday.toISOString().slice(0, 10);
}

/** Qaysi arxivlar qoladi (restic «--keep-daily/weekly/monthly» kabi: har davrning eng yangisi, eng yangi N
    davr). Faqat to'liq nusxalar hisoblanadi; qisman nusxalar alohida (eng yangi `partial` tasi).
    @param {{ name: string, at: number, complete: boolean }[]} items
    @returns {{ keep: string[], remove: string[] }} */
export function planRetention(items, policy = keepPolicy()) {
  const full = items.filter((x) => x.complete).sort((a, b) => b.at - a.at);
  const keep = new Set();
  for (const [key, n] of [
    [dayKey, policy.daily],
    [weekKey, policy.weekly],
    [monthKey, policy.monthly],
  ]) {
    const seen = new Set();
    for (const x of full) {
      const k = key(x.at);
      if (seen.has(k)) continue;
      if (seen.size >= n) break;
      seen.add(k);
      keep.add(x.name);
    }
  }
  items
    .filter((x) => !x.complete)
    .sort((a, b) => b.at - a.at)
    .slice(0, policy.partial)
    .forEach((x) => keep.add(x.name));
  return {
    keep: items.filter((x) => keep.has(x.name)).map((x) => x.name),
    remove: items.filter((x) => !keep.has(x.name)).map((x) => x.name),
  };
}

/** Papkadagi arxivlar (nomi bo'yicha), eng yangisi birinchi.
    @param {string} dir
    @returns {Promise<{ name: string, at: number, complete: boolean }[]>} */
export async function listArchives(dir) {
  const names = await fsp.readdir(dir).catch(() => []);
  return names
    .map(parseArchiveName)
    .filter(Boolean)
    .sort((a, b) => b.at - a.at);
}

async function applyRetention(dir, policy) {
  const plan = planRetention(await listArchives(dir), policy);
  for (const name of plan.remove) {
    await fsp.rm(path.join(dir, name), { force: true });
    await fsp.rm(path.join(dir, name.replace(/\.usb2$/, '.manifest.json')), { force: true });
  }
  return plan;
}

/** @typedef {{ rows: number, sha256: string }} TableDigest */
/** Tayyor vaqtinchalik faylga yakuniy nom beradi va MAVJUD arxivni hech qachon ustidan yozmaydi: o'sha soniyada
    boshqa zaxira bo'lgan bo'lsa (masalan, kunlik va «Hozir zaxiralash» ketma-ket), nom keyingi soniyaga suriladi.
    Qattiq havola (link) mavjud nomga yozmaydi; uni qo'llamaydigan fayl tizimida — tekshirib, keyin rename.
    @param {string} temp @param {string} outDir @param {number} now @param {boolean} partial
    @returns {Promise<{ name: string, file: string }>} */
export async function placeArchive(temp, outDir, now, partial) {
  for (let i = 0; i < 120; i++) {
    const name = archiveName(now + i * 1000, partial);
    const file = path.join(outDir, name);
    try {
      await fsp.link(temp, file);
      await fsp.rm(temp, { force: true });
      return { name, file };
    } catch (e) {
      const code = /** @type {{ code?: string }} */ (e)?.code;
      if (code === 'EEXIST') continue;
      if (code !== 'EPERM' && code !== 'ENOTSUP' && code !== 'EXDEV') throw e;
      if (fs.existsSync(file)) continue;
      await fsp.rename(temp, file);
      return { name, file };
    }
  }
  await fsp.rm(temp, { force: true });
  throw new Error('Arxiv uchun bo‘sh nom topilmadi');
}

/** Bitta zaxira. db — pg.Pool yoki pg.Client yaratuvchi; natija: arxiv, manifest, holat. Xatoda Error.
    filesDir — papka yo'li yoki tayyor joy; berilmasa — sozlamadagi joy (papka yoki S3-mos ombor).
    @param {{ db: any, filesDir?: string | FilePlace, outDir?: string, copyDir?: string, publicKey?: string, keep?: string,
              now?: number, log?: (m: string) => void }} options */
export async function createBackup({
  db,
  filesDir = undefined,
  outDir = process.env.UNISTAY_BACKUP_DIR || '',
  copyDir = process.env.UNISTAY_BACKUP_COPY_DIR || '',
  publicKey = process.env.UNISTAY_BACKUP_PUBLIC_KEY || '',
  keep = process.env.UNISTAY_BACKUP_KEEP || '',
  now = Date.now(),
  log = () => {},
}) {
  if (!outDir) throw new Error('UNISTAY_BACKUP_DIR sozlanmagan');
  const place = filesDir === undefined ? configured() : placeOf(filesDir);
  const recipient = publicKeyFrom(publicKey);
  if (copyDir && path.resolve(copyDir) === path.resolve(outDir))
    throw new Error('UNISTAY_BACKUP_COPY_DIR asosiy papkadan boshqa bo‘lishi kerak');
  const client = typeof db.connect === 'function' && !db._connected ? await db.connect() : db;
  const release = () => (typeof client.release === 'function' ? client.release() : undefined);
  const locked = (await client.query('select pg_try_advisory_lock($1) as ok', [LOCK])).rows[0].ok;
  if (!locked) {
    release();
    throw new Error('Boshqa zaxira hozir ishlayapti');
  }
  /** @type {{ schema: number[], tables: Record<string, TableDigest>, rows: number,
                files: { count: number, bytes: number, missing: string[],
                         list: { id: string, size: number, sha256: string }[] } }} */
  const stats = {
    schema: [],
    tables: {},
    rows: 0,
    files: { count: 0, bytes: 0, missing: [], list: [] },
  };
  await fsp.mkdir(outDir, { recursive: true, mode: 0o700 });
  const draft = archiveName(now);
  const temp = path.join(
    outDir,
    '.' + draft + '.' + crypto.randomBytes(4).toString('hex') + '.tmp',
  );
  const m = meter();
  const t0 = Date.now();
  try {
    await pipeline(
      Readable.from(backupRecords(client, { place, created: now, stats }), {
        objectMode: false,
      }),
      zlib.createGzip({ level: 6 }),
      sealStream(recipient, { created: now }),
      m,
      fs.createWriteStream(temp, { mode: 0o600, flags: 'wx' }),
    );
  } catch (e) {
    await fsp.rm(temp, { force: true });
    throw e;
  } finally {
    await client.query('select pg_advisory_unlock($1)', [LOCK]).catch(() => {});
    release();
  }
  const complete = stats.files.missing.length === 0;
  const { name, file } = await placeArchive(temp, outDir, now, !complete);
  const sha256 = m.digest();
  const manifest = {
    format: 'unistay-backup-manifest',
    version: 2,
    archive: name,
    created: new Date(now).toISOString(),
    size: m.bytes,
    sha256,
    keyId: recipient.id,
    complete,
    schema: stats.schema,
    rows: stats.rows,
    tables: stats.tables,
    files: {
      count: stats.files.count,
      bytes: stats.files.bytes,
      missing: stats.files.missing,
      list: stats.files.list,
    },
    seconds: Math.round((Date.now() - t0) / 100) / 10,
  };
  const manifestFile = file.replace(/\.usb2$/, '.manifest.json');
  await fsp.writeFile(manifestFile, JSON.stringify(manifest, null, 1) + '\n', { mode: 0o600 });
  log(
    `arxiv: ${name}, ${(m.bytes / 1048576).toFixed(1)} MB, ${stats.rows} qator, ${stats.files.count} fayl`,
  );
  let copy = 'off',
    copyError = '';
  if (copyDir)
    try {
      await copyVerified(file, copyDir, sha256);
      await copyVerified(manifestFile, copyDir, '');
      copy = 'ok';
    } catch (e) {
      copy = 'failed';
      copyError = 'Ikkinchi joyga nusxa ko‘chmadi: ' + (e instanceof Error ? e.message : String(e));
    }
  const policy = keepPolicy(keep);
  const removed = (await applyRetention(outDir, policy)).remove;
  if (copy === 'ok') await applyRetention(copyDir, policy);
  return {
    archive: name,
    file,
    manifest,
    size: m.bytes,
    sha256,
    complete,
    copy,
    removed,
    status: complete && copy !== 'failed' ? 'ok' : 'partial',
    error:
      [
        complete ? '' : `${stats.files.missing.length} ta fayl diskda yo‘q yoki o‘zgargan`,
        copyError,
      ]
        .filter(Boolean)
        .join('; ') || null,
  };
}

/* ------------------------------ ✅ tekshirish (kalitsiz) ------------------------------ */

/** Arxiv manifestdagi hajm va SHA-256 ga mosmi (yopiq kalit kerak emas). */
export async function checkArchive(file) {
  const manifest = JSON.parse(
    await fsp.readFile(file.replace(/\.usb2$/, '.manifest.json'), 'utf8'),
  );
  const stat = await fsp.stat(file);
  const sha256 = await sha256File(file);
  return {
    ok: stat.size === manifest.size && sha256 === manifest.sha256,
    size: stat.size,
    sha256,
    manifest,
  };
}

/* ------------------------------ ♻️ tiklash ------------------------------ */

/** Arxivni BO'SH bazaga (jadvali yo'q) va bo'sh fayllar papkasiga tiklash, so'ng solishtirish.
    target — egasi roli (jadval yaratadi); filesDir — papka yo'li yoki tayyor joy (FilePlace).
    Natija: vaqt (ms), jadvallar, hisoblar, ballar, fayllar, bog'lanishlar.
    @param {{ archive: string, privateKey: string | Buffer, target: string, filesDir?: string | FilePlace | null,
              log?: (m: string) => void }} p */
export async function restoreBackup({
  archive,
  privateKey,
  target,
  filesDir = '',
  log = () => {},
}) {
  const t0 = performance.now();
  const recipient = privateKeyFrom(privateKey);
  const place = placeOf(filesDir);
  const client = new pg.Client({ connectionString: target, application_name: 'unistay-restore' });
  await client.connect();
  const written = [];
  let meta = null,
    end = null,
    inTx = false,
    touched = false;
  try {
    const n = (
      await client.query("select count(*)::int as n from pg_tables where schemaname = 'public'")
    ).rows[0].n;
    if (n)
      throw new Error('Maqsad baza bo‘sh emas — tiklash to‘xtatildi (faqat yangi, bo‘sh bazaga).');
    if (place && !(await place.empty()))
      throw new Error(
        (place.kind === 's3' ? 'Fayl ombori' : 'Fayllar papkasi') +
          ' bo‘sh emas — tiklash to‘xtatildi.',
      );
    const code = listMigrations();
    let table = null,
      batch = [],
      batchBytes = 0,
      file = null;
    const flush = async () => {
      if (!batch.length) return;
      await client.query(
        `insert into ${ident(table)} overriding system value
         select * from jsonb_populate_recordset(null::${ident(table)}, $1::jsonb)`,
        ['[' + batch.join(',') + ']'],
      );
      batch = [];
      batchBytes = 0;
    };
    for await (const rec of readRecords(archive, recipient)) {
      if (rec.k === 'meta') {
        meta = rec;
        for (const s of rec.schema) {
          const c = code.find((x) => x.version === s.version);
          if (!c || c.checksum !== s.checksum)
            throw new Error(
              `Arxiv sxemasi (${s.version}_${s.name}) koddagi migratsiyaga mos emas — mos versiyadagi kod bilan tiklang.`,
            );
        }
        const upTo = rec.schema.length ? rec.schema[rec.schema.length - 1].version : 0;
        touched = true;
        await migrate(client, { upTo });
        await client.query('begin');
        inTx = true;
        await client.query("set local timezone = 'UTC'");
        await client.query('set constraints all deferred');
      } else if (rec.k === 'table') {
        await flush();
        table = rec.t;
        if (!meta?.tables.includes(table)) throw new Error('Arxivda notanish jadval: ' + table);
        // migratsiya qo'shgan boshlang'ich qatorlar (masalan, rollar) arxivdagisi bilan almashtiriladi
        await client.query(`delete from ${ident(table)}`);
      } else if (rec.k === 'r') {
        if (rec.t !== table) throw new Error('Arxiv tartibi buzilgan');
        const j = JSON.stringify(rec.j);
        batch.push(j);
        batchBytes += j.length;
        if (batch.length >= 500 || batchBytes > 4_000_000) await flush();
      } else if (rec.k === 'f') {
        await flush();
        if (!place) throw new Error('Arxivda fayllar bor — --files papkasini bering');
        file = { ...rec, parts: [], got: 0 };
      } else if (rec.k === 'b') {
        if (!file) throw new Error('Arxiv tartibi buzilgan');
        const piece = Buffer.from(rec.d, 'base64');
        file.parts.push(piece);
        file.got += piece.length;
        if (file.got > file.size) throw new Error('Fayl ' + file.id + ' ning hajmi mos emas');
      } else if (rec.k === 'fe') {
        if (!file || file.id !== rec.id) throw new Error('Arxiv tartibi buzilgan');
        const body = Buffer.concat(file.parts);
        if (sha256Of(body) !== file.sha256 || body.length !== file.size)
          throw new Error('Fayl ' + file.id + ' ning SHA-256 mos emas');
        written.push(file.id);
        await place.put(file.id, body);
        file = null;
      } else if (rec.k === 'fmiss') {
        await flush();
        log('ogohlantirish: zaxira paytida fayl yo‘q edi — ' + rec.id);
      } else if (rec.k === 'end') {
        await flush();
        end = rec;
      }
    }
    if (!meta || !end) throw new Error('Arxiv to‘liq emas');
    // identifikator ketma-ketliklari keyingi yozuvdan davom etsin
    const seqs = await client.query(`
      select c.table_name::text as t, c.column_name::text as col,
             pg_get_serial_sequence(quote_ident(c.table_name), c.column_name) as seq
        from information_schema.columns c
       where c.table_schema = 'public'
         and (c.is_identity = 'YES' or c.column_default like 'nextval(%')`);
    for (const s of seqs.rows)
      if (s.seq)
        await client.query(
          `select setval($1, coalesce((select max(${ident(s.col)}) from ${ident(s.t)}), 0) + 1, false)`,
          [s.seq],
        );
    await client.query('commit'); // tashqi kalitlar shu yerda tekshiriladi: buzilgan bog'lanish — xato
    inTx = false;
    const restoredMs = Math.round(performance.now() - t0);
    log(`ma'lumot tiklandi: ${end.rows} qator, ${restoredMs} ms`);
    const report = await compareRestore({ client, meta, end, filesDir: place });
    // arxivdan keyingi migratsiyalar (kod yangiroq bo'lsa)
    const later = await migrate(client);
    return { ...report, restoredMs, totalMs: Math.round(performance.now() - t0), migrated: later };
  } catch (e) {
    if (inTx) await client.query('rollback').catch(() => {});
    // baza boshida bo'sh edi (tekshirilgan): yarim tiklangan sxema qolmasin
    if (touched) await dropTables(client).catch(() => {});
    for (const id of written) await place?.remove(id).catch(() => {});
    throw e;
  } finally {
    await client.end().catch(() => {});
  }
}

/** Tiklangan bazani arxiv bilan solishtirish: har jadval qatorlari soni va SHA-256, fayllar va bog'lanishlar. */
export async function compareRestore({ client, meta, end, filesDir }) {
  const place = placeOf(filesDir);
  await client.query("set timezone = 'UTC'");
  const list = (await tables(client)).filter((t) => meta.tables.includes(t.name));
  const mismatched = [];
  await client.query('begin isolation level repeatable read read only'); // kursorlar uchun
  try {
    for (const t of list) {
      const d = await tableDigest(client, t);
      const want = end.tables[t.name];
      if (!want || want.rows !== d.rows || want.sha256 !== d.sha256) mismatched.push(t.name);
    }
  } finally {
    await client.query('commit');
  }
  const one = async (sql) => (await client.query(sql)).rows[0];
  const has = (t) => meta.tables.includes(t);
  const accounts = has('users') ? Number((await one('select count(*) as n from users')).n) : 0;
  const scores = has('point_events')
    ? await one(
        'select count(*)::int as events, coalesce(sum(points), 0)::int as points from point_events',
      )
    : { events: 0, points: 0 };
  const attempts = has('attempts')
    ? Number((await one('select count(*) as n from attempts')).n)
    : 0;
  // bog'lanishlar: har tirik fayl yozuvining diskda fayli bor va SHA-256 mos; diskda ortiqcha fayl yo'q
  let fileRows = [],
    badLinks = [];
  if (has('files')) {
    fileRows = (
      await client.query('select id, size, sha256 from files where deleted_at is null order by id')
    ).rows;
    for (const f of fileRows) {
      const body = place ? await place.get(f.id).catch(() => null) : null;
      if (!body || sha256Of(body) !== f.sha256) badLinks.push(f.id);
    }
  }
  const onDisk = place ? (await place.ids()).length : 0;
  const orphans = has('users')
    ? Number(
        (
          await one(
            'select count(*) as n from files f where f.owner_id is not null and not exists (select 1 from users u where u.id = f.owner_id)',
          )
        ).n,
      )
    : 0;
  const missingAtBackup = end.files?.missing || 0;
  return {
    ok:
      !mismatched.length &&
      !badLinks.length &&
      !orphans &&
      onDisk === fileRows.length - missingAtBackup,
    tables: list.length,
    rows: end.rows,
    mismatched,
    accounts,
    scores,
    attempts,
    files: { rows: fileRows.length, onDisk, bad: badLinks.length, missingAtBackup },
    links: { orphanFiles: orphans, foreignKeys: 'ok' },
  };
}

async function dropTables(client) {
  const { rows } = await client.query(
    "select tablename::text as t from pg_tables where schemaname = 'public'",
  );
  if (rows.length)
    await client.query('drop table ' + rows.map((r) => ident(r.t)).join(', ') + ' cascade');
}

/** Sinov bazasini tozalash (tiklash sinovidan keyin): public sxemadagi barcha jadvallar. */
export async function dropAll(target) {
  const client = new pg.Client({ connectionString: target });
  await client.connect();
  try {
    await dropTables(client);
  } finally {
    await client.end();
  }
}

/* ------------------------------ ⏱ ishchi uchun ------------------------------ */

/** Ishchi chaqiradi: zaxira + jurnal (backup_runs). Xato bo'lsa jurnalga yozadi va xatoni qaytaradi.
    @param {any} pool
    @param {{ startedBy?: string | null, log?: (m: string) => void, now?: number, filesDir?: string | FilePlace,
              outDir?: string, copyDir?: string, publicKey?: string, keep?: string }} [options] */
export async function runLogged(pool, { startedBy = null, log = () => {}, ...options } = {}) {
  const started = (
    await pool.query('insert into backup_runs (started_by) values ($1) returning id', [startedBy])
  ).rows[0].id;
  try {
    const r = await createBackup({ db: pool, log, ...options });
    await pool.query(
      `update backup_runs set finished_at = now(), status = $2, archive = $3, size = $4, sha256 = $5,
              sources = $6, copy = $7, error = $8 where id = $1`,
      [
        started,
        r.status,
        r.archive,
        r.size,
        r.sha256,
        JSON.stringify({
          tables: r.manifest.tables,
          rows: r.manifest.rows,
          files: {
            count: r.manifest.files.count,
            bytes: r.manifest.files.bytes,
            missing: r.manifest.files.missing.length,
          },
          schema: r.manifest.schema,
        }),
        r.copy,
        r.error,
      ],
    );
    return { id: Number(started), ...r };
  } catch (e) {
    const message = String(e instanceof Error ? e.message : e).slice(0, 500);
    await pool
      .query(
        `update backup_runs set finished_at = now(), status = 'failed', error = $2 where id = $1`,
        [started, message],
      )
      .catch(() => {});
    throw Object.assign(new Error(message), { runId: Number(started) });
  }
}

/** Zaxira sozlanganmi (ishchi har kuni rejalashtiradimi). */
export const backupConfigured = (env = process.env) =>
  !!(env.UNISTAY_BACKUP_DIR && env.UNISTAY_BACKUP_PUBLIC_KEY);

/** Kunlik zaxira vaqti (Toshkent): UNISTAY_BACKUP_TIME="03:30" → shu kungi UTC vaqt. */
export function backupRunAt(now = Date.now(), raw = process.env.UNISTAY_BACKUP_TIME || '03:30') {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(raw).trim()) || [null, '3', '30'];
  const day = dayKey(now);
  return new Date(Date.parse(day + 'T00:00:00Z') - TZ + (+m[1] * 60 + +m[2]) * 60_000);
}

/* ------------------------------ 🖥 buyruq qatori ------------------------------ */

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

async function main() {
  const [cmd, first] = process.argv.slice(2);
  if (cmd === 'keygen') {
    if (!first) throw new Error('Ishlatish: keygen <yopiq-kalit-fayli>');
    const k = generateKeys();
    await fsp.writeFile(first, k.privateKey, { mode: 0o600, flag: 'wx' });
    console.log('Yopiq kalit yozildi: ' + first + ' (kalit izi ' + k.keyId + ')');
    console.log('Uni serverda QOLDIRMANG: oflayn joyda (fleshka, seyf) ikki nusxada saqlang.');
    console.log('Serverdagi .env ga qo‘shing:');
    console.log('UNISTAY_BACKUP_PUBLIC_KEY=' + k.publicKey);
    return;
  }
  if (cmd === 'run') {
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
    try {
      const r = await runLogged(pool, { log: console.log });
      console.log(
        `Holat: ${r.status}; ikkinchi nusxa: ${r.copy}; o‘chirilgan eski arxivlar: ${r.removed.length}`,
      );
      if (r.error) console.log('Ogohlantirish: ' + r.error);
      process.exitCode = r.status === 'ok' ? 0 : 3;
    } finally {
      await pool.end();
    }
    return;
  }
  if (cmd === 'check') {
    if (!first) throw new Error('Ishlatish: check <arxiv> [--key <yopiq-kalit>]');
    const c = await checkArchive(first);
    console.log(
      `Manifest bilan: ${c.ok ? 'mos' : 'MOS EMAS'} (hajm ${c.size}, SHA-256 ${c.sha256.slice(0, 16)}…)`,
    );
    if (arg('--key')) {
      const recipient = privateKeyFrom(await fsp.readFile(arg('--key'), 'utf8'));
      let rows = 0,
        files = 0,
        end = null;
      for await (const rec of readRecords(first, recipient)) {
        if (rec.k === 'r') rows++;
        else if (rec.k === 'fe' && rec.ok) files++;
        else if (rec.k === 'end') end = rec;
      }
      if (!end || end.rows !== rows) throw new Error('Arxiv to‘liq emas');
      console.log(`Ochildi: ${rows} qator, ${files} fayl — butun.`);
    }
    if (!c.ok) process.exitCode = 3;
    return;
  }
  if (cmd === 'restore' || cmd === 'drill') {
    const key = arg('--key'),
      target = arg('--target');
    if (!key || !target)
      throw new Error('Kerak: --key <yopiq-kalit-fayli> --target <bo‘sh-baza-url>');
    let archive = first && !first.startsWith('--') ? first : 'latest';
    if (archive === 'latest') {
      const dir = process.env.UNISTAY_BACKUP_DIR || '';
      const last = (await listArchives(dir)).find((x) => x.complete);
      if (!last) throw new Error('To‘liq arxiv topilmadi: ' + dir);
      archive = path.join(dir, last.name);
    }
    // --files s3 — sozlamadagi S3-mos ombor (UNISTAY_FILES_S3_*; bo'sh bo'lishi shart), aks holda papka yo'li
    const files = arg('--files') || '';
    const place = files === 's3' ? filePlace() : placeOf(files);
    if (files === 's3' && place.kind !== 's3') throw new Error('UNISTAY_FILES_S3_* sozlanmagan');
    const report = await restoreBackup({
      archive,
      privateKey: await fsp.readFile(key, 'utf8'),
      target,
      filesDir: place,
      log: console.log,
    });
    console.log(JSON.stringify(report, null, 1));
    if (cmd === 'drill') {
      if (process.env.DATABASE_URL) {
        const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
        try {
          await pool.query(
            `update backup_runs set restore_tested_at = now(), restore_ms = $2, restore_status = $3
              where archive = $1`,
            [path.basename(archive), report.totalMs, report.ok ? 'ok' : 'failed'],
          );
        } finally {
          await pool.end();
        }
      }
      if (!process.argv.includes('--keep')) {
        await dropAll(target);
        for (const id of place ? await place.ids() : []) await place.remove(id);
        if (place?.kind === 'disk') await fsp.rm(files, { recursive: true, force: true });
        console.log('Sinov bazasi va fayllari tozalandi.');
      }
    }
    console.log(
      report.ok
        ? 'Tiklash va solishtirish: MOS.'
        : 'Tiklash: FARQ BOR — yuqoridagi hisobotni ko‘ring.',
    );
    process.exitCode = report.ok ? 0 : 3;
    return;
  }
  console.error('Buyruqlar: keygen | run | check | restore | drill (izoh — fayl boshida)');
  process.exitCode = 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href)
  main().catch((e) => {
    console.error('Xato:', e instanceof Error ? e.message : e);
    process.exit(1);
  });
