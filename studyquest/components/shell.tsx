'use client';
import { Fragment, useEffect, useRef, useState } from 'react';
import {
  House,
  BookOpen,
  LibraryBig,
  BriefcaseBusiness,
  Gamepad2,
  GraduationCap,
  Store,
  BadgePercent,
  Award,
  User,
  Shield,
  Search,
  Bell,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  LogIn,
  ChevronRight,
  Trophy,
  Package,
  Send,
  Inbox,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { LiveGate, NewsInbox, NewsPopup, useUnreadNews } from './announcements';
import { ServicesReadyPopup } from './services-ready';
import {
  CourseList,
  Badges,
  achievementsOf,
  navigate,
  adminChatPath,
  ADMIN_TAB,
} from './dashboard';
import { Dashboard } from './home';
import { BrandMark } from './brand-mark';
import { courseTotals, num, tr } from '@/lib/points';
import { LessonView, QuizView } from './lesson';
import { AuthPanel } from './auth-panel';
import { Leaderboard } from './leaderboard';
import { Games } from './games';
import { Staff } from './staff';
import { InstallApp } from './install-app';
import { NativeSurface } from './native-surface';
import { ChangePassword } from './change-password';
import { ForcePasswordChange } from './force-password';
import { Library } from './library';
import { CertificatePage } from './exam';
import { PremiumCard, SubscriberMark, usePremium } from './premium';
import { Services } from './services';
import { isPlayApp } from '@/lib/play-app';
import { AccountDelete } from './account-delete';
import { ProfileAvatar } from './avatars';
import { PushToggle } from './push-toggle';
import { NotificationPreferences } from './notification-preferences';
import { ConnectionNotice } from './connection-notice';
import { GoogleLinkCard } from './google-link-card';
import { Button } from './ui/button';
import { t, roleLabel } from '@/lib/i18n';
import type { Lang } from '@/lib/types';
import { CLOSED_TEXT, FEATURE_INFO, type Feature } from '@/lib/student-limits';
import { availableModules, mobileModules, moduleOf, type ModuleId } from '@/lib/modules';

const ICONS: Record<ModuleId, LucideIcon> = {
  home: House,
  courses: BookOpen,
  library: LibraryBig,
  grants: GraduationCap,
  services: BriefcaseBusiness,
  store: Store,
  discounts: BadgePercent,
  arena: Gamepad2,
  profile: User,
};

/* 🎚 «Talabalar bilan ishlash» → «Bo'limlar»: sahifa qaysi bo'limga tegishli. Yopilgani menyuda
   ko'rinmaydi, havola bilan ochilsa — «Bu bo'lim siz uchun yopilgan». */
function viewFeature(view: string): Feature | null {
  const parts = view.split('/'),
    main = parts[0],
    sub = parts.slice(1).join('/');
  if (main === 'lesson' || main === 'quiz' || main === 'topshiriq') return 'lessons';
  if (view === 'ranking' || (main === 'course' && parts[2] === 'ranking')) return 'ranking';
  // ✉️ «Adminga xabar» kurs ichida; eski #chat havolalari ham shu bo'limga keladi
  if (main === 'chat' || (main === 'course' && parts[2] === ADMIN_TAB)) return 'chat';
  if (main === 'arena') return /^(live|play\/(live|yozuv))$/.test(sub) ? 'live' : 'arena';
  if (main === 'library') return 'library';
  if (main === 'services' || main === 'slides') return 'services';
  if (main === 'badges') return 'badges';
  return null;
}
function FeatureClosed({ f, lang }: { f: Feature; lang: Lang }) {
  const i = FEATURE_INFO[f];
  return (
    <section className="ds-empty feature-closed" role="status">
      <h1>{tr(lang, i.uz, i.en, i.ru)}</h1>
      <p>{tr(lang, CLOSED_TEXT.uz, CLOSED_TEXT.en, CLOSED_TEXT.ru)}</p>
      <Button asChild>
        <a href="#home">{tr(lang, 'Bosh sahifa', 'Home', 'Главная')}</a>
      </Button>
    </section>
  );
}

export function StudyQuest() {
  const {
      data,
      lang,
      dark,
      setDark,
      loading,
      error,
      refresh,
      toast,
      setLogin,
      login,
      demoLogin,
      legacy,
      settings,
    } = useApp(),
    brand = settings.brand,
    [view, setView] = useState('home'),
    [menu, setMenu] = useState(false),
    [notifications, setNotifications] = useState(false),
    [searching, setSearching] = useState(false),
    [install, setInstall] = useState<any>(null),
    // Play Market ilovasi (TWA) ichidami — lib/play-app.ts; serverda doim false, brauzerda effektda aniqlanadi
    [play, setPlay] = useState(false);
  const bell = useRef<HTMLDivElement>(null);
  const unreadNews = useUnreadNews();
  useEffect(() => setPlay(isPlayApp()), []);
  useEffect(() => {
    const update = () => {
      setView(location.hash.slice(1) || 'home');
      setMenu(false);
      setNotifications(false);
      setSearching(false);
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
  // 🔔 bildirishnomalar oynasi tashqariga bosilganda yoki Esc bilan yopiladi
  useEffect(() => {
    if (!notifications) return;
    const down = (e: PointerEvent) => {
      const target = e.target as Element;
      // menyudan ochilgan oyna (masalan, e'lonlar ro'yxati) ichida bosish menyuni yopmaydi
      if (target.closest?.('.modal-backdrop')) return;
      if (bell.current && !bell.current.contains(target)) setNotifications(false);
    };
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setNotifications(false);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [notifications]);
  if (loading && !data)
    return (
      <div className="ds-loading" aria-busy="true">
        <span className="ds-brand">
          <BrandMark brand={brand} />
        </span>
        <div className="ds-loading-bar" />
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
      <div className="ds-empty ds-fatal">
        <span className="ds-brand">
          <BrandMark brand={brand} />
        </span>
        <p>{error}</p>
        <Button onClick={refresh}>{tr(lang, 'Qayta urinish', 'Try again', 'Повторить')}</Button>
        <a href="#login">{t(lang, 'login')}</a>
      </div>
    );
  const user = data.user,
    role = user?.role,
    mainView = view.split('/')[0],
    id = view.split('/')[1],
    staffRole = role === 'teacher' || role === 'admin',
    closed = user?.closed || [],
    // 💼 Xizmatlar: Play Market ilovasida yo'q (Google qoidasi); administrator ochmaguncha — vaqtincha yopiq
    services = !play && !!data.servicesShown && !closed.includes('services');
  const ctx = { closed, services };
  const signedIn = !!user || !!legacy;
  const adminCourse = data.courses.find((c) => !c.extra) || data.courses[0];
  const shut = viewFeature(view);
  const active = moduleOf(view);
  let content;
  if (view === 'login') content = <AuthPanel />;
  else if (shut && closed.includes(shut)) content = <FeatureClosed f={shut} lang={lang} />;
  else if (mainView === 'lesson')
    content = user ? (
      <LessonView key={id + (user?.id || legacy?.id || '')} id={id} />
    ) : (
      <AuthPanel />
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
        <Services key={user?.id || legacy?.id || 'guest'} sub={id || ''} />
      ) : (
        <ServicesClosed />
      );
  else if (mainView === 'arena') content = <Games sub={view.split('/').slice(1).join('/')} />;
  else if (view === 'teacher') content = staffRole ? <Staff /> : <AuthPanel />;
  else if (
    view === 'admin' ||
    view === 'admin/services' ||
    view === 'admin/content' ||
    view === 'admin/payments'
  )
    content =
      role === 'admin' ? (
        <Staff
          admin
          key={view}
          initialSection={
            id === 'services' || id === 'content' || id === 'payments' ? id : undefined
          }
        />
      ) : (
        <AuthPanel />
      );
  else if (view === 'app')
    content = <InstallApp prompt={install} onInstalled={() => setInstall(null)} />;
  else if (view === 'profile')
    content = signedIn ? (
      <Profile key={user?.id || legacy?.id} services={services} />
    ) : (
      <AuthPanel />
    );
  else content = <Dashboard services={services} />;
  if (content.type === AuthPanel) return content;
  // 🔑 1111 bilan kirgan talaba avval yangi parol qo'yadi (boshqa oynalar chiqmaydi)
  const popups =
    user?.role === 'student' && user.id.startsWith('legacy_') && user.mustChangePassword ? (
      <ForcePasswordChange />
    ) : (
      <>
        <LiveGate />
        <NewsPopup />
        <ServicesReadyPopup />
      </>
    );
  if (mainView === 'lesson' && user)
    return (
      <main className="focus-learning">
        <ConnectionNotice />
        {content}
        {popups}
      </main>
    );
  const name = (m: { name: [string, string, string] }) => tr(lang, ...m.name);
  const sideModules = availableModules(ctx).filter((m) => m.id !== 'profile');
  const firstName = user?.name?.split(' ')[0] || legacy?.name || '';
  const initial = (user?.name || legacy?.name || '?').trim()[0]?.toUpperCase() || '?';
  return (
    <div className="app-shell ds-shell">
      <ConnectionNotice />
      {popups}
      {menu && (
        <button
          className="ds-scrim"
          aria-label={tr(lang, 'Menyuni yopish', 'Close menu', 'Закрыть меню')}
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={'sidebar ds-sidebar' + (menu ? ' open' : '')}>
        <div className="ds-sidebar-top">
          <a className="ds-brand" href="#home" aria-label={brand.name}>
            <BrandMark brand={brand} />
          </a>
          <button
            className="ds-icon-btn ds-sidebar-close"
            aria-label={tr(lang, 'Menyuni yopish', 'Close menu', 'Закрыть меню')}
            onClick={() => setMenu(false)}
          >
            <X size={20} />
          </button>
        </div>
        <nav aria-label={t(lang, 'menu')}>
          {sideModules.map((m) => {
            const Icon = ICONS[m.id];
            return (
              <a
                key={m.id}
                href={'#' + m.href}
                className={active === m.id ? 'active' : ''}
                aria-current={active === m.id ? 'page' : undefined}
              >
                <Icon size={19} strokeWidth={1.9} />
                {name(m)}
              </a>
            );
          })}
        </nav>
        {staffRole && (
          <nav
            className="ds-nav-staff"
            aria-label={tr(lang, 'Boshqaruv', 'Management', 'Управление')}
          >
            <span className="ds-nav-label">
              {tr(lang, 'Boshqaruv', 'Management', 'Управление')}
            </span>
            <a className={view === 'teacher' ? 'active' : ''} href="#teacher">
              <GraduationCap size={19} strokeWidth={1.9} />
              {t(lang, 'teacher')}
            </a>
            {role === 'admin' && (
              <a className={mainView === 'admin' ? 'active' : ''} href="#admin">
                <Shield size={19} strokeWidth={1.9} />
                {t(lang, 'admin')}
              </a>
            )}
          </nav>
        )}
        <div className="ds-sidebar-foot">
          <LangSwitch />
          <button
            className="ds-icon-btn"
            aria-label={t(lang, 'theme')}
            title={t(lang, 'theme')}
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
      </aside>
      <div className="ds-workspace">
        <header className={'app-header ds-header' + (searching ? ' is-searching' : '')}>
          <button
            className="ds-icon-btn ds-only-mobile"
            aria-label={tr(lang, 'Menyu', 'Menu', 'Меню')}
            onClick={() => setMenu(true)}
          >
            <Menu size={21} />
          </button>
          <a className="ds-brand ds-only-mobile" href="#home" aria-label={brand.name}>
            <BrandMark brand={brand} />
          </a>
          <SearchBox onClose={() => setSearching(false)} />
          <div className="ds-header-actions">
            <button
              className="ds-icon-btn ds-only-mobile ds-search-toggle"
              aria-label={t(lang, 'search')}
              onClick={() => setSearching(true)}
            >
              <Search size={20} />
            </button>
            <div className="ds-bell" ref={bell}>
              <button
                className="ds-icon-btn"
                aria-label={t(lang, 'notifications')}
                aria-expanded={notifications}
                onClick={() => setNotifications(!notifications)}
              >
                <Bell size={20} />
                {(!!data.notifications?.length || unreadNews > 0) && <i className="ds-dot" />}
              </button>
              {notifications && (
                <div
                  className="notification-menu ds-popover"
                  role="dialog"
                  aria-label={t(lang, 'notifications')}
                >
                  <h3>{t(lang, 'notifications')}</h3>
                  <NewsInbox />
                  <PushToggle compact />
                  {data.notifications?.length ? (
                    <ul className="ds-notice-list">
                      {data.notifications.map((n: any) => (
                        <li key={n.id}>{n.title || n.message}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="ds-muted">{t(lang, 'empty')}</p>
                  )}
                </div>
              )}
            </div>
            {signedIn ? (
              <a
                className={'ds-avatar-btn' + (active === 'profile' ? ' active' : '')}
                href="#profile"
                aria-label={t(lang, 'profile')}
              >
                <span className="ds-avatar">{initial}</span>
                <span className="ds-avatar-name">{firstName}</span>
              </a>
            ) : (
              <Button
                size="sm"
                onClick={() => (data.mode === 'demo' ? navigate('login') : setLogin(true))}
              >
                <LogIn size={16} />
                {t(lang, 'login')}
              </Button>
            )}
          </div>
        </header>
        {data.mode === 'demo' && (
          <div className="ds-demo-bar">
            <span>{t(lang, 'demo')}</span>
            <select
              aria-label={tr(lang, 'Demo rol', 'Demo role', 'Демо-роль')}
              value={role || ''}
              onChange={(e) => demoLogin(e.target.value).catch((e) => toast(e.message))}
            >
              <option value="">{t(lang, 'login')}</option>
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
        <main className="app-main ds-main">
          {/* har bir sahifa (masalan, #services → #services/mine) yangidan ochiladi va ma'lumotini qayta oladi;
              kutubxona ichida (kitob haqida, o'qish) sahifa qayta yuklanmaydi */}
          <Fragment key={mainView === 'library' ? 'library' : view}>{content}</Fragment>
        </main>
      </div>
      {/* 📱 Pastki menyu — ko'pi bilan 5 ta band (lib/modules.ts) */}
      <nav className="bottom-nav ds-bottom-nav" aria-label={t(lang, 'menu')}>
        {mobileModules(ctx).map((m) => {
          const Icon = m.id === 'profile' && !signedIn ? LogIn : ICONS[m.id];
          const href = m.id === 'profile' && !signedIn ? 'login' : m.href;
          const label =
            m.id === 'profile' && !signedIn ? t(lang, 'login') : tr(lang, ...(m.short || m.name));
          const on = active === m.id;
          return (
            <a
              key={m.id}
              href={'#' + href}
              className={on ? 'active' : ''}
              aria-current={on ? 'page' : undefined}
            >
              <Icon size={22} strokeWidth={on ? 2.2 : 1.8} />
              <span>{label}</span>
            </a>
          );
        })}
      </nav>
    </div>
  );
}

function LangSwitch() {
  const { lang, setLang } = useApp();
  return (
    <div className="ds-seg" role="group" aria-label="Til / Language">
      {(['uz', 'en', 'ru'] as Lang[]).map((l) => (
        <button
          key={l}
          className={lang === l ? 'on' : ''}
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

/** 🔒 «Xizmatlar» vaqtincha yopiq: eski havola yoki bildirishnoma orqali kelgan talabaga xabar. */
function ServicesClosed() {
  const { lang } = useApp();
  return (
    <section className="ds-empty services-closed" role="status">
      <h1>
        {tr(
          lang,
          'Xizmatlar vaqtincha yopiq',
          'Services are temporarily closed',
          'Услуги временно закрыты',
        )}
      </h1>
      <Button onClick={() => navigate('home')}>
        {tr(lang, 'Bosh sahifaga', 'Go home', 'На главную')}
      </Button>
    </section>
  );
}

/* ============================== PROFIL ============================== */
function Profile({ services }: { services: boolean }) {
  const { data, lang, call, toast, legacy, setLogin, logout, dark, setDark } = useApp(),
    u = data?.user,
    [name, setName] = useState(u?.name || legacy?.name || ''),
    [visible, setVisible] = useState(u?.leaderboardVisible !== false),
    [advanced, setAdvanced] = useState(false);
  const subscription = usePremium();
  const premium = subscription.premium?.state;
  const totals = courseTotals(data!),
    awards = achievementsOf(data!),
    earned = awards.filter((a) => a.value >= a.goal).length,
    closed = u?.closed || [],
    staffRole = u?.role === 'teacher' || u?.role === 'admin',
    group = u?.learnerType === 'independent' ? '' : u?.classId || legacy?.group || '',
    shown = u?.name || legacy?.name || name,
    initials = shown
      .split(' ')
      .map((x) => x[0])
      .slice(0, 2)
      .join('');
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  /* Faoliyat: hozir ishlaydigan bo'limlar. Grant arizalari va do'kon buyurtmalari tayyor bo'lganda shu ro'yxatga
     qo'shiladi (bo'sh yoki ishlamaydigan band ko'rsatilmaydi). */
  const activity: { id: string; icon: LucideIcon; label: string; hint?: string; href: string }[] = [
    ...(!closed.includes('badges')
      ? [
          {
            id: 'badges',
            icon: Award,
            label: t(lang, 'badges'),
            hint: earned + '/' + awards.length,
            href: 'badges',
          },
        ]
      : []),
    ...(!closed.includes('ranking') && data!.courses[0]
      ? [{ id: 'ranking', icon: Trophy, label: t(lang, 'ranking'), href: 'ranking' }]
      : []),
    ...(services && u
      ? [
          {
            id: 'orders',
            icon: Package,
            label: L('Xizmat buyurtmalarim', 'My service orders', 'Мои заказы услуг'),
            href: 'services/mine',
          },
        ]
      : []),
    ...(u && !closed.includes('chat')
      ? [
          {
            id: 'support',
            icon: staffRole ? Inbox : Send,
            label: staffRole
              ? L('Kelgan xabarlar', 'Inbox', 'Входящие')
              : L('Adminga xabar', 'Message the admin', 'Написать админу'),
            href: adminChatPath(data),
          },
        ]
      : []),
    {
      id: 'app',
      icon: Smartphone,
      label: L('Telefon ilovasi', 'Phone app', 'Приложение'),
      href: 'app',
    },
  ];
  return (
    <div className="ds-page ds-profile">
      <section className="ds-card ds-profile-head">
        <ProfileAvatar initials={initials} />
        <div className="ds-profile-id">
          <h1>
            {shown}
            {premium?.active && !premium.staff && <SubscriberMark />}
          </h1>
          <p>
            {roleLabel(lang, u?.role || 'student', u?.learnerType)}
            {group ? ' · ' + group : ''}
          </p>
          <small>ID: {u?.id || legacy?.id}</small>
        </div>
        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut size={16} />
          {t(lang, 'logout')}
        </Button>
      </section>
      {u?.readingHistory && u.learnerType !== 'independent' && (
        <div className="ds-stats">
          <div>
            <b>{num(u.academicPoints ?? totals.points)}</b>
            <span>{L('Umumiy ball', 'Total points', 'Общий балл')}</span>
          </div>
          <div>
            <b>
              {totals.read}/{totals.lessons}
            </b>
            <span>{L('O‘qilgan mavzular', 'Topics read', 'Прочитано тем')}</span>
          </div>
          <div>
            <b>
              {earned}/{awards.length}
            </b>
            <span>{t(lang, 'badges')}</span>
          </div>
        </div>
      )}
      <section className="ds-section">
        <h2 className="ds-section-title">{L('Faoliyat', 'Activity', 'Активность')}</h2>
        <div className="ds-list">
          {activity.map((a) => (
            <a key={a.id} className="ds-list-row" href={'#' + a.href}>
              <span className="ds-list-icon">
                <a.icon size={18} />
              </span>
              <span className="ds-list-text">{a.label}</span>
              {a.hint && <span className="ds-list-hint">{a.hint}</span>}
              <ChevronRight size={17} className="ds-chev" />
            </a>
          ))}
        </div>
      </section>
      {u && <PremiumCard name={shown} {...subscription} />}
      <section className="ds-section">
        <h2 className="ds-section-title">{L('Sozlamalar', 'Settings', 'Настройки')}</h2>
        <div className="ds-card ds-settings">
          <div className="ds-setting-row">
            <span>{L('Til', 'Language', 'Язык')}</span>
            <LangSwitch />
          </div>
          <div className="ds-setting-row">
            <span>{L('Tungi rejim', 'Dark mode', 'Тёмная тема')}</span>
            <button
              role="switch"
              aria-checked={dark}
              aria-label={L('Tungi rejim', 'Dark mode', 'Тёмная тема')}
              className={'ds-switch' + (dark ? ' on' : '')}
              onClick={() => setDark(!dark)}
            >
              <i />
            </button>
          </div>
        </div>
        <details className="ds-card ds-fold">
          <summary>{L('Shaxsiy ma’lumotlar', 'Personal details', 'Личные данные')}</summary>
          <form
            className="ds-form"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await call('profile', { name, leaderboardVisible: visible });
                toast(L('Saqlandi', 'Saved', 'Сохранено'));
              } catch (err) {
                toast((err as Error).message);
              }
            }}
          >
            <label>
              {L('Ism va familiya', 'Full name', 'Имя и фамилия')}
              <input
                required
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
              />
              {L('Reytingda ko‘rinish', 'Show me on the leaderboard', 'Показывать меня в рейтинге')}
            </label>
            <Button disabled={!u}>{t(lang, 'save')}</Button>
          </form>
        </details>
        <details className="ds-card ds-fold">
          <summary>{L('Bildirishnomalar', 'Notifications', 'Уведомления')}</summary>
          <div className="ds-fold-body">
            <PushToggle />
            <NotificationPreferences />
          </div>
        </details>
        <details className="ds-card ds-fold">
          <summary>
            {L('Hisob va xavfsizlik', 'Account and security', 'Аккаунт и безопасность')}
          </summary>
          <div className="ds-fold-body">
            <ChangePassword />
            <GoogleLinkCard />
            <section className="panel profile-card">
              <h2>{L('Hisob va guruh', 'Account and group', 'Аккаунт и группа')}</h2>
              <p className="muted">
                {u?.learnerType === 'independent'
                  ? L(
                      'Mustaqil ta’lim · universitet guruhi talab qilinmaydi.',
                      'Independent learning · no university group required.',
                      'Самостоятельное обучение · группа не требуется.',
                    )
                  : L(
                      'Guruhni almashtirish yoki hisob ma’lumotlarini ko‘rish.',
                      'Change your group or view account details.',
                      'Смена группы и данные аккаунта.',
                    )}
              </p>
              <Button
                variant="outline"
                onClick={() => (legacy ? setAdvanced(!advanced) : setLogin(true))}
              >
                {L('Hisob ma’lumotlari', 'Account details', 'Данные аккаунта')}
              </Button>
            </section>
            {advanced && (
              <NativeSurface
                className="native-workspace"
                title={L('Hisob va guruh', 'Account and group', 'Аккаунт и группа')}
                src="/legacy/index.html?sqEmbed=account"
              />
            )}
            <AccountDelete />
          </div>
        </details>
      </section>
    </div>
  );
}

/* Qidiruv: natijalar shu yerning o'zida, ochiladigan ro'yxatda (sahifa almashmaydi).
   ↑/↓ bilan tanlash, Enter — ochish, Esc — yopish. Mavzu raqami bilan ham topiladi («6» yoki «6-mavzu»). */
function SearchBox({ onClose }: { onClose: () => void }) {
  const { data, lang, call, toast, setLogin } = useApp(),
    [q, setQ] = useState(''),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(0);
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
              sub: t(lang, 'courses'),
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
                tr(
                  lang,
                  l.order + 1 + '-mavzu',
                  'Topic ' + (l.order + 1),
                  'Тема ' + (l.order + 1),
                ) +
                ' · ' +
                courseTitle(l.courseId),
            })),
        ].slice(0, 8);
  async function go(r: (typeof results)[number] | undefined) {
    if (!r || !data) return;
    setQ('');
    setOpen(false);
    onClose();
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
  return (
    <div className="ds-search">
      <label className="search-box">
        <Search size={18} aria-hidden="true" />
        <input
          value={q}
          type="search"
          role="combobox"
          aria-expanded={open && !!query}
          aria-controls="search-results"
          aria-label={t(lang, 'search')}
          placeholder={t(lang, 'search')}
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
              onClose();
            }
          }}
        />
        <button
          type="button"
          className="ds-search-cancel"
          aria-label={tr(lang, 'Tozalash', 'Clear', 'Очистить')}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setQ('');
            onClose();
          }}
          hidden={!q}
        >
          <X size={16} />
        </button>
      </label>
      {open && !!query && (
        <div className="search-results ds-popover" id="search-results" role="listbox">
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
                <span className="ds-list-icon">
                  {r.kind === 'course' ? <GraduationCap size={17} /> : <BookOpen size={17} />}
                </span>
                <span className="ds-list-text">
                  <b>{r.title}</b>
                  <small>{r.sub}</small>
                </span>
                <ChevronRight size={16} className="ds-chev" />
              </button>
            ))
          ) : (
            <p className="ds-muted">
              {tr(
                lang,
                'Hech narsa topilmadi. Mavzu nomi yoki raqamini yozib ko‘ring.',
                'Nothing found. Try a topic title or number.',
                'Ничего не найдено. Введите название или номер темы.',
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
