import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import {
  EXAM_PER_TOPIC,
  EXAM_TOPIC_MAX,
  FINAL,
  MIX_SIZE,
  parseQuestions,
  questionId,
  type ExamAdminView,
  type ExamCert,
  type ExamItem,
  type ExamRun,
  type ExamView,
} from '../exam';
import { course, lessons } from '../seed';
import catalog from '../catalog.generated.json';
import { journal } from './admin/journal';
import { ApiError, administrator, check } from './auth';
import { courseEntry, PAID_LOCKED } from './course-access';
import { repository } from './repository';
import { siteGet, siteTransaction, siteUpdate } from './site-content';
import { standalone } from './unistay/mode';

/* 🎯 Yakuniy testga tayyorgarlik (lib/exam.ts). Sayt ma'lumotlarining site/ bo'limida (faqat server; demo xotira,
   Firebase yoki PostgreSQL — lib/server/site-content.ts):
     examQ/<mavzu>            = {items: {<savol>: {q, o, c, n, x?}}, at, by} — administrator yuklagan savollar;
                                x=1 — «faqat imtihon uchun»: mashqqa chiqmaydi, javobi hech qachon ko'rsatilmaydi
     examAccess/<foydalanuvchi> = {uid, name, at, by, via}             — eski xaridlar tarixi (08 dan bo'lim bepul)
     examStats/<foydalanuvchi>/<savol> = {r, w, l, at}                  — to'g'ri/xato soni, oxirgisi to'g'rimi
     examRuns/<foydalanuvchi>/<sinov>  = {at, end, qs, ans?, done?}     — yakuniy sinov, saqlangan javoblar, natija
     examCerts/<sertifikat>   = {uid, uk, name, group, score, total, pct, at, off?} — ochiq tekshiriladi (QR);
                                off={at, by, why} — administrator bekor qilgan (19)
   To'g'ri javoblar brauzerga oldindan berilmaydi: mashqda har javobdan keyin, yakuniy sinovda — oxirida tekshiriladi.
   Yakuniy sinov server nazoratida: bir vaqtda bitta ochiq sinov (qayta kirilsa — o'sha sinov, vaqt qaytadan
   boshlanmaydi), javoblar serverda ham saqlanadi, topshirish bir marta hisoblanadi (tranzaksiya). */

type StoredQ = { q: string; o: string[]; c: number; n: number; x?: number };
type StoredTopic = { items?: Record<string, StoredQ>; at?: number; by?: string };
type Stat = { r?: number; w?: number; l?: number; at?: number };
type StoredRun = {
  at: number;
  end: number;
  qs: string[];
  /** serverda saqlangan javoblar (uzilishdan keyin tiklanadi; topshirilgach — natija tahlili uchun) */
  ans?: Record<string, number>;
  done?: {
    at: number;
    score: number;
    total: number;
    pct: number;
    passed: boolean;
    cert?: string;
    late?: boolean;
  };
};
type StoredCert = {
  uid: string;
  uk: string;
  name: string;
  group?: string;
  score: number;
  total: number;
  pct: number;
  at: number;
  off?: { at: number; by: string; why: string } | null;
};
const CERT = /^[A-Z0-9-]{6,24}$/;
/** Sertifikat uchun kerakli savollar soni: har mavzudan FINAL.perTopic tadan, hammasi. */
const fullRun = () => topics().length * FINAL.perTopic;

const QID = /^m\d{1,2}-[a-z0-9]{1,10}$/;
const RID = /^[a-z0-9]{8,40}$/;
const GRACE = 2 * 60000;
const RUNS_KEPT = 20;
export const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const topics = () =>
  lessons
    .filter((l) => /^m\d+$/.test(l.id))
    .sort((a, b) => a.order - b.order)
    .map((l, i) => ({ id: l.id, n: i + 1, title: l.title }));
