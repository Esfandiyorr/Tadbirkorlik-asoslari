'use client';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowRight, CheckCircle2, NotebookPen, XCircle } from 'lucide-react';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import { outage, responseError } from '@/lib/outcome';
import type { MistakesFeed, MistakesView, PracticeItem } from '@/lib/learn';
import type { ReminderCard } from './home-reminders';
import type { Vars } from '@/lib/cms/runtime';

/* 📕 08: «Xatolarim daftari». Taqdimotdagi mavzu testida har javob serverga yuboriladi (server o'zi tekshiradi va
   xatolarni yozadi). Ertasi kuni «Bugun»da: «Bugun 5 daqiqa mashq qiling». Mashq (#mashq) — o'sha mavzuning boshqa
   test savollari; to'g'ri javob va izoh faqat javob berilgandan keyin serverdan keladi. Ball berilmaydi. Bo'lim
   yopiq bo'lsa — hech narsa yuborilmaydi va ko'rinmaydi. */
type Req = (u: string, i?: RequestInit) => Promise<Response>;
type Answer = { t: string; qi: number; ai: number; open: boolean | null; v: string };
const QUEUE = (uid: string) => 'sq-mist-' + uid;
const post = (request: Req, body: unknown) =>
  request('/api/mistakes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
function queued(uid: string): Answer[] {
  try {
    const v = JSON.parse(localStorage.getItem(QUEUE(uid)) || '[]');
    return Array.isArray(v) ? v.slice(-60) : [];
  } catch {
    return [];
  }
}
function keep(uid: string, list: Answer[]) {
  try {
    if (list.length) localStorage.setItem(QUEUE(uid), JSON.stringify(list.slice(-60)));
    else localStorage.removeItem(QUEUE(uid));
  } catch {
    // xotira to'la yoki yopiq — javob yo'qoladi, test o'zi buzilmaydi
  }
}

/** Dars sahifasi: taqdimotdagi mavzu testi javoblarini daftarga yuboradi (internet uzilsa — keyinroq). */
export function useMistakeRecorder(lesson: string, frame: RefObject<HTMLIFrameElement | null>) {
  const { data, request } = useApp();
  const { feed, reload } = useLearnFeed();
  const uid = data?.user?.id || '';
  const open = !!uid && !!feed?.mistakes?.open;
  const busy = useRef(false);
  const flush = useCallback(async () => {
    if (!uid || busy.current) return;
    busy.current = true;
    try {
      let list = queued(uid);
      while (list.length) {
        const r = await post(request, { op: 'answer', ...list[0] }).catch(() => null);
        // tarmoq yoki server ishlamayapti — navbat qoladi; boshqa javob (400, 404, yopiq) — tashlanadi
        if (!r || r.status >= 500) break;
        list = list.slice(1);
        keep(uid, list);
      }
    } finally {
      busy.current = false;
    }
  }, [uid, request]);
  useEffect(() => {
    if (!open) return;
    void flush();
    const online = () => void flush();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [open, flush]);
  useEffect(() => {
    if (!open) return;
    let sent = false;
    const handle = (e: MessageEvent) => {
      const m = e.data;
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        m?.source !== 'studyquest-legacy' ||
        m.type !== 'quiz' ||
        m.topic !== lesson ||
        !Number.isInteger(m.qi) ||
        !Number.isInteger(m.ai)
      )
        return;
      const a: Answer = {
        t: lesson,
        qi: m.qi,
        ai: m.ai,
        open: typeof m.open === 'boolean' ? m.open : null,
        v: typeof m.v === 'string' ? m.v.slice(0, 24) : '',
      };
      keep(uid, [...queued(uid), a]);
      sent = true;
      void flush();
    };
    window.addEventListener('message', handle);
    return () => {
      window.removeEventListener('message', handle);
      // darsdan chiqqanda «Bugun» yangi holatni ko'rsatsin
      if (sent) void reload();
    };
  }, [open, lesson, frame, uid, flush, reload]);
}

const due = (m: MistakesFeed | null | undefined) =>
  !!m?.open && (m.active || (m.due > 0 && !m.today));
const dueText = (m: MistakesFeed, lang: Lang) =>
  m.when === 'kecha'
    ? tr(
        lang,
        'Kecha {due} ta savolda xato qilgansiz.',
        'Yesterday you got {due} questions wrong.',
        'Вчера вы ошиблись в вопросах: {due}.',
        'lesson.yesterday-got-questions-wrong.text',
        { due: m.due },
      )
    : tr(
        lang,
        'Oldingi kunlarda {due} ta savolda xato qilgansiz.',
        'Earlier you got {due} questions wrong.',
        'Ранее вы ошиблись в вопросах: {due}.',
        'lesson.earlier-got-questions-wrong.text',
        { due: m.due },
      );

/** «Daftar» dizaynidagi «Bugungi ishlar» qatori. */
export function mistakesCards(
  feed: { mistakes?: MistakesFeed | null } | null,
  lang: Lang = 'uz',
): ReminderCard[] {
  const m = feed?.mistakes;
  if (!m || !due(m)) return [];
  return [
    {
      key: 'mistakes',
      at: 0,
      kind: 'practice',
      title: m.active
        ? tr(
            lang,
            'Boshlangan mashqni yakunlang',
            'Finish the practice you started',
            'Завершите начатую тренировку',
            'lesson.finish-practice-started.label',
          )
        : tr(
            lang,
            'Bugun 5 daqiqa mashq qiling',
            'Practise for 5 minutes today',
            'Потренируйтесь сегодня 5 минут',
            'lesson.practise-for-5-minutes.label',
          ) +
          ' — ' +
          dueText(m, lang).replace(/\.$/, ''),
      go: () => {
        location.hash = 'mashq';
      },
    },
  ];
}

/** Asl dizayndagi bosh sahifa kartasi. */
export function MistakesCard() {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { feed } = useLearnFeed();
  const m = feed?.mistakes;
  if (!m || !due(m)) return null;
  return (
    <section
      className="resume-card is-practice"
      aria-labelledby="practice-h"
      data-testid="practice-card"
    >
      <span className="resume-icon" aria-hidden="true">
        <NotebookPen size={24} />
      </span>
      <div className="resume-text">
        <p className="resume-kicker">
          {L('Xatolarim daftari', 'My mistakes', 'Мои ошибки', 'lesson.my-mistakes.text')}
        </p>
        <h2 id="practice-h">
          {m.active
            ? L(
                'Boshlangan mashqni yakunlang',
                'Finish the practice you started',
                'Завершите начатую тренировку',
                'lesson.finish-practice-started.title',
              )
            : L(
                'Bugun 5 daqiqa mashq qiling',
                'Practise for 5 minutes today',
                'Потренируйтесь сегодня 5 минут',
                'lesson.practise-for-5-minutes.title',
              )}
        </h2>
        {!m.active && (
          <p className="muted">
            {dueText(m, lang)}{' '}
            {L(
              'Ularni takrorlab, bilimingizni mustahkamlang.',
              'Go over them to make it stick.',
              'Повторите их, чтобы закрепить знания.',
              'lesson.go-over-them-make.text',
            )}
          </p>
        )}
      </div>
      <a className="resume-go" href="#mashq">
        {m.active
          ? L('Davom etish', 'Continue', 'Продолжить', 'lesson.continue.label')
          : L(
              'Mashqni boshlash',
              'Start practice',
              'Начать тренировку',
              'lesson.start-practice.label',
            )}{' '}
        <ArrowRight size={17} aria-hidden="true" />
      </a>
    </section>
  );
}

/** #mashq — xatolar mavzular bo'yicha va mashq. */
export function MistakesPage() {
  const { request, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { reload } = useLearnFeed();
  const [view, setView] = useState<MistakesView | null>(null);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fail = (e: unknown) =>
    setError(
      outage(e)
        ? L(
            'Internet yoki server javob bermadi — birozdan keyin qayta urinib ko‘ring.',
            'No answer from the internet or the server — try again a little later.',
            'Интернет или сервер не ответил — попробуйте чуть позже.',
            'lesson.no-answer-from-internet.error',
          )
        : (e as Error).message,
    );
  const load = useCallback(async () => {
    try {
      const r = await request('/api/mistakes');
      if (r.status === 404) {
        const v = await r.json().catch(() => ({}));
        if (v.code === 'MODULE_DISABLED') return setClosed(true);
      }
      if (!r.ok) throw await responseError(r, 'Daftar yuklanmadi');
      setView(await r.json());
      setError('');
    } catch (e) {
      fail(e);
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);
  async function act(body: unknown) {
    if (busy) return;
    setBusy(true);
    try {
      const r = await post(request, body);
      if (!r.ok) throw await responseError(r, 'Amal bajarilmadi');
      setView(await r.json());
      setError('');
      void reload();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  if (closed)
    return (
      <section className="panel feature-closed" role="status">
        <span aria-hidden="true">🔒</span>
        <h1>
          {L(
            'Bu bo‘lim hozircha yoqilmagan',
            'This section is not enabled yet',
            'Раздел пока не включён',
            'lesson.this-section-not-enabled.title',
          )}
        </h1>
      </section>
    );
  const s = view?.session;
  const live = s && !s.done ? s : null;
  const answered = s ? s.items.filter((x) => x.pick !== undefined).length : 0;
  return (
    <section className="ask-page mx-page" aria-labelledby="mx-h">
      <header className="ask-head">
        <NotebookPen size={26} aria-hidden="true" />
        <div>
          <h1 id="mx-h">
            {L('Xatolarim daftari', 'My mistakes', 'Мои ошибки', 'lesson.my-mistakes.title')}
          </h1>
          <p className="muted">
            {L(
              'Mavzu testlarida xato qilgan savollaringiz shu yerda yig‘iladi. Mashqda o‘sha mavzuning boshqa savollari beriladi — har javobdan keyin to‘g‘ri variant va izoh. Ball berilmaydi.',
              'Questions you got wrong in topic tests are collected here. Practice gives you other questions from the same topic, with the right answer and a note after each one. No points are given.',
              'Здесь собираются вопросы, в которых вы ошиблись. В тренировке — другие вопросы той же темы, после каждого ответа показан верный вариант и пояснение. Баллы не начисляются.',
              'lesson.questions-got-wrong-in.text',
            )}
          </p>
        </div>
      </header>
      {error && (
        <div className="ask-note is-error" role="alert">
          {error}{' '}
          <button type="button" className="mx-link" onClick={() => void load()}>
            {L('Qayta urinish', 'Try again', 'Повторить', 'lesson.try-again.button')}
          </button>
        </div>
      )}
      {!view && !error && (
        <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'lesson.loading.text')}</p>
      )}
      {view && !s && !view.topics.length && (
        <p className="ask-empty muted">
          {L(
            'Hozircha xato yo‘q. Mavzu ichidagi testni ishlang — xato qilgan savollaringiz shu yerga tushadi.',
            'No mistakes yet. Take the test inside a topic — questions you get wrong will appear here.',
            'Ошибок пока нет. Пройдите тест в теме — вопросы с ошибками появятся здесь.',
            'lesson.no-mistakes-yet-take.empty',
          )}
        </p>
      )}
      {view && !!view.topics.length && !live && (
        <div className="mx-summary">
          <ul className="mx-topics">
            {view.topics.map((t) => (
              <li key={t.t}>
                <a href={'#lesson/' + t.t}>
                  {L('{topic}-mavzu', 'Topic {topic}', 'Тема {topic}', 'lesson.topic.label', {
                    topic: t.topic,
                  })}
                  : {t.title}
                </a>
                <span>
                  {L(
                    '{count} ta xato',
                    'Mistakes: {count}',
                    'Ошибок: {count}',
                    'lesson.mistakes.text',
                    { count: t.n },
                  )}
                </span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="resume-go"
            disabled={busy}
            onClick={() => void act({ op: 'start' })}
          >
            {s?.done
              ? L('Yana mashq qilish', 'Practise again', 'Ещё раз', 'lesson.practise-again.button')
              : L(
                  'Mashqni boshlash',
                  'Start practice',
                  'Начать тренировку',
                  'lesson.start-practice.button',
                )}{' '}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}
      {s && (
        <div className="mx-session" data-testid="practice">
          <p className="mx-progress" aria-live="polite">
            {s.done
              ? L(
                  'Mashq yakunlandi: {right} / {total} to‘g‘ri. Ball berilmaydi — bu faqat mashq.',
                  'Practice finished: {right} / {total} correct. No points — this is only practice.',
                  'Тренировка завершена: верно {right} / {total}. Баллы не начисляются — это только тренировка.',
                  'lesson.practice-finished-correct-no.text',
                  { right: s.right, total: s.total },
                )
              : L(
                  '{answered} / {total} savol',
                  'Question {answered} / {total}',
                  'Вопрос {answered} / {total}',
                  'lesson.question.text',
                  { answered, total: s.total },
                )}
          </p>
          <ol className="mx-list">
            {s.items.map((it) => (
              <Question
                key={it.i}
                item={it}
                busy={busy || !!s.done}
                onPick={(ai) => void act({ op: 'pick', sid: s.id, i: it.i, ai })}
              />
            ))}
          </ol>
          {s.done && (
            <a className="resume-go" href="#home">
              {L('Bosh sahifaga', 'Back to home', 'На главную', 'lesson.back-home.label')}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

function Question({
  item,
  busy,
  onPick,
}: {
  item: PracticeItem;
  busy: boolean;
  onPick: (ai: number) => void;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const answered = item.pick !== undefined;
  if (item.gone)
    return (
      <li className="mx-q is-gone">
        <p className="muted">
          {L(
            '{topic}-mavzu: bu savol o‘zgartirilgan.',
            'Topic {topic}: this question has changed.',
            'Тема {topic}: вопрос изменён.',
            'lesson.topic-this-question-has.text',
            { topic: item.topic },
          )}{' '}
          {!answered && (
            <button type="button" className="mx-link" disabled={busy} onClick={() => onPick(0)}>
              {L('O‘tkazib yuborish', 'Skip', 'Пропустить', 'lesson.skip.button')}
            </button>
          )}
        </p>
      </li>
    );
  return (
    <li className={'mx-q' + (answered ? (item.ok ? ' is-ok' : ' is-no') : '')}>
      <p className="mx-topic">
        {L('{topic}-mavzu', 'Topic {topic}', 'Тема {topic}', 'lesson.topic.text', {
          topic: item.topic,
        })}{' '}
        · {item.title}
      </p>
      <p className="mx-text">{item.q}</p>
      <div
        className="mx-opts"
        role="group"
        aria-label={L(
          'Javob variantlari',
          'Answer options',
          'Варианты ответа',
          'lesson.answer-options.aria',
        )}
      >
        {item.a.map((a, ai) => {
          const mark = !answered
            ? ''
            : ai === item.c
              ? ' is-right'
              : ai === item.pick
                ? ' is-wrong'
                : '';
          return (
            <button
              key={ai}
              type="button"
              className={'mx-opt' + mark}
              disabled={busy || answered}
              aria-pressed={answered ? ai === item.pick : undefined}
              onClick={() => onPick(ai)}
            >
              <span className="mx-key">{'ABCD'[ai] || ai + 1})</span> {a}
            </button>
          );
        })}
      </div>
      {answered && (
        <p className={'mx-fb ' + (item.ok ? 'is-ok' : 'is-no')} role="status">
          {item.ok ? (
            <CheckCircle2 size={17} aria-hidden="true" />
          ) : (
            <XCircle size={17} aria-hidden="true" />
          )}
          <span>
            <b>
              {item.ok
                ? L('To‘g‘ri.', 'Correct.', 'Верно.', 'lesson.correct.text')
                : L('Noto‘g‘ri.', 'Wrong.', 'Неверно.', 'lesson.wrong.text')}
            </b>{' '}
            {item.e}
          </span>
        </p>
      )}
    </li>
  );
}
