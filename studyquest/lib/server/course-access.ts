import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import {
  COURSE_RECEIPT_MAX,
  type CourseEntry,
  type CourseGrant,
  type CourseRequest,
  type CourseRow,
  type CourseRule,
  type CourseShop,
  type Joins,
  type PaidCourseState,
} from '../course-access';
import { course as mainCourse, extraCourses } from '../seed';
import { isStaffRole } from '../unistay/permissions';
import { administrator, ApiError, check } from './auth';
import { authAdmin, demo, repository } from './repository';
import { imageType, siteGet, siteTransaction, siteUpdate } from './site-content';
import { query } from './unistay/db';
import { standalone } from './unistay/mode';
import { allGroups, chooseGroup, joinedIds, joinedIn, joinsOf } from './unistay/course-groups';
import { moduleOff } from './admin/gate';
import { courseExtras, madeOn, waitingCourses } from './unistay/course-made';
// Asosiy kurs: tasdiqlangan guruhli hisoblar, xodimlar va administrator ruxsat berganlar.
export const COURSE_LOCKED =
  'Kurs guruhi biriktirilgan qatnashchilar uchun ochiq. Kirish uchun administratordan ruxsat so‘rang.';
// Mustaqil rejim: kurs ichida hali guruh yoki «Guruhim yo'q» tanlanmagan.
export const COURSE_JOIN_FIRST =
  'Avval «Tadbirkorlik asoslari» kursida guruhingizni tanlang yoki «Guruhim yo‘q» ni bosing.';
/** Boshqa kurslarda (mustaqil rejim): darsdan oldin shu kurs ichidagi tanlov. */
export const COURSE_CHOICE_FIRST =
  'Avval shu kursda guruhingizni tanlang yoki «Guruhim yo‘q» ni bosing.';
const COURSE_ARCHIVED = 'Bu kurs arxivga olingan: yangi o‘quvchi qabul qilinmaydi.';
const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);

/** Guruh so‘rov matnidan emas, tizim tasdiqlagan talaba hisobidan olinadi. */
export function groupedStudent(a: Partial<Pick<Actor, 'classId' | 'learnerType'>>) {
  const group = typeof a.classId === 'string' ? a.classId.trim().toLowerCase() : '';
  return a.learnerType === 'university' && !!group && group !== 'mustaqil';
}

/* ---------- 💳 pullik kurslar (masalan, restoran kursi) ----------
   Kurs hammaga ko'rinadi, darslarini faqat ADMINISTRATOR va u ruxsat bergan foydalanuvchilar ochadi (o'qituvchi ham
   ruxsat bilan). Har kursning yozuvlari alohida:
     site/courseAccess_<kurs>/<foydalanuvchi>   — eski ruxsatlar;
     site/courseRequests_<kurs>/<foydalanuvchi> — so‘rov, to‘lov tarixi va yangi ruxsat;
     site/courseShop/<kurs> = {price, how}      — narx va to'lov yo'riqnomasi (talabaga ko'rsatiladi).
   🐘 Mustaqil rejimda har kurs (asosiy fan ham) pullik yoki bepul bo'lishini administrator o'zi belgilaydi —
   «Kurslar va narxlar» (Sayt boshqaruvi): courseShop/<kurs> = {price, how, paid, groups}. groups — kurs bepul
   ochilgan guruhlar. Belgilanmagan kurs o'zining asl holatida (lib/seed.ts). Hamma kirish bitta qoidadan o'tadi:
   courseEntry (asosiy fan) va paidEntry (qolganlari). */
export const MAIN_COURSE = mainCourse.id; // = MAIN_COURSE_ID (lib/course-access.ts)
export const PAID_LOCKED =
  'Bu kurs pullik: darslarni faqat administrator ruxsat bergan qatnashchilar ochadi.';
export const paidCourse = (id?: string) => extraCourses.find((c) => c.id === id && c.paid);
/** Kurs bo'yicha yozuvlar joyi: asosiy fan — avvalgi yo'llar, boshqa kurs — o'z yo'llari. */
function where(course?: string) {
  if (!course || course === MAIN_COURSE)
    return {
      course: MAIN_COURSE,
      grants: 'courseAccess',
      requests: 'courseRequests',
      other: false,
    };
  check(
    standalone() ? /^[A-Za-z0-9_-]{1,40}$/.test(course) : paidCourse(course),
    404,
    'Kurs topilmadi',
  );
  return {
    course,
    grants: 'courseAccess_' + course,
    requests: 'courseRequests_' + course,
    other: true,
  };
}
/** Saytdagi hamma kurslar: asosiy fan, qo'shimcha fanlar va bazada yaratilganlari (yangisi o'zi qo'shiladi).
    waiting — administrator sozlamalari uchun: tasdiqlangan, hali nashr qilinmagan kurs ham (narxi va ulushi nashrdan
    oldin qo'yilsin). Foydalanuvchi ro'yxatlariga bunday kurs qo'shilmaydi. */
