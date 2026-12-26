'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  EyeOff,
  Flag,
  Library,
  Lock,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { ReportProblem } from '../report-problem';
import { tri, useArenaApi } from './api';
import { NewSetTile, SetAuthor, SetCover, SetTile, useCatName } from './cards';
import { ARENA } from '@/lib/arena/core';
import {
  BANK,
  BANK_CATS,
  type BankCat,
  type BankList,
  type BankSet,
  type BankWho,
} from '@/lib/arena/bank';
import type { ArenaSetCard } from '@/lib/arena/types';

/* 📚 «Savollar blankasi»: kutubxona (qidiruv, yo'nalish, meniki) va bitta blanka sahifasi — bir o'zi ishlash yoki
   boshqalarni chaqirib o'yin tashkil etish. Bu yerga to'g'ri javob kelmaydi (lib/server/arena/bank.ts). */

export function ArenaBank({ race, mine }: { race?: boolean; mine?: boolean }) {
  const { lang } = useApp();
  const L = tri(lang);
  const { get } = useArenaApi();
  const cat = useCatName();
  const [who, setWho] = useState<BankWho>(mine ? 'mine' : 'all');
  const [pick, setPick] = useState<BankCat | ''>('');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  const [list, setList] = useState<BankList | null>(null);
  const [items, setItems] = useState<ArenaSetCard[]>([]);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // eski so'rovning javobi yangi filtr ustiga yozilmasin
  const turn = useRef(0);
  const load = useCallback(
    async (from: number) => {
      const my = ++turn.current;
      setBusy(true);
      try {
        const r = await get<BankList>(
          '?' + new URLSearchParams({ bank: who, q, cat: pick, from: String(from) }),
        );
        if (my !== turn.current) return;
        setList(r);
        setItems((x) => (from ? [...x, ...r.items] : r.items));
        setErr('');
      } catch (e) {
        if (my === turn.current) setErr((e as Error).message);
      } finally {
        if (my === turn.current) setBusy(false);
      }
    },
    [get, who, q, pick],
  );
  useEffect(() => void load(0), [load]);
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(t);
  }, [text]);
  const tabs: [BankWho, string][] = [
    ['all', L('Kutubxona', 'Library', 'Библиотека', 'arena.library.text')],
    [
      'mine',
      L('Meniki', 'Mine', 'Мои', 'arena.mine.text') +
        (list && list.mine ? ' (' + list.mine + ')' : ''),
    ],
    ...(list?.mod
      ? ([['hidden', L('Yashirilgan', 'Hidden', 'Скрытые', 'arena.hidden.text')]] as [
          BankWho,
          string,
        ][])
      : []),
  ];
  const playable = race ? items.filter((s) => s.n >= ARENA.minQ) : items;
  return (
    <div className="ar-bank">
      <header className="ar-room-head">
        <Button variant="ghost" onClick={() => navigate('arena')}>
          <ArrowLeft size={18} /> Arena
        </Button>
        <div className="ar-room-title">
          <h1>
            {race
              ? L(
                  'Jamoaviy poyga: blanka tanlang',
                  'Team race: pick a set',
                  'Гонка: выберите бланк',
                  'arena.team-race-pick-set.title',
                )
              : L(
                  'Savollar blankasi',
                  'Question sets',
                  'Бланки вопросов',
                  'arena.question-sets-2.title',
                )}
          </h1>
          <small>
            {race
              ? L(
                  'Jamoalar shu blankadagi savollar bo‘yicha bellashadi.',
                  'Teams will compete on the questions of this set.',
                  'Команды сразятся по вопросам этого бланка.',
                  'arena.teams-will-compete-on.text',
                )
              : L(
                  'Blankani tanlang: o‘zingiz ishlang yoki do‘stlaringizni o‘yinga chaqiring.',
                  'Pick a set: play it yourself or invite friends to a game.',
                  'Выберите бланк: пройдите сами или позовите друзей.',
                  'arena.pick-set-play-it.text',
                )}
          </small>
        </div>
        <Button onClick={() => navigate('arena/blanka/yangi')}>
          <Plus size={16} /> {L('Yangi blanka', 'New set', 'Новый бланк', 'arena.new-set.button')}
        </Button>
      </header>

      <div className="ar-bank-bar">
        <label className="ar-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={text}
            maxLength={80}
            placeholder={L(
              'Blanka nomi yoki muallifi',
              'Set title or author',
              'Название или автор',
              'arena.set-title-author.placeholder',
            )}
            aria-label={L(
              'Blanka qidirish',
              'Search sets',
              'Поиск бланков',
              'arena.search-sets.aria',
            )}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <div
          className="ar-tabs"
          role="group"
          aria-label={L('Ko‘rsatish', 'Show', 'Показать', 'arena.show.aria')}
        >
          {tabs.map(([v, t]) => (
            <button key={v} type="button" aria-pressed={who === v} onClick={() => setWho(v)}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div
        className="ar-cats"
        role="group"
        aria-label={L('Yo‘nalish', 'Category', 'Направление', 'arena.category.aria')}
      >
        <button type="button" aria-pressed={!pick} onClick={() => setPick('')}>
          {L(
            'Barcha yo‘nalishlar',
            'All categories',
            'Все направления',
            'arena.all-categories.button',
          )}
        </button>
        {BANK_CATS.map((c) => (
          <button key={c} type="button" aria-pressed={pick === c} onClick={() => setPick(c)}>
            {cat(c)}
          </button>
        ))}
      </div>

      {err && (
        <div className="panel ar-panel" role="alert">
          <p>{err}</p>
          <Button variant="outline" onClick={() => void load(0)}>
            {L('Qayta urinish', 'Try again', 'Повторить', 'arena.try-again-3.button')}
          </Button>
        </div>
      )}
      {!list && !err && <div className="skeleton h-40" />}
      {list && !err && (
        <>
          <ul className="ar-sets" aria-busy={busy}>
            {!race && who !== 'hidden' && !q && !pick && (
              <li>
                <NewSetTile />
              </li>
            )}
            {playable.map((s, i) => (
              <li key={s.id}>
                <SetTile
                  set={s}
                  to={race ? 'arena/yangi/race/' + s.id : 'arena/blanka/' + s.id}
                  eager={i < 4}
                />
              </li>
            ))}
          </ul>
          {!playable.length && (
            <p className="ar-empty" role="status">
              {who === 'mine' && !q && !pick
                ? L(
                    'Hali o‘z blankangiz yo‘q. Birinchisini tuzing — u faqat sizga ko‘rinadi, xohlasangiz kutubxonaga qo‘yasiz.',
                    'You have no sets yet. Create the first one — it is private until you share it.',
                    'У вас пока нет бланков. Создайте первый — он виден только вам, пока вы не поделитесь.',
                    'arena.have-no-sets-yet.empty',
                  )
                : L(
                    'Bunday blanka topilmadi.',
                    'No sets found.',
                    'Такой бланк не найден.',
                    'arena.no-sets-found.empty',
                  )}
            </p>
          )}
          {list.more && (
            <div className="ar-actions ar-center">
              <Button variant="outline" disabled={busy} onClick={() => void load(items.length)}>
                {L('Yana ko‘rsatish', 'Show more', 'Показать ещё', 'arena.show-more.button')}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Bitta blanka: muqova, ma'lumoti, savollardan namuna va ikki yo'l — o'zim ishlayman yoki o'yin tashkil etaman. */
export function ArenaSet({ id }: { id: string }) {
  const { lang, toast } = useApp();
  const L = tri(lang);
  const { get, post } = useArenaApi();
  const cat = useCatName();
  const [v, setV] = useState<BankSet | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<BankSet>('?blanka=' + id)
      .then(setV)
      .catch((e: Error) => setErr(e.message));
  }, [get, id]);
  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await f();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const back = (
    <Button variant="ghost" onClick={() => navigate('arena/blanka')}>
      <ArrowLeft size={18} /> {L('Blankalar', 'Sets', 'Бланки', 'arena.sets.button')}
    </Button>
  );
  if (err)
    return (
      <section className="panel ar-panel" role="alert">
        {back}
        <h1>
          {L(
            'Blanka ochilmadi',
            'Could not open the set',
            'Бланк не открылся',
            'arena.could-not-open-set.title',
          )}
        </h1>
        <p>{err}</p>
      </section>
    );
  if (!v) return <div className="skeleton h-40" />;
  const s = v.set;
  const short = s.n < ARENA.minQ;
  const solo = () =>
    run(async () => {
      const r = await post<{ room: string }>({
        op: 'create',
        mode: 'classic',
        source: 'set',
        set: s.id,
        count: Math.min(ARENA.maxQ, s.n),
        perQ: 30,
        show: 'each',
        solo: true,
      });
      navigate('arena/xona/' + r.room);
    });
  const share = (on: boolean) =>
    run(async () => {
      setV(await post<BankSet>({ op: 'shareSet', id: s.id, on }));
      toast(
        on
          ? L(
              'Blanka kutubxonaga qo‘yildi',
              'The set is in the library',
              'Бланк в библиотеке',
              'arena.set-in-library.message',
            )
          : L(
              'Blanka endi faqat sizga ko‘rinadi',
              'The set is private now',
              'Бланк виден только вам',
              'arena.set-private-now.message',
            ),
      );
    });
  const drop = () => {
    if (
      !confirm(
        L(
          '«{title}» o‘chirilsinmi?',
          'Delete “{title}”?',
          'Удалить «{title}»?',
          'arena.delete.message',
          {
            title: s.title,
          },
        ),
      )
    )
      return;
    void run(async () => {
      await post({ op: 'dropSet', id: s.id });
      navigate('arena/blanka/meniki');
    });
  };
  const hide = () => {
    const why = s.hidden
      ? null
      : prompt(
          L(
            'Nega yashirilyapti? Sababini blanka egasi ko‘radi.',
            'Why hide it? The owner will see the reason.',
            'Почему скрываете? Причину увидит владелец.',
            'arena.why-hide-it-owner.text',
          ),
        )?.trim();
    if (why === undefined || why === '') return;
    void run(async () => setV(await post<BankSet>({ op: 'hideSet', id: s.id, why })));
  };
  return (
    <div className="ar-bank">
      <header className="ar-room-head">{back}</header>
      <section className="ar-setpage" aria-labelledby="ar-set-h">
        <SetCover cat={s.cat} cover={s.cover} eager />
        <div className="ar-set-info">
          <span className="ar-chip">{cat(s.cat)}</span>
          <h1 id="ar-set-h">{s.title}</h1>
          <p className="ar-set-meta">
            <span>
              {L('{n} savol', '{n} questions', '{n} вопр.', 'arena.questions-3.text', { n: s.n })}
            </span>
            <span>
              <SetAuthor set={s} />
            </span>
            {!!s.uses && (
              <span>
                {L(
                  '{n} marta o‘ynalgan',
                  'played {n} times',
                  'сыграно: {n}',
                  'arena.played-times.text',
                  {
                    n: s.uses,
                  },
                )}
              </span>
            )}
            {s.mine && (
              <span>
                {s.shared ? (
                  <Library size={14} aria-hidden="true" />
                ) : (
                  <Lock size={14} aria-hidden="true" />
                )}{' '}
                {s.shared
                  ? L(
                      'Kutubxonada — hammaga ochiq',
                      'In the library — open to all',
                      'В библиотеке — для всех',
                      'arena.in-library-open-all.text',
                    )
                  : L(
                      'Faqat sizga ko‘rinadi',
                      'Visible only to you',
                      'Видно только вам',
                      'arena.visible-only.text',
                    )}
              </span>
            )}
          </p>
          {s.hidden && (
            <p className="ar-err" role="status">
              <EyeOff size={15} aria-hidden="true" />{' '}
              {L(
                'Kutubxonadan yashirilgan. Sababi:',
                'Hidden from the library. Reason:',
                'Скрыт из библиотеки. Причина:',
                'arena.hidden-from-library-reason.text',
              )}{' '}
              {s.hidden}
            </p>
          )}
          {short && (
            <p className="ar-err" role="status">
              {L(
                'O‘ynash uchun kamida {n} ta savol kerak.',
                'At least {n} questions are needed to play.',
                'Для игры нужно минимум {n} вопроса.',
                'arena.at-least-questions-needed-2.text',
                { n: ARENA.minQ },
              )}
            </p>
          )}
          <div className="ar-actions">
            <Button
              size="lg"
              disabled={short}
              onClick={() => navigate('arena/yangi/classic/' + s.id)}
            >
              <Users size={18} />{' '}
              {L('O‘yin tashkil etish', 'Host a game', 'Провести игру', 'arena.host-game.button')}
            </Button>
            <Button
              size="lg"
              variant="outline"
              disabled={busy || short}
              onClick={() => void solo()}
            >
              <Play size={18} />{' '}
              {L('O‘zim ishlayman', 'Play alone', 'Пройти самому', 'arena.play-alone.button')}
            </Button>
            <Button
              size="lg"
              variant="ghost"
              disabled={short}
              onClick={() => navigate('arena/yangi/race/' + s.id)}
            >
              <Flag size={17} />{' '}
              {L('Jamoaviy poyga', 'Team race', 'Командная гонка', 'arena.team-race.button')}
            </Button>
          </div>
          {(s.mine || v.mod) && (
            <div className="ar-actions ar-set-own">
              {(s.mine || v.mod) && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('arena/blanka/' + s.id + '/tahrir')}
                >
                  <Pencil size={14} />{' '}
                  {s.mine
                    ? L('Tahrirlash', 'Edit', 'Изменить', 'arena.edit.button')
                    : L(
                        'Savollarni tekshirish',
                        'Review questions',
                        'Проверить вопросы',
                        'arena.review-questions.button',
                      )}
                </Button>
              )}
              {s.mine && (s.shared || v.share) && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy || (!s.shared && s.n < BANK.minShared)}
                  onClick={() => void share(!s.shared)}
                >
                  {s.shared ? <Lock size={14} /> : <Library size={14} />}{' '}
                  {s.shared
                    ? L(
                        'Kutubxonadan olish',
                        'Remove from library',
                        'Убрать из библиотеки',
                        'arena.remove-from-library.button',
                      )
                    : L(
                        'Kutubxonaga qo‘yish',
                        'Add to library',
                        'В библиотеку',
                        'arena.add-library.button',
                      )}
                </Button>
              )}
              {s.mine && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={drop}>
                  <Trash2 size={14} /> {L('O‘chirish', 'Delete', 'Удалить', 'arena.delete.button')}
                </Button>
              )}
              {v.mod && s.shared && (
                <Button size="sm" variant="ghost" disabled={busy} onClick={hide}>
                  <EyeOff size={14} />{' '}
                  {s.hidden
                    ? L(
                        'Kutubxonaga qaytarish',
                        'Show in library',
                        'Вернуть в библиотеку',
                        'arena.show-in-library.button',
                      )
                    : L('Yashirish', 'Hide', 'Скрыть', 'arena.hide.button')}
                </Button>
              )}
            </div>
          )}
        </div>
      </section>
      <section className="ar-sec" aria-labelledby="ar-sample-h">
        <h2 id="ar-sample-h">
          {L(
            'Savollardan namuna',
            'Sample questions',
            'Примеры вопросов',
            'arena.sample-questions.title',
          )}
        </h2>
        <ol className="ar-sample">
          {v.sample.map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ol>
      </section>
      {!s.mine && (
        <ReportProblem kind="arena" about={s.id} subject={s.title}>
          {L(
            'Blankada xato bor',
            'Report this set',
            'Ошибка в бланке',
            'arena.report-this-set.text',
          )}
        </ReportProblem>
      )}
    </div>
  );
}
