import 'server-only';
import crypto from 'node:crypto';
import { z } from 'zod';
import type { Actor, Course, Lesson } from '../types';
import { ApiError, check } from './auth';
import { repository } from './repository';
import { siteGet, siteTransaction, siteUpdate } from './site-content';
import { sendPush } from './push';
import { notifyTexts } from './cms/notify';
import { ModuleDisabled } from './unistay/mode';
import { learnConfig, partOpenFor, learnKilled } from './learn-config';
import { standalone } from './unistay/mode';
import { groupTeacher } from './unistay/access';
import { legacyAccess } from './legacy-access';
import { coursePaid, gatedCourse, requirePaidCourse } from './course-access';
import { course as mainCourse, extraCourses, extraLessons, lessons } from '../seed';
import { dutiesOf, assignee, personSections, staffPeople } from './admin/duties';
import { journal } from './admin/journal';
import { roleTitle, type Duty } from '../admin/duties';
import {
  ASK_STATUS,
  REPORT_KINDS,
  REPORT_LABEL,
  type AskFeed,
  type AskMsg,
  type AskNote,
  type AskStatus,
  type AskSummary,
  type AskThread,
  type AskView,
  type ReportKind,
} from '../lesson-questions';

/* 💬 08: «Savol berish» — dars ichidan o'qituvchiga savol (murojaat). Asl bazaning site/ bo'limida (brauzerlar
   tegolmaydi, faqat server; mustaqil rejimda — PostgreSQL, lib/server/unistay/site-store.ts):
     lessonQ/<talaba>/<id>            = murojaat: kurs, mavzu, slayd, vaqt, kimga yo'naltirilgani, holat, yozishma
     lessonQWait/<quti>/<talaba>~<id> = javob kutayotgan murojaatlar (quti — o'qituvchi kaliti yoki «admins»)
   Kontekst (kurs, mavzu nomi va raqami) mijozdan emas — dars id bo'yicha serverda olinadi; dars ochilmagan
   foydalanuvchi savol bera olmaydi. Yo'naltirish: kurs muallifi (haqiqiy o'qituvchi) → guruh o'qituvchisi →
   administratorlar. Ko'rish: talaba — faqat o'zinikini; o'qituvchi — o'ziga yo'naltirilganini; administrator —
   hammasini. Boshqaning murojaati «topilmadi» (404) — borligi ham bildirilmaydi.
   id = talaba + mijozdagi qoralama kaliti (rid) dan hisoblanadi: tarmoq uzilib qayta yuborilsa ham ikkinchi
   murojaat ochilmaydi. Har bir xabarda ham mijoz kaliti (k) bor — qayta yuborilgan xabar ikki marta yozilmaydi.
   Holatlar: sent (Yuborildi) → review (Ko'rib chiqilmoqda: xodim ochdi) → answered (Javob berildi) → closed.
   Talaba javobdan keyin yana yozsa — yana «Yuborildi». Bildirishnoma xatosi amalni to'xtatmaydi.

   10: xodim murojaatni boshqa vakolatli xodimga biriktiradi (assign), yopilganini qayta ochadi (reopen) va ichki izoh
   qoldiradi. Izohlar alohida yo'lda — lessonQNote/<talaba>/<id> — talaba javobiga umuman qo'shilmaydi.
   Muammo xabari (report: Arena, kutubxona) ham shu yozishma tizimida: «Savol berish» yopiq bo'lsa ham ishlaydi
   va xodimda «Muammo xabarlari» bo'limiga tushadi. */

const UK = /^[A-Za-z0-9_-]{1,120}$/;
const QID = /^q[0-9a-f]{16}$/;
const RID = /^[a-z0-9]{8,40}$/;
const MSG_KEY = /^[a-z0-9]{6,40}$/;
const TEXT_MIN = 3;
const TEXT_MAX = 2000;
const MSGS_MAX = 40;
const KEPT_MAX = 60;
const DAY = 86_400_000;
const PER_DAY = 10;
const ADMINS = 'admins';

export const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const isStaff = (a: Pick<Actor, 'role'>) => a.role === 'admin' || a.role === 'teacher';
const pathOf = (uk: string, id: string) => `lessonQ/${uk}/${id}`;
const waitKey = (uk: string, id: string) => `${uk}~${id}`;
const boxOf = (to: string) => (to ? keyOf(to) : ADMINS);
const refOf = (uk: string, id: string) => `${uk}~${id}`;
export const askId = (uk: string, rid: string) =>
  'q' +
  crypto
    .createHash('sha256')
    .update(uk + ':' + rid)
    .digest('hex')
    .slice(0, 16);

