import 'server-only';
import texts from '../lesson-text.generated.json';
import outlines from '../topic-outline.generated.json';
import { COUNTRIES } from '../countries';
import { ABOUT, BRAND, CONTACT, PARTNERS, TEAM, termsDoc } from '../info-pages';
import { t } from '../i18n';
import { APP_NAME, deleteDoc, LEGAL_LANGS, privacyDoc, type LegalDoc } from '../legal';
import { LIBRARY_KIND } from '../library';
import type { SearchKind, SearchState, SearchWhy } from '../search';
import { foldText, type SearchPart } from '../search-match';
import { course as mainCourse } from '../seed';
import { priceText } from '../services';
import type { Actor, Course, Lang, Lesson, LessonAccess, Quiz, ReadingHistory } from '../types';
import { myAnnouncements } from './announce';
import { moduleOff } from './admin/gate';
import { cabinetOn } from './cabinet';
import { groupedStudent, myJoins, openCourses, paidView, withVisible } from './course-access';
import { demoAcademic, withCourse, withLimits } from './lesson-view';
import { grantDocs, grantsOn } from './grants';
import { passportOn } from './passport';
import { myReading, readLibrary, viewerOf } from './library';
import { readNews } from './news';
import { Platform, withExtraCourses } from './platform';
import { premiumState } from './premium';
import { demo, repository } from './repository';
import { lessonTexts, publishedCatalog, slideOf } from './search-store';
import type { SearchContext, SearchDoc, SearchSource } from './search';
import { listedServices } from './services';
import { ownPoints } from './unistay/lesson-points';
import { standalone } from './unistay/mode';

/* 🔎 13: qidiruv manbalari. Har biri mavjud bo'limning O'Z o'qish funksiyasidan foydalanadi (kutubxona — readLibrary,
   e'lon — myAnnouncements, xizmat — listedServices, dars — lesson-view.ts), shuning uchun qidiruvdagi ruxsat bo'limdagi
   ruxsatdan farq qilmaydi. Yangi modul: pastdagi SOURCES ga {kind, module, docs} qo'shiladi. */

const staff = (a: Actor | null) => a?.role === 'admin' || a?.role === 'teacher';
const three = (key: Parameters<typeof t>[1]): [string, string, string] => [
  t('uz', key),
  t('en', key),
  t('ru', key),
];

/* ---------- kurs, mavzu, test ---------- */
type Text = { test?: number; slides: string[] };
const TEXTS = texts as unknown as Record<string, Text>;
const OUTLINE = outlines as unknown as Record<string, { uz: string[]; en?: string[] }>;
let ready: Record<string, SearchPart[]> | null = null;
/** Katalogdagi taqdimotlar matni (test slaydlari va imtihonlarsiz) — bir marta tayyorlanadi, ruxsat keyin tekshiriladi. */
function catalogParts(id: string): SearchPart[] {
  ready ??= Object.fromEntries(
    Object.entries(TEXTS).map(([key, v]) => [
      key,
      v.slides.flatMap((text, i) => {
        // slaydning inglizcha sarlavhasi ham qidiriladi (parchada o'zbekcha matn chiqadi)
        const en = OUTLINE[key]?.en?.[i] || '';
        return text
          ? [
              {
                text,
                slide: i + 1,
                href: '#lesson/' + key + '/' + (i + 1),
                folded: foldText(text) + foldText(en).slice(1),
              },
            ]
          : [];
      }),
    ]),
  );
  return ready[id] || [];
}