const staff = (a: Actor | null) => a?.role === 'admin' || a?.role === 'teacher';
const shuffle = <T>(list: T[]) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const toItem = (topic: string, id: string, s: StoredQ): ExamItem => ({ id, topic, q: s.q, o: s.o });
/** Mashqqa chiqadigan savol (faqat imtihon uchun belgilanmagan). */
const practice = ([, s]: [string, StoredQ]) => !s.x;
/** O'tish: aniq hisob (yaxlitlamasdan) — 45 tadan 27 tasi (60 %) o'tadi, 26 tasi o'tmaydi. */
export const passes = (score: number, total: number) =>
  total > 0 && score * 100 >= FINAL.pass * total;
/** Ko'rsatiladigan foiz pastga yaxlitlanadi: 59,5 % «60 %» bo'lib ko'rinib, o'tmagan bo'lib qolmasin. */
const percent = (score: number, total: number) => (total ? Math.floor((score * 100) / total) : 0);
const isOpen = (r: StoredRun | null | undefined, now: number) =>
  !!r?.qs?.length && !r.done && r.end + GRACE > now;
/** Ochiq sinov: tugamagan, vaqti o'tmagan va savollaridan kamida bittasi hali bankda (administrator mavzuni
    tozalagan bo'lsa — bo'sh sinov qaytarilmaydi, yangisini boshlasa bo'ladi). */
const openRun = (runs: Record<string, StoredRun>, now: number, has: (id: string) => boolean) =>
  Object.entries(runs)
    .filter(([id, r]) => RID.test(id) && isOpen(r, now) && r.qs.some(has))
    .sort(([, x], [, y]) => y.at - x.at)[0];
/** Saqlanadigan javoblar: faqat shu sinov savollari, to'g'ri raqam. */
const cleanAnswers = (qs: string[], raw: Record<string, number> | undefined) =>
  Object.fromEntries(
    Object.entries(raw || {}).filter(
      ([id, c]) => qs.includes(id) && Number.isInteger(c) && c >= 0 && c <= 5,
    ),
  );

async function readBank() {
  const raw = (await siteGet<Record<string, StoredTopic>>('examQ')) || {};
  const bank: Record<string, [string, StoredQ][]> = {};
  for (const t of topics())
    bank[t.id] = Object.entries(raw[t.id]?.items || {})
      .filter(([id, s]) => QID.test(id) && s && typeof s.q === 'string' && Array.isArray(s.o))
      .sort(([, a], [, b]) => (a.n || 0) - (b.n || 0));
  return bank;
}
/** O'qituvchi yoki administrator: tejamkor (readOnly) so'rovda Firestore'dagi rol ko'rinmaydi — bir marta tekshiriladi. */
async function isStaff(a: Actor | null) {
  if (!a) return false;
  if (staff(a)) return true;
  const stored = await repository()
    .then((r) => r.get('users', a.id))
    .catch(() => null);
  return stored?.role === 'admin' || stored?.role === 'teacher';
}
/** Bo'lim ochiqmi: 08 dan boshlab tizimga kirgan har bir foydalanuvchi uchun bepul (asosiy ta'lim pulga bog'lanmaydi). */
async function accessOf(a: Actor | null) {
  if (!a) return { access: false, staff: false };
  if (staff(a)) return { access: true, staff: true };
  return { access: true, staff: await isStaff(a) };
}
export async function hasExamAccess(a: Actor | null) {
  return (await accessOf(a)).access;
}
/** Eski xarid yozuvi: avval tasdiqlangan to'lovlar tarixi uchun (lib/server/services.ts); kirishga endi ta'sir qilmaydi. */
export async function grantExamAccess(
  uid: string,
  name: string,
  by: string,
  via: string,
  now = Date.now(),
) {
  await siteUpdate({
    ['examAccess/' + keyOf(uid)]: {
      uid,
      name: name.slice(0, 120),
      at: now,
      by: by.slice(0, 60),
      via: via.slice(0, 40),
    },
  });
}
/** Shu odam sinovlaridagi sertifikatlardan bekor qilinganlari: {sertifikat → sana}. */
async function offOf(runs: Record<string, StoredRun>) {
  const ids = Object.values(runs).flatMap((r) =>
    r?.done?.cert && CERT.test(r.done.cert) ? [r.done.cert] : [],
  );
  const offs = await Promise.all(
    ids.map((id) => siteGet<StoredCert['off']>('examCerts/' + id + '/off')),
  );
  return new Map(ids.flatMap((id, i) => (offs[i]?.at ? [[id, offs[i]!.at] as const] : [])));
}
function runView(id: string, r: StoredRun, off?: Map<string, number>): ExamRun | null {
  if (!r?.done) return null;
  return {
    id,
    at: r.done.at,
    score: r.done.score,
    total: r.done.total,
    pct: r.done.pct,
    passed: !!r.done.passed,
    ...(r.done.cert ? { cert: r.done.cert } : {}),
    ...(r.done.cert && off?.has(r.done.cert) ? { off: off.get(r.done.cert) } : {}),
  };
}

