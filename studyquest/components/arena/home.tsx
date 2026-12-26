'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  History,
  KeyRound,
  Megaphone,
  Wrench,
} from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { ReportProblem } from '../report-problem';
import { ArenaHeroArt } from './art';
import { tri, useArenaApi } from './api';
import { GameCard, NewSetTile, SetTile } from './cards';
import { ArenaProfile } from './profile';
import { CODE_RE, type ArenaMode } from '@/lib/arena/core';
import { ARENA_SECTIONS } from '@/lib/arena/games';
import type { ArenaHome as Home, ArenaRoomCard } from '@/lib/arena/types';

/* 🏟 Arena bosh sahifasi: chapda — kod bilan qatnashish, bo'limlar bo'yicha o'yin kartalari va savollar blankasi;
   o'ngda — profil (daraja, nishonlar, yo'llar). O'yinlar ro'yxati — lib/arena/games.ts: yangi o'yin o'sha yerga
   bitta yozuv bo'lib qo'shiladi. Foydalanuvchi ham o'yin tashkil etadi — uning xonasida ball reytingga
   qo'shilmaydi. */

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
    ['Logoni top', 'Guess the logo', 'Угадай логотип'],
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
export const when = (at: number) => {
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
  const { lang } = useApp();
  const L = tri(lang);
  const { home, err, reload } = useHome();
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
  return (
    <div className="ar-hub">
      <div className="ar-hub-main">
        <section className="ar-hero" aria-labelledby="ar-hero-h">
          <div className="ar-hero-text">
            <span className="ar-kicker">ARENA</span>
            <h1 id="ar-hero-h">
              {L(
                'O‘ynang, bellashing, tashkil eting',
                'Play, compete, host',
                'Играйте, соревнуйтесь, проводите',
                'arena.play-compete-host.title',
              )}
            </h1>
            <p>
              {L(
                'Kodi bo‘lsa — hoziroq qatnashing. Yoki o‘yinni tanlab, do‘stlarni o‘zingiz chaqiring.',
                'Have a code? Join right now. Or pick a game and invite your friends.',
                'Есть код — присоединяйтесь. Или выберите игру и позовите друзей.',
                'arena.have-code-join-right.text',
              )}
            </p>
          </div>
          <JoinForm />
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

        {ARENA_SECTIONS.filter((x) => x.games.length > 0).map((x, i) => (
          <section key={x.id} className="ar-sec" aria-labelledby={'ar-s-' + x.id}>
            <h2 id={'ar-s-' + x.id}>{L(...x.name)}</h2>
            <ul className="ar-games">
              {x.games.map((g) => (
                <li key={g.id}>
                  <GameCard game={g} eager={i === 0} />
                </li>
              ))}
            </ul>
          </section>
        ))}

        <section className="ar-sec" aria-labelledby="ar-bank-h">
          <div className="ar-sec-head">
            <h2 id="ar-bank-h">
              {L(
                'Savollar blankasi',
                'Question sets',
                'Бланки вопросов',
                'arena.question-sets.title',
              )}
            </h2>
            <a className="ar-more" href="#arena/blanka">
              {L('Hammasi', 'See all', 'Все', 'arena.see-all.label')}{' '}
              <ArrowRight size={15} aria-hidden="true" />
            </a>
          </div>
          <ul className="ar-sets">
            <li>
              <NewSetTile />
            </li>
            {home.bank.slice(0, 5).map((x) => (
              <li key={x.id}>
                <SetTile set={x} to={'arena/blanka/' + x.id} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ArenaProfile home={home} />

      {(home.recent.length > 0 || home.review.length > 0) && (
        <div className="ar-cols ar-hub-wide">
          {home.recent.length > 0 && <Recent home={home} max={5} />}
          {home.review.length > 0 && <Review home={home} />}
        </div>
      )}
      <div className="ar-hub-foot ar-hub-wide">
        {home.topics.length > 0 && (
          <a href="#arena/yangi/classic/mavzular">
            <Megaphone size={15} aria-hidden="true" />{' '}
            {L(
              'Kurs mavzularidan jonli test o‘tkazish',
              'Run a live quiz from course topics',
              'Живой тест по темам курса',
              'arena.run-live-quiz-from.label',
            )}
          </a>
        )}
        <ReportProblem kind="arena" subject={L('Arena', 'Arena', 'Арена', 'arena.arena.text')} />
      </div>
    </div>
  );
}

function Recent({ home, max }: { home: Home; max: number }) {
  const { lang } = useApp();
  const L = tri(lang);
  return (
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
      <RoomList
        items={home.recent.slice(0, max)}
        empty={L(
          'Hali o‘yin o‘ynamagansiz.',
          'You have not played yet.',
          'Вы ещё не играли.',
          'arena.have-not-played-yet.text',
        )}
      />
    </section>
  );
}

function Review({ home }: { home: Home }) {
  const { lang } = useApp();
  const L = tri(lang);
  return (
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
  );
}

/** «O'yinlarim va hisobotlar»: o'ynagan va tashkil etgan o'yinlari. */
export function ArenaGames() {
  const { lang } = useApp();
  const L = tri(lang);
  const { home, err, reload } = useHome();
  return (
    <div className="ar-home">
      <header className="ar-room-head">
        <Button variant="ghost" onClick={() => navigate('arena')}>
          <ArrowLeft size={18} /> Arena
        </Button>
        <div className="ar-room-title">
          <h1>
            {L(
              'O‘yinlarim va hisobotlar',
              'My games and reports',
              'Мои игры и отчёты',
              'arena.my-games-reports.title',
            )}
          </h1>
        </div>
      </header>
      {err && (
        <div className="panel ar-panel" role="alert">
          <p>{err}</p>
          <Button variant="outline" onClick={reload}>
            {L('Qayta urinish', 'Try again', 'Повторить', 'arena.try-again-2.button')}
          </Button>
        </div>
      )}
      {!home && !err && <div className="skeleton h-40" />}
      {home && (
        <div className="ar-cols">
          <Recent home={home} max={12} />
          <section className="ar-sec" aria-labelledby="ar-hosted-h">
            <h2 id="ar-hosted-h">
              <BarChart3 size={18} aria-hidden="true" />
              {L(
                'Men tashkil etgan o‘yinlar',
                'Games I hosted',
                'Игры, которые я провёл(а)',
                'arena.games-i-hosted.title',
              )}
            </h2>
            <RoomList
              items={home.hosted}
              report
              empty={L(
                'Hali o‘yin tashkil etmagansiz.',
                'You have not hosted a game yet.',
                'Вы ещё не проводили игр.',
                'arena.have-not-hosted-game.text',
              )}
            />
          </section>
        </div>
      )}
    </div>
  );
}