/** in — a'zo (matni ham ochiq), free — bosganda o'zi yoziladigan bepul kurs, aks holda nega yopiqligi. */
type Reach = 'in' | 'free' | SearchWhy;
type Study = {
  courses: { course: Course; reach: Reach }[];
  lessons: {
    lesson: Lesson;
    course: Course;
    /** kursning ro'yxatdagi o'rni */
    at: number;
    reach: Reach;
    state: SearchState;
    /** o'qib bo'lingan — hozir qulflangan bo'lsa ham */
    done: boolean;
    why?: SearchWhy;
  }[];
  quizzes: Quiz[];
};
function reachOf(a: Actor | null, c: Course, paid: boolean, open: Set<string>): Reach {
  if (!a) return paid ? 'paid' : 'signed';
  if (open.has(c.id)) return 'in';
  if (paid) return 'paid';
  // bepul kurs: asosiy fanda avval guruh tanlanadi, boshqasiga birinchi ochishda o'zi yoziladi
  // (mustaqil rejimda har bir bepul kursda ham)
  return c.id === mainCourse.id || (standalone() && !c.closed)
    ? 'join'
    : c.extra
      ? 'closed'
      : 'free';
}
/** 19 (yutuqlar pasporti) ham shundan oladi: darslar va o'qilgani — sayt ko'rsatadigan qoidaning o'zi bilan. */
export async function studyOf(a: SearchContext['a']): Promise<Study> {
  const data = standalone()
    ? withVisible(withExtraCourses(await publishedCatalog(), a?.role), a, {
        joins: a ? await myJoins(a) : undefined,
        paid: a ? await paidView(a) : undefined,
      })
    : withExtraCourses(await new Platform(await repository()).publicData(), a?.role);
  const list = data.courses as Course[];
  const [paid, open] = await Promise.all([
    paidView(a || undefined),
    a ? openCourses(a, list as { id: string; ownerId?: string }[]) : new Set<string>(),
  ]);
  const courses = list.map((course) => ({
    course,
    reach: reachOf(a, course, !!paid[course.id], open),
  }));
  const by = new Map(courses.map((x, at) => [x.course.id, { ...x, at }]));
  // mavzular holati — sayt ko'rsatadigan qoidaning o'zi (lesson-view.ts)
  const view: { user?: unknown; lessonAccess?: unknown } = { user: a ? { ...a } : undefined };
  let history: Record<string, ReadingHistory> = {};
  let finished = new Set<string>();
  if (a) {
    if (demo() && a.role === 'student') Object.assign(view, demoAcademic(a as { id: string }));
    if (standalone() && a.role === 'student')
      history = ((await ownPoints(a)) as { readingHistory?: typeof history }).readingHistory || {};
    else
      history =
        (view.user as { readingHistory?: typeof history } | undefined)?.readingHistory || {};
    await withCourse(a, view);
    await withLimits(a, view);
    const rows = await (await repository()).find('progress', 'userId', a.id);
    finished = new Set(rows.filter((r) => r.completed).map((r) => String(r.lessonId)));
    for (const r of rows)
      if (!history[r.lessonId] && ((r.seen as unknown[])?.length || r.legacySeen))
        history = { ...history, [r.lessonId]: { status: 'started' } as ReadingHistory };
  }
  const access = view.lessonAccess as Record<string, LessonAccess> | undefined;
  const lessons = (data.lessons as Lesson[]).flatMap((lesson) => {
    const own = by.get(lesson.courseId);
    if (!own) return [];
    const { course, reach, at } = own;
    const why: SearchWhy | undefined = lesson.draft
      ? 'soon'
      : reach !== 'in' && reach !== 'free'
        ? reach
        : access?.[lesson.id]?.state === 'locked'
          ? 'closed'
          : undefined;
    const h = history[lesson.id]?.status;
    const done = finished.has(lesson.id) || h === 'read';
    const state: SearchState = why
      ? 'locked'
      : done
        ? 'done'
        : h === 'started'
          ? 'started'
          : 'open';
    return [{ lesson, course, at, reach, state, done, ...(why ? { why } : {}) }];
  });
  return { courses, lessons, quizzes: data.quizzes as Quiz[] };
}
const studied = (c: SearchContext) => c.once('study', () => studyOf(c.a));
/** Yopiq dars: kurs sahifasi (kirish yo'li, narx yoki guruh tanlash o'sha yerda). */
const lessonHref = (x: Study['lessons'][number], slide?: number) =>
  x.state === 'locked' && x.why !== 'soon'
    ? '#course/' + x.course.id
    : '#lesson/' + x.lesson.id + (slide ? '/' + slide : '');
