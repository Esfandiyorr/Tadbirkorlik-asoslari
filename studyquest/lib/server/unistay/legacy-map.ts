import 'server-only';
import crypto from 'node:crypto';
import { z } from 'zod';
import catalog from '../../catalog.generated.json';
import { STUDENT_FIELDS } from '../../legacy-students';
import { academicRecord } from '../academic';

/* 🧭 Eski (Firebase) eksportni yangi tizimga xaritalash — sof funksiyalar (05-topshiriq). Bazaga yozmaydi:
   • stageExport — eksport faylidan har manbani alohida oraliq yozuvlarga ajratadi (parol, PIN, token izlarisiz);
   • bundleActors — bitta eski foydalanuvchining (legacy_<sid> yoki Google uid) barcha yozuvlarini yig'adi;
   • legacyScores — ballarni TURI bo'yicha ajratadi: akademik (mavzu bali), mashq, XP, qo'lda baho, sertifikat.
     Umumiy ball (total) tarkibiy ballarga qo'shilmaydi — faqat solishtiriladi; yo'q bo'lsa null (nol emas);
   • matchActor — Student ID, tasdiqlangan eski ID, tasdiqlangan pochta va universitet reyestri bo'yicha moslash.
     Ism yoki guruhning o'zi yetarli emas: reyestrdagi ism+guruh mosligi faqat «nomzod» (admin tasdiqlaydi);
   • combine — eski va yangi ball faqat alohida, bir xil qoidali va tasdiqlangan bo'lsa qo'shiladi
     (850 + 120 = 970); bir xil topshiriq ikki marta sanalmaydi. */

export const LEGACY_COURSE = 'tad-asoslari';
/** eski dvigatel: qo'lda bahoning har birligi umumiy ballga shuncha qo'shiladi (catalog.manualPts) */
export const MAN_PTS = Number((catalog as { manualPts?: number }).manualPts) || 2;
const SID = /^[A-Za-z0-9_-]{1,100}$/;
const KEY = /^[A-Za-z0-9_-]{1,140}$/;
/** talaba yozuvidan olinmaydigan, kirish bilan bog'liq maydonlar */
const CREDENTIAL_FIELDS = new Set([
  'pwSalt',
  'authVersion',
  'mustChangePassword',
  'ownPassword',
  'allowInitialCode',
  'credentialSetupVersion',
]);
/** har qanday joyda uchrasa olib tashlanadi (04-02 dagi qoida bilan bir xil) */
const SECRET_FIELD =
  /^(pk|pin|pinhash|pincode|pwsalt|salt|password|passwordhash|passwordsalt|passhash|secret|token|idtoken|refreshtoken|accesstoken|privatekey|apikey|recoverycodes?|totpsecret)$/i;
/** foydalanuvchiga tegishli Firestore kolleksiyalari; qolganlari (darslar, sozlamalar) import qilinmaydi */
export const USER_COLLECTIONS = [
  'users',
  'enrollments',
  'progress',
  'quizAttempts',
  'xpTransactions',
  'userAchievements',
  'authLinks',
];
export const MAX_FILE = 20 * 1024 * 1024;
const TYPE = /^[a-z]+\/[a-z0-9.+-]{1,80}$/;

/* ---------------------------------- yordamchilar ---------------------------------- */

/** Kalitlari tartiblangan JSON — bir xil ma'lumot doim bir xil iz beradi. */
export function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  const o = v as Record<string, unknown>;
  return (
    '{' +
    Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => JSON.stringify(k) + ':' + stable(o[k]))
      .join(',') +
    '}'
  );
}
export const sha256 = (v: string | Buffer) => crypto.createHash('sha256').update(v).digest('hex');
export const fingerprint = (v: unknown) => sha256(stable(v));
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const round1 = (v: number) => Math.round(v * 10) / 10;
const obj = (v: unknown) =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

function scrub(v: unknown, depth = 0): unknown {
  if (Array.isArray(v)) return depth > 8 ? [] : v.map((x) => scrub(x, depth + 1));
  const o = obj(v);
  if (!o) return v;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(o)) if (!SECRET_FIELD.test(k)) out[k] = scrub(x, depth + 1);
  return out;
}

