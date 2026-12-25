'use client';
import { Fragment } from 'react';
import { CheckCircle2, Gift } from 'lucide-react';
import { LANG_NAME, RichText, useL, useLevels } from './parts';
import { LessonFiles, LessonVideo } from './lesson';
import { courseFile, type WorkDraft, type WorkLesson } from '@/lib/courses/draft';
import type { Question } from '@/lib/types';

/* 👁 16: qoralama yoki ko'rikdagi nusxani to'liq ko'rish — muallifga ham, administratorga ham bir xil. Test javoblari
   belgilangan holda chiqadi (bu sahifa faqat muallif va administratorga ochiladi). */
export type Change = 'new' | 'changed' | 'same';
/** Saytdagi nusxaga nisbatan darslar: yangi, o'zgargan, olib tashlangan. */
export function compare(now: WorkDraft, live: WorkDraft | null) {
  const before = new Map((live?.lessons || []).map((l) => [l.id, JSON.stringify(l)]));
  const lessons = new Map<string, Change>(
    now.lessons.map((l) => [
      l.id,
      !before.has(l.id) ? 'new' : before.get(l.id) === JSON.stringify(l) ? 'same' : 'changed',
    ]),
  );
  const ids = new Set(now.lessons.map((l) => l.id));
  return { lessons, gone: (live?.lessons || []).filter((l) => !ids.has(l.id)) };
}

function Answer({ q }: { q: Question }) {
  const L = useL();
  if (q.type === 'choice')
    return (
      <ul>
        {(q.options || []).map((o, i) => (
          <li key={i} className={o === q.answer ? 'is-right' : ''}>
            {o === q.answer && (
              <CheckCircle2
                size={15}
                aria-label={L('To‘g‘ri', 'Correct', 'Верно', 'editor.correct.aria')}
              />
            )}{' '}
            {o}
          </li>
        ))}
      </ul>
    );
  if (q.type === 'boolean')
    return (
      <p className="is-right">
        {q.answer
          ? L('To‘g‘ri', 'True', 'Верно', 'editor.true.text')
          : L('Noto‘g‘ri', 'False', 'Неверно', 'editor.false.text')}
      </p>
    );
  if (q.type === 'short') return <p className="is-right">{(q.accepted || []).join(' / ')}</p>;
  const map = (q.answer || {}) as Record<string, string>;
  return (
    <ul>
      {(q.pairs || []).map((p, i) => (
        <li key={i}>
          {p} → {map[p]}
        </li>
      ))}
    </ul>
  );
}

function LessonFull({ lesson: l }: { lesson: WorkLesson }) {
  const L = useL();
  return (
    <div className="cx-page">
      {l.about && <p className="cx-lead">{l.about}</p>}
      {l.video && <LessonVideo video={l.video} title={l.title} />}
      {l.pages.map((p) => (
        <Fragment key={p.id}>
          {p.title && <h3>{p.title}</h3>}
          {p.image && (
            <img className="cx-picture" src={courseFile(p.image)} alt="" loading="lazy" />
          )}
          <RichText text={p.body} />
        </Fragment>
      ))}
      <LessonFiles files={l.files} />
      {l.quiz && (
        <section className="cx-quiz-view">
          <h3>
            {L('Test', 'Quiz', 'Тест', 'editor.quiz-3.title')} · {l.quiz.passing}% ·{' '}
            {L('{n} daqiqa', '{n} min', '{n} мин', 'editor.min.title', { n: l.quiz.minutes })}
          </h3>
          <ol>
            {l.quiz.questions.map((q) => (
              <li key={q.id}>
                <b>{q.prompt}</b>
                <Answer q={q} />
                {q.explanation && <small>{q.explanation}</small>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export function DraftView({ draft, live }: { draft: WorkDraft; live?: WorkDraft | null }) {
  const L = useL();
  const levels = useLevels();
  const diff = live ? compare(draft, live) : null;
  const word: Record<Change, string> = {
    new: L('Yangi', 'New', 'Новый', 'editor.new.text'),
    changed: L('O‘zgargan', 'Changed', 'Изменён', 'editor.changed.text'),
    same: '',
  };
  return (
    <div className="cx-view">
      <header>
        {draft.cover && <img src={courseFile(draft.cover)} alt="" />}
        <div>
          <h2>{draft.title}</h2>
          <p className="cx-facts">
            <span>{LANG_NAME[draft.lang]}</span>
            <span>{levels[draft.level]}</span>
            <span>
              {L('{n} ta dars', '{n} lessons', 'Уроков: {n}', 'editor.lessons-3.text', {
                n: draft.lessons.length,
              })}
            </span>
          </p>
          <p>{draft.about}</p>
        </div>
      </header>
      {diff && diff.gone.length > 0 && (
        <p className="cx-note">
          {L(
            'Olib tashlangan darslar:',
            'Removed lessons:',
            'Удалённые уроки:',
            'editor.removed-lessons.text',
          )}{' '}
          {diff.gone.map((l) => l.title).join(', ')}
        </p>
      )}
      {draft.lessons.map((l, i) => {
        const change = diff?.lessons.get(l.id) || 'same';
        return (
          <details key={l.id} className="cx-view-lesson">
            <summary>
              <span>
                {i + 1}.{' '}
                {l.title ||
                  L(
                    'Nomsiz dars',
                    'Untitled lesson',
                    'Урок без названия',
                    'editor.untitled-lesson.button',
                  )}
              </span>
              {l.trial && (
                <span className="cx-free">
                  <Gift size={13} aria-hidden="true" />{' '}
                  {L('Sinov uchun', 'Sample', 'Пробный', 'editor.sample.button')}
                </span>
              )}
              {change !== 'same' && <span className={'cx-state is-' + change}>{word[change]}</span>}
            </summary>
            <LessonFull lesson={l} />
          </details>
        );
      })}
    </div>
  );
}
