'use client';
import { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  LayoutDashboard,
  BookOpen,
  Gamepad2,
  Globe2,
  IdCard,
  Trophy,
  Medal,
  User,
  GraduationCap,
  Shield,
  Search,
  Bell,
  Menu,
  X,
  ArrowUpRight,
  Sun,
  Moon,
  ChevronRight,
  LogIn,
  LibraryBig,
  BriefcaseBusiness,
  UsersRound,
  DatabaseBackup,
  FileUp,
  Palette,
  PencilRuler,
  BookOpenText,
} from 'lucide-react';
import { useApp } from './provider';
import { MyNews, NewsBox, NewsInbox } from './announcements';
import { PromoBox } from './promo';
import { ADMIN_TAB, navigate } from './nav';
import { agoText, tr } from '@/lib/points';
import { Guard, part } from './part';
import { setUsage } from './usage';
import { Dashboard, preloadHome } from './dashboard';
import { QuestionsNavLink } from './questions-link';
import { DeskNavLink, useDeskFirst } from './admin/desk-link';
import { AuthPanel } from './auth-panel';
import { isBoSection } from './backoffice/sections';
import { startEditor } from './cms/editor-switch';
import { previewing } from './cms/preview-gate';
import { PremiumSideCard } from './premium';
import { isPlayApp } from '@/lib/play-app';
import { PushToggle } from './push-toggle';
import { ConnectionNotice } from './connection-notice';
import { LINK_HASH } from './link-hash';
import { useSkinSettled } from './skin';
import { DaftarNav } from './daftar-nav';
import { useInvite } from './invite-link';
import { SmartSearch } from './smart-search';
import { TravelLink } from './travel-link';
import {
  LanguageSelect,
  MenuFold,
  MenuToLeft,
  SideTools,
  setMenuMini,
  useMenu,
  useMenuMarks,
} from './menu-place';
import { SiteFooter } from './site-footer';
import { BrandMark, Wordmark } from './cms/brand';
import { useCmsPageMove } from './cms/live';
import { Button } from './ui/button';
import { t, roleLabel } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import { CLOSED_TEXT, FEATURE_INFO, type Feature } from '@/lib/student-limits';

/* 🧩 11: bo'limlar alohida yuklanadi — sahifa ochilganda faqat menyu va ochilayotgan bo'lim keladi.
   Boshqaruv, muharrir, dars, kutubxona va xizmatlar kodi shu bo'lim ochilgandagina olinadi (components/part.tsx). */
const CourseList = part(() => import('./course-list').then((m) => m.CourseList));
const Badges = part(() => import('./badges').then((m) => m.Badges));
const LessonView = part(() => import('./lesson').then((m) => m.LessonView));
const QuizView = part(() => import('./lesson').then((m) => m.QuizView));
const QuestionsPage = part(() => import('./questions').then((m) => m.QuestionsPage));
const MistakesPage = part(() => import('./mistakes-page').then((m) => m.MistakesPage));
const Leaderboard = part(() => import('./leaderboard').then((m) => m.Leaderboard));
const Library = part(() => import('./library').then((m) => m.Library));
const CertificatePage = part(() => import('./exam').then((m) => m.CertificatePage));
const Services = part(() => import('./services').then((m) => m.Services));
const Games = part(() => import('./games').then((m) => m.Games));
const NewsPage = part(() => import('./news-page').then((m) => m.NewsPage));
const InstallApp = part(() => import('./install-app').then((m) => m.InstallApp));
const Profile = part(() => import('./profile-page').then((m) => m.Profile));
const Cabinet = part(() => import('./cabinet').then((m) => m.Cabinet));
const PurchasesPage = part(() => import('./pay/purchases').then((m) => m.PurchasesPage));
const EarningsPage = part(() => import('./earnings').then((m) => m.EarningsPage));
const InvitePage = part(() => import('./invite').then((m) => m.InvitePage));
const TeacherApplyPage = part(() => import('./teacher-apply').then((m) => m.TeacherApplyPage));
const GrantsPage = part(() => import('./grants/page').then((m) => m.GrantsPage));
const PassportPage = part(() => import('./passport/page').then((m) => m.PassportPage));
const PortfolioPage = part(() => import('./passport/public').then((m) => m.PortfolioPage));
const SkinsPage = part(() => import('./skin-settings').then((m) => m.SkinsPage));
const StandaloneLink = part(() => import('./standalone-login').then((m) => m.StandaloneLink));
/* xodimlar bo'limlari */
const Staff = part(() => import('./staff').then((m) => m.Staff));
const StudioPage = part(() => import('./backoffice/content-admin').then((m) => m.StudioPage));
const DeskPage = part(() => import('./admin/desk-page').then((m) => m.DeskPage));
const StandaloneAccounts = part(() =>
  import('./standalone-accounts').then((m) => m.StandaloneAccounts),
);
const StandalonePoints = part(() => import('./standalone-points').then((m) => m.StandalonePoints));
const CourseEditor = part(() => import('./courses/editor').then((m) => m.CourseEditor));
const TrialLesson = part(() => import('./courses/lesson').then((m) => m.TrialLesson));
const StandaloneBackups = part(() =>
  import('./standalone-backups').then((m) => m.StandaloneBackups),
);
const StandaloneImport = part(() => import('./standalone-import').then((m) => m.StandaloneImport));
/* ochiladigan oynalar: sahifadan keyin keladi, kelmasa sahifaga xalal bermaydi */
const popup = { wait: null, quiet: true };
const LiveGate = part(() => import('./news-popup').then((m) => m.LiveGate), popup);
const NewsPopup = part(() => import('./news-popup').then((m) => m.NewsPopup), popup);
const ServicesReadyPopup = part(
  () => import('./services-ready').then((m) => m.ServicesReadyPopup),
  popup,
);
const ForcePasswordChange = part(
  () => import('./force-password').then((m) => m.ForcePasswordChange),
  { wait: null },
);
/** Manzildagi bo'lim bo'lagi hisob ma'lumoti kelishini kutmasdan so'raladi (bitta aylanish tejaladi). */
const EARLY: Record<string, { preload: () => void }> = {
  courses: CourseList,
  course: CourseList,
  lesson: LessonView,
  quiz: QuizView,
  library: Library,
  services: Services,
  arena: Games,
  profile: Profile,
  ishlar: DeskPage,
  admin: Staff,
  teacher: Staff,
  savollar: QuestionsPage,
  yangiliklar: NewsPage,
  badges: Badges,
  muharrir: CourseEditor,
  grantlar: GrantsPage,
  pasport: PassportPage,
  portfolio: PortfolioPage,
  sinov: TrialLesson,
};
if (typeof window !== 'undefined') {
  const first = location.hash.slice(1).split('/')[0];
  if (EARLY[first]) EARLY[first].preload();
  else if (!first || first === 'home') preloadHome();
}