type StoredMsg = { by: 's' | 't'; n: string; x: string; at: number; k?: string };
type Stored = {
  uid: string;
  name: string;
  group: string;
  course: string;
  courseTitle: string;
  lesson: string;
  lessonTitle: string;
  topic: number;
  slide?: number;
  to: string;
  toName: string;
  route: 'course' | 'group' | 'admins' | 'assigned';
  /** biriktirishdan oldingi egasi (kurs yoki guruh o'qituvchisi) — murojaatni ko'rishda davom etadi */
  orig?: string;
  kind?: ReportKind;
  about?: string;
  status: AskStatus;
  at: number;
  upd: number;
  msgs: StoredMsg[] | Record<string, StoredMsg>;
  /** talaba o'qimagan xodim javoblari */
  su: number;
  /** xodim o'qimagan talaba xabarlari */
  tu: number;
  /** xodim qayta ochgan, hali javob berilmagan */
  re?: boolean;
  rid: string;
};
const msgsOf = (s: Stored): StoredMsg[] =>
  (Array.isArray(s.msgs) ? s.msgs : Object.values(s.msgs || {})).filter((m) => m && m.x);
const valid = (s: unknown): s is Stored =>
  !!s && typeof s === 'object' && typeof (s as Stored).uid === 'string';

const clean = (v: string) =>
  v
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
const text = z
  .string()
  .max(TEXT_MAX * 2)
  .transform(clean)
  .refine((v) => v.length >= TEXT_MIN, `Savol kamida ${TEXT_MIN} belgidan iborat bo‘lsin.`)
  .refine((v) => v.length <= TEXT_MAX, `Xabar ${TEXT_MAX} belgidan oshmasin.`);
const ref = z.string().regex(/^[A-Za-z0-9_-]{1,120}~q[0-9a-f]{16}$/, 'Murojaat topilmadi.');

const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('ask'),
      lesson: z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),
      slide: z.number().int().min(0).max(999).optional(),
      text,
      rid: z.string().regex(RID, 'Qoralama kaliti noto‘g‘ri.'),
    })
    .strict(),
  z
    .object({
      op: z.literal('reply'),
      ref,
      text,
      k: z.string().regex(MSG_KEY, 'Xabar kaliti noto‘g‘ri.'),
    })
    .strict(),
  z.object({ op: z.literal('seen'), ref }).strict(),
  z.object({ op: z.literal('close'), ref }).strict(),
  // 10: xodim amallari
  z.object({ op: z.literal('reopen'), ref }).strict(),
  z
    .object({
      op: z.literal('assign'),
      ref,
      /** yangi mas'ul; '' — administratorlar qutisiga qaytarish */
      to: z.string().max(160),
      /** ekranda ko'ringan mas'ul: boshqa xodim ulgurib o'zgartirgan bo'lsa — 409 */
      was: z.string().max(160),
    })
    .strict(),
  z
    .object({
      op: z.literal('note'),
      ref,
      text: z.string().max(4000).transform(clean).pipe(z.string().min(2, 'Izoh yozing.').max(1000)),
      k: z.string().regex(MSG_KEY, 'Izoh kaliti noto‘g‘ri.'),
    })
    .strict(),
  // 10: muammo xabari (talaba yoki xodim yuboradi)
  z
    .object({
      op: z.literal('report'),
      kind: z.enum(REPORT_KINDS),
      about: z
        .string()
        .regex(/^[A-Za-z0-9_-]{1,80}$/)
        .optional(),
      text,
      rid: z.string().regex(RID, 'Qoralama kaliti noto‘g‘ri.'),
    })
    .strict(),
]);

