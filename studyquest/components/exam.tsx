'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import qrcode from 'qrcode-generator';
import { useApp } from './provider';
import { Button } from './ui/button';
import { dueText, tr } from '@/lib/points';
import { dayDot } from '@/lib/passport';
import type { ExamCert, ExamItem, ExamView } from '@/lib/exam';
import { outage, responseError, type RequestError } from '@/lib/outcome';
import { SaveStatus } from './save-status';
import type { Vars } from '@/lib/cms/runtime';

/* 🎯 Yakuniy testga tayyorgarlik — kurs ichidagi bo'lim (#course/<id>/exam). Server — lib/server/exam.ts.
   08 dan bo'lim tizimga kirgan hamma uchun bepul (mehmon nimalar borligini ko'radi va «Kirish» ni bosadi).
   Mavzu bo'yicha mashq, aralash mashq, xatolar ustida ishlash (har javobdan keyin tekshiriladi), vaqtli yakuniy
   sinov (oxirida tekshiriladi; javoblar qurilmada va serverda saqlanadi, qayta kirilsa vaqt qaytadan
   boshlanmaydi) va o'tganlarga QR-kodli sertifikat (#sertifikat/<id>). */

type Session =
  | { kind: 'practice'; mode: string; title: string; items: ExamItem[] }
  | {
      kind: 'final';
      run: string;
      end: number;
      items: ExamItem[];
      /** serverda saqlangan javoblar (boshqa qurilmadan yoki uzilishdan keyin) */
      ans?: Record<string, number>;
    };
type Result = {
  score: number;
  total: number;
  pct: number;
  passed: boolean;
  cert?: string;
  /** o'tdi, lekin savollar to'plami to'liq emas — sertifikat berilmadi */
  partial?: boolean;
  /** vaqt tugagach yuborildi — serverda vaqtida saqlangan javoblar hisoblandi */
  late?: boolean;
  /** faqat imtihon uchun savollarda to'g'ri javob (correct) berilmaydi */
  review: { id: string; choice: number | null; ok?: boolean; correct?: number }[];
};

async function post<T>(request: (u: string, i?: RequestInit) => Promise<Response>, input: unknown) {
  const r = await request('/api/exam', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: 'me', input }),
  });
  // xatoda HTTP holati va server kodi saqlanadi (uzilish / allaqachon topshirilgan — lib/outcome.ts)
  if (!r.ok) throw await responseError(r, 'Xatolik');
  return (await r.json().catch(() => ({}))) as T;
}
const LETTER = 'ABCDEF';
const ANS_KEY = (run: string) => 'sq-exam-' + run;

