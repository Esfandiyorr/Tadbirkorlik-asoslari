import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Actor, User } from '../types';
import {
  ANNOUNCE_STATE,
  AUDIENCES,
  AUDIENCE_NAME,
  LEVELS,
  USERS_MAX,
  announceState,
  levelRank,
  type AnnounceAdminView,
  type AnnounceItem,
  type AnnouncePerson,
  type AnnouncePush,
  type AnnounceReach,
  type Audience,
  type AudienceKind,
  type Level,
} from '../announce';
import { extraCourses } from '../seed';
import { ApiError, administrator, check } from './auth';
import { editRecord, plain } from './admin/records';
import { moduleOff } from './admin/gate';
import { journal } from './admin/journal';
import { staffPeople } from './admin/duties';
import {
  MAIN_COURSE,
  accessCourses,
  courseMembers,
  courseOpen,
  groupedStudent,
} from './course-access';
import { activePremium, premiumState } from './premium';
import { announcePush, pushSubs, wantNewsPush, type PushSub } from './push';
import { visualPath } from '../site-visuals';
import { repository } from './repository';
import { studentRoster } from './roster';
import {
  imageType,
  imageUrl,
  siteGet,
  siteImageRemoval,
  siteTransaction,
  siteUpdate,
  storeBlob,
} from './site-content';
import { manageNews, markPopSeen, newsLink, readOldNews, type NewsItem } from './news';

/* 📢 10: e'lonlar — kimga, qachondan qachongacha va qanchalik muhim ekani bilan.
   Yozuv: site/announce/<id> (bu bo'limga brauzer tegolmaydi). Hammaga atalgan e'lon ochiq ro'yxatga (view=news)
   qo'shiladi; kurs, guruh, Premium va tanlangan odamlarniki — faqat o'sha odamga, /api/announcements orqali.
   Muddat serverda hisoblanadi: tugagan e'lon o'zi arxivga o'tadi, boshlanmagani hech kimga berilmaydi.
   Bildirishnoma: e'longa ko'pi bilan bir marta; xuddi shu matn shu auditoriyaga 30 kun ichida qayta yuborilmaydi. */
