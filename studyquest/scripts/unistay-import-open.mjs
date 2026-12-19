#!/usr/bin/env node
/* 🗂 Eski eksportning asl fayli (05-topshiriq, import_originals): u egasining OCHIQ kaliti bilan shifrlangan
   (zaxira bilan bir xil USB2 formati). Yopiq kalit serverda yo'q, shuning uchun ikki bosqich:

     1) serverda (yopiq kalitsiz):  node scripts/unistay-import-open.mjs export <partiya-raqami> <chiqish.usb2>
        — DATABASE_URL dagi bazadan shifrlangan faylni yig'ib yozadi (ochiq matn chiqmaydi);
     2) egasining kompyuterida:      node scripts/unistay-import-open.mjs open <fayl.usb2> --key <yopiq-kalit.pem> <chiqish>
        — shifrni ochadi va SHA-256 ni sarlavhadagi bilan solishtiradi.

   Docker'da 1-bosqich (papka uid 1000 egasiga tegishli bo'lsin, UZCLOUD.md 10-bo'lim):
     install -d -m 700 -o 1000 -g 1000 /root/import
     docker compose run --rm -v /root/import:/out worker node scripts/unistay-import-open.mjs export 1 /out/1.usb2 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { openStream, privateKeyFrom } from './unistay-backup.mjs';

/**
 * Partiyaning shifrlangan asl faylini bazadan yig'ish.
 * @param {pg.Client} client
 * @param {number} batch
 */
export async function sealedOriginal(client, batch) {
  const r = await client.query(
    'select data from import_originals where batch_id = $1 order by part',
    [batch],
  );
  if (!r.rows.length) throw new Error('Bu partiyaning asl fayli topilmadi');
  return Buffer.concat(r.rows.map((x) => x.data));
}

/**
 * Shifrni ochish (yopiq kalit bilan). Sarlavhadagi SHA-256 bilan solishtiradi.
 * @param {string} file
 * @param {string} keyPem
 * @param {string} out
 */
export async function openOriginal(file, keyPem, out) {
  /** @type {Record<string, any>} */
  let header = {};
  const hash = crypto.createHash('sha256');
  const temp = out + '.' + crypto.randomBytes(4).toString('hex') + '.tmp';
  await pipeline(
    fs.createReadStream(file),
    openStream(privateKeyFrom(keyPem), (/** @type {Record<string, any>} */ h) => (header = h)),
    async function* (source) {
      for await (const chunk of source) {
        hash.update(chunk);
        yield chunk;
      }
    },
    fs.createWriteStream(temp, { mode: 0o600 }),
  );
  const sha = hash.digest('hex');
  if (header.kind !== 'legacy-import' || (header.sha256 && header.sha256 !== sha)) {
    await fsp.rm(temp, { force: true });
    throw new Error('Fayl import asli emas yoki nazorat summasi mos emas');
  }
  await fsp.rename(temp, out);
  return { sha256: sha, size: Number(header.size) };
}

const self =
  !!process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (self) {
  const [cmd, a, b] = process.argv
    .slice(2)
    .filter((x, i, all) => x !== '--key' && all[i - 1] !== '--key');
  const keyAt = process.argv.indexOf('--key');
  try {
    if (cmd === 'export' && a && b) {
      const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
      await client.connect();
      try {
        const sealed = await sealedOriginal(client, Number(a));
        await fsp.writeFile(b, sealed, { mode: 0o600, flag: 'wx' });
        console.log(`Shifrlangan asl fayl: ${b} (${sealed.length} bayt)`);
      } finally {
        await client.end();
      }
    } else if (cmd === 'open' && a && b && keyAt > 0) {
      const r = await openOriginal(a, await fsp.readFile(process.argv[keyAt + 1], 'utf8'), b);
      console.log(`Ochildi: ${b} (${r.size} bayt, SHA-256 ${r.sha256.slice(0, 16)}… mos)`);
    } else {
      console.error(
        'Ishlatish:\n  export <partiya> <chiqish.usb2>\n  open <fayl.usb2> --key <yopiq-kalit.pem> <chiqish>',
      );
      process.exit(2);
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}
