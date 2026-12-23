'use client';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  ArrowLeft,
  BookOpen,
  Play,
  Trophy,
  ChevronRight,
  Check,
  Lock,
  LogIn,
  UserPlus,
  Clock3,
  Target,
  Gamepad2,
  Inbox,
  Send,
  Award,
  BookOpenCheck,
  BriefcaseBusiness,
  GraduationCap,
  LibraryBig,
  Lightbulb,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from './provider';
import catalog from '@/lib/catalog.generated.json';
import { Button } from './ui/button';
import { TopicArt, CourseArt } from './topic-art';
import { useShownSkin } from './skin';
import { DaftarHome } from './daftar-home';
import { BrandMark } from './cms/brand';
import { Arranged, HomeNews, HomeOrders, HomeTop, PlacedHero, useArrangement } from './cms/home';
import { HomeReminders } from './home-reminders';
import { useNews } from './announcements';
import { learnCards, useLearnFeed } from './learn-feed';
import { PushInvite } from './push-toggle';
import { SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { useAcademicBoard } from './avatars';
import { HomeBanner, homeReminders } from './home-banner';
import { ResumeCard } from './resume';
import { MistakesCard } from './mistakes';
import { PremiumSideCard, SubscriberMark } from './premium';
import { Leaderboard } from './leaderboard';
import { CourseGate, PaidCourseGate } from './course-gate';
import { CourseLessons } from './course-lessons';
import { ExamPrep } from './exam';
import { SupportChat, SupportInbox } from './support-chat';
import { CourseOverview } from './course-overview';
import { PointsRing, PointsBreakdown } from './points-ui';
import { readsInbox } from '@/lib/admin/duties';
import { MAIN_COURSE_ID } from '@/lib/course-access';
import { t } from '@/lib/i18n';
import { isPlayApp } from '@/lib/play-app';
import { accessOf, courseTotals, dueText, durationText, num, topicPoints, tr } from '@/lib/points';
import type { Course, Data, Lang, Lesson } from '@/lib/types';
import type { Feature } from '@/lib/student-limits';
import { Emo } from './emo';
import type { Vars } from '@/lib/cms/runtime';

export const navigate = (view: string) => {
  location.hash = view;
};
/** ✉️ «Adminga xabar» — asosiy fan ichidagi bo'lim (#course/<id>/xabar). Eski #chat havolalari ham shu yerga keladi. */
export const ADMIN_TAB = 'xabar';
export function adminChatPath(d: Pick<Data, 'courses'> | null | undefined) {
  const c = d?.courses.find((x) => !x.extra) || d?.courses[0];
  return c ? 'course/' + c.id + '/' + ADMIN_TAB : 'courses';
}
export function ProgressBar({ value }: { value: number }) {
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: Math.min(100, value) + '%' }}
        transition={{ duration: 0.6 }}
      />
    </div>
  );
}

/** Darsni ochish: yopiq mavzuga kiritmaydi, mehmonni kirishga yuboradi. */
function useOpenLesson() {
  const { data, call, toast, setLogin, lang } = useApp();
  return async (l: Lesson) => {
    const d = data!;
    const access = accessOf(d, l.id);
    if (access?.state === 'locked') {
      toast(
        tr(
          lang,
          '🔒 Bu mavzu hali ochilmagan — o‘qituvchi darsda ochadi.',
          '🔒 This topic is not open yet — the teacher opens it in class.',
          '🔒 Эта тема ещё закрыта — преподаватель откроет её на занятии.',
          'topics.this-topic-not-open.message',
        ),
      );
      return;
    }
    // ⏳ tayyorlanayotgan dars — reja sahifasi; 📚 katalogdagi qo'shimcha fan bazada yo'q — «enroll» shart emas
    if (l.draft || d.courses.find((c) => c.id === l.courseId)?.extra)
      return navigate('lesson/' + l.id);
    if (d.mode === 'legacy' || d.limited) return navigate('lesson/' + l.id);
    if (!d.user) {
      if (d.mode === 'demo') navigate('login');
      else setLogin(true);
      return;
    }
    try {
      await call('enroll', { courseId: l.courseId });
      navigate('lesson/' + l.id);
    } catch (e) {
      toast((e as Error).message);
    }
  };
}

const sortedLessons = (d: Data, courseId = d.courses?.find((c) => !c.extra)?.id) =>
  d.lessons
    .filter((l) => !courseId || l.courseId === courseId)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id, undefined, { numeric: true }));

/* ============================== BOSH SAHIFA ============================== */
export function Dashboard() {
  const { data, legacy } = useApp();
  // 🎨 Premium «Daftar» dizayni — server tasdiqlagan bo'lsa (yoki shu oynada ko'rib chiqilsa)
  const skin = useShownSkin();
  if (!data?.user && !legacy) return <GuestHome />;
  if (skin === 'daftar' && data?.user) return <DaftarEntry key={'daftar-' + data.user.id} />;
  return <LearnerHome key={data?.user?.id || legacy?.id} />;
}
function DaftarEntry() {
  const { data } = useApp(),
    open = useOpenLesson();
  return (
    <DaftarHome
      lessons={sortedLessons(data!)}
      open={open}
      courses={<HomeCourses />}
      tips={
        <>
          <StudyTip />
          <AchievementsPreview />
        </>
      }
    />
  );
}