type Row = {
  h: string;
  t: string;
  link?: string;
  /** rasm versiyasi (baytlari — site/blob/nw-<id>) */
  img?: string;
  from: number;
  until?: number;
  level: Level;
  aud: Audience;
  status: 'draft' | 'on' | 'off';
  push?: boolean;
  pushed?: AnnouncePush;
  by: string;
  at: number;
  upd: number;
  v: number;
};
type Rows = Record<string, Row>;
const ROOT = 'announce';
const SENT = 'announceSent';
const KEPT = 60;
const REPEAT_MS = 30 * 86400_000;
/** kechikkan bildirishnoma: boshlanishidan bir sutka o'tgan bo'lsa yuborilmaydi */
const LATE_MS = 86400_000;
const idOf = z.string().regex(/^[a-z0-9-]{8,40}$/);
const personId = z.string().regex(/^[^\s/.#$[\]]{1,120}$/);

export type AnnounceRows = Rows;
export const announceRows = async (): Promise<Rows> => (await siteGet<Rows>(ROOT)) || {};
const rows = announceRows;
const stateOf = (x: Row, now: number) => announceState(x, now);
const view = (id: string, x: Row): NewsItem => ({
  id,
  h: x.h,
  t: x.t,
  at: x.from,
  ...(x.link ? { link: x.link } : {}),
  ...(x.until ? { until: x.until } : {}),
  ...(x.level !== 'info' ? { level: x.level } : {}),
  ...(x.level === 'urgent' ? { pop: true } : {}),
  ...(x.img ? { img: imageUrl('nw-' + id, x.img) } : {}),
});
export const byWeight = (a: NewsItem, b: NewsItem) =>
  levelRank(b.level) - levelRank(a.level) || (b.at || 0) - (a.at || 0);

/* ---------- kimga ---------- */
type Person = Pick<Actor, 'id' | 'role'> & Partial<Pick<Actor, 'classId' | 'learnerType'>>;
/** Kurs, Premium va ro'yxat tekshiruvi ikki xil manbadan: bitta foydalanuvchi yoki butun ro'yxat uchun. */
type Lookup = {
  course: (id: string, p: Person) => Promise<boolean>;
  premium: (p: Person) => Promise<boolean>;
};
/** E'lon shu odamga atalganmi — ko'rsatish, oldindan ko'rish va bildirishnoma uchun bitta qoida. */
async function meant(aud: Audience, p: Person, by: Lookup): Promise<boolean> {
  switch (aud.kind) {
    case 'all':
      return true;
    case 'teachers':
      return p.role === 'teacher';
    case 'users':
      return !!aud.ids?.includes(p.id);
    case 'students':
      return p.role === 'student';
    case 'group':
      return p.role === 'student' && groupedStudent(p) && String(p.classId) === aud.id;
    case 'course':
      return p.role === 'student' && (await by.course(aud.id || MAIN_COURSE, p));
    case 'premium':
      return p.role === 'student' && (await by.premium(p));
    default:
      return false;
  }
}
const asPerson = (u: Person): Person => ({
  id: u.id,
  role: u.role,
  classId: u.classId,
  learnerType: u.learnerType || 'university',
});

/** Hammaga ochiq, hozir ko'rinadigan e'lonlar (yon menyu, mehmonga ham). */
export async function publicAnnouncements(
  now = Date.now(),
  all?: Rows | null,
): Promise<NewsItem[]> {
  if (moduleOff('announcements')) return [];
  return Object.entries(all || (await rows()))
    .filter(([, x]) => x?.aud?.kind === 'all' && stateOf(x, now) === 'live')
    .map(([id, x]) => view(id, x));
}
/** Tanlangan auditoriyaga atalgan e'lonlar belgisi: o'zgarsa brauzer o'zinikini qayta so'raydi. Kimga va nima
    ekanini bildirmaydi; bunday e'lon bo'lmasa — bo'sh (ortiqcha so'rov ketmaydi). */
export function announceStamp(all: Rows, now = Date.now()) {
  if (moduleOff('announcements')) return '';
  const live = Object.entries(all)
    .filter(([, x]) => x?.aud && x.aud.kind !== 'all' && stateOf(x, now) === 'live')
    .map(([id, x]) => id + x.v)
    .sort();
  return live.length ? createHash('sha256').update(live.join()).digest('hex').slice(0, 12) : '';
}
/** Hozir ko'rinayotgan barcha e'lonlar id si — «o'qildi» belgilarini tozalash uchun. */
export async function liveAnnouncementIds(now = Date.now()) {
  return Object.entries(await rows())
    .filter(([, x]) => stateOf(x, now) === 'live')
    .map(([id]) => id);
}
/** Shu foydalanuvchiga atalgan e'lonlar (hammaga atalganlari ham). */
export async function myAnnouncements(a: Actor, now = Date.now()): Promise<NewsItem[]> {
  const live = Object.entries(await rows()).filter(([, x]) => stateOf(x, now) === 'live');
  const seen = new Map<string, Promise<boolean>>();
  const once = (key: string, f: () => Promise<boolean>) => {
    if (!seen.has(key)) seen.set(key, f());
    return seen.get(key)!;
  };
  const by: Lookup = {
    course: (id) => once('c:' + id, () => courseOpen(a, id)),
    premium: () => once('p', () => premiumState(a, now).then((p) => p.active && !p.staff)),
  };
  const me = asPerson(a);
  // bitta tekshiruv yiqilsa (masalan, obuna ma'lumoti) — qolgan e'lonlar baribir chiqadi
  const ok = await Promise.all(live.map(([, x]) => meant(x.aud, me, by).catch(() => false)));
  return live
    .filter((_, i) => ok[i])
    .map(([id, x]) => view(id, x))
    .sort(byWeight)
    .slice(0, 20);
}

/** Butun ro'yxat: kim qaysi auditoriyaga kiradi. */
async function people(a: Actor): Promise<(Person & { name: string })[]> {
  const [roster, staff] = await Promise.all([studentRoster(a), staffPeople()]);
  const out = new Map<string, Person & { name: string }>();
  for (const s of roster as (User & { legacyStatus?: string })[])
    if (s.id && (!s.legacyStatus || s.legacyStatus === 'ok'))
      out.set(s.id, { ...asPerson({ ...s, role: 'student' }), name: s.name });
  for (const p of staff)
    if (!out.has(p.id))
      out.set(p.id, { ...asPerson({ id: p.id, role: p.role as Actor['role'] }), name: p.name });
  return [...out.values()];
}
async function reachOf(a: Actor, aud: Audience, now: number) {
  const all = await people(a);
  const members = aud.kind === 'course' ? await courseMembers(aud.id || MAIN_COURSE) : null;
  const premium = aud.kind === 'premium' ? await activePremium(now) : {};
  const by: Lookup = {
    course: async (_, p) => !!members?.(p),
    premium: async (p) => (premium[p.id] || 0) > now,
  };
  const out: typeof all = [];
  for (const p of all) if (await meant(aud, p, by)) out.push(p);
  // ro'yxatda yo'q, lekin obunasi bor foydalanuvchi (Google bilan kirgan) ham kiradi
  if (aud.kind === 'premium')
    for (const id of Object.keys(premium))
      if (!all.some((p) => p.id === id)) out.push({ id, role: 'student', name: 'Foydalanuvchi' });
  return out;
}

/* ---------- boshqaruv ---------- */
const courseList = async () => {
  const own = (await (await repository()).list('courses')) as { id: string; title: string }[];
  const known = [...accessCourses, ...extraCourses.filter((c) => !c.closed)];
  return [...new Map([...known, ...own].map((c) => [c.id, { id: c.id, title: c.title }])).values()];
};
const groupsOf = (roster: Person[]) => {
  const n = new Map<string, number>();
  for (const s of roster)
    if (s.classId && groupedStudent({ ...s, learnerType: s.learnerType || 'university' }))
      n.set(String(s.classId), (n.get(String(s.classId)) || 0) + 1);
  return [...n].map(([name, k]) => ({ name, n: k })).sort((x, y) => x.name.localeCompare(y.name));
};
const audTitle = (aud: Audience, courses: { id: string; title: string }[]) =>
  aud.kind === 'course'
    ? `Kurs: ${courses.find((c) => c.id === aud.id)?.title || 'topilmadi'}`
    : aud.kind === 'group'
      ? `Guruh: ${aud.id}`
      : aud.kind === 'users'
        ? `Tanlangan: ${aud.ids?.length || 0} kishi`
        : AUDIENCE_NAME[aud.kind];

export async function announceAdmin(a: Actor, now = Date.now()): Promise<AnnounceAdminView> {
  administrator(a);
  const [all, courses, groups, old, pushDefault] = await Promise.all([
    rows(),
    courseList(),
    studentRoster(a)
      .then((r) => groupsOf(r))
      .catch(() => null),
    readOldNews(now).catch(() => [] as NewsItem[]),
    wantNewsPush(undefined).catch(() => false),
  ]);
  const items: AnnounceItem[] = Object.entries(all).map(([id, x]) => ({
    id,
    h: x.h,
    t: x.t,
    ...(x.link ? { link: x.link } : {}),
    ...(x.img ? { img: imageUrl('nw-' + id, x.img) } : {}),
    from: x.from,
    ...(x.until ? { until: x.until } : {}),
    level: x.level,
    aud: x.aud,
    audName: audTitle(x.aud, courses),
    state: stateOf(x, now),
    ...(x.push ? { push: true } : {}),
    ...(x.pushed ? { pushed: x.pushed } : {}),
    v: x.v || 0,
  }));
  for (const x of old)
    items.push({
      id: x.id,
      h: x.h || 'E’lon',
      t: x.t,
      ...(x.link ? { link: x.link } : {}),
      ...(x.img ? { img: x.img } : {}),
      from: x.at,
      ...(x.until ? { until: x.until } : {}),
      level: x.pop ? 'urgent' : 'info',
      aud: { kind: 'all' },
      audName: AUDIENCE_NAME.all,
      state: 'live',
      v: 0,
      old: true,
    });
  const order = Object.keys(ANNOUNCE_STATE);
  items.sort((x, y) => order.indexOf(x.state) - order.indexOf(y.state) || y.from - x.from);
  return { items, courses, groups, pushDefault, now };
}

const audience = z
  .object({
    kind: z.enum(AUDIENCES),
    id: z.string().trim().min(1).max(80).optional(),
    ids: z.array(personId).min(1).max(USERS_MAX).optional(),
  })
  .strict()
  .transform((x): Audience => {
    if (x.kind === 'course' || x.kind === 'group') return { kind: x.kind, id: x.id };
    return x.kind === 'users' ? { kind: x.kind, ids: [...new Set(x.ids || [])] } : { kind: x.kind };
  });
const fields = {
  h: z.string().trim().min(2).max(80),
  t: z.string().trim().min(2).max(1500),
  link: newsLink.optional(),
  from: z.number().int().positive().optional(),
  until: z.number().int().positive().optional(),
  level: z.enum(LEVELS).default('info'),
  aud: audience,
  push: z.boolean().optional(),
};
const version = z.number().int().min(0);
const input = z.discriminatedUnion('op', [
  z.object({ op: z.literal('add'), ...fields, publish: z.boolean() }).strict(),
  z
    .object({
      op: z.literal('edit'),
      id: idOf,
      v: version,
      ...fields,
      publish: z.boolean().optional(),
      noImage: z.boolean().optional(),
    })
    .strict(),
  z
    .object({ op: z.literal('state'), id: idOf, v: version, to: z.enum(['draft', 'on', 'off']) })
    .strict(),
  z
    .object({ op: z.literal('remove'), id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/), v: version })
    .strict(),
  z.object({ op: z.literal('push'), id: idOf, v: version }).strict(),
]);
/** Auditoriya haqiqatan bormi: kurs, guruh yoki odam topilmasa — nashr qilinmaydi. */
async function checkAudience(a: Actor, aud: Audience) {
  if (aud.kind === 'course')
    check(
      (await courseList()).some((c) => c.id === aud.id),
      400,
      'Kursni tanlang.',
    );
  if (aud.kind === 'group')
    check(
      !!aud.id && groupsOf(await studentRoster(a)).some((g) => g.name === aud.id),
      400,
      'Guruhni tanlang.',
    );
  if (aud.kind === 'users') {
    check(aud.ids?.length, 400, 'Kamida bitta foydalanuvchini tanlang.');
    const known = new Set((await people(a)).map((p) => p.id));
    check(
      aud.ids!.every((id) => known.has(id)),
      400,
      'Tanlangan foydalanuvchi topilmadi.',
    );
  }
}
export async function announcePreview(
  a: Actor,
  raw: unknown,
  now = Date.now(),
): Promise<AnnounceReach> {
  administrator(a);
  const { aud } = z.object({ aud: audience }).strict().parse(raw);
  await checkAudience(a, aud);
  const [list, subs] = await Promise.all([reachOf(a, aud, now), pushSubs()]);
  const ids = new Set(list.map((p) => p.id));
  return {
    n: list.length,
    devices: Object.values(subs).filter((s) => aud.kind === 'all' || ids.has(s?.uid)).length,
    names: list.slice(0, 6).map((p) => p.name),
    open: aud.kind === 'all',
  };
}
export async function announcePeople(a: Actor, q: string): Promise<AnnouncePerson[]> {
  administrator(a);
  const plainText = (s: string) => s.toLowerCase().replace(/[‘’ʻʼ'`]/g, '');
  const words = plainText(q.slice(0, 80)).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return (await people(a))
    .filter((p) => words.every((w) => plainText(`${p.name} ${p.classId || ''}`).includes(w)))
    .slice(0, 20)
    .map((p) => ({ id: p.id, name: p.name, group: String(p.classId || '') }));
}

export type AnnounceResult = AnnounceAdminView & { id?: string };
export async function manageAnnouncements(
  a: Actor,
  raw: unknown,
  image?: Buffer,
  now = Date.now(),
): Promise<AnnounceResult> {
  administrator(a);
  const v = input.parse(raw);
  if (image) check(imageType(image), 400, 'Faqat PNG, JPEG, WEBP yoki GIF rasm qabul qilinadi.');
  const done = async (id?: string) => ({ ...(await announceAdmin(a, now)), ...(id ? { id } : {}) });

  if (v.op === 'remove') {
    if (!(await siteGet<Row>(`${ROOT}/${v.id}`))) {
      // eski oynada yozilgan e'lon (meta/news)
      await manageNews(a, { op: 'remove', id: v.id }, now);
    } else {
      await editRecord<Row>(`${ROOT}/${v.id}`, v.v, () => null);
      await siteUpdate({
        ['blob/nw-' + v.id]: null,
        ...siteImageRemoval(visualPath('news', v.id)),
      });
    }
    await journal(a, 'news', 'announce:remove', v.id, [], now);
    return done();
  }
  if (v.op === 'state') {
    await editRecord<Row>(`${ROOT}/${v.id}`, v.v, (cur) => {
      check(cur, 404, 'E’lon topilmadi.');
      const next: Row = { ...cur!, status: v.to, upd: now };
      if (v.to === 'on' && next.until && next.until <= now)
        throw new ApiError(400, 'Tugash vaqti o‘tib ketgan. Avval yangi muddat qo‘ying.');
      // qoralama birinchi marta nashr qilinganda boshlanish vaqti o'tmishda qolmasin
      if (v.to === 'on' && cur!.status === 'draft' && next.from < now) next.from = now;
      return next;
    });
    await journal(a, 'news', 'announce:' + (v.to === 'on' ? 'publish' : v.to), v.id, [], now);
    if (v.to === 'on') await markPopSeen(a, v.id, now).catch(() => {});
    return done(v.id);
  }
  if (v.op === 'push') {
    // yuborib bo'lmagan bildirishnomani qayta urinish (yuborilgani takrorlanmaydi)
    await editRecord<Row>(`${ROOT}/${v.id}`, v.v, (cur) => {
      check(cur?.pushed?.err, 409, 'Bu e’lon bildirishnomasi allaqachon yuborilgan.');
      check(
        now - cur!.from < LATE_MS,
        409,
        'E’lon boshlanganiga bir sutkadan oshgan — bildirishnoma yuborilmaydi.',
      );
      const next = { ...cur!, push: true };
      delete next.pushed;
      return next;
    });
    return done(v.id);
  }

  const from = v.from ?? now;
  check(!v.until || v.until > from, 400, 'Tugash vaqti boshlanishidan keyin bo‘lsin.');
  check(
    !v.until || v.until > now || !v.publish,
    400,
    'Tugash vaqti o‘tib ketgan. Yangi muddat qo‘ying.',
  );
  await checkAudience(a, v.aud);
  const body = {
    h: v.h,
    t: v.t,
    ...(v.link ? { link: v.link } : {}),
    from,
    ...(v.until ? { until: v.until } : {}),
    level: v.level,
    aud: v.aud,
    ...(v.push ? { push: true } : {}),
  };
  if (v.op === 'add') {
    const id = now.toString(36) + '-' + randomUUID().slice(0, 8);
    const saved = image ? await storeBlob('nw-' + id, image, now) : null;
    const row: Row = {
      ...body,
      ...(saved ? { img: saved.v } : {}),
      status: v.publish ? 'on' : 'draft',
      by: a.id,
      at: now,
      upd: now,
      v: 1,
    };
    await siteUpdate({ [`${ROOT}/${id}`]: plain(row), ...(await trimOld(now)) });
    await journal(
      a,
      'news',
      'announce:' + (v.publish ? 'publish' : 'add'),
      id,
      Object.keys(body),
      now,
    );
    // yozgan odamning o'ziga katta oyna chiqmaydi
    if (v.publish) await markPopSeen(a, id, now).catch(() => {});
    return done(id);
  }
  let changed: string[] = [];
  const oldImage = await siteGet<Row>(`${ROOT}/${v.id}`);
  check(oldImage, 404, 'E’lon topilmadi.');
  await editRecord<Row>(`${ROOT}/${v.id}`, v.v, (cur) => {
    check(cur, 404, 'E’lon topilmadi.');
    const next: Row = {
      ...body,
      status: v.publish ? 'on' : cur!.status,
      ...(cur!.img && !v.noImage ? { img: cur!.img } : {}),
      ...(cur!.pushed ? { pushed: cur!.pushed } : {}),
      by: cur!.by,
      at: cur!.at,
      upd: now,
      v: cur!.v,
    };
    changed = Object.keys({ ...cur!, ...next }).filter(
      (k) =>
        !['upd', 'v'].includes(k) &&
        JSON.stringify(cur![k as keyof Row]) !== JSON.stringify(next[k as keyof Row]),
    );
    return next;
  });
  // rasm yozuv saqlangach almashadi (boshqa administrator ulgurgan bo'lsa rasm ham tegilmaydi)
  if (image) {
    const saved = await storeBlob('nw-' + v.id, image, now);
    await siteUpdate({ [`${ROOT}/${v.id}/img`]: saved.v });
    changed.push('img');
  } else if (v.noImage && oldImage!.img) await siteUpdate({ ['blob/nw-' + v.id]: null });
  await journal(a, 'news', 'announce:' + (v.publish ? 'publish' : 'edit'), v.id, changed, now);
  if (v.publish) await markPopSeen(a, v.id, now).catch(() => {});
  return done(v.id);
}
/** Ro'yxat cheksiz o'smasin: eng eski arxivdagilar o'chadi. */
async function trimOld(now: number) {
  const gone = Object.entries(await rows())
    .filter(([, x]) => stateOf(x, now) === 'archived')
    .sort(([, x], [, y]) => (y.upd || 0) - (x.upd || 0))
    .slice(KEPT);
  return Object.fromEntries(
    gone.flatMap(([id]) => [
      [`${ROOT}/${id}`, null],
      ['blob/nw-' + id, null],
    ]),
  );
}

/* ---------- 🔔 bildirishnoma ---------- */
const digest = (x: Row) =>
  createHash('sha256')
    .update(JSON.stringify([x.h, x.t, x.link || '', x.aud]).toLowerCase())
    .digest('hex')
    .slice(0, 32);
const due = (x: Row, now: number) =>
  !!x?.push && !x.pushed && stateOf(x, now) === 'live' && now - x.from < LATE_MS;

/** Bitta e'lon bildirishnomasi. Avval belgi qo'yiladi, keyin yuboriladi: ikki so'rov bir vaqtda kelsa ham bir marta. */
async function notify(id: string, now: number) {
  let mine: Row | null = null;
  await siteTransaction<Row>(`${ROOT}/${id}`, (cur) => {
    mine = null;
    if (!cur || !due(cur, now)) return cur;
    mine = cur;
    return { ...cur, pushed: { at: now } };
  });
  const row = mine as Row | null;
  if (!row) return;
  const put = (pushed: AnnouncePush) => siteUpdate({ [`${ROOT}/${id}/pushed`]: pushed });
  let first = false;
  await siteTransaction<{ at: number }>(`${SENT}/${digest(row)}`, (cur) => {
    first = !cur || now - cur.at > REPEAT_MS;
    return first ? { at: now } : cur;
  });
  if (!first) return put({ at: now, same: true });
  try {
    const owner = { id: row.by, uid: row.by, role: 'admin', name: '' } as unknown as Actor;
    const ids =
      row.aud.kind === 'all'
        ? null
        : new Set((await reachOf(owner, row.aud, now)).map((p) => p.id));
    const r = await announcePush(
      row.by,
      { h: row.h, t: row.t, ...(row.img ? { img: imageUrl('nw-' + id, row.img) } : {}) },
      row.aud.kind as AudienceKind,
      (s: PushSub) => !ids || ids.has(s.uid),
      now,
    );
    await put({ at: now, sent: r.sent });
  } catch {
    // yuborilmadi: belgi olinadi, administrator «Qayta yuborish»ni ko'radi
    await siteUpdate({ [`${SENT}/${digest(row)}`]: null });
    await put({ at: now, err: true });
  }
}
/** Rejalashtirilgan e'lonlar vaqti kelganda (saytga har qanday tashrifdan keyin, fonda). */
export async function announceTick(now = Date.now(), all?: Rows | null) {
  if (moduleOff('announcements')) return 0;
  const list = Object.entries(all || (await rows())).filter(([, x]) => due(x, now));
  for (const [id] of list) await notify(id, now).catch(() => {});
  // eski matn belgilari tozalanadi
  if (list.length) {
    const sent = (await siteGet<Record<string, { at: number }>>(SENT)) || {};
    const gone = Object.entries(sent).filter(([, x]) => now - x.at > REPEAT_MS);
    if (gone.length)
      await siteUpdate(Object.fromEntries(gone.map(([k]) => [`${SENT}/${k}`, null])));
  }
  return list.length;
}
