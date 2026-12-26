import { courseShut } from './course-access';
import {
  got,
  lost,
  type CabinetBook,
  type CabinetFeed,
  type CabinetOrder,
  type CabinetPay,
} from './cabinet';
import { daysLeft, studiedCourses } from './home-facts';
import type { MistakesFeed, Place } from './learn';
import { lessonHref } from './lesson-questions';
import { accessOf, topicPoints } from './points';
import type { OrderStage } from './services';
import type { Data } from './types';

/* 📌 12: «Bugun» — odamning o'z ishlari muhimligi bo'yicha bitta ro'yxatda. Birinchisi — eng muhim navbatdagi amal:
     1) muddati o'tgan yoki bugun tugaydigan ish (ball beriladigan mavzu, buyurtma) va bugungi jonli o'yin;
     2) javob: avval odamning o'zidan kutilayotgani (tayyor natija, narx, kelgan javob), keyin xodimdan kutilayotgani;
     3) davom ettiriladigan mashg'ulot: to'xtagan dars, o'qilayotgan kitob, xatolar mashqi;
     4) qolgani: bajarilayotgan buyurtma, saqlangan, hali ochilmagan kitob.
   Bir hodisa — bitta qator (key bir xil bo'lsa, muhimrog'i qoladi): bugun tugaydigan mavzu to'xtagan darsning o'zi
   bo'lsa, bitta qator chiqadi va aynan to'xtagan slaydni ochadi. Muddat Toshkent vaqtida hisoblanadi.
   Ma'lumot faqat o'zinikidan (GET /api/platform, /api/learn, /api/cabinet); o'ylab topilgan ish yoki son yo'q.
   Yangi bo'lim o'z ishini shu yerga bitta kind qilib qo'shadi, yozuvi va tugmasi — components/today.tsx. */

const TZ = 18000000; // Toshkent (UTC+5)
const dayOf = (t: number) => new Date(t + TZ).toISOString().slice(0, 10);
/** Muddat kuni tugashi (Toshkent, 23:59:59). */
const endOf = (day: string) => Date.parse(day + 'T23:59:59+05:00');

type Base = {
  /** bitta hodisa — bitta kalit */
  key: string;
  rank: 1 | 2 | 3 | 4;
  /** saralash uchun: 1-guruhda muddat, qolganida oxirgi o'zgarish */
  at: number;
  href: string;
  /** odamdan hozir hech narsa kutilmaydi (javob kutilmoqda, ish bajarilmoqda) */
  quiet?: true;
};
export type TodayItem = Base &
  (
    | { kind: 'topic'; topic: number; title: string; due: number; days: number; place?: Place }
    | { kind: 'live'; start: number; title: string }
    | {
        kind: 'order';
        title: string;
        stage: OrderStage;
        need?: CabinetOrder['need'];
        /** muddatgacha qolgan kun (bugun — 0, o'tgan — manfiy) */
        days?: number;
      }
    | { kind: 'pay'; title: string; need?: CabinetPay['need'] }
    | { kind: 'ask'; title: string; reply?: true; report?: true }
    | { kind: 'chat'; reply?: true }
    | { kind: 'lesson'; place: Place }
    | { kind: 'begin'; title: string; topics: number }
    | { kind: 'practice'; due: number; active: boolean }
    | { kind: 'book'; title: string; page: number; pages: number }
    | { kind: 'saved'; title: string }
    /** 🌍 saqlangan imkoniyat muddati (17); left — hali tayyor bo'lmagan hujjatlar */
    | { kind: 'grant'; title: string; days: number; left: number }
  );
export type TodayInput = {
  d: Data;
  feed: CabinetFeed | null;
  /** oxirgi o'qilgan joy; undefined — «Davom etish» yopiq yoki hali boshlanmagan */
  place?: Place | null;
  practice?: MistakesFeed | null;
  /** bugungi jonli o'yin (kira oladigan odamga) */
  live?: { start: number; end: number; title: string; href: string } | null;
  /** administrator avtomatik mavzu eslatmasini o'chirgan bo'lsa — false */
  topics?: boolean;
  /** «Adminga xabar» sahifasi */
  chatHref: string;
  now: number;
};

const orderHref = (id: string) => 'services/mine/' + id;
export const bookHref = (b: Pick<CabinetBook, 'id' | 'page'>) =>
  b.page ? 'library/read/' + b.id : 'library/' + b.id;

