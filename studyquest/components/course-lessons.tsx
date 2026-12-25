'use client';
import { useEffect, useState } from 'react';
import { BadgeCheck, BookOpen, ChevronRight, Lock } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { TopicArt } from './topic-art';
import { AccessChip, PointsBreakdown, PointsRing } from './points-ui';
import { usePaidLocked } from './course-gate';
import { accessOf, dueText, num, topicMastery, topicPoints, tr } from '@/lib/points';
import { TopicSections, useOutlines } from './topic-sections';
import type { Course, Data, Lesson, Module } from '@/lib/types';
import { EmoText } from './emo';

type Status = 'all' | 'started' | 'read' | 'mastered' | 'locked';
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
    [status, setStatus] = useState<Status>('all'),
    [expanded, setExpanded] = useState<Record<string, boolean>>({}),
    outlines = useOutlines();
  const history = data.user?.readingHistory || {};
  // 08: o'zlashtirilgan — faqat mavzu testida 60 % va undan ko'p (o'qib chiqish yetmaydi)
  const tracked = !course.extra && !!data.user?.readingHistory;
  const mastered = (l: Lesson) => tracked && topicMastery(history[l.id]).state === 'mastered';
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
  const options: [Status, string, string, string][] = [
    ['all', 'Barcha holatlar', 'All statuses', 'Все статусы'],
    ['started', 'Davom etmoqda', 'In progress', 'В процессе'],
    ['read', 'O‘qib chiqilgan', 'Read through', 'Прочитано'],
    ...(tracked
      ? ([['mastered', 'O‘zlashtirilgan', 'Mastered', 'Освоено']] as [
          Status,
          string,
          string,
          string,
        ][])
      : []),
    ['locked', 'Ochilish kutilmoqda', 'Awaiting access', 'Ожидает открытия'],
  ];
  const selected = lessons.filter(
    (l) =>
      (!moduleId || l.moduleId === moduleId) &&
      (status === 'all' || (status === 'mastered' ? mastered(l) : state(l) === status)),
  );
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
  const moduleTitle = (l: Lesson) => modules.find((m) => m.id === l.moduleId)?.title || '';
  /** Mavzu kartochkasi: katta muqova (mavzu raqami va nomi bilan), bo'lim nomi, holat, ball va tugma. */
  const card = (l: Lesson, sectionTitle: string) => {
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
            'lesson-card panel' +
            (l.draft ? ' is-draft' : '') +
            (l.exam ? ' is-exam' : '') +
            (locked ? ' is-locked' : '') +
            (access?.state === 'score' ? ' is-live' : '')
          }
          onClick={() => open(l)}
          aria-disabled={locked && !paidLock && !l.draft}
        >
          <div className="mini-cover is-titled">
            <TopicArt id={l.id} course={l.courseId} number={number} />
            {/* mavzu raqami va nomi rasmning o'zida (kattaroq muqova) */}
            <div className="mini-cover-caption">
              <span className="mini-cover-kicker">
                {l.exam
                  ? tr(
                      lang,
                      'Yakuniy imtihon',
                      'Final exam',
                      'Итоговый экзамен',
                      'topics.final-exam.button',
                    )
                  : tr(
                      lang,
                      '{number}-mavzu',
                      'Topic {number}',
                      'Тема {number}',
                      'topics.topic.button',
                      { number },
                    )}
              </span>
              <h3>{l.title}</h3>
            </div>
            {locked && (
              <span className="lock-veil">
                <Lock size={24} />
              </span>
            )}
          </div>
          <div className="lesson-card-top">
            <span className="course-level">
              {l.exam
                ? tr(
                    lang,
                    'Yakuniy imtihon',
                    'Final exam',
                    'Итоговый экзамен',
                    'topics.final-exam-2.button',
                  )
                : sectionTitle}
            </span>
            <AccessChip access={access} lang={lang} />
            {mastered(l) && (
              <span className="mastery-chip">
                <BadgeCheck size={13} aria-hidden="true" />
                {tr(lang, 'O‘zlashtirildi', 'Mastered', 'Освоено', 'topics.mastered.button')}
              </span>
            )}
          </div>
          {academic ? (
            <>
              {grouped && (
                <span className="lesson-compact-score">
                  {num(pts.total)} / 100 {tr(lang, 'ball', 'pts', 'баллов', 'topics.pts.button')}
                </span>
              )}
              <div className={'lesson-points' + (grouped ? '' : ' is-compact')}>
                <PointsRing value={pts.total} size={grouped ? 58 : 46} />
                <PointsBreakdown history={h} lang={lang} compact={!grouped} />
              </div>
            </>
          ) : (
            <p className="lesson-reading-count">
              {l.plan?.hours ||
                `${seen}/${l.slideCount} ${tr(lang, 'slayd', 'slides', 'слайдов', 'topics.slides.text')}`}
            </p>
          )}
          <span className="lesson-link">
            {l.draft ? (
              tr(
                lang,
                'Tayyorlanmoqda',
                'In preparation',
                'Готовится',
                'topics.in-preparation.button',
              )
            ) : paidLock === 'join' ? (
              tr(
                lang,
                'Avval guruhni tanlang',
                'Choose a group first',
                'Сначала выберите группу',
                'topics.choose-group-first.button',
              )
            ) : paidLock ? (
              <EmoText
                text={
                  '💳 ' +
                  tr(lang, 'Pullik kurs', 'Paid course', 'Платный курс', 'topics.paid-course.text')
                }
              />
            ) : locked ? (
              tr(
                lang,
                'Hali ochilmagan',
                'Not open yet',
                'Пока закрыто',
                'topics.not-open-yet.button',
              )
            ) : access?.state === 'score' && access.due ? (
              <EmoText text={'⏳ ' + dueText(access.due, lang).date} />
            ) : state(l) === 'started' ? (
              tr(lang, 'Davom etish', 'Continue', 'Продолжить', 'topics.continue.button')
            ) : (
              tr(lang, 'Boshlash', 'Start', 'Начать', 'topics.start.button')
            )}
            <ChevronRight size={15} />
          </span>
        </button>
        {l.plan && (
          <details className="lesson-plan-preview">
            <summary>
              {tr(lang, 'Dars rejasi', 'Lesson plan', 'План урока', 'topics.lesson-plan.button')}
            </summary>
            <div>
              <p>
                <b>{l.plan.hours}</b>
              </p>
              <p>{l.plan.about}</p>
              <h4>
                {tr(lang, 'Amaliy topshiriq', 'Practice', 'Практика', 'topics.practice.title')}
              </h4>
              <p>{l.plan.task}</p>
              <h4>{tr(lang, 'Natija', 'Outcome', 'Результат', 'topics.outcome.title')}</h4>
              <p>{l.plan.result}</p>
            </div>
          </details>
        )}
        <TopicSections
          data={data}
          lesson={l}
          number={number}
          courseTitle={course.title}
          locked={locked}
          outline={outlines?.[l.id]}
        />
      </article>
    );
  };
  return (
    <div className="course-learning-list">
      <div
        className="filter-row"
        aria-label={tr(
          lang,
          'Kurs bo‘limlari',
          'Course modules',
          'Разделы курса',
          'topics.course-modules.aria',
        )}
      >
        <Button size="sm" variant={!moduleId ? 'default' : 'outline'} onClick={() => setModule('')}>
          {tr(lang, 'Hammasi', 'All', 'Все', 'topics.all.button')}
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
      <div
        className="lesson-status-filter"
        role="group"
        aria-label={tr(
          lang,
          'Dars holati',
          'Lesson status',
          'Статус урока',
          'topics.lesson-status.aria',
        )}
      >
        {options.map(([value, uz, en, ru]) => (
          <button
            key={value}
            aria-pressed={status === value}
            onClick={() => {
              setStatus(value);
              setExpanded(Object.fromEntries(groups.map((m) => [m.id, true])));
            }}
          >
            {tr(lang, uz, en, ru)}
          </button>
        ))}
      </div>
      {!selected.length && (
        <p className="soft-empty panel">
          {tr(
            lang,
            'Bu holatdagi darslar yo‘q. Boshqa filtrni tanlang.',
            'No lessons match. Choose another filter.',
            'Подходящих уроков нет. Выберите другой фильтр.',
            'topics.no-lessons-match-choose.empty',
          )}
        </p>
      )}
      {!grouped
        ? // asosiy fan: bo'limlarsiz bitta katta ro'yxat, mavzu raqami bilan
          !!selected.length && (
            <div className="lesson-grid">{selected.map((l) => card(l, moduleTitle(l)))}</div>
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
                    {rows.length} {tr(lang, 'dars', 'lessons', 'уроков', 'topics.lessons.text')}
                  </small>
                </summary>
                <div className="lesson-grid">{rows.map((l) => card(l, m.title))}</div>
              </details>
            );
          })}
    </div>
  );
}