const placeOf = (x: Study['lessons'][number]) => x.at * 1001 + x.lesson.order;
const joinOf = (x: Study['lessons'][number]) =>
  x.state !== 'locked' && !x.course.extra ? { join: x.course.id } : {};

const courseSource: SearchSource = {
  kind: 'course',
  feature: 'lessons',
  docs: async (c) => {
    const { courses, lessons } = await studied(c);
    return courses.map(({ course, reach }, i): SearchDoc => {
      const mine = lessons.filter((l) => l.course.id === course.id && !l.lesson.draft);
      const state: SearchState =
        reach === 'paid'
          ? 'locked'
          : mine.length && mine.every((l) => l.state === 'done')
            ? 'done'
            : mine.some((l) => l.state === 'done' || l.state === 'started')
              ? 'started'
              : 'open';
      return {
        id: 'course:' + course.id,
        kind: 'course',
        title: course.title,
        state,
        ...(reach === 'paid' ? { why: 'paid' as const } : {}),
        href: '#course/' + course.id,
        words: [course.category, 'kurs course курс fan'].filter(Boolean).join(' '),
        ...(course.description ? { parts: [{ text: course.description }] } : {}),
        langs: ['uz'],
        order: i,
      };
    });
  },
};
const lessonSource: SearchSource = {
  kind: 'lesson',
  feature: 'lessons',
  docs: async (c) => {
    const { lessons } = await studied(c);
    const main = lessons.filter((x) => !x.lesson.exam);
    // matn — faqat dars shu odamga hozir ochiq bo'lsa; bazadagi darslar matni ham ruxsatdan keyin so'raladi
    const readable = main.filter((x) => x.state !== 'locked' && x.reach === 'in');
    const stored = await lessonTexts(
      readable.filter((x) => !x.lesson.legacyFile).map((x) => x.lesson.id),
    );
    const open = new Set(readable.map((x) => x.lesson.id));
    return main.map((x): SearchDoc => {
      const { lesson } = x;
      const parts = !open.has(lesson.id)
        ? []
        : lesson.legacyFile
          ? catalogParts(lesson.id)
          : (stored.get(lesson.id) || []).map((folded, i) => ({
              folded,
              read: () => slideOf(lesson.id, i + 1),
              slide: i + 1,
              href: '#lesson/' + lesson.id,
            }));
      return {
        id: 'lesson:' + lesson.id,
        kind: 'lesson',
        title: lesson.title,
        from: x.course.title,
        topic: lesson.order + 1,
        state: x.state,
        ...(x.why ? { why: x.why } : {}),
        href: lessonHref(x),
        ...joinOf(x),
        words: 'mavzu dars topic lesson тема урок',
        ...(parts.length ? { parts } : {}),
        langs: TEXTS[lesson.id] && OUTLINE[lesson.id]?.en ? ['uz', 'en'] : ['uz'],
        order: placeOf(x),
      };
    });
  },
};
const testSource: SearchSource = {
  kind: 'test',
  feature: 'tests',
  docs: async (c) => {
    if (c.shut('lessons')) return [];
    const { lessons, quizzes } = await studied(c);
    const by = new Map(lessons.map((x) => [x.lesson.id, x]));
    const words = 'test savol quiz тест';
    const out: SearchDoc[] = [];
    // 📝 mavzu testi: faqat nomi va boshlanadigan slaydi (savol va javoblar bu yerga umuman kelmaydi)
    for (const x of lessons) {
      const at = TEXTS[x.lesson.id]?.test;
      const names = (n: number, title: string): [string, string, string] => [
        `${n}-mavzu testi: ${title}`,
        `Topic ${n} test: ${title}`,
        `Тест по теме ${n}: ${title}`,
      ];
      const base = {
        kind: 'test' as const,
        from: x.course.title,
        topic: x.lesson.order + 1,
        state: x.state,
        ...(x.why ? { why: x.why } : {}),
        ...joinOf(x),
        langs: ['uz'] as Lang[],
        order: placeOf(x),
      };
      if (x.lesson.exam)
        out.push({
          ...base,
          id: 'test:' + x.lesson.id,
          title: x.lesson.title,
          href: lessonHref(x),
          words,
        });
      else if (at !== undefined && !x.lesson.draft) {
        const all = names(x.lesson.order + 1, x.lesson.title);
        out.push({
          ...base,
          id: 'test:' + x.lesson.id,
          title: all[['uz', 'en', 'ru'].indexOf(c.ui)],
          names: all,
          href: lessonHref(x, at + 1),
          words,
        });
      }
    }
    if (!moduleOff('quizzes'))
      for (const quiz of quizzes) {
        const x = by.get(quiz.lessonId);
        if (!x) continue;
        out.push({
          id: 'test:quiz-' + quiz.id,
          kind: 'test',
          title: quiz.title,
          from: x.lesson.title,
          state: x.state === 'locked' ? 'locked' : 'open',
          ...(x.why ? { why: x.why } : {}),
          ...joinOf(x),
          href: x.state === 'locked' ? '#course/' + x.course.id : '#quiz/' + quiz.id,
          words,
          langs: ['uz'],
          order: 1e6,
        });
      }
    // 🎯 yakuniy test (sotib olish yoki boshlash — o'z sahifasida)
    const main = lessons.find((x) => x.course.id === mainCourse.id)?.course;
    if (main && !moduleOff('exam')) {
      const { title, names } = c.label('courses.final-exam.button', [
        'Yakuniy test',
        'Final exam',
        'Итоговый тест',
      ]);
      out.push({
        id: 'test:exam',
        kind: 'test',
        title,
        names,
        from: main.title,
        state: c.a ? 'open' : 'locked',
        ...(c.a ? {} : { why: 'signed' as const }),
        href: '#course/' + main.id + '/exam',
        words: words + ' imtihon sertifikat exam certificate экзамен сертификат',
        order: 1e6 + 1,
      });
    }
    return out;
  },
};