/** Mening kurslarim: karta, mavzular soni va natija. */
function HomeCourses() {
  const { data, lang } = useApp();
  const d = data!,
    u = d.user;
  const university = u?.learnerType !== 'independent';
  const hasAcademic = !!u?.readingHistory;
  return (
    <section>
      <div className="section-heading">
        <h2>
          <GraduationCap size={19} aria-hidden="true" />
          {tr(lang, 'Mening kurslarim', 'My courses', 'Мои курсы', 'home.my-courses.title')}
        </h2>
        <button onClick={() => navigate('courses')}>
          {tr(lang, 'Barcha mavzular', 'All topics', 'Все темы', 'home.all-topics.button')}
          <ChevronRight size={15} />
        </button>
      </div>
      <div className="course-grid">
        {d.courses.map((c) => {
          const topics = sortedLessons(d, c.id),
            scoped = courseTotals(d, c.id),
            done = topics.filter((l) => u?.readingHistory?.[l.id]?.status === 'read').length;
          return (
            <button className="course-card" key={c.id} onClick={() => navigate('course/' + c.id)}>
              <CourseArt id={c.id} title={c.title} kind={c.illustration} />
              <div className="course-card-body">
                <span className="course-level">
                  {c.closed || c.paid ? <CourseChip course={c} /> : 'TerDU · ' + c.difficulty}
                </span>
                <h3>{c.title}</h3>
                <p>
                  {topics.length} {tr(lang, 'ta mavzu', 'topics', 'тем', 'home.topics-3.text')}
                  <span>
                    {hasAcademic && university && !c.extra
                      ? `${num(scoped.points)} / ${scoped.max} ${tr(lang, 'ball', 'pts', 'баллов', 'home.pts.text')}`
                      : `${done}/${topics.length}`}
                  </span>
                </p>
                <ProgressBar
                  value={
                    hasAcademic && university && !c.extra
                      ? (scoped.points / Math.max(1, scoped.max)) * 100
                      : (done / Math.max(1, topics.length)) * 100
                  }
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
function StudyTip() {
  const { lang } = useApp();
  return (
    <div className="study-tip">
      <span>
        <Lightbulb size={20} aria-hidden="true" />
      </span>
      <p>
        {tr(
          lang,
          'Har mavzu — 100 ball: 30 ball slaydlar, 20 ball 1 soat o‘qish, 50 ball yakuniy test.',
          'Each topic is worth 100 points: 30 for slides, 20 for one hour of reading, 50 for the final test.',
          'Каждая тема — 100 баллов: 30 за слайды, 20 за час чтения, 50 за итоговый тест.',
          'home.each-topic-worth-100.text',
        )}
      </p>
    </div>
  );
}
/** Bosh sahifadagi bo'lim kartalari: Kurslar, Arena, Kitoblar, Pullik xizmatlar — nomi, bitta ikonka va
    amal. Administrator «Sayt rasmlari»da ikonka o'rniga rasm qo'yishi mumkin (SiteVisual). */
function QuickLinks({ only }: { only?: string }) {
  const { lang, data } = useApp();
  // 💼 Play Market ilovasida pullik xizmatlar ko'rsatilmaydi (lib/play-app.ts)
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const n = data?.courses.length || 0;
  const main = data?.courses[0]?.id;
  const topics = data && main ? sortedLessons(data, main).length : 0;
  // telefonda faqat asosiylari (Kurslar, Pullik xizmatlar); qolganlari — «extra» (☰ menyuda bor)
  const items: {
    id: string;
    icon: LucideIcon;
    emoji: string;
    name: string;
    hint: string;
    go: string;
    href?: string;
    extra?: boolean;
  }[] = [
    // 📚 bitta «Kurslar» kartasi: asosiy fan mavzulariga to'g'ri olib boradi (barcha kurslar ro'yxati — menyuda)
    main
      ? {
          id: 'courses',
          href: 'course/' + main,
          icon: BookOpen,
          emoji: '📚',
          name: L('Kurslar', 'Courses', 'Курсы', 'home.courses.label'),
          hint: L('{topics} ta mavzu', '{topics} topics', 'Тем: {topics}', 'home.topics.text', {
            topics,
          }),
          go: L('O‘qish', 'Study', 'Учиться', 'home.study.text'),
        }
      : {
          id: 'courses',
          icon: BookOpen,
          emoji: '📚',
          name: L('Kurslar', 'Courses', 'Курсы', 'home.courses-2.label'),
          hint: L('{count} ta kurs', '{count} courses', 'Курсов: {count}', 'home.courses.text', {
            count: n,
          }),
          go: L('Davom etish', 'Continue', 'Продолжить', 'home.continue.text'),
        },
    {
      id: 'arena',
      icon: Gamepad2,
      emoji: '🎮',
      name: L('Arena', 'Arena', 'Арена', 'home.arena.label'),
      hint: L(
        'Jonli test va jamoaviy poyga',
        'Live quiz and team race',
        'Живой тест и командная гонка',
        'home.live-quiz-team-race.text',
      ),
      go: L('Kirish', 'Open', 'Открыть', 'home.open.text'),
      extra: true,
    },
    {
      id: 'library',
      icon: LibraryBig,
      emoji: '📖',
      name: L('Kitoblar', 'Books', 'Книги', 'home.books.label'),
      hint: L(
        'Qo‘llanma va namunalar',
        'Guides and templates',
        'Пособия и шаблоны',
        'home.guides-templates.text',
      ),
      go: L('Ochish', 'Open', 'Открыть', 'home.open-2.text'),
      extra: true,
    },
    ...(!play && data?.servicesShown
      ? [
          {
            id: 'services',
            icon: BriefcaseBusiness,
            emoji: '💼',
            name: L(
              'Pullik xizmatlar',
              'Paid services',
              'Платные услуги',
              'home.paid-services.label',
            ),
            hint: L(
              'Taqdimot, dizayn, tarjima',
              'Slides, design, translation',
              'Слайды, дизайн, перевод',
              'home.slides-design-translation.text',
            ),
            go: L('Buyurtma berish', 'Order', 'Заказать', 'home.order.text'),
          },
        ]
      : []),
  ];
  // 🎚 guruh yoki talabaga yopilgan bo'limlar bosh sahifada ham ko'rinmaydi
  const shut = data?.user?.closed || [];
  const feature: Record<string, Feature> = {
    courses: 'lessons',
    arena: 'arena',
    library: 'library',
    services: 'services',
  };
  return (
    <nav
      className="quick-links home-sections"
      aria-label={L('Bo‘limlar', 'Sections', 'Разделы', 'home.sections.aria')}
    >
      {items
        .filter((x) => !shut.includes(feature[x.id]) && (!only || x.id === only))
        .map((x) => (
          <a
            key={x.id}
            href={'#' + (x.href || x.id)}
            className={'quick-link home-section is-' + x.id + (x.extra && !only ? ' is-extra' : '')}
          >
            <SiteVisual className="hs-icon" imageKey={visualPath('home', x.id)} icon={x.emoji}>
              <x.icon size={22} strokeWidth={2} />
            </SiteVisual>
            <b>{x.name}</b>
            <small>{x.hint}</small>
            <span className="hs-go">
              {x.go} <ChevronRight size={15} aria-hidden="true" />
            </span>
          </a>
        ))}
    </nav>
  );
}

function LearnerHome() {
  const { data, lang, legacy } = useApp(),
    open = useOpenLesson();
  const d = data!,
    u = d.user,
    staff = u?.role === 'teacher' || u?.role === 'admin',
    inbox = readsInbox(u, !!d.enabledModules),
    hasAcademic = !!u?.readingHistory,
    university = u?.learnerType !== 'independent';
  const name =
    u?.name || legacy?.name || tr(lang, 'Bilim izlovchi', 'Learner', 'Ученик', 'home.learner.text');
  const totals = courseTotals(d),
    lessons = sortedLessons(d);
  const active = lessons.filter((l) => accessOf(d, l.id)?.state === 'score');
  const avatarHome = u?.role === 'student' || u?.role === 'admin',
    board = useAcademicBoard(avatarHome);
  const avatar = avatarHome && !board.loading ? board.avatars.me : null;
  const hour = new Date(Date.now() + 18000000).getUTCHours();
  const hello =
    hour < 11
      ? tr(lang, 'Xayrli tong', 'Good morning', 'Доброе утро', 'home.good-morning.text')
      : hour < 18
        ? tr(lang, 'Xayrli kun', 'Good afternoon', 'Добрый день', 'home.good-afternoon.text')
        : tr(lang, 'Xayrli kech', 'Good evening', 'Добрый вечер', 'home.good-evening.text');
  const order = useArrangement();
  const { data: news, now: newsNow } = useNews();
  const { feed } = useLearnFeed();
  const banner = (quiet?: boolean) => (
    <HomeBanner
      name={hello + ', ' + name.split(' ')[0]}
      board={board}
      avatarSpot={avatarHome}
      premium={!!avatar?.premium}
      lessons={lessons}
      open={open}
      quiet={quiet}
    />
  );
  const stats = (
    <section className="stats-grid">
      {hasAcademic && university ? (
        <div className="stat-card">
          <SiteVisual className="stat-emoji" imageKey={visualPath('home', 'points')} icon="🏅">
            <Award size={22} />
          </SiteVisual>
          <div>
            <small>
              {tr(lang, 'Umumiy ball', 'Total points', 'Общий балл', 'home.total-points.text')}
            </small>
            <strong>{num(u?.academicPoints ?? totals.points)}</strong>
          </div>
        </div>
      ) : null}
      <div className="stat-card">
        <SiteVisual className="stat-emoji" imageKey={visualPath('home', 'reading')} icon="📖">
          <BookOpenCheck size={22} />
        </SiteVisual>
        <div>
          <small>
            {tr(lang, 'O‘qilgan mavzular', 'Topics read', 'Прочитано тем', 'home.topics-read.text')}
          </small>
          <strong>
            {hasAcademic ? totals.read : (d.progress || []).filter((p) => p.completed).length}
            <em> / {lessons.length}</em>
          </strong>
        </div>
      </div>
      {hasAcademic && (
        <div className="stat-card">
          <SiteVisual className="stat-emoji" imageKey={visualPath('home', 'time')} icon="⏱️">
            <Timer size={22} />
          </SiteVisual>
          <div>
            <small>
              {tr(lang, 'O‘qish vaqti', 'Reading time', 'Время чтения', 'home.reading-time.text')}
            </small>
            <strong className="stat-text">{durationText(totals.seconds, lang)}</strong>
          </div>
        </div>
      )}
      {!staff && (
        <div className="stat-card">
          <SiteVisual className="stat-emoji" imageKey={visualPath('home', 'scoring')} icon="🎯">
            <Target size={22} />
          </SiteVisual>
          <div>
            <small>
              {tr(
                lang,
                'Ball beriladigan',
                'Earning points now',
                'Сейчас с баллами',
                'home.earning-points-now.text',
              )}
            </small>
            <strong>
              {active.length}
              <em> {tr(lang, 'mavzu', 'topics', 'тем', 'home.topics-2.text')}</em>
            </strong>
          </div>
        </div>
      )}
    </section>
  );
  const due = !staff && (
    <section>
      <div className="section-heading">
        <h2>
          <Target size={19} aria-hidden="true" />
          {tr(
            lang,
            'Ball beradigan mavzular',
            'Topics earning points',
            'Темы с баллами',
            'home.topics-earning-points.title',
          )}
        </h2>
      </div>
      {active.length ? (
        <div className="due-list">
          {active.map((l) => {
            const h = u?.readingHistory?.[l.id],
              p = topicPoints(h),
              a = accessOf(d, l.id),
              due = a?.due ? dueText(a.due, lang) : null;
            return (
              <button key={l.id} className="due-item panel" onClick={() => open(l)}>
                <TopicArt id={l.id} course={l.courseId} compact />
                <span className="due-item-body">
                  <b>
                    {l.order + 1}. {l.title}
                  </b>
                  {due && (
                    <small className={due.urgent ? 'urgent' : ''}>
                      <Clock3 size={13} aria-hidden="true" /> {due.date}{' '}
                      {tr(lang, 'gacha', '', 'до', 'home.gacha.text')} · {due.left}
                    </small>
                  )}
                </span>
                <PointsRing value={p.total} size={52} />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="soft-empty panel">
          <span>
            <BookOpen size={26} aria-hidden="true" />
          </span>
          <p>
            {tr(
              lang,
              'Hozircha ball beriladigan mavzu yo‘q.',
              'No topic is earning points right now.',
              'Сейчас нет тем с баллами.',
              'home.no-topic-earning-points.empty',
            )}
          </p>
          <div className="row-actions">
            <Button variant="outline" onClick={() => navigate('courses')}>
              <BookOpen size={16} /> {t(lang, 'courses', 'home.courses.button')}
            </Button>
            <Button variant="outline" onClick={() => navigate('arena')}>
              <Gamepad2 size={16} /> {tr(lang, 'Arena', 'Arena', 'Арена', 'home.arena.button')}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
  const courses = <HomeCourses />;
  const profile = (
    <section className="profile-summary panel">
      <div className="profile-avatar">
        {name
          .split(' ')
          .map((x) => x[0])
          .slice(0, 2)
          .join('')}
      </div>
      <h3>
        {name}
        {avatar?.premium && <SubscriberMark />}
      </h3>
      <p>
        {staff
          ? u?.role === 'admin'
            ? tr(lang, 'Administrator', 'Administrator', 'Администратор', 'home.administrator.text')
            : tr(lang, 'O‘qituvchi', 'Teacher', 'Преподаватель', 'home.teacher.text')
          : university
            ? u?.classId ||
              legacy?.group ||
              tr(lang, 'Talaba', 'Student', 'Студент', 'home.student.text')
            : data?.mode === 'standalone'
              ? tr(lang, 'Foydalanuvchi', 'User', 'Пользователь', 'home.user.text')
              : tr(
                  lang,
                  'Mustaqil o‘quvchi',
                  'Independent learner',
                  'Самостоятельный ученик',
                  'home.independent-learner.text',
                )}
      </p>
      {hasAcademic && (
        <>
          <PointsRing
            value={(totals.points / Math.max(1, totals.max)) * 100}
            size={128}
            unit="%"
            label={tr(
              lang,
              'Kurs o‘zlashtirilishi',
              'Course progress',
              'Прогресс курса',
              'home.course-progress.label',
            )}
          />
        </>
      )}
      <div className="profile-quick">
        {!u?.closed?.includes('ranking') && (
          <button onClick={() => navigate('ranking')}>
            <Trophy size={18} />
            {t(lang, 'ranking', 'home.leaderboard.button')}
          </button>
        )}
        {!u?.closed?.includes('badges') && (
          <button onClick={() => navigate('badges')}>
            <Target size={18} />
            {t(lang, 'badges', 'home.achievements.button')}
          </button>
        )}
        {!u?.closed?.includes('chat') && (
          <button onClick={() => navigate(adminChatPath(d))}>
            {inbox ? <Inbox size={18} /> : <Send size={18} />}
            {inbox
              ? tr(lang, 'Kelgan xabarlar', 'Inbox', 'Входящие', 'home.inbox.button')
              : tr(
                  lang,
                  'Adminga xabar',
                  'Message the admin',
                  'Написать админу',
                  'home.message-admin.button',
                )}
          </button>
        )}
      </div>
    </section>
  );
  const tip = <StudyTip />;
  // 🧩 10.3: dizaynda bo'limlar tartibi belgilangan bo'lsa — aytilgan tartibda
  if (order)
    return (
      <>
        <HomeTop />
        <Arranged
          order={order}
          row={{
            services: 'links',
            library: 'links',
            arena: 'links',
            reminders: 'cards',
            news: 'cards',
            orders: 'cards',
            tips: 'cards',
          }}
          blocks={{
            greeting: banner(true),
            hero: <PlacedHero />,
            today: due,
            continue: (
              <>
                <ResumeCard />
                <MistakesCard />
              </>
            ),
            reminders: (
              <section className="panel cms-card home-reminders-card">
                <HomeReminders
                  lang={lang}
                  items={[
                    ...learnCards(feed, u?.role, lang),
                    ...homeReminders(
                      d,
                      lessons,
                      news?.live || null,
                      news?.reminders,
                      lang,
                      open,
                      newsNow(),
                    ),
                  ]}
                />
              </section>
            ),
            news: <HomeNews />,
            points: (
              <>
                {stats}
                {profile}
              </>
            ),
            courses,
            services: <QuickLinks only="services" />,
            library: <QuickLinks only="library" />,
            arena: <QuickLinks only="arena" />,
            tips: (
              <>
                {tip}
                <AchievementsPreview />
              </>
            ),
            orders: <HomeOrders />,
          }}
        />
        <PremiumSideCard className="is-home" />
        <PushInvite />
      </>
    );
  return (
    <>
      <HomeTop />
      {banner()}
      <div className="dashboard-grid">
        <div className="dashboard-main">
          {/* ▶️ 08: oxirgi o'qilgan joy yoki ochiq kurslar tavsiyasi */}
          <ResumeCard />
          <MistakesCard />
          <QuickLinks />
          {/* 💎 telefonda obuna taklifi shu yerda (kompyuterda — chap menyuda) */}
          <PremiumSideCard className="is-home" />
          <PushInvite />
          {stats}
          {due}
          {courses}
        </div>
        <aside className="dashboard-aside">
          {profile}
          <AchievementsPreview />
          {tip}
        </aside>
      </div>
    </>
  );
}

/* ============================== MEHMON SAHIFASI ============================== */
function GuestHome() {
  const { data, lang, setLogin } = useApp(),
    d = data!,
    lessons = sortedLessons(d);
  const login = () => (d.mode === 'demo' ? navigate('login') : setLogin(true));
  const features: [string, string, string][] = [
    [
      '📑',
      tr(
        lang,
        '15 ta interaktiv mavzu',
        '15 interactive topics',
        '15 интерактивных тем',
        'guest.15-interactive-topics.text',
      ),
      tr(
        lang,
        'Telefon, planshet va kompyuterda qulay o‘qiladi',
        'Comfortable on phone, tablet and computer',
        'Удобно на телефоне, планшете и компьютере',
        'guest.comfortable-on-phone-tablet.text',
      ),
    ],
    [
      '🧪',
      tr(
        lang,
        'Testlar va amaliy topshiriqlar',
        'Tests and practical tasks',
        'Тесты и практика',
        'guest.tests-practical-tasks.text',
      ),
      tr(
        lang,
        'Krossvord, masalalar va yakuniy testlar',
        'Crosswords, problems and final tests',
        'Кроссворды, задачи и итоговые тесты',
        'guest.crosswords-problems-final-tests.text',
      ),
    ],
    [
      '🏆',
      tr(
        lang,
        'Ball va reyting',
        'Points and ranking',
        'Баллы и рейтинг',
        'guest.points-ranking.text',
      ),
      tr(
        lang,
        'Har mavzu 100 ball: slayd, vaqt va test',
        'Each topic is 100 points: slides, time and test',
        'Каждая тема — 100 баллов: слайды, время и тест',
        'guest.each-topic-100-points.text',
      ),
    ],
    [
      '🎮',
      tr(lang, 'Arena', 'Arena', 'Арена', 'guest.arena.text'),
      tr(
        lang,
        'Jonli test, jamoaviy poyga va «Brendni top»',
        'Live quiz, team race and “Guess the brand”',
        'Живой тест, командная гонка и «Угадай бренд»',
        'guest.live-quiz-team-race.text',
      ),
    ],
  ];
  return (
    <div className="guest-home">
      <HomeTop />
      <section className="guest-hero">
        <div className="guest-hero-text">
          <span className="guest-badge">
            <BrandMark width={26} height={26} />
            {tr(
              lang,
              'Unistay · talabalar platformasi',
              'Unistay · student platform',
              'Unistay · платформа для студентов',
              'guest.unistay-student-platform.text',
            )}
          </span>
          <h1>
            Unistay
            <span>
              {tr(
                lang,
                'talabalar uchun interaktiv platforma',
                'an interactive platform for students',
                'интерактивная платформа для студентов',
                'guest.interactive-platform-for-students.title',
              )}
            </span>
          </h1>
          <p>
            {tr(
              lang,
              '«Tadbirkorlik asoslari» va boshqa kurslar: ma’ruzalar — ko‘rgazmali taqdimotlar, bilim — testlar, jonli viktorina, o‘yinlar va reyting bilan mustahkamlanadi. Fan o‘qituvchisi — {teacher}.',
              '“Fundamentals of Entrepreneurship” and other courses: lectures come as visual presentations; knowledge is reinforced with tests, a live quiz, games and a leaderboard. Course teacher: {teacher}.',
              '«Основы предпринимательства» и другие курсы: лекции — наглядные презентации, знания закрепляются тестами, живой викториной, играми и рейтингом. Преподаватель — {teacher}.',
              'guest.about.text',
              { teacher: String((catalog as { teacherName?: string }).teacherName || '') },
            )}
          </p>
          <div className="guest-actions">
            <Button size="lg" onClick={login}>
              <LogIn size={18} />
              {tr(lang, 'Kirish', 'Log in', 'Войти', 'guest.log-in.button')}
            </Button>
            <Button size="lg" variant="outline" onClick={login}>
              <UserPlus size={18} />
              {tr(lang, 'Ro‘yxatdan o‘tish', 'Register', 'Регистрация', 'guest.register.button')}
            </Button>
            <Button size="lg" variant="ghost" onClick={() => navigate('courses')}>
              <BookOpen size={18} />
              {tr(
                lang,
                'Mavzularni ko‘rish',
                'Browse topics',
                'Смотреть темы',
                'guest.browse-topics.button',
              )}
            </Button>
          </div>
        </div>
        <CourseArt
          slot="visual.guest.hero"
          title={tr(
            lang,
            'Tadbirkorlik asoslari',
            'Entrepreneurship',
            'Предпринимательство',
            'guest.entrepreneurship.aria',
          )}
        />
      </section>
      <section className="guest-features">
        {features.map(([e, h, p], index) => (
          <div className="guest-feature panel" key={h}>
            <SiteVisual imageKey={visualPath('home', 'guest-' + (index + 1))} icon={e} />
            <b>{h}</b>
            <p>{p}</p>
          </div>
        ))}
      </section>
      <section className="guest-steps panel">
        <h2>
          🚀{' '}
          {tr(lang, 'Qanday boshlanadi?', 'How to start', 'Как начать?', 'guest.how-start.title')}
        </h2>
        <ol>
          <li>
            {tr(
              lang,
              'Mavzularni oching va o‘qing — ro‘yxatdan o‘tish shart emas.',
              'Open the topics and read — no registration needed.',
              'Открывайте темы и читайте — регистрация не нужна.',
              'guest.open-topics-read-no.text',
            )}
          </li>
          <li>
            {tr(
              lang,
              'Test ishlash va ball to‘plash uchun hisobingizga kiring yoki ro‘yxatdan o‘ting.',
              'Log in or register to take tests and earn points.',
              'Чтобы проходить тесты и набирать баллы, войдите или зарегистрируйтесь.',
              'guest.log-in-register-take.text',
            )}
          </li>
          <li>
            {data?.mode === 'standalone'
              ? tr(
                  lang,
                  'Ro‘yxatdan o‘tib, saytdan darhol foydalanasiz; kursda guruhingizni tanlaysiz yoki guruhsiz o‘qiysiz.',
                  'Sign up and use the site right away; in the course choose your group or study without one.',
                  'После регистрации сайт доступен сразу; в курсе выберите группу или учитесь без неё.',
                  'guest.sign-up-use-site.text',
                )
              : tr(
                  lang,
                  'Talaba hisobini o‘qituvchi tasdiqlaydi; mustaqil o‘quvchi guruhsiz o‘qiydi.',
                  'The teacher approves student accounts; independent learners study without a group.',
                  'Аккаунт студента подтверждает преподаватель; самостоятельные ученики учатся без группы.',
                  'guest.teacher-approves-student-accounts.text',
                )}
          </li>
        </ol>
      </section>
      <section>
        <div className="section-heading">
          <h2>
            📚{' '}
            {tr(lang, 'Fan mavzulari', 'Course topics', 'Темы курса', 'guest.course-topics.title')}
          </h2>
          <button onClick={() => navigate('courses')}>
            {tr(lang, 'Hammasi', 'All', 'Все', 'guest.all.button')}
            <ChevronRight size={15} />
          </button>
        </div>
        <div className="guest-topics">
          {lessons.slice(0, 6).map((l) => (
            <button
              key={l.id}
              className="guest-topic panel"
              onClick={() => navigate('course/' + l.courseId)}
            >
              <TopicArt id={l.id} course={l.courseId} compact />
              <span>
                <small>
                  {l.order + 1}-{tr(lang, 'mavzu', 'topic', 'тема', 'guest.topic.text')}
                </small>
                <b>{l.title}</b>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ============================== KURSLAR VA MAVZULAR ============================== */
/** 🔒 Yopiq fan belgisi: fan hali tayyorlanmoqda — faqat o'qituvchi va administrator ko'radi. */
/** Qo'shimcha fan belgisi: 🔒 hammaga yopiq yoki 💳 pullik (ruxsat bo'lsa — ✅ sizga ochiq). */
function CourseChip({ course }: { course: Course }) {
  const { data, lang } = useApp();
  if (course.closed) return <ClosedCourseChip lang={lang} />;
  const open = data?.user?.role === 'admin' || data?.paid?.[course.id]?.ok;
  return open ? (
    <span className="course-paid-chip is-open">
      <Check size={12} />
      {tr(lang, 'Sizga ochiq', 'Open to you', 'Вам открыт', 'courses.open.text')}
    </span>
  ) : (
    <span className="course-paid-chip">
      <Emo e="💳" />{' '}
      {tr(lang, 'Pullik kurs', 'Paid course', 'Платный курс', 'courses.paid-course.text')}
    </span>
  );
}
function ClosedCourseChip({ lang }: { lang: Lang }) {
  return (
    <span className="course-closed-chip">
      <Lock size={12} />
      {tr(
        lang,
        'Hammaga yopiq',
        'Closed to everyone',
        'Закрыт для всех',
        'courses.closed-everyone.text',
      )}
    </span>
  );
}
export function CourseList({
  courseId,
  sub,
}: {
  search?: string;
  courseId?: string;
  /** kurs ichidagi bo'lim: (bo'sh) — mavzular, 'ranking' — reyting, 'exam' — yakuniy testga tayyorgarlik,
      'xabar' — «Adminga xabar» (xodimlarga — «Kelgan xabarlar») */
  sub?: string;
}) {
  const { data, lang } = useApp(),
    d = data!,
    u = d.user,
    open = useOpenLesson();
  const course = courseId ? d.courses.find((x) => x.id === courseId) : null,
    mods = d.modules
      .filter((m) => m.courseId === courseId)
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
    courseLessons = sortedLessons(d, courseId),
    totals = courseTotals(d, courseId),
    hasAcademic = !!u?.readingHistory,
    university = u?.learnerType !== 'independent',
    staff = u?.role === 'teacher' || u?.role === 'admin',
    inbox = readsInbox(u, !!d.enabledModules),
    // ✉️ «Adminga xabar» — kirgan foydalanuvchiga (administrator bu bo'limni yopmagan bo'lsa)
    canWrite = !!u && !u.closed?.includes('chat'),
    ranking = sub === 'ranking',
    exam = sub === 'exam' && !course?.extra,
    message = sub === ADMIN_TAB;
  if (!courseId) {
    return (
      <>
        <div className="page-heading">
          <div>
            <span className="eyebrow">
              {tr(
                lang,
                'FANNI TANLANG',
                'CHOOSE A COURSE',
                'ВЫБЕРИТЕ КУРС',
                'courses.choose-course.text',
              )}
            </span>
            <h1>{t(lang, 'courses', 'courses.courses.title')}</h1>
            <p>
              {tr(
                lang,
                'Fanni oching va uning mavzularini ketma-ket o‘rganing.',
                'Open a course to study its topics in order.',
                'Откройте курс и изучайте его темы по порядку.',
                'courses.open-course-study-its.text',
              )}
            </p>
          </div>
        </div>
        <div className="course-grid">
          {d.courses.map((c) => {
            const topics = sortedLessons(d, c.id),
              scoped = courseTotals(d, c.id),
              done = topics.filter((l) => u?.readingHistory?.[l.id]?.status === 'read').length;
            return (
              <button key={c.id} className="course-card" onClick={() => navigate('course/' + c.id)}>
                <CourseArt id={c.id} title={c.title} kind={c.illustration} />
                <div className="course-card-body">
                  <span className="course-level">
                    {c.closed || c.paid ? <CourseChip course={c} /> : 'TerDU · ' + c.category}
                  </span>
                  <h3>{c.title}</h3>
                  <p className="course-desc">{c.description}</p>
                  <p>
                    <span>
                      {topics.length} {tr(lang, 'ta mavzu', 'topics', 'тем', 'courses.topics.text')}
                    </span>
                    <span>
                      {hasAcademic && university && !c.extra
                        ? `${num(scoped.points)} / ${scoped.max} ${tr(lang, 'ball', 'pts', 'баллов', 'courses.pts.text')}`
                        : `${done}/${topics.length}`}
                    </span>
                  </p>
                  <ProgressBar
                    value={
                      hasAcademic && university && !c.extra
                        ? (scoped.points / Math.max(1, scoped.max)) * 100
                        : (done / Math.max(1, topics.length)) * 100
                    }
                  />
                  <span className="lesson-link">
                    {tr(
                      lang,
                      'Fanni ochish',
                      'Open course',
                      'Открыть курс',
                      'courses.open-course.button',
                    )}
                    <ChevronRight size={16} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        {!d.courses.length && (
          <div className="empty-state">{t(lang, 'empty', 'courses.no-activity-yet.empty')}</div>
        )}
      </>
    );
  }
  if (!course)
    return (
      <div className="empty-state">
        <p>
          {tr(
            lang,
            'Kurs topilmadi',
            'Course not found',
            'Курс не найден',
            'courses.course-not-found.empty',
          )}
        </p>
        <Button onClick={() => navigate('courses')}>
          {t(lang, 'courses', 'courses.courses.button')}
        </Button>
      </div>
    );
  return (
    <>
      <Button variant="ghost" className="back-link" onClick={() => navigate('courses')}>
        <ArrowLeft size={16} />
        {t(lang, 'courses', 'courses.courses-2.button')}
      </Button>
      <section className="course-banner">
        <CourseArt id={course.id} title={course.title} kind={course.illustration} />
        <div className="course-banner-body">
          <span className="eyebrow">
            {tr(lang, 'FAN MAVZULARI', 'COURSE TOPICS', 'ТЕМЫ КУРСА', 'courses.course-topics.text')}
          </span>
          <h1>{course.title}</h1>
          {/* 🗂 mustaqil rejim: kursning narxi va kimga ochiqligi — bitta bosishda */}
          {d.user?.role === 'admin' && d.enabledModules?.includes('course-access') && (
            <p className="course-paid-note" role="note">
              <a href="#admin/courseAccess">
                {course.paid ? '💳 ' : '🟢 '}
                {tr(
                  lang,
                  'Narxi va kimga ochiqligini boshqarish',
                  'Manage the price and who has access',
                  'Управлять ценой и доступом',
                  'courses.manage-price-access.link',
                )}
              </a>
            </p>
          )}
          {course.paid && d.user?.role === 'admin' && !d.enabledModules && (
            <p className="course-paid-note" role="note">
              💳{' '}
              {tr(
                lang,
                'Pullik kurs: hamma ko‘radi, lekin darslarga faqat siz ruxsat bergan qatnashchilar kiradi. Ruxsatlar — «Sayt boshqaruvi → 🔑 Kursga ruxsat» bo‘limida (kursni tanlang).',
                'Paid course: everyone sees it, but only participants you approve can open the lessons. Manage access in “Site manager → 🔑 Course access” (choose the course).',
                'Платный курс: его видят все, но уроки открыты только одобренным вами участникам. Доступ — в «Управление сайтом → 🔑 Доступ к курсу» (выберите курс).',
                'courses.paid-course-everyone-sees.text',
              )}
            </p>
          )}
          {course.closed && (
            <p className="course-closed-note" role="note">
              <ClosedCourseChip lang={lang} />
              {tr(
                lang,
                'Bu fan hali tayyorlanmoqda: talabalar uni ko‘rmaydi va ocha olmaydi. Mavzular faqat o‘qituvchi va administratorga ko‘rinadi.',
                'This course is still being prepared: students cannot see or open it. Its topics are visible only to the teacher and the administrator.',
                'Курс ещё готовится: студенты его не видят и не могут открыть. Темы видны только преподавателю и администратору.',
                'courses.this-course-still-being.text',
              )}
            </p>
          )}
          <p>
            {courseLessons.length} {tr(lang, 'ta mavzu', 'topics', 'тем', 'courses.topics-2.text')}{' '}
            · {course.description}
          </p>
          {course.extra && (
            <div className="course-build" role="status">
              <span className="course-build-ready">
                ✅ {courseLessons.filter((l) => !l.draft).length}{' '}
                {tr(
                  lang,
                  'ta dars tayyor',
                  'lessons ready',
                  'занятий готово',
                  'courses.lessons-ready.text',
                )}
              </span>
              {courseLessons.some((l) => l.draft) && (
                <span className="course-build-wait">
                  ⏳ {courseLessons.filter((l) => l.draft).length}{' '}
                  {tr(
                    lang,
                    'tasi tayyorlanmoqda',
                    'in preparation',
                    'готовится',
                    'courses.in-preparation.text',
                  )}
                </span>
              )}
              {course.entry && <small>🎓 {course.entry}</small>}
            </div>
          )}
          {hasAcademic && university && !course.extra && (
            <div className="course-banner-total">
              <PointsRing
                value={(totals.points / Math.max(1, totals.max)) * 100}
                size={64}
                unit="%"
              />
              <span>
                <b>
                  {num(totals.points)} / {totals.max}
                </b>
                {tr(
                  lang,
                  'mavzular bo‘yicha jami ball',
                  'points across topics',
                  'баллов по темам',
                  'courses.points-across-topics.text',
                )}
              </span>
            </div>
          )}
          <div className="legend" hidden={course.extra}>
            <span className="access-chip score">
              <span className="live-dot" />
              {tr(
                lang,
                'Ball beriladi (yakshanba 23:59 gacha)',
                'Earning points (until Sunday 23:59)',
                'Начисляются баллы (до вс 23:59)',
                'courses.earning-points-until-sunday.text',
              )}
            </span>
            <span className="access-chip read">
              <BookOpen size={13} />
              {tr(
                lang,
                'O‘qish rejimi — ball berilmaydi',
                'Reading mode — no points',
                'Режим чтения — без баллов',
                'courses.reading-mode-no-points.text',
              )}
            </span>
            <span className="access-chip locked">
              <Lock size={13} />
              {tr(lang, 'Hali yopiq', 'Not open yet', 'Пока закрыта', 'courses.not-open-yet.text')}
            </span>
          </div>
        </div>
      </section>
      <div className="course-tabs" role="tablist" aria-label={course.title}>
        <button
          role="tab"
          aria-selected={!ranking && !exam && !message}
          className={!ranking && !exam && !message ? 'on' : ''}
          onClick={() => navigate('course/' + course.id)}
        >
          <BookOpen size={17} />
          {tr(lang, 'Mavzular', 'Topics', 'Темы', 'courses.topics.button')}
        </button>
        {!course.extra && !data?.user?.closed?.includes('ranking') && (
          // 🏆 reyting — asosiy fanniki; qo'shimcha fanda (restoran kursi) hozircha ball va reyting yo'q
          <button
            role="tab"
            aria-selected={ranking}
            className={ranking ? 'on' : ''}
            onClick={() => navigate('course/' + course.id + '/ranking')}
          >
            <Trophy size={17} />
            {t(lang, 'ranking', 'courses.leaderboard.button')}
          </button>
        )}
        {!course.extra && (
          // 🎯 yakuniy testga tayyorgarlik (pullik xizmat) — asosiy fanning 15 mavzusi bo'yicha
          <button
            role="tab"
            aria-selected={exam}
            className={exam ? 'on' : ''}
            onClick={() => navigate('course/' + course.id + '/exam')}
          >
            <Target size={17} />
            {tr(lang, 'Yakuniy test', 'Final exam', 'Итоговый тест', 'courses.final-exam.button')}
          </button>
        )}
        {(canWrite || message) && (
          <button
            role="tab"
            aria-selected={message}
            className={message ? 'on' : ''}
            onClick={() => navigate('course/' + course.id + '/' + ADMIN_TAB)}
          >
            {inbox ? <Inbox size={17} /> : <Send size={17} />}
            {inbox
              ? tr(lang, 'Kelgan xabarlar', 'Inbox', 'Входящие', 'courses.inbox.button')
              : tr(
                  lang,
                  'Adminga xabar',
                  'Message the admin',
                  'Написать админу',
                  'courses.message-admin.button',
                )}
          </button>
        )}
      </div>
      {message ? (
        u ? (
          inbox ? (
            <SupportInbox />
          ) : (
            <SupportChat />
          )
        ) : (
          <div className="soft-empty panel">
            <span>✉️</span>
            <p>
              {tr(
                lang,
                'Administratorga yozish uchun hisobingizga kiring.',
                'Sign in to write to the administrator.',
                'Войдите, чтобы написать администратору.',
                'courses.sign-in-write-administrator.empty',
              )}
            </p>
            <Button onClick={() => navigate('login')}>
              {t(lang, 'login', 'courses.log-in.button')}
            </Button>
          </div>
        )
      ) : exam ? (
        <ExamPrep courseId={course.id} />
      ) : ranking ? (
        u ? (
          <Leaderboard embedded />
        ) : (
          <div className="soft-empty panel">
            <span>🏆</span>
            <p>
              {tr(
                lang,
                'Reytingni ko‘rish uchun hisobingizga kiring.',
                'Sign in to see the leaderboard.',
                'Войдите, чтобы увидеть рейтинг.',
                'courses.sign-in-see-leaderboard.empty',
              )}
            </p>
            <Button onClick={() => navigate('login')}>
              {t(lang, 'login', 'courses.log-in-2.button')}
            </Button>
          </div>
        )
      ) : (
        <>
          {course.extra || (course.paid && course.id !== MAIN_COURSE_ID) ? (
            <PaidCourseGate courseId={course.id} />
          ) : (
            <CourseGate />
          )}
          <CourseOverview data={d} course={course} lessons={courseLessons} />
          <CourseLessons
            key={course.id}
            data={d}
            course={course}
            modules={mods}
            lessons={courseLessons}
            open={open}
          />
        </>
      )}
    </>
  );
}

/* ============================== YUTUQLAR ============================== */
type Achievement = {
  id: string;
  emoji: string;
  name: [string, string, string];
  desc: [string, string, string];
  value: number;
  goal: number;
};
/** Yutuqlar o'qish natijalaridan avtomatik hisoblanadi (asl bazadagi ball, slayd, vaqt, test). */
export function achievementsOf(d: Data): Achievement[] {
  const c = courseTotals(d),
    u = d.user,
    total = u?.academicPoints ?? c.points,
    manual = Object.keys(u?.manualMarks || {}).length,
    earned = new Set(d.earned || []);
  return [
    {
      id: 'start',
      emoji: '🌱',
      name: ['Birinchi qadam', 'First step', 'Первый шаг'],
      desc: ['Birinchi mavzuni boshlang', 'Start your first topic', 'Начните первую тему'],
      value: c.started,
      goal: 1,
    },
    {
      id: 'reader',
      emoji: '📖',
      name: ['Kitobxon', 'Bookworm', 'Книголюб'],
      desc: [
        'Bitta mavzuning barcha slaydlarini o‘qing',
        'Read every slide of one topic',
        'Прочитайте все слайды одной темы',
      ],
      value: c.read,
      goal: 1,
    },
    {
      id: 'hour',
      emoji: '⏱️',
      name: ['Bir soatlik seans', 'One-hour session', 'Часовая сессия'],
      desc: [
        'Bitta mavzuni 1 soat o‘qing (20/20)',
        'Read one topic for an hour (20/20)',
        'Читайте одну тему час (20/20)',
      ],
      value: c.fullTime,
      goal: 1,
    },
    {
      id: 'test',
      emoji: '🧠',
      name: ['Test ustasi', 'Test master', 'Мастер тестов'],
      desc: ['Bitta testdan 50/50 oling', 'Score 50/50 on one test', 'Получите 50/50 за тест'],
      value: c.fullTest,
      goal: 1,
    },
    {
      id: 'hundred',
      emoji: '💯',
      name: ['Yuz ball', 'Hundred points', 'Сто баллов'],
      desc: [
        'Bitta mavzudan to‘liq 100 ball',
        'Earn the full 100 on a topic',
        'Получите 100 баллов за тему',
      ],
      value: c.perfect,
      goal: 1,
    },
    {
      id: 'three',
      emoji: '🔥',
      name: ['Uchlik', 'Hat-trick', 'Хет-трик'],
      desc: ['3 ta mavzuni to‘liq o‘qing', 'Fully read 3 topics', 'Полностью прочитайте 3 темы'],
      value: c.read,
      goal: 3,
    },
    {
      id: 'grade5',
      emoji: '⭐',
      name: ['A’lochi', 'Top marks', 'Отличник'],
      desc: ['3 ta mavzudan «5» baho oling', 'Get a 5 in 3 topics', 'Получите «5» по 3 темам'],
      value: c.grade5,
      goal: 3,
    },
    {
      id: 'half',
      emoji: '🚀',
      name: ['Yarim yo‘l', 'Halfway', 'Полпути'],
      desc: ['8 ta mavzuni boshlang', 'Start 8 topics', 'Начните 8 тем'],
      value: c.started,
      goal: 8,
    },
    {
      id: 'p300',
      emoji: '🥉',
      name: ['300 ball', '300 points', '300 баллов'],
      desc: ['Umumiy ball 300 dan oshsin', 'Reach 300 points in total', 'Наберите 300 баллов'],
      value: total,
      goal: 300,
    },
    {
      id: 'p700',
      emoji: '🥈',
      name: ['700 ball', '700 points', '700 баллов'],
      desc: ['Umumiy ball 700 dan oshsin', 'Reach 700 points in total', 'Наберите 700 баллов'],
      value: total,
      goal: 700,
    },
    {
      id: 'p1200',
      emoji: '🥇',
      name: ['1200 ball', '1200 points', '1200 баллов'],
      desc: ['Umumiy ball 1200 dan oshsin', 'Reach 1200 points in total', 'Наберите 1200 баллов'],
      value: total,
      goal: 1200,
    },
    {
      id: 'practice',
      emoji: '🧑‍🏫',
      name: ['Amaliyotchi', 'Practitioner', 'Практик'],
      desc: [
        'Amaliy mashg‘ulotdan baho oling',
        'Get a practical-class mark',
        'Получите оценку за практику',
      ],
      value: manual,
      goal: 1,
    },
    {
      id: 'graduate',
      emoji: '🎓',
      name: ['Fan bitiruvchisi', 'Course graduate', 'Выпускник курса'],
      desc: ['Barcha mavzularni to‘liq o‘qing', 'Fully read every topic', 'Прочитайте все темы'],
      value: c.read,
      goal: c.lessons || 15,
    },
    {
      id: 'top',
      emoji: '👑',
      name: ['Guruh yetakchisi', 'Group leader', 'Лидер группы'],
      desc: [
        'O‘qituvchi tomonidan tasdiqlanadi',
        'Approved by the teacher',
        'Подтверждается преподавателем',
      ],
      value: earned.has('top') ? 1 : 0,
      goal: 1,
    },
    {
      id: 'teacher',
      emoji: '🏅',
      name: ['Ustoz e’tirofi', 'Teacher’s praise', 'Признание преподавателя'],
      desc: [
        'O‘qituvchi alohida taqdirlagan',
        'A special award from the teacher',
        'Особая награда преподавателя',
      ],
      value: earned.has('teacher') ? 1 : 0,
      goal: 1,
    },
  ];
}
function AchievementsPreview() {
  const { data, lang } = useApp(),
    list = achievementsOf(data!),
    done = list.filter((a) => a.value >= a.goal),
    next = list.filter((a) => a.value < a.goal).sort((a, b) => b.value / b.goal - a.value / a.goal);
  const L = (x: [string, string, string]) => (lang === 'en' ? x[1] : lang === 'ru' ? x[2] : x[0]);
  return (
    <section className="panel badge-preview">
      <div className="section-heading">
        <h3>🏆 {t(lang, 'badges', 'home.achievements.title')}</h3>
        <button
          aria-label={t(lang, 'badges', 'home.achievements.aria')}
          onClick={() => navigate('badges')}
        >
          {done.length}/{list.length}
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="badge-icons">
        {[...done.slice(-3), ...next].slice(0, 4).map((a) => (
          <div className={a.value >= a.goal ? 'earned' : ''} key={a.id} title={L(a.name)}>
            <span>{a.emoji}</span>
          </div>
        ))}
      </div>
      {next[0] && (
        <p>
          {tr(lang, 'Keyingisi', 'Next', 'Следующее', 'home.next.text')}: <b>{L(next[0].name)}</b> —{' '}
          {L(next[0].desc)}
        </p>
      )}
    </section>
  );
}
export function Badges() {
  const { data, lang } = useApp(),
    list = achievementsOf(data!);
  const L = (x: [string, string, string]) => (lang === 'en' ? x[1] : lang === 'ru' ? x[2] : x[0]);
  const done = list.filter((a) => a.value >= a.goal).length;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {tr(
              lang,
              'HAR BIR QADAM MUHIM',
              'EVERY STEP COUNTS',
              'КАЖДЫЙ ШАГ ВАЖЕН',
              'points.every-step-counts.text',
            )}
          </span>
          <h1>🏆 {t(lang, 'badges', 'points.achievements.title')}</h1>
          <p>
            {tr(
              lang,
              '{count} ta yutuqdan {done} tasi olingan. Yutuqlar o‘qish natijalaringizdan avtomatik hisoblanadi; ular rasmiy akademik unvon emas.',
              '{done} of {count} achievements unlocked. They are calculated from your study results and are not academic qualifications.',
              'Получено {done} из {count}. Достижения считаются по вашим учебным результатам и не являются академическими званиями.',
              'points.achievements-unlocked-they.text',
              { count: list.length, done },
            )}
          </p>
        </div>
      </div>
      {!data?.user && (
        <div className="soft-empty panel">
          <span>🔐</span>
          <p>
            {tr(
              lang,
              'Yutuqlarni ko‘rish uchun hisobingizga kiring.',
              'Log in to see your achievements.',
              'Войдите, чтобы увидеть достижения.',
              'points.log-in-see-achievements.empty',
            )}
          </p>
        </div>
      )}
      <div className="badge-grid">
        {list.map((a) => {
          const earned = a.value >= a.goal,
            pct = Math.min(100, (a.value / a.goal) * 100);
          return (
            <div className={'badge-card panel ' + (earned ? 'earned' : 'locked')} key={a.id}>
              <div className="badge-medallion">
                <span className="badge-emoji">{a.emoji}</span>
              </div>
              <h3>{L(a.name)}</h3>
              <p>{L(a.desc)}</p>
              {earned ? (
                <span className="badge-state done">
                  <Check size={15} />{' '}
                  {tr(lang, 'Olingan', 'Unlocked', 'Получено', 'points.unlocked.text')}
                </span>
              ) : (
                <div className="badge-progress">
                  <ProgressBar value={pct} />
                  <small>
                    {num(Math.min(a.value, a.goal))} / {a.goal}
                  </small>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