/** To'xtagan dars hali ochiqmi: kurs yopilgan, ruxsati tugagan yoki mavzu qulflangan bo'lsa taklif qilinmaydi. */
export function placeOpen(d: Data, p: Place) {
  const c = d.courses.find((x) => x.id === p.course);
  if (!c || !d.lessons.some((l) => l.id === p.lesson)) return false;
  if (d.user?.role !== 'student') return true;
  if (c.extra ? courseShut(d, c) : d.course?.ok === false) return false;
  return accessOf(d, p.lesson)?.state !== 'locked';
}

export type Due = { key: string; href: string; due: number; days: number } & (
  | { kind: 'topic'; topic: number; title: string; place?: Place }
  | { kind: 'order'; title: string; stage: OrderStage; need?: CabinetOrder['need'] }
  | { kind: 'live'; title: string }
  | { kind: 'grant'; title: string; left: number }
);
/** Shuncha kun qolganda saqlangan imkoniyat «Bugun»ga chiqadi. */
const GRANT_SOON = 14;
/** «Muddatlar»: hali tugamagan hamma muddatlar, yaqini oldin (bugun tugaydigani ham, keyingi kunlarniki ham). */
export function deadlines(i: TodayInput): Due[] {
  const { d, now } = i;
  const out: Due[] = [];
  const today = dayOf(now);
  const days = (t: number) => daysLeft(dayOf(t), now) ?? 0;
  if (i.topics !== false && !d.user?.closed?.includes('lessons'))
    for (const l of d.lessons) {
      const a = accessOf(d, l.id);
      if (a?.state !== 'score' || !a.due || l.draft) continue;
      if (topicPoints(d.user?.readingHistory?.[l.id]).total >= 100) continue;
      const place = i.place?.lesson === l.id ? i.place : undefined;
      out.push({
        kind: 'topic',
        key: 'lesson:' + l.id,
        topic: l.order + 1,
        title: l.title,
        due: a.due,
        days: days(a.due),
        href: lessonHref(l.id, place?.slide),
        ...(place ? { place } : {}),
      });
    }
  for (const o of got(i.feed?.orders) || []) {
    // natija topshirilgan bo'lsa muddat o'z vazifasini bajargan
    if (!o.active || !o.due || o.stage === 'review') continue;
    const due = endOf(o.due);
    if (!Number.isFinite(due)) continue;
    out.push({
      kind: 'order',
      key: 'order:' + o.id,
      title: o.title,
      stage: o.stage,
      due,
      days: days(due),
      href: orderHref(o.id),
      ...(o.need ? { need: o.need } : {}),
    });
  }
  if (i.live && i.live.end > now && dayOf(i.live.start) === today)
    out.push({
      kind: 'live',
      key: 'live',
      title: i.live.title,
      due: i.live.start,
      days: 0,
      href: i.live.href,
    });
  const g = got(i.feed?.grants)?.next;
  if (g)
    out.push({
      kind: 'grant',
      key: 'grant:' + g.id,
      title: g.title,
      left: g.left,
      due: endOf(dayOf(now + g.days * 86400000)),
      days: g.days,
      href: 'grantlar/' + g.id,
    });
  return out.sort((x, y) => x.due - y.due);
}