/* ---------- kontekst: dars, kurs va ruxsat (mijozdan faqat dars id) ---------- */
async function lessonContext(a: Actor, id: string): Promise<{ lesson: Lesson; course: Course }> {
  const extra = extraLessons.find((l) => l.id === id);
  if (extra) {
    const owner = extraCourses.find((c) => c.id === extra.courseId);
    check(owner && !extra.draft, 404, 'Dars topilmadi.');
    if (!(await coursePaid(owner!.id)))
      check(!owner!.closed || isStaff(a), 403, 'Bu fan hali ochilmagan.');
    if (await gatedCourse(owner!.id)) await requirePaidCourse(a, owner!.id);
    return { lesson: extra, course: owner! };
  }
  const main = lessons.find((l) => l.id === id);
  if (main) {
    await legacyAccess(a, main);
    return { lesson: main, course: mainCourse };
  }
  // o'qituvchi yaratgan dars (bazada): o'sha tekshiruvlar — kurs, yozilish, dars ochiqligi
  const repo = await repository();
  const { Platform } = await import('./platform');
  const l = (await new Platform(repo, () => Date.now(), legacyAccess).act(a, 'getLesson', {
    lessonId: id,
  })) as Lesson;
  const c = (await repo.get('courses', l.courseId)) as Course | null;
  check(c, 404, 'Kurs topilmadi.');
  return { lesson: l, course: c! };
}

/* ---------- yo'naltirish: kurs muallifi → guruh o'qituvchisi → administratorlar ---------- */
type Route = Pick<Stored, 'to' | 'toName' | 'route'>;
async function routeFor(a: Actor, c: Course): Promise<Route> {
  try {
    const repo = await repository();
    const staffUser = async (id: unknown) => {
      if (typeof id !== 'string' || !id || id === 'system') return null;
      const u = (await repo.get('users', id)) as {
        id: string;
        name?: string;
        role?: string;
        blocked?: boolean;
      } | null;
      return u && !u.blocked && (u.role === 'teacher' || u.role === 'admin') ? u : null;
    };
    const owner = await staffUser(c.ownerId);
    if (owner) return { to: owner.id, toName: owner.name || 'O‘qituvchi', route: 'course' };
    if (a.classId) {
      const g = (await repo.get('classes', a.classId)) as { teacherId?: string } | null;
      // 🐘 mustaqil rejimda o'qituvchi guruhga «Hisoblar» orqali biriktiriladi (group_staff)
      const t =
        (await staffUser(g?.teacherId)) || (standalone() ? await groupTeacher(a.classId) : null);
      if (t) return { to: t.id, toName: t.name || 'O‘qituvchi', route: 'group' };
    }
  } catch {
    // baza vaqtincha javob bermasa ham savol yo'qolmaydi — administratorlarga boradi
  }
  return { to: '', toName: 'Administratorlar', route: 'admins' };
}

/* ---------- ko'rish huquqi ---------- */
const isOwn = (a: Actor, uk: string, s: Stored) => s.uid === a.id && uk === keyOf(a.id);
/** Xodim sifatida ko'ra oladimi: administrator — hammasini; mas'ul va avvalgi egasi — o'zinikini; yordam xodimi —
    administratorlar qutisini; kutubxona mas'uli — material xabarlarini; moderator — umumiy qutidagi muammolarni. */
function staffSees(a: Actor, duties: Duty[], s: Stored) {
  if (a.role === 'admin') return true;
  if (s.to && s.to === a.id && (a.role === 'teacher' || duties.length)) return true;
  if (a.role === 'teacher' && s.orig === a.id) return true;
  if (duties.includes('support') && !s.to) return true;
  if (duties.includes('library') && s.kind === 'library') return true;
  return duties.includes('moderator') && !!s.kind && !s.to;
}
const canSee = (a: Actor, duties: Duty[], uk: string, s: Stored) =>
  isOwn(a, uk, s) || staffSees(a, duties, s);
/** Bu murojaatda kim: egasi doim «talaba» tomoni (xodim o'zi yuborgan muammo ham). */
const sideOf = (a: Actor, uk: string, s: Stored) =>
  isOwn(a, uk, s) ? ('student' as const) : ('staff' as const);
async function load(a: Actor, duties: Duty[], r: string) {
  const [uk, id] = r.split('~');
  check(UK.test(uk) && QID.test(id), 404, 'Murojaat topilmadi.');
  const s = await siteGet<Stored>(pathOf(uk, id));
  // boshqaning murojaati — «topilmadi»: borligi ham bildirilmaydi
  check(valid(s) && canSee(a, duties, uk, s), 404, 'Murojaat topilmadi.');
  return { uk, id, s: s! };
}