/* ---------- kutubxona ---------- */
const libraryDocs = (c: SearchContext) =>
  c.once('library', async () => {
    const premium = c.a ? (await premiumState(c.a, c.now)).active : false;
    const [items, mine] = await Promise.all([
      readLibrary(viewerOf(c.a, premium)),
      c.a ? myReading(c.a) : null,
    ]);
    return items.map((x, i): SearchDoc => {
      const book = mine?.books[x.id];
      const kind: SearchKind = x.kind === 'book' || x.kind === 'textbook' ? 'book' : 'guide';
      const why: Partial<Record<NonNullable<typeof x.why>, SearchWhy>> = {
        premium: 'premium',
        course: 'join',
        signed: 'signed',
      };
      return {
        id: kind + ':' + x.id,
        kind,
        title: x.h,
        ...(x.a ? { from: x.a } : {}),
        state: x.locked ? 'locked' : book?.done ? 'done' : book ? 'started' : 'open',
        ...(x.locked && x.why ? { why: why[x.why] } : {}),
        href: '#library/' + x.id,
        words: LIBRARY_KIND[x.kind].name.join(' '),
        ...(x.t ? { parts: [{ text: x.t }] } : {}),
        langs: [x.language || 'uz'],
        order: i,
      };
    });
  });
const library = (kind: 'book' | 'guide'): SearchSource => ({
  kind,
  module: 'library',
  feature: 'library',
  docs: async (c) => (await libraryDocs(c)).filter((d) => d.kind === kind),
});

/* ---------- xizmat ---------- */
const serviceSource: SearchSource = {
  kind: 'service',
  module: 'services',
  feature: 'services',
  docs: async (c) => {
    if (c.play) return [];
    const at = ['uz', 'en', 'ru'].indexOf(c.ui);
    return ((await listedServices()) || []).map((x, i): SearchDoc => ({
      id: 'service:' + x.id,
      kind: 'service',
      title: x.name[at],
      names: [...x.name],
      state: 'open',
      price: priceText(x.price, c.ui),
      href: '#services/xizmat/' + x.id,
      words: 'xizmat buyurtma service order услуга заказ',
      // avval o'qilayotgan tildagi tavsif, keyin qolgan tillari (qidiruv uchun)
      parts: [x.text[at], ...x.text.filter((_, n) => n !== at)]
        .filter(Boolean)
        .map((text) => ({ text })),
      order: i,
    }));
  },
};