export function todayItems(input: TodayInput): TodayItem[] {
  const i =
    input.place && !placeOpen(input.d, input.place) ? { ...input, place: undefined } : input;
  const { d, feed, now } = i;
  const u = d.user;
  if (!u) return [];
  const all: TodayItem[] = [];

  /* 1 — muddati o'tgan yoki bugun tugaydigan */
  for (const x of deadlines(i)) {
    if (x.kind === 'grant') {
      // muddati yaqin imkoniyat: hujjatni odam o'zi tayyorlaydi va o'zi yuboradi
      if (x.days <= GRANT_SOON)
        all.push({
          kind: 'grant',
          key: x.key,
          rank: x.days > 0 ? 2 : 1,
          at: x.days > 0 ? now : x.due,
          href: x.href,
          title: x.title,
          days: x.days,
          left: x.left,
        });
      continue;
    }
    if (x.days > 0) continue;
    const base = { key: x.key, rank: 1 as const, at: x.due, href: x.href };
    if (x.kind === 'topic')
      all.push({
        ...base,
        kind: 'topic',
        topic: x.topic,
        title: x.title,
        due: x.due,
        days: x.days,
        ...(x.place ? { place: x.place } : {}),
      });
    else if (x.kind === 'live') all.push({ ...base, kind: 'live', title: x.title, start: x.due });
    else
      all.push({
        ...base,
        kind: 'order',
        title: x.title,
        stage: x.stage,
        days: x.days,
        ...(x.need ? { need: x.need } : {}),
      });
  }

  /* 2 — to'lov: savolga javob yoki tuzatish kerak; tekshirilayotgani — xotirjam qator. Xizmat to'lovi va buyurtmaning
     o'zi bitta kalitda: «Bugun»da ikki qator bo'lib chiqmaydi. */
  for (const p of got(feed?.pays) || [])
    if (p.need || p.state === 'checking')
      all.push({
        kind: 'pay',
        key: p.order ? 'order:' + p.order : 'pay:' + p.id,
        rank: 2,
        at: p.at,
        href: 'xaridlar/' + p.id,
        title: p.title,
        ...(p.need ? { need: p.need } : { quiet: true as const }),
      });

  /* 2 — javob kutayotgan buyurtma va savollar; 4 — bajarilayotgan buyurtma */
  for (const o of got(feed?.orders) || []) {
    if (!o.active) continue;
    const waiting = o.stage === 'new' || o.stage === 'seen';
    all.push({
      kind: 'order',
      key: 'order:' + o.id,
      rank: o.need || waiting ? 2 : 4,
      at: o.at,
      href: orderHref(o.id),
      title: o.title,
      stage: o.stage,
      ...(o.need ? { need: o.need } : { quiet: true as const }),
      ...(o.due && o.stage !== 'review' ? { days: daysLeft(o.due, now) } : {}),
    });
  }
  for (const q of got(feed?.asks) || [])
    if (q.reply || q.wait)
      all.push({
        kind: 'ask',
        key: 'ask:' + q.ref,
        rank: 2,
        at: q.at,
        href: 'savollar/' + q.ref,
        title: q.title,
        ...(q.reply ? { reply: true as const } : { quiet: true as const }),
        ...(q.report ? { report: true as const } : {}),
      });
  const chat = got(feed?.chat);
  if (chat && (chat.reply || chat.wait))
    all.push({
      kind: 'chat',
      key: 'chat',
      rank: 2,
      at: chat.at,
      href: i.chatHref,
      ...(chat.reply ? { reply: true as const } : { quiet: true as const }),
    });

  /* 3 — davom ettiriladigan mashg'ulot */
  const lessons = !u.closed?.includes('lessons');
  if (lessons && i.place)
    all.push({
      kind: 'lesson',
      key: 'lesson:' + i.place.lesson,
      rank: 3,
      at: i.place.at,
      href: lessonHref(i.place.lesson, i.place.slide),
      place: i.place,
    });
  else if (lessons) {
    // kursga yozilgan, hali birorta darsni ochmagan
    const main = joinedCourse(d);
    const list = d.lessons
      .filter((l) => l.courseId === main?.id && !l.draft)
      .sort((a, b) => a.order - b.order);
    const first = list.find((l) => accessOf(d, l.id)?.state !== 'locked');
    if (main && first && !Object.values(u.readingHistory || {}).some((h) => h.status !== 'new'))
      all.push({
        kind: 'begin',
        key: 'lesson:' + first.id,
        rank: 3,
        at: 0,
        href: lessonHref(first.id),
        title: main.title,
        topics: list.length,
      });
  }
  const p = i.practice;
  if (p?.open && (p.active || (p.due > 0 && !p.today)))
    all.push({
      kind: 'practice',
      key: 'practice',
      rank: 3,
      // to'xtagan darsdan keyin turadi
      at: Math.max(0, (i.place?.at || 0) - 1),
      href: 'mashq',
      due: p.due,
      active: p.active,
    });
  const books = got(feed?.books) || [];
  for (const b of books)
    if (b.page)
      all.push({
        kind: 'book',
        key: 'book:' + b.id,
        rank: 3,
        at: b.at,
        href: bookHref(b),
        title: b.title,
        page: b.page,
        pages: b.pages || b.page,
      });

  /* 4 — saqlangan, hali ochilmagan kitob (oxirgi saqlangani) */
  const kept = books.find((b) => b.saved && !b.page && !b.done);
  if (kept)
    all.push({
      kind: 'saved',
      key: 'book:' + kept.id,
      rank: 4,
      at: kept.at,
      href: bookHref(kept),
      title: kept.title,
      quiet: true,
    });

  // 1-guruhda muddati yaqini oldin; 2-da avval o'zidan kutilayotgani; qolganida yangisi oldin
  const sorted = all
    .map((x, n) => ({ x, n }))
    .sort(
      ({ x, n }, { x: y, n: m }) =>
        x.rank - y.rank ||
        (x.rank === 1 ? x.at - y.at : Number(!!x.quiet) - Number(!!y.quiet) || y.at - x.at) ||
        n - m,
    )
    .map(({ x }) => x);
  const seen = new Set<string>();
  let reading = 0;
  return sorted.filter((x) => {
    if (seen.has(x.key)) return false;
    seen.add(x.key);
    // bir nechta boshlangan kitob ro'yxatni to'ldirib yubormasin: oxirgi ochilgani yetarli (qolgani kabinetda)
    return x.kind !== 'book' || ++reading === 1;
  });
}