function summary(a: Actor, uk: string, id: string, s: Stored): AskSummary {
  const msgs = msgsOf(s);
  const last = msgs[msgs.length - 1];
  const side = sideOf(a, uk, s);
  const student = side === 'student';
  return {
    ref: refOf(uk, id),
    lesson: s.lesson,
    lessonTitle: s.lessonTitle,
    course: s.course,
    courseTitle: s.courseTitle,
    topic: s.topic,
    ...(typeof s.slide === 'number' ? { slide: s.slide } : {}),
    status: ASK_STATUS.includes(s.status) ? s.status : 'sent',
    at: s.at,
    upd: s.upd,
    unread: student ? s.su || 0 : s.tu || 0,
    last: last ? last.x.slice(0, 140) : '',
    lastBy: last?.by === 't' ? 'staff' : 'student',
    toName: s.toName,
    route: s.route,
    side,
    ...(s.re && !student ? { reopened: true as const } : {}),
    ...(s.kind ? { kind: s.kind } : {}),
    ...(s.about ? { about: s.about } : {}),
    // xodimga — kim so'ragani; talabaga boshqa talaba haqida hech narsa berilmaydi
    ...(student ? {} : { name: s.name, group: s.group, to: s.to || '' }),
  };
}
type StoredNote = { by: string; n: string; x: string; at: number };
const notePath = (uk: string, id: string) => `lessonQNote/${uk}/${id}`;
async function notesOf(uk: string, id: string): Promise<AskNote[]> {
  const all = (await siteGet<Record<string, StoredNote>>(notePath(uk, id))) || {};
  return Object.entries(all)
    .filter(([, n]) => n?.x)
    .map(([k, n]) => ({ id: k, by: n.n, text: n.x, at: n.at }))
    .sort((x, y) => x.at - y.at);
}
/** Yozishma; ichki izohlar faqat xodim tomoniga qo'shiladi. */
async function full(a: Actor, uk: string, id: string, s: Stored): Promise<AskThread> {
  const t = thread(a, uk, id, s);
  return t.side === 'staff' ? { ...t, notes: await notesOf(uk, id) } : t;
}
function thread(a: Actor, uk: string, id: string, s: Stored): AskThread {
  return {
    ...summary(a, uk, id, s),
    msgs: msgsOf(s).map((m): AskMsg => ({
      by: m.by === 't' ? 'staff' : 'student',
      name: m.n,
      text: m.x,
      at: m.at,
    })),
  };
}

/* ---------- 🔔 bildirishnomalar (xatosi amalni to'xtatmaydi) ---------- */
async function notify(
  who: (s: { uid?: string; role?: string }) => boolean,
  t: string,
  b: string,
  u: string,
) {
  try {
    await sendPush({ t, b, u, g: 'lesson-questions' }, who);
  } catch {}
}
const notifyStaff = (s: Stored, r: string) =>
  notify(
    s.to ? (x) => x.uid === s.to : (x) => x.role === 'admin',
    s.kind ? REPORT_LABEL[s.kind] + ' haqida xabar' : 'Darsdan yangi savol',
    `${s.lessonTitle}: ${msgsOf(s).slice(-1)[0]?.x.slice(0, 120) || ''}`,
    '/#savollar/' + r,
  );
const notifyStudent = async (s: Stored, r: string) => {
  const T = await notifyTexts();
  return notify(
    (x) => x.uid === s.uid,
    T('question-answered.title'),
    T('question-answered.text', { topic: s.lessonTitle }),
    '/#savollar/' + r,
  );
};

/* ---------- 👀 ochiqlik ---------- */
async function openFor(a: Actor) {
  const cfg = await learnConfig();
  return { cfg, open: partOpenFor(cfg, 'ask', a) };
}
/** Bo'lim holati va vakolatlar. Serverda butunlay o'chirilgan bo'lsa — hammaga yopiq. */
async function gate(a: Actor) {
  if (learnKilled('ask')) throw new ModuleDisabled('lesson-questions');
  const [o, duties] = await Promise.all([openFor(a), dutiesOf(a)]);
  return { ...o, duties };
}
/** «Savol berish» yopiq: administrator hammasini, qolganlar faqat muammo xabarlarini ko'radi (hech narsa yo'qolmaydi). */
const shown = (a: Actor, open: boolean, s: Stored) => open || a.role === 'admin' || !!s.kind;

