'use client';
import { useCallback, useEffect, useRef } from 'react';
import { ArrowRight, BookOpen, PlayCircle } from 'lucide-react';
import { useApp } from './provider';
import { patchResume, useLearnFeed } from './learn-feed';
import { lessonHref } from '@/lib/lesson-questions';
import { accessOf } from '@/lib/points';
import type { Place } from '@/lib/learn';
import type { Course, Lesson } from '@/lib/types';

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

/** Foydalanuvchiga ochiq kurslar (yopiq va ruxsatsiz pullik kurslarsiz) va har birining birinchi darsi. */
export function openCourses(
  d: Data,
): { course: Course; first: Lesson | undefined; count: number }[] {
  const admin = d.user?.role === 'admin';
  return d.courses
    .filter((c) => !c.closed || d.user?.role === 'teacher' || admin)
    .filter((c) =>
      c.extra ? !c.paid || admin || d.paid?.[c.id]?.ok === true : d.course?.ok !== false,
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
export function useResume(): { open: boolean; place: Place | null } {
  const { data } = useApp();
  const { feed } = useLearnFeed();
  if (!data?.user || !feed?.resume?.open) return { open: false, place: null };
  return { open: true, place: feed.resume.last || fromHistory(data) };
}

/** Asl dizayndagi bosh sahifa kartasi. */
export function ResumeCard() {
  const { data } = useApp();
  const { open, place } = useResume();
  if (!open || !data) return null;
  if (place) {
    const pct = place.slides ? Math.round(((place.slide + 1) * 100) / place.slides) : 0;
    return (
      <section className="resume-card" aria-labelledby="resume-h" data-testid="resume-card">
        <span className="resume-icon" aria-hidden="true">
          <PlayCircle size={26} />
        </span>
        <div className="resume-text">
          <p className="resume-kicker">Davom etish · {place.courseTitle}</p>
          <h2 id="resume-h">
            {place.topic}-mavzu: {place.lessonTitle}
          </h2>
          <p className="muted">
            {place.slide + 1}-slayd{place.slides ? ` / ${place.slides}` : ''}
          </p>
          {place.slides > 0 && (
            <span className="resume-bar" aria-hidden="true">
              <span style={{ width: pct + '%' }} />
            </span>
          )}
        </div>
        <a className="resume-go" href={'#' + lessonHref(place.lesson, place.slide)}>
          Davom etish <ArrowRight size={17} aria-hidden="true" />
        </a>
      </section>
    );
  }
  const recs = openCourses(data).slice(0, 3);
  if (!recs.length) return null;
  return (
    <section className="resume-card is-start" aria-labelledby="resume-h" data-testid="resume-card">
      <div className="resume-text">
        <p className="resume-kicker">Boshlash</p>
        <h2 id="resume-h">Hali kurs boshlamadingiz — siz uchun ochiq kurslar</h2>
        <ul className="resume-recs">
          {recs.map(({ course, first, count }) => (
            <li key={course.id}>
              <BookOpen size={17} aria-hidden="true" />
              <span>
                <b>{course.title}</b>
                <small>{count} ta mavzu</small>
              </span>
              <a href={'#' + (first ? 'lesson/' + first.id : 'course/' + course.id)}>
                Boshlash <ArrowRight size={15} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