/* ---------------------------------- ism va guruh ---------------------------------- */

const CYR: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'x',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: "'",
  ы: 'i',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ў: "o'",
  қ: 'q',
  ғ: "g'",
  ҳ: 'h',
};
/** Ism bo'laklari: kichik harf, kirill → lotin, turli tutuq belgilari bitta, tinish belgilarsiz. */
export function nameTokens(s: string): string[] {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[а-яёўқғҳ]/g, (c) => CYR[c] ?? c)
    .replace(/[‘’`ʻʼ´']/g, "'")
    .replace(/[^\p{L}\p{N}']+/gu, ' ')
    .split(' ')
    .filter((t) => t && t !== "'");
}
/** Eski yozuvdagi ism (ism + familiya) reyestrdagi to'liq ismning ichida bormi (tartib muhim emas;
    reyestrda otasining ismi ham bo'lishi mumkin). Kamida ikki bo'lak — bitta ism yetarli emas. */
export function sameName(legacy: string, registry: string) {
  const a = nameTokens(legacy),
    b = nameTokens(registry);
  if (a.length < 2) return false;
  const pool = [...b];
  for (const t of a) {
    const i = pool.indexOf(t);
    if (i < 0) return false;
    pool.splice(i, 1);
  }
  return true;
}
/** Guruh kaliti: katta harf, faqat harf va raqam («sinov 101» = «SINOV-101»). */
export const groupKey = (g: unknown) =>
  String(g ?? '')
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');

/* ---------------------------------- eksport fayli ---------------------------------- */

export const exportSchema = z
  .object({
    version: z.literal(1),
    at: z.number(),
    source: z.enum(['firebase', 'demo', 'synthetic']),
    complete: z.boolean(),
    sources: z.record(z.string(), z.unknown()).optional().default({}),
    rtdb: z.unknown(),
    firestore: z.record(z.string(), z.record(z.string(), z.unknown())).optional().default({}),
    auth: z.array(z.object({ uid: z.string() }).passthrough()).optional(),
  })
  .passthrough();
export type ExportFile = z.infer<typeof exportSchema>;

export type StagedRtdb = {
  section: 'students' | 'examRuns' | 'examCerts';
  key: string;
  record: Record<string, unknown>;
  email: string | null;
  sha256: string;
};
export type StagedDoc = {
  collection: string;
  docId: string;
  record: Record<string, unknown>;
  sha256: string;
};
export type StagedAuth = { uid: string; record: Record<string, unknown>; sha256: string };
export type StagedFile = {
  fileKey: string;
  section: string;
  actor: string | null;
  contentType: string;
  size: number;
  sha256: string;
  data: Buffer;
};
export type Staged = {
  rtdb: StagedRtdb[];
  docs: StagedDoc[];
  auth: StagedAuth[];
  files: StagedFile[];
  skipped: { collections: string[]; students: number; files: number };
};

function student(v: unknown) {
  const src = obj(v);
  if (!src || typeof src.name !== 'string') return null;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(src))
    if (STUDENT_FIELDS.has(k) && !CREDENTIAL_FIELDS.has(k)) out[k] = scrub(x);
  return out;
}
function authRecord(a: Record<string, unknown>) {
  const providers = Array.isArray(a.providers) ? a.providers : [];
  const keep = (o: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined && x !== null));
  return keep({
    uid: String(a.uid),
    email: typeof a.email === 'string' ? a.email.toLowerCase().slice(0, 254) : undefined,
    emailVerified: a.emailVerified === true ? true : undefined,
    displayName: typeof a.displayName === 'string' ? a.displayName.slice(0, 200) : undefined,
    disabled: a.disabled === true ? true : undefined,
    providers: providers
      .map((p) => obj(p))
      .filter(Boolean)
      .map((p) => keep({ providerId: p!.providerId, uid: p!.uid })),
    created: num(a.created) ?? undefined,
    lastSignIn: num(a.lastSignIn) ?? undefined,
  });
}

/** Eksport fayli → har manba alohida oraliq yozuvlar. */
export function stageExport(file: ExportFile): Staged {
  const rtdb = obj(file.rtdb) || {};
  const out: Staged = {
    rtdb: [],
    docs: [],
    auth: [],
    files: [],
    skipped: { collections: [], students: 0, files: 0 },
  };
  const priv = obj(rtdb.priv) || {};
  for (const [sid, v] of Object.entries(obj(rtdb.students) || {})) {
    const record = SID.test(sid) ? student(v) : null;
    if (!record) {
      out.skipped.students++;
      continue;
    }
    const raw = obj(v) || {};
    const email = [obj(priv[sid])?.email, raw.email].find(
      (e): e is string => typeof e === 'string' && /^[^@\s]+@[^@\s]+$/.test(e) && e.length <= 254,
    );
    out.rtdb.push({
      section: 'students',
      key: sid,
      record,
      email: email ? email.toLowerCase() : null,
      sha256: fingerprint({ record, email: email ?? null }),
    });
  }
  const site = obj(rtdb.site) || {};
  for (const section of ['examRuns', 'examCerts'] as const)
    for (const [key, v] of Object.entries(obj(site[section]) || {})) {
      const record = obj(scrub(v));
      if (!KEY.test(key) || !record) continue;
      out.rtdb.push({ section, key, record, email: null, sha256: fingerprint(record) });
    }
  for (const [collection, docs] of Object.entries(file.firestore || {})) {
    if (!USER_COLLECTIONS.includes(collection)) {
      out.skipped.collections.push(collection);
      continue;
    }
    for (const [docId, v] of Object.entries(docs)) {
      const record = obj(scrub(v));
      if (!record || !docId || docId.length > 300) continue;
      out.docs.push({ collection, docId, record, sha256: fingerprint(record) });
    }
  }
  for (const a of file.auth || []) {
    if (!a.uid || a.uid.length > 128) continue;
    const record = authRecord(a as Record<string, unknown>);
    out.auth.push({ uid: a.uid, record, sha256: fingerprint(record) });
  }
  // talabaga tegishli fayllar: to'lov cheklari (asl bazada base64)
  const receipt = (fileKey: string, section: string, actor: string, v: unknown) => {
    const r = obj(v);
    if (!r || typeof r.d !== 'string') return;
    const data = Buffer.from(r.d, 'base64');
    if (!data.length || data.length > MAX_FILE) {
      out.skipped.files++;
      return;
    }
    const t = typeof r.t === 'string' ? r.t.toLowerCase() : '';
    out.files.push({
      fileKey,
      section,
      actor: KEY.test(actor) ? actor : null,
      contentType: TYPE.test(t) ? t : 'application/octet-stream',
      size: data.length,
      sha256: sha256(data),
      data,
    });
  };
  for (const [course, owners] of Object.entries(obj(site.courseReceipts) || {}))
    for (const [owner, items] of Object.entries(obj(owners) || {}))
      for (const [id, v] of Object.entries(obj(items) || {}))
        receipt(`courseReceipts/${course}/${owner}/${id}`, 'courseReceipts', owner, v);
  for (const [owner, items] of Object.entries(obj(site.premiumReceipts) || {}))
    for (const [id, v] of Object.entries(obj(items) || {}))
      receipt(`premiumReceipts/${owner}/${id}`, 'premiumReceipts', owner, v);
  return out;
}

/* ---------------------------------- bitta eski foydalanuvchi ---------------------------------- */

export type Bundle = {
  actor: string;
  sid: string | null;
  student: Record<string, any> | null;
  email: string | null;
  user: Record<string, any> | null;
  /** kirish tizimida TASDIQLANGAN pochtalar (Google hisobi shu foydalanuvchiga bog'langan) */
  verifiedEmails: string[];
  name: string;
  group: string;
  learnerType: 'university' | 'independent';
  status: 'ok' | 'blocked' | 'pending';
  docs: StagedDoc[];
  runs: Record<string, any> | null;
  certs: { id: string; record: Record<string, any> }[];
  files: { fileKey: string; sha256: string; size: number; contentType: string }[];
  /** shu foydalanuvchining barcha oraliq yozuvlari izi (takroriy importni aniqlash uchun) */
  sourceSha: string;
};

/** Oraliq yozuvlar → har eski foydalanuvchi uchun bitta to'plam. Eski talabalar (students/<sid>) va eski
    platformada yozuvi bor Google foydalanuvchilari (users/<uid>, legacy_ emas). */
export function bundleActors(staged: {
  rtdb: Pick<StagedRtdb, 'section' | 'key' | 'record' | 'email' | 'sha256'>[];
  docs: StagedDoc[];
  auth: Pick<StagedAuth, 'uid' | 'record'>[];
  files: Pick<StagedFile, 'fileKey' | 'actor' | 'sha256' | 'size' | 'contentType'>[];
}): Bundle[] {
  const authBy = new Map(staged.auth.map((a) => [a.uid, a.record]));
  const linkTo = new Map<string, string[]>();
  for (const d of staged.docs)
    if (d.collection === 'authLinks' && typeof d.record.actorId === 'string') {
      const list = linkTo.get(d.record.actorId) || [];
      list.push(d.docId);
      linkTo.set(d.record.actorId, list);
    }
  const docsOf = new Map<string, StagedDoc[]>();
  for (const d of staged.docs) {
    const owner =
      d.collection === 'users'
        ? d.docId
        : d.collection === 'authLinks'
          ? String(d.record.actorId || '')
          : String(d.record.userId || '');
    if (!owner) continue;
    const list = docsOf.get(owner) || [];
    list.push(d);
    docsOf.set(owner, list);
  }
  const runs = new Map(
    staged.rtdb.filter((r) => r.section === 'examRuns').map((r) => [r.key, r.record]),
  );
  const certs = staged.rtdb.filter((r) => r.section === 'examCerts');
  const filesOf = new Map<string, Bundle['files']>();
  for (const f of staged.files)
    if (f.actor) {
      const list = filesOf.get(f.actor) || [];
      list.push({ fileKey: f.fileKey, sha256: f.sha256, size: f.size, contentType: f.contentType });
      filesOf.set(f.actor, list);
    }
  const actors: { actor: string; sid: string | null; row?: (typeof staged.rtdb)[number] }[] = [];
  for (const r of staged.rtdb)
    if (r.section === 'students') actors.push({ actor: 'legacy_' + r.key, sid: r.key, row: r });
  for (const d of staged.docs)
    if (d.collection === 'users' && !d.docId.startsWith('legacy_') && KEY.test(d.docId))
      actors.push({ actor: d.docId, sid: null });
  return actors.map(({ actor, sid, row }) => {
    const s = (row?.record as Record<string, any>) || null;
    const docs = docsOf.get(actor) || [];
    const user =
      (docs.find((d) => d.collection === 'users')?.record as Record<string, any>) || null;
    const uids = [...(linkTo.get(actor) || []), ...(sid ? [] : [actor])];
    const verifiedEmails = [
      ...new Set(
        uids
          .map((u) => authBy.get(u))
          .filter((a) => a && a.emailVerified === true && typeof a.email === 'string')
          .map((a) => String(a!.email).toLowerCase()),
      ),
    ];
    const independent = s ? s.learnerType === 'independent' : user?.learnerType !== 'university';
    const name = s
      ? [s.name, s.surname].filter((v) => typeof v === 'string').join(' ')
      : String(user?.name || '');
    const myCerts = certs
      .filter((c) => c.record.uid === actor || c.record.uk === actor)
      .map((c) => ({ id: c.key, record: c.record as Record<string, any> }));
    const files = filesOf.get(actor) || [];
    const myRuns = (runs.get(actor) as Record<string, any>) || null;
    return {
      actor,
      sid,
      student: s,
      email: row?.email ?? null,
      user,
      verifiedEmails,
      name: name.slice(0, 200),
      group: independent ? '' : String(s?.group ?? user?.classId ?? '').slice(0, 140),
      learnerType: independent ? 'independent' : 'university',
      status: s
        ? s.status === 'ok'
          ? 'ok'
          : s.status === 'blocked'
            ? 'blocked'
            : 'pending'
        : 'ok',
      docs,
      runs: myRuns,
      certs: myCerts,
      files,
      sourceSha: fingerprint({
        student: row?.sha256 ?? null,
        docs: docs.map((d) => d.sha256).sort(),
        runs: myRuns,
        certs: myCerts.map((c) => c.id).sort(),
        files: files.map((f) => f.sha256).sort(),
        emails: verifiedEmails.sort(),
      }),
    } satisfies Bundle;
  });
}

/* ---------------------------------- ballarni ajratish ---------------------------------- */

export type Kind = 'academic' | 'practice' | 'xp' | 'manual' | 'certificate';
export type ScoreRow = {
  kind: Kind;
  course: string;
  topic: string;
  attempt: number;
  source: string;
  sourceId: string;
  rule: string;
  value: number | null;
  max: number | null;
  at: number | null;
  data: Record<string, unknown>;
};
export type TotalCheck = 'match' | 'mismatch' | 'missing' | 'none';

/** Bitta eski foydalanuvchining ballari — turi bo'yicha alohida qatorlar. */
export function legacyScores(b: Bundle): {
  rows: ScoreRow[];
  total: number | null;
  components: number;
  check: TotalCheck;
} {
  const rows: ScoreRow[] = [];
  const s = b.student;
  const university = b.learnerType === 'university';
  let components = 0;
  if (s && b.sid) {
    const recomputed = university ? academicRecord(b.sid, s).academicTopics : {};
    if (university)
      for (const [topic, raw] of Object.entries((s.topics as Record<string, any>) || {})) {
        if (!KEY.test(topic)) continue;
        const stored = num(raw?.p);
        const value = stored ?? num(recomputed[topic]?.p);
        rows.push({
          kind: 'academic',
          course: LEGACY_COURSE,
          topic,
          attempt: 0,
          source: 'rtdb.students',
          sourceId: b.sid + '/topics/' + topic,
          rule: 'legacy-30-20-50',
          value: value === null ? null : round1(value),
          max: 100,
          at: num(s.updated),
          data: {
            slides: num(raw?.s),
            seconds: num(raw?.t),
            correct: num(raw?.q),
            grade: num(raw?.b),
            ...(stored === null && value !== null ? { recomputed: true } : {}),
          },
        });
        if (value !== null) components += value;
      }
    if (university)
      for (const [topic, v] of Object.entries((s.manual as Record<string, unknown>) || {})) {
        const grade = num(v);
        if (!KEY.test(topic) || grade === null || grade <= 0 || grade > 5) continue;
        rows.push({
          kind: 'manual',
          course: LEGACY_COURSE,
          topic,
          attempt: 0,
          source: 'rtdb.students',
          sourceId: b.sid + '/manual/' + topic,
          rule: 'manual-grade',
          value: grade,
          max: 5,
          at: null,
          data: { points: grade * MAN_PTS, inTotal: true },
        });
        components += grade * MAN_PTS;
      }
    for (const [topic, v] of Object.entries((s.task as Record<string, unknown>) || {})) {
      const mark = num(v);
      const meta = catalog.topics.find((t) => t.id === topic) as { task?: number } | undefined;
      if (!KEY.test(topic) || mark === null) continue;
      rows.push({
        kind: 'manual',
        course: LEGACY_COURSE,
        topic,
        attempt: 0,
        source: 'rtdb.students',
        sourceId: b.sid + '/task/' + topic,
        rule: 'task-points',
        value: mark,
        max: Number(meta?.task) || null,
        at: null,
        // mavzu bali (akademik) ichida — ikkinchi marta qo'shilmaydi
        data: { partOf: 'academic:' + topic },
      });
    }
    const kh = num(s.kh);
    if (university && kh !== null && kh > 0) {
      rows.push({
        kind: 'practice',
        course: LEGACY_COURSE,
        topic: 'jonli-test',
        attempt: 0,
        source: 'rtdb.students',
        sourceId: b.sid + '/kh',
        rule: 'live-prize',
        value: kh,
        max: null,
        at: null,
        data: { inTotal: true },
      });
      components += kh;
    }
  }
  for (const d of b.docs) {
    const r = d.record as Record<string, any>;
    if (d.collection === 'xpTransactions') {
      const kind = String(r.kind || '');
      const prefix = b.actor + '_' + kind + '_';
      rows.push({
        kind: 'xp',
        course: String(r.courseId || LEGACY_COURSE),
        topic: d.docId.startsWith(prefix) ? d.docId.slice(prefix.length) : d.docId,
        attempt: 0,
        source: 'firestore.xpTransactions',
        sourceId: d.docId,
        rule: 'xp:' + kind,
        value: num(r.points),
        max: null,
        at: num(r.createdAt),
        data: {},
      });
    }
  }
  const attempts = b.docs
    .filter((d) => d.collection === 'quizAttempts' && num(d.record.submittedAt) !== null)
    .sort((x, y) => (num(x.record.startedAt) ?? 0) - (num(y.record.startedAt) ?? 0));
  const ordinal = new Map<string, number>();
  for (const d of attempts) {
    const r = d.record as Record<string, any>;
    const quiz = String(r.quizId || '');
    const n = (ordinal.get(quiz) || 0) + 1;
    ordinal.set(quiz, n);
    rows.push({
      kind: 'practice',
      course: String(r.courseId || LEGACY_COURSE),
      topic: quiz,
      attempt: n,
      source: 'firestore.quizAttempts',
      sourceId: d.docId,
      rule: 'quiz-percent',
      value: num(r.score),
      max: 100,
      at: num(r.submittedAt),
      data: { passed: typeof r.passed === 'boolean' ? r.passed : null },
    });
  }
  const runs = Object.entries(b.runs || {})
    .filter(([, r]) => obj(obj(r)?.done))
    .sort(([, x], [, y]) => (num(x.at) ?? 0) - (num(y.at) ?? 0));
  runs.forEach(([id, r], i) => {
    rows.push({
      kind: 'practice',
      course: LEGACY_COURSE,
      topic: 'yakuniy',
      attempt: i + 1,
      source: 'rtdb.examRuns',
      sourceId: b.actor + '/' + id,
      rule: 'exam-final',
      value: num(r.done.pct),
      max: 100,
      at: num(r.done.at),
      data: { score: num(r.done.score), total: num(r.done.total), passed: r.done.passed === true },
    });
  });
  for (const c of b.certs)
    rows.push({
      kind: 'certificate',
      course: LEGACY_COURSE,
      topic: 'yakuniy',
      attempt: 0,
      source: 'rtdb.examCerts',
      sourceId: c.id,
      rule: 'exam-certificate',
      value: num(c.record.pct),
      max: 100,
      at: num(c.record.at),
      data: { certificate: c.id, score: num(c.record.score), total: num(c.record.total) },
    });
  const total = s ? num(s.total) : null;
  components = round1(components);
  const check: TotalCheck =
    !s || !university
      ? 'none'
      : total === null
        ? 'missing'
        : Math.abs(total - components) <= 0.2
          ? 'match'
          : 'mismatch';
  return { rows, total: total === null ? null : round1(total), components, check };
}

/** Bir xil topshiriq kaliti: kurs, mavzu, urinish va baholash qoidasi (manba id si alohida tekshiriladi). */
export const assignmentKey = (r: Pick<ScoreRow, 'course' | 'topic' | 'attempt' | 'rule'>) =>
  [r.course, r.topic, r.attempt, r.rule].join('|');

/** Eski va yangi ballar: faqat bog'lanish tasdiqlangan, qoidalar bir xil va topshiriqlar alohida bo'lsa
    qo'shiladi. Bir xil topshiriq (bir xil kalit) bir marta sanaladi; qiymatlari farq qilsa — nizo, qo'shilmaydi. */
export function combine(
  old: { key: string; value: number | null }[],
  fresh: { key: string; value: number }[],
  confirmed: boolean,
): {
  old: number;
  new: number;
  final: number | null;
  overlap: number;
  reason: 'ok' | 'unconfirmed' | 'differs';
} {
  const o = round1(old.reduce((k, x) => k + (x.value ?? 0), 0));
  const n = round1(fresh.reduce((k, x) => k + x.value, 0));
  const newBy = new Map<string, number>();
  for (const f of fresh) newBy.set(f.key, (newBy.get(f.key) || 0) + f.value);
  let overlap = 0,
    differs = false,
    unique = 0;
  for (const x of old) {
    if (newBy.has(x.key)) {
      overlap++;
      if ((x.value ?? 0) !== newBy.get(x.key)) differs = true;
    } else unique += x.value ?? 0;
  }
  if (!confirmed) return { old: o, new: n, final: null, overlap, reason: 'unconfirmed' };
  if (differs) return { old: o, new: n, final: null, overlap, reason: 'differs' };
  return { old: o, new: n, final: round1(unique + n), overlap, reason: 'ok' };
}

/* ---------------------------------- moslash ---------------------------------- */

export type Person = {
  studentId: string | null;
  userId: string | null;
  name: string;
  group: string | null;
  status?: string;
};
export type MatchResult = {
  outcome: 'linked' | 'candidate' | 'new' | 'conflict' | 'duplicate';
  reasons: string[];
  evidence: 'legacy_id' | 'email' | 'registry' | null;
  targetUser: string | null;
  targetStudentId: string | null;
  candidates: Person[];
};
/** Bloklovchi sabablar (admin hal qilmaguncha yozilmaydi); qolganlari — izoh. */
export const BLOCKING = new Set([
  'blocked',
  'unconfirmed',
  'missing_group',
  'missing_total',
  'total_mismatch',
  'namesake',
  'mismatch',
  'email_ambiguous',
  'target_blocked',
  'target_taken',
  'same_person',
  'changed_since_import',
]);

export function matchActor(
  b: Bundle,
  check: TotalCheck,
  ctx: {
    people: Person[];
    /** tasdiqlangan eski ID: external_identities (legacy, actor) → foydalanuvchi */
    identityUser: string | null;
    /** tasdiqlangan pochta → foydalanuvchi */
    emailUsers: Map<string, string>;
    /** foydalanuvchi allaqachon boshqa eski hisobga bog'langan: userId → actor */
    taken: Map<string, string>;
    userStatus: Map<string, string>;
    /** shu eski hisob avval import qilinganmi (bekor qilinmagan partiyada) va qaysi iz bilan */
    previous: { sha: string } | null;
  },
): MatchResult {
  const none: Omit<MatchResult, 'outcome' | 'reasons'> = {
    evidence: null,
    targetUser: null,
    targetStudentId: null,
    candidates: [],
  };
  if (ctx.previous)
    return ctx.previous.sha === b.sourceSha
      ? { ...none, outcome: 'duplicate', reasons: ['already_imported'] }
      : { ...none, outcome: 'conflict', reasons: ['changed_since_import'] };
  const reasons: string[] = [];
  if (b.status === 'blocked') reasons.push('blocked');
  if (b.status === 'pending') reasons.push('unconfirmed');
  if (b.learnerType === 'university' && !groupKey(b.group)) reasons.push('missing_group');
  if (check === 'missing') reasons.push('missing_total');
  if (check === 'mismatch') reasons.push('total_mismatch');

  let evidence: MatchResult['evidence'] = null;
  let targetUser: string | null = null;
  if (ctx.identityUser) {
    targetUser = ctx.identityUser;
    evidence = 'legacy_id';
  } else {
    const users = [
      ...new Set(b.verifiedEmails.map((e) => ctx.emailUsers.get(e)).filter(Boolean)),
    ] as string[];
    if (users.length === 1) {
      targetUser = users[0];
      evidence = 'email';
    } else if (users.length > 1) reasons.push('email_ambiguous');
  }
  const candidates =
    b.learnerType === 'university' && groupKey(b.group)
      ? ctx.people.filter(
          (p) => groupKey(p.group) === groupKey(b.group) && sameName(b.name, p.name),
        )
      : [];
  if (candidates.length > 1) reasons.push('namesake');
  if (targetUser && candidates.length && !candidates.some((p) => p.userId === targetUser))
    reasons.push('mismatch');
  const chosen = targetUser ?? (candidates.length === 1 ? candidates[0].userId : null);
  if (chosen && ['blocked', 'deleted'].includes(ctx.userStatus.get(chosen) || ''))
    reasons.push('target_blocked');
  if (chosen && ctx.taken.has(chosen) && ctx.taken.get(chosen) !== b.actor)
    reasons.push('target_taken');

  const notes: string[] = [];
  if (!targetUser && !candidates.length)
    notes.push(
      b.learnerType === 'independent'
        ? b.student
          ? 'independent'
          : 'no_student_record'
        : 'not_in_registry',
    );
  const result = {
    evidence: evidence ?? (candidates.length ? ('registry' as const) : null),
    targetUser: chosen,
    targetStudentId:
      candidates.length === 1 && (!targetUser || candidates[0].userId === targetUser)
        ? candidates[0].studentId
        : null,
    candidates: candidates.slice(0, 10),
  };
  if (reasons.length) return { ...result, outcome: 'conflict', reasons: [...reasons, ...notes] };
  if (targetUser) return { ...result, outcome: 'linked', reasons: notes };
  if (candidates.length === 1) return { ...result, outcome: 'candidate', reasons: notes };
  return { ...result, outcome: 'new', reasons: notes };
}

/* ---------------------------------- reyestr (CSV) ---------------------------------- */

export type RegistryRow = { studentId: string; fullName: string; group: string | null };
const HEAD: Record<string, keyof RegistryRow> = {
  student_id: 'studentId',
  studentid: 'studentId',
  id: 'studentId',
  talaba_id: 'studentId',
  full_name: 'fullName',
  fullname: 'fullName',
  name: 'fullName',
  fio: 'fullName',
  ism: 'fullName',
  group: 'group',
  guruh: 'group',
};
function splitLine(line: string, sep: string) {
  const out: string[] = [];
  let cur = '',
    quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}
/** Reyestr CSV: sarlavha qatori (student_id, full_name, group), ajratuvchi — vergul yoki nuqtali vergul. */
export function parseRegistry(text: string, max = 20000) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim());
  const errors: string[] = [];
  if (!lines.length) return { rows: [] as RegistryRow[], errors: ['Fayl bo‘sh'] };
  const sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
  const head = splitLine(lines[0], sep).map((h) => HEAD[h.toLowerCase().replace(/[\s-]/g, '_')]);
  if (!head.includes('studentId') || !head.includes('fullName'))
    return { rows: [], errors: ['Sarlavha kerak: student_id, full_name, group'] };
  const rows: RegistryRow[] = [];
  const seen = new Set<string>();
  for (let i = 1; i < lines.length && rows.length < max; i++) {
    const cells = splitLine(lines[i], sep);
    const r: Partial<RegistryRow> = {};
    head.forEach((k, j) => {
      if (k) (r as Record<string, string>)[k] = cells[j] ?? '';
    });
    const id = String(r.studentId || '').toLowerCase();
    const name = String(r.fullName || '').replace(/\s+/g, ' ');
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(id) || name.length < 2 || name.length > 200) {
      errors.push(`${i + 1}-qator: Student ID yoki ism noto‘g‘ri`);
      continue;
    }
    if (seen.has(id)) {
      errors.push(`${i + 1}-qator: ${id} takrorlangan`);
      continue;
    }
    seen.add(id);
    const group = String(r.group || '')
      .trim()
      .slice(0, 140);
    rows.push({ studentId: id, fullName: name, group: group || null });
  }
  if (lines.length - 1 > max) errors.push(`Ko‘pi bilan ${max} qator olinadi`);
  return { rows, errors: errors.slice(0, 50) };
}
