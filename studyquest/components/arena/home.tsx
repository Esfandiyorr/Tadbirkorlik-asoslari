'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  History,
  KeyRound,
  Library,
  Plus,
  QrCode,
  Trophy,
  Wrench,
} from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { ReportProblem } from '../report-problem';
import { ArenaHeroArt, ModeArt } from './art';
import { tri, useArenaApi } from './api';
import { CODE_RE, type ArenaMode } from '@/lib/arena/core';
import type { ArenaHome as Home, ArenaRoomCard } from '@/lib/arena/types';

/* 🏟 09: Arena bosh sahifasi. Talaba: kod yoki QR bilan kirish, faol sessiyalar, oxirgi natijalar, takrorlash
   mavzulari. O'qituvchi: xona ochish (Jonli test, Jamoaviy poyga, Brendni top), savollar to'plami, oldingi
   sessiyalar va hisobotlar. Talaba ham ixtiyoriy xona ochadi — ball reytingga qo'shilmaydi. */

export const MODE_INFO: Record<ArenaMode, [string, string, string][]> = {
  classic: [
    ['Jonli test', 'Live quiz', 'Живой тест'],
    [
      'Savollar birma-bir, vaqt server hisobida. To‘g‘ri javob 100 ball, tezlik uchun 20 ballgacha qo‘shimcha.',
      'One question at a time, server-timed. A right answer is 100 points plus up to 20 for speed.',
      'По одному вопросу, время на сервере. Верный ответ — 100 баллов и до 20 за скорость.',
    ],
  ],
  race: [
    ['Jamoaviy poyga', 'Team race', 'Командная гонка'],
    [
      'Teng jamoalar. Raund natijasi — to‘g‘ri javob berganlar ulushi; internet tezligi ustunlik bermaydi.',
      'Even teams. A round score is the share of members who answered right; connection speed gives no edge.',
      'Равные команды. Итог раунда — доля верно ответивших; скорость интернета не даёт преимущества.',
    ],
  ],
  brand: [
    ['Brendni top', 'Guess the brand', 'Угадай бренд'],
    [
      'Belgiga qarab brendni toping. Eng tez to‘g‘ri topgan ko‘proq ball oladi.',
      'Name the brand from its logo. The fastest right answer earns more.',
      'Узнайте бренд по логотипу. Быстрый верный ответ даёт больше баллов.',
    ],
  ],
};

function useHome() {
  const { get } = useArenaApi();
  const [home, setHome] = useState<Home | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => {
    get<Home>()
      .then((h) => (setHome(h), setErr('')))
      .catch((e: Error) => setErr(e.message || 'Server javob bermadi'));
  }, [get]);
  useEffect(load, [load]);
  return { home, err, reload: load };
}

/** Kod bilan kirish (bosh sahifada va #arena/kod/<kod> havolasida — QR shu havolani ochadi). */
export function JoinForm({
  initial = '',
  autoFocus = false,
}: {
  initial?: string;
  autoFocus?: boolean;
}) {
  const { lang, toast } = useApp();
  const L = tri(lang);
  const { post } = useArenaApi();
  const [code, setCode] = useState(initial);
  const [nick, setNick] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const clean = code.replace(/\D/g, '');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!CODE_RE.test(clean) || busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await post<{ room: string }>({
        op: 'join',
        code: clean,
        ...(nick.trim() ? { nick: nick.trim() } : {}),
      });
      navigate('arena/xona/' + r.room);
    } catch (e) {
      const m =
        (e as Error).message ||
        L('Kirib bo‘lmadi', 'Could not join', 'Не удалось войти', 'arena.could-not-join.text');
      setErr(m);
      toast(m);
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="ar-join"
      onSubmit={submit}
      aria-label={L('Xonaga kirish', 'Join a room', 'Войти в комнату', 'arena.join-room.aria')}
    >
      <label className="ar-join-code">
        <KeyRound size={18} aria-hidden="true" />
        <input
          inputMode="numeric"
          autoComplete="off"
          maxLength={7}
          autoFocus={autoFocus}
          placeholder={L('Xona kodi', 'Room code', 'Код комнаты', 'arena.room-code.placeholder')}
          aria-label={L(
            '6 xonali xona kodi',
            '6-digit room code',
            '6-значный код комнаты',
            'arena.6-digit-room-code.aria',
          )}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
        />
      </label>
      <input
        className="ar-join-nick"
        maxLength={20}
        autoComplete="off"
        placeholder={L(
          'Taxallus (ixtiyoriy)',
          'Nickname (optional)',
          'Ник (необязательно)',
          'arena.nickname-optional.placeholder',
        )}
        aria-label={L(
          'Katta ekranda ko‘rinadigan taxallus',
          'Nickname shown on the big screen',
          'Ник на большом экране',
          'arena.nickname-shown-on-big.aria',
        )}
        value={nick}
        onChange={(e) => setNick(e.target.value)}
      />
      <Button type="submit" disabled={!CODE_RE.test(clean) || busy}>
        {busy
          ? L('Kirilmoqda…', 'Joining…', 'Вход…', 'arena.joining.button')
          : L('Kirish', 'Join', 'Войти', 'arena.join.button')}
        <ArrowRight size={16} />
      </Button>
      {err && (
        <p className="ar-err" role="alert">
          {err}
        </p>
      )}
    </form>
  );
}