/** Ro'yxat: talabaga — o'z murojaatlari; o'qituvchiga — o'ziga yo'naltirilganlar; administratorga — hammasi. */
export async function askView(a: Actor, box: 'mine' | 'staff' | '' = ''): Promise<AskView> {
  const { open, duties } = await gate(a);
  const both = !isStaff(a) && duties.length > 0;
  const staff = isStaff(a) || (both && box !== 'mine');
  const items = staff ? await staffItems(a, duties, open) : [];
  if (!staff) {
    items.push(...(await ownItems(a, open)));
    // bo'lim yopiq va xabar ham yubormagan — xuddi bo'lim yo'qdek
    if (!open && !items.length && !both) throw new ModuleDisabled('lesson-questions');
  }
  items.sort((x, y) => y.upd - x.upd);
  return {
    open,
    staff,
    items: items.slice(0, 300),
    waiting: staff ? items.filter(unanswered).length : 0,
    ...(both ? { both } : {}),
  };
}
/** Odamning o'z murojaatlari (xodimlarniki yoki boshqalarniki aralashmaydi). */
async function ownItems(a: Actor, open: boolean) {
  const uk = keyOf(a.id);
  const mine = (await siteGet<Record<string, Stored>>('lessonQ/' + uk)) || {};
  return Object.entries(mine)
    .filter(([id, s]) => QID.test(id) && valid(s) && isOwn(a, uk, s) && shown(a, open, s))
    .map(([id, s]) => summary(a, uk, id, s));
}
/** 🗂 12: shaxsiy kabinet va «Bugun» uchun — faqat o'z savollari, yangisi oldin. Bo'lim yopiq bo'lsa — null. */
export async function myAsks(a: Actor): Promise<AskSummary[] | null> {
  if (learnKilled('ask')) return null;
  const { open } = await openFor(a);
  const items = await ownItems(a, open);
  return open || items.length ? items.sort((x, y) => y.upd - x.upd) : null;
}
/** Javob kutmoqda: talaba yozgan, hali xodim javob bermagan yoki o'qimagan xabar bor. */
export const unanswered = (i: AskSummary) =>
  i.status !== 'closed' &&
  (i.status === 'sent' || i.unread > 0 || i.lastBy === 'student' || !!i.reopened);
/** Xodimga ochiq murojaatlar («Bugungi ishlar» ham shu ro'yxatdan — hisob va ro'yxat bir xil). */
async function staffItems(a: Actor, duties: Duty[], open: boolean) {
  const items: AskSummary[] = [];
  const all = (await siteGet<Record<string, Record<string, Stored>>>('lessonQ')) || {};
  for (const [uk, list] of Object.entries(all))
    for (const [id, s] of Object.entries(list || {}))
      if (UK.test(uk) && QID.test(id) && valid(s) && staffSees(a, duties, s) && shown(a, open, s))
        if (!isOwn(a, uk, s)) items.push(summary(a, uk, id, s));
  return items;
}
export async function askInbox(a: Actor): Promise<AskSummary[]> {
  if (learnKilled('ask')) return [];
  const { open, duties } = await gate(a);
  return staffItems(a, duties, open);
}

/** Bitta murojaat (o'qilgan deb belgilamaydi — buning uchun POST {op: 'seen'}). */
export async function askThread(a: Actor, r: string): Promise<AskThread> {
  const { duties, open } = await gate(a);
  const { uk, id, s } = await load(a, duties, ref.parse(r));
  if (!shown(a, open, s)) throw new ModuleDisabled('lesson-questions');
  return full(a, uk, id, s);
}

/** Murojaatni biriktirish mumkin bo'lgan xodimlar: faqat id, ism va turi. */
export async function askPeople(a: Actor) {
  const { duties } = await gate(a);
  check(isStaff(a) || duties.length, 403, 'Xodimlar ro‘yxati faqat xodimlarga.');
  return (await staffPeople())
    .map((p) => ({ p, s: personSections(p) }))
    .filter(({ s }) => s.includes('questions') || s.includes('reports'))
    .map(({ p, s }) => ({
      id: p.id,
      name: p.name,
      role: roleTitle(p),
      questions: s.includes('questions'),
      reports: s.includes('reports'),
    }));
}

