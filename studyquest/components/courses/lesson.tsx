'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Gift,
  Moon,
  Paperclip,
  Sun,
} from 'lucide-react';
import { useApp } from '../provider';
import { ProgressBar, navigate } from '../nav';
import { Button } from '../ui/button';
import { AskButton } from '../lesson-ask';
import { LoadFailure } from '../load-failure';
import { usePaidLocked, PaidCourseGate } from '../course-gate';
import { priceAmount } from '@/lib/services';
import { money, toTiyin } from '@/lib/commerce/money';
import { usePlaceSaver } from '../resume';
import { broke, reached, technical } from '../usage';
import { sortedLessons } from '../course-bits';
import { RichText, fileSize, useL } from './parts';
import { courseFile, type MadeLesson as Body } from '@/lib/courses/draft';
import { responseError } from '@/lib/outcome';
import { ytEmbed, ytWatch } from '@/lib/youtube';

/* 📚 16: o'qituvchi darsining o'quvchisi — matn sahifalari, rasm, video, fayllar va test. Mazmuni faqat server
   ruxsat bergach keladi. Bir ekranda bitta asosiy tugma: «Keyingi» → «Darsni yakunlash» → «Testni boshlash» yoki
   «Keyingi dars». Shu o'quvchi ko'rinishining o'zi bepul sinov darsida (TrialLesson) va muharrirdagi oldindan
   ko'rishda ham ishlaydi — ularda hech narsa yozilmaydi. */

/** Video: YouTube oynasi yoki kursning o'z fayli (fayl manzili har bo'lakda ruxsatni qayta tekshiradi). */
export function LessonVideo({
  video,
  title,
}: {
  video: NonNullable<Body['video']>;
  title: string;
}) {
  const L = useL();
  if (video.file)
    return (
      <video
        className="cx-video"
        controls
        preload="metadata"
        playsInline
        controlsList="nodownload"
        src={courseFile(video.file.id)}
        aria-label={title}
      />
    );
  if (!video.youtube) return null;
  return (
    <div className="cx-video-box">
      <iframe
        className="cx-video"
        src={ytEmbed(video.youtube, video.start || 0)}
        title={title}
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <a href={ytWatch(video.youtube, video.start || 0)} target="_blank" rel="noopener noreferrer">
        {L(
          'Video ochilmasa — YouTube’da oching',
          'Video not loading? Open on YouTube',
          'Видео не открывается? Откройте на YouTube',
          'lesson.video-not-loading-open.label',
        )}
      </a>
    </div>
  );
}

