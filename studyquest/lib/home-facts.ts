import { courseShut } from './course-access';
import type { OrderStage } from './services';
import type { Place } from './learn';
import type { Feature } from './student-limits';
import type { Data } from './types';
import { accessOf, courseTotals } from './points';

/* 📊 Bosh sahifadagi ko'rsatkichlar (salomlashuv ostidagi 3 ta joy). Kim qarayotganiga qarab tanlanadi:
     - bitta kurs o'qiydigan  — ball, guruhdagi o'rni, o'qilgan mavzular;
     - 2 ta kurs              — ball va har bir kursdagi holati (o'rni ball ostida yoziladi);
     - 3 va undan ko'p kurs   — ball, oxirgi o'qilgan kurs, «Kurslarim»;
     - kurs o'qimaydigan      — buyurtmasi, o'qiyotgan kitobi, Arena bali; ular bo'lmasa saytda hozir ochiq narsalar;
     - o'qituvchi, administrator — javob kutayotgan savollar, (administratorga) 7 kunlik foydalanish va yuqoridagilar.
   Faqat haqiqiy ma'lumot: serverdan kelmagan narsa «0» bo'lib emas, umuman chiqmaydi (chaqiruvchi «Ma'lumot olinmadi»
   deydi). E'lonlar va bugungi ishlar bu yerga qo'yilmaydi — ular shu sahifaning o'zida, pastda.

   Yangi bo'lim (14, 17–21, 23-promtlar) o'z ko'rsatkichini shunday qo'shadi:
     1) lib/server/home-facts.ts SOURCES — modul kodi va ma'lumotni o'qish;
     2) shu yerda — HomeMine maydoni, HomeFact turi va personal() ichidagi o'rni;
     3) components/home-facts.tsx — yozuvi, belgisi. */

/** Serverdan keladigan qism (GET /api/learn → mine). Maydon yo'q — ma'lumot yo'q yoki bo'lim yopiq. */
export type HomeMine = {
  order?: { n: number; title: string; stage: OrderStage; due?: string };
  book?: { id: string; title: string; percent: number };
  arena?: number;
  library?: number;
  services?: number;
  /** administrator: 7 kunda boshlangan va oxiriga yetgan yo'llar (tashriflar soni) */
  usage?: { done: number; started: number };
  /** o'qituvchi: saytdagi kurslari va ulardagi o'quvchilar soni (16) */
  learners?: { n: number; courses: number };
  /** ijrochi yoki o'qituvchi: hozir yechish mumkin bo'lgan ulush, tiyin (16.1) */
  share?: number;
  /** ishlatishga tayyor taklif chegirmasi (16.1-6) */
  bonus?: { percent: number; until: number };
  /** saqlagan imkoniyatlari ichida eng yaqin muddat (17) */
  grant?: { id: string; title: string; days: number };
  /** «Men haqimda va CV» necha foiz to'ldirilgan (19); bo'sh bo'lsa — yo'q */
  passport?: number;
};

export type HomeFact =
  | { kind: 'points'; course: string; value: number; place?: number; group?: string }
  | { kind: 'rank'; place: number; group: string }
  /** only — odam bitta kurs o'qiydi */
  | { kind: 'read'; course: string; title: string; read: number; total: number; only: boolean }
  /** o'qilgan mavzulari hisoblanmaydigan qo'shimcha kurs: to'xtagan joyi (place) yoki faqat ruxsati borligi */
  | { kind: 'stop'; course: string; title: string; total: number; place?: Place }
  | { kind: 'mine'; n: number; titles: string[] }
  | { kind: 'time'; course: string; seconds: number }
  | { kind: 'earning'; course: string; n: number }
  | { kind: 'questions'; n: number }
  | { kind: 'usage'; done: number; started: number }
  | { kind: 'learners'; n: number; courses: number }
  | { kind: 'share'; sum: number }
  | { kind: 'bonus'; percent: number; until: number }
  | { kind: 'grant'; id: string; title: string; days: number }
  | { kind: 'passport'; percent: number }
  | { kind: 'order'; n: number; title: string; stage: OrderStage; days?: number }
  | { kind: 'book'; id: string; title: string; percent: number }
  | { kind: 'arena'; points: number }
  | { kind: 'start'; courses: { id: string; title: string; topics: number }[] }
  | { kind: 'library'; n: number }
  | { kind: 'services'; n: number };

