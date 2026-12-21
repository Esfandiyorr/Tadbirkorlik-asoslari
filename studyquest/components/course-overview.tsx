'use client';
import { Award, BookCheck, ClipboardList, GraduationCap, PlayCircle } from 'lucide-react';
import catalog from '@/lib/catalog.generated.json';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { useOutlines } from './topic-sections';
import { Button } from './ui/button';
import { PointsRing } from './points-ui';
import { usePaidLocked } from './course-gate';
import { lessonHref } from '@/lib/lesson-questions';
import { MASTERY_PCT, tr } from '@/lib/points';
import { FINAL } from '@/lib/exam';
import { courseSummary, masteryLevel } from '@/lib/course-summary';
import type { Course, Data, Lesson } from '@/lib/types';

/** Asosiy fan (asl 15 mavzu) — o'qituvchisi va yakuniy testi shu fanniki. */
const MAIN_COURSE = 'tad-asoslari';

/** 08: kurs sahifasidagi xulosa: o'qituvchi, o'zlashtirish darajasi, tugatilgan mavzular, davom etayotgan mavzu
 *  («Davom etish»), testlar va topshiriqlar, sertifikat olish shartlari. Ma'lumoti yo'q band ko'rinmaydi. */
export function CourseOverview({
  data,
  course,
  lessons,
}: {
  data: Data;
  course: Course;
  lessons: Lesson[];
}) {
  const { lang } = useApp();
  // pullik kurs, ruxsat yo'q — «Davom etish» o'rniga sahifadagi to'lov oynasi ko'rinadi
  const locked = usePaidLocked(course.id);
  const { feed } = useLearnFeed();
  const outlines = useOutlines();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const u = data.user,
    staff = u?.role === 'teacher' || u?.role === 'admin',
    main = course.id === MAIN_COURSE,
    teacher = main ? String((catalog as { teacherName?: string }).teacherName || '') : '',
    place = feed?.resume?.open ? feed.resume.by?.[course.id] : null,
    s = courseSummary(data, course, lessons, outlines, place);
  const personal = !!u && !staff,
    pct = s.testable ? Math.round((s.mastered / s.testable) * 100) : 0,
    level = masteryLevel(pct);
  const cert = main
    ? L(
        `Yakuniy test: har mavzudan ${FINAL.perTopic} tadan savol, ${FINAL.minutes} daqiqa. ${FINAL.pass}% va undan yuqori natija — QR-kodli sertifikat. Test bepul.`,
        `Final test: ${FINAL.perTopic} questions from each topic, ${FINAL.minutes} minutes. ${FINAL.pass}% or more earns a QR-verified certificate. The test is free.`,
        `Итоговый тест: по ${FINAL.perTopic} вопроса из каждой темы, ${FINAL.minutes} минут. ${FINAL.pass}% и выше — сертификат с QR-кодом. Тест бесплатный.`,
      )
    : course.entry || '';
  return (
    <section
      className="course-overview"
      data-testid="course-overview"
      aria-label={L('Kurs holati', 'Course overview', 'Обзор курса')}
    >
      {teacher && (
        <p className="co-teacher">
          <GraduationCap size={18} aria-hidden="true" />
          <span>
            <small>{L('Fan o‘qituvchisi', 'Course teacher', 'Преподаватель курса')}</small>
            <b>{teacher}</b>
          </span>
        </p>
      )}
      <div className="co-grid">
        {personal && s.tracked && s.testable > 0 && (
          <article className="co-card co-mastery" data-testid="co-mastery">
            <PointsRing value={pct} size={60} unit="%" />
            <div>
              <h3>{L('O‘zlashtirish darajasi', 'Mastery level', 'Уровень освоения')}</h3>
              <b>{tr(lang, level[0], level[1], level[2])}</b>
              <p>
                {L(
                  `${s.mastered} / ${s.testable} mavzu testida ${MASTERY_PCT}% va undan yuqori`,
                  `${s.mastered} / ${s.testable} topic tests at ${MASTERY_PCT}% or more`,
                  `${s.mastered} / ${s.testable} тестов по темам на ${MASTERY_PCT}% и выше`,
                )}
              </p>
            </div>
          </article>
        )}
        {personal && (
          <article className="co-card" data-testid="co-done">
            <BookCheck size={20} aria-hidden="true" />
            <div>
              <h3>{L('Tugatilgan mavzular', 'Completed topics', 'Завершённые темы')}</h3>
              <b>
                {s.tracked ? s.mastered : s.read} / {s.tracked ? s.testable : s.lessons}
              </b>
              <p>
                {s.tracked
                  ? L(
                      `O‘qib chiqilgan (barcha slaydlar): ${s.read}. Faqat sahifani ochish yoki oxirgi slaydga o‘tish mavzuni tugatgan hisoblanmaydi — mavzu testi kerak.`,
                      `Read through (all slides): ${s.read}. Opening a page or reaching the last slide does not complete a topic — the topic test does.`,
                      `Прочитано (все слайды): ${s.read}. Открыть страницу или дойти до последнего слайда недостаточно — нужен тест по теме.`,
                    )
                  : L(
                      'Barcha slaydlari ko‘rilgan mashg‘ulotlar.',
                      'Lessons with every slide viewed.',
                      'Занятия, где просмотрены все слайды.',
                    )}
              </p>
            </div>
          </article>
        )}
        {s.current && !locked && (
          <article className="co-card co-current" data-testid="co-current">
            <PlayCircle size={20} aria-hidden="true" />
            <div>
              <h3>
                {s.current.fresh
                  ? L('Keyingi mavzu', 'Next topic', 'Следующая тема')
                  : L('Davom etayotgan mavzu', 'Topic in progress', 'Текущая тема')}
              </h3>
              <b>
                {s.current.lesson.exam
                  ? ''
                  : L(
                      `${s.current.number}-mavzu: `,
                      `Topic ${s.current.number}: `,
                      `Тема ${s.current.number}: `,
                    )}
                {s.current.lesson.title}
              </b>
              {!s.current.fresh && s.current.slides > 0 && (
                <p>
                  {s.current.slide + 1}-{L('slayd', 'slide', 'слайд')} / {s.current.slides}
                </p>
              )}
              <Button asChild size="sm">
                <a href={'#' + lessonHref(s.current.lesson.id, s.current.slide)}>
                  {s.current.fresh
                    ? L('Boshlash', 'Start', 'Начать')
                    : L('Davom etish', 'Continue', 'Продолжить')}
                </a>
              </Button>
            </div>
          </article>
        )}
        {(s.testable > 0 || !!s.tasks || s.exams > 0) && (
          <article className="co-card" data-testid="co-tests">
            <ClipboardList size={20} aria-hidden="true" />
            <div>
              <h3>{L('Testlar va topshiriqlar', 'Tests and tasks', 'Тесты и задания')}</h3>
              <ul>
                {s.testable > 0 && (
                  <li>
                    {L('Mavzu testlari', 'Topic tests', 'Тесты по темам')}: {s.testable}
                    {personal && s.tracked
                      ? ' · ' + L('ishlangan', 'taken', 'пройдено') + ': ' + s.tested
                      : ''}
                  </li>
                )}
                {!!s.tasks && (
                  <li>
                    {L('Mustaqil topshiriqlar', 'Independent tasks', 'Самостоятельные задания')}:{' '}
                    {s.tasks}
                  </li>
                )}
                {s.exams > 0 && (
                  <li>
                    {L('Yakuniy imtihonlar', 'Final exams', 'Итоговые экзамены')}: {s.exams}
                  </li>
                )}
              </ul>
            </div>
          </article>
        )}
        {cert && (
          <article className="co-card co-cert" data-testid="co-cert">
            <Award size={20} aria-hidden="true" />
            <div>
              <h3>
                {L('Sertifikat olish shartlari', 'Certificate requirements', 'Условия сертификата')}
              </h3>
              <p>{cert}</p>
              {main && (
                <a className="co-link" href={'#course/' + course.id + '/exam'}>
                  {L('Yakuniy testga o‘tish', 'Go to the final test', 'К итоговому тесту')} →
                </a>
              )}
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
