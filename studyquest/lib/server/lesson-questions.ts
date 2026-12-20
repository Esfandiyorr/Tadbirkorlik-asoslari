import 'server-only';
import crypto from 'node:crypto';
import { z } from 'zod';
import type { Actor, Course, Lesson } from '../types';
import { ApiError, check } from './auth';
import { repository } from './repository';
import { siteGet, siteTransaction, siteUpdate } from './site-content';
import { sendPush } from './push';
import { ModuleDisabled } from './unistay/mode';
import { learnConfig, partOpenFor, learnKilled } from './learn-config';
import { legacyAccess } from './legacy-access';
import { requirePaidCourse } from './course-access';
import { course as mainCourse, extraCourses, extraLessons, lessons } from '../seed';
import {
  ASK_STATUS,
  type AskFeed,
  type AskMsg,
  type AskStatus,
  type AskSummary,
  type AskThread,
  type AskView,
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
   Talaba javobdan keyin yana yozsa — yana «Yuborildi». Bildirishnoma xatosi amalni to'xtatmaydi. */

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
  route: 'course' | 'group' | 'admins';
  status: AskStatus;
  at: number;
  upd: number;
  msgs: StoredMsg[] | Record<string, StoredMsg>;
  /** talaba o'qimagan xodim javoblari */
  su: number;
  /** xodim o'qimagan talaba xabarlari */
  tu: number;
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
]);

/* ---------- kontekst: dars, kurs va ruxsat (mijozdan faqat dars id) ---------- */
async function lessonContext(a: Actor, id: string): Promise<{ lesson: Lesson; course: Course }> {
  const extra = extraLessons.find((l) => l.id === id);
  if (extra) {
    const owner = extraCourses.find((c) => c.id === extra.courseId);
    check(owner && !extra.draft, 404, 'Dars topilmadi.');
    if (owner!.paid) await requirePaidCourse(a, owner!.id);
    else check(!owner!.closed || isStaff(a), 403, 'Bu fan hali ochilmagan.');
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
      const t = await staffUser(g?.teacherId);
      if (t) return { to: t.id, toName: t.name || 'O‘qituvchi', route: 'group' };
    }
  } catch {
    // baza vaqtincha javob bermasa ham savol yo'qolmaydi — administratorlarga boradi
  }
  return { to: '', toName: 'Administratorlar', route: 'admins' };
}

/* ---------- ko'rish huquqi ---------- */
function canSee(a: Actor, uk: string, s: Stored) {
  if (a.role === 'admin') return true;
  if (a.role === 'teacher') return !!s.to && s.to === a.id;
  return uk === keyOf(a.id) && s.uid === a.id;
}
async function load(a: Actor, r: string) {
  const [uk, id] = r.split('~');
  check(UK.test(uk) && QID.test(id), 404, 'Murojaat topilmadi.');
  const s = await siteGet<Stored>(pathOf(uk, id));
  // boshqaning murojaati — «topilmadi»: borligi ham bildirilmaydi
  check(valid(s) && canSee(a, uk, s), 404, 'Murojaat topilmadi.');
  return { uk, id, s: s! };
}

function summary(a: Actor, uk: string, id: string, s: Stored): AskSummary {
  const msgs = msgsOf(s);
  const last = msgs[msgs.length - 1];
  const student = !isStaff(a);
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
    // xodimga — kim so'ragani; talabaga boshqa talaba haqida hech narsa berilmaydi
    ...(student ? {} : { name: s.name, group: s.group }),
  };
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
    'Darsdan yangi savol',
    `${s.lessonTitle}: ${msgsOf(s).slice(-1)[0]?.x.slice(0, 120) || ''}`,
    '/#savollar/' + r,
  );
const notifyStudent = (s: Stored, r: string) =>
  notify(
    (x) => x.uid === s.uid,
    'Savolingizga javob berildi',
    `${s.lessonTitle} — javobni o‘qing`,
    '/#savollar/' + r,
  );

/* ---------- 👀 ochiqlik ---------- */
async function openFor(a: Actor) {
  const cfg = await learnConfig();
  return { cfg, open: partOpenFor(cfg, 'ask', a) };
}
async function requireOpen(a: Actor) {
  const o = await openFor(a);
  // administrator yopiq bo'limda ham eski murojaatlarni ko'radi va yopadi (hech narsa yo'qolmaydi)
  if (!o.open && !(a.role === 'admin' && !learnKilled('ask')))
    throw new ModuleDisabled('lesson-questions');
  return o;
}

