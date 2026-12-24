'use client';
import { useEffect } from 'react';
import { Award, BookCheck, ClipboardList, GraduationCap, PlayCircle } from 'lucide-react';
import catalog from '@/lib/catalog.generated.json';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { reached } from './usage';
import { courseBegan } from '@/lib/home-facts';
import { useOutlines } from './topic-sections';
import { Button } from './ui/button';
import { PointsRing } from './points-ui';
import { usePaidLocked } from './course-gate';
import { lessonHref } from '@/lib/lesson-questions';
import { MASTERY_PCT, tr } from '@/lib/points';
import { FINAL } from '@/lib/exam';
import { courseSummary, masteryLevel } from '@/lib/course-summary';
import type { Course, Data, Lesson } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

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
  const { feed, failed } = useLearnFeed();
  const outlines = useOutlines();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const u = data.user,
    staff = u?.role === 'teacher' || u?.role === 'admin',
    main = course.id === MAIN_COURSE,
    teacher = main ? String((catalog as { teacherName?: string }).teacherName || '') : '',
    place = feed?.resume?.open ? feed.resume.by?.[course.id] : null,
    s = courseSummary(data, course, lessons, outlines, place);
  // 📈 11: «kursdan birinchi darsgacha» — faqat shu kursni hali boshlamaganlar sanaladi (kurs nomi yozilmaydi)
  const fresh =
    !!u && (!!feed || failed) && !courseBegan(data, course.id, feed?.resume?.by?.[course.id]);
  useEffect(() => {
    if (fresh) reached('lesson', 'pick');
  }, [fresh]);
  const personal = !!u && !staff,
    pct = s.testable ? Math.round((s.mastered / s.testable) * 100) : 0,
    level = masteryLevel(pct);
  const cert = main
    ? L(
        'Yakuniy test: har mavzudan {perTopic} tadan savol, {minutes} daqiqa. {pass}% va undan yuqori natija — QR-kodli sertifikat. Test bepul.',
        'Final test: {perTopic} questions from each topic, {minutes} minutes. {pass}% or more earns a QR-verified certificate. The test is free.',
        'Итоговый тест: по {perTopic} вопроса из каждой темы, {minutes} минут. {pass}% и выше — сертификат с QR-кодом. Тест бесплатный.',
        'courses.final-test-questions-from.text',
        { perTopic: FINAL.perTopic, minutes: FINAL.minutes, pass: FINAL.pass },
      )
    : course.entry || '';
  return (
    <section
      className="course-overview"
      data-testid="course-overview"
      aria-label={L(
        'Kurs holati',
        'Course overview',
        'Обзор курса',
        'courses.course-overview.aria',
      )}
    >
      {teacher && (
        <p className="co-teacher">
          <GraduationCap size={18} aria-hidden="true" />
          <span>
            <small>
              {L(
                'Fan o‘qituvchisi',
                'Course teacher',
                'Преподаватель курса',
                'courses.course-teacher.text',
              )}
            </small>
            <b>{teacher}</b>
          </span>
        </p>
      )}
      <div className="co-grid">
        {personal && s.tracked && s.testable > 0 && (
          <article className="co-card co-mastery" data-testid="co-mastery">
            <PointsRing value={pct} size={60} unit="%" />
            <div>
              <h3>
                {L(
                  'O‘zlashtirish darajasi',
                  'Mastery level',
                  'Уровень освоения',
                  'courses.mastery-level.title',
                )}
              </h3>
              <b>{tr(lang, level[0], level[1], level[2])}</b>
              <p>
                {L(
                  '{mastered} / {testable} mavzu testida {percent}% va undan yuqori',
                  '{mastered} / {testable} topic tests at {percent}% or more',
                  '{mastered} / {testable} тестов по темам на {percent}% и выше',
                  'courses.topic-tests-at-more.text',
                  { mastered: s.mastered, testable: s.testable, percent: MASTERY_PCT },
                )}
              </p>
            </div>
          </article>
        )}
        {personal && (
          <article className="co-card" data-testid="co-done">
            <BookCheck size={20} aria-hidden="true" />
            <div>
              <h3>
                {L(
                  'Tugatilgan mavzular',
                  'Completed topics',
                  'Завершённые темы',
                  'courses.completed-topics.title',
                )}
              </h3>
              <b>
                {s.tracked ? s.mastered : s.read} / {s.tracked ? s.testable : s.lessons}
              </b>
              <p>
                {s.tracked
                  ? L(
                      'O‘qib chiqilgan (barcha slaydlar): {read}. Faqat sahifani ochish yoki oxirgi slaydga o‘tish mavzuni tugatgan hisoblanmaydi — mavzu testi kerak.',
                      'Read through (all slides): {read}. Opening a page or reaching the last slide does not complete a topic — the topic test does.',
                      'Прочитано (все слайды): {read}. Открыть страницу или дойти до последнего слайда недостаточно — нужен тест по теме.',
                      'courses.read-through-all-slides.text',
                      { read: s.read },
                    )
                  : L(
                      'Barcha slaydlari ko‘rilgan mashg‘ulotlar.',
                      'Lessons with every slide viewed.',
                      'Занятия, где просмотрены все слайды.',
                      'courses.lessons-with-every-slide.text',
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
                  ? L('Keyingi mavzu', 'Next topic', 'Следующая тема', 'courses.next-topic.title')
                  : L(
                      'Davom etayotgan mavzu',
                      'Topic in progress',
                      'Текущая тема',
                      'courses.topic-in-progress.title',
                    )}
              </h3>
              <b>
                {s.current.lesson.exam
                  ? ''
                  : L(
                      '{number}-mavzu: ',
                      'Topic {number}: ',
                      'Тема {number}: ',
                      'courses.topic.text',
                      { number: s.current.number },
                    )}
                {s.current.lesson.title}
              </b>
              {!s.current.fresh && s.current.slides > 0 && (
                <p>
                  {s.current.slide + 1}-{L('slayd', 'slide', 'слайд', 'courses.slide.text')} /{' '}
                  {s.current.slides}
                </p>
              )}
              <Button asChild size="sm">
                <a href={'#' + lessonHref(s.current.lesson.id, s.current.slide)}>
                  {s.current.fresh
                    ? L('Boshlash', 'Start', 'Начать', 'courses.start.label')
                    : L('Davom etish', 'Continue', 'Продолжить', 'courses.continue.label')}
                </a>
              </Button>
            </div>
          </article>
        )}
        {(s.testable > 0 || !!s.tasks || s.exams > 0) && (
          <article className="co-card" data-testid="co-tests">
            <ClipboardList size={20} aria-hidden="true" />
            <div>
              <h3>
                {L(
                  'Testlar va topshiriqlar',
                  'Tests and tasks',
                  'Тесты и задания',
                  'courses.tests-tasks.title',
                )}
              </h3>
              <ul>
                {s.testable > 0 && (
                  <li>
                    {L(
                      'Mavzu testlari',
                      'Topic tests',
                      'Тесты по темам',
                      'courses.topic-tests.text',
                    )}
                    : {s.testable}
                    {personal && s.tracked
                      ? ' · ' +
                        L('ishlangan', 'taken', 'пройдено', 'courses.taken.text') +
                        ': ' +
                        s.tested
                      : ''}
                  </li>
                )}
                {!!s.tasks && (
                  <li>
                    {L(
                      'Mustaqil topshiriqlar',
                      'Independent tasks',
                      'Самостоятельные задания',
                      'courses.independent-tasks.text',
                    )}
                    : {s.tasks}
                  </li>
                )}
                {s.exams > 0 && (
                  <li>
                    {L(
                      'Yakuniy imtihonlar',
                      'Final exams',
                      'Итоговые экзамены',
                      'courses.final-exams.text',
                    )}
                    : {s.exams}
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
                {L(
                  'Sertifikat olish shartlari',
                  'Certificate requirements',
                  'Условия сертификата',
                  'courses.certificate-requirements.title',
                )}
              </h3>
              <p>{cert}</p>
              {main && (
                <a className="co-link" href={'#course/' + course.id + '/exam'}>
                  {L(
                    'Yakuniy testga o‘tish',
                    'Go to the final test',
                    'К итоговому тесту',
                    'courses.go-final-test.label',
                  )}{' '}
                  →
                </a>
              )}
            </div>
          </article>
        )}
      </div>
    </section>
  );
}
