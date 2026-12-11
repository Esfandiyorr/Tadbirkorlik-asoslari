#!/usr/bin/env node
/* 💾 Zaxirani (.json.gz) YANGI, BO'SH bazaga tiklash — Google eski bazani yopib qo'ysa, saytni boshqa bazaga
   ko'chirish uchun. Bo'sh bo'lmagan bazaga yozmaydi.
   Ishlatish (Firebase xizmat hisobi kalitlari bilan):
     FIREBASE_PROJECT_ID=… FIREBASE_CLIENT_EMAIL=… FIREBASE_PRIVATE_KEY="…" FIREBASE_DATABASE_URL=<yangi baza> \
       node scripts/backup-restore.mjs zaxira.json.gz [--firestore]
   --firestore: Firestore hujjatlarini ham tiklaydi (mavjud hujjatlar o'zgartirilmaydi). */
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { initializeApp, cert } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

const [file, ...flags] = process.argv.slice(2);
const env = process.env;
if (
  !file ||
  !env.FIREBASE_PROJECT_ID ||
  !env.FIREBASE_CLIENT_EMAIL ||
  !env.FIREBASE_PRIVATE_KEY ||
  !env.FIREBASE_DATABASE_URL
) {
  console.error(
    'Kerak: zaxira fayli va FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_DATABASE_URL',
  );
  process.exit(1);
}
const backup = JSON.parse(gunzipSync(await readFile(file)).toString());
if (backup.version !== 1) throw new Error('Noma’lum zaxira versiyasi');
const app = initializeApp({
  credential: cert({
    projectId: env.FIREBASE_PROJECT_ID,
    clientEmail: env.FIREBASE_CLIENT_EMAIL,
    privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
  databaseURL: env.FIREBASE_DATABASE_URL,
});
if (backup.rtdb) {
  const db = getDatabase(app);
  const now = (await db.ref('/').get()).val();
  if (now !== null) throw new Error('Yangi baza bo‘sh emas — tiklash to‘xtatildi.');
  await db.ref('/').set(backup.rtdb);
  console.log('Realtime Database tiklandi:', Object.keys(backup.rtdb).join(', '));
} else console.log('Zaxirada Realtime Database qismi yo‘q.');
if (flags.includes('--firestore')) {
  const fs = getFirestore(app);
  const back = (v) =>
    Array.isArray(v)
      ? v.map(back)
      : v && typeof v === 'object'
        ? '__time' in v
          ? Timestamp.fromMillis(v.__time)
          : '__bytes' in v
            ? Buffer.from(v.__bytes, 'base64')
            : '__ref' in v
              ? fs.doc(v.__ref)
              : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, back(x)]))
        : v;
  let made = 0,
    kept = 0;
  for (const [col, docs] of Object.entries(backup.firestore || {}))
    for (const [id, data] of Object.entries(docs))
      await fs
        .collection(col)
        .doc(id)
        .create(back(data))
        .then(() => made++)
        .catch(() => kept++);
  console.log(`Firestore: ${made} ta hujjat tiklandi, ${kept} tasi allaqachon bor edi.`);
}
process.exit(0);