export type FactsInput = {
  d: Data;
  /** nechta joy bor (Daftar — 3, asl dizayn — 4) */
  max: number;
  /** oxirgi o'qilgan joylar, kurs bo'yicha (feed.resume.by) */
  places?: Record<string, Place>;
  mine?: HomeMine | null;
  /** o'qituvchi va administrator: javob kutayotgan savollar */
  waiting?: number;
  /** guruhdagi o'rni; null — guruhi yo'q, reyting yopiq yoki hali kelmagan */
  rank?: { place: number; group: string } | null;
  /** hali kelmagan ma'lumot bor: bo'sh joy boshqa narsa bilan to'ldirilmaydi (keyin sakramasin) */
  waitRank?: boolean;
  /** foydalanuvchiga ochiq kurslar */
  open: { id: string; title: string; topics: number }[];
  /** asl dizayndagi qo'shimcha kartalar: o'qish vaqti va ball beriladigan mavzular */
  study?: boolean;
  servicesOn?: boolean;
  now: number;
};

const DAY = 86400000;
/** Muddatgacha qolgan kun (Toshkent vaqti): bugun — 0. */
export function daysLeft(due: string, now: number) {
  const end = Date.parse(due + 'T00:00:00Z');
  if (!Number.isFinite(end)) return undefined;
  return Math.round((end - Math.floor((now + 18000000) / DAY) * DAY) / DAY);
}

type Studied = { id: string; at: number; fact: HomeFact & { kind: 'read' | 'stop' } };

/** Shu kursda hech bo'lmasa bitta dars ochilganmi. */
export function courseBegan(d: Data, id: string, place?: Place | null) {
  const main = d.courses.find((c) => !c.extra) || d.courses[0];
  return (
    !!place ||
    (d.progress || []).some((p) => p.courseId === id) ||
    (id === main?.id && !!d.user?.readingHistory && courseTotals(d, id).started > 0)
  );
}

/** Odam haqiqatan o'qiyotgan kurslar: tugatilmaganlari oldin, ular ichida oxirgi o'qilgani birinchi. */
export function studiedCourses({ d, places = {} }: Pick<FactsInput, 'd' | 'places'>): Studied[] {
  const u = d.user;
  const main = d.courses.find((c) => !c.extra) || d.courses[0];
  const out: Studied[] = [];
  for (const c of d.courses) {
    const list = d.lessons.filter((l) => l.courseId === c.id && !l.draft);
    const place = places[c.id];
    const docs = (d.progress || []).filter((p) => p.courseId === c.id);
    const totals = c.id === main?.id && u?.readingHistory ? courseTotals(d, c.id) : null;
    // guruhga qo'shilgan odam asosiy kursga yozilgan: hali boshlamagan bo'lsa ham bu uning kursi
    // (mustaqil rejimda — kurs ichida tanlov qilgan odamning har bir kursi)
    const enrolled = d.joins
      ? c.id in d.joins.courses && !courseShut(d, c.extra ? c : undefined)
      : c.id === main?.id && u?.learnerType !== 'independent' && !!u?.classId;
    // pullik kursga ruxsat olgan yoki uni sotib olgan odamga u ham o'z kursi
    const owned = d.paid?.[c.id]?.ok === true;
    if (!list.length || !(place || docs.length || totals?.started || enrolled || owned)) continue;
    const at = Math.max(place?.at || 0, ...docs.map((p) => p.updatedAt || 0));
    out.push({
      id: c.id,
      at,
      fact:
        c.extra && !docs.length
          ? {
              kind: 'stop',
              course: c.id,
              title: c.title,
              total: list.length,
              ...(place ? { place } : {}),
            }
          : {
              kind: 'read',
              course: c.id,
              title: c.title,
              read: totals ? totals.read : docs.filter((p) => p.completed).length,
              total: list.length,
              only: false,
            },
    });
  }
  const done = ({ fact: f }: Studied) => Number(f.kind === 'read' && f.read >= f.total);
  // vaqti teng (yozilmagan) bo'lsa — katalog tartibi
  return out.sort((x, y) => done(x) - done(y) || y.at - x.at);
}