export async function courseCatalog(
  waiting = false,
): Promise<{ id: string; title: string; closed: boolean }[]> {
  if (!standalone()) return accessCourses.map((c) => ({ ...c, closed: false }));
  const own = (await (await repository()).list('courses')) as {
    id: string;
    title: string;
    published?: boolean;
    archived?: boolean;
    made?: boolean;
  }[];
  const all = [
    { id: MAIN_COURSE, title: mainCourse.title, closed: false },
    ...extraCourses.map((c) => ({ id: c.id, title: c.title, closed: !!c.closed })),
    // o'qituvchi kurslari ham shu yerga o'zi tushadi (bo'lim o'chiq bo'lsa — ko'rinmaydi)
    ...own
      .filter((c) => !c.made || madeOn())
      .map((c) => ({ id: c.id, title: c.title, closed: !c.published || !!c.archived })),
    ...(waiting ? (await waitingCourses()).map((c) => ({ ...c, closed: true })) : []),
  ];
  return all.filter((c, i) => all.findIndex((x) => x.id === c.id) === i);
}
async function known(course?: string, admin = false) {
  const w = where(course);
  if (standalone())
    check(
      (await courseCatalog(admin)).some((c) => c.id === w.course),
      404,
      'Kurs topilmadi',
    );
  return w;
}
type CourseTable = ReturnType<typeof where>;
type CoursePaymentRequest = CourseRequest & { payment: NonNullable<CourseRequest['payment']> };
type ReviewedCoursePayment = CoursePaymentRequest & {
  status: 'approved' | 'rejected';
  decidedAt: number;
};
type Admission = {
  request?: CourseRequest;
  grant?: CourseGrant;
  reviews?: Record<string, ReviewedCoursePayment>;
};
type StoredAdmission = Admission | CourseRequest;

// Eski so‘rovlar bitta yozuv edi. Yangi yozuvda qaror va ruxsat birga o‘zgaradi.
function admission(raw?: StoredAdmission | null): Admission {
  return raw && 'uid' in raw ? { request: raw } : raw || {};
}
const admissionPath = (w: CourseTable, uid: string) => w.requests + '/' + keyOf(uid);
const accepted = (g: CourseGrant | null | undefined, uid: string) =>
  g?.uid === uid && g.by !== 'student';

export const accessCourses = [
  { id: MAIN_COURSE, title: mainCourse.title, paid: false },
  ...extraCourses.filter((c) => c.paid).map((c) => ({ id: c.id, title: c.title, paid: true })),
];
const receiptPath = (course: string, uid: string, id: string) =>
  'courseReceipts/' + course + '/' + keyOf(uid) + '/' + id;
const hasPayment = (r: CourseRequest | undefined | null): r is CoursePaymentRequest =>
  !!r?.uid && typeof r.at === 'number' && !!r.payment?.id;

function requestEntry(state: Admission, uid: string): CourseEntry {
  if (accepted(state.grant, uid)) return { ok: true, via: 'grant' };
  const { request } = state;
  if (request?.uid !== uid) {
    const last = Object.values(state.reviews || {}).reduce<ReviewedCoursePayment | null>(
      (latest, review) => (!latest || review.decidedAt > latest.decidedAt ? review : latest),
      null,
    );
    return {
      ok: false,
      pending: null,
      ...(last?.status === 'rejected' ? { receiptRejected: true } : {}),
    };
  }
  return {
    ok: false,
    pending: Number(request.at) || null,
    ...(request.group ? { group: request.group } : {}),
    ...(hasPayment(request) ? { receiptSubmitted: true } : {}),
  };
}

async function accessEntry(a: Actor, w: CourseTable): Promise<CourseEntry> {
  const ids = a.uid && a.uid !== a.id ? [a.id, a.uid] : [a.id];
  const records = await Promise.all(
    ids.map(async (uid) => {
      const [legacyGrant, raw] = await Promise.all([
        siteGet<CourseGrant>(w.grants + '/' + keyOf(uid)),
        siteGet<StoredAdmission>(admissionPath(w, uid)),
      ]);
      return { granted: accepted(legacyGrant, uid), entry: requestEntry(admission(raw), uid) };
    }),
  );
  if (records.some((r) => r.granted || r.entry.ok)) return { ok: true, via: 'grant' };
  // 💳 15: umumiy hisobdagi to'langan xarid. Modul o'chirilsa ham sotib olingan kurs yopilmaydi
  if (standalone() && (await boughtBy(w.course, a.id))) return { ok: true, via: 'grant' };
  return records[0].entry;
}

/** Shu kursning faol xaridlari (kirish huquqi bor): bitta odam yoki hamma egalari. */
const boughtBy = async (course: string, uid: string) =>
  (
    await query(
      `select 1 from purchases where user_id = $1 and kind = 'course' and product = $2 and access limit 1`,
      [uid, course],
    )
  ).length > 0;
const buyersOf = async (course: string) =>
  new Set(
    (
      await query<{ user_id: string }>(
        `select user_id from purchases where kind = 'course' and product = $1 and access`,
        [course],
      )
    ).map((r) => r.user_id),
  );

