'use client';
import { useEffect, useState, type ReactNode } from 'react';
import {
  BookMarked,
  BookOpenText,
  Calculator,
  ClipboardCheck,
  Download,
  Lightbulb,
  ListTree,
  MessageCircleQuestion,
  NotebookPen,
  Paperclip,
  Presentation,
  Shapes,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { AskButton } from './lesson-ask';
import { lessonHref } from '@/lib/lesson-questions';
import { MASTERY_PCT, topicMastery, tr } from '@/lib/points';
import {
  SECTION_ORDER,
  loadOutlines,
  outlineSections,
  sectionTitle,
  type OutlineItem,
  type SectionKey,
  type TopicOutline,
} from '@/lib/topic-outline';
import type { Data, Lesson } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

const icons: Record<SectionKey, LucideIcon> = {
  deck: Presentation,
  theory: BookOpenText,
  concepts: Lightbulb,
  glossary: BookMarked,
  examples: Shapes,
  solved: Calculator,
  task: NotebookPen,
  test: ClipboardCheck,
  extra: Paperclip,
  ask: MessageCircleQuestion,
};

let cached: Record<string, TopicOutline> | null = null;
/** Mavzu tarkibi (slayd sarlavhalari) — kurs sahifasi ochilganda bir marta yuklanadi. */
export function useOutlines() {
  const [all, setAll] = useState(cached);
  useEffect(() => {
    if (cached) return;
    let alive = true;
    loadOutlines()
      .then((v) => {
        cached = v;
        if (alive) setAll(v);
      })
      // yuklanmasa — bo'limlar ko'rinmaydi, kurs sahifasi esa ishlayveradi
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return all;
}

const pdfHref = (pdf: string) => (pdf.startsWith('https://') ? pdf : '/legacy/' + pdf);

/** 08: mavzu ostidagi yig'iladigan bo'limlar. Hammasi yopiq turadi (bittasi ochilsa, boshqasi yopiladi);
 *  materiali yo'q bo'lim umuman chiqmaydi. Har band darsning o'sha slaydini ochadi — ruxsat dars ochilganda
 *  serverda tekshiriladi. */
export function TopicSections({
  data,
  lesson,
  number,
  courseTitle,
  locked,
  outline,
}: {
  data: Data;
  lesson: Lesson;
  number: number;
  courseTitle: string;
  locked: boolean;
  outline: TopicOutline | undefined;
}) {
  const { lang, request, toast } = useApp();
  const { feed } = useLearnFeed();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  if (lesson.draft) return null;
  const slides = outlineSections(outline, lang),
    history = data.user?.readingHistory?.[lesson.id],
    mastery = topicMastery(history),
    task = lesson.id === 'm8',
    askOn = !locked && data.user?.role === 'student' && !!feed?.ask?.open;
  const link = (slide: number, text: ReactNode) =>
    locked ? (
      <span className="ts-item is-locked">{text}</span>
    ) : (
      <a className="ts-item" href={'#' + lessonHref(lesson.id, slide)}>
        {text}
      </a>
    );
  const list = (items: OutlineItem[] = []) =>
    items.length ? (
      <ol className="ts-list">
        {items.map((x) => (
          <li key={x.slide}>
            {link(
              x.slide,
              <>
                <span className="ts-slide">
                  {x.slide + 1}-{L('slayd', 'slide', 'слайд', 'topics.slide.text')}
                </span>
                <span>{x.title}</span>
              </>,
            )}
          </li>
        ))}
      </ol>
    ) : null;
  const pdf = async () => {
    if (!lesson.legacyPdf) return;
    try {
      // PDF dars fayllari bilan bir xil himoyalangan: avval shu darsga ruxsat olinadi (server tekshiradi)
      const r = await request(
        '/api/platform?view=legacyLesson&lesson=' + encodeURIComponent(lesson.id),
      );
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'PDF ochilmadi');
      const a = document.createElement('a');
      a.href = pdfHref(lesson.legacyPdf);
      a.download = '';
      a.rel = 'noopener';
      a.click();
    } catch (e) {
      toast(
        (e as Error).message ||
          L('PDF ochilmadi', 'PDF unavailable', 'PDF недоступен', 'topics.pdf-unavailable.message'),
      );
    }
  };
  const body: Partial<Record<SectionKey, ReactNode>> = {};
  if (lesson.legacyFile || lesson.slideCount)
    body.deck = (
      <>
        <p>
          {lesson.slideCount} {L('ta slayd', 'slides', 'слайдов', 'topics.slides-2.text')}
          {history?.seenSlides
            ? ' · ' +
              L('ko‘rilgan', 'viewed', 'просмотрено', 'topics.viewed.text') +
              ': ' +
              Math.min(history.seenSlides, lesson.slideCount)
            : ''}
        </p>
        {link(
          0,
          L(
            'Taqdimotni ochish',
            'Open the presentation',
            'Открыть презентацию',
            'topics.open-presentation.text',
          ),
        )}
      </>
    );
  for (const key of ['theory', 'concepts', 'glossary', 'examples', 'solved'] as const)
    if (slides[key]?.length) body[key] = list(slides[key]);
  if (slides.task?.length || lesson.plan?.task || task)
    body.task = (
      <>
        {lesson.plan?.task && <p>{lesson.plan.task}</p>}
        {list(slides.task)}
        {task && !locked && (
          <a className="ts-item is-action" href={'#topshiriq/' + lesson.id}>
            <NotebookPen size={15} />
            {L(
              'Topshiriqni yuborish — o‘qituvchi baholaydi',
              'Send the assignment — the teacher grades it',
              'Отправить задание — оценит преподаватель',
              'topics.send-assignment-teacher-grades.label',
            )}
          </a>
        )}
      </>
    );
  if (slides.test?.length)
    body.test = (
      <>
        <p>
          {L(
            'Mavzu testida {percent}% va undan yuqori natija olsangiz, mavzu o‘zlashtirilgan hisoblanadi. Sahifani ochish yoki oxirgi slaydga o‘tish yetarli emas.',
            'A topic counts as mastered when you score {percent}% or more on its test. Opening the page or reaching the last slide is not enough.',
            'Тема считается освоенной при результате {percent}% и выше в тесте. Открыть страницу или дойти до последнего слайда недостаточно.',
            'topics.topic-counts-as-mastered.text',
            { percent: MASTERY_PCT },
          )}
        </p>
        {mastery.pct !== null && (
          <p className={'ts-result' + (mastery.state === 'mastered' ? ' is-mastered' : '')}>
            {L('Natijangiz', 'Your result', 'Ваш результат', 'topics.result.text')}:{' '}
            <b>{mastery.pct}%</b>
            {mastery.state === 'mastered' &&
              ' · ' + L('o‘zlashtirilgan', 'mastered', 'освоено', 'topics.mastered.text')}
          </p>
        )}
        {list(slides.test)}
      </>
    );
  if (slides.extra?.length || lesson.legacyPdf || lesson.legacyVideo)
    body.extra = (
      <>
        {list(slides.extra)}
        {lesson.legacyVideo &&
          link(
            0,
            L(
              'Animatsion video — dars oynasidagi «Video» tugmasi',
              'Animated video — the “Video” button in the lesson',
              'Анимационное видео — кнопка «Видео» в уроке',
              'topics.animated-video-video-button.text',
            ),
          )}
        {lesson.legacyPdf && !locked && (
          <button type="button" className="ts-item is-action" onClick={() => void pdf()}>
            <Download size={15} />
            {L(
              'Taqdimotning PDF nusxasini yuklab olish',
              'Download the presentation as PDF',
              'Скачать презентацию в PDF',
              'topics.download-presentation-as-pdf.button',
            )}
          </button>
        )}
      </>
    );
  if (askOn)
    body.ask = (
      <>
        <p>
          {L(
            'Savolingiz shu mavzuga biriktirilib, o‘qituvchingizga boradi. Javob «Savollarim» sahifasida ko‘rinadi.',
            'Your question is attached to this topic and goes to your teacher. The answer appears in “My questions”.',
            'Вопрос привязывается к этой теме и уходит преподавателю. Ответ появится в «Мои вопросы».',
            'topics.question-attached-this-topic.text',
          )}
        </p>
        <AskButton
          lesson={lesson.id}
          slide={0}
          lessonTitle={lesson.title}
          courseTitle={courseTitle}
          topic={number}
        />
      </>
    );
  const keys = SECTION_ORDER.filter((k) => body[k]);
  if (!keys.length) return null;
  return (
    <details className="topic-sections" data-testid="topic-sections">
      <summary>
        <ListTree size={17} />
        <span>
          {L('Mavzu tarkibi', 'Topic contents', 'Содержание темы', 'topics.topic-contents.button')}
        </span>
        <small>
          {keys.length} {L('ta bo‘lim', 'sections', 'разделов', 'topics.sections.text')}
        </small>
      </summary>
      <div className="topic-sections-body">
        {keys.map((key, i) => {
          const Icon = icons[key];
          const count =
            key === 'deck' || key === 'ask' ? undefined : (slides[key]?.length ?? undefined);
          return (
            <details
              key={key}
              className="topic-section"
              data-section={key}
              // bir vaqtda bitta bo'lim ochiq (eski brauzerda — oddiy yig'iladigan ro'yxat)
              {...{ name: 'ts-' + lesson.id }}
            >
              <summary>
                <span className="ts-no">{i + 1}</span>
                <Icon size={16} aria-hidden="true" />
                <span className="ts-title">{sectionTitle(key, lang)}</span>
                {!!count && <small>{count}</small>}
              </summary>
              <div className="topic-section-body">{body[key]}</div>
            </details>
          );
        })}
      </div>
    </details>
  );
}
