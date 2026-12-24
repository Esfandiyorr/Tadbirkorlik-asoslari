'use client';
import { BookOpen, Trophy, Clock3, Target, Gamepad2, Inbox, Send } from 'lucide-react';
import { useApp } from './provider';
import { Guard } from './part';
import { adminChatPath, navigate } from './nav';
import { Button } from './ui/button';
import { TopicArt } from './topic-art';
import { Arranged, HomeNews, HomeOrders, HomeTop, PlacedHero, useArrangement } from './cms/home';
import { HomeReminders } from './home-reminders';
import { useNews } from './announcements';
import { learnCards, useLearnFeed } from './learn-feed';
import { PushInvite } from './push-toggle';
import { useAcademicBoard } from './avatars';
import { HomeBanner, homeReminders } from './home-banner';
import { FactCards } from './home-facts';
import { studiedCourses } from '@/lib/home-facts';
import { ResumeCard } from './resume';
import { MistakesCard } from './mistakes';
import { TodayCard, useToday } from './today';
import { PremiumSideCard, SubscriberMark } from './premium';
import { PointsRing } from './points-ui';
import { readsInbox } from '@/lib/admin/duties';
import { t } from '@/lib/i18n';
import { accessOf, courseTotals, dueText, topicPoints, tr } from '@/lib/points';
import { useOpenLesson, sortedLessons } from './course-bits';
import { HomeCourses, StudyTip, QuickLinks, AchievementsPreview } from './home-blocks';

export function LearnerHome() {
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
    <Guard quiet>
      <FactCards />
    </Guard>
  );
  // kurs o'qimaydigan odamga «0%» va bo'sh «Ball beradigan mavzular» ko'rsatilmaydi
  // 🗂 12: «Bugun» — eng muhim navbatdagi ish (modul yopiq yoki xodim bo'lsa — null, sahifa avvalgidek)
  const mine = useToday();
  const learns = mine ? mine.learning : studiedCourses({ d, places: feed?.resume?.by }).length > 0;
  // «Bugun»da turgan mavzu bu ro'yxatda takrorlanmaydi
  const listed = new Set(mine?.items.map((x) => x.key));
  const rest = active.filter((l) => !listed.has('lesson:' + l.id));
  const grouped = !mine || (university && !!u?.classId);
  const due = !staff && learns && (rest.length > 0 || !active.length) && (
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
      {rest.length ? (
        <div className="due-list">
          {rest.map((l) => {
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
  // 12: kurs o'qimaydigan odamga kurs kartalari, yutuq va o'qish maslahati majburlanmaydi (Kurslar — menyuda)
  const studies = !mine || learns;
  const courses = studies && (
    <Guard quiet>
      <HomeCourses />
    </Guard>
  );
  const next = mine ? (
    <Guard quiet>
      <TodayCard mine={mine} />
    </Guard>
  ) : (
    <>
      {/* ▶️ 08: oxirgi o'qilgan joy yoki ochiq kurslar tavsiyasi */}
      <Guard quiet>
        <ResumeCard />
      </Guard>
      <Guard quiet>
        <MistakesCard />
      </Guard>
    </>
  );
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
              tr(lang, 'Foydalanuvchi', 'User', 'Пользователь', 'home.student.text')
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
      {hasAcademic && learns && (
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
        {!u?.closed?.includes('ranking') && grouped && (
          <button onClick={() => navigate('ranking')}>
            <Trophy size={18} />
            {t(lang, 'ranking', 'home.leaderboard.button')}
          </button>
        )}
        {!u?.closed?.includes('badges') && studies && (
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
  const tip = studies && <StudyTip />;
  const awards = studies && (
    <Guard quiet>
      <AchievementsPreview />
    </Guard>
  );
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
            today: (
              <>
                {mine && next}
                {due}
              </>
            ),
            // 12: davom ettirish — «Bugun» kartasining ichida
            continue: mine ? null : next,
            reminders: (
              <section className="panel cms-card home-reminders-card">
                <HomeReminders
                  lang={lang}
                  items={[
                    ...(mine ? [] : learnCards(feed, u?.role, lang)),
                    ...homeReminders(
                      d,
                      lessons,
                      news?.live || null,
                      news?.reminders,
                      lang,
                      open,
                      newsNow(),
                    ).filter((x) => !mine || x.kind === 'note'),
                  ]}
                />
              </section>
            ),
            news: (
              <Guard quiet>
                <HomeNews />
              </Guard>
            ),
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
                {awards}
              </>
            ),
            orders: mine ? null : (
              <Guard quiet>
                <HomeOrders />
              </Guard>
            ),
          }}
        />
        <Guard quiet>
          <PremiumSideCard className="is-home" />
        </Guard>
        <Guard quiet>
          <PushInvite />
        </Guard>
      </>
    );
  return (
    <>
      <HomeTop />
      {banner()}
      <div className="dashboard-grid">
        <div className="dashboard-main">
          {next}
          {/* yangi hisobda shu bo'limlar «Bugun» kartasining o'zida — ikkinchi marta chiqmaydi */}
          {!mine?.fresh && (
            <Guard quiet>
              <QuickLinks />
            </Guard>
          )}
          {/* 💎 telefonda obuna taklifi shu yerda (kompyuterda — chap menyuda) */}
          <Guard quiet>
            <PremiumSideCard className="is-home" />
          </Guard>
          <Guard quiet>
            <PushInvite />
          </Guard>
          {stats}
          {due}
          {courses}
        </div>
        <aside className="dashboard-aside">
          {profile}
          {awards}
          {tip}
        </aside>
      </div>
    </>
  );
}
