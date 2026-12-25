'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Gift,
  Lock,
  Paperclip,
  PencilLine,
  Star,
  Video,
} from 'lucide-react';
import { useApp } from '../provider';
import { ProgressBar, navigate } from '../nav';
import { Button } from '../ui/button';
import { PaidCourseGate, usePaidLocked } from '../course-gate';
import { CourseChip, sortedLessons } from '../course-bits';
import { CourseCover, CourseFacts, useL } from './parts';
import { t } from '@/lib/i18n';
import { stamp } from '@/lib/commerce/time';
import { responseError } from '@/lib/outcome';
import type { Course, Lesson } from '@/lib/types';

/* 📚 16: o'qituvchi kursi sahifasi — muqova, muallif, til va daraja, kirish (guruh yoki to'lov), darslar va fikrlar.
   Bir ekranda bitta asosiy tugma: ruxsat bo'lsa «Boshlash / Davom etish», bo'lmasa kirish oynasining o'z tugmasi. */
export function MadeCourse({ course }: { course: Course }) {
  const { data, lang } = useApp();
  const L = useL();
  const d = data!,
    u = d.user,
    shut = usePaidLocked(course.id),
    inside = !!u && !shut,
    lessons = sortedLessons(d, course.id),
    mine = new Map((d.progress || []).map((p) => [p.lessonId, p])),
    done = lessons.filter((l) => mine.get(l.id)?.completed).length,
    // oxirgi ochilgan tugallanmagan dars, bo'lmasa — birinchi o'qilmagani
    going =
      lessons
        .filter((l) => mine.has(l.id) && !mine.get(l.id)!.completed)
        .sort((a, b) => (mine.get(b.id)!.updatedAt || 0) - (mine.get(a.id)!.updatedAt || 0))[0] ||
      lessons.find((l) => !mine.get(l.id)?.completed),
    trial = lessons.find((l) => l.trial),
    author = !!u && (u.role === 'admin' || (!!course.ownerId && course.ownerId === u.id));
  return (
    <>
      <Button variant="ghost" className="back-link" onClick={() => navigate('courses')}>
        <ArrowLeft size={16} />
        {t(lang, 'courses', 'courses.courses-2.button')}
      </Button>
      <section className="course-banner cx-banner">
        <CourseCover course={course} className="is-big" />
        <div className="course-banner-body">
          {(course.paid || course.closed) && <CourseChip course={course} />}
          <h1>{course.title}</h1>
          <CourseFacts course={course} />
          <p className="cx-about">{course.description}</p>
          {course.archived && (
            <p className="cx-note" role="note">
              {L(
                'Kurs yangi o‘quvchi qabul qilmaydi. Siz o‘qishni davom ettirasiz.',
                'The course accepts no new learners. You can keep studying.',
                'Курс не принимает новых учеников. Вы продолжаете учиться.',
                'courses.course-accepts-no-new.text',
              )}
            </p>
          )}
          {inside && lessons.length > 0 && (
            <div className="cx-mine">
              <span>
                {L(
                  '{done} / {all} dars o‘qildi',
                  '{done} of {all} lessons read',
                  'Прочитано уроков: {done} из {all}',
                  'courses.lessons-read.text',
                  {
                    done,
                    all: lessons.length,
                  },
                )}
              </span>
              <ProgressBar value={(done / lessons.length) * 100} />
            </div>
          )}
          <div className="cx-actions">
            {inside && going && (
              <Button onClick={() => navigate('lesson/' + going.id)}>
                {done || mine.size
                  ? L('Davom etish', 'Continue', 'Продолжить', 'courses.continue.button')
                  : L('Boshlash', 'Start', 'Начать', 'courses.start.button')}
                <ArrowRight size={17} aria-hidden="true" />
              </Button>
            )}
            {!inside && trial && (
              <Button variant="outline" onClick={() => navigate('sinov/' + trial.id)}>
                <Gift size={17} aria-hidden="true" />
                {L(
                  'Bepul darsni ko‘rish',
                  'Watch the free lesson',
                  'Посмотреть бесплатный урок',
                  'courses.watch-free-lesson.button',
                )}
              </Button>
            )}
            {author && (
              <Button variant="ghost" onClick={() => navigate('muharrir/' + course.id)}>
                <PencilLine size={17} aria-hidden="true" />
                {L(
                  'Kursni boshqarish',
                  'Manage the course',
                  'Управлять курсом',
                  'courses.manage-course.button',
                )}
              </Button>
            )}
          </div>
        </div>
      </section>
      <PaidCourseGate courseId={course.id} />
      <section className="cx-lessons" aria-labelledby="cx-lessons-h">
        <h2 id="cx-lessons-h">{L('Darslar', 'Lessons', 'Уроки', 'courses.lessons.title')}</h2>
        <ol>
          {lessons.map((l, i) => (
            <Row key={l.id} lesson={l} n={i + 1} open={inside} done={!!mine.get(l.id)?.completed} />
          ))}
        </ol>
      </section>
      <Reviews course={course} inside={inside} />
    </>
  );
}