/** Talaba (yoki mehmon) uchun: mavzular va savollar soni, natijalari, yakuniy sinovlar. */
export async function examView(a: Actor | null, now = Date.now()): Promise<ExamView> {
  const [bank, { access, staff: isStaffUser }] = await Promise.all([readBank(), accessOf(a)]);
  const me = a ? keyOf(a.id) : '';
  const [stats, runs] =
    a && access
      ? await Promise.all([
          siteGet<Record<string, Stat>>('examStats/' + me).then((v) => v || {}),
          siteGet<Record<string, StoredRun>>('examRuns/' + me).then((v) => v || {}),
        ])
      : [{} as Record<string, Stat>, {} as Record<string, StoredRun>];
  const list = topics().map((t) => {
    const ids = bank[t.id].filter(practice).map(([id]) => id);
    const mine = ids.map((id) => stats[id]).filter(Boolean) as Stat[];
    return {
      ...t,
      count: ids.length,
      all: bank[t.id].length,
      seen: mine.length,
      right: mine.filter((s) => s.l === 1).length,
      wrong: mine.filter((s) => s.l === 0).length,
    };
  });
  const total = list.reduce((n, t) => n + t.count, 0);
  const off = await offOf(runs);
  const known = new Set(Object.values(bank).flatMap((list) => list.map(([id]) => id)));
  const open = openRun(runs, now, (id) => known.has(id));
  const byId = new Map(
    Object.values(bank)
      .flat()
      .map(([id, s]) => [id, s] as const),
  );
  return {
    access,
    staff: isStaffUser,
    signedIn: !!a,
    topics: list.map(({ all: _, ...t }) => t),
    total,
    mistakes: list.reduce((n, t) => n + t.wrong, 0),
    final: {
      count: list.reduce((n, t) => n + Math.min(FINAL.perTopic, t.all), 0),
      minutes: FINAL.minutes,
      pass: FINAL.pass,
      ready: list.every((t) => t.all >= FINAL.perTopic),
    },
    runs: Object.entries(runs)
      .map(([id, r]) => runView(id, r, off))
      .filter((r): r is ExamRun => !!r)
      .sort((x, y) => y.at - x.at)
      .slice(0, 10),
    open: open
      ? {
          id: open[0],
          end: open[1].end,
          items: open[1].qs
            .map((id) => {
              const s = byId.get(id);
              return s ? toItem(id.split('-')[0], id, s) : null;
            })
            .filter((x): x is ExamItem => !!x),
          ans: cleanAnswers(open[1].qs, open[1].ans),
        }
      : null,
  };
}

/** 🗂 12: shaxsiy kabinet uchun — odamning o'z sertifikatlari (yangisi oldin). */
export async function myCerts(a: Actor) {
  const runs = (await siteGet<Record<string, StoredRun>>('examRuns/' + keyOf(a.id))) || {};
  const off = await offOf(runs);
  return Object.entries(runs)
    .map(([id, r]) => runView(id, r, off))
    .filter((r): r is ExamRun & { cert: string } => !!r?.cert)
    .sort((x, y) => y.at - x.at)
    .map((r) => ({
      id: r.cert,
      at: r.at,
      pct: r.pct,
      course: course.title,
      ...(r.off ? { off: r.off } : {}),
    }));
}

