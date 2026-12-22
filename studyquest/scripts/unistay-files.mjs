#!/usr/bin/env node
/* 📁 Fayllar turadigan joy: serverdagi papka yoki S3-mos ombor. Ilova (lib/server/unistay/files.ts), kunlik zaxira va
   tiklash (scripts/unistay-backup.mjs) shu bitta qatlam bilan ishlaydi — joy almashsa kod o'zgarmaydi.

   Sozlash (.env):
     UNISTAY_FILES_DIR            — papka (sukut; Docker'da alohida hajm);
     UNISTAY_FILES_S3_ENDPOINT    — S3-mos ombor manzili, masalan https://s3.ombor.uz (berilsa — papka o'rniga shu);
     UNISTAY_FILES_S3_BUCKET, UNISTAY_FILES_S3_KEY_ID, UNISTAY_FILES_S3_SECRET — ombor nomi va kaliti;
     UNISTAY_FILES_S3_REGION      — sukut us-east-1; UNISTAY_FILES_S3_PREFIX — papka nomi (ixtiyoriy).
   Sozlama chala bo'lsa xato beriladi: fayl jimgina boshqa joyga yozilib ketmaydi. Ombor yopiq bo'lishi shart —
   fayllar faqat ruxsatni tekshiradigan API orqali beriladi. So'rovlar AWS Signature V4 bilan imzolanadi.

   Buyruqlar:
     node scripts/unistay-files.mjs check           — yozish, o'qish va o'chirishni sinash
     node scripts/unistay-files.mjs copy <papka>    — papkadagi fayllarni sozlangan S3 omborga ko'chirish (nusxa:
                                                      papkadagilar o'chmaydi; bori SHA-256 bilan solishtiriladi) */
import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const FILE_ID = /^[A-Za-z0-9_-]{8,80}$/;
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const hmac = (key, s) => crypto.createHmac('sha256', key).update(s).digest();
const goodId = (id) => {
  if (!FILE_ID.test(id)) throw new Error('Fayl id noto‘g‘ri');
  return id;
};

/** @typedef {{ kind: 'disk', dir: string } | { kind: 's3', endpoint: string, bucket: string, keyId: string,
      secret: string, region: string, prefix: string } | { kind: 'none' }} FilesConfig */
/** @param {Record<string, string | undefined>} [env] @returns {FilesConfig} */
export function filesConfig(env = process.env) {
  const s3 = {
    endpoint: env.UNISTAY_FILES_S3_ENDPOINT || '',
    bucket: env.UNISTAY_FILES_S3_BUCKET || '',
    keyId: env.UNISTAY_FILES_S3_KEY_ID || '',
    secret: env.UNISTAY_FILES_S3_SECRET || '',
  };
  const given = Object.values(s3).filter(Boolean).length;
  if (given && given < 4)
    throw new Error(
      'S3 sozlamasi chala: UNISTAY_FILES_S3_ENDPOINT, _BUCKET, _KEY_ID va _SECRET birga beriladi',
    );
  if (given) {
    const u = new URL(s3.endpoint);
    if (u.protocol !== 'https:' && !/^(127\.0\.0\.1|localhost|\[::1\])$/.test(u.hostname))
      throw new Error('UNISTAY_FILES_S3_ENDPOINT https:// bilan boshlanishi kerak');
    const prefix = (env.UNISTAY_FILES_S3_PREFIX || '').replace(/^\/+|\/+$/g, '');
    if (prefix && !/^[A-Za-z0-9_/-]+$/.test(prefix))
      throw new Error('UNISTAY_FILES_S3_PREFIX faqat harf, raqam, - _ / dan iborat bo‘lsin');
    return {
      kind: 's3',
      ...s3,
      endpoint: s3.endpoint.replace(/\/+$/, ''),
      region: env.UNISTAY_FILES_S3_REGION || 'us-east-1',
      prefix: prefix ? prefix + '/' : '',
    };
  }
  return env.UNISTAY_FILES_DIR ? { kind: 'disk', dir: env.UNISTAY_FILES_DIR } : { kind: 'none' };
}

/** @typedef {{ kind: 'disk' | 's3' | 'none', put(id: string, body: Buffer): Promise<void>,
      get(id: string): Promise<Buffer | null>, remove(id: string): Promise<void>, ids(): Promise<string[]>,
      empty(): Promise<boolean> }} FilePlace — empty: joyda (begona fayllar ham) hech narsa yo'q */

/** Serverdagi papka: <papka>/<id boshidagi 2 belgi>/<id>. Yarim yozilgan fayl ko'rinmaydi (vaqtinchalik nom → rename).
    @param {string} dir @returns {FilePlace} */
