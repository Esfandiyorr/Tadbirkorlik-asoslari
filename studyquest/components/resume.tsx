'use client';
import { useCallback, useEffect, useRef } from 'react';
import { ArrowRight, BookOpen, PlayCircle } from 'lucide-react';
import { useApp } from './provider';
import { patchResume, useLearnFeed } from './learn-feed';
import { lessonHref } from '@/lib/lesson-questions';
import { courseShut } from '@/lib/course-access';
import { accessOf, tr } from '@/lib/points';
import type { Place } from '@/lib/learn';
import type { Course, Lesson } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* ▶️ 08: «Davom etish». Dars ochiq turganda joriy slayd serverga yoziladi (slayd o'zgargandan 1,5 soniya keyin va
   sahifadan chiqishda); bosh sahifada oxirgi kurs, mavzu va slayd ko'rsatiladi va aynan shu joy ochiladi. Hali
   boshlamaganlarga ochiq kurslar tavsiya qilinadi. Bo'lim yopiq bo'lsa — hech narsa yuborilmaydi va ko'rinmaydi. */
type Data = NonNullable<ReturnType<typeof useApp>['data']>;

/** Dars sahifasi: joriy slaydni saqlaydi. active — taqdimot o'z joyini bildirgandan keyin (0-slayd bilan
    oldingi joy ustidan yozilmasin). */
export function usePlaceSaver(lesson: string, index: number, active: boolean) {
  const { data, request } = useApp();
  const { feed } = useLearnFeed();
  const uid = data?.user?.id || '';
  const open = !!uid && !!feed?.resume?.open;
  const sent = useRef('');
  const pending = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const send = useCallback(
    (slide: number, keepalive = false) => {
      const key = lesson + ':' + slide;
      pending.current = null;
      if (key === sent.current) return;
      sent.current = key;
      void request('/api/learn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'place', lesson, slide }),
        keepalive,
      })
        .then(async (r) => {
          if (!r.ok) return void (sent.current = '');
          const body = (await r.json().catch(() => null)) as { place?: Place | null } | null;
          if (body?.place && uid) patchResume(uid, body.place);
        })
        .catch(() => {
          // tarmoq uzildi — keyingi slaydda yana yuboriladi
          sent.current = '';
        });
    },
    [lesson, request, uid],
  );
  useEffect(() => {
    if (!open || !active) return;
    pending.current = index;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => send(index), 1500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [index, open, active, send]);
  // sahifadan chiqishda (yoki boshqa sahifaga o'tishda) oxirgi slayd darhol yuboriladi
  useEffect(() => {
    if (!open) return;
    const flush = () => {
      if (pending.current !== null) send(pending.current, true);
    };
    const hidden = () => document.visibilityState === 'hidden' && flush();
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', hidden);
      flush();
    };
  }, [open, send]);
}

/** Foydalanuvchiga ochiq kurslar (yopiq va ruxsatsiz pullik kurslarsiz) va har birining birinchi darsi.
    joinable — mustaqil rejimda hali guruh tanlamagan odam darrov boshlay oladigan asosiy kurs ham kiradi. */
export function openCourses(
  d: Data,
  joinable = false,
): { course: Course; first: Lesson | undefined; count: number }[] {
  const admin = d.user?.role === 'admin';
  return d.courses
    .filter((c) => !c.closed || d.user?.role === 'teacher' || admin)
    .filter((c) =>
      c.extra ? !courseShut(d, c) : d.course?.ok !== false || (joinable && !!d.course.join),
    )
    .map((c) => {
      const list = d.lessons
        .filter((l) => l.courseId === c.id && !l.draft)
        .sort((a, b) => a.order - b.order);
      return {
        course: c,
        first: list.find((l) => accessOf(d, l.id)?.state !== 'locked'),
        count: list.length,
      };
    })
    .filter((x) => x.count > 0);
}

