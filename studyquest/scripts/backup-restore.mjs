#!/usr/bin/env node
/* 💾 Zaxirani (.json.gz) tekshirish yoki YANGI, BO'SH bazaga tiklash — Google eski bazani yopib qo'ysa, saytni
   boshqa bazaga ko'chirish uchun. Bo'sh bo'lmagan bazaga yozmaydi.
   Faqat tekshirish (hech qayerga ulanmaydi):
     node scripts/backup-restore.mjs zaxira.json.gz --check
   Tiklash (Firebase xizmat hisobi kalitlari bilan):
     FIREBASE_PROJECT_ID=… FIREBASE_CLIENT_EMAIL=… FIREBASE_PRIVATE_KEY="…" FIREBASE_DATABASE_URL=<yangi baza> \
       node scripts/backup-restore.mjs zaxira.json.gz [--firestore] [--auth]
   --firestore: Firestore hujjatlarini ham tiklaydi (mavjud hujjatlar o'zgartirilmaydi).
   --auth: kirish tizimi hisoblarini ham tiklaydi (bir xil uid bilan; parolsiz — Google bilan kiriladi).
   --allow-partial: QISMAN nusxani (biror manba o'qilmagan, complete: false) tiklashga ruxsat. Usiz qisman nusxa
     tiklanmaydi — oxirgi to'liq nusxani ishlating.
   Ko'chirish eksportida PIN va parol izlari yo'q: tiklangandan keyin talabalar parolni qayta o'rnatadi.
   Katta baza (rasmlar, PDF bo'laklari) bitta so'rovga sig'maydi — u BACKUP_WRITE_LIMIT baytdan (8 MB)
   oshmaydigan bo'laklarga bo'linib yoziladi. */
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

const [file, ...flags] = process.argv.slice(2);
const env = process.env;
const LIMIT = Number(env.BACKUP_WRITE_LIMIT) || 8 * 1024 * 1024;
const checkOnly = flags.includes('--check');
if (
  !file ||
  (!checkOnly &&
    (!env.FIREBASE_PROJECT_ID ||
      !env.FIREBASE_CLIENT_EMAIL ||
      !env.FIREBASE_PRIVATE_KEY ||
      !env.FIREBASE_DATABASE_URL))
) {
  console.error(
    'Kerak: zaxira fayli va (--check bo‘lmasa) FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_DATABASE_URL',
  );
  process.exit(1);
}
const backup = JSON.parse(gunzipSync(await readFile(file)).toString());
if (backup.version !== 1) throw new Error('Noma’lum zaxira versiyasi');

/** Daraxtni LIMIT dan oshmaydigan yozuvlarga bo'lish: [[yo'l, qiymat], …]. */
function pieces(value, path = '') {
  const size = Buffer.byteLength(JSON.stringify(value) ?? 'null');
  if (size <= LIMIT || !value || typeof value !== 'object' || Array.isArray(value))
    return [[path || '/', value]];
  return Object.entries(value).flatMap(([k, v]) => pieces(v, path + '/' + k));
}