/** «Bugun» uchun qisqa ma'lumot: javob kelgan savollar (talaba) yoki javob kutayotganlar soni (xodim). */
export async function askFeed(a: Actor): Promise<AskFeed | null> {
  if (learnKilled('ask')) return null;
  const { open } = await openFor(a).catch(() => ({ open: false }));
  if (isStaff(a)) {
    if (!open) return null;
    const boxes =
      a.role === 'admin'
        ? Object.values(
            (await siteGet<Record<string, Record<string, number>>>('lessonQWait')) || {},
          )
        : [(await siteGet<Record<string, number>>('lessonQWait/' + keyOf(a.id))) || {}];
    return { open, waiting: boxes.reduce((n, b) => n + Object.keys(b || {}).length, 0) };
  }
  const uk = keyOf(a.id);
  const mine = (await siteGet<Record<string, Stored>>('lessonQ/' + uk)) || {};
  const replied = Object.entries(mine)
    .filter(
      ([id, s]) =>
        QID.test(id) && valid(s) && s.uid === a.id && (s.su || 0) > 0 && shown(a, open, s),
    )
    .sort(([, x], [, y]) => y.upd - x.upd);
  const top = replied[0];
  if (!open && !top) return null;
  return {
    open,
    replies: replied.length,
    ...(top ? { latest: { ref: refOf(uk, top[0]), lessonTitle: top[1].lessonTitle } } : {}),
  };
}

/* ---------- ✍️ amallar ---------- */
export async function askAct(
  a: Actor,
  raw: unknown,
  now = Date.now(),
): Promise<{ item: AskThread; created?: boolean }> {
  const { open, duties } = await gate(a);
  const v = input.parse(raw);
  if (v.op === 'report') return report(a, v, now);
  if (v.op === 'ask') {
    if (!open) throw new ModuleDisabled('lesson-questions');
    return ask(a, v, now);
  }
  const { uk, id, s: found } = await load(a, duties, v.ref);
  if (!shown(a, open, found)) throw new ModuleDisabled('lesson-questions');
  const r = refOf(uk, id);
  const staffSide = sideOf(a, uk, found) === 'staff';
  if (v.op === 'note' || v.op === 'assign' || v.op === 'reopen')
    check(staffSide, 403, 'Bu amalni xodim bajaradi.');
  if (v.op === 'note') {
    const old = await notesOf(uk, id);
    if (!old.some((n) => n.id === v.k)) {
      check(old.length < 50, 409, 'Izohlar juda ko‘p.');
      const note: StoredNote = {
        by: a.id,
        n: (a.name || 'Xodim').slice(0, 80),
        x: v.text,
        at: now,
      };
      await siteUpdate({ [notePath(uk, id) + '/' + v.k]: note });
      await journal(a, 'questions', 'question:note', r, [], now);
    }
    return { item: await full(a, uk, id, found) };
  }
  // biriktiriladigan xodim: hisobi faol va shu turdagi murojaatga vakolati bor
  const person = v.op === 'assign' && v.to ? await assignee(v.to) : null;
  if (person)
    check(
      personSections(person).includes(found.kind ? 'reports' : 'questions'),
      409,
      'Bu xodimda murojaatlarga javob berish vakolati yo‘q.',
    );
  const got = {
    state: null as Stored | null,
    changed: false,
    missing: false,
    error: null as ApiError | null,
  };
  await siteTransaction<Stored>(pathOf(uk, id), (cur) => {
    got.state = null;
    got.changed = false;
    got.error = null;
    got.missing = !valid(cur);
    if (!valid(cur)) return cur;
    const next: Stored = { ...cur, msgs: msgsOf(cur) };
    const msgs = next.msgs as StoredMsg[];
    if (v.op === 'seen') {
      if (staffSide) {
        if (next.status === 'sent') next.status = 'review';
        next.tu = 0;
      } else next.su = 0;
    } else if (v.op === 'close') {
      if (next.status === 'closed') {
        got.state = cur;
        return cur;
      }
      next.status = 'closed';
      next.su = 0;
      next.tu = 0;
      delete next.re;
    } else if (v.op === 'reopen') {
      if (next.status !== 'closed') {
        got.state = cur;
        return cur;
      }
      next.status = 'review';
      next.re = true;
    } else if (v.op === 'assign') {
      if ((next.to || '') !== v.was) {
        got.error = new ApiError(
          409,
          'Murojaatni hozirgina boshqa xodim biriktirdi. Yangi holatni tekshiring.',
          'STALE',
        );
        return cur;
      }
      if ((next.to || '') === v.to) {
        got.state = cur;
        return cur;
      }
      if (next.to && !next.orig && next.route !== 'admins') next.orig = next.to;
      next.to = v.to;
      next.toName = person ? person.name : 'Administratorlar';
      next.route = person ? 'assigned' : 'admins';
    } else {
      // reply — o'sha kalit bilan qayta yuborilgan xabar yozilmaydi
      if (msgs.some((m) => m.k === v.k)) {
        got.state = cur;
        return cur;
      }
      if (next.status === 'closed') {
        got.error = new ApiError(
          409,
          'Savol yopilgan — kerak bo‘lsa yangi savol bering.',
          'CLOSED',
        );
        return cur;
      }
      if (msgs.length >= MSGS_MAX) {
        got.error = new ApiError(409, 'Yozishma juda uzun — yangi savol bering.', 'FULL');
        return cur;
      }
      msgs.push({
        by: staffSide ? 't' : 's',
        n: (a.name || 'Foydalanuvchi').slice(0, 80),
        x: v.text,
        at: now,
        k: v.k,
      });
      if (staffSide) {
        next.status = 'answered';
        next.su = (next.su || 0) + 1;
        next.tu = 0;
        delete next.re;
      } else {
        next.status = 'sent';
        next.tu = (next.tu || 0) + 1;
      }
    }
    next.upd = now;
    got.state = next;
    got.changed = true;
    return next;
  });
  if (got.error) throw got.error;
  check(!got.missing && got.state, 404, 'Murojaat topilmadi.');
  const state = got.state!;
  if (got.changed) {
    // javob kutish ro'yxati: talaba yozdi — qutiga; xodim javob berdi yoki yopildi — qutidan chiqadi
    const wait = `lessonQWait/${boxOf(state.to)}/${waitKey(uk, id)}`;
    if (v.op === 'assign') {
      const waits = unanswered(summary(a, uk, id, state));
      await siteUpdate({
        [`lessonQWait/${boxOf(v.was)}/${waitKey(uk, id)}`]: null,
        ...(waits ? { [wait]: now } : {}),
      }).catch(() => {});
      if (person && person.id !== a.id)
        await notify(
          (x) => x.uid === person.id,
          'Sizga murojaat biriktirildi',
          state.lessonTitle,
          '/#savollar/' + r,
        );
    }
    if (v.op === 'reopen') await siteUpdate({ [wait]: now }).catch(() => {});
    // jurnal: kim va nima qilgani (matnsiz)
    if (staffSide && v.op !== 'seen')
      await journal(a, 'questions', 'question:' + v.op, r, person ? ['→ ' + person.id] : [], now);
    if (v.op === 'reply' && !staffSide) await siteUpdate({ [wait]: now }).catch(() => {});
    if ((v.op === 'reply' && staffSide) || v.op === 'close')
      await siteUpdate({ [wait]: null }).catch(() => {});
    if (v.op === 'reply') await (staffSide ? notifyStudent(state, r) : notifyStaff(state, r));
  }
  return { item: await full(a, uk, id, state) };
}

