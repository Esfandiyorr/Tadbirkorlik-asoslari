'use client';
import { useEffect, useState, type ReactNode } from 'react';
import {
  BookOpen,
  BriefcaseBusiness,
  ChevronRight,
  Clock3,
  Gamepad2,
  LibraryBig,
  LogIn,
  UserPlus,
  Bell,
  Package,
  KeyRound,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { TopicMark } from './topic-art';
import { navigate, sortedLessons, useOpenLesson, CourseCard } from './dashboard';
import { useNews, gameName, gameHref } from './announcements';
import { homeReminders } from './home-banner';
import { accessOf, dueText, topicPoints, tr } from '@/lib/points';
import { isPlayApp } from '@/lib/play-app';
import { availableModules, type ModuleId } from '@/lib/modules';
import { HOME_SECTIONS, type HomeSectionId } from '@/lib/site-settings';
import {
  STATUS_LABEL,
  type ServiceCard,
  type ServiceOrder,
  type ServicesView,
} from '@/lib/services';
import type { LibraryItem, MyReading } from '@/lib/library';
import type { Data, Lesson } from '@/lib/types';

/* 🏠 Bosh sahifa — talabaning ish stoli: qisqa salomlashish, bo'limlarga tezkor havolalar va har bo'limdan
   eng muhim ~3 ta narsa. Mazmuni yo'q bo'lim ko'rinmaydi; qaysi bo'lim chiqishi va tartibi — administrator
   «Sayt boshqaruvi → Brending» da belgilaydi (lib/site-settings.ts). */

const SHORTCUT_ICONS: Partial<Record<ModuleId, LucideIcon>> = {
  courses: BookOpen,
  library: LibraryBig,
  services: BriefcaseBusiness,
  arena: Gamepad2,
};
const PER_SECTION = 3;

export function Dashboard({ services }: { services: boolean }) {
  const { data, legacy } = useApp();
  if (!data?.user && !legacy) return <GuestHome />;
  return <LearnerHome key={data?.user?.id || legacy?.id} services={services} />;
}

function Shortcuts({ services }: { services: boolean }) {
  const { data, lang } = useApp();
  const items = availableModules({ closed: data?.user?.closed || [], services }).filter(
    (m) => SHORTCUT_ICONS[m.id],
  );
  if (!items.length) return null;
  return (
    <nav className="ds-shortcuts" aria-label={tr(lang, 'Bo‘limlar', 'Sections', 'Разделы')}>
      {items.map((m) => {
        const Icon = SHORTCUT_ICONS[m.id]!;
        return (
          <a key={m.id} href={'#' + m.href} className={'ds-shortcut is-' + m.id}>
            <span className="ds-shortcut-icon">
              <Icon size={20} strokeWidth={1.9} />
            </span>
            <span>{tr(lang, ...m.name)}</span>
          </a>
        );
      })}
    </nav>
  );
}

/** Bo'lim: sarlavha va «Barchasini ko'rish». */
function HomeSection({
  title,
  more,
  children,
  id,
}: {
  title: string;
  more?: string;
  children: ReactNode;
  id: string;
}) {
  const { lang } = useApp();
  return (
    <section className={'ds-section ds-home-' + id} aria-label={title}>
      <div className="ds-section-head">
        <h2 className="ds-section-title">{title}</h2>
        {more && (
          <a className="ds-more" href={'#' + more}>
            {tr(lang, 'Barchasini ko‘rish', 'See all', 'Смотреть все')}
            <ChevronRight size={15} aria-hidden="true" />
          </a>
        )}
      </div>
      {children}
    </section>
  );
}

/** Ro'yxat qatori: belgi, nom, qisqa izoh va bitta amal. */
function Row({
  icon,
  title,
  sub,
  urgent,
  action,
  onClick,
  href,
}: {
  icon: ReactNode;
  title: string;
  sub?: ReactNode;
  urgent?: boolean;
  action?: string;
  onClick?: () => void;
  href?: string;
}) {
  const body = (
    <>
      <span className="ds-row-icon">{icon}</span>
      <span className="ds-row-text">
        <b>{title}</b>
        {sub && <small className={urgent ? 'is-urgent' : ''}>{sub}</small>}
      </span>
      {action ? (
        <span className="ds-row-action">{action}</span>
      ) : (
        <ChevronRight size={17} className="ds-chev" />
      )}
    </>
  );
  return href ? (
    <a className="ds-row" href={href}>
      {body}
    </a>
  ) : (
    <button type="button" className="ds-row" onClick={onClick}>
      {body}
    </button>
  );
}

/** Davom ettirish uchun mavzular: avval ball beriladiganlari (muddati yaqini oldin), keyin boshlanganlari,
    keyin navbatdagi ochiq mavzu. */
function continueLessons(d: Data) {
  const lessons = sortedLessons(d),
    h = d.user?.readingHistory || {};
  const done = (l: Lesson) => h[l.id]?.status === 'read' && topicPoints(h[l.id]).total >= 100;
  const scoring = lessons
    .filter((l) => accessOf(d, l.id)?.state === 'score' && !done(l))
    .sort((a, b) => (accessOf(d, a.id)?.due || 0) - (accessOf(d, b.id)?.due || 0));
  const started = lessons.filter(
    (l) => h[l.id]?.status === 'started' && accessOf(d, l.id)?.state !== 'locked',
  );
  const next = lessons.filter((l) => !h[l.id] && !l.draft && accessOf(d, l.id)?.state !== 'locked');
  const seen = new Set<string>();
  return [...scoring, ...started, ...next]
    .filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)))
    .slice(0, PER_SECTION);
}