type StoredShop = Partial<CourseShop> & { paid?: unknown; groups?: unknown };
const shopMem = globalThis as {
  __sqCourseRules?: { v: Record<string, StoredShop>; at: number };
};
function normalizeShop(raw: Partial<CourseShop> | null | undefined): CourseShop {
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  return { price: s(raw?.price, 80), how: s(raw?.how, 600) };
}
function ruleOf(course: string, raw?: StoredShop | null): CourseRule {
  const own = standalone();
  return {
    ...normalizeShop(raw),
    paid: own && typeof raw?.paid === 'boolean' ? raw.paid : !!paidCourse(course),
    groups:
      own && Array.isArray(raw?.groups)
        ? raw.groups.filter((g): g is string => typeof g === 'string')
        : [],
  };
}
/** Hamma kurs qoidalari (30 soniya xotirada; administrator o'zgartirsa — darhol yangilanadi). */
async function shops(): Promise<Record<string, StoredShop>> {
  const c = shopMem.__sqCourseRules;
  if (c && Date.now() - c.at < 30000) return c.v;
  try {
    const v = (await siteGet<Record<string, StoredShop>>('courseShop')) || {};
    shopMem.__sqCourseRules = { v, at: Date.now() };
    return v;
  } catch (e) {
    if (c) return c.v;
    // mustaqil rejim: qoida o'qilmasa kurs «bepul» deb ochilib ketmasin
    if (standalone()) throw e;
    return {};
  }
}
export const courseRule = async (course: string) => ruleOf(course, (await shops())[course]);
export async function courseShop(course: string): Promise<CourseShop> {
  const { price, how } = await courseRule(course);
  return { price, how };
}
/** Kurs hozir pullikmi. */
export const coursePaid = async (course: string) => (await courseRule(course)).paid;
/** Brauzerga boradigan kurslar ro'yxati: «pullik» belgisi administrator qarori bo'yicha. */
export async function withPrices<T extends { courses?: unknown }>(state: T): Promise<T> {
  if (!standalone() || !Array.isArray(state.courses)) return state;
  const [all, extras] = await Promise.all([
    shops(),
    // muallif ismi va baho — kartadagi bezak: o'qilmasa ham kurslar ro'yxati chiqadi
    courseExtras().catch(() => ({}) as Awaited<ReturnType<typeof courseExtras>>),
  ]);
  const lessons = (state as { lessons?: { courseId: string; trial?: boolean }[] }).lessons;
  // 🎁 «Bepul» belgisi faqat pullik kursda va bo'lim yoqilganda (server ham faqat shunda ochadi)
  const trials = !moduleOff('trial-lessons');
  return {
    ...state,
    courses: (state.courses as { id: string; paid?: boolean; made?: boolean }[]).map(
      ({ paid, ...raw }) => {
        void paid;
        const c = raw.made ? { ...raw, ...extras[raw.id] } : raw;
        return ruleOf(c.id, all[c.id]).paid ? { ...c, paid: true } : c;
      },
    ),
    ...(lessons
      ? {
          lessons: lessons.map((l) =>
            l.trial && !(trials && ruleOf(l.courseId, all[l.courseId]).paid)
              ? { ...l, trial: undefined }
              : l,
          ),
        }
      : {}),
  };
}

type Listed = { id: string; ownerId?: string; made?: boolean; archived?: boolean };
/** 📚 O'qituvchi kurslari ro'yxatda: bo'lim o'chiq bo'lsa — umuman yo'q; arxivdagisi — faqat o'quvchisi, xaridori,
 *  muallifi va administratorga. Muallifning ichki id si boshqalarga yuborilmaydi. */
export function visibleCourses<T extends Listed>(
  list: T[],
  a?: Pick<Actor, 'id' | 'role'> | null,
  mine: { joins?: Joins; paid?: Record<string, PaidCourseState> } = {},
): T[] {
  return list.flatMap((c) => {
    if (!c.made) return [c];
    if (!madeOn()) return [];
    const own = a?.role === 'admin' || (!!a && c.ownerId === a.id);
    if (c.archived && !own) {
      const state = mine.paid?.[c.id];
      if (state ? !state.ok : mine.joins?.courses[c.id] === undefined) return [];
    }
    return [{ ...c, extra: true, ownerId: own ? c.ownerId : undefined }];
  });
}
/** Holatdagi kurslar bilan birga ularning mavzu, dars va testlari ham saralanadi. */
export function withVisible<T extends object>(
  state: T,
  a?: Pick<Actor, 'id' | 'role'> | null,
  mine?: { joins?: Joins; paid?: Record<string, PaidCourseState> },
): T {
  if (!standalone()) return state;
  const s = state as {
    courses: Listed[];
    modules?: { courseId: string }[];
    lessons?: { id: string; courseId: string }[];
    quizzes?: { lessonId: string }[];
  };
  const courses = visibleCourses(s.courses, a, mine);
  const ids = new Set(courses.map((c) => c.id));
  const lessons = s.lessons?.filter((l) => ids.has(l.courseId));
  const known = new Set(lessons?.map((l) => l.id));
  return {
    ...state,
    courses,
    ...(s.modules ? { modules: s.modules.filter((m) => ids.has(m.courseId)) } : {}),
    ...(lessons ? { lessons } : {}),
    ...(s.quizzes ? { quizzes: s.quizzes.filter((q) => known.has(q.lessonId)) } : {}),
  };
}

const sameGroup = (g: string) => g.trim().toLowerCase();
/** Kurs shu odamning (tasdiqlangan) guruhiga bepul ochilganmi. */
const freeGroup = (
  a: Partial<Pick<Actor, 'classId' | 'learnerType'>>,
  rule: Pick<CourseRule, 'groups'>,
) =>
  groupedStudent(a) && rule.groups.some((g) => sameGroup(g) === sameGroup(String(a.classId || '')));
