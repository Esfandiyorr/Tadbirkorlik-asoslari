'use client';
import { useEffect } from 'react';
import { ArrowLeft, BookOpen, Trophy, ChevronRight, Lock, Target, Inbox, Send } from 'lucide-react';
import { useApp } from './provider';
import { reached } from './usage';
import { ADMIN_TAB, ProgressBar, navigate } from './nav';
import { Button } from './ui/button';
import { CourseArt } from './topic-art';
import { Leaderboard } from './leaderboard';
import { CourseGate, PaidCourseGate } from './course-gate';
import { CourseLessons } from './course-lessons';
import { ExamPrep } from './exam';
import { SupportChat, SupportInbox } from './support-chat';
import { CourseOverview } from './course-overview';
import { PointsRing } from './points-ui';
import { readsInbox } from '@/lib/admin/duties';
import { MAIN_COURSE_ID } from '@/lib/course-access';
import { t } from '@/lib/i18n';
import { courseTotals, num, tr } from '@/lib/points';
import { seesRanking } from '@/lib/today';
import { NoGroupRanking } from './today';
import { CourseCover, CourseFacts } from './courses/parts';
import { part } from './part';
import { useOpenLesson, sortedLessons, CourseChip, ClosedCourseChip } from './course-bits';

const MadeCourse = part(() => import('./courses/page').then((m) => m.MadeCourse));

const asked = new Set<string>();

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
  const { data, lang, refresh } = useApp(),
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
  // 📈 11: kurslar ro'yxati ko'rildi (kurs tanlash shart emas — bu xato hisoblanmaydi)
  useEffect(() => {
    if (!courseId) reached('lesson', 'look');
  }, [courseId]);
  // 🆕 sahifa ochiq turganda nashr qilingan kurs: havolasi ochilsa ro'yxat bir marta yangilanadi
  const missing = courseId && !course ? courseId : '';
  useEffect(() => {
    if (!missing || asked.has(missing)) return;
    asked.add(missing);
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);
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
              done = topics.filter((l) =>
                c.made
                  ? d.progress?.some((p) => p.lessonId === l.id && p.completed)
                  : u?.readingHistory?.[l.id]?.status === 'read',
              ).length;
            return (
              <button key={c.id} className="course-card" onClick={() => navigate('course/' + c.id)}>
                <CourseCover course={c} />
                <div className="course-card-body">
                  {(c.closed || c.paid || !c.made) && (
                    <span className="course-level">
                      {c.closed || c.paid ? <CourseChip course={c} /> : 'TerDU · ' + c.category}
                    </span>
                  )}
                  <h3>{c.title}</h3>
                  {c.made && <CourseFacts course={c} />}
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
  // 📚 16: o'qituvchi kursining o'z sahifasi (muqova, muallif, sinov darsi, fikrlar)
  if (course.made && !message) return <MadeCourse course={course} />;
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
                'Bu fan hali tayyorlanmoqda: foydalanuvchilar uni ko‘rmaydi va ocha olmaydi. Mavzular faqat o‘qituvchi va administratorga ko‘rinadi.',
                'This course is still being prepared: users cannot see or open it. Its topics are visible only to the teacher and the administrator.',
                'Курс ещё готовится: пользователи его не видят и не могут открыть. Темы видны только преподавателю и администратору.',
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
        {!course.extra && !data?.user?.closed?.includes('ranking') && seesRanking(d) && (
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
        u && !seesRanking(d) ? (
          <NoGroupRanking />
        ) : u ? (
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