/* 🎚 «Talabalar bilan ishlash» → «Bo'limlar»: menyu bandi va sahifa qaysi bo'limga tegishli. Yopilgani menyuda
   ko'rinmaydi, havola bilan ochilsa — «Bu bo'lim siz uchun yopilgan». */
const NAV_FEATURE: Record<string, Feature> = {
  courses: 'lessons',
  arena: 'arena',
  library: 'library',
  services: 'services',
  badges: 'badges',
};
function viewFeature(view: string): Feature | null {
  const parts = view.split('/'),
    main = parts[0],
    sub = parts.slice(1).join('/');
  if (['lesson', 'quiz', 'topshiriq', 'sinov'].includes(main)) return 'lessons';
  if (view === 'ranking' || (main === 'course' && parts[2] === 'ranking')) return 'ranking';
  // ✉️ «Adminga xabar» kurs ichida; eski #chat havolalari ham shu bo'limga keladi
  if (main === 'chat' || (main === 'course' && parts[2] === ADMIN_TAB)) return 'chat';
  if (main === 'arena') return /^(live|play\/(live|yozuv))$/.test(sub) ? 'live' : 'arena';
  if (main === 'library') return 'library';
  if (main === 'services' || main === 'slides') return 'services';
  if (main === 'badges') return 'badges';
  return null;
}
/** 🧩 Mustaqil rejimda hali yoqilmagan modul (o'qituvchi yoki administrator bo'limi). */
function ModuleOff({ lang }: { lang: Lang }) {
  return (
    <section className="panel feature-closed" role="status">
      <span aria-hidden="true">🔒</span>
      <h1>
        {lang === 'ru'
          ? 'Раздел пока не включён'
          : lang === 'en'
            ? 'This section is not enabled yet'
            : 'Bu bo‘lim hozircha yoqilmagan'}
      </h1>
    </section>
  );
}
function FeatureClosed({ f, lang }: { f: Feature; lang: Lang }) {
  const i = FEATURE_INFO[f];
  return (
    <section className="panel feature-closed" role="status">
      <span aria-hidden="true">🔒</span>
      <h1>
        {i.icon} {tr(lang, i.uz, i.en, i.ru, 'status.feature-' + f + '.title')}
      </h1>
      <p>
        {tr(lang, CLOSED_TEXT.uz, CLOSED_TEXT.en, CLOSED_TEXT.ru, 'status.feature-closed.text')}
      </p>
      <Button asChild>
        <a href="#home">{tr(lang, 'Bosh sahifa', 'Home', 'Главная', 'status.home.label')}</a>
      </Button>
    </section>
  );
}
/** Dizayn animatsiyasi mumkin bo'lgan sahifalar (dars, test, imtihon, o'yin va boshqaruvda — yo'q). */
const LIVELY = [
  'home',
  'courses',
  'library',
  'services',
  'grantlar',
  'pasport',
  'badges',
  'profile',
  'dizaynlar',
  'yangiliklar',
];
export function StudyQuest() {
  // 07: dizayn aniqlanguncha (ko'pi bilan 1,5 s) yuklanish ekrani — sahifa asl ko'rinishdan Daftar'ga sakramaydi
  const settled = useSkinSettled();
  const move = useCmsPageMove();
  // 🧭 menyu chapda yoki tepada (kompyuterda foydalanuvchi tanlaydi) — components/menu-place.tsx
  const { layout, mini } = useMenu();
  useMenuMarks();
  const {
      data,
      lang,
      setLang,
      dark,
      setDark,
      loading,
      error,
      refresh,
      message,
      toast,
      setLogin,
      login,
      logout,
      demoLogin,
      legacy,
      standalone,
    } = useApp(),
    [view, setView] = useState('home'),
    [menu, setMenu] = useState(false),
    [install, setInstall] = useState<any>(null),
    // Play Market ilovasi (TWA) ichidami — lib/play-app.ts; serverda doim false, brauzerda effektda aniqlanadi
    [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  // 📈 11: jamlangan foydalanish sonlari — modul yoqilgan bo'lsa, faqat kirgan va xodim bo'lmagan foydalanuvchida
  const person = data?.user,
    counted =
      person?.role === 'student' &&
      !person.duties?.length &&
      !!data?.enabledModules?.includes('usage-stats');
  useEffect(() => {
    if (data) setUsage(counted, person?.id || '');
  }, [!data, counted, person?.id]);
  useEffect(() => {
    const update = () => {
      setView(location.hash.slice(1) || 'home');
      setMenu(false);
      window.scrollTo(0, 0);
    };
    update();
    window.addEventListener('hashchange', update);
    const installEvent = (e: Event) => {
      e.preventDefault();
      setInstall(e);
    };
    window.addEventListener('beforeinstallprompt', installEvent);
    if ('serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw-studyquest.js').catch(() => {});
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('beforeinstallprompt', installEvent);
    };
  }, []);
  // ✅ 10: administrator kirganda birinchi bo'lib «Bugungi ishlar»
  useDeskFirst(
    !data || (login && data.user)
      ? 'loading'
      : !data.user
        ? 'out'
        : data.user.role === 'admin' &&
            (!data.enabledModules || data.enabledModules.includes('admin'))
          ? 'admin'
          : 'other',
  );
  // 🎁 taklif havolasi (?taklif=…): eslab qolinadi va kirgandan keyin bir marta tekshiriladi
  useInvite();
  // 🔗 mustaqil rejim: bir martalik taklif/tiklash/e-pochta havolasi (kalit manzildan darhol olinadi)
  if (standalone && (LINK_HASH.test(view) || view === 'havola')) return <StandaloneLink />;
  if ((loading && !data) || !settled)
    return (
      <div className="app-loading">
        <Wordmark className="loading-logo" width={220} height={84} />
        <div className="loading-line" />
      </div>
    );
  if (data?.adminOnly) return <AuthPanel />;
  if (login)
    return (
      <AuthPanel
        onClose={() => {
          setLogin(false);
          window.scrollTo(0, 0);
        }}
      />
    );
  if (!data && view.split('/')[0] === 'login') return <AuthPanel />;
  if (!data)
    return (
      <div className="error-page">
        <h1>Unistay</h1>
        <p>{error}</p>
        <Button onClick={refresh}>
          {tr(lang, 'Qayta urinish', 'Try again', 'Повторить', 'menu.try-again.button')}
        </Button>
        <a href="#login">{t(lang, 'login', 'menu.log-in.label')}</a>
      </div>
    );
  const user = data.user,
    role = user?.role,
    mainView = view.split('/')[0],
    id = view.split('/')[1],
    // 💼 Pullik xizmatlar: Play Market ilovasida yo'q (Google qoidasi); administrator ochmaguncha — vaqtincha yopiq
    // 🧩 mustaqil rejimda o'chiq modullar bo'limlari mehmonga ham yopiq (data.closed)
    closed = Array.from(new Set([...(user?.closed || []), ...(data.closed || [])])),
    services = !play && !!data.servicesShown && !closed.includes('services'),
    open = (id: string) => !NAV_FEATURE[id] || !closed.includes(NAV_FEATURE[id]),
    // mustaqil rejimda o'qituvchi va administrator bo'limlari o'z moduli yoqilgandagina
    moduleOn = (code: string) => !data.enabledModules || data.enabledModules.includes(code),
    teacherOn = moduleOn('teaching'),
    adminOn = moduleOn('admin'),
    // 👥 mustaqil rejim: xodim uchun «Hisoblar» (talabalar, taklif havolasi, baholar)
    accountsOn =
      standalone &&
      moduleOn('accounts') &&
      ['teacher', 'mentor', 'executor', 'moderator', 'admin'].includes(String(role)),
    // 🏅 mustaqil rejim: o'qituvchi va administrator uchun «Ballar» (mavzular holati va natijalar)
    pointsOn = standalone && moduleOn('lesson-points') && (role === 'teacher' || role === 'admin'),
    // 📚 16: o'qituvchi o'z kurslarini yozadi, administrator ko'rib chiqadi (modul teacher-courses)
    editorOn =
      standalone && moduleOn('teacher-courses') && (role === 'teacher' || role === 'admin'),
    // 💸 16.1: ijrochi kabineti va o'qituvchining savdosi (modul earnings)
    earnsOn =
      standalone &&
      !!data.enabledModules?.includes('earnings') &&
      (role === 'teacher' || !!user?.duties?.includes('executor')),
    // 🌍 17: grantlar katalogi — mehmonga ham ochiq (modul grant-ai, faqat mustaqil rejim)
    grantsOn = standalone && !!data.enabledModules?.includes('grant-ai'),
    // 🪪 19: yutuqlar pasporti va CV (modul passport, faqat mustaqil rejim)
    passportOn = standalone && !!data.enabledModules?.includes('passport'),
    // 💾 mustaqil rejim: administrator uchun «Zaxiralar» (modul backups)
    backupsOn = standalone && moduleOn('backups') && role === 'admin',
    // 🗂 mustaqil rejim: administrator uchun eski akkauntlar importi (modul legacy-import)
    importOn = standalone && moduleOn('legacy-import') && role === 'admin';
  const nav: { id: string; label: string; icon: typeof BookOpen }[] = [
    { id: 'home', label: t(lang, 'home', 'menu.home.label'), icon: LayoutDashboard },
    { id: 'courses', label: t(lang, 'courses', 'menu.courses.label'), icon: BookOpen },
    { id: 'arena', label: t(lang, 'arena', 'menu.arena.label'), icon: Gamepad2 },
    { id: 'library', label: t(lang, 'library', 'menu.library.label'), icon: LibraryBig },
    ...(services
      ? [
          {
            id: 'services',
            label: t(lang, 'services', 'menu.paid-services.label'),
            icon: BriefcaseBusiness,
          },
        ]
      : []),
    ...(grantsOn
      ? [
          {
            id: 'grantlar',
            label: tr(lang, 'Grantlar', 'Grants', 'Гранты', 'menu.grants.label'),
            icon: Globe2,
          },
        ]
      : []),
    { id: 'badges', label: t(lang, 'badges', 'menu.achievements.label'), icon: Medal },
    ...(passportOn && user
      ? [
          {
            id: 'pasport',
            label: tr(
              lang,
              'Pasport va CV',
              'Passport and CV',
              'Паспорт и CV',
              'menu.passport.label',
            ),
            icon: IdCard,
          },
        ]
      : []),
  ].filter((n) => open(n.id));
  const signedIn = !!user || !!legacy;
  // 🧰 savollar va xodim bo'limlari: yon menyuda, «Daftar» dizaynida esa yuqoridagi «Yana» ichida
  const tools = (
    <>
      <QuestionsNavLink active={mainView === 'savollar'} />
      <DeskNavLink active={mainView === 'ishlar'} />
      {(role === 'teacher' || role === 'admin') && teacherOn && (
        <a
          className={view === 'teacher' ? 'active' : ''}
          aria-current={view === 'teacher' ? 'page' : undefined}
          href="#teacher"
        >
          <GraduationCap size={19} />
          {t(lang, 'teacher', 'menu.teacher.label')}
        </a>
      )}
      {user?.cms?.some((p) => p === 'text' || p === 'image') && (
        <a
          href="#home"
          role="button"
          onClick={(e) => {
            e.preventDefault();
            setMenu(false);
            startEditor();
          }}
        >
          <PencilRuler size={19} />
          {tr(lang, 'Saytni tahrirlash', 'Edit the site', 'Править сайт', 'menu.edit-site.button')}
        </a>
      )}
      {role !== 'admin' && user?.cms?.includes('view') && (
        <a
          className={view === 'studiya' ? 'active' : ''}
          aria-current={view === 'studiya' ? 'page' : undefined}
          href="#studiya"
        >
          <Palette size={19} />
          {tr(
            lang,
            'Dizayn va kontent',
            'Design and content',
            'Дизайн и контент',
            'menu.design-studio.label',
          )}
        </a>
      )}
      {editorOn && (
        <a
          className={mainView === 'muharrir' ? 'active' : ''}
          aria-current={mainView === 'muharrir' ? 'page' : undefined}
          href="#muharrir"
        >
          <BookOpenText size={19} />
          {tr(
            lang,
            'Kurs muharriri',
            'Course editor',
            'Редактор курсов',
            'menu.course-editor.label',
          )}
        </a>
      )}
      {earnsOn && (
        <a
          className={mainView === 'daromad' ? 'active' : ''}
          aria-current={mainView === 'daromad' ? 'page' : undefined}
          href="#daromad"
        >
          <Banknote size={19} />
          {tr(
            lang,
            'Ish va daromad',
            'Work and income',
            'Работа и доход',
            'menu.work-income.label',
          )}
        </a>
      )}
      {accountsOn && (
        <a
          className={view === 'hisoblar' ? 'active' : ''}
          aria-current={view === 'hisoblar' ? 'page' : undefined}
          href="#hisoblar"
        >
          <UsersRound size={19} />
          {tr(lang, 'Hisoblar', 'Accounts', 'Аккаунты', 'menu.accounts.label')}
        </a>
      )}
      {pointsOn && (
        <a
          className={view === 'ballar' ? 'active' : ''}
          aria-current={view === 'ballar' ? 'page' : undefined}
          href="#ballar"
        >
          <Trophy size={19} />
          {tr(lang, 'Ballar', 'Points', 'Баллы', 'menu.points.label')}
        </a>
      )}
      {backupsOn && (
        <a
          className={view === 'zaxiralar' ? 'active' : ''}
          aria-current={view === 'zaxiralar' ? 'page' : undefined}
          href="#zaxiralar"
        >
          <DatabaseBackup size={19} />
          {tr(lang, 'Zaxiralar', 'Backups', 'Копии', 'menu.backups.label')}
        </a>
      )}
      {importOn && (
        <a
          className={view === 'import' ? 'active' : ''}
          aria-current={view === 'import' ? 'page' : undefined}
          href="#import"
        >
          <FileUp size={19} />
          {tr(lang, 'Import', 'Import', 'Импорт', 'menu.import.label')}
        </a>
      )}
      {role === 'admin' && adminOn && (
        <a
          className={mainView === 'admin' ? 'active' : ''}
          aria-current={mainView === 'admin' ? 'page' : undefined}
          href="#admin"
        >
          <Shield size={19} />
          {t(lang, 'admin', 'menu.administration.label')}
        </a>
      )}
    </>
  );
  const adminCourse = data.courses.find((c) => !c.extra) || data.courses[0];
  const shut = viewFeature(view);
  let content;
  if (view === 'login') content = <AuthPanel />;
  else if (shut && closed.includes(shut)) content = <FeatureClosed f={shut} lang={lang} />;
  // 👁 oldindan ko'rish oynasida dars va test ochilmaydi: natija, vaqt va ball yozilmasin
  else if (previewing && ['lesson', 'quiz', 'topshiriq'].includes(mainView))
    content = (
      <p className="empty-state">
        Oldindan ko‘rishda dars va test ochilmaydi — vaqt, natija va ball yozilmasligi uchun.
      </p>
    );
  else if (mainView === 'lesson')
    content = user ? (
      // 🔗 #lesson/<id>/<slayd> — «Darsga qaytish» savol berilgan sahifani ochadi
      <LessonView
        key={id + (user?.id || legacy?.id || '')}
        id={id}
        at={Number(view.split('/')[2]) || undefined}
      />
    ) : (
      <AuthPanel />
    );
  // 🎁 16.1: bepul sinov darsi — kirish, guruh va to'lov talab qilinmaydi (natija yozilmaydi)
  else if (mainView === 'sinov')
    content =
      standalone && moduleOn('trial-lessons') ? (
        <TrialLesson key={id} id={id || ''} />
      ) : (
        <ModuleOff lang={lang} />
      );
  else if (mainView === 'quiz')
    content = user ? <QuizView key={id + user.id} id={id} /> : <AuthPanel />;
  else if (mainView === 'course' || mainView === 'courses')
    content = (
      <CourseList
        courseId={mainView === 'course' ? id : undefined}
        sub={mainView === 'course' ? view.split('/')[2] : undefined}
      />
    );
  // 💬 guruh chati olib tashlangan: eski #chat va #chat/admin havolalari kurs ichidagi «Adminga xabar»ni ochadi
  else if (mainView === 'chat')
    content =
      user && adminCourse ? (
        <CourseList courseId={adminCourse.id} sub={ADMIN_TAB} />
      ) : (
        <AuthPanel />
      );
  // 🎨 logotip topshirig'i yakunlangan: eski havolalar 8-mavzuni ochadi
  else if (mainView === 'topshiriq')
    content = signedIn ? <LessonView key="m8" id="m8" /> : <AuthPanel />;
  else if (view === 'badges') content = <Badges />;
  // 💬 08: dars ichidan berilgan savollar (talaba) va kelgan savollar (o'qituvchi, administrator)
  else if (mainView === 'savollar')
    content = signedIn ? <QuestionsPage sub={id || ''} /> : <AuthPanel />;
  // 📰 «So'nggi yangiliklar» — hammaga atalgan e'lonlar (pastki qismdagi havola; kirish shart emas)
  else if (mainView === 'yangiliklar') content = <NewsPage focus={id || ''} />;
  // 📕 08: «Xatolarim daftari» — mavzu testlaridagi xatolar bo'yicha mashq
  else if (mainView === 'mashq') content = signedIn ? <MistakesPage /> : <AuthPanel />;
  // 🏆 Reyting endi kurs ichida (#course/<id>/ranking); eski #ranking havolalari o'sha yerga olib boradi
  else if (view === 'ranking')
    content = data.courses[0] ? (
      <CourseList courseId={data.courses[0].id} sub="ranking" />
    ) : user ? (
      <Leaderboard />
    ) : (
      <AuthPanel />
    );
  else if (mainView === 'library') content = <Library sub={view.split('/').slice(1).join('/')} />;
  // 🎓 yakuniy test sertifikati — QR-kod shu sahifaga olib keladi (hamma uchun ochiq)
  else if (mainView === 'sertifikat') content = <CertificatePage id={id || ''} />;
  // eski #slides (AI taqdimot) havolalari ham shu bo'limga olib keladi
  else if ((mainView === 'services' || mainView === 'slides') && !play)
    content =
      services || role === 'admin' || (id === 'mine' && signedIn) ? (
        <Services
          key={user?.id || legacy?.id || 'guest'}
          sub={id || ''}
          order={view.split('/')[2]}
        />
      ) : (
        <ServicesClosed />
      );
  else if (mainView === 'arena') content = <Games sub={view.split('/').slice(1).join('/')} />;
  else if ((view === 'teacher' && !teacherOn) || (mainView === 'admin' && !adminOn))
    content = <ModuleOff lang={lang} />;
  else if (view === 'teacher')
    content = role === 'teacher' || role === 'admin' ? <Staff /> : <AuthPanel />;
  // 🎨 10.1: kontent vakolati berilgan xodim (administrator bo'lmasa ham) — «Dizayn va kontent»
  else if (view === 'studiya')
    content = !signedIn ? (
      <AuthPanel />
    ) : user?.cms?.includes('view') ? (
      <StudioPage />
    ) : (
      <ModuleOff lang={lang} />
    );
  // 🗂 10: xodimlarning ish joyi (vakolat berilganlar ham): #ishlar, #ishlar/<bo'lim>/<yozuv>
  else if (mainView === 'ishlar')
    content = signedIn ? <DeskPage sub={view.split('/').slice(1).join('/')} /> : <AuthPanel />;
  // #admin — «Bugungi ishlar»; #admin/<bo'lim> — Sayt boshqaruvining shu bo'limi; #admin/site — ro'yxati
  else if (mainView === 'admin' && (!id || id === 'site' || isBoSection(id)))
    content =
      role === 'admin' ? (
        <Staff
          admin
          key={view}
          site={id === 'site'}
          initialSection={isBoSection(id) ? id : undefined}
        />
      ) : (
        <AuthPanel />
      );
  else if (mainView === 'muharrir')
    content = editorOn ? (
      <CourseEditor key={user?.id} id={id || ''} />
    ) : signedIn ? (
      <ModuleOff lang={lang} />
    ) : (
      <AuthPanel />
    );
  else if (view === 'hisoblar')
    content = accountsOn ? (
      <StandaloneAccounts />
    ) : signedIn ? (
      <ModuleOff lang={lang} />
    ) : (
      <AuthPanel />
    );
  else if (view === 'ballar')
    content = pointsOn ? (
      <StandalonePoints />
    ) : signedIn ? (
      <ModuleOff lang={lang} />
    ) : (
      <AuthPanel />
    );
  else if (view === 'zaxiralar')
    content = backupsOn ? (
      <StandaloneBackups />
    ) : signedIn ? (
      <ModuleOff lang={lang} />
    ) : (
      <AuthPanel />
    );
  else if (view === 'import')
    content = importOn ? (
      <StandaloneImport />
    ) : signedIn ? (
      <ModuleOff lang={lang} />
    ) : (
      <AuthPanel />
    );
  else if (view === 'app')
    content = <InstallApp prompt={install} onInstalled={() => setInstall(null)} />;
  // 🗂 12: shaxsiy kabinet; sozlamalar — #profile/sozlamalar (modul yopiq bo'lsa — avvalgi profil sahifasi)
  else if (mainView === 'profile' && data.cabinet && user)
    content =
      id === 'sozlamalar' ? <Profile key={user.id} back /> : <Cabinet key={'kabinet-' + user.id} />;
  else if (view === 'profile')
    content = signedIn ? <Profile key={user?.id || legacy?.id} /> : <AuthPanel />;
  // 💳 15: xaridlarim — to'lov holati, qaytarish va yordam (modul «finance»)
  else if (mainView === 'xaridlar')
    content = !user ? (
      <AuthPanel />
    ) : moduleOn('finance') && standalone && !play ? (
      <PurchasesPage key={user.id} focus={id || ''} />
    ) : (
      <ModuleOff lang={lang} />
    );
  // 💸 16.1: ijrochi kabineti, o'qituvchining savdosi va pul yechish (ruxsatni server tekshiradi)
  else if (mainView === 'daromad')
    content = !user ? (
      <AuthPanel />
    ) : standalone && data.enabledModules?.includes('earnings') ? (
      <EarningsPage key={user.id} tab={id || ''} />
    ) : (
      <ModuleOff lang={lang} />
    );
  // 🎁 16.1: do'stni taklif qilish (modul «referral»; Play ilovasida xarid bo'lmagani uchun chegirma ham yo'q)
  else if (mainView === 'taklif')
    content = !user ? (
      <AuthPanel />
    ) : moduleOn('finance') && moduleOn('referral') && standalone && !play ? (
      <InvitePage key={user.id} />
    ) : (
      <ModuleOff lang={lang} />
    );
  // 🌍 17: grantlar — katalogni hamma ko'radi; saqlash va moslik uchun hisob kerak
  else if (mainView === 'grantlar')
    content = !grantsOn ? (
      <ModuleOff lang={lang} />
    ) : !user && ['saqlangan', 'moslik'].includes(id || '') ? (
      <AuthPanel />
    ) : (
      <GrantsPage key={user?.id || 'guest'} sub={id || ''} />
    );
  // 🪪 19: o'z pasportim — faqat egasiga; ulashilgan portfolio — havolasi bor har kimga (egasi yopmaguncha)
  else if (mainView === 'pasport')
    content = !passportOn ? (
      <ModuleOff lang={lang} />
    ) : user ? (
      <PassportPage key={user.id} sub={id || ''} />
    ) : (
      <AuthPanel />
    );
  else if (mainView === 'portfolio')
    content = passportOn ? <PortfolioPage key={id} token={id || ''} /> : <ModuleOff lang={lang} />;
  // 🎓 16.1: «O'qituvchi bo'lish» arizasi — har qanday ro'yxatdan o'tgan foydalanuvchi (modul «teacher-apply»)
  else if (mainView === 'ariza')
    content = !user ? (
      <AuthPanel />
    ) : standalone && data.enabledModules?.includes('teacher-apply') ? (
      <TeacherApplyPage key={user.id} />
    ) : (
      <ModuleOff lang={lang} />
    );
  // 🎨 Kabinet → Sozlamalar → Dizaynlar (to'g'ridan-to'g'ri havola; yopiq bo'lsa — «yoqilmagan»)
  else if (view === 'dizaynlar') content = signedIn ? <SkinsPage /> : <AuthPanel />;
  else content = <Dashboard />;
  if (content.type === AuthPanel) return content;
  // 🔑 1111 bilan kirgan talaba avval yangi parol qo'yadi (boshqa oynalar chiqmaydi)
  const popups =
    user?.role === 'student' && user.id.startsWith('legacy_') && user.mustChangePassword ? (
      <ForcePasswordChange />
    ) : (
      <>
        <LiveGate />
        <Guard quiet>
          <MyNews />
        </Guard>
        <NewsPopup />
        <ServicesReadyPopup />
      </>
    );
  if ((mainView === 'lesson' && user) || content.type === TrialLesson)
    return (
      <main className="focus-learning">
        <ConnectionNotice />
        {content}
        {popups}
      </main>
    );
  return (
    <div className="app-shell">
      <ConnectionNotice />
      {popups}
      {menu && (
        <button
          className="sidebar-scrim"
          aria-label={tr(
            lang,
            'Menyuni yopish',
            'Close menu',
            'Закрыть меню',
            'menu.close-menu.aria',
          )}
          onClick={() => setMenu(false)}
        />
      )}
      {layout !== 'top' && (
        <aside className={'sidebar ' + (menu ? 'open' : '')}>
          <div className="side-head">
            <a className="sq-brand" href="#home">
              <Wordmark className="brand-wordmark" width={160} height={61} />
              {layout === 'side' && <BrandMark className="brand-mini" width={36} height={36} />}
            </a>
            {layout === 'side' && (
              <>
                <NotificationBell />
                <MenuFold />
              </>
            )}
          </div>
          {layout === 'side' && (
            <Guard quiet>
              <SearchBox side />
            </Guard>
          )}
          <div className="side-scroll">
            <span className="nav-label">
              {tr(lang, 'BILIM OLISH', 'YOUR WORKSPACE', 'ОБУЧЕНИЕ', 'menu.workspace.text')}
            </span>
            <nav
              // yig'ilgan ustunda yozuv ko'rinmaydi — nomi sichqoncha ustida chiqadi
              onPointerOver={(e) => {
                const a = (e.target as Element).closest('a');
                if (a) a.title = mini ? (a.textContent || '').trim() : '';
              }}
            >
              {nav.map((n) => (
                <a
                  key={n.id}
                  href={'#' + n.id}
                  className={mainView === n.id ? 'active' : ''}
                  aria-current={mainView === n.id ? 'page' : undefined}
                >
                  <n.icon size={19} />
                  {n.label}
                  {n.id === 'badges' && !!data.earned?.length && (
                    <span className="nav-badge">{data.earned.length}</span>
                  )}
                </a>
              ))}
              {tools}
              {/* telefon: ☰ menyuda; chapdagi ustunda «Travel» pastda, doim ko'rinadigan joyda */}
              {layout === 'phone' && data.travel && <TravelLink look={data.travel} />}
            </nav>
            <Guard quiet>
              <NewsBox className="sidebar-news" />
            </Guard>
            <div className="sidebar-bottom">
              {/* 💎 obuna bo'lmaganlarga: nimalar ochilishi va «Obuna bo'lish» */}
              <Guard quiet>
                <PremiumSideCard className="is-sidebar" />
              </Guard>
              <Guard quiet>
                <PromoBox className="sidebar-promo" />
              </Guard>
              <div className="sidebar-settings">
                <div className="lang-seg" role="group" aria-label="Til / Language">
                  {(['uz', 'en', 'ru'] as Lang[]).map((l) => (
                    <button key={l} className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>
                      {l.toUpperCase()}
                    </button>
                  ))}
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t(lang, 'theme', 'menu.dark-mode.aria')}
                  onClick={() => setDark(!dark)}
                >
                  {dark ? <Sun size={19} /> : <Moon size={19} />}
                </Button>
              </div>
              <a className="original-link" href="#app">
                <BrandMark slot="brand.pwa" src="/icon-192.png" width={27} height={27} />
                <span>
                  Unistay ·{' '}
                  {tr(
                    lang,
                    'Telefon ilovasi',
                    'Install app',
                    'Приложение',
                    'menu.install-app.label',
                  )}
                </span>
                <ArrowUpRight size={14} />
              </a>
            </div>
          </div>
          {layout === 'side' && (
            <div className="side-foot">
              {data.travel && <TravelLink look={data.travel} mini={mini} />}
              <SideTools />
              <div className="side-me">
                <ProfileChip />
                <LanguageSelect />
              </div>
            </div>
          )}
        </aside>
      )}
      <div className="app-workspace">
        {layout !== 'side' && (
          <header className="app-header">
            {/* 🧭 menyu tepada: bo'limlar bitta qatorda, sig'magani va xodim bo'limlari «Yana» ichida */}
            {layout === 'top' && (
              <DaftarNav
                links={nav.map((n) => ({ id: n.id, label: n.label }))}
                active={mainView === 'course' ? 'courses' : mainView}
                cabinet={
                  signedIn
                    ? tr(lang, 'Kabinet', 'Account', 'Кабинет', 'menu.account.text')
                    : t(lang, 'login', 'menu.log-in.button')
                }
                cabinetHref={signedIn ? '#profile' : '#login'}
                more={tr(lang, 'Yana', 'More', 'Ещё', 'menu.more.button')}
                tools={tools}
                travel={data.travel}
              />
            )}
            {layout === 'phone' && (
              <Button
                variant="ghost"
                size="icon"
                className="mobile-menu"
                aria-label={tr(lang, 'Menyu', 'Menu', 'Меню', 'menu.menu.aria')}
                onClick={() => setMenu(true)}
              >
                <Menu size={22} />
              </Button>
            )}
            <Guard quiet>
              <SearchBox />
            </Guard>
            <div className="header-actions">
              <LanguageSelect />
              <Button
                variant="ghost"
                size="icon"
                className="theme-toggle"
                aria-label={t(lang, 'theme', 'menu.dark-mode-2.aria')}
                onClick={() => setDark(!dark)}
              >
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </Button>
              {layout === 'top' && <MenuToLeft />}
              <NotificationBell />
              {layout === 'phone' && <ProfileChip />}
            </div>
          </header>
        )}
        {data.mode === 'demo' && (
          <div className="demo-banner">
            <span>{t(lang, 'demo', 'menu.demo-environment-live-scores.text')}</span>
            <select
              aria-label={tr(lang, 'Demo rol', 'Demo role', 'Демо-роль', 'menu.demo-role.aria')}
              value={role || ''}
              onChange={(e) => demoLogin(e.target.value).catch((e) => toast(e.message))}
            >
              <option value="">{t(lang, 'login', 'menu.log-in-2.label')}</option>
              <option value="student">{roleLabel(lang, 'student')}</option>
              <option value="teacher">{roleLabel(lang, 'teacher')}</option>
              <option value="admin">{roleLabel(lang, 'admin')}</option>
            </select>
          </div>
        )}
        {data.limited && (
          <div role="status" className="inline-error">
            {data.serviceMessage}
          </div>
        )}
        {error && (
          <div role="alert" className="inline-error">
            {error}
            <button onClick={refresh}>↻</button>
          </div>
        )}
        {/* data-calm: test, imtihon, jonli o'yin, topshiriq va boshqaruvda dizayn animatsiyasi ishlamaydi (10.3) */}
        <main className="app-main" data-calm={LIVELY.includes(mainView) ? '0' : '1'}>
          <div
            // kutubxona ichida (kitob haqida, o'qish) sahifa qayta yuklanmasin
            key={mainView === 'library' ? 'library' : view}
            className="page-move"
            style={move}
          >
            {content}
          </div>
        </main>
        <Guard quiet>
          <SiteFooter />
        </Guard>
      </div>
      {/* 📱 Pastki menyu — telefonda asosiylari: kurslar (mavzulari bilan), kutubxona, pullik xizmatlar
          (qolgani ☰ menyuda). Kurs sahifasidagi «← Kurslar» va bosh sahifadagi «Mavzular» kartasi mavzularga olib boradi. */}
      <nav className="bottom-nav" aria-label={t(lang, 'menu', 'menu.main-menu.aria')}>
        {[
          {
            id: 'home',
            href: 'home',
            label: t(lang, 'navHome', 'menu.home-2.label'),
            icon: LayoutDashboard,
          },
          {
            id: 'courses',
            href: 'courses',
            label: t(lang, 'courses', 'menu.courses-2.label'),
            icon: BookOpen,
          },
          {
            id: 'library',
            href: 'library',
            label: t(lang, 'library', 'menu.library-2.label'),
            icon: LibraryBig,
          },
          services
            ? {
                id: 'services',
                href: 'services',
                label: t(lang, 'navServices', 'menu.services.label'),
                icon: BriefcaseBusiness,
              }
            : {
                id: 'arena',
                href: 'arena',
                label: t(lang, 'navArena', 'menu.arena-2.label'),
                icon: Gamepad2,
              },
          signedIn
            ? {
                id: 'profile',
                href: 'profile',
                label: data.cabinet
                  ? tr(lang, 'Kabinet', 'Account', 'Кабинет', 'menu.account.text')
                  : t(lang, 'profile', 'menu.profile.label'),
                icon: User,
              }
            : {
                id: 'login',
                href: 'login',
                label: t(lang, 'login', 'menu.log-in-3.label'),
                icon: LogIn,
              },
        ]
          .filter((n) => open(n.id))
          .map((n) => {
            const on =
              n.id === 'courses'
                ? mainView === 'courses' || mainView === 'course'
                : mainView === n.id;
            return (
              <a
                key={n.id}
                href={'#' + n.href}
                className={on ? 'active' : ''}
                aria-current={on ? 'page' : undefined}
              >
                <n.icon size={22} />
                <span>{n.label}</span>
              </a>
            );
          })}
      </nav>
      {view === 'home' && (
        <Guard quiet>
          <NewsInbox />
        </Guard>
      )}
    </div>
  );
}
/** 🔔 Bildirishnomalar tugmasi va oynasi (menyu qayerda bo'lsa — o'sha yerda). */
function NotificationBell() {
  const { data, lang, request } = useApp();
  const [open, setOpen] = useState(false);
  // 🔔 15: to'lov, qaytarish, kurs va ariza xabarlari (server navbati). Oyna ochilsa — o'qilgan bo'ladi
  const [read, setRead] = useState(false);
  const notices = data?.notices?.list || [];
  const fresh = read ? 0 : data?.notices?.fresh || 0;
  const newest = notices[0]?.id;
  useEffect(() => setRead(false), [newest]);
  const show = () => {
    setOpen(!open);
    if (open || !fresh) return;
    setRead(true);
    void request('/api/notices', { method: 'POST' }).catch(() => {});
  };
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div className="notification-wrap" ref={box}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t(lang, 'notifications', 'menu.notifications.aria')}
        aria-expanded={open}
        onClick={show}
      >
        <Bell size={19} />
        {(!!data?.notifications?.length || !!fresh) && <i className="notification-dot" />}
      </Button>
      {open && (
        <div className="notification-menu panel">
          <h3>{t(lang, 'notifications', 'menu.notifications.title')}</h3>
          <PushToggle compact />
          {notices.map((n) => (
            <a key={n.id} className="notification-item" href={n.url} onClick={() => setOpen(false)}>
              <b>{n.title}</b>
              {n.body && <span>{n.body}</span>}
              <small>{agoText(n.at, lang)}</small>
            </a>
          ))}
          {data?.notifications?.length ? (
            data.notifications.map((n: any) => <p key={n.id}>{n.title || n.message}</p>)
          ) : notices.length ? null : (
            <p>{t(lang, 'empty', 'menu.no-activity-yet.text')}</p>
          )}
        </div>
      )}
    </div>
  );
}
/** 👤 Profil (kirmagan bo'lsa — «Kirish»). */
function ProfileChip() {
  const { data, lang, legacy } = useApp();
  const user = data?.user,
    signedIn = !!user || !!legacy;
  return (
    <button
      className="header-profile"
      onClick={() => navigate(signedIn ? 'profile' : 'login')}
      aria-label={
        signedIn ? t(lang, 'profile', 'menu.profile.aria') : t(lang, 'login', 'menu.log-in.aria')
      }
    >
      <span>{(user?.name || legacy?.name || 'T')[0]}</span>
      <div>
        <b>{user?.name?.split(' ')[0] || legacy?.name || t(lang, 'login', 'menu.log-in.button')}</b>
        <small>{roleLabel(lang, user?.role, user?.learnerType, data?.mode) || 'Unistay'}</small>
      </div>
    </button>
  );
}
/** 🔒 «Pullik xizmatlar» vaqtincha yopiq: eski havola yoki bildirishnoma orqali kelgan talabaga xabar. */
function ServicesClosed() {
  const { lang } = useApp();
  return (
    <section className="panel soft-empty services-closed" role="status">
      <h1>
        {tr(
          lang,
          'Pullik xizmatlar vaqtincha yopiq',
          'Paid services are temporarily closed',
          'Платные услуги временно закрыты',
          'services.paid-services-temporarily-closed.title',
        )}
      </h1>
      <Button onClick={() => navigate('home')}>
        {tr(lang, 'Bosh sahifaga', 'Go home', 'На главную', 'services.go-home.button')}
      </Button>
    </section>
  );
}