export function LessonFiles({ files }: { files: Body['files'] }) {
  const L = useL();
  if (!files.length) return null;
  return (
    <section className="cx-files">
      <h2>
        {L(
          'Dars materiallari',
          'Lesson materials',
          'Материалы урока',
          'lesson.lesson-materials.title',
        )}
      </h2>
      <ul>
        {files.map((f) => {
          const pdf = f.type === 'application/pdf';
          return (
            <li key={f.id}>
              <FileText size={20} aria-hidden="true" />
              <span>
                <b>{f.name}</b>
                <small>{fileSize(f.size)}</small>
              </span>
              {pdf && (
                <a className="cx-file-open" href={courseFile(f.id)} target="_blank" rel="noopener">
                  {L('Ochish', 'Open', 'Открыть', 'lesson.open.label')}
                </a>
              )}
              <a
                className="cx-file-down"
                href={courseFile(f.id, true)}
                download
                aria-label={L(
                  'Yuklab olish: {name}',
                  'Download: {name}',
                  'Скачать: {name}',
                  'lesson.download.aria',
                  {
                    name: f.name,
                  },
                )}
              >
                <Download size={18} aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Darsning o'zi: sahifa, video (birinchi sahifada) va materiallar (oxirgi sahifada). */
export function LessonPages({
  lesson,
  index,
  children,
}: {
  lesson: Pick<Body, 'title' | 'about' | 'slides' | 'files' | 'video'>;
  index: number;
  children?: React.ReactNode;
}) {
  const page = lesson.slides[index],
    last = index >= lesson.slides.length - 1;
  return (
    <article className="cx-page" key={index}>
      {index === 0 && lesson.about && <p className="cx-lead">{lesson.about}</p>}
      {index === 0 && lesson.video && <LessonVideo video={lesson.video} title={lesson.title} />}
      {page?.title && <h2>{page.title}</h2>}
      {page?.image && (
        <img
          className="cx-picture"
          src={courseFile(page.image)}
          alt={page.title || ''}
          loading="lazy"
          decoding="async"
        />
      )}
      {page?.body && <RichText text={page.body} />}
      {last && <LessonFiles files={lesson.files} />}
      {last && children}
    </article>
  );
}

function Bar({
  title,
  course,
  topic,
  back,
  children,
}: {
  title: string;
  course?: string;
  topic?: string;
  back: string;
  children?: React.ReactNode;
}) {
  const { dark, setDark } = useApp();
  const L = useL();
  return (
    <header className="reader-toolbar">
      <Button
        variant="ghost"
        size="icon"
        aria-label={L(
          'Kursga qaytish',
          'Back to course',
          'Назад к курсу',
          'lesson.back-course-4.aria',
        )}
        onClick={() => navigate(back)}
      >
        <ArrowLeft size={18} />
      </Button>
      <div className="reader-heading">
        <p>
          <span>{course}</span>
          {topic && <span>{topic}</span>}
        </p>
        <h1>{title}</h1>
      </div>
      {children}
      <Button
        variant="ghost"
        size="icon"
        aria-label={L('Tungi rejim', 'Dark mode', 'Тёмная тема', 'lesson.dark-mode-3.aria')}
        aria-pressed={dark}
        onClick={() => setDark(!dark)}
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
      </Button>
    </header>
  );
}
function Steps({
  index,
  count,
  go,
  main,
}: {
  index: number;
  count: number;
  go: (n: number) => void;
  /** oxirgi sahifadagi asosiy tugma */
  main?: React.ReactNode;
}) {
  const L = useL();
  return (
    <footer className="reader-controls cx-steps">
      <Button
        variant="outline"
        className="reader-previous"
        disabled={index === 0}
        onClick={() => go(index - 1)}
      >
        <ArrowLeft size={19} />
        <span>{L('Oldingi', 'Previous', 'Назад', 'lesson.previous.button')}</span>
      </Button>
      <span className="cx-count" aria-live="polite">
        {index + 1} / {count}
      </span>
      {index < count - 1 ? (
        <Button className="reader-next" onClick={() => go(index + 1)}>
          <span>{L('Keyingi', 'Next', 'Далее', 'lesson.next.button')}</span>
          <ArrowRight size={19} />
        </Button>
      ) : (
        main || <span className="cx-steps-gap" />
      )}
    </footer>
  );
}

export function MadeLesson({ id, at }: { id: string; at?: number }) {
  const { data, call, toast } = useApp();
  const L = useL();
  const d = data!,
    meta = d.lessons.find((l) => l.id === id)!,
    course = d.courses.find((c) => c.id === meta.courseId),
    list = useMemo(() => sortedLessons(d, meta.courseId), [d, meta.courseId]),
    order = list.findIndex((l) => l.id === id),
    next = list[order + 1],
    quiz = d.quizzes.find((q) => q.lessonId === id),
    progress = d.progress?.find((p) => p.lessonId === id),
    tried = (d.attempts || []).filter((t) => t.quizId === quiz?.id && t.submittedAt),
    passed = tried.some((t) => (t.score || 0) >= (quiz?.passingScore || 0)),
    shut = usePaidLocked(meta.courseId);
  const [lesson, setLesson] = useState<Body | null>(null),
    [error, setError] = useState(''),
    [again, setAgain] = useState(0),
    [index, setIndex] = useState(0),
    [busy, setBusy] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const start = useRef(at && at >= 1 ? at - 1 : -1);
  useEffect(() => {
    if (shut) return;
    let live = true;
    setError('');
    reached('lesson', 'open');
    (async () => {
      try {
        await call('enroll', { courseId: meta.courseId });
        const body = await call<Body>('getLesson', { lessonId: id });
        const r = await call<{ progress: { last: number } }>('beginLesson', { lessonId: id });
        if (!live) return;
        const from = Math.min(
          body.slideCount - 1,
          Math.max(0, start.current >= 0 ? start.current : r.progress.last || 0),
        );
        reached('lesson', 'done');
        setLesson(body);
        setIndex(from);
        await call('slide', { lessonId: id, index: from }).catch(() => {});
      } catch (e) {
        if (!live) return;
        setError((e as Error).message);
        if (technical(e)) broke('lesson', 'open');
      }
    })();
    return () => {
      live = false;
    };
  }, [id, meta.courseId, shut, call, again]);
  usePlaceSaver(id, index, !!lesson);
  const go = (n: number) => {
    if (!lesson || n < 0 || n >= lesson.slideCount) return;
    setIndex(n);
    top.current?.scrollTo({ top: 0 });
    // sahifa ochilgani yozilmasa ham o'qish to'xtamaydi — yakunlashda aniq xabar chiqadi
    void call('slide', { lessonId: id, index: n }).catch(() => {});
  };
  async function finish() {
    setBusy(true);
    try {
      await call('completeLesson', { lessonId: id });
      toast(
        L(
          '✅ Dars yakunlandi',
          '✅ Lesson completed',
          '✅ Урок завершён',
          'lesson.lesson-completed-2.message',
        ),
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const bar = (
    <Bar
      title={meta.title}
      course={course?.title}
      topic={L('{n}-dars / {all}', 'Lesson {n} / {all}', 'Урок {n} / {all}', 'lesson.lesson.text', {
        n: order + 1,
        all: list.length,
      })}
      back={'course/' + meta.courseId}
    >
      {!!lesson?.files.length && index < lesson.slideCount - 1 && (
        <Button
          variant="outline"
          className="cx-to-files"
          onClick={() => go(lesson.slideCount - 1)}
          title={L(
            'Dars materiallari',
            'Lesson materials',
            'Материалы урока',
            'lesson.lesson-materials.aria',
          )}
        >
          <Paperclip size={17} aria-hidden="true" />
          <span>{L('Materiallar', 'Materials', 'Материалы', 'lesson.materials.button')}</span>{' '}
          {lesson.files.length}
        </Button>
      )}
      {!shut && (
        <AskButton
          lesson={id}
          slide={index}
          lessonTitle={meta.title}
          courseTitle={course?.title || ''}
          topic={order + 1}
        />
      )}
    </Bar>
  );
  if (shut)
    return (
      <section className="focus-reader course-gate-page" aria-label={meta.title}>
        {bar}
        <PaidCourseGate courseId={meta.courseId} />
      </section>
    );
  const done = !!progress?.completed;
  const main = !done ? (
    <Button className="reader-next" disabled={busy} onClick={finish}>
      <CheckCircle2 size={19} />
      <span>
        {L('Darsni yakunlash', 'Finish lesson', 'Завершить урок', 'lesson.finish-lesson.button')}
      </span>
    </Button>
  ) : quiz && !passed ? (
    <Button className="reader-next" onClick={() => navigate('quiz/' + quiz.id)}>
      <span>
        {L('Testni boshlash', 'Start the quiz', 'Начать тест', 'lesson.start-quiz.button')}
      </span>
      <ArrowRight size={19} />
    </Button>
  ) : next ? (
    <Button className="reader-next" onClick={() => navigate('lesson/' + next.id)}>
      <span>{L('Keyingi dars', 'Next lesson', 'Следующий урок', 'lesson.next-lesson.button')}</span>
      <ArrowRight size={19} />
    </Button>
  ) : (
    <Button className="reader-next" onClick={() => navigate('course/' + meta.courseId)}>
      <span>{L('Kursga qaytish', 'Back to course', 'К курсу', 'lesson.back-course.button')}</span>
    </Button>
  );
  return (
    <section className="focus-reader cx-reader" aria-label={meta.title}>
      {bar}
      <ProgressBar value={((index + 1) / Math.max(1, meta.slideCount)) * 100} />
      {error ? (
        <LoadFailure
          message={error}
          context={(course?.title || '') + ' · «' + meta.title + '»'}
          onRetry={() => setAgain((n) => n + 1)}
        />
      ) : !lesson ? (
        <div
          className="skeleton reader-loading"
          aria-label={L(
            'Dars yuklanmoqda',
            'Loading lesson',
            'Загрузка урока',
            'lesson.loading-lesson-2.aria',
          )}
        />
      ) : (
        <div className="cx-scroll" ref={top} tabIndex={0}>
          <LessonPages lesson={lesson} index={index}>
            {quiz && (
              <section className="cx-quiz">
                <h2>{L('Dars testi', 'Lesson quiz', 'Тест урока', 'lesson.lesson-quiz.title')}</h2>
                <p>
                  {passed
                    ? L(
                        'Test topshirildi. Eng yaxshi natija: {pct}%.',
                        'Quiz passed. Best result: {pct}%.',
                        'Тест сдан. Лучший результат: {pct}%.',
                        'lesson.quiz-passed-best-result.text',
                        { pct: Math.max(...tried.map((t) => t.score || 0)) },
                      )
                    : L(
                        'O‘tish uchun {pct}% kerak, {n} ta urinish bor.',
                        '{pct}% is needed to pass; {n} attempts.',
                        'Для сдачи нужно {pct}%, попыток: {n}.',
                        'lesson.needed-pass-attempts.text',
                        { pct: quiz.passingScore, n: quiz.attempts },
                      )}
                </p>
                {(done ? passed : true) && (
                  <Button variant="outline" onClick={() => navigate('quiz/' + quiz.id)}>
                    {L('Testni ochish', 'Open the quiz', 'Открыть тест', 'lesson.open-quiz.button')}
                  </Button>
                )}
              </section>
            )}
          </LessonPages>
        </div>
      )}
      {lesson && !error && <Steps index={index} count={lesson.slideCount} go={go} main={main} />}
    </section>
  );
}

/* 🎁 16.1: bepul sinov darsi (#sinov/<dars>). Guruh, yozilish va to'lov talab qilinmaydi; natija, ball va reyting
   yozilmaydi. Oxirida kurs narxi va bitta tugma: «Kursni sotib olish», ruxsati borlarga — «Davom etish». */
/** «100 000» → «100 000 so‘m»; raqam bo'lmagan narx matni o'zgarmaydi. */
const priceText = (price: string, lang: string) => {
  const sum = priceAmount(price);
  return sum ? money(toTiyin(sum), lang) : price;
};

export function TrialLesson({ id }: { id: string }) {
  const { data, lang, request } = useApp();
  const L = useL();
  const [lesson, setLesson] = useState<(Body & { price: string }) | null>(null),
    [error, setError] = useState(''),
    [again, setAgain] = useState(0),
    [index, setIndex] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let live = true;
    setError('');
    request('/api/trial-lesson?id=' + encodeURIComponent(id))
      .then(async (r) => {
        if (!r.ok) throw await responseError(r);
        return r.json();
      })
      .then((v) => live && setLesson(v))
      .catch((e) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [id, request, again]);
  const d = data!,
    meta = d.lessons.find((l) => l.id === id),
    courseId = lesson?.courseId || meta?.courseId || '',
    course = d.courses.find((c) => c.id === courseId),
    has = !!d.user && !!course && (d.user.role === 'admin' || !!d.paid?.[courseId]?.ok);
  const go = (n: number) => {
    setIndex(n);
    top.current?.scrollTo({ top: 0 });
  };
  const main = has ? (
    <Button className="reader-next" onClick={() => navigate('lesson/' + id)}>
      <span>{L('Davom etish', 'Continue', 'Продолжить', 'lesson.continue-2.button')}</span>
      <ArrowRight size={19} />
    </Button>
  ) : (
    <Button className="reader-next" onClick={() => navigate('course/' + courseId)}>
      <span>
        {L('Kursni sotib olish', 'Buy the course', 'Купить курс', 'lesson.buy-course.button')}
      </span>
      <ArrowRight size={19} />
    </Button>
  );
  return (
    <section className="focus-reader cx-reader" aria-label={lesson?.title || meta?.title || ''}>
      <Bar
        title={lesson?.title || meta?.title || ''}
        course={course?.title}
        back={course ? 'course/' + course.id : 'courses'}
      >
        <span className="cx-free">
          <Gift size={15} aria-hidden="true" />{' '}
          {L('Bepul', 'Free', 'Бесплатно', 'lesson.free.text')}
        </span>
      </Bar>
      <ProgressBar value={((index + 1) / Math.max(1, lesson?.slideCount || 1)) * 100} />
      {error ? (
        <div className="cx-scroll">
          <div className="empty-state">
            <p role="alert">
              {L(
                'Bu dars endi bepul ochilmaydi yoki topilmadi.',
                'This lesson is no longer free or was not found.',
                'Этот урок больше не бесплатный или не найден.',
                'lesson.this-lesson-no-longer.empty',
              )}
            </p>
            <Button onClick={() => navigate(course ? 'course/' + course.id : 'courses')}>
              {L('Kursga o‘tish', 'Go to the course', 'К курсу', 'lesson.go-course.button')}
            </Button>
            <Button variant="ghost" onClick={() => setAgain((n) => n + 1)}>
              {L('Qayta urinish', 'Try again', 'Повторить', 'lesson.try-again.button')}
            </Button>
          </div>
        </div>
      ) : !lesson ? (
        <div
          className="skeleton reader-loading"
          aria-label={L(
            'Dars yuklanmoqda',
            'Loading lesson',
            'Загрузка урока',
            'lesson.loading-lesson-3.aria',
          )}
        />
      ) : (
        <div className="cx-scroll" ref={top} tabIndex={0}>
          <LessonPages lesson={lesson} index={index}>
            <section className="cx-end">
              <h2>
                {L(
                  'Sinov darsi tugadi',
                  'That was the free lesson',
                  'Пробный урок окончен',
                  'lesson.that-was-free-lesson.title',
                )}
              </h2>
              <p>
                {has
                  ? L(
                      'Kurs sizga ochiq — o‘qishni davom ettiring.',
                      'The course is open to you — keep learning.',
                      'Курс вам открыт — продолжайте учиться.',
                      'lesson.course-open-keep-learning.text',
                    )
                  : L(
                      'Qolgan darslar, testlar va barcha materiallar kursni sotib olgach ochiladi.',
                      'The other lessons, quizzes and all materials open once you buy the course.',
                      'Остальные уроки, тесты и все материалы откроются после покупки курса.',
                      'lesson.other-lessons-quizzes-all.text',
                    )}
              </p>
              {!has && lesson.price && <p className="cx-price">{priceText(lesson.price, lang)}</p>}
              {!!lesson.hidden && !has && (
                <small>
                  {L(
                    'Shu darsning yana {n} ta ilovasi kursda ochiladi.',
                    '{n} more attachments of this lesson open in the course.',
                    'Ещё вложений этого урока в курсе: {n}.',
                    'lesson.more-attachments-this-lesson.text',
                    { n: lesson.hidden },
                  )}
                </small>
              )}
              <small>
                {L(
                  'Sinov darsida natija va ball yozilmaydi.',
                  'No results or points are recorded in a free lesson.',
                  'В пробном уроке результаты и баллы не записываются.',
                  'lesson.no-results-points-recorded.text',
                )}
              </small>
            </section>
          </LessonPages>
        </div>
      )}
      {lesson && !error && <Steps index={index} count={lesson.slideCount} go={go} main={main} />}
    </section>
  );
}
