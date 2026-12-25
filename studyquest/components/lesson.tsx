'use client';
import { ReaderHeading, ReaderControls, useReaderGestures } from './reader-controls';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeft,
  Expand,
  Check,
  Download,
  Clock,
  Play,
  BookOpen,
  ZoomOut,
  ChartNoAxesColumn,
  Eye,
  EyeOff,
  Moon,
  Sun,
} from 'lucide-react';
import catalog from '@/lib/catalog.generated.json';
import { useApp } from './provider';
import { broke, reached, technical } from './usage';
import { Button } from './ui/button';
import { ProgressBar, navigate } from './nav';
import { t } from '@/lib/i18n';
import type { Lang, Lesson as LessonType, LessonAccess, Question } from '@/lib/types';
import { AccessChip, PointsBreakdown, PointsRing } from './points-ui';
import { LostAnswers, SaveStatus } from './save-status';
import { clearDraft, readDraft, saveDraft } from '@/lib/answer-draft';
import { outage, type RequestError } from '@/lib/outcome';
import {
  accessOf,
  dueText,
  num2,
  slidePoints,
  topicPoints,
  tr,
  type SlidePoints,
} from '@/lib/points';
import { NativeSurface } from './native-surface';
import { ReadingTools } from './reading-tools';
import { TopicVideoButton } from './topic-video';
import { AskButton } from './lesson-ask';
import { usePlaceSaver } from './resume';
import { useMistakeRecorder } from './mistake-recorder';
import { usePremium } from './premium';
import { LoadFailure } from './load-failure';
import { CourseGate, PaidCourseGate, useCourseLocked, usePaidLocked } from './course-gate';
import { part } from './part';
import type { Vars } from '@/lib/cms/runtime';
const MadeLesson = part(() => import('./courses/lesson').then((m) => m.MadeLesson));
/** 8-mavzu: 25 ball — o'qituvchi baholagan logotip topshirig'i (yakunlangan; ball talabaning yozuvida). */
const LOGO_TOPIC = 'm8';
/** Taqdimotning PDF nusxasi: to'liq havola yoki asl fayllar (public/legacy/fayllar). */
const pdfHref = (pdf: string) => (pdf.startsWith('https://') ? pdf : '/legacy/' + pdf);
/** at — havoladagi slayd raqami (1 dan): «Darsga qaytish» savol berilgan sahifani ochadi. */
export function LessonView({ id, at }: { id: string; at?: number }) {
  const { data } = useApp(),
    meta = data?.lessons.find((x) => x.id === id);
  // ⏳ hali tayyorlanayotgan dars (taqdimoti yo'q) — o'quv dasturidagi rejasi ko'rsatiladi
  if (meta?.draft) return <LessonPlanView lesson={meta} />;
  // 📚 16: o'qituvchi muharririda yozilgan dars
  if (meta?.made) return <MadeLesson key={id} id={id} at={at} />;
  return <OriginalLessonView key={id} id={id} at={at} />;
}

