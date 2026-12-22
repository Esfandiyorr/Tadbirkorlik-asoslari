'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Lock,
  MessageCircleQuestion,
  RotateCcw,
  Trophy,
  UserRoundCheck,
} from 'lucide-react';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import { Button } from './ui/button';
import { useLearnFeed } from './learn-feed';
import { outage, responseError } from '@/lib/outcome';
import {
  ASK_STATUS_LABEL,
  REPORT_LABEL,
  askKey,
  lessonHref,
  routeLabel,
  type AskSummary,
  type AskThread,
  type AskView,
} from '@/lib/lesson-questions';
import type { Vars } from '@/lib/cms/runtime';

/* 💬 08: «Savollar» (#savollar, #savollar/<ref>). Talaba — o'z savollari va javoblar; o'qituvchi — o'ziga kelgan
   savollar; administrator — hammasi. Ochilganda «ko'rildi» deb belgilanadi (xodim ochsa — «Ko'rib chiqilmoqda»).
   10: xodim murojaatni boshqasiga biriktiradi, qayta ochadi va ichki izoh yozadi (izoh talabaga yuborilmaydi).
   «Darsga qaytish» savol berilgan slaydni ochadi. Ruxsat serverda tekshiriladi: boshqaning savoli «topilmadi». */
type Req = (u: string, i?: RequestInit) => Promise<Response>;
async function act<T>(request: Req, body: unknown) {
  const r = await request('/api/lesson-questions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw await responseError(r, 'Amal bajarilmadi');
  return (await r.json()) as T;
}
const when = (t: number) =>
  new Date(t).toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
const place = (s: AskSummary) =>
  s.kind
    ? REPORT_LABEL[s.kind]
    : `${s.courseTitle} · ${s.topic}-mavzu${typeof s.slide === 'number' ? ` · ${s.slide + 1}-slayd` : ''}`;
/** Javob kutmoqda — serverdagi hisob bilan bir xil shart. */
const waits = (i: AskSummary) =>
  i.status !== 'closed' &&
  (i.status === 'sent' || i.unread > 0 || i.lastBy === 'student' || !!i.reopened);
function Chip({ s }: { s: AskSummary }) {
  return <span className={'ask-chip is-' + s.status}>{ASK_STATUS_LABEL[s.status]}</span>;
}

export function QuestionsPage({ sub }: { sub: string }) {
  const { request, data, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const duties = !!data?.user?.duties?.length;
  const [box, setBox] = useState<'staff' | 'mine'>('staff');
  const [view, setView] = useState<AskView | null>(null);
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await request('/api/lesson-questions' + (box === 'mine' ? '?box=mine' : ''));
      if (r.status === 404) {
        const v = await r.json().catch(() => ({}));
        if (v.code === 'MODULE_DISABLED') return setClosed(true);
      }
      if (!r.ok) throw await responseError(r, 'Savollar yuklanmadi');
      setView(await r.json());
      setError('');
    } catch (e) {
      setError(
        outage(e)
          ? L(
              'Internet yoki server javob bermadi — birozdan keyin «Qayta urinish»ni bosing.',
              'No answer from the internet or the server — press “Try again” a little later.',
              'Интернет или сервер не ответил — нажмите «Повторить» чуть позже.',
              'help.no-answer-from-internet.error',
            )
          : (e as Error).message,
      );
    }
  }, [request, box]);
  useEffect(() => {
    void load();
  }, [load, sub]);
  if (closed)
    return (
      <section className="panel feature-closed" role="status">
        <span aria-hidden="true">🔒</span>
        <h1>
          {L(
            'Bu bo‘lim hozircha yoqilmagan',
            'This section is not enabled yet',
            'Раздел пока не включён',
            'help.this-section-not-enabled.title',
          )}
        </h1>
      </section>
    );
  if (sub) return <Thread key={sub} refId={sub} onChange={load} />;
  return (
    <section className="ask-page" aria-labelledby="ask-page-h">
      <header className="ask-head">
        <MessageCircleQuestion size={22} aria-hidden="true" />
        <div>
          <h1 id="ask-page-h">
            {view?.staff
              ? L(
                  'Talabalar savollari',
                  'Student questions',
                  'Вопросы студентов',
                  'help.student-questions.title',
                )
              : L('Savollarim', 'My questions', 'Мои вопросы', 'help.my-questions.title')}
          </h1>
          <p className="muted">
            {view?.staff
              ? L(
                  'Darsdan kelgan savollar va muammo xabarlari. Javob talabaning «Bugun» sahifasida ko‘rinadi.',
                  'Questions and problem reports from lessons. The answer appears on the student’s “Today” page.',
                  'Вопросы и сообщения о проблемах из уроков. Ответ виден студенту на странице «Сегодня».',
                  'help.questions-problem-reports-from.text',
                )
              : L(
                  'Dars ichidagi «Savol berish» tugmasi bilan yuborgan savollaringiz va o‘qituvchi javoblari.',
                  'Questions you sent with “Ask a question” inside a lesson, and the teacher’s answers.',
                  'Вопросы, отправленные кнопкой «Задать вопрос» в уроке, и ответы преподавателя.',
                  'help.questions-sent-with-ask.text',
                )}
          </p>
        </div>
      </header>
      {error && (
        <div className="ask-note is-error" role="alert">
          {error}{' '}
          <Button size="sm" variant="outline" onClick={() => void load()}>
            {L('Qayta urinish', 'Try again', 'Повторить', 'help.try-again.button')}
          </Button>
        </div>
      )}
      {(duties || view?.both) && (
        <div
          className="ask-tabs"
          role="group"
          aria-label={L(
            'Qaysi murojaatlar',
            'Which requests',
            'Какие обращения',
            'help.which-requests.aria',
          )}
        >
          <button type="button" aria-pressed={box === 'staff'} onClick={() => setBox('staff')}>
            {L('Menga kelgan', 'Sent to me', 'Мне', 'help.sent-me.button')}
          </button>
          <button type="button" aria-pressed={box === 'mine'} onClick={() => setBox('mine')}>
            {L('O‘zim yuborgan', 'Sent by me', 'Мои', 'help.sent-by-me.button')}
          </button>
        </div>
      )}
      {!view && !error && (
        <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'help.loading.text')}</p>
      )}
      {view && <List key={String(view.staff)} view={view} />}
    </section>
  );
}