async function paidGate(a: Actor, w: CourseTable, rule: CourseRule): Promise<CourseEntry> {
  if (freeGroup(a, rule)) return { ok: true, via: 'student', paid: true };
  const entry = await accessEntry(a, w);
  return standalone() ? { ...entry, paid: true } : entry;
}
/** Foydalanuvchi asosiy bo'lmagan kursga kira oladimi: administrator — doim; pullik kursga qolganlar — faqat
 *  ruxsat bilan. Mustaqil rejimda bepul kurs ham kurs ichidagi tanlovdan (guruh yoki «Guruhim yo'q») keyin ochiladi,
 *  o'qituvchi o'z kursini doim ochadi. */
export async function paidEntry(a: Actor, course: string): Promise<CourseEntry> {
  if (a.role === 'admin') return { ok: true, via: 'staff' };
  const rule = await courseRule(course);
  if (!standalone())
    return rule.paid ? paidGate(a, where(course), rule) : { ok: true, via: 'grant' };
  const [doc, joins] = await Promise.all([courseDoc(course), joinsOf(a.id)]);
  if (doc && doc.ownerId === a.id) return { ok: true, via: 'staff' };
  const joined = joinedIn(joins, course);
  if (rule.paid) {
    const entry = await paidGate(a, where(course), rule);
    return { ...entry, ...(joined?.group ? { group: joined.group } : {}) };
  }
  // katalogdagi qo'shimcha fan xodimga ochiq; boshqa o'qituvchining kursi — hammaga bo'lgani kabi, yozilgach
  if (a.role !== 'student' && !doc) return { ok: true, via: 'grant' };
  if (joined) return joined;
  // administrator alohida ruxsat bergan yoki sotib olgan (kurs keyin bepul bo'lgan) odam qayta tanlamaydi
  const granted = await accessEntry(a, where(course));
  return granted.ok ? granted : { ok: false, pending: null, join: true };
}
type CourseDoc = { ownerId?: string; published?: boolean; archived?: boolean; made?: boolean };
/** Bazada yaratilgan kurs yozuvi (katalogdagi qo'shimcha fan bazada yo'q). O'qituvchi kurslari bo'limi o'chiq
 *  bo'lsa, ularning darslari ham ochilmaydi. */
async function courseDoc(course: string): Promise<CourseDoc | null> {
  if (course === MAIN_COURSE || extraCourses.some((c) => c.id === course)) return null;
  const doc = (await (await repository()).get('courses', course)) as CourseDoc | null;
  check(doc && (!doc.made || madeOn()), 404, 'Kurs topilmadi');
  return doc;
}
/** Kurs ichidagi tanlov: guruh, '' — «Guruhim yo'q» (/api/course-group). Kurs mavjud va ochiq bo'lishi kerak;
 *  pullik kursda tanlov darslarni ochmaydi — faqat guruh so'rovi yuboriladi. */
export async function joinCourse(a: Actor, group: string, course = MAIN_COURSE) {
  const w = await known(course);
  const extra = extraCourses.find((c) => c.id === w.course);
  check(!extra?.closed, 404, 'Kurs topilmadi');
  const doc = await courseDoc(w.course);
  check(!doc || doc.published, 404, 'Kurs topilmadi');
  if (doc?.archived) check((await paidEntry(a, w.course)).ok, 409, COURSE_ARCHIVED);
  await chooseGroup(a, group, w.course);
  return w.course === MAIN_COURSE ? courseEntry(a) : paidEntry(a, w.course);
}
/** Darsdan oldin kirish tekshiriladigan kursmi: pullik kurs, mustaqil rejimda — har qanday kurs. */
export const gatedCourse = async (course: string) => standalone() || (await coursePaid(course));
/** Barcha pullik kurslar bo'yicha holat va narx (mehmonga — faqat narx, «kira olmaydi»). */
export async function paidView(a?: Actor): Promise<Record<string, PaidCourseState>> {
  const all = await shops();
  const ids = standalone()
    ? (await courseCatalog()).map((c) => c.id)
    : extraCourses.filter((c) => c.paid).map((c) => c.id);
  const rows = await Promise.all(
    ids
      .map((id) => [id, ruleOf(id, all[id])] as const)
      .filter(([, rule]) => rule.paid)
      .map(async ([id, { price, how, groups }]) => {
        const entry: CourseEntry = !a
          ? { ok: false, pending: null }
          : id === MAIN_COURSE
            ? await courseEntry(a)
            : await paidEntry(a, id);
        return [id, { ...entry, price, how, ...(groups.length ? { groups } : {}) }] as const;
      }),
  );
  return Object.fromEntries(rows);
}
/** Server tekshiruvi: pullik kurs darsi ochilishidan oldin. */
export async function requirePaidCourse(a: Actor, course: string) {
  const entry = await paidEntry(a, course);
  if (entry.ok) return;
  if (entry.join) throw new ApiError(403, COURSE_CHOICE_FIRST, 'COURSE_JOIN');
  // Tejamkor (readOnly) so'rovda Firestore'dagi administrator roli ko'rinmaydi — rad etishdan oldin bir marta tekshiriladi
  const stored = await repository()
    .then((r) => r.get('users', a.id))
    .catch(() => null);
  if (stored?.role === 'admin') return;
  throw new ApiError(403, PAID_LOCKED);
}