/** Odam kirgan asosiy kurs: guruhi tasdiqlangan yoki kurs ichida «Guruhim yo'q» / guruh tanlagan. */
export function joinedCourse(d: Data) {
  const u = d.user;
  const main = d.courses.find((c) => !c.extra) || d.courses[0];
  if (!main || !u || u.role !== 'student') return undefined;
  const grouped =
    u.learnerType !== 'independent' && !!u.classId && (!d.joins || main.id in d.joins.courses);
  return d.course?.ok !== false && (grouped || d.course?.via === 'grant') ? main : undefined;
}
/** «Guruhim»: tasdiqlangan guruh, tasdiq kutayotgan so'rov, guruhsiz o'qish yoki kursga kirmagan. Guruhning o'zi,
    kursga yozilish va pullik kirish huquqi — uchta alohida narsa (server ham alohida tekshiradi). */
export function groupState(d: Data) {
  const u = d.user;
  const main = d.courses.find((c) => !c.extra) || d.courses[0];
  if (!main || u?.role !== 'student') return null;
  if (u.learnerType !== 'independent' && u.classId)
    return { course: main.id, state: 'approved' as const, group: u.classId };
  // so'rov boshqa kurs ichida yuborilgan bo'lishi ham mumkin — guruh butun sayt uchun bitta
  const wanted = d.joins?.request?.group || d.course?.group;
  if (wanted) return { course: main.id, state: 'pending' as const, group: wanted };
  return { course: main.id, state: joinedCourse(d) ? ('none' as const) : ('out' as const) };
}
/** Guruh reytingi ko'rinadimi: tasdiqlangan guruhi yo'q odamga bo'sh reyting chiqmaydi (server ham qator bermaydi). */
export const seesRanking = (d: Data) =>
  !d.cabinet ||
  d.user?.role !== 'student' ||
  (groupState(d)?.state === 'approved' &&
    // asosiy kursda «Guruhim yo'q» degan odam uning reytingida yo'q (guruhi boshqa kurs uchun tasdiqlangan bo'lsa ham)
    (!d.joins || d.joins.courses[groupState(d)!.course] === true));
/** Kurs o'qiyaptimi yoki kursga yozilganmi (ball, reyting va kurs kartalari faqat shunda chiqadi). */
export const learns = (d: Data, places?: Record<string, Place>) =>
  !!joinedCourse(d) || studiedCourses({ d, places }).length > 0;

/** Hali hech narsa boshlamagan yangi hisob: ish ham, kurs ham yo'q. Ma'lumot to'liq kelmagan bo'lsa — false
    («yangi hisob» deb yanglish ko'rsatilmasin). */
export const freshAccount = (i: TodayInput, items: TodayItem[], places?: Record<string, Place>) =>
  !!i.feed &&
  i.d.user?.role === 'student' &&
  !items.length &&
  !learns(i.d, places) &&
  !feedLost(i.feed).length;
/** Serverda o'qib bo'lmagan manbalar («me» — kabinet tepasidagi ma'lumot, bugungi ishlarga aloqasi yo'q). */
export const feedLost = (feed: CabinetFeed | null) =>
  (Object.keys(feed || {}) as (keyof CabinetFeed)[]).filter((k) => k !== 'me' && lost(feed![k]));

/** Bugun odamning o'zi bajaradigan ishlar soni (kutish va eslatib turish kirmaydi). */
export const toDo = (items: TodayItem[]) => items.filter((x) => !x.quiet).length;