/* ---------- grant ---------- */
/** Faqat saytda ochiq (tekshirilgan, muddati o'tmagan) imkoniyatlar — katalogdagi shartning o'zi. */
const grantSource: SearchSource = {
  kind: 'grant',
  module: 'grant-ai',
  docs: async (c) =>
    grantsOn()
      ? (await grantDocs(c.now)).map(({ id, g }, i): SearchDoc => ({
          id: 'grant:' + id,
          kind: 'grant',
          title: g.title,
          state: 'open',
          href: '#grantlar/' + id,
          words: [
            'grant stipendiya yozgi maktab almashinuv stajirovka scholarship internship грант стипендия стажировка',
            g.org,
            ...g.countries.flatMap((x) => COUNTRIES[x] || []),
          ].join(' '),
          parts: [g.about[c.ui], g.about.uz].filter(Boolean).map((text) => ({ text })),
          order: i,
        }))
      : [],
};

/* ---------- e'lon ---------- */
/** E'lon matnining tili belgilanmaydi — yozuvidan aniqlanadi (ўқғҳ — o'zbekcha kirill). */
const langOf = (s: string): Lang => (/[ўқғҳ]/i.test(s) || !/[а-яё]/i.test(s) ? 'uz' : 'ru');
const newsSource: SearchSource = {
  kind: 'news',
  module: 'content',
  docs: async (c) => {
    // hammaga atalganlari va faqat shu odamning o'ziga (guruhiga, kursiga) atalganlari
    const [all, mine] = await Promise.all([
      readNews(c.now),
      c.a && !moduleOff('announcements') ? myAnnouncements(c.a, c.now) : [],
    ]);
    const rows = [...new Map([...mine, ...all].map((x) => [x.id, x])).values()];
    return rows.map((x, i): SearchDoc => {
      const text = String(x.t || '');
      return {
        id: 'news:' + x.id,
        kind: 'news',
        title: x.h || (text.length > 70 ? text.slice(0, 70).replace(/\s+\S*$/, '') + ' …' : text),
        state: 'open',
        href: '#yangiliklar/' + x.id,
        words: 'e’lon yangilik news announcement объявление новость',
        ...(text ? { parts: [{ text }] } : {}),
        langs: [langOf((x.h || '') + ' ' + text)],
        order: i,
      };
    });
  },
};

/* ---------- yordam va ma'lumot sahifalari ---------- */
const HELP = [
  ['about', 'footer.about.link', 'nima qanday sayt platforma imkoniyat'],
  ['contact', 'footer.contact.link', 'yordam savol murojaat muammo help support помощь поддержка'],
  ['team', 'footer.team.link', 'jamoa'],
  ['partners', 'footer.partners.link', 'hamkor'],
  ['brand', 'footer.brand.link', 'logotip rang logo'],
  ['terms', 'footer.terms.link', 'qoida ommaviy oferta shart'],
  ['privacy', 'footer.privacy.link', 'shaxsiy ma’lumot xavfsizlik maxfiy'],
  ['delete-account', 'footer.delete-account.link', 'akkaunt hisob o‘chirish'],
] as const;
type HelpId = (typeof HELP)[number][0];
type HelpText = {
  title: string;
  lead: string;
  cards?: { h: string; p: string }[];
  sections?: LegalDoc['sections'];
};
/** Bo'laklar bitta matnga: gap oxirida belgi bo'lmasa nuqta qo'yiladi. */
const joined = (list: string[]) =>
  list.map((x) => (/[.!?;:,]$/.test(x.trim()) ? x.trim() : x.trim() + '.')).join(' ');