type Member = Pick<Actor, 'id'> & Partial<Pick<Actor, 'classId' | 'learnerType'>>;
/** Kursga kira oladigan talabalar — butun ro'yxat uchun bitta o'qish bilan (e'lon auditoriyasi). */
export async function courseMembers(id: string) {
  if (standalone()) {
    const [rule, w] = [await courseRule(id), where(id)];
    const [grants, raw, joined, buyers] = await Promise.all([
      siteGet<Record<string, CourseGrant>>(w.grants),
      siteGet<Record<string, StoredAdmission>>(w.requests),
      rule.paid ? null : joinedIds(id),
      buyersOf(id),
    ]);
    // pullik kursda guruh tanlovining o'zi a'zolik emas — darslarga kira oladiganlar
    return (p: Member) =>
      (rule.paid ? freeGroup(p, rule) : !!joined?.has(p.id)) ||
      buyers.has(p.id) ||
      accepted(grants?.[keyOf(p.id)], p.id) ||
      accepted(admission(raw?.[keyOf(p.id)]).grant, p.id);
  }
  const extra = extraCourses.find((c) => c.id === id);
  if (id !== MAIN_COURSE && !extra) {
    const joined = (await (await repository()).find('enrollments', 'courseId', id)) as {
      userId?: string;
    }[];
    const ids = new Set(joined.map((x) => x.userId));
    return (p: Member) => ids.has(p.id);
  }
  const rule = await courseRule(id);
  if (extra && !rule.paid) return () => !extra.closed;
  const w = where(id);
  const open = !w.other && !rule.paid; // bepul asosiy fan
  const [grants, raw] = await Promise.all([
    siteGet<Record<string, CourseGrant>>(w.grants),
    siteGet<Record<string, StoredAdmission>>(w.requests),
  ]);
  return (p: Member) =>
    (open ? groupedStudent(p) : freeGroup(p, rule)) ||
    accepted(grants?.[keyOf(p.id)], p.id) ||
    accepted(admission(raw?.[keyOf(p.id)]).grant, p.id);
}
/** Shu kurs materiallarini ochishi mumkinmi — darslar bilan bir xil qoida. */
export async function courseOpen(a: Actor, id: string): Promise<boolean> {
  if (a.role === 'admin') return true;
  try {
    if (id === MAIN_COURSE) return !!(await requireCourse(a));
    if (standalone()) {
      if (extraCourses.find((c) => c.id === id)?.closed && !isStaffRole(String(a.role)))
        return false;
      return (await paidEntry(a, id)).ok;
    }
    const extra = extraCourses.find((c) => c.id === id);
    if (await coursePaid(id)) return await requirePaidCourse(a, id).then(() => true);
    if (extra) return !extra.closed || isStaffRole(String(a.role));
    const repo = await repository();
    if (await repo.get('enrollments', a.id + '_' + id)) return true;
    const c = (await repo.get('courses', id)) as { ownerId?: string } | null;
    return !!c && c.ownerId === a.id;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 403 || e.status === 404)) return false;
    throw e;
  }
}

/** courseOpen — butun ro'yxat uchun (qidiruv): qoida o'sha, lekin har kursga alohida emas, bitta o'qish bilan. */
export async function openCourses(
  a: Actor,
  list: { id: string; ownerId?: string }[],
): Promise<Set<string>> {
  if (a.role === 'admin') return new Set(list.map((c) => c.id));
  const [paid, main, mine] = await Promise.all([
    paidView(a),
    list.some((c) => c.id === MAIN_COURSE) ? courseEntry(a) : null,
    standalone()
      ? joinsOf(a.id).then((j) => new Set(Object.keys(j.courses)))
      : (await repository())
          .find('enrollments', 'userId', a.id)
          .then((rows) => new Set(rows.map((x) => x.courseId as string))),
  ]);
  return new Set(
    list
      .filter((c) => {
        if (c.id === MAIN_COURSE) return !!main?.ok;
        if (paid[c.id]) return paid[c.id].ok;
        const extra = extraCourses.find((x) => x.id === c.id);
        if (standalone())
          return extra
            ? isStaffRole(String(a.role)) || (!extra.closed && mine.has(c.id))
            : mine.has(c.id) || c.ownerId === a.id;
        if (extra) return !extra.closed || isStaffRole(String(a.role));
        return mine.has(c.id) || c.ownerId === a.id;
      })
      .map((c) => c.id),
  );
}