export function homeFacts(i: FactsInput): HomeFact[] {
  const { d, max, mine } = i;
  const u = d.user;
  if (!u || max < 1) return [];
  const shut: Feature[] = u.closed || [];
  const staff = u.role === 'teacher' || u.role === 'admin';

  /* o'ziga tegishli narsalar — muhimi oldin */
  const order: HomeFact[] =
    mine?.order && i.servicesOn
      ? [
          {
            kind: 'order',
            n: mine.order.n,
            title: mine.order.title,
            stage: mine.order.stage,
            ...(mine.order.due ? { days: daysLeft(mine.order.due, i.now) } : {}),
          },
        ]
      : [];
  const share: HomeFact[] = mine?.share ? [{ kind: 'share', sum: mine.share }] : [];
  const bonus: HomeFact[] =
    mine?.bonus && mine.bonus.until > i.now ? [{ kind: 'bonus', ...mine.bonus }] : [];
  const personal: HomeFact[] = [
    ...(mine?.grant ? [{ kind: 'grant' as const, ...mine.grant }] : []),
    ...(mine?.book && !shut.includes('library') ? [{ kind: 'book' as const, ...mine.book }] : []),
    ...(mine?.arena && !shut.includes('arena')
      ? [{ kind: 'arena' as const, points: mine.arena }]
      : []),
    ...(mine?.passport ? [{ kind: 'passport' as const, percent: mine.passport }] : []),
  ];
  /* saytda hozir ochiq narsalar */
  const site = (skip: string[] = []): HomeFact[] => {
    const courses = shut.includes('lessons') ? [] : i.open.filter((c) => !skip.includes(c.id));
    return [
      ...(courses.length ? [{ kind: 'start' as const, courses }] : []),
      ...(mine?.library && !shut.includes('library')
        ? [{ kind: 'library' as const, n: mine.library }]
        : []),
      ...(mine?.services && i.servicesOn ? [{ kind: 'services' as const, n: mine.services }] : []),
    ];
  };

  if (staff)
    return [
      ...(i.waiting ? [{ kind: 'questions' as const, n: i.waiting }] : []),
      ...(mine?.learners ? [{ kind: 'learners' as const, ...mine.learners }] : []),
      ...share,
      ...(mine?.usage && u.role === 'admin' ? [{ kind: 'usage' as const, ...mine.usage }] : []),
      ...order,
      ...bonus,
      ...personal,
      ...site(),
    ].slice(0, max);

  const studied = shut.includes('lessons') ? [] : studiedCourses(i);
  if (!studied.length) return [...order, ...share, ...bonus, ...personal, ...site()].slice(0, max);

  const main = d.courses.find((c) => !c.extra) || d.courses[0];
  const totals = courseTotals(d);
  const value = u.academicPoints ?? totals.points;
  // ball faqat asosiy kursda yoziladi; mustaqil o'quvchida ball bo'lmasa «0» ko'rsatilmaydi
  const scored =
    studied.some((c) => c.id === main?.id) &&
    (!!u.readingHistory || u.academicPoints !== undefined) &&
    (u.learnerType !== 'independent' || value > 0);
  const points: HomeFact[] = scored ? [{ kind: 'points', course: main.id, value }] : [];
  const room = Math.max(1, max - points.length - order.length);
  const only = studied.length === 1;
  const courses: HomeFact[] =
    studied.length <= room
      ? studied.map(({ fact }) => (fact.kind === 'read' ? { ...fact, only } : fact))
      : room === 1
        ? [studied[0].fact]
        : [
            ...studied.slice(0, room - 1).map((c) => c.fact),
            {
              kind: 'mine',
              n: studied.length,
              titles: studied
                .slice(room - 1)
                .map((c) => d.courses.find((x) => x.id === c.id)?.title || ''),
            },
          ];
  let free = max - points.length - order.length - courses.length;
  const rank: HomeFact[] = [];
  if (i.rank && free > 0) {
    rank.push({ kind: 'rank', ...i.rank });
    free--;
  } else if (i.rank && points[0]?.kind === 'points') {
    points[0] = { ...points[0], ...i.rank };
  }
  if (i.waitRank) free--;
  const active = d.lessons.filter((l) => accessOf(d, l.id)?.state === 'score').length;
  const rest: HomeFact[] = [
    ...(i.study && u.readingHistory && totals.seconds
      ? [{ kind: 'time' as const, course: main.id, seconds: totals.seconds }]
      : []),
    ...(i.study && active ? [{ kind: 'earning' as const, course: main.id, n: active }] : []),
    ...share,
    ...bonus,
    ...personal,
    ...site(studied.map((c) => c.id)),
  ];
  return [...points, ...rank, ...courses, ...order, ...rest.slice(0, Math.max(0, free))];
}
