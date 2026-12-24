import { failure } from '@/lib/server/http';
import { recordStaffActivity } from '@/lib/server/staff-activity';
import { journalPlatform } from '@/lib/server/admin/journal';
import { dutiesOf, isChief } from '@/lib/server/admin/duties';
import { cmsAccess } from '@/lib/server/cms/access';
import { moduleOff } from '@/lib/server/admin/gate';
import { decidePayment, paymentReview } from '@/lib/server/payment-review';
import { NextRequest, NextResponse, after } from 'next/server';
import { z } from 'zod';
import {
  actor,
  ApiError,
  check,
  sameOrigin,
  staff,
  staffActor as staffActorOf,
  administrator,
} from '@/lib/server/auth';
import { repository, demo, configured, legacyDb } from '@/lib/server/repository';
import { AVATAR_SHOP_DEFAULT } from '@/lib/avatars';
import { standalone, ModuleDisabled } from '@/lib/server/unistay/mode';
import { redactSecrets } from '@/lib/server/unistay/redact';
import { permit, requireStaffMfa } from '@/lib/server/unistay/access';
import {
  boardFilter,
  ownPoints,
  pointsBoard,
  staffRoster,
  topicAccessTree,
} from '@/lib/server/unistay/lesson-points';
import { SESSION_COOKIE } from '@/lib/server/unistay/session-cookie';
import {
  standaloneClosed,
  standaloneActionAllowed,
  standaloneModules,
  standaloneApiAllowed,
  standaloneViewAllowed,
} from '@/lib/unistay/modules';
import { legacyAccess, lessonAccessStates } from '@/lib/server/legacy-access';
import { closedFor, manageLimits, requireFeature } from '@/lib/server/student-limits';
import { r2Configured } from '@/lib/server/r2';
import { studentsHubView } from '@/lib/server/students-hub';
import { forgetGoogleLink, unlinkGoogle } from '@/lib/server/google-link';
import {
  manageReminders,
  publicReminders,
  readReminders,
  remindersForUser,
} from '@/lib/server/reminders';
import { DEFAULT_REMINDERS } from '@/lib/reminders';
import { limitLessonAccess } from '@/lib/student-limits';
import { applyLegacyUpdate } from '@/lib/server/legacy-student';
import {
  cancelCourseRequest,
  courseAccessAdmin,
  courseBoard,
  courseEntry,
  coursePaid,
  courseShop,
  MAIN_COURSE,
  manageCourseAccess,
  paidView,
  requestCourseAccess,
  requirePaidCourse,
  withPrices,
} from '@/lib/server/course-access';
import {
  isMainLesson,
  issueLessonAccess,
  lessonAccessCookie,
  lessonAccessLifetime,
} from '@/lib/server/course-assets';
import type { CourseEntry } from '@/lib/course-access';
import type { Actor, LessonAccess, User } from '@/lib/types';
import { demoTopicAccess, setTopicMode, topicAccessList } from '@/lib/server/topic-access';
import { Platform } from '@/lib/server/platform';
import { Academic, academicRecord } from '@/lib/server/academic';
import {
  accountAvatarView,
  limitBoard,
  avatarAdminView,
  manageAvatars,
  orderAvatar,
  pickAvatar,
  readAvatars,
  releaseStale,
} from '@/lib/server/avatars';
import {
  course,
  modules,
  lessons,
  quiz,
  settings,
  badges,
  catalog,
  extraCourses,
  extraLessons,
  seesCourse,
} from '@/lib/seed';
import { quotaExceeded } from '@/lib/server/quota';
import { dbUnavailable, dbUnavailableMessage } from '@/lib/server/db-health';
import { limitedCatalog } from '@/lib/server/limited';
import { sitePolicy, clearPolicyCache, normalizePolicy } from '@/lib/server/site-policy';
import { announceRows, announceStamp, announceTick } from '@/lib/server/announce';
import { ownRoster } from '@/lib/server/roster';
import { liveGame, manageNews, markNewsSeen, newsSeen, readNews } from '@/lib/server/news';
import { managePromo, readPromo } from '@/lib/server/promo';
import { allVideos, manageVideos, videoTopics } from '@/lib/server/videos';
import { liveAdmin, liveTopUp, manageLive } from '@/lib/server/live-admin';
import {
  LIVE_ANNOUNCE_MS,
  managePush,
  newsPush,
  pushAdmin,
  pushTick,
  topicPush,
  videoPush,
  wantNewsPush,
} from '@/lib/server/push';
import { avatarLibrary, manageLibrary } from '@/lib/server/avatar-library';
import {
  libraryAdmin,
  libraryStats,
  manageLibraryItems,
  myReading,
  readLibrary,
  saveProgress,
  setFavorite,
  viewerOf,
} from '@/lib/server/library';
import {
  managePremium,
  premiumAdmin,
  premiumView,
  setPremiumLook,
  setPremiumMark,
} from '@/lib/server/premium';
import { cabinetOn } from '@/lib/server/cabinet';
import { servicesReady, servicesShown } from '@/lib/server/services';
import { contactsAdmin, manageContacts, socialLinks, travelLook } from '@/lib/server/site-contacts';
import { dbSecurityView, manageDbSecurity } from '@/lib/server/db-security';
import { backupView, manageBackup } from '@/lib/server/backup';
import {
  appAdmin,
  cancelDeletion,
  deletionStatus,
  manageApp,
  requestDeletion,
} from '@/lib/server/app-store';
import {
  manageSiteText,
  manageTopicQuiz,
  siteContentAdmin,
  topicQuiz,
  topicQuizList,
  siteUpdate,
} from '@/lib/server/site-content';
import {
  resetStudentPassword,
  changeStudentPassword,
  initializeStudentPasswords,
  deleteStudent,
  usesInitialCode,
} from '@/lib/server/student-password';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;
async function withCourse(a: Actor, target: { course?: unknown; lessonAccess?: unknown }) {
  if (a.role !== 'student') return;
  const course: CourseEntry = await courseEntry(a).catch(() => ({ ok: false, pending: null }));
  target.course = course;
  if (!course.ok) {
    target.lessonAccess = Object.fromEntries(
      catalog.topics.map((t: { id: string }) => [t.id, { state: 'locked' }]),
    );
    return;
  }
  // 🏅 mustaqil rejim: guruh tasdig'ini kutayotgan va guruhsiz o'quvchi ham ball yig'adi (unistay/lesson-points.ts)
  if (standalone()) {
    target.lessonAccess = lessonAccessStates(await topicAccessTree(), {
      id: a.id,
      group: a.classId || '',
      independent: false,
    });
    return;
  }
  if (!a.id.startsWith('legacy_') && !demo())
    target.lessonAccess = lessonAccessStates(
      (
        await legacyDb()
          .ref('meta/access')
          .get()
          .catch(() => null)
      )?.val(),
      { id: a.id, group: a.classId, independent: course.via !== 'student' },
    );
}
/** 🎚 «Talabalar bilan ishlash» → «Bo'limlar»: talabaga yopilgan bo'limlar va shunga ko'ra mavzular holati
    (taqdimot yopiq — mavzu yopiq; test yopiq — ball beriladigan mavzu 📖 o'qish rejimida). */