/** Administrator: hamma savollar (to'g'ri javobi bilan) va ko'rsatkichlar. */
export async function examAdmin(a: Actor): Promise<ExamAdminView> {
  administrator(a);
  const [bank, access, certs] = await Promise.all([
    readBank(),
    siteGet<Record<string, { uid?: string; name?: string; at?: number }>>('examAccess'),
    siteGet<Record<string, StoredCert>>('examCerts'),
  ]);
  const list = topics().map((t) => ({
    ...t,
    count: bank[t.id].length,
    examOnly: bank[t.id].filter(([, s]) => s.x).length,
    items: bank[t.id].map(([id, s]) => ({
      id,
      q: s.q,
      o: s.o,
      c: s.c,
      ...(s.x ? { x: true } : {}),
    })),
  }));
  return {
    topics: list,
    total: list.reduce((n, t) => n + t.count, 0),
    buyers: Object.values(access || {})
      .filter((x) => x?.uid && x.at)
      .map((x) => ({ uid: x.uid!, name: x.name || x.uid!, at: x.at! }))
      .sort((x, y) => y.at - x.at),
    certs: Object.keys(certs || {}).length,
    certList: Object.entries(certs || {})
      .filter(([id, c]) => CERT.test(id) && c?.name)
      .sort(([, x], [, y]) => y.at - x.at)
      .slice(0, 3000)
      .map(([id, c]) => ({
        id,
        name: c.name,
        at: c.at,
        ...(c.off?.at ? { off: c.off.at, why: c.off.why } : {}),
      })),
  };
}

/** Sertifikatni tekshirish (QR-kod shu yerga olib keladi) — hamma uchun ochiq: ism, kurs, sana va amaldagi holat.
    Natija, guruh va bekor qilish sababi faqat egasi va administratorga beriladi. */
export async function examCert(id: string, a: Actor | null = null): Promise<ExamCert> {
  check(CERT.test(id), 404, 'Sertifikat topilmadi.');
  const c = await siteGet<StoredCert>('examCerts/' + id);
  check(c?.name, 404, 'Sertifikat topilmadi.');
  const mine = !!a && (a.role === 'admin' || keyOf(a.id) === c!.uk);
  return {
    id,
    name: c!.name,
    at: c!.at,
    course: course.title,
    ...(c!.off?.at ? { off: c!.off.at } : {}),
    ...(mine
      ? {
          own: {
            ...(c!.group ? { group: c!.group } : {}),
            score: c!.score,
            total: c!.total,
            pct: c!.pct,
            teacher: (catalog as { teacherName?: string }).teacherName || '',
            ...(c!.off?.why ? { why: c!.off.why } : {}),
          },
        }
      : {}),
  };
}

const userInput = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('start'),
      mode: z.enum(['topic', 'mix', 'mistakes', 'final']),
      topic: z.string().max(8).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('answer'),
      id: z.string().max(30),
      choice: z.number().int().min(0).max(5),
    })
    .strict(),
  z
    .object({
      op: z.literal('save'),
      run: z.string().max(40),
      answers: z.record(z.string().max(30), z.number().int().min(0).max(5)),
    })
    .strict(),
  z
    .object({
      op: z.literal('finish'),
      run: z.string().max(40),
      answers: z.record(z.string().max(30), z.number().int().min(0).max(5)),
    })
    .strict(),
]);

type Review = { id: string; choice: number | null; ok: boolean; correct?: number };
/** Javoblarni tekshirish: faqat imtihon uchun savollarning to'g'ri javobi tahlilda ham ko'rsatilmaydi. */
function grade(
  qs: string[],
  answers: Record<string, number>,
  find: (id: string) => StoredQ | undefined,
) {
  const review: Review[] = [];
  let score = 0;
  for (const id of qs) {
    const s = find(id);
    if (!s) continue;
    const choice = answers[id];
    const ok = choice === s.c;
    if (ok) score++;
    review.push({
      id,
      choice: typeof choice === 'number' ? choice : null,
      ok,
      ...(s.x ? {} : { correct: s.c }),
    });
  }
  return { score, total: review.length, review };
}