/** Qisqa sana: 21.12 · 10:15 (barcha tillarda bir xil, brauzer tiliga bog'liq emas). */
const when = (at: number) => {
  const d = new Date(at),
    p = (n: number) => String(n).padStart(2, '0');
  return (
    p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' · ' + p(d.getHours()) + ':' + p(d.getMinutes())
  );
};

function RoomList({
  items,
  empty,
  report,
}: {
  items: ArenaRoomCard[];
  empty: string;
  report?: boolean;
}) {
  const { lang } = useApp();
  const L = tri(lang);
  if (!items.length) return <p className="ar-empty">{empty}</p>;
  const status = (s: ArenaRoomCard['status']) =>
    s === 'lobby'
      ? L('Kutish xonasi', 'Waiting room', 'Ожидание', 'arena.waiting-room.text')
      : s === 'question'
        ? L('Davom etmoqda', 'In progress', 'Идёт', 'arena.in-progress.text')
        : s === 'done'
          ? L('Yakunlangan', 'Finished', 'Завершена', 'arena.finished.text')
          : L('Yopilgan', 'Closed', 'Закрыта', 'arena.closed.text');
  return (
    <ul className="ar-rooms">
      {items.map((r) => (
        <li key={r.id}>
          <a className="ar-room-card" href={'#arena/' + (report ? 'hisobot/' : 'xona/') + r.id}>
            <span className={'ar-mode-dot m-' + r.mode} aria-hidden="true" />
            <span className="ar-room-main">
              <b>{r.title || L(...MODE_INFO[r.mode][0])}</b>
              <small>
                {(r.title && r.title !== L(...MODE_INFO[r.mode][0])
                  ? L(...MODE_INFO[r.mode][0]) + ' · '
                  : '') + when(r.at)}
                {r.code ? ' · ' + L('kod', 'code', 'код', 'arena.code.text') + ' ' + r.code : ''}
              </small>
            </span>
            {r.mine ? (
              <span className="ar-room-score">
                <b>
                  {r.mine.correct}/{r.mine.total}
                </b>
                <small>
                  {r.mine.points} {L('ball', 'pts', 'баллов', 'arena.pts.text')}
                </small>
              </span>
            ) : (
              <span className={'ar-chip s-' + r.status}>{status(r.status)}</span>
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function ArenaHomePage() {
  const { lang, data } = useApp();
  const L = tri(lang);
  const { home, err, reload } = useHome();
  const staff = data?.user?.role === 'teacher' || data?.user?.role === 'admin';
  if (err)
    return (
      <section className="panel ar-panel" role="alert">
        <h1>{L('Arena', 'Arena', 'Арена', 'arena.arena.title')}</h1>
        <p>{err}</p>
        <Button variant="outline" onClick={reload}>
          {L('Qayta urinish', 'Try again', 'Повторить', 'arena.try-again.button')}
        </Button>
      </section>
    );
  if (!home) return <div className="skeleton h-40" />;
  if (!home.open)
    return (
      <section className="panel feature-closed ar-panel" role="status">
        <ArenaHeroArt />
        <h1>
          {L(
            'Arena hozircha yopiq',
            'Arena is closed for now',
            'Арена пока закрыта',
            'arena.arena-closed-for-now.title',
          )}
        </h1>
        <p>
          {L(
            'Jonli test bo‘limini administrator ochadi. Kurs darslari va testlari odatdagidek ishlaydi.',
            'An administrator opens the live quiz section. Course lessons and tests work as usual.',
            'Раздел живого теста открывает администратор. Уроки и тесты курса работают как обычно.',
            'arena.administrator-opens-live-quiz.text',
          )}
        </p>
        <div className="ar-actions">
          <Button variant="outline" onClick={() => navigate('arena/vositalar')}>
            <Wrench size={16} />{' '}
            {L('Dars vositalari', 'Class tools', 'Инструменты урока', 'arena.class-tools.button')}
          </Button>
          <Button variant="ghost" onClick={() => navigate('home')}>
            {L('Bosh sahifa', 'Home', 'Главная', 'arena.home.button')}
          </Button>
        </div>
      </section>
    );
  const modes: ArenaMode[] = ['classic', 'race', 'brand'];
  // o'qituvchiga xona ochish yuqorida; talabaga avval natija va takrorlash, xona ochish (ixtiyoriy, ballsiz) pastda
  const hostSec = home.canHost && (
    <section className="ar-sec" aria-labelledby="ar-new-h">
      <div className="ar-sec-head">
        <h2 id="ar-new-h">
          {L('Xona ochish', 'Open a room', 'Открыть комнату', 'arena.open-room.title')}
        </h2>
        {!home.official && (
          <small>
            {L(
              'Foydalanuvchi ochgan xonada ball Arena reytingiga qo‘shilmaydi.',
              'Points from user-run rooms are not added to the Arena ranking.',
              'Баллы в комнатах пользователей не идут в рейтинг Арены.',
              'arena.points-from-student-run.text',
            )}
          </small>
        )}
      </div>
      <ul className="ar-modes">
        {modes.map((m) => (
          <li key={m}>
            <button
              type="button"
              className={'ar-mode m-' + m}
              onClick={() => navigate('arena/yangi/' + m)}
            >
              <ModeArt mode={m} />
              <b>{L(...MODE_INFO[m][0])}</b>
              <span>{L(...MODE_INFO[m][1])}</span>
              <span className="ar-go">
                <Plus size={15} aria-hidden="true" />
                {L('Xona ochish', 'Open a room', 'Открыть комнату', 'arena.open-room.button')}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
  return (
    <div className="ar-home">
      <section className="ar-hero" aria-labelledby="ar-hero-h">
        <div className="ar-hero-text">
          <span className="ar-kicker">
            ARENA · {L('JONLI TEST', 'LIVE QUIZ', 'ЖИВОЙ ТЕСТ', 'arena.live-quiz.text')}
          </span>
          <h1 id="ar-hero-h">
            {L(
              'Darsda birga o‘ylaymiz',
              'Think together in class',
              'Думаем вместе на уроке',
              'arena.think-together-in-class.title',
            )}
          </h1>
          <p>
            {L(
              'O‘qituvchi bergan kodni kiriting yoki QR-kodni telefon kamerasi bilan oching. Ball va vaqtni server hisoblaydi.',
              'Enter the code from your teacher or open the QR code with your phone camera. The server keeps time and score.',
              'Введите код преподавателя или откройте QR-код камерой телефона. Время и баллы считает сервер.',
              'arena.enter-code-from-teacher.text',
            )}
          </p>
          <JoinForm />
          <p className="ar-hint">
            <QrCode size={15} aria-hidden="true" />{' '}
            {L(
              'QR-kod shu sahifani kod bilan ochadi — qo‘lda yozish shart emas.',
              'The QR code opens this page with the code filled in.',
              'QR-код открывает эту страницу с уже введённым кодом.',
              'arena.qr-code-opens-this.text',
            )}
          </p>
        </div>
        <div className="ar-hero-side">
          <ArenaHeroArt />
          <div
            className="ar-points"
            title={L(
              'XP va bahodan alohida',
              'Separate from XP and grades',
              'Отдельно от XP и оценок',
              'arena.separate-from-xp-grades.aria',
            )}
          >
            <Trophy size={18} aria-hidden="true" />
            <span>
              <b>{home.points}</b>{' '}
              {L('Arena bali', 'Arena points', 'баллов Арены', 'arena.arena-points.text')}
            </span>
            <small>
              {L(
                'XP va bahoga qo‘shilmaydi',
                'Not added to XP or grades',
                'Не входит в XP и оценки',
                'arena.not-added-xp-grades.text',
              )}
            </small>
          </div>
        </div>
      </section>

      {home.active.length > 0 && (
        <section className="ar-sec" aria-labelledby="ar-active-h">
          <h2 id="ar-active-h">
            <span className="ar-live-dot" aria-hidden="true" />
            {L(
              'Faol sessiyalar',
              'Active sessions',
              'Активные сессии',
              'arena.active-sessions.title',
            )}
          </h2>
          <RoomList items={home.active} empty="" />
        </section>
      )}

      {home.official && hostSec}

      <div className="ar-cols">
        {home.recent.length > 0 && (
          <section className="ar-sec" aria-labelledby="ar-recent-h">
            <h2 id="ar-recent-h">
              <History size={18} aria-hidden="true" />
              {L(
                'Oxirgi natijalarim',
                'My recent results',
                'Мои последние результаты',
                'arena.my-recent-results.title',
              )}
            </h2>
            <RoomList items={home.recent} empty="" />
          </section>
        )}
        {home.review.length > 0 && (
          <section className="ar-sec" aria-labelledby="ar-review-h">
            <h2 id="ar-review-h">
              <BookOpen size={18} aria-hidden="true" />
              {L(
                'Takrorlash kerak mavzular',
                'Topics to review',
                'Темы для повторения',
                'arena.topics-review.title',
              )}
            </h2>
            <ul className="ar-topics">
              {home.review.map((t) => (
                <li key={t.t}>
                  <a href={'#lesson/' + t.t}>
                    <span className="ar-topic-n">{t.n}</span>
                    <span>
                      <b>{t.title}</b>
                      <small>
                        {t.wrong} {L('ta xato', 'mistakes', 'ошиб.', 'arena.mistakes.text')}
                      </small>
                    </span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {(staff || home.hosted.length > 0) && (
          <section className="ar-sec" aria-labelledby="ar-hosted-h">
            <h2 id="ar-hosted-h">
              <BarChart3 size={18} aria-hidden="true" />
              {L(
                'Oldingi sessiyalar va hisobotlar',
                'Past sessions and reports',
                'Прошлые сессии и отчёты',
                'arena.past-sessions-reports.title',
              )}
            </h2>
            <RoomList
              items={home.hosted}
              report
              empty={L(
                'Hali sessiya o‘tkazilmagan.',
                'No sessions yet.',
                'Сессий пока нет.',
                'arena.no-sessions-yet.text',
              )}
            />
          </section>
        )}
      </div>

      {!home.official && hostSec}

      <section className="ar-links" aria-label={L('Qo‘shimcha', 'More', 'Ещё', 'arena.more.aria')}>
        {home.canHost && (
          <button type="button" className="ar-link" onClick={() => navigate('arena/toplam')}>
            <Library size={20} aria-hidden="true" />
            <span>
              <b>
                {L(
                  'Savollar to‘plami',
                  'Question bank',
                  'Банк вопросов',
                  'arena.question-bank.button',
                )}
              </b>
              <small>
                {home.sets.length
                  ? home.sets.length + ' ' + L('ta to‘plam', 'sets', 'наборов', 'arena.sets.text')
                  : L(
                      'O‘z savollaringizni saqlang',
                      'Save your own questions',
                      'Сохраните свои вопросы',
                      'arena.save-own-questions.text',
                    )}
              </small>
            </span>
          </button>
        )}
        <button type="button" className="ar-link" onClick={() => navigate('arena/vositalar')}>
          <Wrench size={20} aria-hidden="true" />
          <span>
            <b>
              {L(
                'Dars vositalari',
                'Class tools',
                'Инструменты урока',
                'arena.class-tools-2.button',
              )}
            </b>
            <small>
              {L(
                'Metodlar, so‘rovnoma, so‘zlar buluti, foydali xizmatlar',
                'Methods, polls, word cloud, useful services',
                'Методы, опросы, облако слов, полезные сервисы',
                'arena.methods-polls-word-cloud.text',
              )}
            </small>
          </span>
        </button>
      </section>
      <ReportProblem kind="arena" subject={L('Arena', 'Arena', 'Арена', 'arena.arena.text')} />
    </div>
  );
}