/** Ro'yxat: talabaga — o'z murojaatlari; o'qituvchiga — o'ziga yo'naltirilganlar; administratorga — hammasi. */
export async function askView(a: Actor): Promise<AskView> {
  const { open } = await requireOpen(a);
  const items: AskSummary[] = [];
  if (!isStaff(a)) {
    const uk = keyOf(a.id);
    const mine = (await siteGet<Record<string, Stored>>('lessonQ/' + uk)) || {};
    for (const [id, s] of Object.entries(mine))
      if (QID.test(id) && valid(s) && canSee(a, uk, s)) items.push(summary(a, uk, id, s));
  } else {
    const all = (await siteGet<Record<string, Record<string, Stored>>>('lessonQ')) || {};
    for (const [uk, list] of Object.entries(all))
      for (const [id, s] of Object.entries(list || {}))
        if (UK.test(uk) && QID.test(id) && valid(s) && canSee(a, uk, s))
          items.push(summary(a, uk, id, s));
  }
  items.sort((x, y) => y.upd - x.upd);
  return {
    open,
    staff: isStaff(a),
    items: items.slice(0, 300),
    waiting: isStaff(a) ? items.filter((i) => i.status === 'sent' || i.unread > 0).length : 0,
  };
}

/** Bitta murojaat (o'qilgan deb belgilamaydi — buning uchun POST {op: 'seen'}). */
export async function askThread(a: Actor, r: string): Promise<AskThread> {
  await requireOpen(a);
  const { uk, id, s } = await load(a, ref.parse(r));
  return thread(a, uk, id, s);
}

/** «Bugun» uchun qisqa ma'lumot: javob kelgan savollar (talaba) yoki javob kutayotganlar soni (xodim). */
export async function askFeed(a: Actor): Promise<AskFeed | null> {
  const { open } = await openFor(a).catch(() => ({ open: false }));
  if (!open) return null;
  if (isStaff(a)) {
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
    .filter(([id, s]) => QID.test(id) && valid(s) && s.uid === a.id && (s.su || 0) > 0)
    .sort(([, x], [, y]) => y.upd - x.upd);
  const top = replied[0];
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
  await requireOpen(a);
  const v = input.parse(raw);
  if (v.op === 'ask') return ask(a, v, now);
  const { uk, id } = await load(a, v.ref);
  const r = refOf(uk, id);
  const staffSide = isStaff(a);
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
    if (v.op === 'reply' && !staffSide) await siteUpdate({ [wait]: now }).catch(() => {});
    if ((v.op === 'reply' && staffSide) || v.op === 'close')
      await siteUpdate({ [wait]: null }).catch(() => {});
    if (v.op === 'reply') await (staffSide ? notifyStudent(state, r) : notifyStaff(state, r));
  }
  return { item: thread(a, uk, id, state) };
}

async function ask(
  a: Actor,
  v: { lesson: string; slide?: number; text: string; rid: string },
  now: number,
): Promise<{ item: AskThread; created?: boolean }> {
  check(!isStaff(a), 403, 'Savolni talaba yuboradi — xodimlar «Savollar» bo‘limida javob beradi.');
  const uk = keyOf(a.id);
  const id = askId(uk, v.rid);
  // qayta yuborish: murojaat allaqachon bor — o'shani qaytaramiz (ikkinchisi ochilmaydi)
  const before = await siteGet<Stored>(pathOf(uk, id));
  if (valid(before)) return { item: thread(a, uk, id, before) };
  const { lesson, course } = await lessonContext(a, v.lesson);
  const slide =
    typeof v.slide === 'number' && (!lesson.slideCount || v.slide < lesson.slideCount)
      ? v.slide
      : undefined;
  const mine = (await siteGet<Record<string, Stored>>('lessonQ/' + uk)) || {};
  const list = Object.entries(mine).filter(([k, s]) => QID.test(k) && valid(s));
  check(
    list.filter(([, s]) => s.at > now - DAY).length < PER_DAY,
    429,
    'Bugun juda ko‘p savol yubordingiz — ertaga yana yozing yoki ochiq savolingizni davom ettiring.',
  );
  const route = await routeFor(a, course);
  const record: Stored = {
    uid: a.id,
    name: (a.name || 'Talaba').slice(0, 120),
    group: (a.classId || '').slice(0, 60),
    course: course.id,
    courseTitle: course.title.slice(0, 160),
    lesson: lesson.id,
    lessonTitle: lesson.title.slice(0, 200),
    topic: (lesson.order ?? 0) + 1,
    ...(slide !== undefined ? { slide } : {}),
    ...route,
    status: 'sent',
    at: now,
    upd: now,
    msgs: [{ by: 's', n: (a.name || 'Talaba').slice(0, 80), x: v.text, at: now, k: v.rid }],
    su: 0,
    tu: 1,
    rid: v.rid,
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
        patch[pathOf(uk, k)] = null;
    await siteUpdate(patch).catch(() => {});
    await notifyStaff(state, refOf(uk, id));
  }
  return { item: thread(a, uk, id, state), ...(got.created ? { created: true } : {}) };
}

/** Hisob o'chirilganda: murojaatlar va javob kutish yozuvlari. */
export async function forgetLessonQuestions(key: string) {
  const patch: Record<string, unknown> = { ['lessonQ/' + key]: null };
  const wait = (await siteGet<Record<string, Record<string, number>>>('lessonQWait')) || {};
  for (const [box, items] of Object.entries(wait))
    for (const k of Object.keys(items || {}))
      if (k.startsWith(key + '~')) patch[`lessonQWait/${box}/${k}`] = null;
  return patch;
}
