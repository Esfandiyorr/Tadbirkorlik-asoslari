'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Library, Play } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { MODE_INFO } from './home';
import { GameCover, SetAuthor, SetCover } from './cards';
import { localQuizzes, tri, useArenaApi, type LocalQuiz } from './api';
import { ARENA, type ArenaMode, type ArenaShow } from '@/lib/arena/core';
import { SET_ID, type BankSet } from '@/lib/arena/bank';
import { MODE_GAME } from '@/lib/arena/games';
import type { ArenaHome, ArenaSetCard } from '@/lib/arena/types';

/* 🏟 O'yin tashkil etish: tur (Jonli test, Jamoaviy poyga, Logoni top), savollar (blanka, xohlasa kurs mavzulari yoki
   qurilmadagi testi), kim o'ynaydi (do'stlar bilan — kod va havola; yoki bir o'zi), vaqt va natija ko'rinishi.
   Hamma narsa serverda yana tekshiriladi (ruxsat, guruh, blanka va mavzuga kirish). */

type Source = 'topics' | 'set' | 'local';

export function ArenaCreate({ mode: initialMode, from }: { mode?: string; from?: string }) {
  const { lang, toast, data } = useApp();
  const L = tri(lang);
  const { get, post } = useArenaApi();
  const [home, setHome] = useState<ArenaHome | null>(null);
  const [mode, setMode] = useState<ArenaMode>(
    initialMode === 'race' || initialMode === 'brand' ? initialMode : 'classic',
  );
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<Source>(from === 'mavzular' ? 'topics' : 'set');
  const [topics, setTopics] = useState<string[]>([]);
  const [picked, setPicked] = useState<ArenaSetCard | null>(null);
  const [solo, setSolo] = useState(false);
  const [play, setPlay] = useState<boolean | null>(null);
  const [nick, setNick] = useState('');
  const [localId, setLocalId] = useState('');
  const [count, setCount] = useState(10);
  const [perQ, setPerQ] = useState(20);
  const [groups, setGroups] = useState('');
  const [show, setShow] = useState<ArenaShow>('each');
  const [teams, setTeams] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const local = useMemo<LocalQuiz[]>(
    () => (typeof window === 'undefined' ? [] : localQuizzes()),
    [],
  );
  const staff = data?.user?.role === 'teacher' || data?.user?.role === 'admin';
  useEffect(() => {
    get<ArenaHome>()
      .then(setHome)
      .catch((e: Error) => setErr(e.message));
    if (from && SET_ID.test(from))
      get<BankSet>('?blanka=' + from)
        .then((v) => {
          setPicked(v.set);
          setCount(Math.min(ARENA.maxQ, v.set.n));
        })
        .catch((e: Error) => setErr(e.message));
  }, [get, from]);
  const alone = solo && mode !== 'race';
  // o'qituvchi odatda boshqaradi; foydalanuvchi esa do'stlari bilan o'zi ham o'ynaydi
  const joins = play ?? !staff;

  const available =
    mode === 'brand'
      ? ARENA.maxQ
      : source === 'topics'
        ? (home?.topics || []).filter((t) => topics.includes(t.t)).reduce((s, t) => s + t.count, 0)
        : source === 'set'
          ? picked?.n || 0
          : local.find((x) => x.id === localId)?.qs.length || 0;
  const max = Math.min(ARENA.maxQ, available);
  const ready =
    mode === 'brand' ||
    (source === 'topics' ? topics.length > 0 : source === 'set' ? !!picked : !!localId);
  const minOk = max >= ARENA.minQ;
  // foydalanuvchida bir vaqtda bitta ochiq xona: yangisini ochishdan oldin eskisiga o'tish yo'li ko'rsatiladi
  const opened = staff || alone ? undefined : home?.active.find((r) => r.own && !r.solo);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr('');
    const n = Math.max(ARENA.minQ, Math.min(count, max || count));
    const lq = local.find((x) => x.id === localId);
    try {
      const r = await post<{ room: string }>({
        op: 'create',
        mode,
        title: title.trim() || (source === 'local' && lq ? lq.title : ''),
        ...(mode === 'brand'
          ? { source: 'brand' }
          : source === 'topics'
            ? { source: 'topics', topics }
            : source === 'set'
              ? { source: 'set', set: picked?.id }
              : { source: 'custom', custom: lq?.qs || [] }),
        count: n,
        perQ,
        groups: groups
          .split(/[,;\n]/)
          .map((g) => g.trim())
          .filter(Boolean)
          .slice(0, 20),
        show,
        teams: mode === 'race' ? teams : 0,
        ...(alone ? { solo: true } : { play: joins }),
        ...((alone || joins) && nick.trim() ? { nick: nick.trim() } : {}),
      });
      navigate('arena/xona/' + r.room);
    } catch (e) {
      setErr((e as Error).message);
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const modes: ArenaMode[] = ['classic', 'race', 'brand'];
  return (
    <div className="ar-create">
      <header className="ar-room-head">
        <Button variant="ghost" onClick={() => navigate('arena')}>
          <ArrowLeft size={18} /> Arena
        </Button>
        <div className="ar-room-title">
          <h1>
            {L('O‘yin tashkil etish', 'Host a game', 'Провести игру', 'arena.host-game.title')}
          </h1>
          <small>
            {home && (!home.official || alone || joins)
              ? L(
                  'Natija shu o‘yinda ko‘rinadi, Arena baliga qo‘shilmaydi.',
                  'Results are shown in this game and are not added to Arena points.',
                  'Результат виден в этой игре и не идёт в баллы Арены.',
                  'arena.results-shown-in-this.text',
                )
              : L(
                  'Rasmiy o‘yin: Arena bali yoziladi (XP va bahodan alohida).',
                  'Official game: Arena points are recorded (separate from XP and grades).',
                  'Официальная игра: баллы Арены записываются (отдельно от XP и оценок).',
                  'arena.official-game-arena-points.text',
                )}
          </small>
        </div>
      </header>
      {!home && !err && <div className="skeleton h-40" />}
      {home && !home.canHost && (
        <p className="panel ar-panel">
          {L(
            'Xona ochish yopiq.',
            'Opening rooms is closed.',
            'Открытие комнат закрыто.',
            'arena.opening-rooms-closed.text',
          )}
        </p>
      )}
      {home?.canHost && (
        <form className="ar-form panel" onSubmit={submit}>
          <fieldset className="ar-field">
            <legend>{L('O‘yin', 'Game', 'Игра', 'arena.game.label')}</legend>
            <div className="ar-seg ar-seg-modes" role="radiogroup">
              {modes.map((m) => (
                <label key={m} className={'ar-seg-opt' + (mode === m ? ' is-on' : '')}>
                  <input
                    type="radio"
                    name="mode"
                    value={m}
                    checked={mode === m}
                    onChange={() => setMode(m)}
                  />
                  <span className="ar-cover">
                    <GameCover id={MODE_GAME[m]} />
                  </span>
                  <b>{L(...MODE_INFO[m][0])}</b>
                </label>
              ))}
            </div>
            <p className="ar-hint">{L(...MODE_INFO[mode][1])}</p>
          </fieldset>

          {mode !== 'race' && (
            <fieldset className="ar-field">
              <legend>
                {L('Kim o‘ynaydi', 'Who plays', 'Кто играет', 'arena.who-plays.label')}
              </legend>
              <div className="ar-seg" role="radiogroup">
                {(
                  [
                    [
                      false,
                      L('Do‘stlar bilan', 'With friends', 'С друзьями', 'arena.with-friends.text'),
                      L(
                        'Kod va havola bilan qo‘shilishadi',
                        'They join with a code or a link',
                        'Входят по коду или ссылке',
                        'arena.they-join-with-code.text',
                      ),
                    ],
                    [
                      true,
                      L('Bir o‘zim', 'Just me', 'Только я', 'arena.just-me.text'),
                      L(
                        'Darhol boshlanadi',
                        'Starts right away',
                        'Начнётся сразу',
                        'arena.starts-right-away.text',
                      ),
                    ],
                  ] as [boolean, string, string][]
                ).map(([v, t, d]) => (
                  <label key={String(v)} className={'ar-seg-opt' + (solo === v ? ' is-on' : '')}>
                    <input
                      type="radio"
                      name="who"
                      checked={solo === v}
                      onChange={() => setSolo(v)}
                    />
                    <b>{t}</b>
                    <small>{d}</small>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {!alone && (
            <label className="ar-field">
              <span>
                {L(
                  'Sarlavha (ixtiyoriy)',
                  'Title (optional)',
                  'Название (необязательно)',
                  'arena.title-optional.label',
                )}
              </span>
              <input
                value={title}
                maxLength={80}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={L(
                  'Masalan: 3-mavzu takrori',
                  'e.g. Topic 3 review',
                  'Напр.: повтор темы 3',
                  'arena.e-g-topic-3.placeholder',
                )}
              />
            </label>
          )}

          {mode !== 'brand' && (
            <fieldset className="ar-field">
              <legend>{L('Savollar', 'Questions', 'Вопросы', 'arena.questions-2.label')}</legend>
              <div className="ar-seg" role="radiogroup">
                {(
                  [
                    [
                      'set',
                      L(
                        'Savollar blankasi',
                        'Question set',
                        'Бланк вопросов',
                        'arena.question-set.text',
                      ),
                    ],
                    ...(home.topics.length
                      ? [
                          [
                            'topics',
                            L(
                              'Kurs mavzulari',
                              'Course topics',
                              'Темы курса',
                              'arena.course-topics.text',
                            ),
                          ],
                        ]
                      : []),
                    ...(local.length
                      ? [
                          [
                            'local',
                            L(
                              'Mening testlarim (shu qurilmada)',
                              'My quizzes (this device)',
                              'Мои тесты (на устройстве)',
                              'arena.my-quizzes-this-device.text',
                            ),
                          ],
                        ]
                      : []),
                  ] as [Source, string][]
                ).map(([v, t]) => (
                  <label key={v} className={'ar-seg-opt' + (source === v ? ' is-on' : '')}>
                    <input
                      type="radio"
                      name="src"
                      value={v}
                      checked={source === v}
                      onChange={() => setSource(v)}
                    />
                    <b>{t}</b>
                  </label>
                ))}
              </div>
              {source === 'topics' && (
                <ul className="ar-topic-pick">
                  {home.topics.map((t) => (
                    <li key={t.t}>
                      <label>
                        <input
                          type="checkbox"
                          checked={topics.includes(t.t)}
                          onChange={(e) =>
                            setTopics((xs) =>
                              e.target.checked
                                ? [...xs, t.t].slice(0, 20)
                                : xs.filter((x) => x !== t.t),
                            )
                          }
                        />
                        <span className="ar-topic-n">{t.n}</span>
                        <span>{t.title}</span>
                        <small>{t.count}</small>
                      </label>
                    </li>
                  ))}
                  {!home.topics.length && (
                    <li className="ar-empty">
                      {L(
                        'Savolli mavzu topilmadi.',
                        'No topics with questions.',
                        'Нет тем с вопросами.',
                        'arena.no-topics-with-questions.empty',
                      )}
                    </li>
                  )}
                </ul>
              )}
              {source === 'set' && picked && (
                <div className="ar-picked">
                  <SetCover cat={picked.cat} cover={picked.cover} eager />
                  <span>
                    <b>{picked.title}</b>
                    <small>
                      {L('{n} savol', '{n} questions', '{n} вопр.', 'arena.questions.text', {
                        n: picked.n,
                      })}{' '}
                      · <SetAuthor set={picked} />
                    </small>
                  </span>
                  <Button type="button" size="sm" variant="outline" onClick={() => setPicked(null)}>
                    {L(
                      'Boshqasini tanlash',
                      'Pick another',
                      'Выбрать другой',
                      'arena.pick-another.button',
                    )}
                  </Button>
                </div>
              )}
              {source === 'set' && !picked && (
                <>
                  <ul className="ar-picks">
                    {[...home.sets, ...home.bank.filter((x) => !x.mine)]
                      .filter((x) => x.n >= ARENA.minQ)
                      .slice(0, 8)
                      .map((x) => (
                        <li key={x.id}>
                          <button
                            type="button"
                            className="ar-pick"
                            onClick={() => {
                              setPicked(x);
                              setCount(Math.min(ARENA.maxQ, x.n));
                            }}
                          >
                            <SetCover cat={x.cat} cover={x.cover} />
                            <span>
                              <b>{x.title}</b>
                              <small>
                                {L(
                                  '{n} savol',
                                  '{n} questions',
                                  '{n} вопр.',
                                  'arena.questions-2.text',
                                  {
                                    n: x.n,
                                  },
                                )}{' '}
                                · <SetAuthor set={x} />
                              </small>
                            </span>
                          </button>
                        </li>
                      ))}
                  </ul>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="ar-start"
                    onClick={() =>
                      navigate(mode === 'race' ? 'arena/blanka/poyga' : 'arena/blanka')
                    }
                  >
                    <Library size={15} />{' '}
                    {L(
                      'Butun kutubxona',
                      'Whole library',
                      'Вся библиотека',
                      'arena.whole-library.button',
                    )}
                  </Button>
                </>
              )}
              {source === 'local' && (
                <select
                  value={localId}
                  onChange={(e) => setLocalId(e.target.value)}
                  aria-label={L('Test', 'Quiz', 'Тест', 'arena.quiz.aria')}
                >
                  <option value="">
                    {L(
                      '— testni tanlang —',
                      '— pick a quiz —',
                      '— выберите тест —',
                      'arena.pick-quiz.label',
                    )}
                  </option>
                  {local.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title} ({x.qs.length})
                    </option>
                  ))}
                </select>
              )}
            </fieldset>
          )}

          <div className="ar-grid2">
            <label className="ar-field">
              <span>
                {L('Savollar soni', 'Questions', 'Вопросов', 'arena.questions.label')}
                {ready && mode !== 'brand'
                  ? ' (' +
                    L('mavjud', 'available', 'есть', 'arena.available.label') +
                    ': ' +
                    available +
                    ')'
                  : ''}
              </span>
              <input
                type="number"
                min={ARENA.minQ}
                max={max || ARENA.maxQ}
                value={count}
                onChange={(e) =>
                  setCount(Math.max(1, Math.min(ARENA.maxQ, Number(e.target.value) || 0)))
                }
              />
            </label>
            <label className="ar-field">
              <span>
                {L(
                  'Har savolga vaqt',
                  'Time per question',
                  'Время на вопрос',
                  'arena.time-per-question.label',
                )}
              </span>
              <select value={perQ} onChange={(e) => setPerQ(Number(e.target.value))}>
                {ARENA.perQ.map((s) => (
                  <option key={s} value={s}>
                    {s} {L('soniya', 'sec', 'сек', 'arena.sec.label')}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {mode === 'race' && (
            <label className="ar-field">
              <span>{L('Jamoalar soni', 'Teams', 'Команд', 'arena.teams.label')}</span>
              <select value={teams} onChange={(e) => setTeams(Number(e.target.value))}>
                <option value={0}>
                  {L(
                    'Avtomatik (ishtirokchilar soniga qarab)',
                    'Automatic (by player count)',
                    'Авто (по числу участников)',
                    'arena.automatic-by-player-count.label',
                  )}
                </option>
                {Array.from(
                  { length: ARENA.teamsMax - ARENA.teamsMin + 1 },
                  (_, i) => i + ARENA.teamsMin,
                ).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <small className="ar-hint">
                {L(
                  'Jamoalar teng bo‘linadi. Raund natijasi = to‘g‘ri javob berganlar / raund boshidagi a’zolar × 100. Yakuniy natija — raundlar o‘rtachasi.',
                  'Teams are split evenly. Round score = right answers / members at round start × 100. Final = average of rounds.',
                  'Команды равные. Раунд = верные ответы / участники на старте раунда × 100. Итог — среднее раундов.',
                  'arena.teams-split-evenly-round.text',
                )}
              </small>
            </label>
          )}

          {!alone && (
            <div className="ar-field">
              <label className="ar-check">
                <input
                  type="checkbox"
                  checked={joins}
                  onChange={(e) => setPlay(e.target.checked)}
                />
                <span>
                  <b>
                    {L('Men ham o‘ynayman', 'I play too', 'Я тоже играю', 'arena.i-play-too.label')}
                  </b>
                  <small>
                    {staff
                      ? L(
                          'O‘zingiz ham javob berasiz. Bunda o‘yin ballsiz bo‘ladi.',
                          'You answer too. The game becomes unranked.',
                          'Вы тоже отвечаете. Игра будет без рейтинга.',
                          'arena.answer-too-game-becomes.text',
                        )
                      : L(
                          'O‘yinni boshqarasiz va javob ham berasiz.',
                          'You run the game and answer as well.',
                          'Вы ведёте игру и тоже отвечаете.',
                          'arena.run-game-answer-as.text',
                        )}
                  </small>
                </span>
              </label>
              {joins && (
                <input
                  value={nick}
                  maxLength={20}
                  aria-label={L('Taxallusingiz', 'Your nickname', 'Ваш ник', 'arena.nickname.aria')}
                  placeholder={L(
                    'Taxallus (bo‘sh — ismingiz)',
                    'Nickname (empty — your name)',
                    'Ник (пусто — ваше имя)',
                    'arena.nickname-empty-name.placeholder',
                  )}
                  onChange={(e) => setNick(e.target.value)}
                />
              )}
            </div>
          )}

          <details className="ar-more-set">
            <summary>
              {L(
                'Qo‘shimcha sozlamalar',
                'More settings',
                'Ещё настройки',
                'arena.more-settings.button',
              )}
            </summary>
            <div className="ar-form-in">
              {!alone && (
                <label className="ar-field">
                  <span>
                    {L(
                      'Ishtirokchi guruh(lar)',
                      'Allowed group(s)',
                      'Группы участников',
                      'arena.allowed-group-s.label',
                    )}
                  </span>
                  <input
                    value={groups}
                    onChange={(e) => setGroups(e.target.value)}
                    placeholder={
                      staff
                        ? L(
                            'Masalan: AP-223, AP-224 (bo‘sh — hamma)',
                            'e.g. AP-223, AP-224 (empty — anyone)',
                            'Напр.: AP-223 (пусто — все)',
                            'arena.e-g-ap-223.placeholder',
                          )
                        : L(
                            'Faqat o‘z guruhingiz (bo‘sh — hamma)',
                            'Only your own group (empty — anyone)',
                            'Только ваша группа (пусто — все)',
                            'arena.only-own-group-empty.placeholder',
                          )
                    }
                  />
                </label>
              )}

              <fieldset className="ar-field">
                <legend>
                  {L(
                    'Natijani ko‘rsatish',
                    'Show results',
                    'Показ результатов',
                    'arena.show-results.label',
                  )}
                </legend>
                <div className="ar-seg ar-seg-col" role="radiogroup">
                  {(
                    [
                      [
                        'each',
                        L(
                          'Har savoldan keyin',
                          'After each question',
                          'После каждого вопроса',
                          'arena.after-each-question.text',
                        ),
                        L(
                          'To‘g‘ri javob, izoh, guruh natijasi va eng ko‘p xato hammaga ko‘rinadi.',
                          'Right answer, explanation, group result and most common mistake for everyone.',
                          'Верный ответ, пояснение, итог группы и частая ошибка — всем.',
                          'arena.right-answer-explanation-group.text',
                        ),
                      ],
                      [
                        'end',
                        L(
                          'Faqat oxirida',
                          'Only at the end',
                          'Только в конце',
                          'arena.only-at-end.text',
                        ),
                        L(
                          'Savollar davomida natija yashirin.',
                          'Results stay hidden during the quiz.',
                          'Во время теста результаты скрыты.',
                          'arena.results-stay-hidden-during.text',
                        ),
                      ],
                      [
                        'self',
                        L(
                          'Har kim faqat o‘zinikini',
                          'Each sees only their own',
                          'Каждый видит только своё',
                          'arena.each-sees-only-their.text',
                        ),
                        L(
                          'Umumiy reyting ko‘rsatilmaydi; oxirida shaxsiy natija.',
                          'No shared ranking; a personal result at the end.',
                          'Без общего рейтинга; в конце — личный результат.',
                          'arena.no-shared-ranking-personal.text',
                        ),
                      ],
                    ] as [ArenaShow, string, string][]
                  ).map(([v, t, d]) => (
                    <label key={v} className={'ar-seg-opt' + (show === v ? ' is-on' : '')}>
                      <input
                        type="radio"
                        name="show"
                        value={v}
                        checked={show === v}
                        onChange={() => setShow(v)}
                      />
                      <b>{t}</b>
                      <small>{d}</small>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </details>

          {err && (
            <p className="ar-err" role="alert">
              {err}
            </p>
          )}
          {ready && !minOk && mode !== 'brand' && (
            <p className="ar-err" role="status">
              {L(
                'Kamida {minQ} ta savol kerak.',
                'At least {minQ} questions are needed.',
                'Нужно минимум {minQ} вопроса.',
                'arena.at-least-questions-needed.text',
                { minQ: ARENA.minQ },
              )}
            </p>
          )}
          {opened && (
            <p className="ar-err" role="status">
              {L(
                'Sizda ochiq xona bor. Yangisini ochish uchun avval uni yakunlang.',
                'You already have an open room. Finish it before opening a new one.',
                'У вас уже есть открытая комната. Сначала завершите её.',
                'arena.already-have-open-room.text',
              )}
            </p>
          )}
          <div className="ar-actions">
            {opened && (
              <Button type="button" size="lg" onClick={() => navigate('arena/xona/' + opened.id)}>
                {L(
                  'Ochiq xonaga o‘tish',
                  'Go to the open room',
                  'Перейти в открытую комнату',
                  'arena.go-open-room.button',
                )}
              </Button>
            )}
            <Button
              type="submit"
              size="lg"
              variant={opened ? 'outline' : 'default'}
              disabled={busy || !ready || !!opened || (!minOk && mode !== 'brand')}
            >
              <Play size={18} />{' '}
              {busy
                ? L('Ochilmoqda…', 'Opening…', 'Открытие…', 'arena.opening.button')
                : alone
                  ? L('Boshlash', 'Start', 'Начать', 'arena.start-2.button')
                  : L('Xonani ochish', 'Open room', 'Открыть комнату', 'arena.open-room-2.button')}
            </Button>
          </div>
        </form>
      )}
      {err && !home && (
        <p className="panel ar-panel" role="alert">
          {err}
        </p>
      )}
    </div>
  );
}