export function diskPlace(dir) {
  const where = (id) => path.join(dir, goodId(id).slice(0, 2), id);
  return {
    kind: 'disk',
    async put(id, body) {
      const full = where(id);
      await fsp.mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
      const temp = full + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
      await fsp.writeFile(temp, body, { mode: 0o600, flag: 'wx' });
      await fsp.rename(temp, full);
    },
    async get(id) {
      try {
        return await fsp.readFile(where(id));
      } catch (e) {
        if (e && typeof e === 'object' && 'code' in e && e.code === 'ENOENT') return null;
        throw e;
      }
    },
    remove: (id) => fsp.rm(where(id), { force: true }),
    async ids() {
      const out = [];
      for (const sub of await fsp.readdir(dir, { withFileTypes: true }).catch(() => []))
        if (sub.isDirectory())
          for (const n of await fsp.readdir(path.join(dir, sub.name)))
            if (FILE_ID.test(n)) out.push(n);
      return out;
    },
    // begona fayl ham «bo'sh emas»: tiklash sinovi tugagach papkani butunlay o'chiradi
    async empty() {
      const items = await fsp
        .readdir(dir, { recursive: true, withFileTypes: true })
        .catch((e) => (e.code === 'ENOENT' ? [] : Promise.reject(e)));
      return !items.some((d) => !d.isDirectory());
    },
  };
}

/** RFC 3986 bo'yicha kodlash (AWS imzosi shuni talab qiladi). */
const enc = (s) =>
  encodeURIComponent(s).replace(
    /[!'()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  );

/** AWS Signature V4 (S3): Authorization sarlavhasi.
    @param {{ method: string, url: string, headers?: Record<string, string>, bodyHash: string, keyId: string,
              secret: string, region: string, amzDate: string }} p */
export function signV4({ method, url, headers = {}, bodyHash, keyId, secret, region, amzDate }) {
  const u = new URL(url);
  /** @type {Record<string, string>} */
  const all = { host: u.host, 'x-amz-content-sha256': bodyHash, 'x-amz-date': amzDate };
  for (const [k, v] of Object.entries(headers)) all[k.toLowerCase()] = String(v).trim();
  const names = Object.keys(all).sort();
  const query = [...u.searchParams]
    .map(([k, v]) => [enc(k), enc(v)])
    .sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : 1))
    .map((p) => p.join('='))
    .join('&');
  const canonical = [
    method,
    // yo'l allaqachon kodlangan (S3 uni ikkinchi marta kodlamaydi)
    u.pathname
      .split('/')
      .map((p) => enc(decodeURIComponent(p)))
      .join('/'),
    query,
    ...names.map((n) => `${n}:${all[n]}`),
    '',
    names.join(';'),
    bodyHash,
  ].join('\n');
  const day = amzDate.slice(0, 8),
    scope = `${day}/${region}/s3/aws4_request`;
  const key = hmac(hmac(hmac(hmac('AWS4' + secret, day), region), 's3'), 'aws4_request');
  const signature = hmac(
    key,
    ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonical)].join('\n'),
  ).toString('hex');
  return `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${names.join(';')}, Signature=${signature}`;
}