/** 📋 Tayyorlanayotgan dars yoki imtihon: o'quv dasturidagi reja (soatlar, mazmun, amaliy mashq, natija dalili). */
function LessonPlanView({ lesson }: { lesson: LessonType }) {
  const { data, lang } = useApp(),
    L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
      tr(lang, uz, en, ru, key, vars),
    course = data!.courses.find((c) => c.id === lesson.courseId),
    total = data!.lessons.filter((l) => l.courseId === lesson.courseId).length,
    plan = lesson.plan;
  return (
    <section className="focus-reader lesson-plan" aria-label={lesson.title}>
      <header className="reader-toolbar">
        <Button
          variant="ghost"
          size="icon"
          aria-label={L(
            'Kursga qaytish',
            'Back to course',
            'Назад к курсу',
            'lesson.back-course.aria',
          )}
          onClick={() => navigate('course/' + lesson.courseId)}
        >
          <ArrowLeft size={18} />
        </Button>
        <ReaderHeading
          title={lesson.title}
          topic={lesson.order + 1}
          total={total}
          course={course?.title}
        />
      </header>
      <div className="lesson-plan-body panel">
        <span className={'draft-chip' + (lesson.exam ? ' is-exam' : '')}>
          {lesson.exam
            ? '🎓 ' +
              L('Yakuniy imtihon', 'Final exam', 'Итоговый экзамен', 'lesson.final-exam.text') +
              ' · '
            : '⏳ '}
          {L('Tayyorlanmoqda', 'In preparation', 'Готовится', 'lesson.in-preparation.text')}
        </span>
        <h1>
          {lesson.order + 1}. {lesson.title}
        </h1>
        <p className="lesson-plan-meta">
          {course?.title}
          {plan?.hours ? ' · 🕒 ' + plan.hours : ''}
        </p>
        {plan && (
          <div className="lesson-plan-grid">
            <article>
              <h2>📚 {L('Mazmuni', 'Content', 'Содержание', 'lesson.content.title')}</h2>
              <p>{plan.about}</p>
            </article>
            <article>
              <h2>
                {lesson.exam
                  ? '📝 ' +
                    L(
                      'Shartlar va baholash',
                      'Rules and grading',
                      'Условия и оценка',
                      'lesson.rules-grading.title',
                    )
                  : '🛠 ' +
                    L(
                      'Amaliy mashq',
                      'Practical exercise',
                      'Практическое задание',
                      'lesson.practical-exercise.title',
                    )}
              </h2>
              <p>{plan.task}</p>
            </article>
            <article>
              <h2>
                {lesson.exam
                  ? '🎯 ' +
                    L('O‘tish sharti', 'Pass mark', 'Проходной балл', 'lesson.pass-mark.title')
                  : '✅ ' +
                    L(
                      'Natija dalili',
                      'Evidence of result',
                      'Подтверждение результата',
                      'lesson.evidence-result.title',
                    )}
              </h2>
              <p>{plan.result}</p>
            </article>
          </div>
        )}
        <p className="lesson-plan-note">
          {L(
            'Bu mashg‘ulot hali tayyorlanmoqda: taqdimot, test va animatsion video tayyor bo‘lgach shu yerda ochiladi.',
            'This session is still being prepared: the slides, test and animated video will open here when ready.',
            'Занятие ещё готовится: презентация, тест и анимационное видео появятся здесь, когда будут готовы.',
            'lesson.this-session-still-being.text',
          )}
        </p>
      </div>
    </section>
  );
}
/** Taqdimot dvigateli: manzildagi versiya scripts/sync-legacy.mjs yozgan darslar fayllaridagi bilan bir xil. */
const LESSON_ENGINE = '/legacy/rt-engine.js?v=' + catalog.engine;
function OriginalLessonView({ id, at }: { id: string; at?: number }) {
  const { premium } = usePremium();
  const { data, lang, dark, setDark, call, toast, request, refresh } = useApp(),
    mainLocked = useCourseLocked(),
    meta = data!.lessons.find((x) => x.id === id),
    extraCourse = !!data!.courses.find((c) => c.id === meta?.courseId)?.extra,
    // 🏅 mustaqil rejim: asosiy kurs o'quvchisining bali saytning o'z serverida
    serverPoints =
      data?.mode === 'standalone' &&
      data.user?.role === 'student' &&
      !extraCourse &&
      !!meta?.legacyFile &&
      !!data.enabledModules?.includes('lesson-points'),
    paidLocked = usePaidLocked(meta?.courseId),
    // Asosiy va pullik kurslarda kirish shartlari alohida tekshiriladi.
    courseLocked = (mainLocked && !extraCourse) || paidLocked,
    [detail, setDetail] = useState<LessonType | null>(null),
    [index, setIndex] = useState(0),
    // ▶️ taqdimot o'z joyini bildirdimi (shundan keyingina «oxirgi joy» saqlanadi)
    [reported, setReported] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    // 08: «Qayta urinish» — dars qaytadan yuklanadi (sahifa yangilanmaydi)
    [attempt, setAttempt] = useState(0),
    // 08: chalg'ituvchilarni yashirish (ball qatori, o'qish asboblari, qo'shimcha tugmalar) — qurilmada eslab qolinadi
    [zen, setZen] = useState(false),
    // 08: slayd matni o'lchami («Aa» sozlamasi) — 1 = asl o'lcham
    [zoom, setZoom] = useState(1),
    [fit, setFit] = useState(false),
    [details, setDetails] = useState(false),
    [continuous, setContinuous] = useState(false),
    [contentLanguage, setContentLanguage] = useState<'uz' | 'en'>(
      !extraCourse && lang === 'en' ? 'en' : 'uz',
    ),
    frame = useRef<HTMLIFrameElement>(null),
    viewer = useRef<HTMLDivElement>(null),
    loaded = useRef('');
  // faol slayd nomi (taqdimotdan) — «ball qatori» test va topshiriq slaydlarini shundan taniydi
  const [slideTitle, setSlideTitle] = useState('');
  const progress = data?.progress?.find((p) => p.lessonId === id),
    legacyMode = data?.mode === 'legacy',
    initialPosition = useRef(
      at && at >= 1 && (!meta?.slideCount || at <= meta.slideCount)
        ? at - 1
        : (progress?.last ?? data?.user?.readingHistory?.[id]?.lastSlide ?? 0),
    );
  useEffect(() => {
    setFit(false);
    try {
      setZen(localStorage.getItem('sq-reader-zen') === '1');
    } catch {}
  }, []);
  const toggleZen = () => {
    setZen(!zen);
    try {
      localStorage.setItem('sq-reader-zen', zen ? '0' : '1');
    } catch {}
  };
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(
      { source: 'studyquest-parent', type: 'fit', value: fit },
      location.origin,
    );
    frame.current?.contentWindow?.postMessage(
      { source: 'studyquest-parent', type: 'theme', dark },
      location.origin,
    );
  }, [fit, dark, detail]);
  useEffect(() => {
    if (!meta || courseLocked || loaded.current === id) return;
    loaded.current = id;
    reached('lesson', 'open');
    setError('');
    let alive = true;
    (async () => {
      try {
        // Asl taqdimotlar (15 mavzu) Firestore'ga tegmaydi: o'qish tarixi va ballar asl dvigatelda (RTDB)
        // yuritiladi; har slaydga Firestore yozuvi kunlik bepul kvotani tez tugatardi.
        if (data?.limited || meta.legacyFile) {
          // ⚡ sekin internet: dars dvigateli (hajmi katta, versiyali va ochiq fayl) ruxsat so'rovi bilan bir vaqtda
          // yuklana boshlaydi — taqdimot oynasi uni keshdan oladi. Ball holati ham kutib turmaydi.
          if (meta.legacyFile)
            void fetch(LESSON_ENGINE)
              .then((r) => r.blob())
              .catch(() => {});
          const points = serverPoints
            ? request('/api/lesson-points?open=1&lesson=' + encodeURIComponent(id))
            : null;
          points?.catch(() => {});
          const response = await request(
            '/api/platform?view=legacyLesson&lesson=' + encodeURIComponent(id),
          );
          const original = await response.json();
          if (!response.ok)
            throw Object.assign(new Error(original.error), { status: response.status });
          // 🏅 mustaqil rejim: dvigatel ballni saytning o'z serveriga yozadi — boshlang'ich holatni shu yerdan
          // oladi (public/legacy/points-guard.js). Olinmasa dars ochilmaydi: aks holda ball jimgina yo'qolardi.
          if (points) {
            const r = await points;
            const state = await r.json();
            if (!r.ok) throw Object.assign(new Error(state.error), { status: r.status });
            (window as { __sqLessonPoints?: unknown }).__sqLessonPoints = {
              ...state,
              loadedAt: Date.now(),
            };
          }
          if (alive) setDetail(original);
          return;
        }
        await call('enroll', { courseId: meta.courseId });
        const lesson = await call<LessonType>('getLesson', { lessonId: id });
        const r = await call<{ progress: { last: number } }>('beginLesson', { lessonId: id });
        if (alive) {
          if (!lesson.legacyFile) reached('lesson', 'done');
          setDetail(lesson);
          setIndex(r.progress.last);
          if (!lesson.legacyFile) await call('slide', { lessonId: id, index: r.progress.last });
        }
      } catch (e) {
        if (!alive) return;
        setError((e as Error).message);
        if (technical(e)) broke('lesson', 'open');
      }
    })();
    return () => {
      alive = false;
      loaded.current = '';
    };
  }, [id, meta?.id, data?.limited, courseLocked, call, request, attempt, serverPoints]);
  // 🏅 ball o'zgardi (server saqladi): sahifadagi ball va o'qish tarixi yangilanadi — ko'pi bilan 15 soniyada bir
  // marta va darsdan chiqqanda
  const pointsDirty = useRef(false);
  useEffect(() => {
    if (!serverPoints) return;
    const saved = (e: MessageEvent) => {
      if (
        e.origin === location.origin &&
        e.data?.source === 'studyquest-legacy' &&
        e.data.type === 'points' &&
        e.data.topic === id
      )
        pointsDirty.current = true;
    };
    const update = () => {
      if (!pointsDirty.current) return;
      pointsDirty.current = false;
      void refresh().catch(() => {});
    };
    window.addEventListener('message', saved);
    const timer = setInterval(update, 15_000);
    return () => {
      window.removeEventListener('message', saved);
      clearInterval(timer);
      update();
    };
  }, [id, serverPoints, refresh]);
  const refreshLessonAccess = !!detail?.legacyFile && !extraCourse && !courseLocked;
  useEffect(() => {
    if (!refreshLessonAccess) return;
    // Dars ochiq turganda fayllar uchun berilgan ruxsat muddatini yangilash.
    const interval = setInterval(
      () => {
        void request('/api/platform?view=legacyLesson&lesson=' + encodeURIComponent(id))
          .then((response) => {
            if (response.status === 401 || response.status === 403) {
              setDetail(null);
              setError(
                tr(
                  lang,
                  'Darsga ruxsat talab qilinadi.',
                  'Lesson access is required.',
                  'Требуется доступ к уроку.',
                  'lesson.lesson-access-required.error',
                ),
              );
            }
          })
          .catch(() => {});
      },
      10 * 60 * 1000,
    );
    return () => clearInterval(interval);
  }, [id, lang, refreshLessonAccess, request]);
  useEffect(() => {
    const handle = (e: MessageEvent) => {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        e.data?.source !== 'studyquest-legacy' ||
        e.data.type !== 'slide' ||
        e.data.topic !== id ||
        !Number.isInteger(e.data.index)
      )
        return;
      setIndex(e.data.index);
      setReported(true);
      if (!legacyMode && !data?.limited && !meta?.legacyFile)
        call('slide', { lessonId: id, index: e.data.index }).catch((e) => toast(e.message));
    };
    window.addEventListener('message', handle);
    return () => window.removeEventListener('message', handle);
  }, [id, legacyMode, data?.limited, meta?.legacyFile, call, toast]);
  // ▶️ 08: oxirgi o'qilgan joy («Davom etish») — bo'lim yoqilgan bo'lsa serverga yoziladi
  usePlaceSaver(id, index, reported);
  // 📕 08: mavzu testidagi xatolar «Xatolarim daftari»ga (bo'lim yoqilgan bo'lsa)
  useMistakeRecorder(id, frame);
  async function go(n: number) {
    if (!detail || n < 0 || n >= detail.slideCount) return;
    setReported(true);
    if (detail.legacyFile) {
      frame.current?.contentWindow?.postMessage(
        { source: 'studyquest-parent', type: 'navigate', index: n },
        location.origin,
      );
      return;
    }
    setIndex(n);
    try {
      await call('slide', { lessonId: id, index: n });
    } catch (e) {
      toast((e as Error).message);
    }
  }
  const gestures = useReaderGestures(
    index,
    meta?.slideCount || 1,
    !!detail,
    go,
    !!meta?.legacyFile,
  );
  async function complete() {
    setBusy(true);
    try {
      await call('completeLesson', { lessonId: id });
      toast(
        tr(
          lang,
          '✅ Dars yakunlandi',
          '✅ Lesson completed',
          '✅ Урок завершён',
          'lesson.lesson-completed.message',
        ),
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function material() {
    if (!detail?.materialId) return;
    try {
      const r = await request('/api/material?id=' + detail.materialId);
      if (!r.ok) throw new Error((await r.json()).error);
      const url = URL.createObjectURL(await r.blob()),
        a = document.createElement('a');
      a.href = url;
      a.download = detail.title + '.pdf';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast((e as Error).message);
    }
  }
  if (!meta)
    return (
      <div className="empty-state">
        {tr(
          lang,
          'Dars topilmadi',
          'Lesson not found',
          'Урок не найден',
          'lesson.lesson-not-found.empty',
        )}
        <Button onClick={() => navigate('courses')}>
          {t(lang, 'courses', 'lesson.courses.button')}
        </Button>
      </div>
    );
  // Ruxsat bo‘lmasa dars o‘rnida so‘rov oynasini ko‘rsatish.
  if (courseLocked)
    return (
      <section className="focus-reader course-gate-page" aria-label={meta.title}>
        <header className="reader-toolbar">
          <Button
            variant="ghost"
            size="icon"
            aria-label={tr(
              lang,
              'Kursga qaytish',
              'Back to course',
              'Назад к курсу',
              'lesson.back-course-2.aria',
            )}
            onClick={() => navigate('course/' + meta.courseId)}
          >
            <ArrowLeft size={18} />
          </Button>
          <ReaderHeading
            title={meta.title}
            topic={Number(id.slice(1)) || meta.order + 1}
            total={data!.lessons.filter((l) => l.courseId === meta.courseId).length}
            course={data!.courses.find((c) => c.id === meta.courseId)?.title}
          />
        </header>
        {paidLocked ? <PaidCourseGate courseId={meta.courseId} /> : <CourseGate />}
      </section>
    );
  const lesson = detail || meta,
    failureContext =
      (data!.courses.find((c) => c.id === meta.courseId)?.title || meta.courseId) +
      ' · ' +
      (Number(id.slice(1)) || meta.order + 1) +
      '-mavzu «' +
      meta.title +
      '» · ' +
      (index + 1) +
      '-slayd',
    related = data!.quizzes.filter((q) => q.lessonId === id),
    history = data?.user?.readingHistory?.[id],
    access = accessOf(data!, id);
  return (
    <section
      className={
        'focus-reader' + (continuous ? ' reader-continuous' : '') + (zen ? ' reader-zen' : '')
      }
      ref={viewer}
      aria-label={meta.title}
    >
      <header className="reader-toolbar">
        <Button
          variant="ghost"
          size="icon"
          aria-label={tr(
            lang,
            'Kursga qaytish',
            'Back to course',
            'Назад к курсу',
            'lesson.back-course-3.aria',
          )}
          onClick={() => navigate('course/' + meta.courseId)}
        >
          <ArrowLeft size={18} />
        </Button>
        <ReaderHeading
          title={meta.title}
          topic={Number(id.slice(1)) || meta.order + 1}
          total={data!.lessons.filter((l) => l.courseId === meta.courseId).length}
          course={data!.courses.find((c) => c.id === meta.courseId)?.title}
        />
        <select
          className="reader-language"
          aria-label={tr(
            lang,
            'Dars tili',
            'Lesson language',
            'Язык урока',
            'lesson.lesson-language.aria',
          )}
          value={contentLanguage}
          onChange={(e) => setContentLanguage(e.target.value as 'uz' | 'en')}
        >
          <option value="uz">UZ</option>
          {!extraCourse && <option value="en">EN</option>}
        </select>
        <TopicVideoButton
          id={id}
          localVideo={lesson.legacyVideo}
          title={lesson.title}
          // 🎬 videoni yuklab olish: o'qituvchi, administrator va 💎 obunachi
          download={
            data?.user?.role === 'teacher' ||
            data?.user?.role === 'admin' ||
            !!premium?.state.active
          }
        />
        {/* 💬 08: o'qituvchiga savol — kurs, mavzu va joriy slayd biriktiriladi */}
        <AskButton
          lesson={id}
          slide={index}
          lessonTitle={meta.title}
          courseTitle={data!.courses.find((c) => c.id === meta.courseId)?.title || ''}
          topic={Number(id.slice(1)) || meta.order + 1}
        />
        {lesson.legacyPdf && (data?.user?.role === 'teacher' || data?.user?.role === 'admin') && (
          // 📥 O'qituvchi va administrator taqdimotning PDF nusxasini bir bosishda yuklab oladi.
          <Button
            variant="outline"
            className="reader-video-button"
            asChild
            title={tr(
              lang,
              'Taqdimotni PDF qilib yuklab olish',
              'Download the presentation as PDF',
              'Скачать презентацию в PDF',
              'lesson.download-presentation-as-pdf.aria',
            )}
          >
            <a href={pdfHref(lesson.legacyPdf)} download>
              <Download size={17} />
              <span>PDF</span>
            </a>
          </Button>
        )}
        {lesson.legacyFile && (
          <Button
            variant={fit ? 'secondary' : 'ghost'}
            size="icon"
            aria-label={tr(
              lang,
              'Slaydni ekranga sig‘dirish',
              'Fit slide',
              'Вместить слайд',
              'lesson.fit-slide.aria',
            )}
            aria-pressed={fit}
            title={tr(
              lang,
              'Slaydni ekranga sig‘dirish',
              'Fit slide',
              'Вместить слайд',
              'lesson.fit-slide-2.aria',
            )}
            onClick={() => setFit(!fit)}
          >
            <ZoomOut size={18} />
          </Button>
        )}
        <Button
          variant={zen ? 'secondary' : 'ghost'}
          size="icon"
          className="reader-zen-toggle"
          aria-pressed={zen}
          aria-label={tr(
            lang,
            'Chalg‘ituvchilarni yashirish',
            'Hide distractions',
            'Скрыть отвлекающее',
            'lesson.hide-distractions.aria',
          )}
          title={tr(
            lang,
            'Chalg‘ituvchilarni yashirish',
            'Hide distractions',
            'Скрыть отвлекающее',
            'lesson.hide-distractions-2.aria',
          )}
          onClick={toggleZen}
        >
          {zen ? <Eye size={18} /> : <EyeOff size={18} />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={tr(lang, 'Tungi rejim', 'Dark mode', 'Тёмная тема', 'lesson.dark-mode.aria')}
          aria-pressed={dark}
          title={tr(lang, 'Tungi rejim', 'Dark mode', 'Тёмная тема', 'lesson.dark-mode-2.aria')}
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={tr(
            lang,
            'To‘liq ekran',
            'Fullscreen',
            'Во весь экран',
            'lesson.fullscreen.aria',
          )}
          title={tr(
            lang,
            'To‘liq ekran',
            'Fullscreen',
            'Во весь экран',
            'lesson.fullscreen-2.aria',
          )}
          onClick={() => {
            const action = document.fullscreenElement
              ? document.exitFullscreen()
              : viewer.current?.requestFullscreen();
            action?.catch(() =>
              toast(
                tr(
                  lang,
                  'To‘liq ekran mavjud emas',
                  'Fullscreen unavailable',
                  'Полный экран недоступен',
                  'lesson.fullscreen-unavailable.message',
                ),
              ),
            );
          }}
        >
          <Expand size={18} />
        </Button>
        <Button
          variant={details ? 'secondary' : 'outline'}
          className="reader-results-button"
          aria-label={
            extraCourse
              ? tr(lang, 'Dars haqida', 'About lesson', 'Об уроке', 'lesson.about-lesson.aria')
              : tr(lang, 'Mening ballim', 'My points', 'Мои баллы', 'lesson.my-points.aria')
          }
          aria-expanded={details}
          onClick={() => setDetails(!details)}
        >
          <ChartNoAxesColumn size={17} />
          <span>
            {extraCourse
              ? tr(lang, 'Dars haqida', 'About lesson', 'Об уроке', 'lesson.about-lesson.button')
              : tr(lang, 'Ballim', 'Points', 'Баллы', 'lesson.points.button')}
          </span>
        </Button>
      </header>
      <ProgressBar value={((index + 1) / meta.slideCount) * 100} />
      {lang === 'ru' && (
        <p className="reader-language-note">
          {tr(
            lang,
            '',
            '',
            'Язык интерфейса: RU. Текст урока доступен: {langs}.',
            'lesson.language-note.text',
            { langs: extraCourse ? 'UZ' : 'UZ / EN' },
          )}
        </p>
      )}
      {!detail && !error && (
        // asboblar qatorining o'rni — dars kelganda sahifa siljimaydi
        <div className="reading-tools-bar" aria-hidden="true">
          <Button variant="outline" disabled tabIndex={-1}>
            Aa
          </Button>
        </div>
      )}
      {detail && !error && (
        <ReadingTools
          key={id + ':' + (data?.user?.id || 'guest')}
          lesson={detail}
          engine={frame}
          index={index}
          go={go}
          contentLanguage={contentLanguage}
          onMode={setContinuous}
          onZoom={setZoom}
        />
      )}
      {error ? (
        <LoadFailure
          message={error}
          context={failureContext}
          onRetry={() => {
            setError('');
            setAttempt((n) => n + 1);
          }}
        />
      ) : !detail ? (
        <div
          className="skeleton reader-loading"
          aria-label={tr(
            lang,
            'Dars yuklanmoqda',
            'Loading lesson',
            'Загрузка урока',
            'lesson.loading-lesson.aria',
          )}
        />
      ) : (
        <div
          {...gestures}
          className={
            'presentation-viewer reader-viewer colorful-reader ' +
            (lesson.legacyFile ? 'native-viewer' : '')
          }
          style={{ '--reader-zoom': zoom } as CSSProperties}
        >
          {lesson.legacyFile ? (
            <NativeSurface
              ref={frame}
              fit={fit}
              contentLang={contentLanguage}
              title={lesson.title}
              src={
                '/legacy/' +
                lesson.legacyFile +
                '?sqEmbed=lesson' +
                // mustaqil (UZCLOUD) rejimda o'quvchi: ball saytning o'z serverida (scripts/legacy-points.js);
                // demo, xodim va qo'shimcha fanlar: taqdimot hech qayerga yozmaydi (scripts/legacy-demo.js)
                (serverPoints
                  ? '&sqPg=1'
                  : data?.mode === 'demo' || data?.mode === 'standalone'
                    ? '&sqDemo=1'
                    : '') +
                // 🎚 test va ball yopilgan talaba — taqdimot 📖 o'qish rejimida (ball berilmaydi)
                (data?.user?.closed?.includes('tests') ? '&sqRead=1' : '') +
                '#' +
                (initialPosition.current + 1)
              }
              onReady={() => reached('lesson', 'done')}
              onFail={() => broke('lesson', 'open')}
              onTitle={setSlideTitle}
              failureContext={failureContext}
              onLoad={() => {
                frame.current?.contentWindow?.postMessage(
                  { source: 'studyquest-parent', type: 'fit', value: fit },
                  location.origin,
                );
                frame.current?.contentWindow?.postMessage(
                  { source: 'studyquest-parent', type: 'theme', dark },
                  location.origin,
                );
              }}
            />
          ) : (
            <div className="slide-content" key={index}>
              <span className="slide-number">
                {index + 1} / {lesson.slideCount}
              </span>
              <h2>{lesson.slides[index]?.title}</h2>
              <p>{lesson.slides[index]?.body}</p>
            </div>
          )}
        </div>
      )}
      {lesson.legacyFile && detail && !error && !extraCourse && (
        <ReaderPoints
          sp={slidePoints(id, slideTitle, meta.slideCount)}
          mode={access?.state}
          lang={lang}
          openTask={() => navigate('topshiriq/' + id)}
        />
      )}
      <ReaderControls index={index} count={meta.slideCount} ready={!!detail && !error} go={go} />
      {details && (
        <aside className="reader-details panel">
          {extraCourse ? (
            <>
              <h2>
                {tr(lang, 'Dars haqida', 'About lesson', 'Об уроке', 'lesson.about-lesson.title')}
              </h2>
              <p>{meta.plan?.hours}</p>
              <p>{meta.plan?.about}</p>
              <p>{meta.plan?.task}</p>
              <p>{meta.plan?.result}</p>
            </>
          ) : (
            <>
              <div className="reader-details-head">
                <h2>
                  🎯 {tr(lang, 'Mening ballim', 'My points', 'Мои баллы', 'lesson.my-points.title')}
                  <small>
                    {(Number(id.slice(1)) || meta.order + 1) +
                      '-' +
                      tr(lang, 'mavzu', 'topic', 'тема', 'lesson.topic-2.text')}
                  </small>
                </h2>
                <AccessChip access={access} lang={lang} />
              </div>
              {access?.state === 'score' && access.due && (
                <p className={'sidebar-due' + (dueText(access.due, lang).urgent ? ' urgent' : '')}>
                  <Clock size={15} />
                  <span>
                    {tr(
                      lang,
                      'Ball beriladi',
                      'Points until',
                      'Баллы до',
                      'lesson.points-until.text',
                    )}
                    : <b>{dueText(access.due, lang).date}</b>
                    <em>{dueText(access.due, lang).left}</em>
                  </span>
                </p>
              )}
              {access?.state === 'read' && (
                <p className="muted">
                  {tr(
                    lang,
                    'Bu mavzu o‘qish rejimida: o‘qishingiz mumkin, lekin yangi ball qo‘shilmaydi.',
                    'This topic is in reading mode: you can read it, but no new points are added.',
                    'Тема в режиме чтения: читать можно, новые баллы не начисляются.',
                    'lesson.this-topic-in-reading.text',
                  )}
                </p>
              )}
              {history ? (
                <div className="reader-points">
                  <PointsRing value={topicPoints(history).total} size={84} />
                  <PointsBreakdown history={history} lang={lang} hints />
                </div>
              ) : (
                <p className="muted">
                  {id === LOGO_TOPIC
                    ? tr(
                        lang,
                        'Bu mavzu 100 ball: 30 — barcha slaydlarni ochish, 20 — 1 soat o‘qish, 25 — yakuniy test, 25 — 🎨 logotip topshirig‘i (o‘qituvchi baholaydi).',
                        'This topic is worth 100: 30 for every slide, 20 for one hour of reading, 25 for the final test, 25 for the 🎨 logo assignment (graded by the teacher).',
                        'Тема — 100 баллов: 30 за слайды, 20 за час чтения, 25 за тест, 25 за 🎨 логотип (оценивает преподаватель).',
                        'lesson.this-topic-worth-100.text',
                      )
                    : tr(
                        lang,
                        'Har mavzu 100 ball: 30 — barcha slaydlarni ochish, 20 — 1 soat o‘qish, 50 — yakuniy test.',
                        'Each topic is worth 100: 30 for opening every slide, 20 for one hour of reading, 50 for the final test.',
                        'Каждая тема — 100 баллов: 30 за все слайды, 20 за час чтения, 50 за итоговый тест.',
                        'lesson.each-topic-worth-100.text',
                      )}
                </p>
              )}
              {!legacyMode && !data?.limited && (
                <Button disabled={busy || progress?.completed} onClick={complete}>
                  <Check size={16} />
                  {progress?.completed
                    ? tr(lang, 'Yakunlangan', 'Completed', 'Завершено', 'lesson.completed.button')
                    : t(lang, 'complete', 'lesson.complete-lesson.button')}
                </Button>
              )}
            </>
          )}
          {lesson.materialId && (
            <Button variant="outline" onClick={material}>
              <Download size={16} />
              PDF
            </Button>
          )}
          {lesson.legacyPdf && (
            <Button variant="outline" asChild>
              <a
                href={pdfHref(lesson.legacyPdf)}
                target="_blank"
                rel="noopener noreferrer"
                download
              >
                <Download size={16} />
                PDF
              </a>
            </Button>
          )}
          {related.map((q) => (
            <Button key={q.id} variant="outline" onClick={() => navigate('quiz/' + q.id)}>
              <BookOpen size={17} />
              {q.title}
            </Button>
          ))}
        </aside>
      )}
    </section>
  );
}

export function QuizView({ id }: { id: string }) {
  const { data, lang, call, toast, refresh } = useApp(),
    q = data!.quizzes.find((x) => x.id === id),
    user = data?.user?.id || '',
    [questions, setQuestions] = useState<Question[]>([]),
    [attempt, setAttempt] = useState(''),
    [answers, setAnswers] = useState<Record<string, unknown>>({}),
    [deadline, setDeadline] = useState(0),
    [left, setLeft] = useState(0),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<any>(null),
    // 💾 javoblar qurilmada saqlandimi; serverga yetmadimi; vaqti tugagan yuborilmagan urinish bormi
    [stored, setStored] = useState<boolean | null>(null),
    [unsent, setUnsent] = useState(false),
    [lost, setLost] = useState(false),
    submitted = useRef(false);
  // sahifa qayta ochilsa — tugallanmagan urinish qurilmadan tiklanadi
  useEffect(() => {
    if (!user) return;
    const saved = readDraft<Question>(user, id);
    if (!saved) return;
    if (saved.state === 'late') {
      clearDraft(user, id);
      setLost(true);
      return;
    }
    setQuestions(saved.draft.questions);
    setAttempt(saved.draft.attempt);
    setDeadline(saved.draft.deadline);
    setAnswers(saved.draft.answers);
    setStored(true);
  }, [user, id]);
  // har javob o'zgarganda qurilmaga yoziladi
  useEffect(() => {
    if (!attempt || result || !user) return;
    setStored(saveDraft(user, { quiz: id, attempt, deadline, questions, answers, at: Date.now() }));
  }, [answers, attempt, deadline, questions, result, user, id]);
  useEffect(() => {
    if (!deadline) return;
    const tick = () => {
      const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds && !submitted.current) {
        submitted.current = true;
        void submit();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [deadline, answers]);
  async function start() {
    setBusy(true);
    try {
      const lesson = data!.lessons.find((l) => l.id === q?.lessonId);
      if (lesson) await call('enroll', { courseId: lesson.courseId });
      const r = await call<any>('beginQuiz', { quizId: id });
      setQuestions(r.questions);
      setAttempt(r.attempt.id);
      setDeadline(r.attempt.startedAt + r.timeLimit * 1000);
      setAnswers({});
      setResult(null);
      setUnsent(false);
      setLost(false);
      submitted.current = false;
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await call('submitQuiz', { attemptId: attempt, answers });
      setResult(r);
      setDeadline(0);
      setUnsent(false);
      clearDraft(user, id);
      submitted.current = true;
    } catch (e) {
      const code = (e as RequestError).code;
      if (outage(e)) {
        // server javob bermadi: javoblar qolsin (qurilmada), talaba aloqa tiklangach qayta yuboradi.
        // Qayta yuborish xavfsiz — server bir urinishni ikki marta qabul qilmaydi.
        setUnsent(true);
        submitted.current = Date.now() >= deadline;
        return;
      }
      if (code === 'ALREADY_SUBMITTED') {
        // oldingi yuborish aslida yetib borgan (javob yo'lda yo'qolgan) — natija urinishlar tarixida
        clearDraft(user, id);
        setUnsent(false);
        setAttempt('');
        setDeadline(0);
        submitted.current = true;
        toast(
          tr(
            lang,
            '✅ Javoblaringiz avval qabul qilingan. Natija — urinishlar tarixida.',
            '✅ Your answers were already accepted. See the attempt history.',
            '✅ Ваши ответы уже приняты. Результат — в истории попыток.',
            'lesson.answers-were-already-accepted.message',
          ),
        );
        void refresh();
        return;
      }
      toast((e as Error).message);
      if (code === 'TIME_OVER' || Date.now() >= deadline) {
        clearDraft(user, id);
        setUnsent(false);
        setDeadline(0);
        setResult({
          score: 0,
          correct: 0,
          total: questions.length,
          points: 0,
          feedback: [],
          expired: true,
        });
      } else submitted.current = false;
    } finally {
      setBusy(false);
    }
  }
  if (!q)
    return (
      <div className="empty-state">
        {tr(
          lang,
          'Test topilmadi',
          'Quiz not found',
          'Тест не найден',
          'lesson.quiz-not-found.empty',
        )}
      </div>
    );
  // 📚 16: o'qituvchi kursidagi dars testi — darsga va kursga qaytish yo'li
  const from = data!.lessons.find((l) => l.id === q.lessonId && l.made);
  return (
    <div className="quiz-layout">
      {from && (
        <a className="back-link" href={'#lesson/' + from.id}>
          <ArrowLeft size={16} aria-hidden="true" />{' '}
          {tr(
            lang,
            'Darsga qaytish',
            'Back to lesson',
            'Вернуться к уроку',
            'lesson.back-lesson.label',
          )}
        </a>
      )}
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {tr(
              lang,
              'BILIMNI TEKSHIRISH',
              'KNOWLEDGE CHECK',
              'ПРОВЕРКА ЗНАНИЙ',
              'lesson.knowledge-check.text',
            )}
          </span>
          <h1>{q.title}</h1>
        </div>
        {deadline > 0 && (
          <div role="timer" className={'quiz-clock ' + (left < 30 ? 'urgent' : '')}>
            <Clock size={17} />
            {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
          </div>
        )}
      </div>
      {result ? (
        <div className="quiz-result panel">
          <TrophyResult />
          <h2>{result.score}%</h2>
          <p>
            {result.correct} / {result.total}
          </p>
          {result.feedback.map((f: any, i: number) => (
            <div className="answer-feedback" key={f.id}>
              <b>
                {i + 1}. {f.correct ? '✓' : '✕'}
              </b>
              <p>{f.explanation}</p>
            </div>
          ))}
          {from && result.score >= q.passingScore && (
            <Button onClick={() => navigate('course/' + from.courseId)}>
              {tr(lang, 'Kursga qaytish', 'Back to course', 'К курсу', 'lesson.back-course.button')}
            </Button>
          )}
          <Button
            variant={from && result.score >= q.passingScore ? 'ghost' : undefined}
            onClick={start}
            disabled={busy}
          >
            {tr(lang, 'Qayta urinish', 'Try again', 'Ещё раз', 'lesson.try-again-2.button')}
          </Button>
        </div>
      ) : !attempt ? (
        <div className="quiz-start panel">
          {lost && <LostAnswers lang={lang} />}
          <BookOpen size={46} />
          <h2>{t(lang, 'quiz', 'lesson.check-knowledge.title')}</h2>
          <p>
            {q.timeLimit / 60} min ·{' '}
            {tr(
              lang,
              'O‘tish bali',
              'Passing score',
              'Проходной балл',
              'lesson.passing-score.text',
            )}
            : {q.passingScore}% · {q.attempts}{' '}
            {tr(lang, 'urinish', 'attempts', 'попыток', 'lesson.attempts.text')}
          </p>
          <p className="muted">
            {tr(
              lang,
              'Javoblar serverda tekshiriladi.',
              'Answers are graded on the server.',
              'Ответы проверяются сервером.',
              'lesson.answers-graded-on-server.text',
            )}
          </p>
          <Button onClick={start} disabled={busy}>
            {t(lang, 'begin', 'lesson.start-learning.button')}
            <Play size={16} />
          </Button>
        </div>
      ) : (
        <>
          <div className="questions">
            {questions.map((x, i) => (
              <div className="question-card panel" key={x.id}>
                <span className="eyebrow">
                  {i + 1} / {questions.length}
                </span>
                <h3>{x.prompt}</h3>
                {x.type === 'choice' &&
                  x.options?.map((o) => (
                    <label
                      className={'answer-option ' + (answers[x.id] === o ? 'selected' : '')}
                      key={o}
                    >
                      <input
                        type="radio"
                        name={x.id}
                        checked={answers[x.id] === o}
                        onChange={() => setAnswers({ ...answers, [x.id]: o })}
                      />
                      {o}
                    </label>
                  ))}
                {x.type === 'boolean' &&
                  [true, false].map((v) => (
                    <label className="answer-option" key={String(v)}>
                      <input
                        type="radio"
                        name={x.id}
                        checked={answers[x.id] === v}
                        onChange={() => setAnswers({ ...answers, [x.id]: v })}
                      />
                      {v
                        ? tr(lang, 'To‘g‘ri', 'True', 'Верно', 'lesson.true.label')
                        : tr(lang, 'Noto‘g‘ri', 'False', 'Неверно', 'lesson.false.label')}
                    </label>
                  ))}
                {x.type === 'short' && (
                  <input
                    className="input"
                    aria-label={x.prompt}
                    value={String(answers[x.id] || '')}
                    onChange={(e) => setAnswers({ ...answers, [x.id]: e.target.value })}
                  />
                )}{' '}
                {x.type === 'matching' &&
                  x.pairs?.map((pair) => (
                    <label className="matching-row" key={pair}>
                      {pair}
                      <select
                        className="input"
                        value={(answers[x.id] as Record<string, string>)?.[pair] || ''}
                        onChange={(e) =>
                          setAnswers({
                            ...answers,
                            [x.id]: {
                              ...((answers[x.id] as object) || {}),
                              [pair]: e.target.value,
                            },
                          })
                        }
                      >
                        <option value="">—</option>
                        {x.options?.map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    </label>
                  ))}
              </div>
            ))}
          </div>
          <SaveStatus lang={lang} stored={stored} unsent={unsent} />
          <Button disabled={busy} onClick={submit}>
            {unsent
              ? tr(
                  lang,
                  'Qayta yuborish',
                  'Send again',
                  'Отправить снова',
                  'lesson.send-again.button',
                )
              : tr(
                  lang,
                  'Javoblarni topshirish',
                  'Submit answers',
                  'Отправить ответы',
                  'lesson.submit-answers.button',
                )}
            <Check size={17} />
          </Button>
        </>
      )}
      {!!data?.attempts?.filter((a) => a.quizId === id && a.submittedAt).length && (
        <section className="panel attempt-history">
          <h3>
            {tr(
              lang,
              'Urinishlar tarixi',
              'Attempt history',
              'История попыток',
              'lesson.attempt-history.title',
            )}
          </h3>
          {data.attempts
            .filter((a) => a.quizId === id && a.submittedAt)
            .map((a) => (
              <p key={a.id}>
                {new Date(a.submittedAt!).toLocaleString(lang, { timeZone: 'Asia/Tashkent' })}
                <b>{a.score}%</b>
              </p>
            ))}
        </section>
      )}
    </div>
  );
}
function TrophyResult() {
  return <div className="result-icon">✦</div>;
}

/** 🎯 Ball qatori: hozirgi slayd (test, topshiriq) qancha ball berishi doim ko'rinib turadi. */
function ReaderPoints({
  sp,
  mode,
  lang,
  openTask,
}: {
  sp: SlidePoints;
  mode?: LessonAccess['state'];
  lang: Lang;
  openTask: () => void;
}) {
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  if (mode === 'read' || mode === 'locked')
    return (
      <p className="reader-points is-read" role="note">
        📖{' '}
        {L(
          'O‘qish rejimi — bu mavzuda endi ball berilmaydi.',
          'Reading mode — this topic no longer gives points.',
          'Режим чтения — баллы по этой теме больше не начисляются.',
          'lesson.reading-mode-this-topic.text',
        )}
      </p>
    );
  const ball = L('ball', 'pts', 'б.', 'lesson.pts.text');
  const testName =
    sp.testKind === 'crossword'
      ? L('Krossvord', 'Crossword', 'Кроссворд', 'lesson.crossword.text')
      : sp.testKind === 'tasks'
        ? L('Masalalar', 'Problems', 'Задачи', 'lesson.problems.text')
        : L('Test', 'Test', 'Тест', 'lesson.test.text');
  const unit =
    sp.testKind === 'crossword'
      ? L('har topilgan so‘z', 'each word found', 'каждое слово', 'lesson.each-word-found.text')
      : sp.testKind === 'tasks'
        ? L(
            'har yechilgan masala',
            'each problem solved',
            'каждая задача',
            'lesson.each-problem-solved.text',
          )
        : L(
            'har to‘g‘ri javob',
            'each correct answer',
            'каждый верный ответ',
            'lesson.each-correct-answer.text',
          );
  return (
    <div
      className={'reader-points is-' + sp.kind}
      role="note"
      aria-label={L('Ballar', 'Points', 'Баллы', 'lesson.points.aria')}
    >
      {sp.kind === 'test' ? (
        <b className="rp-main">
          🧪 {testName}: {sp.test} {ball} · {unit} +{num2(sp.perAnswer)}
        </b>
      ) : sp.kind === 'task' ? (
        <b className="rp-main">
          🎨{' '}
          {L(
            'Logotip topshirig‘i',
            'Logo assignment',
            'Задание «Логотип»',
            'lesson.logo-assignment.text',
          )}
          : {sp.task} {ball} ·{' '}
          {L(
            'o‘qituvchi baholaydi',
            'graded by the teacher',
            'оценивает преподаватель',
            'lesson.graded-by-teacher.text',
          )}
          <button type="button" onClick={openTask}>
            {L('Ochish →', 'Open →', 'Открыть →', 'lesson.open.button')}
          </button>
        </b>
      ) : (
        <b className="rp-main">
          📑 {L('Bu slayd', 'This slide', 'Этот слайд', 'lesson.this-slide.text')}: +
          {num2(sp.slide)} {ball}
        </b>
      )}
      <span className="rp-all">
        <span>📑 {L('slaydlar', 'slides', 'слайды', 'lesson.slides.text')} 30</span>
        <span>
          ⏱ {L('1 soat o‘qish', '1 hour reading', '1 час чтения', 'lesson.1-hour-reading.text')} 20
        </span>
        <span>
          🧪 {testName.toLowerCase()} {sp.test}
        </span>
        {sp.task > 0 && (
          <span>
            🎨 {L('logotip', 'logo', 'логотип', 'lesson.logo.text')} {sp.task}
          </span>
        )}
        <span>= 100</span>
      </span>
    </div>
  );
}