const flat = (d: HelpText) => [
  d.lead,
  ...(d.cards || []).map((x) => joined([x.h, x.p])),
  ...(d.sections || []).map((s) =>
    joined([s.h, ...(s.p || []), ...(s.ul || []), ...(s.ol || []), ...(s.note || [])]),
  ),
];
type HelpTexts = Record<HelpId, Record<Lang, { title: string; parts: SearchPart[] }>>;
let help: HelpTexts | null = null;
function helpTexts(): HelpTexts {
  if (help) return help;
  // operator nomi va pochtasi o'rniga sayt nomi: shaxsiy ma'lumot qidiruvga tushmaydi
  const who = { operator: APP_NAME, email: '', own: standalone() };
  const read: Record<HelpId, (l: Lang) => HelpText> = {
    about: (l) => ABOUT[l],
    contact: (l) => ({ ...CONTACT[l], cards: CONTACT[l].ways }),
    team: (l) => ({ ...TEAM[l], cards: TEAM[l].roles }),
    partners: (l) => PARTNERS[l],
    brand: (l) => BRAND[l],
    terms: (l) => termsDoc(l, APP_NAME),
    privacy: (l) => privacyDoc(l, who),
    'delete-account': (l) => deleteDoc(l, who),
  };
  help = Object.fromEntries(
    HELP.map(([id]) => [
      id,
      Object.fromEntries(
        LEGAL_LANGS.map((l) => {
          const d = read[id](l);
          return [
            l,
            {
              title: d.title,
              parts: flat(d)
                .filter(Boolean)
                .map((text) => ({ text, folded: foldText(text) })),
            },
          ];
        }),
      ),
    ]),
  ) as HelpTexts;
  return help;
}
const helpSource: SearchSource = {
  kind: 'help',
  docs: async (c) =>
    HELP.map(([id, key, words], i): SearchDoc => {
      const all = helpTexts()[id];
      const { title, names } = c.label(key, [all.uz.title, all.en.title, all.ru.title]);
      return {
        id: 'help:' + id,
        kind: 'help',
        title,
        names,
        state: 'open',
        href: '/' + id + '?lang=' + c.ui,
        words,
        parts: all[c.ui].parts,
        order: i,
      };
    }),
};