/* ---------- 🐞 muammo xabari (Arena, kutubxona) ---------- */
async function reportContext(
  a: Actor,
  kind: ReportKind,
  about?: string,
): Promise<{ title: string; about?: string } & Route> {
  const admins: Route = { to: '', toName: 'Administratorlar', route: 'admins' };
  if (kind === 'arena' && about) {
    // xona faqat o'zi qatnashgan yoki o'zi ochgan bo'lsa bog'lanadi; egasi o'qituvchi bo'lsa — unga boradi
    const { roomForReport } = await import('./arena/engine');
    const r = await roomForReport(a, about).catch(() => null);
    if (r)
      return {
        title: r.title,
        about,
        ...(r.teacher ? { to: r.teacher.id, toName: r.teacher.name, route: 'course' } : admins),
      };
  }
  if (kind === 'library' && about) {
    const { itemForReport } = await import('./library');
    const item = await itemForReport(a, about).catch(() => null);
    if (item) return { title: item.title.slice(0, 200), about, ...admins };
  }
  return { title: REPORT_LABEL[kind], ...admins };
}
async function report(
  a: Actor,
  v: { kind: ReportKind; about?: string; text: string; rid: string },
  now: number,
) {
  const c = await reportContext(a, v.kind, v.about);
  const { title, about, ...route } = c;
  return openThread(a, v.rid, v.text, now, async () => ({
    course: '',
    courseTitle: REPORT_LABEL[v.kind],
    lesson: '',
    lessonTitle: title,
    topic: 0,
    kind: v.kind,
    ...(about ? { about } : {}),
    ...route,
  }));
}