export async function courseEntry(a: Actor): Promise<CourseEntry> {
  if (a.role !== 'student') return { ok: true, via: 'staff' };
  if (standalone()) {
    const [rule, joins] = await Promise.all([courseRule(MAIN_COURSE), joinsOf(a.id)]);
    const joined = joinedIn(joins);
    // 💳 administrator kursni pullik qilgan: ruxsat berilgan odamlar va bepul guruhlar kiradi
    if (rule.paid)
      return {
        ...(await paidGate(a, where(), rule)),
        ...(joined?.group ? { group: joined.group } : {}),
      };
    // 🐘 kurs ichida guruh tanlagan yoki «Guruhim yo'q» degan foydalanuvchiga darslar ochiq
    if (joined)
      return joins.courses[MAIN_COURSE] && groupedStudent(a)
        ? { ok: true, via: 'student' }
        : joined;
    const granted = await accessEntry(a, where());
    return granted.ok ? granted : { ok: false, pending: null, join: true };
  }
  if (groupedStudent(a)) return { ok: true, via: 'student' };
  return accessEntry(a, where());
}
/** Brauzerga: qaysi kurslarga yozilgan va kutayotgan guruh so'rovi (faqat o'ziniki). */
export const myJoins = async (a?: Actor) =>
  standalone() && a?.role === 'student' ? joinsOf(a.id) : undefined;

/** Read-only auth includes legacy groups. Other group assignments and staff roles are stored in Firestore. */
export async function requireCourse(a: Actor): Promise<Actor> {
  const entry = await courseEntry(a);
  if (entry.ok) return a;
  if (standalone()) throw new ApiError(403, entry.paid ? PAID_LOCKED : COURSE_JOIN_FIRST);
  const stored = await repository()
    .then((r) => r.get('users', a.id))
    .catch(() => null);
  if (stored && !stored.blocked) {
    if (stored.role === 'teacher' || stored.role === 'admin') return { ...a, role: stored.role };
    const group = { classId: stored.classId, learnerType: stored.learnerType };
    const fresh = { ...a, ...group };
    if (!a.id.startsWith('legacy_') && groupedStudent(group))
      if (!entry.paid || (await courseEntry(fresh)).ok) return fresh;
  }
  throw new ApiError(403, entry.paid ? PAID_LOCKED : COURSE_LOCKED);
}

const MAX_REQUESTS = 1000;
async function checkRequestSpace(w: CourseTable, key: string) {
  const all = (await siteGet<Record<string, StoredAdmission>>(w.requests)) || {};
  check(
    !!admission(all[key]).request ||
      Object.values(all).filter((r) => admission(r).request).length < MAX_REQUESTS,
    429,
    'So‘rovlar juda ko‘p. Birozdan keyin urinib ko‘ring yoki administratorga yozing.',
  );
}
function requestRecord(a: Actor, at: number): CourseRequest {
  return {
    uid: a.id,
    name: (a.name || 'Foydalanuvchi').slice(0, 120),
    ...(a.email ? { email: a.email.slice(0, 120) } : {}),
    at,
  };
}
/** Foydalanuvchi: «Kursga ruxsat so'rash» (administrator «Sayt boshqaruvi → 🔑 Kursga ruxsat»da ko'radi). */
export async function requestCourseAccess(a: Actor, raw: unknown, now = Date.now()) {
  const v = z
    .object({
      note: z.string().trim().max(300).optional(),
      course: z.string().max(40).optional(),
      // 🎓 «Talabaman» — guruh (masalan, AP-223)
      group: z
        .string()
        .trim()
        .regex(
          /^[\p{L}\p{N}][\p{L}\p{N} ._/-]{1,39}$/u,
          'Guruh nomini to‘g‘ri yozing (masalan, AP-223).',
        )
        .optional(),
    })
    .strict()
    .parse(raw ?? {});
  const w = await known(v.course);
  check(!v.group || !w.other, 400, 'Guruh bilan faqat asosiy kursga yoziladi.');
  const entry = w.other ? await paidEntry(a, w.course) : await courseEntry(a);
  if (entry.ok || entry.receiptSubmitted) return entry;
  const key = keyOf(a.id);
  await checkRequestSpace(w, key);
  const rec: CourseRequest = {
    ...requestRecord(a, now),
    ...(v.group ? { group: v.group } : {}),
    ...(v.note ? { note: v.note } : {}),
  };
  const saved = await siteTransaction<StoredAdmission>(admissionPath(w, a.id), (raw) => {
    const current = admission(raw);
    if (accepted(current.grant, a.id) || hasPayment(current.request)) return current;
    return { ...current, request: rec };
  });
  return requestEntry(admission(saved), a.id);
}
export async function cancelCourseRequest(a: Actor, course?: string) {
  const saved = await siteTransaction<StoredAdmission>(
    admissionPath(where(course), a.id),
    (raw) => {
      const { request, ...state } = admission(raw);
      if (hasPayment(request)) return { ...state, request };
      return state.grant || state.reviews ? state : null;
    },
  );
  return requestEntry(admission(saved), a.id);
}

