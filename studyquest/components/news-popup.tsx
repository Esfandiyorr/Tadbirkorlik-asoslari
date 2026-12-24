'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { dueText, tr } from '@/lib/points';
import { PROMO_KIND } from '@/lib/promo';
import { liveNewsId } from '@/lib/live-quiz';
import { SitePicture } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import type { Vars } from '@/lib/cms/runtime';
import {
  GATE_MS,
  navigate,
  useNews,
  useTick,
  useHash,
  hm,
  when,
  left,
  liveState,
  gamePath,
  gameName,
  localSeen,
  canJoinLive,
  markLocalSeen,
  Pop,
} from './announcements';

export function NewsPopup() {
  const { data, lang, request } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { data: d, now } = useNews();
  const hash = useHash();
  const signedIn = !!data?.user;
  const [seen, setSeen] = useState<Set<string> | null>(null),
    [later, setLater] = useState<Set<string>>(() => new Set()),
    [busy, setBusy] = useState(false);
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const mine = new Set(localSeen());
      if (signedIn)
        try {
          const r = await request('/api/platform?view=newsSeen');
          if (r.ok) for (const id of ((await r.json()).seen || []) as string[]) mine.add(id);
        } catch {}
      if (live) setSeen(mine);
    })();
    return () => {
      live = false;
    };
  }, [signedIn, request]);
  useEffect(() => {
    const on = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      setSeen((s) => new Set(s || []).add(id));
    };
    window.addEventListener('sq-news-seen', on);
    return () => window.removeEventListener('sq-news-seen', on);
  }, []);
  /** Ko'rildi: shu brauzerda va (kirgan bo'lsa) serverda — boshqa qurilmada ham chiqmaydi. */
  const markRead = useCallback(
    async (id: string) => {
      markLocalSeen(id);
      if (signedIn)
        await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'newsSeen', input: { id } }),
        }).catch(() => {});
      setSeen((s) => new Set(s).add(id));
    },
    [signedIn, request],
  );
  // ⚡ jonli test tuzilgan bo'lsa — talaba va o'qituvchiga birinchi bo'lib (o'yinni tuzgan administratorga emas).
  // Jonli testga mustaqil o'quvchi ham qatnashadi (server orqali); Yozuv marafoni — hozircha guruh talabalari uchun.
  const u = data?.user,
    game = d?.live && canJoinLive(u, d.live) && now() < d.live.end ? d.live : null;
  const pops: Pop[] = [
    ...(game ? [{ id: liveNewsId(game), at: Number.MAX_SAFE_INTEGER, live: game }] : []),
    ...(d?.news || []).filter((x) => x.pop),
    ...(d?.promo || []).filter((x) => x.pop).map((x) => ({ ...x, promo: x })),
  ];
  const queue = pops
    .filter((x) => seen && !seen.has(x.id) && !later.has(x.id))
    .sort((a, b) => b.at - a.at);
  const item = queue[0];
  useEffect(() => {
    if (item) okRef.current?.focus();
  }, [item?.id]);
  useEffect(() => {
    if (!item) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (item.promo || item.live) void markRead(item.id);
      else setLater((s) => new Set(s).add(item.id));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [item, markRead]);
  if (!item || hash.startsWith('#arena')) return null;
  async function read() {
    if (!item) return;
    setBusy(true);
    await markRead(item.id);
    setBusy(false);
  }
  const external = item.link?.startsWith('http');
  const kind = item.promo ? PROMO_KIND[item.promo.kind] || PROMO_KIND.other : null;
  if (item.live) {
    // ⚡ bir martalik e'lon: tuzilgan jonli test (vaqti, savollar soni, eslatma) — «Tushunarli» yoki «×» bilan yopiladi
    const g = item.live,
      n = now(),
      st = liveState(g, n),
      yz = g.type === 'yz',
      race = g.type === 'race';
    const go = () => {
      void markRead(item.id);
      navigate(gamePath(g));
    };
    return createPortal(
      <div className="modal-backdrop news-pop-backdrop">
        <section
          className="news-pop is-live"
          role="dialog"
          aria-modal="true"
          aria-labelledby="news-pop-h"
          aria-describedby="news-pop-t"
        >
          <header>
            <span className="news-pop-kicker">
              <i className="news-ping" aria-hidden="true" />
              {yz
                ? '⌨️ ' +
                  L('YOZUV MARAFONI', 'TYPING RACE', 'МАРАФОН ПЕЧАТИ', 'news.typing-race-2.text')
                : race
                  ? '🏁 ' +
                    L('JAMOAVIY POYGA', 'TEAM RACE', 'КОМАНДНАЯ ГОНКА', 'news.team-race-2.text')
                  : '⚡ ' + L('JONLI TEST', 'LIVE QUIZ', 'ЖИВОЙ ТЕСТ', 'news.live-quiz-2.text')}
              {queue.length > 1 && <em>1 / {queue.length}</em>}
            </span>
            <button
              type="button"
              className="news-pop-x"
              aria-label={L('Yopish', 'Close', 'Закрыть', 'news.close-3.aria')}
              title={L('Yopish', 'Close', 'Закрыть', 'news.close-4.aria')}
              onClick={() => void read()}
            >
              <X size={20} />
            </button>
          </header>
          <div className="news-pop-live-ic" aria-hidden="true">
            {yz ? '⌨️' : race ? '🏁' : '🎮'}
          </div>
          <h2 id="news-pop-h">
            {st === 'live'
              ? gameName(g, lang) + ' ' + L('ketmoqda!', 'is on!', 'идёт!', 'news.on.title')
              : gameName(g, lang) + ' — ' + when(g.start, lang, n)}
          </h2>
          <p id="news-pop-t" className="news-pop-text">
            {st === 'live'
              ? L(
                  'O‘yin boshlandi — hali ham kirib ko‘rishingiz mumkin.',
                  'The game has started — you can still look in.',
                  'Игра началась — ещё можно заглянуть.',
                  'news.game-has-started-can.text',
                )
              : L(
                  'Qo‘shilish {open} da ochiladi, boshlanishi soat {start} da. Vaqtida kiring!',
                  'Joining opens at {open}, the start is at {start}. Be on time!',
                  'Вход откроется в {open}, старт в {start}. Не опаздывайте!',
                  'news.joining-opens-at-start.text',
                  { open: hm(g.open), start: hm(g.start) },
                )}
          </p>
          <ul className="news-pop-facts">
            {race ? (
              <>
                <li>
                  👥{' '}
                  {L(
                    'Jamoalarga avtomatik bo‘linadi: 2–5 kishidan',
                    'Automatic teams of 2–5',
                    'Автоматические команды по 2–5',
                    'news.automatic-teams-2-5.text',
                  )}
                </li>
                <li>
                  ❓{' '}
                  {L(
                    '1–10-mavzulardan savollar',
                    'Questions from topics 1–10',
                    'Вопросы по темам 1–10',
                    'news.questions-from-topics-1.text',
                  )}
                </li>
              </>
            ) : yz ? (
              <li>
                🏆{' '}
                {L(
                  '1–3-o‘rinlarga ball',
                  'Points for places 1–3',
                  'Баллы за 1–3 места',
                  'news.points-for-places-1.text',
                )}
              </li>
            ) : (
              <>
                <li>
                  ❓ {g.nq || 10} {L('ta savol', 'questions', 'вопросов', 'news.questions.text')}
                  {g.qsec
                    ? ' · ' +
                      L(
                        'har biriga {qsec} soniya',
                        '{qsec} s each',
                        'по {qsec} сек.',
                        'news.s-each.text',
                        { qsec: g.qsec },
                      )
                    : ''}
                </li>
                <li>
                  🏆{' '}
                  {L(
                    'Reyting balli beriladi',
                    'Rating points',
                    'Баллы рейтинга',
                    'news.rating-points.text',
                  )}
                </li>
              </>
            )}
            {st !== 'live' && (
              <li>
                ⏱ {L('Boshlanishiga', 'Starts in', 'До старта', 'news.starts-in-2.text')}{' '}
                {left(g.start - n, lang)}
              </li>
            )}
          </ul>
          {g.note && <p className="news-pop-note">📝 {g.note}</p>}
          <div className="news-pop-actions">
            <button
              ref={okRef}
              type="button"
              className="news-pop-ok"
              disabled={busy}
              onClick={() => void read()}
            >
              ✓ {L('Tushunarli', 'Got it', 'Понятно', 'news.got-it.button')}
            </button>
            {st !== 'wait' && (
              <button type="button" className="news-pop-link" onClick={go}>
                {st === 'live'
                  ? '👀 ' +
                    L('O‘yinni ochish', 'Open the game', 'Открыть игру', 'news.open-game.button')
                  : '🎮 ' +
                    L(
                      'O‘yinga kirish',
                      'Enter the game',
                      'Войти в игру',
                      'news.enter-game.button',
                    )}{' '}
                →
              </button>
            )}
          </div>
          <small className="news-pop-hint">
            {L(
              'Bu e’lon bir marta chiqadi. Boshlanishiga 20 daqiqa qolganda ekran burchagida eslatma chiqadi; o‘yin yon menyudagi e’lonlar oynasida ham turadi.',
              'This notice pops up only once. 20 minutes before the start a reminder appears in the corner; the game also stays in the side announcements box.',
              'Это объявление всплывает один раз. За 20 минут до старта в углу появится напоминание; игра также есть в окне объявлений в боковом меню.',
              'news.this-notice-pops-up.text',
            )}
          </small>
        </section>
      </div>,
      document.body,
    );
  }
  return createPortal(
    <div className="modal-backdrop news-pop-backdrop">
      <section
        className={'news-pop' + (item.promo ? ' is-promo' : '')}
        role="dialog"
        aria-modal="true"
        aria-labelledby="news-pop-h"
        aria-describedby="news-pop-t"
      >
        <header>
          <span className="news-pop-kicker">
            <i className="news-ping" aria-hidden="true" />
            {kind
              ? kind.icon +
                ' ' +
                L('YANGI TAKLIF', 'NEW OFFER', 'НОВОЕ ПРЕДЛОЖЕНИЕ', 'news.new-offer.text') +
                ' · ' +
                tr(lang, ...kind.name)
              : '📢 ' +
                L(
                  'YANGI E’LON',
                  'NEW ANNOUNCEMENT',
                  'НОВОЕ ОБЪЯВЛЕНИЕ',
                  'news.new-announcement.text',
                )}
            {queue.length > 1 && <em>1 / {queue.length}</em>}
          </span>
          <button
            type="button"
            className="news-pop-x"
            aria-label={
              item.promo
                ? L('Yopish', 'Close', 'Закрыть', 'news.close-5.aria')
                : L('Keyinroq o‘qiyman', 'Read later', 'Прочитаю позже', 'news.read-later.aria')
            }
            title={
              item.promo
                ? L('Yopish', 'Close', 'Закрыть', 'news.close-6.aria')
                : L('Keyinroq o‘qiyman', 'Read later', 'Прочитаю позже', 'news.read-later-2.aria')
            }
            onClick={() => (item.promo ? void read() : setLater((s) => new Set(s).add(item.id)))}
          >
            <X size={20} />
          </button>
        </header>
        <SitePicture
          className="news-pop-img"
          imageKey={visualPath(item.promo ? 'promo' : 'news', item.id)}
          original={item.img}
        />
        <h2 id="news-pop-h">
          {item.h || L('E’lon', 'Announcement', 'Объявление', 'news.announcement-2.title')}
        </h2>
        {item.t && (
          <p id="news-pop-t" className="news-pop-text">
            {item.t}
          </p>
        )}
        <small className="news-pop-date">
          {L('Joylangan', 'Posted', 'Опубликовано', 'news.posted-2.text')}:{' '}
          {dueText(item.at, lang, now()).date}
          {item.promo && item.until
            ? ' · ' +
              dueText(item.until, lang, now()).date +
              L(' gacha', ' until', ' до', 'news.until.text')
            : ''}
        </small>
        <div className="news-pop-actions">
          <button
            ref={okRef}
            type="button"
            className="news-pop-ok"
            disabled={busy}
            onClick={() => void read()}
          >
            ✓{' '}
            {item.promo
              ? L('Ko‘rdim', 'Got it', 'Понятно', 'news.got-it-2.button')
              : L('O‘qildi', 'Read', 'Прочитано', 'news.read.button')}
          </button>
          {item.link && (
            <a
              className="news-pop-link"
              href={item.link}
              onClick={() => void read()}
              {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              {item.cta || L('Batafsil', 'Learn more', 'Подробнее', 'news.learn-more-4.label')} →
            </a>
          )}
        </div>
        <small className="news-pop-hint">
          {item.promo
            ? L(
                'Bu taklif katta bo‘lib faqat bir marta chiqadi — keyin yon menyudagi 2-e’lon oynasida turadi.',
                'This offer pops up only once — then it stays in the second box of the side menu.',
                'Это предложение всплывает только один раз — затем оно остаётся во втором окне бокового меню.',
                'news.this-offer-pops-up.text',
              )
            : L(
                '«O‘qildi» bosilgach, e’lon e’lonlar oynasida qoladi va katta bo‘lib boshqa chiqmaydi.',
                'After “Read”, the announcement stays in the announcements box and will not pop up again.',
                'После «Прочитано» объявление останется в окне объявлений и больше не всплывёт.',
                'news.after-read-announcement-stays.text',
              )}
        </small>
      </section>
    </div>,
    document.body,
  );
}

/** Jonli test boshlanishidan 20 daqiqa oldin — tugaguncha: ekran burchagida kichik «⚡ Jonli test» kartochkasi
   (arenadan tashqari). Talaba ham, o'qituvchi ham istalgan payt yopadi — shu o'yin uchun boshqa chiqmaydi;
   keyin kirmoqchi bo'lsa, yon menyudagi e'lonlar oynasida «O'yinga kirish» tugmasi bor. */
export function LiveGate() {
  const { data, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { data: d, now } = useNews();
  const hash = useHash();
  const u = data?.user,
    staff = u?.role === 'teacher' || u?.role === 'admin';
  const g = d?.live || null,
    student = !!g && u?.role === 'student' && canJoinLive(u, g),
    n = now(),
    on = !!g && n >= g.start - GATE_MS && n < g.end;
  useTick(!!g && g.start - n < GATE_MS + 60000);
  const [closed, setClosed] = useState('');
  useEffect(() => {
    try {
      setClosed(sessionStorage.getItem('sq-khgate') || '');
    } catch {}
  }, []);
  if (!g || !on || (!student && !staff) || hash.startsWith('#arena') || closed === g.d) return null;
  const st = liveState(g, n),
    yz = g.type === 'yz',
    race = g.type === 'race';
  const head = race
    ? st === 'live'
      ? L(
          'Jamoaviy poyga ketmoqda!',
          'The team race is on!',
          'Командная гонка идёт!',
          'news.team-race-on.text',
        )
      : L(
          'Bugun jonli test o‘rniga — jamoaviy poyga!',
          'Today: a team race instead of the live quiz!',
          'Сегодня вместо живого теста — командная гонка!',
          'news.today-team-race-instead.text',
        )
    : yz
      ? st === 'live'
        ? L(
            'Yozuv marafoni ketmoqda!',
            'The typing race is on!',
            'Марафон печати идёт!',
            'news.typing-race-on.text',
          )
        : L(
            'Yozuv marafoni bor!',
            'There is a typing race!',
            'Скоро марафон печати!',
            'news.there-typing-race.text',
          )
      : st === 'live'
        ? L(
            'Jonli test ketmoqda!',
            'The live quiz is on!',
            'Живой тест идёт!',
            'news.live-quiz-on.text',
          )
        : L(
            'Jonli test bor!',
            'There is a live quiz!',
            'Скоро живой тест!',
            'news.there-live-quiz.text',
          );
  const sub =
    st === 'wait'
      ? L(
          'Qo‘shilish {open} da ochiladi · boshlanishi {start}',
          'Joining opens at {open}, start at {start}',
          'Вход с {open}, старт в {start}',
          'news.joining-opens-at-start-2.text',
          { open: hm(g.open), start: hm(g.start) },
        )
      : st === 'lobby'
        ? L(
            'Lobbi ochiq — qo‘shilishingiz mumkin.',
            'The lobby is open — you can join.',
            'Лобби открыто — можно войти.',
            'news.lobby-open-can-join.text',
          )
        : L(
            'Hali ham qo‘shilib ko‘rish mumkin.',
            'You can still look in.',
            'Ещё можно заглянуть.',
            'news.can-still-look-in.text',
          );
  const close = () => {
    try {
      sessionStorage.setItem('sq-khgate', g.d);
    } catch {}
    setClosed(g.d);
  };
  return createPortal(
    <section className={'kh-pop is-' + st} role="dialog" aria-labelledby="kh-pop-h">
      <button
        type="button"
        className="kh-pop-x"
        onClick={close}
        aria-label={L('Yopish', 'Close', 'Закрыть', 'news.close-7.aria')}
        title={L('Yopish', 'Close', 'Закрыть', 'news.close-8.aria')}
      >
        <X size={16} />
      </button>
      <div className="kh-pop-ic" aria-hidden="true">
        {race ? '🏁' : yz ? (st === 'live' ? '🏃' : '⌨️') : st === 'live' ? '🎮' : '⚡'}
      </div>
      <div className="kh-pop-body">
        <h2 id="kh-pop-h">{head}</h2>
        <p>{sub}</p>
        <p className="kh-pop-meta">
          {st !== 'live' && <b>⏱ {left(g.start - n, lang)}</b>}
          {race
            ? ' 👥 ' +
              L(
                'jamoalar avtomatik: 2–5 kishidan',
                'automatic teams of 2–5',
                'автокоманды по 2–5',
                'news.automatic-teams-2-5-2.text',
              )
            : yz
              ? ' 🏆 ' +
                L(
                  '1–3-o‘rinlarga ball',
                  'points for places 1–3',
                  'баллы за 1–3 места',
                  'news.points-for-places-1-2.text',
                )
              : ' ' +
                (g.nq || 10) +
                ' ' +
                L('ta savol', 'questions', 'вопросов', 'news.questions-2.text') +
                ' · 🏆 ' +
                L('reyting balli', 'rating points', 'баллы рейтинга', 'news.rating-points-2.text')}
        </p>
        {g.note && <p className="kh-pop-note">{g.note}</p>}
        <div className="kh-pop-actions">
          <Button size="sm" className="kh-pop-btn" onClick={() => navigate(gamePath(g))}>
            {st === 'live'
              ? '👀 ' +
                L('O‘yinni ochish', 'Open the game', 'Открыть игру', 'news.open-game-2.button')
              : race
                ? '🏁 ' +
                  L('Poygaga kirish', 'Join the race', 'Войти в гонку', 'news.join-race.button')
                : yz
                  ? '⌨️ ' +
                    L('Poygaga kirish', 'Enter the race', 'Войти в гонку', 'news.enter-race.button')
                  : '🎮 ' +
                    L(
                      'O‘yinga kirish',
                      'Enter the game',
                      'Войти в игру',
                      'news.enter-game-2.button',
                    )}
          </Button>
          <button type="button" className="kh-pop-later" onClick={close}>
            {L('Qatnashmayman', 'Not now', 'Не сейчас', 'news.not-now.button')}
          </button>
        </div>
      </div>
    </section>,
    document.body,
  );
}