/* Qidiruv: natijalar shu yerning o'zida, ochiladigan ro'yxatda (sahifa almashmaydi).
   ↑/↓ bilan tanlash, Enter — ochish, Esc — yopish. Mavzu raqami bilan ham topiladi («6» yoki «6-mavzu»). */
function SearchBox({ side = false }: { side?: boolean }) {
  const { data } = useApp();
  // 🔎 13: modul yoqilgan bo'lsa — bitta aqlli qidiruv, aks holda avvalgisi (kurs va mavzu nomi bo'yicha)
  return data?.search ? <SmartSearch side={side} /> : <TitleSearch side={side} />;
}
function TitleSearch({ side = false }: { side?: boolean }) {
  const { data, lang, call, toast, setLogin } = useApp(),
    [q, setQ] = useState(''),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(0),
    [focus, setFocus] = useState(false);
  const { mini } = useMenu();
  const norm = (v: string) =>
    v
      .toLocaleLowerCase()
      .replace(/[ʻʼ‘’`´]/g, "'")
      .trim();
  const query = norm(q);
  const courseTitle = (id: string) => data?.courses.find((c) => c.id === id)?.title || '';
  const results =
    !query || !data
      ? []
      : [
          ...data.courses
            .filter((c) => norm(c.title).includes(query))
            .map((c) => ({
              kind: 'course' as const,
              id: c.id,
              title: c.title,
              sub: t(lang, 'courses', 'menu.courses.text'),
            })),
          ...data.lessons
            .slice()
            .sort((a, b) => a.order - b.order)
            .filter((l) => {
              const n = String(l.order + 1);
              return (
                norm(l.title).includes(query) ||
                query === n ||
                norm(n + '-mavzu').startsWith(query) ||
                norm(n + ' mavzu').startsWith(query)
              );
            })
            .map((l) => ({
              kind: 'lesson' as const,
              id: l.id,
              title: l.title,
              sub:
                tr(lang, '{order}-mavzu', 'Topic {order2}', 'Тема {order2}', 'menu.topic.text', {
                  order: l.order + 1,
                  order2: l.order + 1,
                }) +
                ' · ' +
                courseTitle(l.courseId),
            })),
        ].slice(0, 8);
  async function go(r: (typeof results)[number] | undefined) {
    if (!r || !data) return;
    setQ('');
    setOpen(false);
    if (r.kind === 'course') return navigate('course/' + r.id);
    const l = data.lessons.find((x) => x.id === r.id)!;
    // ⏳ tayyorlanayotgan dars yoki katalogdagi qo'shimcha fan — «enroll» shart emas
    if (l.draft || data.courses.find((c) => c.id === l.courseId)?.extra)
      return navigate('lesson/' + l.id);
    if (data.mode === 'legacy' || data.limited) return navigate('lesson/' + l.id);
    if (!data.user) {
      if (data.mode === 'demo') navigate('login');
      else setLogin(true);
      return;
    }
    try {
      await call('enroll', { courseId: l.courseId });
      navigate('lesson/' + l.id);
    } catch (e) {
      toast((e as Error).message);
    }
  }
  // yig'ilgan ustunda faqat belgi: bosilsa ustun ochiladi va yozish joyi tayyor bo'ladi
  if (side && mini)
    return (
      <button
        type="button"
        className="side-find"
        aria-label={t(lang, 'search', 'menu.search-lessons-courses.aria')}
        title={t(lang, 'search', 'menu.search-lessons-courses.aria')}
        onClick={() => {
          setFocus(true);
          setMenuMini(false);
        }}
      >
        <Search size={19} />
      </button>
    );
  return (
    <div className="search-wrap">
      <label className="search-box">
        <Search size={18} />
        <input
          value={q}
          type="search"
          autoFocus={focus}
          role="combobox"
          aria-expanded={open && !!query}
          aria-controls="search-results"
          aria-label={t(lang, 'search', 'menu.search-lessons-courses.aria')}
          placeholder={
            side
              ? tr(lang, 'Qidirish', 'Search', 'Поиск', 'menu.search-side.placeholder')
              : t(lang, 'search', 'menu.search-lessons-courses.placeholder')
          }
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActive((i) => Math.min(results.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter') {
              e.preventDefault();
              void go(results[active]);
            } else if (e.key === 'Escape') {
              setQ('');
              setOpen(false);
            }
          }}
        />
        {q && (
          <button
            type="button"
            className="search-clear"
            aria-label={tr(lang, 'Tozalash', 'Clear', 'Очистить', 'menu.clear.aria')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setQ('')}
          >
            <X size={16} />
          </button>
        )}
      </label>
      {open && !!query && (
        <div className="search-results panel" id="search-results" role="listbox">
          {results.length ? (
            results.map((r, i) => (
              <button
                key={r.kind + r.id}
                role="option"
                aria-selected={i === active}
                className={i === active ? 'active' : ''}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => void go(r)}
              >
                <span className={'search-result-icon ' + r.kind}>
                  {r.kind === 'course' ? <GraduationCap size={17} /> : <BookOpen size={17} />}
                </span>
                <span>
                  <b>{r.title}</b>
                  <small>{r.sub}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))
          ) : (
            <p className="search-empty">
              {tr(
                lang,
                'Hech narsa topilmadi. Mavzu nomi yoki raqamini yozib ko‘ring.',
                'Nothing found. Try a topic title or number.',
                'Ничего не найдено. Введите название или номер темы.',
                'menu.nothing-found-try-topic.empty',
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