function Row({
  lesson: l,
  n,
  open,
  done,
}: {
  lesson: Lesson;
  n: number;
  open: boolean;
  done: boolean;
}) {
  const L = useL();
  const free = !open && !!l.trial;
  const body = (
    <>
      <span className={'cx-num' + (done ? ' is-done' : '')} aria-hidden="true">
        {done ? <CheckCircle2 size={20} /> : n}
      </span>
      <span className="cx-row-main">
        <b>{l.title}</b>
        {l.about && <small>{l.about}</small>}
        <span className="cx-row-facts">
          {!!l.minutes && (
            <span>
              <Clock size={13} aria-hidden="true" />{' '}
              {L('{n} daqiqa', '{n} min', '{n} мин', 'courses.min.text', { n: l.minutes })}
            </span>
          )}
          {l.parts?.video && (
            <span>
              <Video size={13} aria-hidden="true" />{' '}
              {L('Video', 'Video', 'Видео', 'courses.video.text')}
            </span>
          )}
          {!!l.parts?.files && (
            <span>
              <Paperclip size={13} aria-hidden="true" />{' '}
              {L('{n} ta fayl', '{n} files', 'Файлов: {n}', 'courses.files.text', {
                n: l.parts.files,
              })}
            </span>
          )}
          {l.parts?.quiz && (
            <span>
              <ClipboardCheck size={13} aria-hidden="true" />{' '}
              {L('Test', 'Quiz', 'Тест', 'courses.quiz.text')}
            </span>
          )}
        </span>
      </span>
      {l.trial && !open && (
        <span className="cx-free">{L('Bepul', 'Free', 'Бесплатно', 'courses.free.text')}</span>
      )}
      {!open && !free ? (
        <Lock size={17} aria-label={L('Yopiq', 'Locked', 'Закрыт', 'courses.locked.aria')} />
      ) : (
        <ArrowRight size={17} aria-hidden="true" />
      )}
    </>
  );
  return (
    <li>
      {open || free ? (
        <a className="cx-row" href={'#' + (free ? 'sinov/' : 'lesson/') + l.id}>
          {body}
        </a>
      ) : (
        <div className="cx-row is-shut">{body}</div>
      )}
    </li>
  );
}

type ReviewData = {
  can: boolean;
  mine?: { stars: number; text: string };
  others: { stars: number; text: string; at: number }[];
};
function Reviews({ course, inside }: { course: Course; inside: boolean }) {
  const { data, request, toast, refresh } = useApp();
  const L = useL();
  const uid = data?.user?.id || '';
  const [v, setV] = useState<ReviewData | null>(null),
    [form, setForm] = useState(false),
    [stars, setStars] = useState(0),
    [text, setText] = useState(''),
    [busy, setBusy] = useState(false);
  const take = useCallback((x: ReviewData) => {
    setV(x);
    setStars(x.mine?.stars || 0);
    setText(x.mine?.text || '');
  }, []);
  useEffect(() => {
    if (!uid) return;
    let live = true;
    request('/api/teacher-courses?review=' + encodeURIComponent(course.id))
      .then((r) => (r.ok ? r.json() : null))
      .then((x) => live && x && take(x))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [uid, course.id, request, take]);
  if (!v || (!v.others.length && !(v.can && inside) && !v.mine)) return null;
  async function save() {
    setBusy(true);
    try {
      const r = await request('/api/teacher-courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'review', id: course.id, stars, text }),
      });
      if (!r.ok) throw await responseError(r);
      take(await r.json());
      setForm(false);
      toast(
        L(
          'Rahmat! Bahoyingiz saqlandi.',
          'Thank you! Your rating is saved.',
          'Спасибо! Оценка сохранена.',
          'courses.thank-rating-saved.message',
        ),
      );
      void refresh();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="cx-reviews" aria-labelledby="cx-reviews-h">
      <h2 id="cx-reviews-h">{L('Fikrlar', 'Reviews', 'Отзывы', 'courses.reviews.title')}</h2>
      {v.can && inside && !form && (
        <div className="cx-my-review">
          {v.mine ? (
            <>
              <Stars value={v.mine.stars} />
              <span>{v.mine.text}</span>
            </>
          ) : (
            <span>
              {L(
                'Kurs sizga yoqdimi?',
                'Do you like the course?',
                'Вам нравится курс?',
                'courses.do-like-course.text',
              )}
            </span>
          )}
          <Button size="sm" variant="outline" onClick={() => setForm(true)}>
            {v.mine
              ? L('O‘zgartirish', 'Change', 'Изменить', 'courses.change.button')
              : L('Baho berish', 'Rate it', 'Оценить', 'courses.rate-it.button')}
          </Button>
        </div>
      )}
      {form && (
        <form
          className="cx-review-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset>
            <legend>{L('Bahoyingiz', 'Your rating', 'Ваша оценка', 'courses.rating.label')}</legend>
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={n <= stars ? 'is-on' : ''}>
                <input
                  type="radio"
                  name="stars"
                  value={n}
                  checked={stars === n}
                  onChange={() => setStars(n)}
                />
                <Star size={28} aria-hidden="true" />
                <span className="sr-only">{n}</span>
              </label>
            ))}
          </fieldset>
          <label>
            {L(
              'Fikringiz (ixtiyoriy)',
              'Your comment (optional)',
              'Комментарий (необязательно)',
              'courses.comment-optional.label',
            )}
            <textarea
              className="input"
              rows={3}
              maxLength={600}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <small>
            {L(
              'Fikr ismingizsiz ko‘rinadi.',
              'Your comment is shown without your name.',
              'Отзыв показывается без вашего имени.',
              'courses.comment-shown-without-name.text',
            )}
          </small>
          <div className="cx-actions">
            <Button type="submit" disabled={!stars || busy}>
              {L('Saqlash', 'Save', 'Сохранить', 'courses.save.button')}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setForm(false)}>
              {L('Bekor qilish', 'Cancel', 'Отмена', 'courses.cancel-2.button')}
            </Button>
          </div>
        </form>
      )}
      {!!v.others.length && (
        <ul>
          {v.others.map((x, i) => (
            <li key={i}>
              <Stars value={x.stars} /> <small>{stamp(x.at)}</small>
              <p>{x.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
export function Stars({ value }: { value: number }) {
  return (
    <span className="cx-rate" role="img" aria-label={value + ' / 5'}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={16} className={n <= value ? 'is-on' : ''} aria-hidden="true" />
      ))}
    </span>
  );
}