async function withLimits(a: Actor, target: { lessonAccess?: unknown; user?: unknown }) {
  if (a.role !== 'student') return;
  const group = (target.user as { classId?: string } | undefined)?.classId;
  const closed = await closedFor(a, group || a.classId);
  if (!closed.length) return;
  if (target.user && typeof target.user === 'object')
    (target.user as { closed?: unknown }).closed = closed;
  if (target.lessonAccess)
    target.lessonAccess = limitLessonAccess(
      target.lessonAccess as Record<string, LessonAccess>,
      closed,
    );
}
/** Demo: «Talabalar bilan ishlash» uchun namunaviy talabalar (jonli bazaga ulanmaydi). */
async function deletedStudentIds() {
  if (demo()) return new Set<string>();
  const records = (await legacyDb().ref('meta/deletedStudentIds').get()).val() || {};
  return new Set(
    Object.keys(records)
      .filter((id) => records[id] === true)
      .map((id) => 'legacy_' + id),
  );
}
function demoToday(id: string, total: number) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return total > 0 && h % 3 ? Math.min(total, (h % 26) + 4) : 0;
}
/** Faqat demo: haftalik reyting uchun barqaror namunaviy ball (kunlikdan kam emas, umumiydan ko'p emas). */
function demoWeek(id: string, total: number) {
  let h = 0;
  for (const c of String(id)) h = (h * 17 + c.charCodeAt(0)) >>> 0;
  return Math.min(total, demoToday(id, total) + (total > 0 ? (h % 40) + 12 : 0));
}
/* Faqat mahalliy demo: talaba ekranlarini ko'rib chiqish uchun namunaviy akademik tarix (jonli bazaga tegmaydi). */
function demoAcademic(user: { id: string }) {
  const now = Date.now();
  const sample = {
    name: 'Madina',
    surname: 'Ergasheva',
    group: 'AP-223',
    status: 'ok',
    total: 186.5,
    topics: {
      m1: { p: 100, s: 18, t: 3900, q: 15, b: 5 },
      m2: { p: 74.2, s: 20, t: 2400, q: 9, b: 3 },
      m3: { p: 12.3, s: 5, t: 600, q: 0, b: 1 },
    },
  };
  const record = academicRecord(user.id.replace(/^legacy_/, ''), sample);
  const access = lessonAccessStates(
    // namunaviy guruh ochilishi (bir daqiqa oldin) + demo o'qituvchi «Mavzular holati»da tanlaganlari
    { m3: { lim: true, g: { 'AP-223': now - 60000 }, s: {}, at: 0 }, ...demoTopicAccess() },
    { id: user.id, group: 'AP-223', independent: false },
    now,
  );
  return {
    user: {
      ...user,
      ...record,
      id: user.id,
      name: (user as { name?: string }).name || record.name,
    },
    lessonAccess: access,
  };
}
/** Umumiy reyting (barcha guruhlar): demo — namunaviy foydalanuvchilar, aks holda asl bazadagi talabalar. */
async function academicBoard() {
  if (demo())
    return (await (await repository()).list('users'))
      .filter((u) => u.role === 'student' && u.learnerType === 'university' && !u.blocked)
      .map((u) => ({
        id: u.id,
        name: u.name,
        classId: u.classId,
        academicPoints: u.academicPoints || 0,
        // Faqat demo: kunlik reyting bo'sh ko'rinmasligi uchun barqaror namunaviy kunlik ball.
        today: demoToday(u.id, u.academicPoints || 0),
        week: demoWeek(u.id, u.academicPoints || 0),
      }))
      .sort((a, b) => b.academicPoints - a.academicPoints || a.name.localeCompare(b.name));
  if (standalone()) return pointsBoard();
  return new Academic(await repository()).publicBoard();
}
function lessonResponse(content: unknown, topic: string) {
  const response = NextResponse.json(content, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
  response.cookies.set(lessonAccessCookie(topic), issueLessonAccess(topic), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: lessonAccessLifetime,
  });
  return response;
}
/** 🧩 Mustaqil rejim: menyuda yopiq bo'limlar va yoqilgan modullar ro'yxati (brauzer shu bo'yicha yashiradi). */
function withStandalone<T extends object>(state: T) {
  if (!standalone()) return state;
  const user = (state as { user?: unknown }).user as { closed?: string[] } | undefined;
  if (user && typeof user === 'object')
    user.closed = Array.from(new Set([...(user.closed || []), ...standaloneClosed()]));
  // 🙈 PIN, xesh, telefon, push obunasi kabi maydonlar hech qachon brauzerga ketmaydi
  return redactSecrets({
    ...state,
    enabledModules: standaloneModules(),
    closed: standaloneClosed(),
  });
}
export async function GET(req: NextRequest) {
  try {
    if (standalone() && !standaloneViewAllowed(req.nextUrl.searchParams.get('view')))
      throw new ModuleDisabled(req.nextUrl.searchParams.get('view') || '');
    if (req.nextUrl.searchParams.get('view') === 'topicAccess') {
      const a = await staffActorOf(req);
      staff(a);
      return NextResponse.json(await topicAccessList(), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'siteSettings') {
      const a = await staffActorOf(req);
      administrator(a);
      return NextResponse.json(
        normalizePolicy(demo() ? null : (await legacyDb().ref('meta/platformPolicy').get()).val()),
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    if (req.nextUrl.searchParams.get('view') === 'loginDesign') {
      // O'qituvchi «Dizayn kutubxonasi»da tanlagan kirish oynasi (meta/design). Tanlanmagan bo'lsa — raketa.
      const saved = demo()
        ? null
        : ((
            await legacyDb()
              .ref('meta/design/login')
              .get()
              .catch(() => null)
          )?.val() as unknown);
      return NextResponse.json(
        { login: saved === 'workspace' ? 'workspace' : 'rocket' },
        { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300' } },
      );
    }
    if (req.nextUrl.searchParams.get('view') === 'news') {
      // 📢 E'lonlar oynasi va ⚡ keyingi jonli test — ochiq ma'lumot, qisqa muddat keshlanadi.
      const rows = await announceRows().catch(() => null);
      // 📢 rejalashtirilgan e'lon vaqti kelgan bo'lsa — bildirishnomasi javobdan keyin yuboriladi
      if (rows) after(() => announceTick(Date.now(), rows).catch(() => {}));
      const [news, live, promo, reminders] = await Promise.all([
        readNews(Date.now(), rows),
        liveGame(),
        readPromo().catch(() => []),
        // 🔔 bosh sahifadagi «Eslatmalar» (administrator yozganlari va avtomatik eslatmalar sozlamasi)
        // (faqat hammaga atalganlari — guruh va talabaga atalganlari foydalanuvchining o'z ma'lumotida)
        publicReminders().catch(() => DEFAULT_REMINDERS),
      ]);
      // Jonli test jadvali o'z-o'zidan to'lib tursin (6 soatda ko'pi bilan bir marta, javobdan keyin).
      if (!demo()) after(() => liveTopUp().catch(() => {}));
      // 🔔 Jonli test e'loni (14 soat oldin) va eslatmasi (boshlanishidan oldin) — obuna bo'lganlarga, har o'yinga
      // bir martadan (vaqti kelmagan bo'lsa pushTick bazaga ham tegmaydi).
      if (live && live.start - Date.now() < LIVE_ANNOUNCE_MS && live.start > Date.now())
        after(() => pushTick(Date.now(), live).catch(() => {}));
      return NextResponse.json(
        {
          news,
          live,
          promo,
          reminders,
          // 📢 tanlangan auditoriyaga e'lon bor (belgi o'zgarsa brauzer /api/announcements dan o'zinikini oladi)
          mine: rows ? announceStamp(rows) : '',
          now: Date.now(),
        },
        { headers: { 'Cache-Control': 'public, max-age=20, s-maxage=20' } },
      );
    }
    if (req.nextUrl.searchParams.get('view') === 'reminders') {
      // 🔔 «Sayt boshqaruvi → 📢 E'lonlar»dagi eslatmalar boshqaruvi
      administrator(await actor(req, true));
      return NextResponse.json(await readReminders(), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'libraryStats') {
      // 📊 Sayt boshqaruvi → Kutubxona: kitoblar bo'yicha o'qish statistikasi
      return NextResponse.json(await libraryStats(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'libraryAdmin') {
      // 📚 10: materiallar holati bilan (kutubxona mas'uli, moderator, administrator)
      return NextResponse.json(await libraryAdmin(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'reminderTargets') {
      // 🔔 eslatma kimga: guruhlar va talabalar ro'yxati (administrator)
      const a = await staffActorOf(req);
      administrator(a);
      const roster = demo()
        ? await ownRoster()
        : standalone()
          ? await staffRoster(a)
          : await new Academic(await repository()).roster(a).catch(() => []);
      const count = new Map<string, number>();
      for (const s of roster)
        if (s.classId && s.learnerType !== 'independent')
          count.set(s.classId, (count.get(s.classId) || 0) + 1);
      return NextResponse.json(
        {
          groups: [...count.entries()]
            .sort((x, y) => x[0].localeCompare(y[0]))
            .map(([name, n]) => ({ name, n })),
          students: roster
            .map((s) => ({ id: s.id, name: s.name, group: s.classId || '' }))
            .sort((x, y) => x.name.localeCompare(y.name)),
        },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    if (req.nextUrl.searchParams.get('view') === 'newsSeen') {
      // 📣 qaysi katta e'lonlarni o'qigan — shaxsiy ma'lumot, keshlanmaydi
      return NextResponse.json(await newsSeen(await actor(req, true)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'academic') {
      const a = await actor(req, true);
      if ((await sitePolicy()).maintenance) administrator(a);
      // 🐘 mustaqil rejimda ro'yxatdan o'tish hammaga ochiq: o'quvchiga faqat o'z guruhi, o'qituvchiga — o'z
      // guruhlari, administratorga — hammasi. Avatarlar — «content» moduli yoqilganda.
      if (standalone()) {
        const [board, seen] = await Promise.all([pointsBoard(), boardFilter(a)]);
        const headers = { 'Cache-Control': 'private, no-store' };
        if (!standaloneActionAllowed('avatarPick'))
          return NextResponse.json(
            {
              leaderboard: board.filter(seen),
              avatars: { owners: {}, catalog: [], shop: AVATAR_SHOP_DEFAULT, me: null },
            },
            { headers },
          );
        const [stored, catalog] = await Promise.all([readAvatars(), avatarLibrary()]);
        const avatars = await releaseStale(board, stored, catalog).catch(() => stored);
        return NextResponse.json(
          limitBoard(await accountAvatarView(a, board, avatars, catalog), seen, a.id),
          { headers },
        );
      }
      const [board, stored, catalog] = await Promise.all([
        academicBoard(),
        readAvatars(),
        avatarLibrary(),
      ]);
      // 🔄 huquqi tugaganlarning (top-10 dan tushgan, obuna/sotib olingan muddati tugagan) avatari bo'shatiladi
      const avatars = await releaseStale(board, stored, catalog).catch(() => stored);
      // Reyting qatorlarida amaldagi avatar; talabaga — o'rni va avatar tanlash huquqi; kutubxona ro'yxati.
      return NextResponse.json(await accountAvatarView(a, board, avatars, catalog), {
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'liveAdmin') {
      return NextResponse.json(await liveAdmin(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'topicQuizzes') {
      const a = await staffActorOf(req);
      administrator(a);
      const t = req.nextUrl.searchParams.get('t');
      if (t) {
        check(isMainLesson(t), 404, 'Mavzu topilmadi.');
        return lessonResponse({ saved: await topicQuiz(t) }, t);
      }
      return NextResponse.json(
        { topics: await topicQuizList() },
        {
          headers: { 'Cache-Control': 'private, no-store' },
        },
      );
    }
    if (req.nextUrl.searchParams.get('view') === 'library') {
      // 📚 Kutubxona: hamma ko'radi; 💎 manbalarning havolasi faqat obunachiga (mehmon — obunasiz)
      const a = await actor(req, true).catch(() => null);
      // 🎚 guruh yoki talabaga kutubxona yopilgan bo'lsa
      if (a) await requireFeature(a, 'library');
      const [p, mine] = await Promise.all([
        a ? premiumView(a) : null,
        // 📊 o'z o'qishi: kitoblar bo'yicha oxirgi sahifa va vaqt, kunlar bo'yicha vaqt
        a ? myReading(a).catch(() => null) : null,
      ]);
      return NextResponse.json(
        {
          items: await readLibrary(viewerOf(a, !!p?.state.active)),
          premium: p?.state || null,
          info: p?.info || null,
          mine,
          // ☁️ kitob fayllari qayerda saqlanadi (administrator yuklash formasi uchun)
          storage: r2Configured() ? 'r2' : 'db',
        },
        { headers: { 'Cache-Control': 'private, no-store' } },
      );
    }
    if (req.nextUrl.searchParams.get('view') === 'premium') {
      return NextResponse.json(await premiumView(await actor(req, true)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'courseAccessAdmin') {
      const boss = await staffActorOf(req);
      return NextResponse.json(
        // 🐘 «Kurslar va narxlar»: hamma kurslar ro'yxati
        req.nextUrl.searchParams.get('list')
          ? await courseBoard(boss)
          : await courseAccessAdmin(boss, req.nextUrl.searchParams.get('course') || undefined),
        {
          headers: { 'Cache-Control': 'private, no-store' },
        },
      );
    }
    if (req.nextUrl.searchParams.get('view') === 'premiumAdmin') {
      return NextResponse.json(await premiumAdmin(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'paymentReview') {
      return NextResponse.json(await paymentReview(await actor(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'backup') {
      // 💾 Sayt boshqaruvi → Zaxira nusxalar (lib/server/backup.ts)
      return NextResponse.json(await backupView(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'dbSecurity') {
      // 🔐 Sayt boshqaruvi → Baza xavfsizligi (lib/server/db-security.ts)
      return NextResponse.json(await dbSecurityView(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'siteContacts') {
      return NextResponse.json(await contactsAdmin(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'appAdmin') {
      return NextResponse.json(await appAdmin(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'deletion') {
      // 🗑 hisobni o'chirish so'rovi holati (profil sahifasi)
      return NextResponse.json(await deletionStatus(await actor(req, true)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'pushAdmin') {
      return NextResponse.json(await pushAdmin(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'videos') {
      administrator(await staffActorOf(req));
      return NextResponse.json(await allVideos(), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'siteContent') {
      return NextResponse.json(await siteContentAdmin(await staffActorOf(req)), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'avatarAdmin') {
      const a = await staffActorOf(req);
      administrator(a);
      const [board, stored, catalog] = await Promise.all([
        academicBoard(),
        readAvatars(),
        avatarLibrary(),
      ]);
      const avatars = await releaseStale(board, stored, catalog).catch(() => stored);
      return NextResponse.json(avatarAdminView(board, avatars, catalog), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    // Existing presentations retain the original RTDB group/access checks and
    // remain available without a Firestore profile or an XP write.
    if (req.nextUrl.searchParams.get('view') === 'legacyLesson') {
      const a = await actor(req, true);
      // 🎚 guruh yoki talabaga taqdimotlar yopilgan bo'lsa — dars ochilmaydi
      await requireFeature(a, 'lessons');
      const wanted = req.nextUrl.searchParams.get('lesson');
      // 📚 Qo'shimcha fan (restoran kursi): yopiq bo'lsa, faqat o'qituvchi va administrator ochadi.
      const extra = extraLessons.find((l) => l.id === wanted);
      if (extra) {
        const owner = extraCourses.find((c) => c.id === extra.courseId);
        check(owner, 404, 'Asl dars topilmadi');
        // ⏳ tayyorlanayotgan darsda taqdimot yo'q — faqat reja (sahifaning o'zi ko'rsatadi)
        check(!extra.draft, 404, 'Bu mashg‘ulot hali tayyorlanmoqda.');
        if (await coursePaid(owner!.id)) {
          // 💳 pullik kurs: administrator yoki u ruxsat bergan qatnashchi
          await requirePaidCourse(a, owner!.id);
          return lessonResponse(extra, extra.id);
        }
        // 🔒 yopiq kurs: faqat o'qituvchi va administrator. Tejamkor (readOnly) so'rovda Firestore'dagi rol
        // ko'rinmaydi — bir marta tekshiriladi
        let role = a.role;
        if (role === 'student')
          role =
            (
              (await (await repository()).get('users', a.id).catch(() => null)) as {
                role?: typeof role;
              } | null
            )?.role || role;
        check(seesCourse(owner!, role), 403, 'Bu fan hali ochilmagan.');
        check(role !== 'student' || !owner!.closed, 403, 'Bu fan hali ochilmagan.');
        return lessonResponse(extra, extra.id);
      }
      const lesson = lessons.find((l) => l.id === wanted);
      check(lesson?.legacyFile, 404, 'Asl dars topilmadi');
      await legacyAccess(a, lesson!);
      // 🐘 mustaqil rejim: dars ochilgani talabaning o'qish tarixiga (progress) yoziladi — qayta kirganda ko'rinadi
      if (standalone() && a.role === 'student') {
        const service = new Platform(await repository(), () => Date.now(), legacyAccess);
        await service.act(a, 'enroll', { courseId: lesson!.courseId });
        await service.act(a, 'beginLesson', { lessonId: lesson!.id });
      }
      return lessonResponse(lesson, lesson!.id);
    }
    // Asl taqdimotdan chiqqanda: faqat talabaning asl bazadagi akademik yozuvi (Firestore'siz, kvota sarflanmaydi).
    if (req.nextUrl.searchParams.get('view') === 'me') {
      const a = await actor(req, true);
      const headers = { 'Cache-Control': 'private, no-store' };
      if (demo())
        return NextResponse.json(
          a.role === 'student' ? demoAcademic(a as unknown as { id: string }) : {},
          { headers },
        );
      if (!a.id.startsWith('legacy_')) return NextResponse.json({}, { headers });
      const record = (
        await legacyDb()
          .ref('students/' + a.id.slice(7))
          .get()
      ).val();
      if (!record) return NextResponse.json({}, { headers });
      const out: { user: unknown; lessonAccess?: unknown; course?: unknown } = {
        user: academicRecord(a.id.slice(7), record),
      };
      if (a.role === 'student') {
        out.lessonAccess = lessonAccessStates(
          (
            await legacyDb()
              .ref('meta/access')
              .get()
              .catch(() => null)
          )?.val(),
          {
            id: a.id.slice(7),
            group: String(record.group || ''),
            independent: record.learnerType === 'independent',
          },
        );
        await withCourse(a, out);
      }
      return NextResponse.json(out, { headers });
    }
    const mode = standalone()
      ? 'standalone'
      : demo()
        ? 'demo'
        : configured()
          ? 'firebase'
          : 'legacy';
    if (mode === 'legacy') {
      const { questions, ...q } = quiz;
      void questions;
      return NextResponse.json({
        courses: [course],
        modules,
        lessons,
        quizzes: [q],
        settings,
        badges,
        mode,
      });
    }
    const service = new Platform(await repository()),
      hasSession = standalone()
        ? req.cookies.has(SESSION_COOKIE)
        : req.cookies.has('sq-demo') || !!req.headers.get('authorization');
    if (!hasSession)
      return NextResponse.json(
        withStandalone({
          ...(await withPrices(await service.publicData())),
          mode,
          // 💳 pullik kurslar: mehmonga narx ko'rinadi, darslar — kirib, ruxsat olgach
          paid: await paidView().catch(() => ({})),
          courseShop: await courseShop(MAIN_COURSE),
          servicesShown: await servicesShown().catch(() => false),
          social: await socialLinks(),
          travel: await travelLook(),
        }),
      );
    const a = await actor(req);
    if (req.nextUrl.searchParams.get('view') === 'roster') {
      staff(a);
      return NextResponse.json({
        users: demo()
          ? []
          : standalone()
            ? await staffRoster(a)
            : await new Academic(await repository()).roster(a),
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'studentsHub') {
      // 👥 «Talabalar bilan ishlash»: talabalar, bo'limlar, baholar, obuna, kurs va avatar ruxsati bitta ko'rinishda
      staff(a);
      const roster = demo()
        ? await ownRoster()
        : standalone()
          ? await staffRoster(a)
          : await new Academic(await repository()).roster(a).catch(() => []);
      return NextResponse.json(await studentsHubView(a, roster), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (req.nextUrl.searchParams.get('view') === 'leaderboard') {
      // 🏆 guruh yoki talabaga «Reyting» yopilgan bo'lsa — ko'rsatilmaydi
      if ((await closedFor(a)).includes('ranking')) return NextResponse.json({ leaderboard: [] });
      const [leaderboard, deleted] = await Promise.all([
        service.leaderboard(
          a,
          req.nextUrl.searchParams.get('period') || 'all',
          req.nextUrl.searchParams.get('course') || '',
        ),
        deletedStudentIds(),
      ]);
      return NextResponse.json({
        leaderboard: leaderboard.filter((user) => !deleted.has(user.id)),
      });
    }
    const state = await service.state(
      a,
      req.nextUrl.searchParams.get('view') === 'staff',
      req.nextUrl.searchParams.get('reports') === '1',
    );
    const staffState = state as typeof state & {
      users?: { id: string }[];
      allProgress?: { userId: string; lessonId?: string }[];
      allAttempts?: { userId: string }[];
    };
    if (staffState.allProgress)
      staffState.allProgress = staffState.allProgress.filter((p) => p.lessonId !== 'm7');
    if (configured() && staffState.users?.length) {
      const deleted = await deletedStudentIds();
      staffState.users = staffState.users.filter((user) => !deleted.has(user.id));
      if (staffState.allProgress)
        staffState.allProgress = staffState.allProgress.filter((row) => !deleted.has(row.userId));
      if (staffState.allAttempts)
        staffState.allAttempts = staffState.allAttempts.filter((row) => !deleted.has(row.userId));
    }
    if (configured()) {
      const noticeSnapshot = await legacyDb()
        .ref('meta/announcements')
        .get()
        .catch(() => null);
      const notices = noticeSnapshot?.val() || {};
      state.notifications.push(
        ...Object.values(notices)
          .filter((v: any) => v && v.at)
          .map((v: any) => ({
            id: 'legacy-ann-' + v.at,
            userId: a.id,
            title: String(v.text || v.poll?.q || 'Ustozdan e’lon').slice(0, 15000),
            createdAt: Number(v.at),
            legacy: true,
          })),
      );
    }

    if (configured() && a.id.startsWith('legacy_')) {
      const record = (
        await legacyDb()
          .ref('students/' + a.id.slice(7))
          .get()
      ).val();
      if (record) {
        Object.assign(state.user, academicRecord(a.id.slice(7), record));
        // 🔑 1111 bilan kirgan (yoki paroli hali 1111) — «Parolni almashtiring» oynasi majburiy chiqadi
        (state.user as { mustChangePassword?: boolean }).mustChangePassword =
          a.role === 'student' &&
          (await usesInitialCode(a.id.slice(7), a.uid, record).catch(() => false));
        if (a.role === 'student')
          (state as { lessonAccess?: unknown }).lessonAccess = lessonAccessStates(
            (
              await legacyDb()
                .ref('meta/access')
                .get()
                .catch(() => null)
            )?.val(),
            {
              id: a.id.slice(7),
              group: String(record.group || ''),
              independent: record.learnerType === 'independent',
            },
          );
      }
    }
    if (demo() && a.role === 'student' && state.user)
      Object.assign(state, demoAcademic(state.user as { id: string }));
    // 🏅 mustaqil rejim: ball, o'qish tarixi va o'qituvchi baholari — lesson_points jadvalidan
    if (standalone() && a.role === 'student' && state.user)
      Object.assign(state.user, await ownPoints(a));
    await withCourse(a, state as { course?: unknown; lessonAccess?: unknown });
    await withLimits(a, state as { lessonAccess?: unknown; user?: unknown });
    // 🔔 shu foydalanuvchining guruhiga yoki o'ziga atalgan eslatmalar (hammaga atalganlari — view=news da)
    (state as { reminders?: unknown }).reminders = await remindersForUser({
      id: a.id,
      group: (state.user as { classId?: string } | undefined)?.classId || a.classId,
    }).catch(() => []);
    // 💳 pullik kurslar (restoran kursi): kira oladimi, so'rov holati, narx
    (state as { paid?: unknown }).paid = await paidView(a).catch(() => ({}));
    // 💼 pullik xizmatlar vaqtincha yopiq bo'lsa — menyuda ko'rinmaydi
    (state as { servicesShown?: boolean }).servicesShown = await servicesShown().catch(() => false);
    // 🔗 pastki qismdagi ijtimoiy tarmoq belgilari (administrator kiritganlari)
    (state as { social?: unknown }).social = await socialLinks();
    // ✈️ menyudagi «Travel» tugmasi (administrator yoqqan bo'lsa)
    (state as { travel?: unknown }).travel = await travelLook();
    // 🧑‍💼 qo'shimcha vakolatlar (menyuda «Boshqaruv» shu bo'yicha chiqadi; ruxsat har so'rovda serverda tekshiriladi)
    if (state.user) {
      const duties = await dutiesOf(a).catch(() => []);
      if (duties.length) (state.user as { duties?: string[] }).duties = duties;
      if (a.role === 'admin' && (await isChief(a).catch(() => false)))
        (state.user as { chief?: boolean }).chief = true;
      // 🎨 10.1: kontent vakolatlari («Dizayn va kontent» va tahrirlash tugmasi shu bo'yicha ko'rinadi)
      const cms = moduleOff('cms') ? [] : (await cmsAccess(a).catch(() => null))?.perms || [];
      if (cms.length) (state.user as { cms?: string[] }).cms = cms;
    }
    // 🎉 tayyor ishlar (natija yuborilgan, yakunlanmagan) — saytga har kirganda oyna chiqadi
    const ready = await servicesReady(a).catch(() => []);
    if (ready.length) (state as { servicesReady?: unknown }).servicesReady = ready;
    return NextResponse.json(
      withStandalone({
        ...(await withPrices(state as { courses?: unknown })),
        mode,
        // 🗂 12: shaxsiy kabinet va «Bugun»dagi eng muhim ish (modul yopiq bo'lsa — hech narsa o'zgarmaydi)
        ...(cabinetOn() ? { cabinet: true } : {}),
        courseShop: await courseShop(MAIN_COURSE),
        ...(a.role === 'admin' && !standalone()
          ? { legacyMigration: await (await repository()).get('migrations', 'legacy-v1') }
          : {}),
      }),
    );
  } catch (e) {
    if (quotaExceeded(e) && !demo() && req.nextUrl.searchParams.get('view') === 'roster') {
      try {
        const a = await actor(req, true);
        staff(a);
        return NextResponse.json({ users: await new Academic(await repository()).roster(a) });
      } catch (authError) {
        return failure(authError);
      }
    }
    // 🌩 Google bazasi javob bermasa ham (kvota yoki uzilish) — ruxsat etilgan ochiq darslar nusxasi beriladi
    const outage = !quotaExceeded(e) && dbUnavailable(e) && !standalone();
    if (
      (quotaExceeded(e) || outage) &&
      !demo() &&
      !['academic', 'roster', 'leaderboard', 'legacyLesson', 'siteSettings'].includes(
        req.nextUrl.searchParams.get('view') || '',
      )
    ) {
      try {
        const a = req.headers.get('authorization')
          ? await actor(req, true).catch((x) => {
              // seansni tekshirib bo'lmadi (baza ishlamayapti) — mehmon sifatida ochiq darslar
              if (dbUnavailable(x)) return undefined;
              throw x;
            })
          : undefined;
        const limited = limitedCatalog(a, outage ? dbUnavailableMessage : undefined);
        try {
          if (a?.id.startsWith('legacy_') && limited.user) {
            const original = (
              await legacyDb()
                .ref('students/' + a.id.slice(7))
                .get()
            ).val();
            if (original) {
              Object.assign(limited.user, academicRecord(a.id.slice(7), original));
              if (a.role === 'student')
                (limited as { lessonAccess?: unknown }).lessonAccess = lessonAccessStates(
                  (
                    await legacyDb()
                      .ref('meta/access')
                      .get()
                      .catch(() => null)
                  )?.val(),
                  {
                    id: a.id.slice(7),
                    group: String(original.group || ''),
                    independent: original.learnerType === 'independent',
                  },
                );
            }
          }
        } catch (x) {
          // eski baza ham ishlamayapti — ballar va ruxsatlarsiz, faqat ochiq darslar
          if (!dbUnavailable(x)) throw x;
        }
        if (a && limited.user) {
          await withCourse(a, limited as { course?: unknown; lessonAccess?: unknown }).catch(
            () => {},
          );
          await withLimits(a, limited as { lessonAccess?: unknown; user?: unknown }).catch(
            () => {},
          );
        }
        return NextResponse.json(
          { ...limited, courseShop: await courseShop(MAIN_COURSE) },
          { headers: { 'Cache-Control': 'no-store' } },
        );
      } catch (authError) {
        return failure(authError);
      }
    }
    return failure(e, req);
  }
}
/** 🧾 Boshqaruv amali muvaffaqiyatli bo'lsa — jurnalga kim, qachon, qaysi maydonlarni o'zgartirgani yoziladi
    (qiymat, matn va shaxsiy ma'lumot yozilmaydi — lib/server/admin/journal.ts). */
export async function POST(req: NextRequest) {
  const seen: { action?: string; input?: unknown; actor?: Actor } = {};
  const res = await perform(req, seen);
  if (res.ok && seen.actor && seen.action)
    await journalPlatform(seen.actor, seen.action, seen.input).catch(() => {});
  return res;
}
async function perform(
  req: NextRequest,
  seen: { action?: string; input?: unknown; actor?: Actor },
): Promise<NextResponse> {
  const staffActor = async (r: NextRequest) => (seen.actor = await staffActorOf(r));
  try {
    sameOrigin(req);
    check(Number(req.headers.get('content-length') || 0) < 128000, 413, 'So‘rov juda katta');
    const input = await req.text();
    check(input.length < 128000, 413, 'So‘rov juda katta');
    const p = z.object({ action: z.string().max(40), input: z.unknown() }).parse(JSON.parse(input));
    seen.action = p.action;
    seen.input = p.input;
    if (standalone()) {
      if (!standaloneActionAllowed(p.action)) throw new ModuleDisabled(p.action);
      // 🔐 xodim amali ikki bosqichli kirishsiz bajarilmaydi (unistay/access.ts)
      requireStaffMfa(await actor(req), p.action);
    }
    if (p.action === 'siteSettings') {
      const a = await staffActor(req);
      administrator(a);
      check(!demo(), 409, 'Demo sozlamalari jonli bazani o‘zgartirmaydi.');
      const policy = normalizePolicy(
        z
          .object({
            maintenance: z.boolean(),
            publicLeaderboard: z.boolean(),
            allowInitialCode: z.boolean(),
          })
          .strict()
          .parse(p.input),
      );
      await legacyDb().ref('meta/platformPolicy').set(policy);
      clearPolicyCache();
      return NextResponse.json({ ok: true });
    }
    if (p.action === 'news') {
      const a = await staffActor(req);
      // 📲 «Telefonlarga ham yuborilsin» — e'lon yozilgach, javobni kutmasdan obuna bo'lganlarga bildirishnoma
      // (belgi yuborilmagan bo'lsa — «🔔 Bildirishnomalar»dagi «Yangi e'lon» sozlamasi hal qiladi)
      const raw = (p.input || {}) as Record<string, unknown>;
      const { push: wantPush, ...input } = raw;
      const push = raw.op === 'add' && (await wantNewsPush(wantPush));
      const r = await manageNews(a, input);
      if (push && 'id' in r && r.id)
        after(() => newsPush(a, String(raw.h || ''), String(raw.t || '')).catch(() => {}));
      return NextResponse.json(r);
    }
    if (p.action === 'newsSeen') {
      return NextResponse.json(await markNewsSeen(await actor(req, true), p.input));
    }
    if (p.action === 'promo') {
      return NextResponse.json(await managePromo(await staffActor(req), p.input));
    }
    if (p.action === 'videos') {
      const a = await staffActor(req);
      const r = await manageVideos(a, p.input);
      // 📺 yangi video — talabalarga bildirishnoma (sozlamada yoqilgan bo'lsa)
      const v = (p.input || {}) as { op?: string; t?: string; title?: string };
      const topic = v.op === 'add' ? videoTopics().find((x) => x.id === v.t) : undefined;
      if (topic && !(await coursePaid(topic.courseId)) && !topic.closed)
        after(() =>
          videoPush(topic, typeof v.title === 'string' ? v.title.trim() : undefined).catch(
            () => {},
          ),
        );
      return NextResponse.json(r);
    }
    if (p.action === 'library') {
      return NextResponse.json(await manageLibraryItems(await staffActorOf(req), p.input), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (p.action === 'libraryFavorite') {
      // ❤️ sevimli kitoblar
      const a = await actor(req, true);
      await requireFeature(a, 'library');
      return NextResponse.json(await setFavorite(a, p.input));
    }
    if (p.action === 'libraryProgress') {
      // 📖 kitob o'qilmoqda: oxirgi sahifa va o'qish vaqti (o'quvchi brauzeri har ~20 soniyada yuboradi)
      const a = await actor(req, true);
      await requireFeature(a, 'library');
      return NextResponse.json(await saveProgress(a, p.input));
    }
    if (p.action === 'premiumAdmin') {
      return NextResponse.json(await managePremium(await staffActor(req), p.input));
    }
    if (p.action === 'paymentReview') {
      const a = await actor(req);
      await decidePayment(a, p.input);
      return NextResponse.json(await paymentReview(a), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }
    if (p.action === 'premiumMark') {
      // 🏅 obunachi ism yonidagi belgisini o'z rasmiga almashtiradi (yoki asl belgiga qaytaradi)
      return NextResponse.json(
        await setPremiumMark(await actor(req, true), (p.input as { img?: unknown })?.img ?? null),
      );
    }
    if (p.action === 'premiumLook') {
      // 💎 obunachi profil bezagini tanlaydi
      return NextResponse.json(
        await setPremiumLook(await actor(req, true), (p.input as { look?: string })?.look),
      );
    }
    if (p.action === 'courseAccessAdmin') {
      const a = await staffActor(req),
        result = await manageCourseAccess(a, p.input);
      const input = p.input as { op: string; uid?: string };
      await recordStaffActivity(
        a,
        'course:' + input.op,
        result.course + (input.uid ? ' · ' + input.uid : ''),
      ).catch(() => {});
      return NextResponse.json(result);
    }
    if (p.action === 'courseRequest') {
      // 🔑 talaba bo'lmagan foydalanuvchi: «Kursga ruxsat so'rash» yoki so'rovni bekor qilish
      const a = await actor(req, true);
      const v = (p.input || {}) as {
        op?: unknown;
        note?: unknown;
        course?: unknown;
        group?: unknown;
      };
      const course = typeof v.course === 'string' && v.course ? v.course : undefined;
      return NextResponse.json(
        v.op === 'cancel'
          ? await cancelCourseRequest(a, course)
          : await requestCourseAccess(a, {
              ...(typeof v.note === 'string' && v.note.trim() ? { note: v.note } : {}),
              ...(course ? { course } : {}),
              // 🎓 kursni boshlaganda «Talabaman» — guruh bilan yozilish
              ...(typeof v.group === 'string' && v.group.trim() ? { group: v.group } : {}),
            }),
      );
    }
    if (p.action === 'backup') {
      return NextResponse.json(await manageBackup(await staffActor(req), p.input));
    }
    if (p.action === 'dbSecurity') {
      return NextResponse.json(await manageDbSecurity(await staffActor(req), p.input));
    }
    if (p.action === 'siteContacts') {
      return NextResponse.json(await manageContacts(await staffActor(req), p.input));
    }
    if (p.action === 'appAdmin') {
      return NextResponse.json(await manageApp(await staffActor(req), p.input));
    }
    if (p.action === 'deletion') {
      // 🗑 foydalanuvchi hisobini o'chirishni so'raydi yoki so'rovni bekor qiladi
      const a = await actor(req, true);
      const v = (p.input || {}) as { op?: unknown; reason?: unknown };
      return NextResponse.json(
        v.op === 'cancel'
          ? await cancelDeletion(a)
          : await requestDeletion(a, {
              confirm: v.op === 'request' ? true : undefined,
              ...(typeof v.reason === 'string' && v.reason.trim() ? { reason: v.reason } : {}),
            }),
      );
    }
    if (p.action === 'pushAdmin') {
      return NextResponse.json(await managePush(await staffActor(req), p.input));
    }
    if (p.action === 'avatarLibrary') {
      return NextResponse.json({ catalog: await manageLibrary(await staffActor(req), p.input) });
    }
    if (p.action === 'siteText') {
      return NextResponse.json(await manageSiteText(await staffActor(req), p.input));
    }
    if (p.action === 'topicQuiz') {
      return NextResponse.json(await manageTopicQuiz(await staffActor(req), p.input));
    }
    if (p.action === 'liveAdmin') {
      const r = await manageLive(await staffActor(req), p.input);
      // 📅 o'yin tuzilsa yoki ko'chirilsa — e'lon (vaqti kelgan bo'lsa) darhol ketadi
      after(() => pushTick().catch(() => {}));
      return NextResponse.json(r);
    }
    if (p.action === 'avatarPick' || p.action === 'avatarAdmin' || p.action === 'avatarOrder') {
      const a = await actor(req, true);
      if ((await sitePolicy()).maintenance) administrator(a);
      const [board, catalog] = await Promise.all([academicBoard(), avatarLibrary()]);
      const view: object =
        p.action === 'avatarPick'
          ? await pickAvatar(a, board, p.input, catalog)
          : p.action === 'avatarOrder'
            ? await orderAvatar(a, board, p.input, catalog)
            : await manageAvatars(a, board, p.input, catalog);
      return NextResponse.json(standalone() ? limitBoard(view, await boardFilter(a), a.id) : view);
    }
    if (p.action === 'topicMode') {
      const a = await staffActor(req);
      staff(a);
      // mustaqil rejim: xodim amali — ikki bosqichli kirish shart
      if (standalone()) permit(a, 'grades', 'update');
      const id = String((p.input as { topic?: unknown } | null)?.topic ?? '');
      const before = (await topicAccessList()).topics.find((x) => x.id === id);
      const r = await setTopicMode(p.input);
      // 🟢 mavzu ochildi (yoki yopiqdan o'qish rejimiga o'tdi) — talabalarga bildirishnoma
      const after_ = r.topics.find((x) => x.id === id);
      if (after_)
        await recordStaffActivity(
          a,
          'topic:' + after_.state,
          'tad-asoslari · ' + after_.id + ' · ' + after_.title,
        ).catch(() => {});
      if (
        // mustaqil rejimda bildirishnomalar moduli yoqilgandagina
        (!standalone() || standaloneApiAllowed('/api/push')) &&
        before &&
        after_ &&
        before.state !== after_.state &&
        (after_.state === 'open' || (after_.state === 'read' && before.state === 'lock'))
      )
        after(() => topicPush(after_).catch(() => {}));
      return NextResponse.json(r);
    }
    if (p.action === 'reminders') {
      // 🔔 bosh sahifadagi eslatmalarni qo'shish, o'chirish, avtomatik eslatmalarni yoqish/o'chirish
      return NextResponse.json(await manageReminders(await staffActor(req), p.input));
    }
    if (p.action === 'studentLimits') {
      // 🎚 guruh yoki talabaga bo'limlarni ochish/yopish (o'qituvchi yoki administrator)
      const a = await staffActor(req);
      const r = await manageLimits(a, p.input);
      const input = (p.input || {}) as { scope?: string; key?: string; op?: string };
      await recordStaffActivity(
        a,
        'limits:' + (input.op || 'set'),
        (input.scope === 'g' ? 'guruh ' : 'foydalanuvchi ') + String(input.key || '').slice(0, 80),
      ).catch(() => {});
      return NextResponse.json(r);
    }
    if (p.action === 'legacyChangePassword') {
      const a = await actor(req, true);
      check(!demo(), 409, 'Demo muhit jonli parollarni o‘zgartirmaydi.');
      return NextResponse.json(await changeStudentPassword(a, p.input));
    }
    if (['initializeStudentPasswords', 'legacyDeleteStudent'].includes(p.action)) {
      const a = await staffActor(req);
      administrator(a);
      check(!demo(), 409, 'Demo muhit jonli hisoblarni o‘zgartirmaydi.');
      if (p.action === 'initializeStudentPasswords')
        return NextResponse.json(await initializeStudentPasswords(a));
      const removed = await deleteStudent(a, p.input);
      // 🔗 Google bilan bog'lanish ham olib tashlanadi
      await siteUpdate(await forgetGoogleLink(removed.id)).catch(() => {});
      return NextResponse.json(removed);
    }
    if (p.action === 'googleUnlink') {
      const a = await actor(req, true);
      return NextResponse.json(await unlinkGoogle(a, p.input));
    }
    if (p.action === 'legacyResetPassword') {
      const a = await staffActor(req);
      administrator(a);
      check(!demo(), 409, 'Demo muhit jonli parollarni o‘zgartirmaydi.');
      return NextResponse.json(await resetStudentPassword(a, p.input));
    }
    let a,
      legacyOnly = false;
    try {
      a = await actor(req);
    } catch (error) {
      if (!quotaExceeded(error) || p.action !== 'legacyStudent' || demo()) throw error;
      a = await actor(req, true);
      staff(a);
      legacyOnly = true;
    }
    seen.actor = a;
    if (p.action === 'legacyStudent') {
      if (!legacyOnly) await new Platform(await repository()).manage(a, course.id);
      check(!demo(), 409, 'Demo muhit jonli bazani o‘zgartirmaydi.');
      const update = z
        .object({
          id: z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/),
          status: z.enum(['ok', 'pending', 'blocked']).optional(),
          group: z.string().trim().max(60).optional(),
          topic: z
            .string()
            .regex(/^m(?:[1-9]|1[0-5])$/)
            .optional(),
          mark: z.number().int().min(0).max(5).optional(),
          // 🔁 testga ikkinchi urinish (shu mavzu testidan 2 ta yangi ball beriladigan urinish)
          reopen: z
            .string()
            .regex(/^m(?:[1-9]|1[0-5])$/)
            .optional(),
          // 🎓 mustaqil o'quvchini guruhga o'tkazish
          toUniversity: z.literal(true).optional(),
        })
        .parse(p.input);
      check(!update.toUniversity || !!update.group, 400, 'Guruhni tanlang.');
      check(
        update.status !== undefined ||
          update.group !== undefined ||
          update.topic !== undefined ||
          update.reopen !== undefined,
        400,
        'O‘zgarishni kiriting.',
      );
      check(update.topic === undefined || update.mark !== undefined, 400, 'Bahoni kiriting.');
      const result = await legacyDb()
        .ref('students/' + update.id)
        .transaction((value) => applyLegacyUpdate(value, update, Date.now(), catalog.manualPts));
      check(result.committed, 404, 'Hisob topilmadi.');
      return NextResponse.json({ ok: true });
    }
    if (p.action === 'syncLegacy') {
      administrator(a);
      check(!demo(), 409, 'Demo muhit jonli foydalanuvchilar bazasiga ulanmaydi.');
      return NextResponse.json(await new Academic(await repository()).sync(a));
    }
    return NextResponse.json(
      await new Platform(await repository(), () => Date.now(), legacyAccess).act(
        a,
        p.action,
        p.input,
      ),
    );
  } catch (e) {
    return failure(e, req);
  }
}