/* ---------- sayt bo'limlari ---------- */
type Page = {
  id: string;
  href: string;
  key: string;
  def: readonly [string, string, string];
  words?: string;
  /** shu odamning menyusida bormi (components/shell.tsx bilan bir xil shartlar) */
  on?: (c: SearchContext) => boolean | Promise<boolean>;
};
const signed = (c: SearchContext) => !!c.a;
const isAdmin = (c: SearchContext) => c.a?.role === 'admin';
const PAGES: Page[] = [
  { id: 'home', href: '#home', key: 'menu.home.label', def: three('home') },
  {
    id: 'courses',
    href: '#courses',
    key: 'menu.courses.label',
    def: three('courses'),
    words: 'dars mavzu lesson урок',
    on: (c) => !c.shut('lessons'),
  },
  {
    id: 'arena',
    href: '#arena',
    key: 'menu.arena.label',
    def: three('arena'),
    words: 'o‘yin jonli test game quiz игра',
    on: (c) => !c.shut('arena') && !moduleOff('arena'),
  },
  {
    id: 'library',
    href: '#library',
    key: 'menu.library.label',
    def: three('library'),
    words: 'kitob o‘qish book книга',
    on: (c) => !c.shut('library') && !moduleOff('library'),
  },
  {
    id: 'services',
    href: '#services',
    key: 'menu.paid-services.label',
    def: three('services'),
    words: 'buyurtma order заказ',
    on: async (c) =>
      !c.play && !c.shut('services') && !moduleOff('services') && (await listedServices()) !== null,
  },
  {
    id: 'orders',
    href: '#services/mine',
    key: 'services.my-orders.text',
    def: ['Buyurtmalarim', 'My orders', 'Мои заказы'],
    on: async (c) =>
      signed(c) &&
      !c.play &&
      !c.shut('services') &&
      !moduleOff('services') &&
      (await listedServices()) !== null,
  },
  {
    id: 'grants',
    href: '#grantlar',
    key: 'menu.grants.label',
    def: ['Grantlar', 'Grants', 'Гранты'],
    words: 'stipendiya yozgi maktab almashinuv stajirovka scholarship стипендия стажировка',
    on: () => grantsOn(),
  },
  {
    id: 'passport',
    href: '#pasport',
    key: 'menu.passport.label',
    def: ['Men haqimda', 'About me', 'Обо мне'],
    words:
      'cv savollar tavsiya yutuqlar rezyume portfolio resume tajriba ko‘nikma резюме портфолио',
    on: (c) => signed(c) && passportOn(),
  },
  {
    id: 'badges',
    href: '#badges',
    key: 'menu.achievements.label',
    def: three('badges'),
    on: (c) => !c.shut('badges'),
  },
  {
    id: 'ranking',
    href: '#ranking',
    key: 'courses.leaderboard.button',
    def: three('ranking'),
    words: 'ball o‘rin points баллы',
    // kabinet yoqilganda reytingni guruhi tasdiqlangan o'quvchi ko'radi (lib/today.ts seesRanking)
    on: (c) =>
      !!c.a &&
      !c.shut('ranking') &&
      !moduleOff('ranking') &&
      (!cabinetOn() || c.a.role !== 'student' || groupedStudent(c.a)),
  },
  {
    id: 'news',
    href: '#yangiliklar',
    key: 'footer.news.link',
    def: ['So‘nggi yangiliklar', 'Latest news', 'Новости'],
    words: 'e’lon announcement объявление',
    on: () => !moduleOff('content'),
  },
  {
    id: 'profile',
    href: '#profile',
    key: 'menu.account.text',
    def: ['Kabinet', 'Account', 'Кабинет'],
    words: 'profil hisob parol profile password профиль пароль',
    on: signed,
  },
  {
    id: 'settings',
    href: '#profile/sozlamalar',
    key: 'cabinet.settings.title',
    def: ['Sozlamalar', 'Settings', 'Настройки'],
    words: 'parol rasm til password language пароль язык',
    on: (c) => signed(c) && cabinetOn(),
  },
  {
    id: 'app',
    href: '#app',
    key: 'footer.app.link',
    def: ['Telefon ilovasi', 'Phone app', 'Приложение'],
    words: 'o‘rnatish install android установить',
  },
  {
    id: 'teacher',
    href: '#teacher',
    key: 'menu.teacher.label',
    def: three('teacher'),
    words: 'guruh talaba group группа',
    on: (c) => staff(c.a) && !moduleOff('teaching'),
  },
  {
    id: 'accounts',
    href: '#hisoblar',
    key: 'menu.accounts.label',
    def: ['Hisoblar', 'Accounts', 'Аккаунты'],
    on: (c) => standalone() && staff(c.a) && !moduleOff('accounts'),
  },
  {
    id: 'points',
    href: '#ballar',
    key: 'menu.points.label',
    def: ['Ballar', 'Points', 'Баллы'],
    on: (c) => standalone() && staff(c.a) && !moduleOff('lesson-points'),
  },
  {
    id: 'backups',
    href: '#zaxiralar',
    key: 'menu.backups.label',
    def: ['Zaxiralar', 'Backups', 'Копии'],
    on: (c) => standalone() && isAdmin(c) && !moduleOff('backups'),
  },
  {
    id: 'admin',
    href: '#admin',
    key: 'menu.administration.label',
    def: three('admin'),
    on: (c) => isAdmin(c) && !moduleOff('admin'),
  },
];
const pageSource: SearchSource = {
  kind: 'page',
  docs: async (c) => {
    const on = await Promise.all(PAGES.map((p) => (p.on ? p.on(c) : true)));
    return PAGES.filter((_, i) => on[i]).map((p, i): SearchDoc => {
      const { title, names } = c.label(p.key, p.def);
      return {
        id: 'page:' + p.id,
        kind: 'page',
        title,
        names,
        state: 'open',
        href: p.href,
        ...(p.words ? { words: p.words } : {}),
        order: i,
      };
    });
  },
};

export const SOURCES: SearchSource[] = [
  courseSource,
  lessonSource,
  testSource,
  library('book'),
  library('guide'),
  serviceSource,
  grantSource,
  newsSource,
  helpSource,
  pageSource,
];