const mb = (n) => (n / 1048576).toFixed(1) + ' MB';
const NAMES = {
  rtdb: 'Realtime Database',
  firestore: 'Firestore',
  auth: 'Kirish tizimi',
  files: 'Fayllar',
};
if (backup.sources) {
  console.log(backup.complete === false ? 'Holat: QISMAN nusxa' : 'Holat: to‘liq nusxa');
  for (const [k, v] of Object.entries(backup.sources))
    console.log(
      `  ${NAMES[k] || k}: ${v.status}` +
        (v.reason ? ` (${v.reason})` : '') +
        (v.count !== undefined ? `, ${v.count} ta` : '') +
        (v.bytes !== undefined ? `, ${mb(v.bytes)}` : '') +
        (v.failed?.length ? `, o‘qilmagan: ${v.failed.join(', ')}` : '') +
        (v.external ? `, tashqi omborda (zaxirada yo‘q): ${v.external} ta` : ''),
    );
}
if (backup.redacted) console.log(`Olib tashlangan maxfiy maydonlar: ${backup.redacted.removed} ta`);
const docs = Object.values(backup.firestore || {}).reduce((n, d) => n + Object.keys(d).length, 0);
const writes = backup.rtdb ? pieces(backup.rtdb) : [];
console.log('Zaxira vaqti:', new Date(backup.at).toISOString(), '· manba:', backup.source);
console.log(
  backup.rtdb
    ? `Talabalar bazasi (Realtime Database): ${Object.keys(backup.rtdb).join(', ')} — ${mb(Buffer.byteLength(JSON.stringify(backup.rtdb)))}, ${writes.length} ta yozuvda tiklanadi`
    : 'Talabalar bazasi (Realtime Database) qismi yo‘q' +
        (backup.rtdbMissing ? ` (${backup.rtdbMissing})` : ''),
);
console.log(
  `Firestore: ${Object.keys(backup.firestore || {}).length} ta kolleksiya, ${docs} ta hujjat`,
);
console.log(
  backup.auth
    ? `Kirish tizimi hisoblari: ${backup.auth.length} ta`
    : 'Kirish tizimi hisoblari yo‘q' + (backup.authMissing ? ` (${backup.authMissing})` : ''),
);
if (checkOnly) process.exit(0);
if (backup.complete === false && !flags.includes('--allow-partial')) {
  console.error(
    'Bu QISMAN nusxa — tiklanmadi. Oxirgi to‘liq nusxani ishlating yoki --allow-partial bering.',
  );
  process.exit(3);
}

const { initializeApp, cert } = await import('firebase-admin/app');
const app = initializeApp({
  credential: cert({
    projectId: env.FIREBASE_PROJECT_ID,
    clientEmail: env.FIREBASE_CLIENT_EMAIL,
    privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
  databaseURL: env.FIREBASE_DATABASE_URL,
});
if (backup.rtdb) {
  const { getDatabase } = await import('firebase-admin/database');
  const db = getDatabase(app);
  const now = (await db.ref('/').limitToFirst(1).get()).val();
  if (now !== null) throw new Error('Yangi baza bo‘sh emas — tiklash to‘xtatildi.');
  let done = 0;
  for (const [path, value] of writes) {
    await db.ref(path).set(value);
    if (++done % 25 === 0) console.log(`  … ${done}/${writes.length}`);
  }
  console.log('Realtime Database tiklandi:', Object.keys(backup.rtdb).join(', '));
}
if (flags.includes('--firestore')) {
  const { getFirestore, Timestamp } = await import('firebase-admin/firestore');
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
if (flags.includes('--auth') && backup.auth?.length) {
  const { getAuth } = await import('firebase-admin/auth');
  const auth = getAuth(app);
  const date = (t) => (t ? new Date(t).toUTCString() : undefined);
  let made = 0,
    failed = 0;
  for (let i = 0; i < backup.auth.length; i += 1000) {
    const batch = backup.auth.slice(i, i + 1000).map((u) => ({
      uid: u.uid,
      email: u.email,
      emailVerified: u.emailVerified,
      displayName: u.displayName,
      photoURL: u.photoURL,
      phoneNumber: u.phoneNumber,
      disabled: u.disabled,
      customClaims: u.claims,
      metadata: { creationTime: date(u.created), lastSignInTime: date(u.lastSignIn) },
      providerData: u.providers.map((p) => ({
        uid: p.uid,
        providerId: p.providerId,
        email: p.email,
        displayName: p.displayName,
      })),
    }));
    const r = await auth.importUsers(batch);
    made += r.successCount;
    failed += r.failureCount;
  }
  console.log(`Hisoblar: ${made} tasi tiklandi, ${failed} tasini tiklab bo‘lmadi.`);
}
process.exit(0);