/** Talaba amallari: mashq boshlash, javobni tekshirish, yakuniy sinov javoblarini saqlash va topshirish. */
export async function examAct(a: Actor, raw: unknown, now = Date.now()) {
  const v = userInput.parse(raw);
  check(await hasExamAccess(a), 401, 'Avval tizimga kiring.');
  const me = keyOf(a.id);
  const runsPath = 'examRuns/' + me;
  const bank = await readBank();
  const all = Object.values(bank).flat();
  const find = (id: string) => all.find(([x]) => x === id)?.[1];
  const has = (id: string) => !!find(id);
  const runs = async () => (await siteGet<Record<string, StoredRun>>(runsPath)) || {};

  if (v.op === 'start') {
    // 💳 asosiy fan pullik qilingan bo'lsa — yakuniy test ham faqat ruxsati borlarga
    const entry = await courseEntry(a);
    check(entry.ok || !entry.paid, 403, PAID_LOCKED);
    if (v.mode === 'final') {
      const qs = shuffle(
        topics().flatMap((t) =>
          shuffle(bank[t.id])
            .slice(0, FINAL.perTopic)
            .map(([id]) => id),
        ),
      );
      check(qs.length, 409, 'Savollar hali yuklanmagan.');
      const fresh = now.toString(36) + randomUUID().replace(/-/g, '').slice(0, 8);
      // bir vaqtda bitta ochiq sinov: ochig'i bo'lsa — o'sha qaytadi (vaqt qaytadan boshlanmaydi);
      // tranzaksiya — ikki oynadan bir vaqtda bosilsa ham ikkita sinov ochilmaydi
      let rid = fresh;
      const saved = await siteTransaction<Record<string, StoredRun>>(runsPath, (cur) => {
        const mine = cur || {};
        const open = openRun(mine, now, has);
        if (open) {
          rid = open[0];
          return mine;
        }
        rid = fresh;
        // eski sinovlar ko'payib ketmasin: oxirgi RUNS_KEPT tasi qoladi; sertifikat olingani o'chmaydi —
        // egasi o'z sertifikatini shu yozuvdan topadi
        const kept = Object.entries(mine)
          .sort(([, x], [, y]) => (y?.at || 0) - (x?.at || 0))
          .filter(([, r], i) => i < RUNS_KEPT - 1 || r?.done?.cert);
        return {
          ...Object.fromEntries(kept),
          [fresh]: { at: now, end: now + FINAL.minutes * 60000, qs },
        };
      });
      const r = saved?.[rid];
      check(r?.qs?.length, 409, 'Sinovni boshlab bo‘lmadi — qayta urinib ko‘ring.');
      const items = r!.qs
        .map((id) => {
          const s = find(id);
          return s ? toItem(id.split('-')[0], id, s) : null;
        })
        .filter((x): x is ExamItem => !!x);
      return {
        mode: v.mode,
        run: rid,
        end: r!.end,
        items,
        ...(rid !== fresh ? { resumed: true, ans: cleanAnswers(r!.qs, r!.ans) } : {}),
      };
    }
    // yakuniy sinov ochiq turganda mashq yo'q: undagi savollar javobini mashq orqali bilib bo'lmasin
    if (openRun(await runs(), now, has))
      throw new ApiError(409, 'Avval yakuniy sinovni tugating.', 'FINAL_OPEN');
    const open = all.filter(practice);
    let pool = open;
    if (v.mode === 'topic') {
      check(v.topic && bank[v.topic], 404, 'Mavzu topilmadi.');
      pool = bank[v.topic!].filter(practice);
    } else if (v.mode === 'mistakes') {
      const stats = (await siteGet<Record<string, Stat>>('examStats/' + me)) || {};
      pool = open.filter(([id]) => stats[id]?.l === 0);
      check(pool.length, 409, 'Xato qilingan savol yo‘q — zo‘r!');
    }
    check(pool.length, 409, 'Savollar hali yuklanmagan.');
    const pick = v.mode === 'topic' ? shuffle(pool) : shuffle(pool).slice(0, MIX_SIZE);
    return {
      mode: v.mode,
      items: pick.map(([id, s]) => toItem(id.split('-')[0], id, s)),
    };
  }

  if (v.op === 'answer') {
    const s = find(v.id);
    // faqat imtihon uchun savol mashqda tekshirilmaydi (javobi sizib chiqmasin)
    check(s && !s.x, 404, 'Savol topilmadi.');
    const open = openRun(await runs(), now, has);
    if (open?.[1].qs.includes(v.id))
      throw new ApiError(
        409,
        'Bu savol ochiq yakuniy sinovda — javobi sinov oxirida tekshiriladi.',
        'FINAL_OPEN',
      );
    const old = (await siteGet<Stat>('examStats/' + me + '/' + v.id)) || {};
    await siteUpdate({
      ['examStats/' + me + '/' + v.id]: {
        r: (old.r || 0) + (v.choice === s!.c ? 1 : 0),
        w: (old.w || 0) + (v.choice === s!.c ? 0 : 1),
        l: v.choice === s!.c ? 1 : 0,
        at: now,
      },
    });
    return { ok: v.choice === s!.c, correct: s!.c };
  }

  check(RID.test(v.run), 404, 'Sinov topilmadi.');
  const path = runsPath + '/' + v.run;

  if (v.op === 'save') {
    // 💾 javoblar serverda ham: aloqa uzilsa yoki boshqa qurilmadan kirilsa, tanlanganlar yo'qolmaydi
    const got = { state: 'missing' as 'missing' | 'closed' | 'ok' };
    await siteTransaction<StoredRun>(path, (cur) => {
      if (!cur?.qs?.length) {
        got.state = 'missing';
        return cur;
      }
      if (!isOpen(cur, now)) {
        got.state = 'closed';
        return cur;
      }
      got.state = 'ok';
      return { ...cur, ans: cleanAnswers(cur.qs, v.answers) };
    });
    check(got.state !== 'missing', 404, 'Sinov topilmadi.');
    if (got.state !== 'ok')
      throw new ApiError(409, 'Sinov yopilgan — javoblar endi o‘zgarmaydi.', 'CLOSED');
    return { saved: true, at: now };
  }

  // 🏁 yakuniy sinov: hamma javob bir vaqtda, bir marta tekshiriladi (tranzaksiya: ikki marta yuborilsa ham bitta natija)
  const cert =
    'TA-' + now.toString(36).toUpperCase() + '-' + randomUUID().slice(0, 4).toUpperCase();
  const got = {
    state: 'missing' as 'missing' | 'done' | 'ok',
    graded: null as ReturnType<typeof grade> | null,
  };
  const final = await siteTransaction<StoredRun>(path, (cur) => {
    got.graded = null;
    if (!cur?.qs?.length) {
      got.state = 'missing';
      return cur;
    }
    if (cur.done) {
      got.state = 'done';
      return cur;
    }
    got.state = 'ok';
    // vaqt (va 2 daqiqalik zaxira) tugagach yuborilgan javoblar olinmaydi — serverda vaqtida saqlanganlari hisoblanadi
    const late = now > cur.end + GRACE;
    const ans = cleanAnswers(cur.qs, late ? cur.ans : v.answers);
    const graded = (got.graded = grade(cur.qs, ans, find));
    const { score, total } = graded;
    const passed = passes(score, total);
    // 📜 savollar to'plami to'liq bo'lmasa (har mavzudan 3 tadan) natija bor, sertifikat yo'q
    const full = total >= fullRun();
    return {
      ...cur,
      ans,
      done: {
        at: now,
        score,
        total,
        pct: percent(score, total),
        passed,
        ...(passed && full ? { cert } : {}),
        ...(late ? { late: true } : {}),
      },
    };
  });
  check(got.state !== 'missing' && final?.done, 404, 'Sinov topilmadi.');
  const d = final!.done!;
  const out = {
    score: d.score,
    total: d.total,
    pct: d.pct,
    passed: d.passed,
    ...(d.cert ? { cert: d.cert } : {}),
    // o'tdi, lekin savollar to'liq emasligi uchun sertifikat berilmadi
    ...(d.passed && !d.cert ? { partial: true } : {}),
    ...(d.late ? { late: true } : {}),
  };
  if (got.state === 'done' || !got.graded)
    // qayta yuborish (javob yo'lda yo'qolgan bo'lsa): o'sha natija, ball ikkinchi marta qo'shilmaydi
    return { ...out, again: true, review: grade(final!.qs, final!.ans || {}, find).review };
  // natija shu chaqiruvda yozildi — statistika va sertifikat faqat bir marta
  const stats = (await siteGet<Record<string, Stat>>('examStats/' + me)) || {};
  const patch: Record<string, unknown> = {};
  for (const r of got.graded.review) {
    if (find(r.id)?.x) continue; // faqat imtihon savollari «Xatolarim»ga tushmaydi
    const old = stats[r.id] || {};
    patch['examStats/' + me + '/' + r.id] = {
      r: (old.r || 0) + (r.ok ? 1 : 0),
      w: (old.w || 0) + (r.ok ? 0 : 1),
      l: r.ok ? 1 : 0,
      at: now,
    };
  }
  if (d.cert) {
    const c: StoredCert = {
      uid: a.id,
      uk: me,
      name: (a.name || 'Foydalanuvchi').slice(0, 120),
      ...(a.classId ? { group: String(a.classId).slice(0, 40) } : {}),
      score: d.score,
      total: d.total,
      pct: d.pct,
      at: now,
    };
    patch['examCerts/' + d.cert] = c;
  }
  if (Object.keys(patch).length) await siteUpdate(patch);
  return { ...out, review: got.graded.review };
}