function List({ view }: { view: AskView }) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [only, setOnly] = useState(view.staff);
  const items = only ? view.items.filter(waits) : view.items;
  return (
    <>
      {view.staff && (
        <div
          className="ask-tabs"
          role="group"
          aria-label={L('Saralash', 'Filter', 'Фильтр', 'help.filter.aria')}
        >
          <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>
            {L(
              'Javob kutmoqda',
              'Waiting for an answer',
              'Ждут ответа',
              'help.waiting-for-answer.button',
            )}{' '}
            ({view.waiting})
          </button>
          <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>
            {L('Hammasi', 'All', 'Все', 'help.all.button')} ({view.items.length})
          </button>
        </div>
      )}
      {!items.length ? (
        <p className="ask-empty muted">
          {view.staff
            ? only
              ? L(
                  'Javob kutayotgan savol yo‘q.',
                  'No questions are waiting.',
                  'Нет вопросов без ответа.',
                  'help.no-questions-waiting.empty',
                )
              : L(
                  'Hali savol kelmagan.',
                  'No questions yet.',
                  'Вопросов пока нет.',
                  'help.no-questions-yet.empty',
                )
            : L(
                'Hali savol bermagansiz. Dars ichidagi «Savol berish» tugmasini bosing — savol o‘qituvchiga boradi.',
                'You have not asked anything yet. Press “Ask a question” inside a lesson — it goes to the teacher.',
                'Вы ещё не задавали вопросов. Нажмите «Задать вопрос» в уроке — он придёт преподавателю.',
                'help.have-not-asked-anything.empty',
              )}
        </p>
      ) : (
        <ul className="ask-list">
          {items.map((s) => (
            <li key={s.ref} className={s.unread ? 'is-unread' : ''}>
              <a href={'#savollar/' + s.ref}>
                <span className="ask-row-top">
                  <Chip s={s} />
                  {s.unread > 0 && (
                    <span
                      className="ask-unread"
                      aria-label={L(
                        '{unread} ta yangi xabar',
                        'New messages: {unread}',
                        'Новых сообщений: {unread}',
                        'help.new-messages.aria',
                        { unread: s.unread },
                      )}
                    >
                      {s.unread}
                    </span>
                  )}
                  <time dateTime={new Date(s.upd).toISOString()}>{when(s.upd)}</time>
                </span>
                <b>{s.lessonTitle}</b>
                <span className="muted">
                  {view.staff && s.name ? `${s.name}${s.group ? ' (' + s.group + ')' : ''} · ` : ''}
                  {place(s)}
                </span>
                {s.last && (
                  <span className="ask-last">
                    {s.lastBy === 'staff'
                      ? L('Javob:', 'Answer:', 'Ответ:', 'help.answer.label') + ' '
                      : ''}
                    {s.last}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Thread({ refId, onChange }: { refId: string; onChange: () => void }) {
  const { request, toast, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { reload } = useLearnFeed();
  const [item, setItem] = useState<AskThread | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [k, setK] = useState(askKey);
  const [busy, setBusy] = useState(false);
  const staff = item?.side === 'staff';
  const load = useCallback(async () => {
    try {
      // ochildi: xodim uchun «Ko'rib chiqilmoqda», talaba uchun javoblar o'qildi
      const r = await act<{ item: AskThread }>(request, { op: 'seen', ref: refId });
      setItem(r.item);
      setError('');
      void reload();
    } catch (e) {
      setError(
        outage(e)
          ? L(
              'Internet yoki server javob bermadi — birozdan keyin qayta urinib ko‘ring.',
              'No answer from the internet or the server — try again a little later.',
              'Интернет или сервер не ответил — попробуйте чуть позже.',
              'help.no-answer-from-internet-2.error',
            )
          : (e as Error).message,
      );
    }
  }, [request, refId, reload]);
  useEffect(() => {
    void load();
  }, [load]);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (text.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      // o'sha kalit bilan qayta yuborilsa ham bir marta yoziladi
      const r = await act<{ item: AskThread }>(request, {
        op: 'reply',
        ref: refId,
        text: text.trim(),
        k,
      });
      setItem(r.item);
      setText('');
      setK(askKey());
      onChange();
      void reload();
    } catch (err) {
      toast(
        outage(err)
          ? L(
              'Yuborilmadi: internet yoki server javob bermadi. Matn saqlanib turibdi — yana «Yuborish»ni bosing.',
              'Not sent: no answer from the internet or the server. Your text is kept — press “Send” again.',
              'Не отправлено: интернет или сервер не ответил. Текст сохранён — нажмите «Отправить» ещё раз.',
              'help.not-sent-no-answer.message',
            )
          : (err as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  /** Bitta amal (yopish, qayta ochish, biriktirish, izoh); boshqa xodim o'zgartirgan bo'lsa — yangi holat ko'rsatiladi. */
  async function run(body: object, done = '') {
    setBusy(true);
    try {
      const r = await act<{ item: AskThread }>(request, { ref: refId, ...body });
      setItem(r.item);
      onChange();
      void reload();
      if (done) toast(done);
      return true;
    } catch (err) {
      toast(
        outage(err)
          ? L(
              'Bajarilmadi: internet yoki server javob bermadi. Qayta urinib ko‘ring.',
              'Not done: no answer from the internet or the server. Try again.',
              'Не выполнено: интернет или сервер не ответил. Повторите.',
              'help.not-done-no-answer.message',
            )
          : (err as Error).message,
      );
      if ((err as { code?: string }).code === 'STALE') void load();
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ask-page ask-thread" aria-labelledby="ask-thread-h">
      <a className="ask-back" href="#savollar">
        <ArrowLeft size={16} />{' '}
        {staff
          ? L('Barcha savollar', 'All questions', 'Все вопросы', 'help.all-questions.label')
          : L('Savollarim', 'My questions', 'Мои вопросы', 'help.my-questions.label')}
      </a>
      {error && (
        <div className="ask-note is-error" role="alert">
          {error}{' '}
          <Button size="sm" variant="outline" onClick={() => void load()}>
            {L('Qayta urinish', 'Try again', 'Повторить', 'help.try-again-2.button')}
          </Button>
        </div>
      )}
      {!item && !error && (
        <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'help.loading-2.text')}</p>
      )}
      {item && (
        <>
          <header className="ask-head">
            <div>
              <h1 id="ask-thread-h">{item.lessonTitle}</h1>
              <p className="muted">
                {place(item) === item.lessonTitle ? '' : place(item) + ' · '}
                {when(item.at)}
              </p>
              <p className="ask-meta">
                <Chip s={item} />
                <span className="muted">
                  {staff && item.name
                    ? `${item.name}${item.group ? ' (' + item.group + ')' : ''} · `
                    : ''}
                  {routeLabel(item.route, item.toName)}
                </span>
              </p>
            </div>
            {item.lesson ? (
              <Button asChild variant="outline">
                <a
                  href={'#' + lessonHref(item.lesson, item.slide)}
                  data-testid="ask-back-to-lesson"
                >
                  <BookOpen size={16} />{' '}
                  {staff && typeof item.slide === 'number'
                    ? L(
                        '{slide}-slaydni ochish',
                        'Open slide {slide}',
                        'Открыть слайд {slide}',
                        'help.open-slide.label',
                        { slide: item.slide + 1 },
                      )
                    : staff
                      ? L(
                          'Darsni ochish',
                          'Open the lesson',
                          'Открыть урок',
                          'help.open-lesson.label',
                        )
                      : L(
                          'Darsga qaytish',
                          'Back to the lesson',
                          'Вернуться к уроку',
                          'help.back-lesson.label',
                        )}
                </a>
              </Button>
            ) : item.about && (staff || item.kind === 'library') ? (
              <Button asChild variant="outline">
                <a href={(item.kind === 'arena' ? '#arena/hisobot/' : '#library/') + item.about}>
                  {item.kind === 'arena' ? <Trophy size={16} /> : <BookOpen size={16} />}{' '}
                  {item.kind === 'arena'
                    ? L('Xona hisoboti', 'Room report', 'Отчёт комнаты', 'help.room-report.label')
                    : L(
                        'Materialni ochish',
                        'Open the item',
                        'Открыть материал',
                        'help.open-item.label',
                      )}
                </a>
              </Button>
            ) : null}
          </header>
          <ol className="ask-msgs">
            {item.msgs.map((m, i) => (
              <li key={i} className={'is-' + m.by}>
                <span className="ask-who">
                  {m.by === 'staff'
                    ? m.name || L('O‘qituvchi', 'Teacher', 'Преподаватель', 'help.teacher.text')
                    : staff
                      ? m.name
                      : L('Siz', 'You', 'Вы', 'help.you.text')}
                  <time dateTime={new Date(m.at).toISOString()}>{when(m.at)}</time>
                </span>
                <p>{m.text}</p>
              </li>
            ))}
          </ol>
          {item.status === 'closed' ? (
            <div className="ask-closed">
              <p className="muted">
                {staff
                  ? L(
                      'Murojaat yopilgan.',
                      'This request is closed.',
                      'Обращение закрыто.',
                      'help.this-request-closed.text',
                    )
                  : L(
                      'Murojaat yopilgan. Yangi savolni dars ichidan bering.',
                      'This request is closed. Ask a new question from the lesson.',
                      'Обращение закрыто. Новый вопрос задайте из урока.',
                      'help.this-request-closed-ask.text',
                    )}
              </p>
              {staff && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      { op: 'reopen' },
                      L(
                        'Murojaat qayta ochildi',
                        'Request reopened',
                        'Обращение открыто снова',
                        'help.request-reopened.text',
                      ),
                    )
                  }
                >
                  <RotateCcw size={16} />{' '}
                  {L('Qayta ochish', 'Reopen', 'Открыть снова', 'help.reopen.button')}
                </Button>
              )}
            </div>
          ) : (
            <form className="ask-reply" onSubmit={(e) => void send(e)}>
              <label>
                {staff
                  ? L('Javobingiz', 'Your answer', 'Ваш ответ', 'help.answer-2.label')
                  : L(
                      'Qo‘shimcha savol yoki izoh',
                      'A follow-up question or note',
                      'Дополнительный вопрос или комментарий',
                      'help.follow-up-question-note.label',
                    )}
                <textarea
                  className="input"
                  rows={3}
                  maxLength={2000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <div className="ask-actions">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void run({ op: 'close' })}
                >
                  {item.kind
                    ? L(
                        'Murojaatni yopish',
                        'Close the request',
                        'Закрыть обращение',
                        'help.close-request.button',
                      )
                    : L(
                        'Savolni yopish',
                        'Close the question',
                        'Закрыть вопрос',
                        'help.close-question.button',
                      )}
                </Button>
                <Button type="submit" disabled={busy || text.trim().length < 3}>
                  {busy
                    ? L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'help.sending.button')
                    : staff
                      ? L('Javob berish', 'Answer', 'Ответить', 'help.answer.button')
                      : L('Yuborish', 'Send', 'Отправить', 'help.send.button')}
                </Button>
              </div>
            </form>
          )}
          {staff && <Desk item={item} busy={busy} run={run} />}
        </>
      )}
    </section>
  );
}

type Person = { id: string; name: string; role: string; questions: boolean; reports: boolean };
/** 🔒 Xodim qismi: mas'ulni tanlash va ichki izohlar. Talabaga yuborilmaydi (server ham qaytarmaydi). */
function Desk({
  item,
  busy,
  run,
}: {
  item: AskThread;
  busy: boolean;
  run: (body: object, done?: string) => Promise<boolean>;
}) {
  const { request } = useApp();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [to, setTo] = useState(item.to || '');
  const [note, setNote] = useState('');
  const [k, setK] = useState(askKey);
  useEffect(() => setTo(item.to || ''), [item.to]);
  const load = useCallback(() => {
    setFailed(false);
    request('/api/lesson-questions?people=1')
      .then(async (r) => {
        if (!r.ok) throw new Error();
        setPeople(((await r.json()) as { people: Person[] }).people);
      })
      .catch(() => setFailed(true));
  }, [request]);
  useEffect(load, [load]);
  const fit = (people || []).filter((p) => (item.kind ? p.reports : p.questions));
  return (
    <section className="ask-desk" aria-labelledby="ask-desk-h">
      <h2 id="ask-desk-h">
        <Lock size={16} aria-hidden="true" /> Xodimlar uchun
      </h2>
      <p className="muted">Bu qism talabaga ko‘rinmaydi.</p>
      <form
        className="ask-assign"
        onSubmit={(e) => {
          e.preventDefault();
          void run({ op: 'assign', to, was: item.to || '' }, 'Murojaat biriktirildi');
        }}
      >
        <label>
          Mas’ul xodim
          <select
            className="input"
            value={to}
            disabled={!people || busy}
            onChange={(e) => setTo(e.target.value)}
          >
            <option value="">Administratorlar (umumiy)</option>
            {item.to && !fit.some((p) => p.id === item.to) && (
              <option value={item.to}>{item.toName}</option>
            )}
            {fit.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.role}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" disabled={busy || to === (item.to || '')}>
          <UserRoundCheck size={16} /> Biriktirish
        </Button>
      </form>
      {failed && (
        <p className="ask-note is-error" role="alert">
          Xodimlar ro‘yxati olinmadi.{' '}
          <Button type="button" size="sm" variant="outline" onClick={load}>
            Qayta urinish
          </Button>
        </p>
      )}
      {!!item.notes?.length && (
        <ul className="ask-notes" aria-label="Ichki izohlar">
          {item.notes.map((n) => (
            <li key={n.id}>
              <span className="ask-who">
                {n.by}
                <time dateTime={new Date(n.at).toISOString()}>{when(n.at)}</time>
              </span>
              <p>{n.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (note.trim().length < 2) return;
          void run({ op: 'note', text: note.trim(), k }).then((ok) => {
            if (!ok) return;
            setNote('');
            setK(askKey());
          });
        }}
      >
        <label>
          Ichki izoh
          <textarea
            className="input"
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="ask-actions">
          <Button type="submit" variant="outline" disabled={busy || note.trim().length < 2}>
            Izohni saqlash
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Menyu bandi: bo'lim ochiq bo'lsa — talabaga «Savollarim» (javoblar soni), xodimga «Savollar» (kutayotganlar). */
export function QuestionsNavLink({ active }: { active: boolean }) {
  const { data, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { feed } = useLearnFeed();
  const ask = feed?.ask;
  if (!data?.user || !ask || !(ask.open || ask.replies)) return null;
  const staff = data.user.role === 'teacher' || data.user.role === 'admin';
  const n = staff ? ask.waiting || 0 : ask.replies || 0;
  return (
    <a className={active ? 'active' : ''} href="#savollar">
      <MessageCircleQuestion size={19} />
      {staff
        ? L('Savollar', 'Questions', 'Вопросы', 'help.questions.label')
        : L('Savollarim', 'My questions', 'Мои вопросы', 'help.my-questions-2.label')}
      {n > 0 && (
        <span
          className="nav-badge"
          aria-label={
            staff
              ? L(
                  '{count} ta savol javob kutmoqda',
                  'Questions waiting: {count}',
                  'Ждут ответа: {count}',
                  'help.questions-waiting.aria',
                  { count: n },
                )
              : L(
                  '{count} ta yangi javob',
                  'New answers: {count}',
                  'Новых ответов: {count}',
                  'help.new-answers.aria',
                  { count: n },
                )
          }
        >
          {n}
        </span>
      )}
    </a>
  );
}