const TIMEOUT = 20_000;
/** @param {Extract<FilesConfig, { kind: 's3' }>} c @returns {FilePlace} */
export function s3Place(c) {
  const base = `${c.endpoint}/${enc(c.bucket)}`;
  const at = (id) => `${base}/${c.prefix}${goodId(id).slice(0, 2)}/${id}`;
  /** Hamma amal qayta bajarilsa ham natija bir xil — tarmoq uzilsa yoki ombor band bo'lsa ikki marta qayta uriniladi. */
  const call = async (method, url, body = null) => {
    const bodyHash = sha256(body || '');
    for (let turn = 0; ; turn++) {
      const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
      /** @type {Response | null} */
      let r = null,
        why = '';
      try {
        r = await fetch(url, {
          method,
          body,
          redirect: 'error',
          signal: AbortSignal.timeout(TIMEOUT),
          headers: {
            'x-amz-content-sha256': bodyHash,
            'x-amz-date': amzDate,
            authorization: signV4({ ...c, method, url, bodyHash, amzDate }),
          },
        });
      } catch (e) {
        why = e instanceof Error ? e.name : 'tarmoq';
      }
      if (r && (r.ok || r.status === 404)) return r;
      if (r) {
        why = String(r.status);
        await r.body?.cancel().catch(() => {});
      }
      // sozlama xatosi (ruxsat, nom) qayta urinish bilan tuzalmaydi
      if (turn >= 2 || (r && r.status < 500 && r.status !== 429))
        throw new Error(`Fayl ombori javob bermadi (${method}, ${why})`);
      await new Promise((ok) => setTimeout(ok, 200 * 4 ** turn));
    }
  };
  const list = async (max, next = '') => {
    const q = { 'list-type': '2', prefix: c.prefix, 'max-keys': String(max) };
    if (next) q['continuation-token'] = next;
    const r = await call(
      'GET',
      `${base}?${Object.entries(q)
        .map(([k, v]) => enc(k) + '=' + enc(v))
        .join('&')}`,
    );
    if (!r.ok) throw new Error('Fayl ombori topilmadi (404) — nomini tekshiring');
    return r.text();
  };
  return {
    kind: 's3',
    async put(id, body) {
      const r = await call('PUT', at(id), body);
      if (!r.ok) throw new Error('Fayl ombori topilmadi (PUT, 404) — nomini tekshiring');
      await r.body?.cancel().catch(() => {});
    },
    async get(id) {
      const r = await call('GET', at(id));
      if (r.status === 404) {
        await r.body?.cancel().catch(() => {});
        return null;
      }
      return Buffer.from(await r.arrayBuffer());
    },
    async remove(id) {
      const r = await call('DELETE', at(id));
      await r.body?.cancel().catch(() => {});
    },
    async ids() {
      const out = [];
      let next = '';
      do {
        const xml = await list(1000, next);
        for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) {
          const rest = m[1].startsWith(c.prefix) ? m[1].slice(c.prefix.length) : '';
          const [dir, id, more] = rest.split('/');
          if (id && more === undefined && FILE_ID.test(id) && dir === id.slice(0, 2)) out.push(id);
        }
        next = /<IsTruncated>true<\/IsTruncated>/.test(xml)
          ? /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(xml)?.[1] || ''
          : '';
      } while (next);
      return out;
    },
    empty: async () => !/<Key>/.test(await list(1)),
  };
}

const missing = () => {
  throw new Error('Fayllar joyi sozlanmagan: UNISTAY_FILES_DIR yoki UNISTAY_FILES_S3_*');
};
/** Sozlangan joy. @param {FilesConfig} [c] @returns {FilePlace} */
export function filePlace(c = filesConfig()) {
  if (c.kind === 's3') return s3Place(c);
  if (c.kind === 'disk') return diskPlace(c.dir);
  return {
    kind: 'none',
    put: async () => missing(),
    get: async () => missing(),
    remove: async () => missing(),
    ids: async () => missing(),
    empty: async () => missing(),
  };
}
/** Haqiqiy sinov: kichik fayl yoziladi, o'qiladi va o'chiriladi. @param {FilePlace} place */
export async function probePlace(place) {
  const id = 'holat-' + crypto.randomBytes(9).toString('hex');
  const body = Buffer.from('holat ' + id);
  try {
    await place.put(id, body);
    return !!(await place.get(id))?.equals(body);
  } finally {
    await place.remove(id).catch(() => {});
  }
}
/** Papkadan omborga nusxalash. Bor fayl qayta yuborilmaydi, lekin mazmuni solishtiriladi.
    @param {{ from: FilePlace, to: FilePlace, log?: (m: string) => void }} p */
export async function copyFiles({ from, to, log = () => {} }) {
  const have = new Set(await to.ids());
  const out = { copied: 0, same: 0, bad: /** @type {string[]} */ ([]) };
  for (const id of await from.ids()) {
    const body = await from.get(id);
    if (!body) continue;
    if (!have.has(id)) await to.put(id, body);
    const got = await to.get(id);
    if (!got || sha256(got) !== sha256(body)) out.bad.push(id);
    else if (have.has(id)) out.same++;
    else out.copied++;
    if ((out.copied + out.same) % 200 === 0) log(`… ${out.copied + out.same} ta fayl`);
  }
  return out;
}

async function main() {
  const [cmd, dir] = process.argv.slice(2);
  if (cmd === 'check') {
    const place = filePlace();
    const ok = await probePlace(place);
    console.log(`${place.kind === 's3' ? 'S3 ombori' : 'Papka'}: ${ok ? 'ISHLAYDI' : 'XATO'}`);
    process.exitCode = ok ? 0 : 3;
    return;
  }
  if (cmd === 'copy' && dir) {
    const to = filePlace();
    if (to.kind !== 's3') throw new Error('UNISTAY_FILES_S3_* sozlanmagan');
    const r = await copyFiles({ from: diskPlace(dir), to, log: console.log });
    console.log(`Ko‘chirildi: ${r.copied}, oldindan bor: ${r.same}, mos emas: ${r.bad.length}`);
    process.exitCode = r.bad.length ? 3 : 0;
    return;
  }
  console.error('Buyruqlar: check | copy <papka> (izoh — fayl boshida)');
  process.exitCode = 2;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href)
  main().catch((e) => {
    console.error('Xato:', e instanceof Error ? e.message : e);
    process.exit(1);
  });