const adminInput = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('import'),
      topic: z.string().max(8),
      text: z.string().max(200_000),
      replace: z.boolean(),
      /** yuklanganlarning hammasi «faqat imtihon uchun» */
      exam: z.boolean().optional(),
    })
    .strict(),
  z.object({ op: z.literal('remove'), topic: z.string().max(8), id: z.string().max(30) }).strict(),
  z
    .object({
      op: z.literal('flag'),
      topic: z.string().max(8),
      id: z.string().max(30),
      exam: z.boolean(),
    })
    .strict(),
  z.object({ op: z.literal('clear'), topic: z.string().max(8) }).strict(),
  z.object({ op: z.literal('revoke'), uid: z.string().min(1).max(140) }).strict(),
  z
    .object({
      op: z.literal('cert-off'),
      id: z.string().max(24),
      why: z
        .string()
        .trim()
        .min(5, 'Sababini yozing — egasi uni ko‘radi.')
        .max(300, 'Sabab juda uzun.'),
    })
    .strict(),
  z.object({ op: z.literal('cert-on'), id: z.string().max(24) }).strict(),
]);
/** 19: sertifikatni bekor qilish yoki qayta amalga kiritish. Yozuv o'chmaydi: QR «bekor qilingan» deb ko'rsatadi. */
async function certState(
  a: Actor,
  v: { op: 'cert-off'; id: string; why: string } | { op: 'cert-on'; id: string },
  now: number,
) {
  check(CERT.test(v.id), 404, 'Sertifikat topilmadi.');
  const off = v.op === 'cert-off';
  const got = { owner: '', changed: false };
  await siteTransaction<StoredCert>('examCerts/' + v.id, (cur) => {
    got.owner = cur?.name ? cur.uid : '';
    got.changed = !!cur?.name && !!cur.off?.at !== off;
    if (!got.changed || !cur) return cur;
    const { off: _, ...rest } = cur;
    return off ? { ...rest, off: { at: now, by: a.id, why: v.why } } : rest;
  });
  check(got.owner, 404, 'Sertifikat topilmadi.');
  check(
    got.changed,
    409,
    off ? 'Bu sertifikat allaqachon bekor qilingan.' : 'Bu sertifikat amalda.',
  );
  await journal(a, 'exam', off ? 'cert:off' : 'cert:on', v.id, [], now);
  if (standalone()) await certNotice(got.owner, v.id, off, now);
}
/** Egasiga xabar. Sababi matnda yozilmaydi — uni sertifikat sahifasida faqat egasi ko'radi. */
async function certNotice(to: string, id: string, off: boolean, now: number) {
  try {
    const [{ transaction }, { notice, pushLater }, { notifyTexts }] = await Promise.all([
      import('./unistay/db'),
      import('./commerce/notices'),
      import('./cms/notify'),
    ]);
    const N = await notifyTexts();
    const k = off ? 'cert-off' : 'cert-on';
    await transaction((c) =>
      notice(c, {
        key: `cert:${id}:${now}`,
        to,
        title: N(`${k}.title`),
        body: N(`${k}.text`, { number: id }),
        url: '/#sertifikat/' + id,
      }),
    );
    pushLater();
  } catch {
    console.error('Certificate notice was not saved');
  }
}