const coursePaymentInput = z.object({
  course: z.string().min(1).max(40),
  note: z.string().trim().max(300),
});
/** Chek shaxsiy yo‘lda saqlanadi. So‘rovga faqat chek kaliti va yuborish paytidagi narx yoziladi. */
export async function submitCoursePayment(
  a: Actor,
  raw: unknown,
  bytes: Buffer,
  now = Date.now(),
): Promise<CourseEntry> {
  const { course, note } = coursePaymentInput.parse(raw);
  const w = await known(course);
  check(
    bytes.length > 0 && bytes.length <= COURSE_RECEIPT_MAX,
    413,
    'Chek rasmi 1 MB gacha bo‘lsin.',
  );
  const type = imageType(bytes);
  check(type && type !== 'image/gif', 400, 'Chek uchun PNG, JPG yoki WEBP rasm yuklang.');
  const [shop, entry] = await Promise.all([
    courseShop(w.course),
    w.other ? paidEntry(a, w.course) : courseEntry(a),
  ]);
  if (entry.ok || entry.receiptSubmitted) return entry;
  check(shop.price || shop.how, 409, 'Kurs uchun to‘lov yo‘riqnomasi sozlanmagan.');
  const key = keyOf(a.id);
  await checkRequestSpace(w, key);
  const id = randomUUID().replace(/-/g, '');
  const receipt = receiptPath(w.course, a.id, id);
  const rec: CoursePaymentRequest = {
    ...requestRecord(a, now),
    ...(note ? { note } : {}),
    payment: { id, price: shop.price },
  };
  await siteUpdate({ [receipt]: { t: type, d: bytes.toString('base64') } });
  const saved = await siteTransaction<StoredAdmission>(admissionPath(w, a.id), (raw) => {
    const current = admission(raw);
    const previous = current.request?.uid === a.id ? current.request : null;
    if (accepted(current.grant, a.id) || hasPayment(previous)) return current;
    return {
      ...current,
      request: {
        ...rec,
        ...(!note && previous?.note ? { note: previous.note } : {}),
        ...(previous?.group ? { group: previous.group } : {}),
      },
    };
  });
  const state = admission(saved);
  if (state.request?.payment?.id !== id) await siteUpdate({ [receipt]: null });
  return requestEntry(state, a.id);
}

export async function courseReceipt(a: Actor, course: string, uid: string, id: string) {
  administrator(a);
  const w = where(course);
  check(/^[A-Za-z0-9_-]{1,140}$/.test(uid) && /^[a-f0-9]{32}$/.test(id), 400, 'Chek topilmadi.');
  const r = await siteGet<{ t: string; d: string }>(receiptPath(w.course, uid, id));
  check(r?.d && r.t, 404, 'Chek topilmadi.');
  return { type: r!.t, bytes: Buffer.from(r!.d, 'base64') };
}

export async function listCoursePayments(a: Actor) {
  administrator(a);
  const groups = await Promise.all(
    accessCourses.map(async ({ id: course, title }) => {
      const raw = await siteGet<Record<string, StoredAdmission>>(where(course).requests);
      return Object.values(raw || {}).flatMap((record) => {
        const { request, reviews } = admission(record);
        const pending = hasPayment(request) ? [{ ...request, status: 'pending' as const }] : [];
        const reviewed = Object.values(reviews || {}).filter(hasPayment);
        return [...pending, ...reviewed].map((r) => ({ ...r, course, title }));
      });
    }),
  );
  return groups.flat();
}

/* ---------- 🛠 administrator bo'limi ---------- */
export async function courseAccessAdmin(a: Actor, course?: string) {
  administrator(a);
  const w = await known(course, true);
  const [grants, raw, rule] = await Promise.all([
    siteGet<Record<string, CourseGrant>>(w.grants),
    siteGet<Record<string, StoredAdmission>>(w.requests),
    courseRule(w.course),
  ]);
  const shop: CourseShop = { price: rule.price, how: rule.how };
  const allGrants = { ...grants };
  const requests = Object.entries(raw || {}).map(([key, record]) => {
    const state = admission(record);
    if (state.grant) allGrants[key] = state.grant;
    return state.request;
  });
  const valid = <T extends { uid?: unknown; at?: unknown }>(x: T | null | undefined): x is T =>
    !!x && typeof x.uid === 'string' && typeof x.at === 'number';
  return {
    course: w.course,
    paid: standalone() ? rule.paid : w.other,
    courses: accessCourses,
    shop,
    /** 🐘 bepul guruhlar */
    groups: rule.groups,
    grants: Object.values(allGrants)
      .filter((g) => valid(g) && g.by !== 'student')
      .sort((x, y) => y.at - x.at),
    requests: requests.filter(valid).sort((x, y) => x.at - y.at),
    email: !demo(),
  };
}
export type CourseAccessAdminView = Awaited<ReturnType<typeof courseAccessAdmin>>;

/** 🐘 «Kurslar va narxlar»: hamma kurslar bitta ro'yxatda va tanlash mumkin bo'lgan guruhlar. */
export async function courseBoard(a: Actor): Promise<{ list: CourseRow[]; groups: string[] }> {
  administrator(a);
  const [courses, groups] = await Promise.all([courseCatalog(true), allGroups()]);
  const list = await Promise.all(
    courses.map(async (c) => {
      const v = await courseAccessAdmin(a, c.id);
      return {
        ...c,
        paid: v.paid,
        price: v.shop.price,
        requests: v.requests.length,
        grants: v.grants.length,
        groups: v.groups.length,
      };
    }),
  );
  return { list, groups };
}

const uid = z.string().min(1).max(140);
const courseId = z.string().max(40).optional();
const paymentId = z
  .string()
  .regex(/^[a-f0-9]{32}$/)
  .nullable()
  .optional();
