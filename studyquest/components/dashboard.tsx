'use client';
import {
  ArrowLeft,
  BookOpen,
  Trophy,
  ChevronRight,
  Check,
  Lock,
  Target,
  Inbox,
  Send,
  BriefcaseBusiness,
  UtensilsCrossed,
} from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { Leaderboard } from './leaderboard';
import { CourseGate, PaidCourseGate } from './course-gate';
import { CourseLessons } from './course-lessons';
import { ExamPrep } from './exam';
import { SupportChat, SupportInbox } from './support-chat';
import { PointsRing } from './points-ui';
import { t } from '@/lib/i18n';
import { accessOf, courseTotals, num, tr } from '@/lib/points';
import type { Course, Data, Lang, Lesson } from '@/lib/types';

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
  const v = Math.max(0, Math.min(100, value));
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div style={{ width: v + '%' }} />
    </div>
  );
}

/** Darsni ochish: yopiq mavzuga kiritmaydi, mehmonni kirishga yuboradi. */
export function useOpenLesson() {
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

export const sortedLessons = (d: Data, courseId = d.courses?.find((c) => !c.extra)?.id) =>
  d.lessons
    .filter((l) => !courseId || l.courseId === courseId)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id, undefined, { numeric: true }));

/* ============================== KURS KARTASI ============================== */
/** Kurs bo'yicha o'quvchining holati: o'qilgan mavzular yoki ball (universitet talabasi). */
function courseProgress(d: Data, c: Course) {
  const u = d.user,
    topics = sortedLessons(d, c.id),
    academic = !!u?.readingHistory && u.learnerType !== 'independent' && !c.extra;
  if (academic) {
    const t = courseTotals(d, c.id);
    return { topics, percent: (t.points / Math.max(1, t.max)) * 100, started: t.points > 0 };
  }
  const done = topics.filter(
    (l) =>
      u?.readingHistory?.[l.id]?.status === 'read' ||
      d.progress?.some((p) => p.lessonId === l.id && p.completed),
  ).length;
  return {
    topics,
    percent: (done / Math.max(1, topics.length)) * 100,
    started: done > 0 || topics.some((l) => u?.readingHistory?.[l.id]),
  };
}

/** Katalog kartasi: muqova (administrator rasm qo'ysa — rasm), nom, mavzular soni, o'quvchi holati va bitta amal. */
export function CourseCard({ course: c }: { course: Course }) {
  const { data, lang } = useApp();
  const d = data!,
    { topics, percent, started } = courseProgress(d, c),
    Icon = c.illustration === 'service' ? UtensilsCrossed : BriefcaseBusiness;
  const signedIn = !!d.user;
  return (
    <a className="ds-card ds-course-card" href={'#course/' + c.id}>
      <SiteVisual
        className={'ds-course-cover' + (c.illustration === 'service' ? ' is-warm' : '')}
        imageKey={visualPath('courses', c.id + '-cover')}
        icon="📚"
      >
        <Icon size={30} strokeWidth={1.6} />
      </SiteVisual>
      <div className="ds-course-body">
        {(c.closed || c.paid) && <CourseChip course={c} />}
        <h3>{c.title}</h3>
        <p className="ds-muted">
          {topics.length} {tr(lang, 'ta mavzu', 'topics', 'тем')}
          {signedIn && percent > 0 && ' · ' + Math.round(percent) + '%'}
        </p>
        {signedIn && <ProgressBar value={percent} />}
        <span className="ds-course-go">
          {signedIn && started
            ? tr(lang, 'Davom etish', 'Continue', 'Продолжить')
            : tr(lang, 'Boshlash', 'Start', 'Начать')}
          <ChevronRight size={16} aria-hidden="true" />
        </span>
      </div>
    </a>
  );
}