export function ExamPrep({ courseId }: { courseId: string }) {
  const { lang, request, toast, data, setLogin } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [view, setView] = useState<ExamView | null>(null);
  const [error, setError] = useState('');
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const uid = data?.user?.id;
  const load = useCallback(async () => {
    try {
      const r = await request('/api/exam'),
        v = await r.json();
      if (!r.ok) throw new Error(v.error);
      setView(v);
      setError('');
      // tugallanmagan yakuniy sinov — davom ettiriladi
      if (v.open?.items?.length)
        setSession(
          (s) =>
            s || {
              kind: 'final',
              run: v.open.id,
              end: v.open.end,
              items: v.open.items,
              ans: v.open.ans,
            },
        );
    } catch (e) {
      setError((e as Error).message);
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load, uid]);
  async function start(mode: 'topic' | 'mix' | 'mistakes' | 'final', topic?: string, title = '') {
    if (
      mode === 'final' &&
      !window.confirm(
        L(
          'Yakuniy sinov boshlansinmi? {count} ta savol, {minutes} daqiqa. Vaqt tugasa, javoblar o‘zi topshiriladi.',
          'Start the final exam? {count} questions, {minutes} minutes. Answers are submitted when time runs out.',
          'Начать итоговый тест? {count} вопросов, {minutes} минут. По окончании времени ответы отправятся сами.',
          'exam.start-final-exam-questions.message',
          { count: view?.final.count, minutes: view?.final.minutes },
        ),
      )
    )
      return;
    setBusy(true);
    try {
      const r = await post<{
        mode: string;
        run?: string;
        end?: number;
        items: ExamItem[];
        ans?: Record<string, number>;
      }>(request, {
        op: 'start',
        mode,
        ...(topic ? { topic } : {}),
      });
      setSession(
        mode === 'final'
          ? { kind: 'final', run: r.run!, end: r.end!, items: r.items, ans: r.ans }
          : { kind: 'practice', mode, title, items: r.items },
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const close = () => {
    setSession(null);
    void load();
  };

  if (error) return <p className="error-state">{error}</p>;
  if (!view) return <div className="skeleton" style={{ height: 260 }} />;
  if (session?.kind === 'practice')
    return <Practice session={session} onClose={close} onRetry={() => void start('mistakes')} />;
  if (session?.kind === 'final') return <Final session={session} onClose={close} />;

  const seen = view.topics.reduce((n, t) => n + t.seen, 0);
  const right = view.topics.reduce((n, t) => n + t.right, 0);
  const best = view.runs.reduce((m, r) => Math.max(m, r.pct), 0);
  const cert = view.runs.find((r) => r.cert && !r.off);
  const head = (
    <header className="ex-hero">
      <div>
        <span className="eyebrow">
          🎯{' '}
          {L('IMTIHONGA TAYYORGARLIK', 'EXAM PREP', 'ПОДГОТОВКА К ЭКЗАМЕНУ', 'exam.exam-prep.text')}
        </span>
        <h2>
          {L(
            'Yakuniy testga tayyorgarlik',
            'Final exam preparation',
            'Подготовка к итоговому тесту',
            'exam.final-exam-preparation.title',
          )}
        </h2>
        <p>
          {L(
            '15 mavzu bo‘yicha {total} ta test, xatolar tahlili va yakuniy sinov. {pass} % va undan ko‘p to‘plaganlarga QR-kodli sertifikat beriladi.',
            '{total} questions on 15 topics, mistake review and a final exam. Score {pass}% or more to get a certificate with a QR code.',
            '{total} вопросов по 15 темам, разбор ошибок и итоговый тест. Набравшим {pass}% и больше — сертификат с QR-кодом.',
            'exam.questions-on-15-topics.text',
            { total: view.total || 450, pass: view.final.pass },
          )}
        </p>
      </div>
      <span className="ex-hero-art" aria-hidden="true">
        🎯
      </span>
    </header>
  );

  if (!view.access)
    return (
      <section
        className="ex-page"
        aria-label={L('Yakuniy test', 'Final exam', 'Итоговый тест', 'exam.final-exam.aria')}
      >
        {head}
        <div className="panel ex-locked">
          <ul className="ex-perks">
            <li>
              📚{' '}
              <b>{L('450 ta test', '450 questions', '450 вопросов', 'exam.450-questions.text')}</b>
              <small>
                {L(
                  'Har mavzudan 30 tadan — mavzu bo‘yicha yoki aralash ishlaysiz',
                  '30 per topic — practise by topic or mixed',
                  'По 30 на тему — по темам или вперемешку',
                  'exam.30-per-topic-practise.text',
                )}
              </small>
            </li>
            <li>
              🔁{' '}
              <b>
                {L(
                  'Xatolar tahlili',
                  'Mistake review',
                  'Разбор ошибок',
                  'exam.mistake-review.text',
                )}
              </b>
              <small>
                {L(
                  'Har javobdan keyin to‘g‘risi ko‘rsatiladi, xatolaringiz alohida yig‘iladi',
                  'Each answer is checked at once; your mistakes are collected for practice',
                  'Правильный ответ сразу; ошибки собираются для повторения',
                  'exam.each-answer-checked-at.text',
                )}
              </small>
            </li>
            <li>
              🏁{' '}
              <b>
                {L('Yakuniy sinov', 'Final exam', 'Итоговый тест', 'exam.final-exam.text')} ·{' '}
                {view.final.count || 45}{' '}
                {L('savol', 'questions', 'вопросов', 'exam.questions.text')} · {view.final.minutes}{' '}
                {L('daqiqa', 'min', 'мин', 'exam.min.text')}
              </b>
              <small>
                {L(
                  'Har mavzudan savollar — haqiqiy imtihondagidek',
                  'Questions from every topic — like the real exam',
                  'Вопросы по всем темам — как на настоящем экзамене',
                  'exam.questions-from-every-topic.text',
                )}
              </small>
            </li>
            <li>
              🎓 <b>{L('Sertifikat', 'Certificate', 'Сертификат', 'exam.certificate.text')}</b>
              <small>
                {L(
                  '{pass} % va undan ko‘p to‘plaganlarga — QR-kod bilan tekshiriladi',
                  'For {pass}% or more — verifiable by QR code',
                  'За {pass}% и больше — проверяется по QR-коду',
                  'exam.for-more-verifiable-by.text',
                  { pass: view.final.pass },
                )}
              </small>
            </li>
          </ul>
          {view.total || view.final.count ? (
            <div className="ex-free">
              <p>
                🆓{' '}
                {L(
                  'Bo‘lim hamma uchun bepul — boshlash uchun tizimga kiring.',
                  'The section is free for everyone — sign in to start.',
                  'Раздел бесплатный для всех — войдите, чтобы начать.',
                  'exam.section-free-for-everyone.text',
                )}
              </p>
              <Button onClick={() => setLogin(true)}>
                {L('Kirish', 'Sign in', 'Войти', 'exam.sign-in.button')}
              </Button>
            </div>
          ) : (
            <p className="ex-soon">
              ⏳{' '}
              {L(
                'Testlar tez orada yuklanadi.',
                'Questions are coming soon.',
                'Вопросы скоро появятся.',
                'exam.questions-coming-soon.text',
              )}
            </p>
          )}
        </div>
        <TopicList view={view} />
      </section>
    );

  return (
    <section
      className="ex-page"
      aria-label={L('Yakuniy test', 'Final exam', 'Итоговый тест', 'exam.final-exam-2.aria')}
    >
      {head}
      {!view.total && !view.final.count ? (
        <div className="panel ex-soon-box">
          <span aria-hidden="true">⏳</span>
          <p>
            {view.staff
              ? L(
                  'Savollar hali yuklanmagan. Yuklash: Sayt boshqaruvi → 🎯 Yakuniy test savollari.',
                  'No questions yet. Upload them in Site manager → 🎯 Final exam questions.',
                  'Вопросов пока нет. Загрузка: Управление сайтом → 🎯 Вопросы итогового теста.',
                  'exam.no-questions-yet-upload.text',
                )
              : L(
                  'Testlar tez orada yuklanadi — bo‘lim hamma uchun bepul, kutib turing.',
                  'Questions are coming soon — the section is free for everyone.',
                  'Вопросы скоро появятся — раздел бесплатный для всех.',
                  'exam.questions-coming-soon-section.text',
                )}
          </p>
        </div>
      ) : (
        <>
          <ul className="mk-tiles ex-tiles">
            <li className="is-violet">
              <small>
                {L(
                  'Ishlangan savollar',
                  'Questions done',
                  'Решено вопросов',
                  'exam.questions-done.text',
                )}
              </small>
              <b>
                {seen}/{view.total}
              </b>
            </li>
            <li className="is-green">
              <small>{L('To‘g‘ri javoblar', 'Correct', 'Верно', 'exam.correct.text')}</small>
              <b>{seen ? Math.round((right / seen) * 100) : 0} %</b>
            </li>
            <li className="is-amber">
              <small>{L('Xatolarim', 'My mistakes', 'Мои ошибки', 'exam.my-mistakes.text')}</small>
              <b>{view.mistakes}</b>
            </li>
            <li className="is-blue">
              <small>
                {L(
                  'Yakuniy sinovda eng yaxshi',
                  'Best final score',
                  'Лучший итог',
                  'exam.best-final-score.text',
                )}
              </small>
              <b>{view.runs.length ? best + ' %' : '—'}</b>
            </li>
          </ul>
          <div className="ex-actions">
            <button
              type="button"
              className="ex-action is-final"
              disabled={busy}
              onClick={() => void start('final')}
            >
              <span aria-hidden="true">🏁</span>
              <b>{L('Yakuniy sinov', 'Final exam', 'Итоговый тест', 'exam.final-exam.button')}</b>
              <small>
                {view.final.count} {L('savol', 'questions', 'вопросов', 'exam.questions-2.text')} ·{' '}
                {view.final.minutes} {L('daqiqa', 'min', 'мин', 'exam.min-2.text')} ·{' '}
                {view.final.pass} % —{' '}
                {L('sertifikat', 'certificate', 'сертификат', 'exam.certificate-2.text')}
              </small>
            </button>
            <button
              type="button"
              className="ex-action"
              disabled={busy}
              onClick={() =>
                void start(
                  'mix',
                  undefined,
                  L(
                    'Aralash mashq',
                    'Mixed practice',
                    'Смешанная практика',
                    'exam.mixed-practice.text',
                  ),
                )
              }
            >
              <span aria-hidden="true">🔀</span>
              <b>
                {L(
                  'Aralash mashq',
                  'Mixed practice',
                  'Смешанная практика',
                  'exam.mixed-practice.button',
                )}
              </b>
              <small>
                {L(
                  'Barcha mavzulardan 30 ta savol',
                  '30 questions from all topics',
                  '30 вопросов по всем темам',
                  'exam.30-questions-from-all.text',
                )}
              </small>
            </button>
            <button
              type="button"
              className="ex-action"
              disabled={busy || !view.mistakes}
              onClick={() =>
                void start(
                  'mistakes',
                  undefined,
                  L('Xatolarim', 'My mistakes', 'Мои ошибки', 'exam.my-mistakes-2.text'),
                )
              }
            >
              <span aria-hidden="true">🔁</span>
              <b>
                {L(
                  'Xatolar ustida ishlash',
                  'Work on mistakes',
                  'Работа над ошибками',
                  'exam.work-on-mistakes.button',
                )}
              </b>
              <small>
                {view.mistakes
                  ? L(
                      '{mistakes} ta savol',
                      '{mistakes} questions',
                      '{mistakes} вопросов',
                      'exam.questions-3.text',
                      { mistakes: view.mistakes },
                    )
                  : L(
                      'Hozircha xato yo‘q',
                      'No mistakes yet',
                      'Ошибок пока нет',
                      'exam.no-mistakes-yet.text',
                    )}
              </small>
            </button>
          </div>
          {!view.final.ready && view.final.count > 0 && (
            <p className="muted ex-partial">
              {L(
                'Yakuniy sinov savollari hali to‘liq yuklanmagan. Sinovni ishlab ko‘rish mumkin, sertifikat esa savollar to‘liq bo‘lgach beriladi.',
                'The final exam questions are not complete yet. You can take the exam, but certificates are issued only once the set is complete.',
                'Вопросы итогового теста загружены не полностью. Тест можно пройти, но сертификат выдаётся, когда набор будет полным.',
                'exam.final-not-ready.text',
              )}
            </p>
          )}
          {cert?.cert && (
            <a className="ex-cert-link" href={'#sertifikat/' + cert.cert}>
              🎓{' '}
              {L('Sertifikatingiz', 'Your certificate', 'Ваш сертификат', 'exam.certificate.label')}{' '}
              · {cert.pct} % →
            </a>
          )}
        </>
      )}
      <TopicList
        view={view}
        onPractice={(id, title) => void start('topic', id, title)}
        busy={busy}
      />
      {!!view.runs.length && (
        <section className="panel ex-runs" aria-labelledby="ex-runs-h">
          <h3 id="ex-runs-h">
            🏁{' '}
            {L(
              'Yakuniy sinovlarim',
              'My final exams',
              'Мои итоговые тесты',
              'exam.my-final-exams.title',
            )}
          </h3>
          <ul>
            {view.runs.map((r) => (
              <li key={r.id} className={r.passed ? 'is-pass' : ''}>
                <span>{dueText(r.at, lang).date}</span>
                <b>
                  {r.score}/{r.total} · {r.pct} %
                </b>
                {r.cert ? (
                  <a href={'#sertifikat/' + r.cert}>
                    {r.off
                      ? L(
                          'Sertifikat bekor qilingan',
                          'Certificate revoked',
                          'Сертификат аннулирован',
                          'exam.run-certificate-revoked.label',
                        )
                      : '🎓 ' +
                        L('Sertifikat', 'Certificate', 'Сертификат', 'exam.certificate-2.label')}
                  </a>
                ) : (
                  <small>
                    {r.passed
                      ? '✅'
                      : L('o‘tmadi', 'not passed', 'не сдан', 'exam.not-passed.text')}
                  </small>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="muted ex-course-note" data-course={courseId}>
        {L(
          'Savollar mavzular bo‘yicha: natijangiz har javobdan keyin saqlanadi.',
          'Questions are grouped by topic; your progress is saved after every answer.',
          'Вопросы сгруппированы по темам; прогресс сохраняется после каждого ответа.',
          'exam.questions-grouped-by-topic.text',
        )}
      </p>
    </section>
  );
}

/** Mavzular ro'yxati: savollar soni va (ochiq bo'lsa) natija — xatolar tahlili. */
function TopicList({
  view,
  onPractice,
  busy,
}: {
  view: ExamView;
  onPractice?: (id: string, title: string) => void;
  busy?: boolean;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  return (
    <section className="panel ex-topics" aria-labelledby="ex-topics-h">
      <h3 id="ex-topics-h">
        📊 {L('Mavzular bo‘yicha', 'By topic', 'По темам', 'exam.by-topic.title')}
      </h3>
      <ol>
        {view.topics.map((t) => {
          const pct = t.seen ? Math.round((t.right / t.seen) * 100) : 0;
          return (
            <li key={t.id}>
              <span className="ex-topic-n">{t.n}</span>
              <span className="ex-topic-main">
                <b>{t.title}</b>
                <small>
                  {L(
                    '{count} ta savol',
                    '{count} questions',
                    '{count} вопросов',
                    'exam.questions-4.text',
                    { count: t.count },
                  )}
                  {view.access && t.seen
                    ? ' · ' +
                      L(
                        'ishlangan {seen}, to‘g‘ri {pct} %, xato {wrong}',
                        'done {seen}, correct {pct}%, wrong {wrong}',
                        'решено {seen}, верно {pct}%, ошибок {wrong}',
                        'exam.done-correct-wrong.text',
                        { seen: t.seen, pct, wrong: t.wrong },
                      )
                    : ''}
                </small>
                {view.access && (
                  <span className="ex-bar" aria-hidden="true">
                    <i style={{ width: (t.count ? (t.right / t.count) * 100 : 0) + '%' }} />
                    <i
                      className="is-bad"
                      style={{ width: (t.count ? (t.wrong / t.count) * 100 : 0) + '%' }}
                    />
                  </span>
                )}
              </span>
              {onPractice && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || !t.count}
                  onClick={() => onPractice(t.id, t.n + '. ' + t.title)}
                >
                  {L('Mashq', 'Practise', 'Практика', 'exam.practise.button')}
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Mashq: bitta-bittadan, javob darhol tekshiriladi. */
function Practice({
  session,
  onClose,
  onRetry,
}: {
  session: Extract<Session, { kind: 'practice' }>;
  onClose: () => void;
  onRetry: () => void;
}) {
  const { lang, request, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState<number | null>(null);
  const [wrong, setWrong] = useState<ExamItem[]>([]);
  const [score, setScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const items = session.items;
  const item = items[i];
  const done = i >= items.length;
  async function choose(c: number) {
    if (picked !== null || busy) return;
    setBusy(true);
    setPicked(c);
    try {
      const r = await post<{ ok: boolean; correct: number }>(request, {
        op: 'answer',
        id: item.id,
        choice: c,
      });
      setCorrect(r.correct);
      if (r.ok) setScore((n) => n + 1);
      else setWrong((w) => [...w, item]);
    } catch (e) {
      toast((e as Error).message);
      setPicked(null);
    } finally {
      setBusy(false);
    }
  }
  const next = () => {
    setI((n) => n + 1);
    setPicked(null);
    setCorrect(null);
  };
  if (done)
    return (
      <section className="panel ex-done" aria-live="polite">
        <span className="ex-done-icon" aria-hidden="true">
          {score === items.length ? '🏆' : score / items.length >= 0.6 ? '👏' : '💪'}
        </span>
        <h2>
          {score}/{items.length} · {Math.round((score / items.length) * 100)} %
        </h2>
        <p className="muted">{session.title}</p>
        {!!wrong.length && (
          <div className="ex-wrong">
            <b>
              🔁{' '}
              {L(
                'Xato qilgan savollaringiz',
                'Questions you missed',
                'Вопросы с ошибками',
                'exam.questions-missed.text',
              )}
            </b>
            <ol>
              {wrong.map((w) => (
                <li key={w.id}>{w.q}</li>
              ))}
            </ol>
          </div>
        )}
        <div className="ex-row">
          {!!wrong.length && (
            <Button onClick={onRetry}>
              🔁{' '}
              {L(
                'Xatolarni qayta ishlash',
                'Retry mistakes',
                'Повторить ошибки',
                'exam.retry-mistakes.button',
              )}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {L('Bo‘limga qaytish', 'Back', 'Назад', 'exam.back.button')}
          </Button>
        </div>
      </section>
    );
  return (
    <section className="panel ex-run" aria-label={session.title}>
      <header className="ex-run-head">
        <button type="button" className="ex-back" onClick={onClose}>
          ← {L('Chiqish', 'Exit', 'Выйти', 'exam.exit.button')}
        </button>
        <b>{session.title}</b>
        <span>
          {i + 1}/{items.length} · ✅ {score}
        </span>
      </header>
      <div className="ex-progress" aria-hidden="true">
        <i style={{ width: ((i + (picked !== null ? 1 : 0)) / items.length) * 100 + '%' }} />
      </div>
      <Question
        item={item}
        picked={picked}
        correct={correct}
        onPick={(c) => void choose(c)}
        number={i + 1}
      />
      {correct !== null && (
        <div className={'ex-feedback ' + (picked === correct ? 'is-ok' : 'is-bad')} role="status">
          {picked === correct
            ? '✅ ' + L('To‘g‘ri!', 'Correct!', 'Верно!', 'exam.correct-2.text')
            : '❌ ' +
              L('To‘g‘ri javob', 'Correct answer', 'Правильный ответ', 'exam.correct-answer.text') +
              ': ' +
              LETTER[correct] +
              ') ' +
              item.o[correct]}
          <Button size="sm" onClick={next}>
            {i + 1 < items.length
              ? L('Keyingi →', 'Next →', 'Далее →', 'exam.next.button')
              : L('Natija', 'Result', 'Результат', 'exam.result.button')}
          </Button>
        </div>
      )}
    </section>
  );
}

function Question({
  item,
  picked,
  correct,
  onPick,
  number,
}: {
  item: ExamItem;
  picked: number | null;
  correct: number | null;
  onPick: (c: number) => void;
  number: number;
}) {
  return (
    <fieldset className="ex-q">
      <legend>
        <span className="ex-q-n">{number}</span> {item.q}
      </legend>
      <div className="ex-opts">
        {item.o.map((o, c) => {
          const state =
            correct === null
              ? picked === c
                ? ' is-picked'
                : ''
              : c === correct
                ? ' is-right'
                : picked === c
                  ? ' is-wrong'
                  : '';
          return (
            <button
              key={c}
              type="button"
              className={'ex-opt' + state}
              aria-pressed={picked === c}
              disabled={correct !== null}
              onClick={() => onPick(c)}
            >
              <span className="ex-opt-l">{LETTER[c]}</span>
              <span>{o}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Yakuniy sinov: hamma savol bir sahifada, vaqt hisoblagichi, oxirida topshiriladi. */
function Final({
  session,
  onClose,
}: {
  session: Extract<Session, { kind: 'final' }>;
  onClose: () => void;
}) {
  const { lang, request, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  // 💾 javoblar qurilmada (localStorage — oyna yopilsa ham qoladi; eski sessionStorage nusxasi ham o'qiladi)
  // va serverda (boshqa qurilmadan kirilsa yoki qurilma xotirasi tozalansa ham tiklanadi; qurilmadagisi yangiroq)
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    for (const st of [() => localStorage, () => sessionStorage])
      try {
        const raw = st().getItem(ANS_KEY(session.run));
        if (raw) return { ...session.ans, ...JSON.parse(raw) };
      } catch {}
    return { ...session.ans };
  });
  const [stored, setStored] = useState<boolean | null>(null);
  const [server, setServer] = useState<boolean | null>(null);
  const dirty = useRef(false);
  const [unsent, setUnsent] = useState(false);
  const [left, setLeft] = useState(() => Math.max(0, session.end - Date.now()));
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const sent = useRef(false);
  const forget = () => {
    for (const st of [() => localStorage, () => sessionStorage])
      try {
        st().removeItem(ANS_KEY(session.run));
      } catch {}
  };
  const submit = useCallback(
    async (auto = false) => {
      if (sent.current) return;
      sent.current = true;
      setBusy(true);
      try {
        const r = await post<Result>(request, { op: 'finish', run: session.run, answers });
        setResult(r);
        setUnsent(false);
        forget();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (auto)
          toast(
            L(
              '⏰ Vaqt tugadi — javoblar topshirildi.',
              '⏰ Time is up — answers submitted.',
              '⏰ Время вышло — ответы отправлены.',
              'exam.time-up-answers-submitted.message',
            ),
          );
      } catch (e) {
        if (outage(e)) {
          // server javob bermadi: javoblar qurilmada qoladi; vaqt tugagan bo'lsa har soniyada qayta urinilmaydi —
          // talaba «Qayta yuborish» ni bosadi (server bir sinovni ikki marta qabul qilmaydi)
          setUnsent(true);
          sent.current = auto;
          return;
        }
        if ((e as RequestError).code === 'ALREADY_SUBMITTED') {
          // oldingi yuborish yetib borgan, javobi yo'lda yo'qolgan — natija bo'limda
          forget();
          toast(
            L(
              '✅ Javoblaringiz avval qabul qilingan.',
              '✅ Your answers were already accepted.',
              '✅ Ваши ответы уже приняты.',
              'exam.answers-were-already-accepted.message',
            ),
          );
          onClose();
          return;
        }
        sent.current = false;
        toast((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [answers, request, session.run],
  );
  // javob tanlangach 1,2 soniyadan keyin serverga ham saqlanadi (har bosishda emas); uzilishda — qurilmada qoladi
  useEffect(() => {
    if (result || !dirty.current) return;
    const t = setTimeout(async () => {
      try {
        await post(request, { op: 'save', run: session.run, answers });
        setServer(true);
      } catch {
        setServer(false);
      }
    }, 1200);
    return () => clearTimeout(t);
  }, [answers, request, result, session.run]);
  useEffect(() => {
    if (result) return;
    const t = setInterval(() => {
      const l = Math.max(0, session.end - Date.now());
      setLeft(l);
      if (l <= 0) void submit(true);
    }, 1000);
    return () => clearInterval(t);
  }, [result, session.end, submit]);
  const pick = (id: string, c: number) => {
    const next = { ...answers, [id]: c };
    dirty.current = true;
    setServer(null);
    setAnswers(next);
    try {
      localStorage.setItem(ANS_KEY(session.run), JSON.stringify(next));
      setStored(true);
    } catch {
      setStored(false);
    }
  };
  const count = Object.keys(answers).length;
  const byId = useMemo(() => new Map(session.items.map((x) => [x.id, x])), [session.items]);
  if (result) {
    const wrong = result.review.filter((r) => !(r.ok ?? r.choice === r.correct));
    return (
      <section
        className={'panel ex-done ' + (result.passed ? 'is-pass' : 'is-fail')}
        aria-live="polite"
      >
        <span className="ex-done-icon" aria-hidden="true">
          {result.passed ? '🎓' : '💪'}
        </span>
        <h2>
          {result.score}/{result.total} · {result.pct} %
        </h2>
        <p>
          {result.partial
            ? L(
                'Yakuniy sinovdan o‘tdingiz. Savollar to‘plami hali to‘liq emas, shuning uchun sertifikat berilmadi.',
                'You passed the final exam. The question set is not complete yet, so no certificate was issued.',
                'Вы сдали итоговый тест. Набор вопросов ещё не полный, поэтому сертификат не выдан.',
                'exam.passed-without-certificate.text',
              )
            : result.passed
              ? L(
                  'Tabriklaymiz! Siz yakuniy sinovdan o‘tdingiz va sertifikat oldingiz.',
                  'Congratulations! You passed the final exam and earned a certificate.',
                  'Поздравляем! Вы сдали итоговый тест и получили сертификат.',
                  'exam.congratulations-passed-final-exam.text',
                )
              : L(
                  'Bu safar yetmadi — xatolaringiz ustida ishlab, yana urinib ko‘ring.',
                  'Not this time — work on your mistakes and try again.',
                  'В этот раз не хватило — поработайте над ошибками и попробуйте снова.',
                  'exam.not-this-time-work.text',
                )}
        </p>
        {result.late && (
          <p className="muted ex-late">
            ⏰{' '}
            {L(
              'Javoblar vaqt tugaganidan keyin yetib keldi — serverda vaqtida saqlangan javoblaringiz hisoblandi.',
              'Your answers arrived after the time limit — the answers saved on the server in time were graded.',
              'Ответы пришли после окончания времени — засчитаны ответы, сохранённые на сервере вовремя.',
              'exam.answers-arrived-after-time.text',
            )}
          </p>
        )}
        <div className="ex-row">
          {result.cert && (
            <Button onClick={() => (location.hash = 'sertifikat/' + result.cert)}>
              🎓{' '}
              {L(
                'Sertifikatni ko‘rish',
                'View the certificate',
                'Открыть сертификат',
                'exam.view-certificate.button',
              )}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {L('Bo‘limga qaytish', 'Back', 'Назад', 'exam.back-2.button')}
          </Button>
        </div>
        {!!wrong.length && (
          <div className="ex-wrong">
            <b>
              🔁{' '}
              {L(
                'Xatolar tahlili',
                'Mistake review',
                'Разбор ошибок',
                'exam.mistake-review-2.text',
              )}
            </b>
            <ol>
              {wrong.map((w) => {
                const q = byId.get(w.id);
                if (!q) return null;
                return (
                  <li key={w.id}>
                    <p>{q.q}</p>
                    {w.choice !== null && (
                      <small className="is-bad">
                        ❌ {LETTER[w.choice]}) {q.o[w.choice]}
                      </small>
                    )}
                    {w.correct === undefined ? (
                      <small className="muted">
                        🔒{' '}
                        {L(
                          'Imtihon savoli — to‘g‘ri javobi ko‘rsatilmaydi. Mavzuni qayta o‘qing.',
                          'Exam question — its answer is not shown. Review the topic.',
                          'Экзаменационный вопрос — ответ не показывается. Повторите тему.',
                          'exam.exam-question-its-answer.text',
                        )}
                      </small>
                    ) : (
                      <small className="is-ok">
                        ✅ {LETTER[w.correct]}) {q.o[w.correct]}
                      </small>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </section>
    );
  }
  const mm = Math.floor(left / 60000),
    ss = Math.floor((left % 60000) / 1000);
  return (
    <section
      className="panel ex-run is-final"
      aria-label={L('Yakuniy sinov', 'Final exam', 'Итоговый тест', 'exam.final-exam-3.aria')}
    >
      <header className="ex-run-head is-sticky">
        <b>🏁 {L('Yakuniy sinov', 'Final exam', 'Итоговый тест', 'exam.final-exam-2.text')}</b>
        <span
          className={'ex-timer' + (left < 5 * 60000 ? ' is-low' : '')}
          role="timer"
          aria-live="off"
        >
          ⏱ {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
        </span>
        <span>
          {count}/{session.items.length}
        </span>
      </header>
      {session.items.map((it, n) => (
        <Question
          key={it.id}
          item={it}
          number={n + 1}
          picked={answers[it.id] ?? null}
          correct={null}
          onPick={(c) => pick(it.id, c)}
        />
      ))}
      <SaveStatus lang={lang} stored={stored} unsent={unsent} server={server} />
      <div className="ex-row ex-submit">
        <Button
          disabled={busy}
          onClick={() => {
            if (unsent) {
              sent.current = false;
              void submit();
              return;
            }
            if (
              count < session.items.length &&
              !window.confirm(
                L(
                  '{count} ta savolga javob bermadingiz. Topshirasizmi?',
                  '{count} questions are unanswered. Submit anyway?',
                  'Без ответа: {count}. Отправить?',
                  'exam.questions-unanswered-submit-anyway.message',
                  { count: session.items.length - count },
                ),
              )
            )
              return;
            void submit();
          }}
        >
          ✅{' '}
          {unsent
            ? L('Qayta yuborish', 'Send again', 'Отправить снова', 'exam.send-again.button')
            : L('Topshirish', 'Submit', 'Отправить', 'exam.submit.button')}
        </Button>
      </div>
    </section>
  );
}

/* ---------- 🎓 sertifikat (#sertifikat/<id>) — hamma uchun ochiq, QR-kod shu sahifaga olib keladi ---------- */
function QR({ text, size = 120 }: { text: string; size?: number }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [text]);
  return (
    <span
      className="cert-qr"
      style={{ width: size, height: size }}
      role="img"
      aria-label="QR"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

/** 🎓 Sertifikat sahifasi. QR shu yerga olib keladi: begona odam faqat ism, kurs, sana va amaldagi holatni ko'radi.
    Bezakli nusxa va chop etish — egasi va administratorga; ball va guruh chop etilganiga faqat egasi tanlasa tushadi. */
export function CertificatePage({ id }: { id: string }) {
  const { lang, request, data } = useApp();
  const me = data?.user?.id;
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [cert, setCert] = useState<ExamCert | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [full, setFull] = useState(false);
  const load = useCallback(async () => {
    try {
      setError(null);
      const r = await request('/api/exam?cert=' + encodeURIComponent(id));
      if (!r.ok) throw await responseError(r);
      setCert((await r.json()) as ExamCert);
    } catch (e) {
      setCert(null);
      setError(e as RequestError);
    }
  }, [id, request]);
  // hisobdan chiqilsa ham, egasiga berilgan batafsil javob ekranda qolmaydi
  useEffect(() => {
    setCert(null);
    void load();
  }, [load, me]);
  const printable = !!cert?.own && !cert.off;
  useEffect(() => {
    if (!printable) return;
    document.body.classList.add('cert-printing');
    return () => document.body.classList.remove('cert-printing');
  }, [printable]);
  if (error)
    return error.status === 404 ? (
      <div className="panel soft-empty">
        <span>🔎</span>
        <p>
          {L(
            'Sertifikat topilmadi yoki o‘chirilgan.',
            'Certificate not found.',
            'Сертификат не найден.',
            'exam.certificate-not-found.empty',
          )}
        </p>
      </div>
    ) : (
      // aloqa uzilgani «sertifikat yo'q» degani emas
      <div className="panel soft-empty" role="alert">
        <span>📡</span>
        <p>
          {L(
            'Ma’lumot olinmadi. Sertifikat holati tekshirilmadi.',
            'Could not load. The certificate was not checked.',
            'Не удалось загрузить. Сертификат не проверен.',
            'exam.certificate-not-loaded.text',
          )}
        </p>
        <Button variant="outline" onClick={() => void load()}>
          {L('Qayta urinish', 'Try again', 'Повторить', 'exam.certificate-retry.button')}
        </Button>
      </div>
    );
  if (!cert) return <div className="skeleton" style={{ height: 420 }} />;
  const site = location.host;
  const url = location.origin + '/#sertifikat/' + cert.id;
  const date = dayDot(cert.at);
  return (
    <>
      <div className="cert-toolbar">
        {cert.off ? (
          <span className="cert-valid is-off" role="status">
            ⛔{' '}
            {L(
              'Sertifikat bekor qilingan',
              'Certificate has been revoked',
              'Сертификат аннулирован',
              'exam.certificate-revoked.text',
            )}{' '}
            · № {cert.id}
          </span>
        ) : (
          <span className="cert-valid" role="status">
            ✅{' '}
            {L(
              'Sertifikat haqiqiy',
              'Certificate is valid',
              'Сертификат действителен',
              'exam.certificate-valid.text',
            )}{' '}
            · № {cert.id}
          </span>
        )}
        {printable && (
          <span className="cert-tools">
            <label className="exa-check">
              <input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} />
              {L(
                'Ball va guruhni ham yozish',
                'Include the score and group',
                'Указать балл и группу',
                'exam.certificate-full.label',
              )}
            </label>
            <Button onClick={() => window.print()}>
              🖨 {L('Chop etish / PDF', 'Print / PDF', 'Печать / PDF', 'exam.print-pdf.button')}
            </Button>
          </span>
        )}
      </div>
      {printable && cert.own ? (
        <div className="cert-print-root">
          <article
            className="cert"
            aria-label={L('Sertifikat', 'Certificate', 'Сертификат', 'exam.certificate.aria')}
          >
            <div className="cert-frame">
              <p className="cert-site">{site}</p>
              <h1>{L('SERTIFIKAT', 'SERTIFIKAT', 'SERTIFIKAT', 'exam.cert-heading.title')}</h1>
              <p className="cert-lead">
                {L(
                  'Ushbu sertifikat',
                  'Ushbu sertifikat',
                  'Ushbu sertifikat',
                  'exam.cert-lead.text',
                )}
              </p>
              <p className="cert-name">{cert.name}</p>
              {full && cert.own.group && <p className="cert-group">{cert.own.group}</p>}
              <p className="cert-text">
                {L(
                  '«{course}» fanidan yakuniy testni muvaffaqiyatli topshirgani uchun berildi.',
                  '«{course}» fanidan yakuniy testni muvaffaqiyatli topshirgani uchun berildi.',
                  '«{course}» fanidan yakuniy testni muvaffaqiyatli topshirgani uchun berildi.',
                  'exam.cert-reason.text',
                  { course: cert.course },
                )}
              </p>
              {full && (
                <p className="cert-score">
                  {L('Natija:', 'Natija:', 'Natija:', 'exam.cert-result.label')}{' '}
                  <b>{cert.own.score}</b> / {cert.own.total} · <b>{cert.own.pct} %</b>
                </p>
              )}
              <footer className="cert-foot">
                <div>
                  <small>{L('Sana', 'Sana', 'Sana', 'exam.cert-date.label')}</small>
                  <b>{date}</b>
                </div>
                <div>
                  <small>
                    {L(
                      'Fan o‘qituvchisi',
                      'Fan o‘qituvchisi',
                      'Fan o‘qituvchisi',
                      'exam.cert-teacher.label',
                    )}
                  </small>
                  <b>{cert.own.teacher || '—'}</b>
                </div>
                <div className="cert-check">
                  <QR text={url} size={104} />
                  <small>№ {cert.id}</small>
                </div>
              </footer>
              <span className="cert-seal" aria-hidden="true">
                🎓
              </span>
            </div>
          </article>
        </div>
      ) : (
        <dl className={'panel cert-facts' + (cert.off ? ' is-off' : '')}>
          <div>
            <dt>{L('Ism', 'Name', 'Имя', 'exam.certificate-name.label')}</dt>
            <dd>{cert.name}</dd>
          </div>
          <div>
            <dt>{L('Kurs', 'Course', 'Курс', 'exam.certificate-course.label')}</dt>
            <dd>{cert.course}</dd>
          </div>
          <div>
            <dt>
              {L('Berilgan sana', 'Issued on', 'Дата выдачи', 'exam.certificate-issued.label')}
            </dt>
            <dd>{date}</dd>
          </div>
          <div>
            <dt>{L('Holati', 'Status', 'Состояние', 'exam.certificate-state.label')}</dt>
            <dd>
              {cert.off
                ? L(
                    'Bekor qilingan: {date}',
                    'Revoked on {date}',
                    'Аннулирован: {date}',
                    'exam.certificate-off-since.text',
                    { date: dayDot(cert.off) },
                  )
                : L('Amalda', 'Valid', 'Действует', 'exam.certificate-active.text')}
            </dd>
          </div>
          {cert.own?.why && (
            <div>
              <dt>
                {L(
                  'Sababi (faqat siz ko‘rasiz)',
                  'Reason (only you can see it)',
                  'Причина (видите только вы)',
                  'exam.certificate-why.label',
                )}
              </dt>
              <dd>{cert.own.why}</dd>
            </div>
          )}
        </dl>
      )}
      <p className="muted cert-note">
        {printable
          ? L(
              'QR-kodni skanerlagan odam ism, kurs, sana va sertifikat holatini ko‘radi. Ball va guruh ko‘rinmaydi.',
              'Anyone who scans the QR code sees the name, course, date and status. The score and group are not shown.',
              'По QR-коду видны имя, курс, дата и состояние. Балл и группа не показываются.',
              'exam.certificate-qr-shows.text',
            )
          : L(
              'Bu sahifa sertifikatning hozirgi holatini ko‘rsatadi.',
              'This page shows the current status of the certificate.',
              'Эта страница показывает текущее состояние сертификата.',
              'exam.certificate-check.text',
            )}
      </p>
    </>
  );
}
