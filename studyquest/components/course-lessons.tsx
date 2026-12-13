'use client';
import { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, Lock } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { TopicMark } from './topic-art';
import { AccessChip } from './points-ui';
import { usePaidLocked } from './course-gate';
import { accessOf, dueText, num, topicPoints, tr } from '@/lib/points';
import type { Course, Data, Lesson, Module } from '@/lib/types';

type Status = 'all' | 'started' | 'read' | 'locked';
export function CourseLessons({
  data,
  course,
  modules,
  lessons,
  open,
}: {
  data: Data;
  course: Course;
  modules: Module[];
  lessons: Lesson[];
  open: (l: Lesson) => unknown;
}) {
  const { lang } = useApp(),
    paidLock = usePaidLocked(course.id),
    [moduleId, setModule] = useState(''),
    [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const history = data.user?.readingHistory || {};
  const state = (l: Lesson): Status => {
    if (l.draft || paidLock || accessOf(data, l.id)?.state === 'locked') return 'locked';
    if (
      history[l.id]?.status === 'read' ||
      data.progress?.some((p) => p.lessonId === l.id && p.completed)
    )
      return 'read';
    if (history[l.id]?.status === 'started' || data.progress?.some((p) => p.lessonId === l.id))
      return 'started';
    return 'all';
  };
  const current =
    lessons.find((l) => accessOf(data, l.id)?.state === 'score') ||
    lessons.find((l) => state(l) === 'started') ||
    lessons[0];
  useEffect(() => {
    const screen = matchMedia('(max-width: 640px)');
    const reset = () =>
      setExpanded(
        Object.fromEntries(
          modules.map((m, i) => [m.id, !screen.matches || i === 0 || m.id === current?.moduleId]),
        ),
      );
    reset();
    screen.addEventListener('change', reset);
    return () => screen.removeEventListener('change', reset);
  }, [course.id, modules.map((m) => m.id).join('|'), current?.moduleId]);
  const selected = lessons.filter((l) => !moduleId || l.moduleId === moduleId);
  // Asosiy fan (Tadbirkorlik asoslari) mavzulari bo'limlarga bo'linmaydi — avvalgidek bitta katta ro'yxat.
  // Bo'limlar (yig'iladigan bloklar) faqat qo'shimcha fanlarda (masalan, restoran kursining 4 bloki).
  // Kartochka esa hamma fanda bir xil: katta muqova, mavzu raqami va nomi rasmning o'zida.
  const grouped = !!course.extra;
  // Bir bo'limga kiruvchi mavzular rejaning turli joylarida kelishi mumkin.
  // Ketma-ket bo'laklar asl dars tartibini saqlaydi (masalan, m4/m5 va m10–m15).
  const groups = selected.reduce<{ id: string; title: string; rows: Lesson[] }[]>((out, l) => {
    const id = modules.length ? l.moduleId : '';
    if (out.at(-1)?.id !== id)
      out.push({ id, title: modules.find((m) => m.id === id)?.title || course.title, rows: [] });
    out.at(-1)!.rows.push(l);
    return out;
  }, []);
  /** Mavzu kartochkasi: belgi, raqam va nom, holat, ball va bitta amal. Batafsil ball (slayd, vaqt, test) —
      dars sahifasida. */
  const card = (l: Lesson) => {
    const h = history[l.id],
      pts = topicPoints(h),
      access = accessOf(data, l.id),
      locked = state(l) === 'locked',
      progress = data.progress?.find((p) => p.lessonId === l.id),
      seen = Math.max(h?.seenSlides || 0, progress?.seen.length || 0, progress?.legacySeen || 0),
      number = lessons.findIndex((x) => x.id === l.id) + 1,
      academic = !course.extra && !!data.user?.readingHistory;
    return (
      <article className="lesson-item" key={l.id}>
        <button
          className={
            'lesson-card' +
            (l.draft ? ' is-draft' : '') +
            (l.exam ? ' is-exam' : '') +
            (locked ? ' is-locked' : '') +
            (access?.state === 'score' ? ' is-live' : '')
          }
          onClick={() => open(l)}
          aria-disabled={locked && !paidLock && !l.draft}
        >
          <span className="ds-lesson-mark">
            {locked ? (
              <span className="ds-topic-mark is-locked" aria-hidden="true">
                <Lock size={17} />
              </span>
            ) : (
              <TopicMark id={l.id} />
            )}
          </span>
          <span className="ds-lesson-body">
            <span className="ds-lesson-kicker">
              {l.exam ? (
                tr(lang, 'Yakuniy imtihon', 'Final exam', 'Итоговый экзамен')
              ) : (
                <span className="ds-lesson-num">
                  {tr(lang, `${number}-mavzu`, `Topic ${number}`, `Тема ${number}`)}
                </span>
              )}
            </span>
            <h3>{l.title}</h3>
            <span className="ds-lesson-meta">
              <AccessChip access={access} lang={lang} showCountdown={false} />
              <span className="ds-lesson-score">
                {academic
                  ? `${num(pts.total)} / 100 ${tr(lang, 'ball', 'pts', 'баллов')}`
                  : l.plan?.hours ||
                    `${seen}/${l.slideCount} ${tr(lang, 'slayd', 'slides', 'слайдов')}`}
              </span>
            </span>
          </span>
          <span className="lesson-link">
            {l.draft
              ? tr(lang, 'Tayyorlanmoqda', 'In preparation', 'Готовится')
              : paidLock
                ? tr(lang, 'Pullik kurs', 'Paid course', 'Платный курс')
                : locked
                  ? tr(lang, 'Yopiq', 'Closed', 'Закрыто')
                  : access?.state === 'score' && access.due
                    ? dueText(access.due, lang).date
                    : state(l) === 'started'
                      ? tr(lang, 'Davom etish', 'Continue', 'Продолжить')
                      : tr(lang, 'Boshlash', 'Start', 'Начать')}
            <ChevronRight size={15} />
          </span>
        </button>
        {l.plan && (
          <details className="lesson-plan-preview">
            <summary>{tr(lang, 'Dars rejasi', 'Lesson plan', 'План урока')}</summary>
            <div>
              <p>
                <b>{l.plan.hours}</b>
              </p>
              <p>{l.plan.about}</p>
              <h4>{tr(lang, 'Amaliy topshiriq', 'Practice', 'Практика')}</h4>
              <p>{l.plan.task}</p>
              <h4>{tr(lang, 'Natija', 'Outcome', 'Результат')}</h4>
              <p>{l.plan.result}</p>
            </div>
          </details>
        )}
      </article>
    );
  };
  return (
    <div className="course-learning-list">
      {grouped && modules.length > 1 && (
        <div
          className="filter-row"
          aria-label={tr(lang, 'Kurs bo‘limlari', 'Course modules', 'Разделы курса')}
        >
          <Button
            size="sm"
            variant={!moduleId ? 'default' : 'outline'}
            onClick={() => setModule('')}
          >
            {tr(lang, 'Hammasi', 'All', 'Все')}
          </Button>
          {modules.map((m) => (
            <Button
              key={m.id}
              size="sm"
              variant={moduleId === m.id ? 'default' : 'outline'}
              onClick={() => {
                setModule(m.id);
                setExpanded((v) => ({ ...v, [m.id]: true }));
              }}
            >
              {m.title}
            </Button>
          ))}
        </div>
      )}
      {!selected.length && (
        <p className="soft-empty panel">
          {tr(lang, 'Bu bo‘limda darslar yo‘q.', 'No lessons here.', 'Уроков нет.')}
        </p>
      )}
      {!grouped
        ? // asosiy fan: bo'limlarsiz bitta katta ro'yxat, mavzu raqami bilan
          !!selected.length && (
            <div className="lesson-grid ds-lesson-grid">{selected.map((l) => card(l))}</div>
          )
        : groups.map((m) => {
            const rows = m.rows;
            if (!rows.length) return null;
            return (
              <details
                className="course-module"
                key={m.id + ':' + rows[0].id}
                open={expanded[m.id] ?? true}
                onToggle={(e) => {
                  const value = e.currentTarget.open;
                  setExpanded((v) => (v[m.id] === value ? v : { ...v, [m.id]: value }));
                }}
              >
                <summary>
                  <BookOpen size={18} />
                  <span>{m.title}</span>
                  <small>
                    {rows.length} {tr(lang, 'dars', 'lessons', 'уроков')}
                  </small>
                </summary>
                <div className="lesson-grid ds-lesson-grid">{rows.map((l) => card(l))}</div>
              </details>
            );
          })}
    </div>
  );
}