function useJson<T>(url: string | null) {
  const { request } = useApp();
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    if (!url) return;
    let alive = true;
    request(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => alive && setValue(v))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url, request]);
  return value;
}

function LearnerHome({ services }: { services: boolean }) {
  const { data, lang, legacy, settings } = useApp(),
    open = useOpenLesson();
  const d = data!,
    u = d.user,
    closed = u?.closed || [];
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const first = (u?.name || legacy?.name || '').split(' ')[0];
  const enabled = new Set(
    settings.home
      .filter((s) => s.on && HOME_SECTIONS.find((x) => x.id === s.id)?.ready)
      .map((s) => s.id),
  );
  const order = settings.home.map((s) => s.id).filter((id) => enabled.has(id));
  const libraryOn = enabled.has('reading') && !closed.includes('library');
  const servicesOn =
    !play && !!u && (enabled.has('orders') || (enabled.has('services') && services));
  const library = useJson<{ items: LibraryItem[]; mine: MyReading | null }>(
    libraryOn && u ? '/api/platform?view=library' : null,
  );
  const shop = useJson<ServicesView>(servicesOn ? '/api/services' : null);
  const { data: news, now } = useNews();
  const n = now();
  const main = d.courses.find((c) => !c.extra) || d.courses[0];
  const allReminders = homeReminders(
    d,
    sortedLessons(d),
    news?.live || null,
    news?.reminders,
    lang,
    open,
    n,
  );
  // ko'pi bilan 3 ta: avtomatik rejalar (bugungi mavzu, jonli test) o'qituvchi yozgan eslatmalarni siqib chiqarmaydi
  const notes = allReminders.filter((r) => r.kind === 'note');
  const reminders = [
    ...allReminders
      .filter((r) => r.kind !== 'note')
      .slice(0, Math.max(1, PER_SECTION - notes.length)),
    ...notes,
  ].slice(0, PER_SECTION);

  const sections: Partial<Record<HomeSectionId, ReactNode>> = {};

  // 📚 O'qishni davom ettirish
  if (!closed.includes('lessons')) {
    const lessons = continueLessons(d);
    const h = u?.readingHistory || {};
    if (lessons.length)
      sections.continue = (
        <HomeSection
          id="continue"
          title={L('O‘qishni davom ettirish', 'Continue studying', 'Продолжить обучение')}
          more={main ? 'course/' + main.id : 'courses'}
        >
          <div className="ds-rows">
            {lessons.map((l) => {
              const a = accessOf(d, l.id),
                due = a?.state === 'score' && a.due ? dueText(a.due, lang) : null,
                pts = topicPoints(h[l.id]).total;
              return (
                <Row
                  key={l.id}
                  icon={<TopicMark id={l.id} />}
                  title={`${l.order + 1}. ${l.title}`}
                  urgent={due?.urgent}
                  sub={
                    due ? (
                      <>
                        <Clock3 size={13} aria-hidden="true" /> {due.date} {L('gacha', 'due', 'до')}{' '}
                        · {due.left}
                      </>
                    ) : h[l.id] ? (
                      `${Math.round(pts)} / 100 ${L('ball', 'pts', 'баллов')}`
                    ) : (
                      L('Yangi mavzu', 'New topic', 'Новая тема')
                    )
                  }
                  action={
                    h[l.id]
                      ? L('Davom etish', 'Continue', 'Продолжить')
                      : L('Boshlash', 'Start', 'Начать')
                  }
                  onClick={() => open(l)}
                />
              );
            })}
          </div>
        </HomeSection>
      );
    else if (main)
      sections.continue = (
        <HomeSection id="continue" title={L('Kurslar', 'Courses', 'Курсы')} more="courses">
          <div className="ds-course-grid is-compact">
            <CourseCard course={main} />
          </div>
        </HomeSection>
      );
  }

  // 📦 Arizalar va buyurtmalar: xizmat buyurtmalari va kursga ruxsat so'rovlari
  if (enabled.has('orders')) {
    const active = (shop?.orders || [])
      .filter((o: ServiceOrder) => o.status === 'work' || o.status === 'review')
      .sort((a, b) => b.upd - a.upd);
    const requests = d.courses.filter(
      (c) => d.paid?.[c.id]?.pending || (c.id === main?.id && d.course?.pending),
    );
    const rows = [
      ...requests.map((c) => (
        <Row
          key={'req-' + c.id}
          icon={<KeyRound size={18} />}
          title={c.title}
          sub={L(
            'Kursga ruxsat so‘rovi ko‘rib chiqilmoqda',
            'Course access request in review',
            'Запрос доступа рассматривается',
          )}
          href={'#course/' + c.id}
        />
      )),
      ...active.map((o) => (
        <Row
          key={o.id}
          icon={<Package size={18} />}
          title={o.title}
          sub={tr(lang, ...STATUS_LABEL[o.status][1])}
          urgent={o.status === 'review'}
          href="#services/mine"
        />
      )),
    ].slice(0, PER_SECTION);
    if (rows.length)
      sections.orders = (
        <HomeSection
          id="orders"
          title={L('Arizalar va buyurtmalar', 'Applications and orders', 'Заявки и заказы')}
          more={active.length ? 'services/mine' : undefined}
        >
          <div className="ds-rows">{rows}</div>
        </HomeSection>
      );
  }

  // 📖 Kutubxona: o'qilayotgan kitoblar
  if (libraryOn && library?.mine) {
    const books = Object.entries(library.mine.books || {})
      .filter(([, p]) => !p.done && p.p > 0)
      .sort((a, b) => b[1].at - a[1].at)
      .map(([id, p]) => ({ item: library.items.find((x) => x.id === id), p }))
      .filter((x): x is { item: LibraryItem; p: (typeof x)['p'] } => !!x.item)
      .slice(0, PER_SECTION);
    if (books.length)
      sections.reading = (
        <HomeSection id="reading" title={L('Kutubxona', 'Library', 'Библиотека')} more="library">
          <div className="ds-rows">
            {books.map(({ item, p }) => (
              <Row
                key={item.id}
                icon={
                  item.img ? (
                    <img src={item.img} alt="" className="ds-row-cover" loading="lazy" />
                  ) : (
                    <BookOpen size={18} />
                  )
                }
                title={item.h}
                sub={
                  p.n
                    ? `${p.p} / ${p.n} ${L('bet', 'pages', 'стр.')}`
                    : L('O‘qilmoqda', 'Reading', 'Читаю')
                }
                action={L('O‘qish', 'Read', 'Читать')}
                href={'#library/read/' + item.id}
              />
            ))}
          </div>
        </HomeSection>
      );
  }

  // 💼 Mashhur xizmatlar
  if (enabled.has('services') && services && shop?.open && shop.catalog?.length) {
    const popular = shop.catalog
      .filter((k: ServiceCard) => !k.off)
      .slice()
      .sort((a, b) => b.used - a.used)
      .slice(0, PER_SECTION);
    if (popular.length)
      sections.services = (
        <HomeSection
          id="services"
          title={L('Mashhur xizmatlar', 'Popular services', 'Популярные услуги')}
          more="services"
        >
          <div className="ds-rows">
            {popular.map((k) => (
              <Row
                key={k.id}
                icon={<BriefcaseBusiness size={18} />}
                title={tr(lang, ...k.name)}
                sub={k.price ? k.price : tr(lang, ...k.text)}
                action={L('Buyurtma', 'Order', 'Заказать')}
                href="#services"
              />
            ))}
          </div>
        </HomeSection>
      );
  }

  // 🎮 Arena: bugungi yoki yaqin jonli o'yin
  if (enabled.has('arena') && !closed.includes('arena')) {
    const g = news?.live && news.live.end > n && news.live.start - n < 86400000 ? news.live : null;
    if (g)
      sections.arena = (
        <HomeSection id="arena" title={L('Arena', 'Arena', 'Арена')} more="arena">
          <div className="ds-rows">
            <Row
              icon={<Gamepad2 size={18} />}
              title={gameName(g, lang)}
              sub={
                g.start <= n
                  ? L('Hozir davom etmoqda', 'Happening now', 'Идёт сейчас')
                  : new Date(g.start).toLocaleTimeString(lang === 'en' ? 'en-GB' : lang, {
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZone: 'Asia/Tashkent',
                    })
              }
              urgent={g.start <= n}
              action={L('Qatnashish', 'Join', 'Участвовать')}
              href={gameHref(g)}
            />
          </div>
        </HomeSection>
      );
  }

  return (
    <div className="ds-page ds-home">
      <header className="ds-home-head">
        <h1>
          {first
            ? L(`Salom, ${first}!`, `Hello, ${first}!`, `Привет, ${first}!`)
            : L('Salom!', 'Hello!', 'Привет!')}
        </h1>
      </header>
      <Shortcuts services={services} />
      {!!reminders.length && (
        <section className="ds-notices" aria-label={L('Eslatmalar', 'Reminders', 'Напоминания')}>
          {reminders.map((r) =>
            r.go ? (
              <button key={r.key} type="button" className="ds-notice" onClick={r.go}>
                <Bell size={16} aria-hidden="true" />
                <span>{r.title}</span>
                {r.when && <em>{r.when}</em>}
              </button>
            ) : (
              <div key={r.key} className="ds-notice">
                <Bell size={16} aria-hidden="true" />
                <span>{r.title}</span>
                {r.when && <em>{r.when}</em>}
              </div>
            ),
          )}
        </section>
      )}
      {order.map((id) => sections[id] && <div key={id}>{sections[id]}</div>)}
    </div>
  );
}

/* ============================== MEHMON ============================== */
function GuestHome() {
  const { data, lang, setLogin, settings } = useApp(),
    d = data!;
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const login = () => (d.mode === 'demo' ? navigate('login') : setLogin(true));
  const courses = d.courses.filter(
    (c) => !c.closed && sortedLessons(d, c.id).some((l) => !l.draft),
  );
  return (
    <div className="ds-page ds-home ds-guest">
      <section className="ds-card ds-guest-intro">
        <h1>{settings.brand.name}</h1>
        <p>{settings.brand.description}</p>
        <div className="ds-actions">
          <Button onClick={login}>
            <LogIn size={16} />
            {L('Kirish', 'Sign in', 'Войти')}
          </Button>
          <Button variant="outline" onClick={login}>
            <UserPlus size={16} />
            {L('Ro‘yxatdan o‘tish', 'Sign up', 'Регистрация')}
          </Button>
        </div>
      </section>
      <Shortcuts services={false} />
      {!!courses.length && (
        <HomeSection id="courses" title={L('Kurslar', 'Courses', 'Курсы')} more="courses">
          <div className="ds-course-grid">
            {courses.slice(0, PER_SECTION).map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        </HomeSection>
      )}
    </div>
  );
}
