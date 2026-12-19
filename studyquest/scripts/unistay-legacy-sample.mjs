#!/usr/bin/env node
/* 🧪 Sun'iy (SOXTA) Firebase eksporti — 05-topshiriq: eski akkaunt va ballarni import qilish shu namunada
   sinaladi, haqiqiy baza ochilguncha. Tuzilishi eski saytdagi «Hozir yuklab olish» fayli bilan bir xil
   (lib/server/backup.ts, BackupFile): RTDB (students, priv, site: cheklar, yakuniy sinov, sertifikat), Firestore
   (users, xpTransactions, quizAttempts, authLinks …), kirish tizimi (auth) hisoblari va fayllar holati.

   Ismlar va Student ID lar o'ylab topilgan (haqiqiy odamlarniki emas). Ataylab qiyin holatlar bor:
   bir guruhda ikki ismdosh, boshqa guruhdagi ismdosh, bloklangan va tasdiqlanmagan profil, umumiy ball yo'q,
   umumiy ball tarkibiy ballarga mos emas, reyestrda yo'q talaba, Google orqali kirgan talaba va mustaqil o'quvchi.

   Ishlatish (studyquest papkasidan):
     node scripts/unistay-legacy-sample.mjs <eksport.json.gz> [reyestr.csv] [--students 40] [--seed 7] */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const COURSE = 'tad-asoslari';
const TOPICS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10'];
const GROUPS = ['SINOV-101', 'SINOV-102', 'SINOV-103'];
const FIRST = [
  'Anvar',
  'Dilnoza',
  'Jasur',
  'Malika',
  'Otabek',
  'Nilufar',
  'Sherzod',
  'Zarina',
  'Bekzod',
];
const LAST = ['Sinovov', 'Namunova', 'Misolov', 'Tajribova', 'Sinovova', 'Namunov', 'Misolova'];
const PATRONYMIC = ['Sinovovich', 'Namunovich', 'Misolovna', 'Tajribovna'];
/** eski dvigatel: qo'lda baho birligi = 2 ball (catalog.manualPts) */
const MAN_PTS = 2;

