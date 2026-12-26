'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Check,
  Copy,
  Flag,
  Maximize2,
  Minimize2,
  Play,
  RotateCw,
  Send,
  Share2,
  SkipForward,
  Square,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { ReportProblem } from '../report-problem';
import { arenaImg } from '@/lib/arena/bank';
import { QR, siteUrl } from '../edu/ui';
import { BrandLogo, TeamBadge } from './art';
import { JoinForm, MODE_INFO } from './home';
import { tri, useArenaApi } from './api';
import { outage, type RequestError } from '@/lib/outcome';
import type { ArenaReview, ArenaRoomView, ArenaTeamView, ArenaTop } from '@/lib/arena/types';

/* 🏟 09: Arena xonasi — o'qituvchi (boshqaruv va katta ekran) va ishtirokchi (javob berish) ko'rinishi.
   • Holat serverdan 1,5 soniyada bir so'raladi; o'zgarmagan bo'lsa server qisqa {same} qaytaradi.
   • Taymer server qoldig'idan (endsIn) hisoblanadi: sahifa yangilansa yoki aloqa qaytsa ham qaytadan boshlanmaydi.
   • «Javob qabul qilindi» faqat server tasdiqlagandan keyin chiqadi; aloqa uzilsa javob «yuborilmadi» bo'lib
     qoladi va aloqa qaytganda qayta yuboriladi (server bir savolga bitta javobni oladi). */

type Same = { same: true; ver: string; endsIn: number };
type Pending = { qi: number; choice: number; state: 'sending' | 'retry' };
const SHAPES = ['▲', '◆', '●', '■'];
const LETTERS = ['A', 'B', 'C', 'D'];

function Countdown({ deadline, total }: { deadline: number; total: number }) {
  const [, setT] = useState(0);
  useEffect(() => {
    if (!deadline) return;
    const h = setInterval(() => setT((x) => x + 1), 250);
    return () => clearInterval(h);
  }, [deadline]);
  const left = deadline ? Math.max(0, deadline - performance.now()) : 0;
  const s = Math.ceil(left / 1000);
  const frac = total ? Math.min(1, left / (total * 1000)) : 0;
  const R = 22,
    C = 2 * Math.PI * R;
  return (
    <span className={'ar-timer' + (s <= 5 && s > 0 ? ' is-low' : '')} role="timer" aria-live="off">
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r={R} className="ar-timer-bg" />
        <circle
          cx="26"
          cy="26"
          r={R}
          className="ar-timer-fg"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - frac)}
        />
      </svg>
      <b>{s}</b>
    </span>
  );
}

function ReviewBlock({
  review,
  options,
  mine,
  L,
}: {
  review: ArenaReview;
  options: string[];
  mine: number | null;
  L: ReturnType<typeof tri>;
}) {
  return (
    <div className="ar-review" aria-live="polite">
      <p className="ar-review-pct">
        <b>{review.pct}%</b>{' '}
        {L(
          'javob berganlar to‘g‘ri topdi',
          'of those who answered got it right',
          'ответивших ответили верно',
          'arena.those-who-answered-got.text',
        )}{' '}
        <small>
          ({review.answered} {L('ta javob', 'answers', 'ответов', 'arena.answers.text')})
        </small>
      </p>
      {review.common !== null && (
        <p className="ar-review-common">
          {L(
            'Eng ko‘p tanlangan xato',
            'Most common mistake',
            'Самая частая ошибка',
            'arena.most-common-mistake.text',
          )}
          :{' '}
          <b>
            {LETTERS[review.common]}) {options[review.common]}
          </b>
        </p>
      )}
      {review.e && <p className="ar-review-e">💡 {review.e}</p>}
      {mine !== null && (
        <p className={'ar-review-me ' + (mine === review.c ? 'is-ok' : 'is-bad')}>
          {mine === review.c
            ? L(
                'Siz to‘g‘ri javob berdingiz',
                'You answered correctly',
                'Вы ответили верно',
                'arena.answered-correctly.text',
              )
            : L(
                'Sizning javobingiz noto‘g‘ri. To‘g‘risi: ',
                'Your answer was wrong. Correct: ',
                'Ваш ответ неверный. Верно: ',
                'arena.answer-was-wrong-correct.text',
              ) +
              LETTERS[review.c] +
              ') ' +
              options[review.c]}
        </p>
      )}
    </div>
  );
}