/** Administrator: savollarni matndan yuklash (qo'shish yoki almashtirish), bitta savolni yoki mavzuni tozalash,
    savolni «faqat imtihon uchun» belgilash (mashqqa chiqmaydi, javobi ko'rsatilmaydi) yoki belgini olish. */
export async function examAdminAct(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const v = adminInput.parse(raw);
  if (v.op === 'revoke') {
    // bo'lim huquqini olib tashlash (masalan, pul qaytarilganda); natijalar va sertifikatlar qoladi
    await siteUpdate({ ['examAccess/' + keyOf(v.uid)]: null });
    return { admin: await examAdmin(a) };
  }
  if (v.op === 'cert-off' || v.op === 'cert-on') {
    await certState(a, v, now);
    return { admin: await examAdmin(a) };
  }
  check(
    topics().some((t) => t.id === v.topic),
    404,
    'Mavzu topilmadi.',
  );
  const path = 'examQ/' + v.topic;
  if (v.op === 'clear') {
    await siteUpdate({ [path]: null });
    return { admin: await examAdmin(a) };
  }
  if (v.op === 'remove') {
    check(QID.test(v.id), 404, 'Savol topilmadi.');
    await siteUpdate({ [path + '/items/' + v.id]: null });
    return { admin: await examAdmin(a) };
  }
  if (v.op === 'flag') {
    check(QID.test(v.id) && v.id.startsWith(v.topic + '-'), 404, 'Savol topilmadi.');
    const cur = await siteGet<StoredQ>(path + '/items/' + v.id);
    check(cur?.q, 404, 'Savol topilmadi.');
    await siteUpdate({ [path + '/items/' + v.id + '/x']: v.exam ? 1 : null });
    return { admin: await examAdmin(a) };
  }
  const { items, errors } = parseQuestions(v.text);
  check(items.length, 400, errors[0] || 'Savol topilmadi — namunadagi formatda yozing.');
  const cur = v.replace ? {} : (await siteGet<StoredTopic>(path))?.items || {};
  const merged: Record<string, StoredQ> = { ...cur };
  let n = Object.values(cur).reduce((m, s) => Math.max(m, s?.n || 0), 0);
  let dup = 0;
  for (const it of items) {
    const id = questionId(v.topic, it.q);
    if (merged[id]) dup++;
    else n++;
    // qayta yuklashda «faqat imtihon» belgisi saqlanadi; «exam» tanlansa — hammasi belgilanadi
    const x = v.exam || merged[id]?.x ? { x: 1 } : {};
    merged[id] = { q: it.q, o: it.o, c: it.c, n: merged[id]?.n || n, ...x };
  }
  check(
    Object.keys(merged).length <= EXAM_TOPIC_MAX,
    400,
    `Bitta mavzuga ${EXAM_TOPIC_MAX} tagacha savol (odatda ${EXAM_PER_TOPIC} ta).`,
  );
  await siteUpdate({
    [path]: { items: merged, at: now, by: (a.name || a.id).slice(0, 60) },
  });
  return { admin: await examAdmin(a), added: items.length - dup, updated: dup, errors };
}

/** Hisob o'chirilganda: bo'lim huquqi, natijalar, sinovlar va sertifikatlar. */
export async function forgetExamUser(key: string) {
  const runs = (await siteGet<Record<string, StoredRun>>('examRuns/' + key)) || {};
  const patch: Record<string, unknown> = {
    ['examAccess/' + key]: null,
    ['examStats/' + key]: null,
    ['examRuns/' + key]: null,
  };
  for (const r of Object.values(runs))
    if (r?.done?.cert && CERT.test(r.done.cert)) patch['examCerts/' + r.done.cert] = null;
  return patch;
}
