'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Play } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { ModeArt } from './art';
import { MODE_INFO } from './home';
import { localQuizzes, tri, useArenaApi, type LocalQuiz } from './api';
import { ARENA, type ArenaMode, type ArenaShow } from '@/lib/arena/core';
import type { ArenaHome } from '@/lib/arena/types';

/* 🏟 09: xona ochish. O'qituvchi tanlaydi: kurs mavzulari (yoki o'z to'plami / qurilmadagi testi), savollar soni,
   har savol vaqti, ishtirokchi guruh(lar), natija qanday ko'rsatilishi, poygada jamoalar soni.
   Hamma narsa serverda yana tekshiriladi (ruxsat, guruh, mavzuga kirish). */

type Source = 'topics' | 'set' | 'local';

export function ArenaCreate({ mode: initialMode }: { mode?: string }) {
  const { lang, toast, data } = useApp();
  const L = tri(lang);
  const { get, post } = useArenaApi();
  const [home, setHome] = useState<ArenaHome | null>(null);
  const [mode, setMode] = useState<ArenaMode>(
    initialMode === 'race' || initialMode === 'brand' ? initialMode : 'classic',
  );
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<Source>('topics');
  const [topics, setTopics] = useState<string[]>([]);
  const [setId, setSetId] = useState('');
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
  }, [get]);

  const available =
    mode === 'brand'
      ? ARENA.maxQ
      : source === 'topics'
        ? (home?.topics || []).filter((t) => topics.includes(t.t)).reduce((s, t) => s + t.count, 0)
        : source === 'set'
          ? home?.sets.find((s) => s.id === setId)?.n || 0
          : local.find((x) => x.id === localId)?.qs.length || 0;
  const max = Math.min(ARENA.maxQ, available);
  const ready =
    mode === 'brand' ||
    (source === 'topics' ? topics.length > 0 : source === 'set' ? !!setId : !!localId);
  const minOk = max >= ARENA.minQ;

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
              ? { source: 'set', set: setId }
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
          <h1>{L('Xona ochish', 'Open a room', 'Открыть комнату', 'arena.open-room-2.title')}</h1>
          <small>
            {home && !home.official
              ? L(
                  'Foydalanuvchi xonasi: natija Arena reytingiga qo‘shilmaydi.',
                  'User room: results are not added to the Arena ranking.',
                  'Комната пользователя: результаты не идут в рейтинг.',
                  'arena.student-room-results-not.text',
                )
              : L(
                  'Rasmiy xona: Arena bali yoziladi (XP va bahodan alohida).',
                  'Official room: Arena points are recorded (separate from XP and grades).',
                  'Официальная комната: баллы Арены записываются (отдельно от XP и оценок).',
                  'arena.official-room-arena-points.text',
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
            <legend>{L('Tur', 'Mode', 'Режим', 'arena.mode.label')}</legend>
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
                  <ModeArt mode={m} />
                  <b>{L(...MODE_INFO[m][0])}</b>
                </label>
              ))}
            </div>
            <p className="ar-hint">{L(...MODE_INFO[mode][1])}</p>
          </fieldset>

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

          {mode !== 'brand' && (
            <fieldset className="ar-field">
              <legend>
                {L(
                  'Savollar manbai',
                  'Question source',
                  'Источник вопросов',
                  'arena.question-source.label',
                )}
              </legend>
              <div className="ar-seg" role="radiogroup">
                {(
                  [
                    [
                      'topics',
                      L(
                        'Kurs mavzulari',
                        'Course topics',
                        'Темы курса',
                        'arena.course-topics.text',
                      ),
                    ],
                    [
                      'set',
                      L(
                        'Savollar to‘plamim',
                        'My question sets',
                        'Мои наборы',
                        'arena.my-question-sets.text',
                      ),
                    ],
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
              {source === 'set' && (
                <div className="ar-row">
                  <select
                    value={setId}
                    onChange={(e) => setSetId(e.target.value)}
                    aria-label={L('To‘plam', 'Set', 'Набор', 'arena.set.aria')}
                  >
                    <option value="">
                      {L(
                        '— to‘plamni tanlang —',
                        '— pick a set —',
                        '— выберите набор —',
                        'arena.pick-set.label',
                      )}
                    </option>
                    {home.sets.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} ({s.n})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate('arena/toplam/yangi')}
                  >
                    {L('Yangi to‘plam', 'New set', 'Новый набор', 'arena.new-set.button')}
                  </Button>
                </div>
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
          <div className="ar-actions">
            <Button
              type="submit"
              size="lg"
              disabled={busy || !ready || (!minOk && mode !== 'brand')}
            >
              <Play size={18} />{' '}
              {busy
                ? L('Ochilmoqda…', 'Opening…', 'Открытие…', 'arena.opening.button')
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