/** Server yozuvi bo'lmasa (bo'lim endi yoqilgan): asosiy fanda boshlangan, tugallanmagan birinchi mavzu. */
function fromHistory(d: Data): Place | null {
  const main = d.courses.find((c) => !c.extra);
  const h = d.user?.readingHistory;
  if (!main || !h) return null;
  const l = d.lessons
    .filter((x) => x.courseId === main.id)
    .sort((a, b) => a.order - b.order)
    .find((x) => h[x.id]?.status === 'started');
  if (!l) return null;
  return {
    course: main.id,
    courseTitle: main.title,
    lesson: l.id,
    lessonTitle: l.title,
    topic: l.order + 1,
    slide: Math.max(0, h[l.id]?.lastSlide || 0),
    slides: l.slideCount,
    at: 0,
  };
}

/** Bosh sahifa uchun: oxirgi joy (server yozuvi yoki o'qish tarixi) yoki null. */
export function useResume(): { open: boolean; place: Place | null; waiting?: true } {
  const { data } = useApp();
  const { feed, failed } = useLearnFeed();
  // ma'lumot yo'lda: karta joyi band qilinadi (bo'lim yoqilgani ma'lum bo'lsa), kelganda sahifa sakramaydi
  if (data?.user && !feed && !failed && data.enabledModules?.includes('lesson-resume'))
    return { open: false, place: fromHistory(data), waiting: true };
  if (!data?.user || !feed?.resume?.open) return { open: false, place: null };
  return { open: true, place: feed.resume.last || fromHistory(data) };
}

/** Asl dizayndagi bosh sahifa kartasi. */
export function ResumeCard() {
  const { data, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { open, place, waiting } = useResume();
  if ((!open && !waiting) || !data) return null;
  const card = (kind: string) =>
    waiting
      ? { className: kind + ' is-wait', inert: true, 'aria-hidden': true }
      : { className: kind, 'aria-labelledby': 'resume-h', 'data-testid': 'resume-card' };
  if (place) {
    const pct = place.slides ? Math.round(((place.slide + 1) * 100) / place.slides) : 0;
    return (
      <section {...card('resume-card')}>
        <span className="resume-icon" aria-hidden="true">
          <PlayCircle size={26} />
        </span>
        <div className="resume-text">
          <p className="resume-kicker">
            {L('Davom etish', 'Continue', 'Продолжить', 'home.continue-3.text')} ·{' '}
            {place.courseTitle}
          </p>
          <h2 id="resume-h">
            {L('{topic}-mavzu', 'Topic {topic}', 'Тема {topic}', 'home.topic.title', {
              topic: place.topic,
            })}
            : {place.lessonTitle}
          </h2>
          <p className="muted">
            {L('{slide}-slayd', 'Slide {slide}', 'Слайд {slide}', 'home.slide.text', {
              slide: place.slide + 1,
            })}
            {place.slides ? ` / ${place.slides}` : ''}
          </p>
          {place.slides > 0 && (
            <span className="resume-bar" aria-hidden="true">
              <span style={{ width: pct + '%' }} />
            </span>
          )}
        </div>
        <a className="resume-go" href={'#' + lessonHref(place.lesson, place.slide)}>
          {L('Davom etish', 'Continue', 'Продолжить', 'home.continue-2.label')}{' '}
          <ArrowRight size={17} aria-hidden="true" />
        </a>
      </section>
    );
  }
  const recs = openCourses(data).slice(0, 3);
  if (!recs.length) return null;
  return (
    <section {...card('resume-card is-start')}>
      <div className="resume-text">
        <p className="resume-kicker">{L('Boshlash', 'Start', 'Начать', 'home.start.text')}</p>
        <h2 id="resume-h">
          {L(
            'Hali kurs boshlamadingiz — siz uchun ochiq kurslar',
            'You have not started a course yet — these are open to you',
            'Вы ещё не начали курс — вот открытые для вас',
            'home.have-not-started-course.title',
          )}
        </h2>
        <ul className="resume-recs">
          {recs.map(({ course, first, count }) => (
            <li key={course.id}>
              <BookOpen size={17} aria-hidden="true" />
              <span>
                <b>{course.title}</b>
                <small>
                  {L('{count} ta mavzu', '{count} topics', 'Тем: {count}', 'home.topics-4.text', {
                    count,
                  })}
                </small>
              </span>
              <a href={'#' + (first ? 'lesson/' + first.id : 'course/' + course.id)}>
                {L('Boshlash', 'Start', 'Начать', 'home.start.label')}{' '}
                <ArrowRight size={15} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