function Options({
  view,
  chosen,
  pending,
  onPick,
}: {
  view: ArenaRoomView;
  chosen: number | null;
  pending: Pending | null;
  onPick?: (i: number) => void;
}) {
  const q = view.question!;
  const rv = view.review;
  const locked = !onPick || chosen !== null || pending?.state === 'sending' || !view.open;
  return (
    <ol className="ar-options" data-n={q.a.length}>
      {q.a.map((a, i) => {
        const isMine = chosen === i || (pending?.qi === q.i && pending.choice === i);
        const cls =
          'ar-opt o' +
          i +
          (isMine ? ' is-mine' : '') +
          (rv ? (i === rv.c ? ' is-right' : isMine ? ' is-wrong' : ' is-dim') : '');
        const share = rv && rv.answered ? Math.round((rv.counts[i] * 100) / rv.answered) : null;
        return (
          <li key={i}>
            <button
              type="button"
              className={cls}
              disabled={locked}
              aria-pressed={isMine}
              onClick={() => onPick?.(i)}
            >
              <span className="ar-opt-shape" aria-hidden="true">
                {SHAPES[i]}
              </span>
              <span className="ar-opt-letter">{LETTERS[i]}</span>
              <span className="ar-opt-text">{a}</span>
              {rv && i === rv.c && <Check size={18} aria-label="To‘g‘ri" />}
              {share !== null && (
                <span className="ar-opt-share">
                  <i style={{ width: share + '%' }} aria-hidden="true" />
                  <small>{rv!.counts[i]}</small>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/** Savol yonidagi rasm. Ochilmasa (aloqa yo'q) — savol matni baribir o'qiladi. */
function QuestionImage({ img, small }: { img: string; small?: boolean }) {
  const { lang } = useApp();
  const L = tri(lang);
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={'ar-q-img' + (small ? ' is-small' : '')}
      src={arenaImg(img)}
      alt={L('Savol rasmi', 'Question picture', 'Картинка вопроса', 'arena.question-picture.alt')}
      decoding="async"
      loading={small ? 'lazy' : 'eager'}
      onError={() => setBroken(true)}
    />
  );
}

function TopList({ top, L }: { top: ArenaTop[]; L: ReturnType<typeof tri> }) {
  if (!top.length) return null;
  return (
    <ol
      className="ar-top"
      aria-label={L('Reyting', 'Leaderboard', 'Рейтинг', 'arena.leaderboard.aria')}
    >
      {top.map((x, i) => (
        <li key={i} className={x.me ? 'is-me' : ''}>
          <span className={'ar-place p' + x.place}>{x.place}</span>
          <b>{x.nick}</b>
          <small>{x.correct} ✓</small>
          <span className="ar-top-pts">{x.points}</span>
        </li>
      ))}
    </ol>
  );
}

export function TeamTable({
  teams,
  mine,
  hidden,
}: {
  teams: ArenaTeamView[];
  mine?: string;
  hidden?: boolean;
}) {
  const { lang } = useApp();
  const L = tri(lang);
  const sorted = hidden
    ? teams
    : [...teams].sort((a, b) => a.place - b.place || a.key.localeCompare(b.key));
  return (
    <ol className="ar-teams">
      {sorted.map((t) => (
        <li key={t.key} className={t.key === mine ? 'is-me' : ''}>
          {!hidden && <span className={'ar-place p' + t.place}>{t.place}</span>}
          <TeamBadge team={t.key} lang={lang} size={30} />
          <small>
            <Users size={13} aria-hidden="true" /> {t.members}
          </small>
          {!hidden && (
            <>
              <span className="ar-team-bar" aria-hidden="true">
                <i style={{ width: Math.min(100, t.avg) + '%' }} />
              </span>
              <span className="ar-team-avg">
                <b>{t.avg}%</b>
                {t.last !== null && (
                  <small>
                    {L('oxirgi raund', 'last round', 'посл. раунд', 'arena.last-round.text')}:{' '}
                    {t.last}%
                  </small>
                )}
              </span>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

function ResultCard({ view, L }: { view: ArenaRoomView; L: ReturnType<typeof tri> }) {
  const r = view.result!;
  return (
    <section className="ar-result" aria-labelledby="ar-result-h">
      <h2 id="ar-result-h">
        {L('Sizning natijangiz', 'Your result', 'Ваш результат', 'arena.result.title')}
      </h2>
      <ul className="ar-stats">
        <li>
          <b>
            {r.correct}/{r.total}
          </b>
          {L('to‘g‘ri', 'correct', 'верно', 'arena.correct.text')}
        </li>
        {view.mode !== 'race' && (
          <li>
            <b>{r.points}</b>
            {L('ball', 'points', 'баллов', 'arena.points.text')}
          </li>
        )}
        {r.place && view.mode !== 'race' && !view.solo ? (
          <li>
            <b>{r.place}</b>
            {L('o‘rin', 'place', 'место', 'arena.place.text')}
          </li>
        ) : null}
      </ul>
      <p className="ar-note">
        {view.solo
          ? L(
              'Bir kishilik o‘yin: natija faqat sizga ko‘rinadi.',
              'Solo game: only you can see the result.',
              'Одиночная игра: результат виден только вам.',
              'arena.solo-game-only-can.text',
            )
          : r.counted
            ? L(
                'Ball Arena baliga qo‘shildi. Arena bali XP va bahodan alohida.',
                'Points were added to your Arena points, separate from XP and grades.',
                'Баллы добавлены к баллам Арены — отдельно от XP и оценок.',
                'arena.points-were-added-arena.text',
              )
            : L(
                'Bu xona ballsiz: natija Arena reytingiga qo‘shilmaydi.',
                'This room is unranked: points are not added to the Arena ranking.',
                'Комната без рейтинга: баллы не идут в рейтинг Арены.',
                'arena.this-room-unranked-points.text',
              )}
      </p>
      {r.review.length > 0 && (
        <>
          <h3>
            {L(
              'Takrorlash kerak mavzular',
              'Topics to review',
              'Темы для повторения',
              'arena.topics-review-2.title',
            )}
          </h3>
          <ul className="ar-topics">
            {r.review.map((t) => (
              <li key={t.t}>
                <a href={'#lesson/' + t.t}>
                  <span className="ar-topic-n">{t.n}</span>
                  <span>
                    <b>{t.title}</b>
                    <small>
                      {t.wrong} {L('ta xato', 'mistakes', 'ошиб.', 'arena.mistakes-2.text')} ·{' '}
                      {L(
                        'darsga qaytish',
                        'back to the lesson',
                        'к уроку',
                        'arena.back-lesson.text',
                      )}
                    </small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
      <details className="ar-items">
        <summary>
          {L(
            'Savollar va to‘g‘ri javoblar',
            'Questions and answers',
            'Вопросы и ответы',
            'arena.questions-answers.button',
          )}
        </summary>
        <ol>
          {r.items.map((x) => (
            <li key={x.i} className={x.ok ? 'is-ok' : 'is-bad'}>
              {x.logo && <BrandLogo logo={x.logo} size={40} />}
              {x.img && <QuestionImage img={x.img} small />}
              <p>{x.q}</p>
              <p>
                <Check size={14} aria-hidden="true" /> {x.a[x.c]}
              </p>
              {!x.ok && (
                <p className="ar-muted">
                  {x.choice === null
                    ? L('Javob berilmagan', 'Not answered', 'Нет ответа', 'arena.not-answered.text')
                    : L('Sizning javobingiz', 'Your answer', 'Ваш ответ', 'arena.answer.text') +
                      ': ' +
                      x.a[x.choice]}
                </p>
              )}
              {x.e && <p className="ar-muted">💡 {x.e}</p>}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

export function ArenaRoom({ id }: { id: string }) {
  const { lang, toast } = useApp();
  const L = tri(lang);
  const { get, post } = useArenaApi();
  const [view, setView] = useState<ArenaRoomView | null>(null);
  const [fatal, setFatal] = useState<{ msg: string; status?: number } | null>(null);
  const [offline, setOffline] = useState(false);
  const [deadline, setDeadline] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmed, setConfirmed] = useState<{ qi: number; choice: number } | null>(null);
  const [busy, setBusy] = useState('');
  const [stage, setStage] = useState(false);
  const ver = useRef('');
  const status = useRef('');
  const kick = useRef<() => void>(() => {});

  const apply = useCallback((v: ArenaRoomView | Same) => {
    setDeadline(v.endsIn ? performance.now() + v.endsIn : 0);
    if ('same' in v) return;
    ver.current = v.ver;
    status.current = v.status;
    setView(v);
  }, []);

  useEffect(() => {
    let alive = true,
      running = false,
      fails = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      if (running || !alive) return;
      running = true;
      clearTimeout(timer);
      try {
        const v = await get<ArenaRoomView | Same>(
          '?room=' + id + (ver.current ? '&v=' + encodeURIComponent(ver.current) : ''),
        );
        if (!alive) return;
        fails = 0;
        setOffline(false);
        apply(v);
      } catch (e) {
        if (!alive) return;
        if (outage(e)) {
          fails++;
          setOffline(true);
        } else {
          setFatal({ msg: (e as Error).message, status: (e as RequestError).status });
          return;
        }
      } finally {
        running = false;
      }
      if (!alive || status.current === 'done' || status.current === 'closed') return;
      const wait = fails
        ? Math.min(8000, 1500 * 2 ** Math.min(fails, 3))
        : document.hidden
          ? 5000
          : 1500;
      timer = setTimeout(run, wait);
    };
    kick.current = () => void run();
    void run();
    const wake = () => {
      if (!document.hidden) void run();
    };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      alive = false;
      clearTimeout(timer);
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [id, get, apply]);

  // katta ekran: Esc bilan chiqish
  useEffect(() => {
    if (!stage) return;
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setStage(false);
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [stage]);

  const send = useCallback(
    async (qi: number, choice: number) => {
      setPending({ qi, choice, state: 'sending' });
      try {
        const r = await post<{ accepted: boolean; qi: number; choice: number }>({
          op: 'answer',
          room: id,
          qi,
          choice,
        });
        setConfirmed({ qi: r.qi, choice: r.choice });
        setPending(null);
        kick.current();
      } catch (e) {
        if (outage(e)) setPending({ qi, choice, state: 'retry' });
        else {
          setPending(null);
          toast((e as Error).message);
          kick.current();
        }
      }
    },
    [id, post, toast],
  );
  // aloqa qaytdi (uzilgan → ulangan) — yuborilmagan javob bir marta o'zi qayta yuboriladi (savol hali ochiq bo'lsa).
  // Faqat o'tishda: aks holda faqat yuborish uzilganda to'xtovsiz qayta urinib serverni band qilardi.
  const wasOffline = useRef(false);
  const latest = useRef({ pending, view });
  latest.current = { pending, view };
  useEffect(() => {
    const back = wasOffline.current && !offline;
    wasOffline.current = offline;
    const { pending: p, view: v } = latest.current;
    if (back && p?.state === 'retry' && v?.open && v.qi === p.qi) void send(p.qi, p.choice);
  }, [offline, send]);

  const act = async (op: string, ask?: string) => {
    if (busy || (ask && !confirm(ask))) return;
    setBusy(op);
    try {
      apply(await post<ArenaRoomView>({ op, room: id }));
    } catch (e) {
      toast((e as Error).message);
      kick.current();
    } finally {
      setBusy('');
    }
  };

  const back = (
    <Button variant="ghost" onClick={() => navigate('arena')}>
      <ArrowLeft size={18} /> Arena
    </Button>
  );
  if (fatal)
    return (
      <section className="panel ar-panel" role="alert">
        {back}
        <h1>
          {fatal.status === 404
            ? L(
                'Xona topilmadi',
                'Room not found',
                'Комната не найдена',
                'arena.room-not-found.title',
              )
            : L(
                'Xonaga kirib bo‘lmadi',
                'Cannot open the room',
                'Не удалось открыть комнату',
                'arena.cannot-open-room.title',
              )}
        </h1>
        <p>{fatal.msg}</p>
        {fatal.status === 403 && <JoinForm />}
      </section>
    );
  if (!view) return <div className="skeleton h-40" />;

  const host = view.role === 'host';
  const staffView = view.role !== 'player';
  // tashkilotchi o'zi ham o'ynasa (yoki bir o'zi ishlasa) — javob beradi va o'z natijasini ko'radi
  const playing = !!view.me;
  const q = view.question;
  const serverAnswer = view.me?.answer || null;
  const chosen =
    serverAnswer?.choice ?? (confirmed && q && confirmed.qi === q.i ? confirmed.choice : null);
  const live = view.status === 'lobby' || view.status === 'question';
  const modeName = L(...MODE_INFO[view.mode][0]);
  const link = view.code ? siteUrl('arena/kod/' + view.code) : '';
  const invite = L(
    'Arena o‘yiniga qo‘shiling: {title}. Kod: {code}',
    'Join my Arena game: {title}. Code: {code}',
    'Присоединяйтесь к игре: {title}. Код: {code}',
    'arena.join-my-arena-game.text',
    { title: view.title || modeName, code: view.code },
  );

  const head = (
    <header className="ar-room-head">
      {!stage && back}
      <div className="ar-room-title">
        <h1>{view.title || modeName}</h1>
        <small>
          {[
            view.title && view.title !== modeName ? modeName : '',
            view.official || view.solo
              ? ''
              : L('ballsiz', 'unranked', 'без рейтинга', 'arena.unranked.text'),
            view.me?.nick || '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </small>
      </div>
      {view.me?.team && <TeamBadge team={view.me.team} lang={lang} />}
      {staffView && !view.solo && (
        <Button
          variant="outline"
          size="sm"
          className="ar-stage-btn"
          onClick={() => setStage((s) => !s)}
          aria-pressed={stage}
          title={L(
            'Katta ekran (proyektor)',
            'Big screen (projector)',
            'Большой экран',
            'arena.big-screen-projector.aria',
          )}
        >
          {stage ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          {stage
            ? L('Oddiy', 'Normal', 'Обычный', 'arena.normal.button')
            : L('Katta ekran', 'Big screen', 'Большой экран', 'arena.big-screen.button')}
        </Button>
      )}
    </header>
  );

  const offlineBar = offline && (
    <p className="ar-offline" role="status">
      <WifiOff size={16} aria-hidden="true" />
      {L(
        'Aloqa uzildi — qayta ulanmoqda. Xona va vaqt serverda saqlanmoqda.',
        'Connection lost — reconnecting. The room and timer are kept on the server.',
        'Связь потеряна — переподключение. Комната и время сохраняются на сервере.',
        'arena.connection-lost-reconnecting-room.text',
      )}
    </p>
  );

  // ---------- kutish xonasi ----------
  if (view.status === 'lobby') {
    return (
      <div className={'ar-room' + (stage ? ' ar-stage' : '')}>
        {head}
        {offlineBar}
        {staffView ? (
          <section className="ar-lobby">
            <div className="ar-code-box">
              <small>{L('Xona kodi', 'Room code', 'Код комнаты', 'arena.room-code.text')}</small>
              <b className="ar-code" aria-label={view.code.split('').join(' ')}>
                {view.code.slice(0, 3)} {view.code.slice(3)}
              </b>
              {link && (
                <QR
                  text={link}
                  size={stage ? 260 : 180}
                  label={L(
                    'Xonaga kirish QR-kodi',
                    'QR code to join',
                    'QR-код для входа',
                    'arena.qr-code-join.label',
                  )}
                />
              )}
              {!stage && link && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    navigator.clipboard
                      ?.writeText(link)
                      .then(() =>
                        toast(
                          L(
                            'Havola nusxalandi',
                            'Link copied',
                            'Ссылка скопирована',
                            'arena.link-copied.message',
                          ),
                        ),
                      )
                      .catch(() => {})
                  }
                >
                  <Copy size={15} />{' '}
                  {L(
                    'Havolani nusxalash',
                    'Copy link',
                    'Копировать ссылку',
                    'arena.copy-link.button',
                  )}
                </Button>
              )}
              {!stage && link && (
                <div className="ar-actions ar-center">
                  <Button size="sm" variant="outline" asChild>
                    <a
                      href={
                        'https://t.me/share/url?url=' +
                        encodeURIComponent(link) +
                        '&text=' +
                        encodeURIComponent(invite)
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Send size={15} />{' '}
                      {L(
                        'Telegramda chaqirish',
                        'Invite in Telegram',
                        'Позвать в Telegram',
                        'arena.invite-in-telegram.label',
                      )}
                    </a>
                  </Button>
                  {typeof navigator !== 'undefined' && !!navigator.share && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        navigator
                          .share({ title: view.title, text: invite, url: link })
                          .catch(() => {})
                      }
                    >
                      <Share2 size={15} />{' '}
                      {L('Ulashish', 'Share', 'Поделиться', 'arena.share.button')}
                    </Button>
                  )}
                </div>
              )}
            </div>
            <div className="ar-lobby-side">
              <p className="ar-count">
                <Users size={20} aria-hidden="true" /> <b>{view.players}</b>{' '}
                {L('ishtirokchi', 'joined', 'участников', 'arena.joined.text')}
              </p>
              {view.mode === 'race' && (
                <p className="ar-note">
                  {L(
                    'Boshlanganda ishtirokchilar teng jamoalarga avtomatik bo‘linadi.',
                    'Players are split into even teams when you start.',
                    'При старте участники делятся на равные команды.',
                    'arena.players-split-into-even.text',
                  )}
                </p>
              )}
              <ul
                className="ar-nicks"
                aria-label={L('Ishtirokchilar', 'Players', 'Участники', 'arena.players.aria')}
              >
                {(view.nicks || []).map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
              {host && (
                <div className="ar-actions">
                  <Button size="lg" disabled={!view.players || !!busy} onClick={() => act('start')}>
                    <Play size={18} /> {L('Boshlash', 'Start', 'Начать', 'arena.start.button')}
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!!busy}
                    onClick={() =>
                      act(
                        'cancel',
                        L(
                          'Xona bekor qilinsinmi?',
                          'Cancel this room?',
                          'Отменить комнату?',
                          'arena.cancel-this-room.text',
                        ),
                      )
                    }
                  >
                    <X size={16} /> {L('Bekor qilish', 'Cancel', 'Отменить', 'arena.cancel.button')}
                  </Button>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="ar-wait" aria-live="polite">
            <span className="ar-wait-pulse" aria-hidden="true" />
            <h2>
              {L('Kutish xonasi', 'Waiting room', 'Комната ожидания', 'arena.waiting-room.title')}
            </h2>
            <p>
              {L(
                'Siz xonadasiz. O‘qituvchi boshlashini kuting — savol shu yerda o‘zi chiqadi.',
                'You are in. Wait for the host to start — the question appears here.',
                'Вы в комнате. Ждите старта — вопрос появится здесь.',
                'arena.in-wait-for-host.text',
              )}
            </p>
            <p className="ar-count">
              <Users size={18} aria-hidden="true" /> <b>{view.players}</b>{' '}
              {L('ishtirokchi', 'joined', 'участников', 'arena.joined-2.text')}
            </p>
            <ul className="ar-nicks">
              {(view.nicks || []).slice(0, 60).map((n, i) => (
                <li key={i} className={n === view.me?.nick ? 'is-me' : ''}>
                  {n}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    );
  }

  // ---------- savol ----------
  if (view.status === 'question' && q) {
    const closedQ = !view.open;
    return (
      <div className={'ar-room' + (stage ? ' ar-stage' : '')}>
        {head}
        {offlineBar}
        <section className="ar-q" aria-labelledby="ar-q-h">
          <div className="ar-q-top">
            <span className="ar-q-n">
              {L('Savol', 'Question', 'Вопрос', 'arena.question.text')} {q.i + 1}/{view.total}
            </span>
            {q.topic && (
              <span className="ar-chip">
                {q.topic.n}-{L('mavzu', 'topic', 'тема', 'arena.topic.text')}: {q.topic.title}
              </span>
            )}
            {view.open ? (
              <Countdown deadline={deadline} total={view.perQ} />
            ) : (
              <span className="ar-chip s-closed">
                {L(
                  'Javoblar yopildi',
                  'Answers closed',
                  'Ответы закрыты',
                  'arena.answers-closed.text',
                )}
              </span>
            )}
          </div>
          {q.logo && (
            <div className="ar-logo-box">
              <BrandLogo logo={q.logo} size={stage ? 200 : 120} />
            </div>
          )}
          {q.img && <QuestionImage key={q.img} img={q.img} />}
          <h2 id="ar-q-h" className="ar-q-text">
            {q.q}
          </h2>
          {playing && (
            <div className="ar-ans-state" aria-live="polite">
              {chosen !== null && !view.review && (
                <p className="ar-accepted">
                  <Check size={18} aria-hidden="true" />
                  {L(
                    'Javob qabul qilindi',
                    'Answer accepted',
                    'Ответ принят',
                    'arena.answer-accepted.text',
                  )}
                </p>
              )}
              {pending?.state === 'sending' && (
                <p className="ar-sending">
                  {L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'arena.sending.text')}
                </p>
              )}
              {pending?.state === 'retry' && (
                <p className="ar-retry" role="alert">
                  <WifiOff size={16} aria-hidden="true" />
                  {L(
                    'Javob hali qabul qilinmadi — aloqa yo‘q.',
                    'Answer not accepted yet — no connection.',
                    'Ответ ещё не принят — нет связи.',
                    'arena.answer-not-accepted-yet.text',
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void send(pending.qi, pending.choice)}
                  >
                    <RotateCw size={14} />{' '}
                    {L(
                      'Qayta yuborish',
                      'Send again',
                      'Отправить снова',
                      'arena.send-again.button',
                    )}
                  </Button>
                </p>
              )}
              {closedQ && !view.review && (
                <p className="ar-note">
                  {view.show === 'self'
                    ? L(
                        'Javoblar yopildi. To‘g‘ri javoblar va natija oxirida faqat sizga ko‘rsatiladi.',
                        'Answers closed. You will see the right answers and your result at the end.',
                        'Ответы закрыты. Верные ответы и результат — в конце, только вам.',
                        'arena.answers-closed-will-see.text',
                      )
                    : L(
                        'Javoblar yopildi. To‘g‘ri javoblar oxirida ko‘rsatiladi.',
                        'Answers closed. Right answers are shown at the end.',
                        'Ответы закрыты. Верные ответы — в конце.',
                        'arena.answers-closed-right-answers.text',
                      )}
                </p>
              )}
            </div>
          )}

          <Options
            view={view}
            chosen={chosen}
            pending={pending}
            onPick={playing && view.open ? (i) => void send(q.i, i) : undefined}
          />

          {staffView && !view.solo && view.open && (
            <p className="ar-count">
              <Users size={18} aria-hidden="true" />
              <b>
                {view.answeredNow ?? 0}/{view.players}
              </b>{' '}
              {L('javob berdi', 'answered', 'ответили', 'arena.answered.text')}
            </p>
          )}

          {view.review && (
            <ReviewBlock review={view.review} options={q.a} mine={playing ? chosen : null} L={L} />
          )}

          {closedQ && view.teams && view.mode === 'race' && (
            <TeamTable
              teams={view.teams}
              mine={view.me?.team}
              hidden={!staffView && view.show !== 'each'}
            />
          )}
          {closedQ && view.top && view.mode !== 'race' && <TopList top={view.top} L={L} />}
          {playing &&
            view.me?.points !== null &&
            view.me?.points !== undefined &&
            closedQ &&
            view.mode !== 'race' && (
              <p className="ar-mypts">
                {L('Sizning balingiz', 'Your points', 'Ваши баллы', 'arena.points-2.text')}:{' '}
                <b>{view.me.points}</b>
              </p>
            )}

          {host && (
            <div className="ar-actions">
              {view.open ? (
                !view.solo && (
                  <Button disabled={!!busy} onClick={() => act('close')}>
                    <Square size={16} />{' '}
                    {L(
                      'Savolni yopish',
                      'Close question',
                      'Закрыть вопрос',
                      'arena.close-question.button',
                    )}
                  </Button>
                )
              ) : view.qi + 1 < view.total ? (
                <Button disabled={!!busy} onClick={() => act('next')}>
                  <SkipForward size={16} />{' '}
                  {L(
                    'Keyingi savol',
                    'Next question',
                    'Следующий вопрос',
                    'arena.next-question.button',
                  )}
                </Button>
              ) : (
                <Button disabled={!!busy} onClick={() => act('finish')}>
                  <Flag size={16} /> {L('Yakunlash', 'Finish', 'Завершить', 'arena.finish.button')}
                </Button>
              )}
              {(view.open || view.qi + 1 < view.total) && (
                <Button
                  variant="ghost"
                  disabled={!!busy}
                  onClick={() =>
                    act(
                      'finish',
                      L(
                        'Test hozir yakunlansinmi? Qolgan savollar berilmaydi.',
                        'Finish now? Remaining questions will be skipped.',
                        'Завершить сейчас? Остальные вопросы будут пропущены.',
                        'arena.finish-now-remaining-questions.text',
                      ),
                    )
                  }
                >
                  <Flag size={16} />{' '}
                  {L(
                    'Hozir yakunlash',
                    'Finish now',
                    'Завершить сейчас',
                    'arena.finish-now.button',
                  )}
                </Button>
              )}
            </div>
          )}
          {view.role === 'viewer' && live && (
            <div className="ar-actions">
              <Button
                variant="ghost"
                disabled={!!busy}
                onClick={() =>
                  act(
                    'cancel',
                    L(
                      'Xona bekor qilinsinmi?',
                      'Cancel this room?',
                      'Отменить комнату?',
                      'arena.cancel-this-room-2.text',
                    ),
                  )
                }
              >
                <X size={16} />{' '}
                {L('Xonani to‘xtatish', 'Stop room', 'Остановить', 'arena.stop-room.button')}
              </Button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // ---------- yakun ----------
  return (
    <div className={'ar-room' + (stage ? ' ar-stage' : '')}>
      {head}
      <section className="ar-final" aria-labelledby="ar-final-h">
        <h2 id="ar-final-h">
          {view.status === 'closed'
            ? L(
                'Xona to‘xtatildi',
                'The room was stopped',
                'Комната остановлена',
                'arena.room-was-stopped.title',
              )
            : L('Yakunlandi', 'Finished', 'Завершено', 'arena.finished.title')}
        </h2>
        {view.status === 'done' && view.mode === 'race' && view.teams && (
          <TeamTable teams={view.teams} mine={view.me?.team} />
        )}
        {view.status === 'done' && view.mode !== 'race' && view.top && (
          <TopList top={view.top} L={L} />
        )}
        {view.result && <ResultCard view={view} L={L} />}
        <div className="ar-actions">
          {view.solo && (
            <Button onClick={() => navigate('arena/blanka')}>
              <Play size={16} />{' '}
              {L('Yana o‘ynash', 'Play again', 'Сыграть ещё', 'arena.play-again.button')}
            </Button>
          )}
          {staffView && !view.solo && (
            <Button onClick={() => navigate('arena/hisobot/' + view.id)}>
              <BarChart3 size={16} /> {L('Hisobot', 'Report', 'Отчёт', 'arena.report.button')}
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate('arena')}>
            {L('Arena bosh sahifasi', 'Arena home', 'Главная Арены', 'arena.arena-home.button')}
          </Button>
          <ReportProblem kind="arena" about={view.id} subject={view.title} />
        </div>
      </section>
    </div>
  );
}
