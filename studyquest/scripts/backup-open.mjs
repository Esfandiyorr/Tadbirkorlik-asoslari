#!/usr/bin/env node
/* 💾 Shifrlangan kunlik zaxirani (.usb) ochish → .json.gz (lib/server/backup.ts bilan bir xil format).
   Ishlatish:  CRON_SECRET=<kalit> node scripts/backup-open.mjs <fayl.usb | https://…blob…> [chiqish.json.gz]
   Kalit — Vercel'dagi BACKUP_KEY yoki CRON_SECRET. */
import { readFile, writeFile } from 'node:fs/promises';
import { createDecipheriv, createHash, hkdfSync } from 'node:crypto';

const [src, out = 'unistay-zaxira.json.gz'] = process.argv.slice(2);
const secret = process.env.BACKUP_KEY || process.env.CRON_SECRET || '';
if (!src || secret.length < 16) {
  console.error(
    'Ishlatish: CRON_SECRET=<kalit> node scripts/backup-open.mjs <fayl.usb|url> [chiqish.json.gz]',
  );
  process.exit(1);
}
const sealed = /^https?:\/\//.test(src)
  ? Buffer.from(await (await fetch(src)).arrayBuffer())
  : await readFile(src);
const key = Buffer.from(hkdfSync('sha256', secret, 'unistay-backup', 'v1', 32));
const id = createHash('sha256').update(key).digest('hex').slice(0, 8);
if (sealed.subarray(0, 4).toString() !== 'USB1') throw new Error('Bu zaxira fayli emas.');
if (sealed.subarray(4, 12).toString() !== id) throw new Error('Kalit mos emas.');
const d = createDecipheriv('aes-256-gcm', key, sealed.subarray(12, 24));
d.setAuthTag(sealed.subarray(24, 40));
await writeFile(out, Buffer.concat([d.update(sealed.subarray(40)), d.final()]));
console.log('Tayyor:', out);