/** Takrorlanadigan tasodifiy sonlar (bir xil seed — bir xil fayl). */
function random(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kichik «rasm»: PNG sarlavhasi + takrorlanadigan baytlar (chek o'rnida). */
function fakePng(rnd, size) {
  const head = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const body = Buffer.alloc(size);
  for (let i = 0; i < size; i++) body[i] = Math.floor(rnd() * 256);
  return Buffer.concat([head, body]);
}

/**
 * Sun'iy eksport.
 * @param {{ students?: number, seed?: number, at?: number }} [options]
 * @returns {{ file: Record<string, any>, registryCsv: string, truth: Record<string, any> }}
 */
export function sampleExport(options = {}) {
  const count = Math.max(12, Math.min(2000, options.students ?? 40));
  const rnd = random(options.seed ?? 7);
  const at = options.at ?? Date.UTC(2026, 5, 1, 8, 0, 0);
  const pick = (/** @type {any[]} */ list) => list[Math.floor(rnd() * list.length)];
  /** @type {Record<string, any>} */
  const students = {};
  /** @type {Record<string, any>} */
  const priv = {};
  /** @type {Record<string, Record<string, any>>} */
  const fsData = {
    users: {},
    enrollments: {},
    progress: {},
    xpTransactions: {},
    quizAttempts: {},
    authLinks: {},
    lessons: { m1: { id: 'm1', title: 'Sinov darsi' } },
  };
  /** @type {any[]} */
  const auth = [];
  /** @type {Record<string, any>} */
  const site = {
    courseReceipts: { [COURSE]: {} },
    premiumReceipts: {},
    examRuns: {},
    examCerts: {},
    libfile: {
      kitob1: { t: 'application/pdf', d: Buffer.from('%PDF-1.4 sinov').toString('base64') },
    },
  };
  /** @type {string[]} */
  const registry = ['student_id,full_name,group'];
  /** @type {Record<string, any>} */
  const truth = {
    namesakes: [],
    blocked: [],
    pending: [],
    emptyTotal: [],
    mismatch: [],
    notInRegistry: [],
  };
  let n = 0;
  const sid = () => 'k' + (100000 + n * 7919).toString(36) + String.fromCharCode(97 + (n % 26));
  const studentId = (/** @type {number} */ i) => 'st' + String(26000 + i);

  /** Bitta talaba yozuvi (eski dvigatel ko'rinishida). */
  function student(
    /** @type {{name?: string, surname?: string, group?: string, status?: string, total?: any, independent?: boolean, topics?: number}} */ o = {},
  ) {
    n++;
    const id = sid();
    const name = o.name ?? pick(FIRST);
    const surname = o.surname ?? pick(LAST);
    /** @type {Record<string, any>} */
    const topics = {};
    /** @type {Record<string, any>} */
    const prog = {};
    let sum = 0;
    const done = o.topics ?? 2 + Math.floor(rnd() * 7);
    for (const t of TOPICS.slice(0, done)) {
      const s = 6 + Math.floor(rnd() * 13),
        tm = 600 + Math.floor(rnd() * 3000),
        q = Math.floor(rnd() * 16);
      const p =
        Math.round(
          (30 * Math.min(1, s / 18) + 20 * Math.min(1, tm / 3600) + 50 * Math.min(1, q / 15)) * 10,
        ) / 10;
      topics[t] = {
        p,
        s,
        t: tm,
        q,
        b: p >= 90 ? 5 : p >= 75 ? 4 : p >= 60 ? 3 : 2,
        z: Math.round(p),
      };
      prog[t] = { sF: s, qF: q, f: at - 86400000 * 30 };
      sum += p;
    }
    /** @type {Record<string, any>} */
    const rec = {
      name,
      surname,
      group: o.independent ? '' : (o.group ?? pick(GROUPS)),
      status: o.status ?? 'ok',
      learnerType: o.independent ? 'independent' : 'university',
      at: at - 86400000 * 60,
      updated: at - 86400000,
      topics,
      prog,
      // eski eksportda bo'lmasligi kerak, lekin import himoyalangan bo'lsin: bu maydonlar olinmaydi
      pwSalt: 'sinov-tuz',
      authVersion: 2,
    };
    if (!o.independent && rnd() < 0.3) rec.manual = { m1: 4 + Math.floor(rnd() * 2) };
    if (!o.independent && rnd() < 0.2) rec.kh = 5;
    // o'qituvchi baholagan topshiriq (8-mavzu): mavzu bali (p) ichida, alohida qo'shilmaydi
    if (!o.independent && done >= 8 && rnd() < 0.6) rec.task = { m8: 10 + Math.floor(rnd() * 15) };
    // eski dvigatel formulasi: umumiy = mavzular + qo'lda baho × 2 + jonli test sovrinlari; mustaqilda 0
    const auto = o.independent
      ? 0
      : Math.round((sum + (rec.manual?.m1 || 0) * MAN_PTS + (rec.kh || 0)) * 10) / 10;
    const total = 'total' in o ? o.total : auto;
    if (total !== undefined) rec.total = total;
    students[id] = rec;
    priv[id] = { email: `${name}.${surname}.${n}@sinov.invalid`.toLowerCase() };
    // Firestore nusxasi (eski platforma sinxronlagan): users/legacy_<sid> va XP
    const actor = 'legacy_' + id;
    let xp = 0;
    for (const t of Object.keys(topics)) {
      const key = actor + '_lesson_' + t;
      fsData.xpTransactions[key] = {
        id: key,
        userId: actor,
        courseId: COURSE,
        kind: 'lesson',
        points: 10,
        createdAt: at - 86400000 * 20,
        classId: rec.group,
      };
      xp += 10;
    }
    fsData.users[actor] = {
      id: actor,
      uid: '',
      role: 'student',
      name: name + ' ' + surname,
      classId: rec.group,
      learnerType: rec.learnerType,
      academicPoints: rec.total ?? 0,
      xp,
      streak: 1,
      leaderboardVisible: true,
      createdAt: rec.at,
    };
    fsData.enrollments[actor + '_' + COURSE] = {
      id: actor + '_' + COURSE,
      userId: actor,
      courseId: COURSE,
      at: rec.at,
    };
    return { id, actor, rec, n };
  }

  /** Reyestr qatori: rasmiy ism (familiya ism [otasining ismi]) va guruh. */
  function enroll(/** @type {{rec: any, n: number}} */ s, patronymic = false) {
    const id = studentId(s.n);
    registry.push(
      `${id},${s.rec.surname} ${s.rec.name}${patronymic ? ' ' + pick(PATRONYMIC) : ''},${s.rec.group}`,
    );
    return id;
  }

  // 1) bir guruhda ikki ismdosh — reyestrda ham ikkita: avtomatik bog'lanmaydi, admin hal qiladi
  const twinA = student({ name: 'Sardor', surname: 'Ismdoshov', group: 'SINOV-101' });
  const twinB = student({ name: 'Sardor', surname: 'Ismdoshov', group: 'SINOV-101' });
  truth.namesakes.push(
    { actor: twinA.actor, studentId: enroll(twinA) },
    { actor: twinB.actor, studentId: enroll(twinB) },
  );
  // 2) boshqa guruhdagi ismdosh — reyestrda yagona: oldingi ikkitasi bilan aralashmasligi kerak
  const twinC = student({ name: 'Sardor', surname: 'Ismdoshov', group: 'SINOV-102' });
  truth.otherGroupNamesake = { actor: twinC.actor, studentId: enroll(twinC) };
  // 3) bloklangan, 4) tasdiqlanmagan
  const blocked = student({
    name: 'Bloklangan',
    surname: 'Profilov',
    status: 'blocked',
    group: 'SINOV-102',
  });
  truth.blocked.push({ actor: blocked.actor, studentId: enroll(blocked) });
  const pending = student({
    name: 'Kutayotgan',
    surname: 'Tasdiqsizov',
    status: 'pending',
    group: 'SINOV-103',
  });
  truth.pending.push({ actor: pending.actor, studentId: enroll(pending) });
  // 5) umumiy ball yo'q (nol deb yozilmasin), 6) umumiy ball tarkibiy ballarga mos emas
  const empty = student({ name: 'Bosh', surname: 'Ballov', total: undefined, group: 'SINOV-103' });
  truth.emptyTotal.push({ actor: empty.actor, studentId: enroll(empty) });
  const odd = student({ name: 'Mos', surname: 'Kelmasov', group: 'SINOV-101' });
  odd.rec.total = Math.round((odd.rec.total + 37.5) * 10) / 10;
  fsData.users[odd.actor].academicPoints = odd.rec.total;
  truth.mismatch.push({ actor: odd.actor, studentId: enroll(odd) });
  // 7) reyestrda yo'q talaba
  const ghost = student({ name: 'Notanish', surname: 'Reyestrsizov', group: 'SINOV-103' });
  truth.notInRegistry.push({ actor: ghost.actor });
  // 8) Google bilan bog'langan universitet talabasi (tasdiqlangan pochta) — otasining ismi bilan reyestrda
  const google = student({ name: 'Gulnora', surname: 'Pochtaliyeva', group: 'SINOV-102' });
  const googleUid = 'gUid' + google.n + 'x'.repeat(20);
  fsData.authLinks[googleUid] = { id: googleUid, actorId: google.actor };
  auth.push({
    uid: googleUid,
    email: 'gulnora.pochta@sinov.invalid',
    emailVerified: true,
    displayName: 'Gulnora P.',
    providers: [{ providerId: 'google.com', uid: 'g-' + google.n }],
    created: at - 86400000 * 50,
  });
  truth.google = {
    actor: google.actor,
    studentId: enroll(google, true),
    email: 'gulnora.pochta@sinov.invalid',
  };
  // 9) mustaqil o'quvchi (eski students da, guruhsiz) va 10) faqat Google bilan kirgan mustaqil foydalanuvchi
  const solo = student({ independent: true, name: 'Mustaqil', surname: 'Oquvchiyev', topics: 3 });
  truth.independent = { actor: solo.actor };
  const onlyUid = 'gOnly' + 'y'.repeat(23);
  auth.push({
    uid: onlyUid,
    email: 'faqat.google@sinov.invalid',
    emailVerified: true,
    providers: [{ providerId: 'google.com', uid: 'g-only' }],
    created: at - 86400000 * 40,
  });
  fsData.users[onlyUid] = {
    id: onlyUid,
    uid: onlyUid,
    role: 'student',
    name: 'Faqat Google',
    classId: '',
    learnerType: 'independent',
    xp: 30,
    streak: 2,
    leaderboardVisible: true,
    createdAt: at - 86400000 * 40,
  };
  for (const k of ['lesson_m1', 'quiz_q1']) {
    const key = onlyUid + '_' + k;
    fsData.xpTransactions[key] = {
      id: key,
      userId: onlyUid,
      courseId: COURSE,
      kind: k.split('_')[0],
      points: 15,
      createdAt: at - 86400000 * 10,
      classId: '',
    };
  }
  truth.googleOnly = { actor: onlyUid, email: 'faqat.google@sinov.invalid' };

  // qolganlari — oddiy talabalar, reyestrda bor (ba'zilari otasining ismi bilan)
  const regular = [];
  for (let k = 0; n < count; k++) {
    // nomlar takrorlanmaydi: ismdoshlar faqat yuqoridagi ataylab qo'yilgan holatlarda
    const s = student({
      name: FIRST[k % FIRST.length],
      surname:
        LAST[Math.floor(k / FIRST.length) % LAST.length] +
        (k >= FIRST.length * LAST.length ? '-' + Math.floor(k / (FIRST.length * LAST.length)) : ''),
    });
    regular.push({ actor: s.actor, studentId: enroll(s, rnd() < 0.3), group: s.rec.group });
  }
  truth.regular = regular;

  // cheklar (fayllar), test urinishlari, yakuniy sinov va sertifikat — bir nechta oddiy talabaga
  regular.slice(0, Math.min(6, regular.length)).forEach((r, i) => {
    const bytes = fakePng(rnd, 200 + i * 50);
    const receiptId = 'chek' + (1000 + i);
    site.courseReceipts[COURSE][r.actor] = {
      [receiptId]: { t: 'image/png', d: bytes.toString('base64') },
    };
    if (i % 2 === 0)
      site.premiumReceipts[r.actor] = {
        ['p' + receiptId]: { t: 'image/png', d: fakePng(rnd, 120).toString('base64') },
      };
    const qa = 'qa_' + r.actor + '_' + i;
    fsData.quizAttempts[qa] = {
      id: qa,
      userId: r.actor,
      quizId: 'q1',
      courseId: COURSE,
      startedAt: at - 86400000 * 5,
      submittedAt: at - 86400000 * 5 + 600000,
      questionIds: ['a', 'b'],
      score: 60 + i * 5,
      correct: 3,
      passed: true,
    };
    if (i < 3) {
      const cert = 'UNI-SINOV-' + (10 + i);
      site.examRuns[r.actor] = {
        ['run' + i]: {
          at: at - 86400000 * 3,
          end: at - 86400000 * 3 + 1800000,
          qs: ['x'],
          done: {
            at: at - 86400000 * 3 + 1200000,
            score: 24 + i,
            total: 30,
            pct: Math.round(((24 + i) / 30) * 100),
            passed: true,
            cert,
          },
        },
      };
      site.examCerts[cert] = {
        uid: r.actor,
        uk: r.actor,
        name: 'Sinov',
        group: r.group,
        score: 24 + i,
        total: 30,
        pct: Math.round(((24 + i) / 30) * 100),
        at: at - 86400000 * 3 + 1200000,
      };
    }
  });
  truth.receipts =
    Object.values(site.courseReceipts[COURSE]).length + Object.keys(site.premiumReceipts).length;

  const file = {
    version: 1,
    at,
    source: 'synthetic',
    complete: true,
    sources: {
      rtdb: { status: 'ok', count: 4 },
      firestore: {
        status: 'ok',
        count: Object.values(fsData).reduce((k, d) => k + Object.keys(d).length, 0),
      },
      auth: { status: 'ok', count: auth.length },
      files: { status: 'ok', count: truth.receipts + 1 },
    },
    redacted: { rules: ['keys — talaba parol va PIN izlari'], removed: 0 },
    rtdb: { students, priv, site },
    firestore: fsData,
    auth,
  };
  truth.students = n;
  return { file, registryCsv: registry.join('\n') + '\n', truth };
}

/** Eksport fayli baytlari (.json.gz). */
export function sampleBytes(
  /** @type {{ students?: number, seed?: number, at?: number }} */ options = {},
) {
  const r = sampleExport(options);
  return { ...r, bytes: gzipSync(Buffer.from(JSON.stringify(r.file))) };
}

const self =
  !!process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (self) {
  const args = process.argv.slice(2);
  /** @type {string[]} */
  const positional = [];
  for (let i = 0; i < args.length; i++)
    if (args[i].startsWith('--')) i++;
    else positional.push(args[i]);
  const [out, csv] = positional;
  const num = (/** @type {string} */ k) => {
    const i = args.indexOf(k);
    return i >= 0 ? Number(args[i + 1]) : undefined;
  };
  if (!out) {
    console.error(
      'Ishlatish: node scripts/unistay-legacy-sample.mjs <eksport.json.gz> [reyestr.csv] [--students 40] [--seed 7]',
    );
    process.exit(2);
  }
  const r = sampleBytes({ students: num('--students'), seed: num('--seed') });
  fs.writeFileSync(out, r.bytes);
  if (csv) fs.writeFileSync(csv, r.registryCsv);
  console.log(
    `Sun'iy eksport: ${out} (${r.truth.students} talaba, ${r.bytes.length} bayt)` +
      (csv ? `; reyestr: ${csv}` : ''),
  );
}