const input = z.discriminatedUnion('op', [
  z.object({ op: z.literal('approve'), uid, course: courseId, paymentId }).strict(),
  z.object({ op: z.literal('reject'), uid, course: courseId, paymentId }).strict(),
  z.object({ op: z.literal('revoke'), uid, course: courseId }).strict(),
  z
    .object({
      op: z.literal('grant'),
      course: courseId,
      email: z
        .string()
        .trim()
        .max(120)
        .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), 'Email manzil noto‘g‘ri.'),
    })
    .strict(),
  // reytingdagi (TerDU) talabaga yoki boshqa ma'lum foydalanuvchiga to'g'ridan-to'g'ri ruxsat
  z
    .object({
      op: z.literal('grantUser'),
      course: courseId,
      uid: z.string().regex(/^[A-Za-z0-9_-]{1,120}$/),
      name: z.string().trim().min(1).max(120),
    })
    .strict(),
  z
    .object({
      op: z.literal('shop'),
      course: z.string().max(40),
      price: z.string().trim().max(80),
      how: z.string().trim().max(600),
      // 🐘 mustaqil rejim: pullikmi va qaysi guruhlarga bepul
      paid: z.boolean().optional(),
      groups: z.array(z.string().min(1).max(40)).max(300).optional(),
    })
    .strict(),
]);
type FindUser = (email: string) => Promise<{ uid: string; name: string; email: string } | null>;
const findDefault: FindUser = async (email) => {
  try {
    const u = await authAdmin().getUserByEmail(email);
    return { uid: u.uid, name: u.displayName || email.split('@')[0], email: u.email || email };
  } catch {
    return null;
  }
};

/** Qaror, alohida to‘lov tarixi va darsga ruxsat birga saqlanadi. */
export async function reviewCourseRequest(
  a: Actor,
  p: { op: 'approve' | 'reject'; uid: string; course?: string; paymentId?: string | null },
  now = Date.now(),
) {
  administrator(a);
  const w = where(p.course);
  let problem = 404;
  await siteTransaction<StoredAdmission>(admissionPath(w, p.uid), (raw) => {
    const { request, ...state } = admission(raw);
    if (request?.uid !== p.uid) {
      problem = 404;
      return raw;
    }
    if (p.paymentId !== undefined && (request.payment?.id ?? null) !== p.paymentId) {
      problem = 409;
      return raw;
    }
    problem = 0;
    if (hasPayment(request)) {
      state.reviews = {
        ...state.reviews,
        [request.payment.id]: {
          ...request,
          status: p.op === 'approve' ? 'approved' : 'rejected',
          decidedAt: now,
        },
      };
    }
    if (p.op === 'approve')
      state.grant = {
        uid: request.uid,
        name: request.name,
        ...(request.email ? { email: request.email } : {}),
        ...(request.group ? { group: request.group } : {}),
        at: now,
        by: a.uid,
      };
    return state.grant || state.reviews ? state : null;
  });
  check(
    !problem,
    problem,
    problem === 409
      ? 'So‘rov yangilangan. Ro‘yxatni yangilang.'
      : 'So‘rov topilmadi yoki ko‘rib chiqilgan.',
  );
}

async function grantCourseManually(w: CourseTable, grant: CourseGrant) {
  await siteTransaction<StoredAdmission>(admissionPath(w, grant.uid), (raw) => {
    const { request, ...state } = admission(raw);
    return { ...state, grant, ...(hasPayment(request) ? { request } : {}) };
  });
}

/** Administrator: so'rovni tasdiqlash/rad etish, email bo'yicha ruxsat berish, ruxsatni olish. */
export async function manageCourseAccess(
  a: Actor,
  raw: unknown,
  now = Date.now(),
  find: FindUser = findDefault,
) {
  administrator(a);
  const p = input.parse(raw);
  const w = await known(p.course, true);
  if (p.op === 'shop') {
    let next: StoredShop = normalizeShop(p);
    if (standalone()) {
      const cur = await courseRule(w.course);
      const all = p.groups ? await allGroups() : [];
      next = {
        ...next,
        paid: p.paid ?? cur.paid,
        groups: p.groups ? [...new Set(p.groups)].filter((g) => all.includes(g)) : cur.groups,
      };
    }
    await siteUpdate({ ['courseShop/' + w.course]: next });
    shopMem.__sqCourseRules = undefined;
    return courseAccessAdmin(a, w.course);
  }
  if (p.op === 'revoke') {
    await siteUpdate({
      [w.grants + '/' + keyOf(p.uid)]: null,
      [admissionPath(w, p.uid) + '/grant']: null,
    });
    return courseAccessAdmin(a, w.course);
  }
  if (p.op === 'grantUser') {
    await grantCourseManually(w, { uid: p.uid, name: p.name, at: now, by: a.uid });
    return courseAccessAdmin(a, w.course);
  }
  if (p.op === 'grant') {
    check(find !== findDefault || !demo(), 409, 'Demo rejimida email bo‘yicha qidirib bo‘lmaydi.');
    const u = await find(p.email.toLowerCase());
    check(
      u,
      404,
      'Bu email bilan ro‘yxatdan o‘tgan foydalanuvchi topilmadi. Avval u saytda ro‘yxatdan o‘tsin.',
    );
    await grantCourseManually(w, {
      uid: u!.uid,
      name: u!.name.slice(0, 120),
      email: u!.email.slice(0, 120),
      at: now,
      by: a.uid,
    });
    return courseAccessAdmin(a, w.course);
  }
  await reviewCourseRequest(a, p, now);
  return courseAccessAdmin(a, w.course);
}