async function ask(
  a: Actor,
  v: { lesson: string; slide?: number; text: string; rid: string },
  now: number,
): Promise<{ item: AskThread; created?: boolean }> {
  check(
    !isStaff(a),
    403,
    'Savolni qatnashchi yuboradi — xodimlar «Savollar» bo‘limida javob beradi.',
  );
  return openThread(a, v.rid, v.text, now, async () => {
    const { lesson, course } = await lessonContext(a, v.lesson);
    const slide =
      typeof v.slide === 'number' && (!lesson.slideCount || v.slide < lesson.slideCount)
        ? v.slide
        : undefined;
    return {
      course: course.id,
      courseTitle: course.title.slice(0, 160),
      lesson: lesson.id,
      lessonTitle: lesson.title.slice(0, 200),
      topic: (lesson.order ?? 0) + 1,
      ...(slide !== undefined ? { slide } : {}),
      ...(await routeFor(a, course)),
    };
  });
}

/** Yangi murojaat ochish — bitta qoralama kaliti (rid) uchun aniq bitta yozuv. */
type Context = Pick<
  Stored,
  | 'course'
  | 'courseTitle'
  | 'lesson'
  | 'lessonTitle'
  | 'topic'
  | 'slide'
  | 'kind'
  | 'about'
  | 'to'
  | 'toName'
  | 'route'
>;
async function openThread(
  a: Actor,
  rid: string,
  body: string,
  now: number,
  context: () => Promise<Context>,
): Promise<{ item: AskThread; created?: boolean }> {
  const uk = keyOf(a.id);
  const id = askId(uk, rid);
  // qayta yuborish: murojaat allaqachon bor — o'shani qaytaramiz (ikkinchisi ochilmaydi)
  const before = await siteGet<Stored>(pathOf(uk, id));
  if (valid(before)) return { item: thread(a, uk, id, before) };
  const ctx = await context();
  const mine = (await siteGet<Record<string, Stored>>('lessonQ/' + uk)) || {};
  const list = Object.entries(mine).filter(([k, s]) => QID.test(k) && valid(s));
  check(
    list.filter(([, s]) => s.at > now - DAY).length < PER_DAY,
    429,
    'Bugun juda ko‘p savol yubordingiz — ertaga yana yozing yoki ochiq savolingizni davom ettiring.',
  );
  const record: Stored = {
    uid: a.id,
    name: (a.name || 'Qatnashchi').slice(0, 120),
    group: (a.classId || '').slice(0, 60),
    ...ctx,
    status: 'sent',
    at: now,
    upd: now,
    msgs: [{ by: 's', n: (a.name || 'Qatnashchi').slice(0, 80), x: body, at: now, k: rid }],
    su: 0,
    tu: 1,
    rid,
  };
  const got = { state: null as Stored | null, created: false };
  await siteTransaction<Stored>(pathOf(uk, id), (cur) => {
    got.created = false;
    if (valid(cur)) {
      got.state = cur;
      return cur;
    }
    got.state = record;
    got.created = true;
    return record;
  });
  const state = got.state!;
  if (got.created) {
    const patch: Record<string, unknown> = {
      [`lessonQWait/${boxOf(state.to)}/${waitKey(uk, id)}`]: now,
    };
    // eng eski yopilgan murojaatlar o'chiriladi (bitta foydalanuvchida ko'pi bilan KEPT_MAX ta)
    const extra = list.length + 1 - KEPT_MAX;
    if (extra > 0)
      for (const [k] of list
        .filter(([, s]) => s.status === 'closed')
        .sort(([, x], [, y]) => x.upd - y.upd)
        .slice(0, extra))
        Object.assign(patch, { [pathOf(uk, k)]: null, [notePath(uk, k)]: null });
    await siteUpdate(patch).catch(() => {});
    await notifyStaff(state, refOf(uk, id));
  }
  return { item: thread(a, uk, id, state), ...(got.created ? { created: true } : {}) };
}

/** Hisob o'chirilganda: murojaatlar va javob kutish yozuvlari. */
export async function forgetLessonQuestions(key: string) {
  const patch: Record<string, unknown> = {
    ['lessonQ/' + key]: null,
    ['lessonQNote/' + key]: null,
  };
  const wait = (await siteGet<Record<string, Record<string, number>>>('lessonQWait')) || {};
  for (const [box, items] of Object.entries(wait))
    for (const k of Object.keys(items || {}))
      if (k.startsWith(key + '~')) patch[`lessonQWait/${box}/${k}`] = null;
  return patch;
}