function CourseChip({ course }: { course: Course }) {
  const { data, lang } = useApp();
  if (course.closed) return <ClosedCourseChip lang={lang} />;
  const open = data?.user?.role === 'admin' || data?.paid?.[course.id]?.ok;
  return open ? (
    <span className="course-paid-chip is-open">
      <Check size={12} />
      {tr(lang, 'Sizga ochiq', 'Open to you', 'Вам открыт')}
    </span>
  ) : (
    <span className="course-paid-chip">
      💳 {tr(lang, 'Pullik kurs', 'Paid course', 'Платный курс')}
    </span>
  );
}
function ClosedCourseChip({ lang }: { lang: Lang }) {
  return (
    <span className="course-closed-chip">
      <Lock size={12} />
      {tr(lang, 'Hammaga yopiq', 'Closed to everyone', 'Закрыт для всех')}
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
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const course = courseId ? d.courses.find((x) => x.id === courseId) : null,
    mods = d.modules
      .filter((m) => m.courseId === courseId)
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id)),
    courseLessons = sortedLessons(d, courseId),
    totals = courseTotals(d, courseId),
    hasAcademic = !!u?.readingHistory,
    university = u?.learnerType !== 'independent',
    staff = u?.role === 'teacher' || u?.role === 'admin',
    // ✉️ «Adminga xabar» — kirgan foydalanuvchiga (administrator bu bo'limni yopmagan bo'lsa)
    canWrite = !!u && !u.closed?.includes('chat'),
    ranking = sub === 'ranking',
    exam = sub === 'exam' && !course?.extra,
    message = sub === ADMIN_TAB;
  if (!courseId) {
    // 📚 Katalogda faqat o'quv materiali bor kurslar (xodimlarga — tayyorlanayotganlari ham)
    const list = d.courses.filter((c) => staff || sortedLessons(d, c.id).some((l) => !l.draft));
    return (
      <div className="ds-page">
        <header className="ds-page-head">
          <h1>{t(lang, 'courses')}</h1>
        </header>
        {list.length ? (
          <div className="ds-course-grid">
            {list.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        ) : (
          <div className="ds-empty">{t(lang, 'empty')}</div>
        )}
      </div>
    );
  }
  if (!course)
    return (
      <div className="ds-empty">
        <p>{L('Kurs topilmadi', 'Course not found', 'Курс не найден')}</p>
        <Button onClick={() => navigate('courses')}>{t(lang, 'courses')}</Button>
      </div>
    );
  return (
    <div className="ds-page ds-course-page">
      <a className="ds-back" href="#courses">
        <ArrowLeft size={16} aria-hidden="true" />
        {t(lang, 'courses')}
      </a>
      <section className="ds-card ds-course-head">
        <div className="ds-course-head-text">
          <h1>{course.title}</h1>
          <p className="ds-muted">
            {courseLessons.length} {L('ta mavzu', 'topics', 'тем')}
            {course.description ? ' · ' + course.description : ''}
          </p>
          {course.paid && u?.role === 'admin' && (
            <p className="course-paid-note" role="note">
              {L(
                'Pullik kurs: hamma ko‘radi, lekin darslarga faqat siz ruxsat bergan qatnashchilar kiradi. Ruxsatlar — «Sayt boshqaruvi → Kursga ruxsat» bo‘limida.',
                'Paid course: everyone sees it, but only participants you approve can open the lessons. Manage access in “Site manager → Course access”.',
                'Платный курс: его видят все, но уроки открыты только одобренным вами участникам. Доступ — в «Управление сайтом → Доступ к курсу».',
              )}
            </p>
          )}
          {course.closed && (
            <p className="course-closed-note" role="note">
              <ClosedCourseChip lang={lang} />
              {L(
                'Bu fan hali tayyorlanmoqda: talabalar uni ko‘rmaydi va ocha olmaydi.',
                'This course is still being prepared: students cannot see or open it.',
                'Курс ещё готовится: студенты его не видят и не могут открыть.',
              )}
            </p>
          )}
          {course.extra && (
            <div className="course-build" role="status">
              <span className="course-build-ready">
                {courseLessons.filter((l) => !l.draft).length}{' '}
                {L('ta dars tayyor', 'lessons ready', 'занятий готово')}
              </span>
              {courseLessons.some((l) => l.draft) && (
                <span className="course-build-wait">
                  {courseLessons.filter((l) => l.draft).length}{' '}
                  {L('tasi tayyorlanmoqda', 'in preparation', 'готовится')}
                </span>
              )}
              {course.entry && <small>{course.entry}</small>}
            </div>
          )}
          <div className="legend" hidden={course.extra}>
            <span className="access-chip score">
              <span className="live-dot" />
              {L('Ball beriladi', 'Earning points', 'Начисляются баллы')}
            </span>
            <span className="access-chip read">
              <BookOpen size={13} />
              {L('O‘qish rejimi', 'Reading mode', 'Режим чтения')}
            </span>
            <span className="access-chip locked">
              <Lock size={13} />
              {L('Yopiq', 'Closed', 'Закрыта')}
            </span>
          </div>
        </div>
        {hasAcademic && university && !course.extra && (
          <div className="ds-course-total">
            <PointsRing
              value={(totals.points / Math.max(1, totals.max)) * 100}
              size={64}
              unit="%"
            />
            <span>
              <b>
                {num(totals.points)} / {totals.max}
              </b>
              {L('ball', 'points', 'баллов')}
            </span>
          </div>
        )}
      </section>
      <div className="course-tabs ds-tabs" role="tablist" aria-label={course.title}>
        <button
          role="tab"
          aria-selected={!ranking && !exam && !message}
          className={!ranking && !exam && !message ? 'on' : ''}
          onClick={() => navigate('course/' + course.id)}
        >
          <BookOpen size={16} />
          {L('Mavzular', 'Topics', 'Темы')}
        </button>
        {!course.extra && !u?.closed?.includes('ranking') && (
          // 🏆 reyting — asosiy fanniki; qo'shimcha fanda (restoran kursi) hozircha ball va reyting yo'q
          <button
            role="tab"
            aria-selected={ranking}
            className={ranking ? 'on' : ''}
            onClick={() => navigate('course/' + course.id + '/ranking')}
          >
            <Trophy size={16} />
            {t(lang, 'ranking')}
          </button>
        )}
        {!course.extra && (
          // 🎯 yakuniy testga tayyorgarlik — asosiy fanning 15 mavzusi bo'yicha
          <button
            role="tab"
            aria-selected={exam}
            className={exam ? 'on' : ''}
            onClick={() => navigate('course/' + course.id + '/exam')}
          >
            <Target size={16} />
            {L('Yakuniy test', 'Final exam', 'Итоговый тест')}
          </button>
        )}
        {(canWrite || message) && (
          <button
            role="tab"
            aria-selected={message}
            className={message ? 'on' : ''}
            onClick={() => navigate('course/' + course.id + '/' + ADMIN_TAB)}
          >
            {staff ? <Inbox size={16} /> : <Send size={16} />}
            {staff
              ? L('Kelgan xabarlar', 'Inbox', 'Входящие')
              : L('Adminga xabar', 'Message the admin', 'Написать админу')}
          </button>
        )}
      </div>
      {message ? (
        u ? (
          staff ? (
            <SupportInbox />
          ) : (
            <SupportChat />
          )
        ) : (
          <div className="ds-empty">
            <p>
              {L(
                'Administratorga yozish uchun hisobingizga kiring.',
                'Sign in to write to the administrator.',
                'Войдите, чтобы написать администратору.',
              )}
            </p>
            <Button onClick={() => navigate('login')}>{t(lang, 'login')}</Button>
          </div>
        )
      ) : exam ? (
        <ExamPrep courseId={course.id} />
      ) : ranking ? (
        u ? (
          <Leaderboard embedded />
        ) : (
          <div className="ds-empty">
            <p>
              {L(
                'Reytingni ko‘rish uchun hisobingizga kiring.',
                'Sign in to see the leaderboard.',
                'Войдите, чтобы увидеть рейтинг.',
              )}
            </p>
            <Button onClick={() => navigate('login')}>{t(lang, 'login')}</Button>
          </div>
        )
      ) : (
        <>
          {course.paid ? <PaidCourseGate courseId={course.id} /> : !course.extra && <CourseGate />}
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
    </div>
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
export function Badges() {
  const { data, lang } = useApp(),
    list = achievementsOf(data!);
  const L = (x: [string, string, string]) => (lang === 'en' ? x[1] : lang === 'ru' ? x[2] : x[0]);
  const done = list.filter((a) => a.value >= a.goal).length;
  return (
    <div className="ds-page">
      <a className="ds-back" href="#profile">
        <ArrowLeft size={16} aria-hidden="true" />
        {t(lang, 'profile')}
      </a>
      <header className="ds-page-head">
        <h1>{t(lang, 'badges')}</h1>
        <p className="ds-muted">
          {tr(
            lang,
            `${list.length} tadan ${done} tasi olingan`,
            `${done} of ${list.length} unlocked`,
            `Получено ${done} из ${list.length}`,
          )}
        </p>
      </header>
      {!data?.user && (
        <div className="soft-empty panel">
          <span>🔐</span>
          <p>
            {tr(
              lang,
              'Yutuqlarni ko‘rish uchun hisobingizga kiring.',
              'Log in to see your achievements.',
              'Войдите, чтобы увидеть достижения.',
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
                  <Check size={15} /> {tr(lang, 'Olingan', 'Unlocked', 'Получено')}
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
    </div>
  );
}
