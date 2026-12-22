'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileText,
  Flame,
  Heart,
  LayoutGrid,
  Library as Library2,
  Lock,
  Plus,
  Rows3,
  Search,
  Share2,
  Shuffle,
  Users,
  X,
} from 'lucide-react';
import { useApp } from './provider';
import { SitePicture, SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { Button } from './ui/button';
import { ReportProblem } from './report-problem';
import { navigate } from './dashboard';
import { openBackOffice } from './backoffice';
import { PremiumBadge, PremiumOffer } from './premium';
import { BookReader } from './book-reader';
import { tr } from '@/lib/points';
import {
  LIBRARY_KIND,
  LIBRARY_KINDS,
  LIBRARY_LANGUAGES,
  LIBRARY_LANGUAGE_NAME,
  LIBRARY_POPULAR_SOURCE,
  pdfLink,
  readingDay,
  readingStreak,
  type LibraryItem,
  type LibraryKind,
  type LibraryLanguage,
  type MyReading,
  type PremiumInfo,
  type PremiumState,
  type ReadProgress,
} from '@/lib/library';
import type { Lang } from '@/lib/types';
import { Emo, EmoText } from './emo';

/* 📚 Kutubxona: kitob, qo'llanma, maqola, video, qonun va namunalar.
   · 📖 Saytga yuklangan kitoblar (PDF) sayt ichida o'qiladi (components/book-reader.tsx) — qayerda to'xtagani,
     o'qish vaqti va kunlar bo'yicha statistika saqlanadi; tepada «Mening o'qishim» va «Davom ettirish».
     Havoladagi PDF (.pdf yoki katalogdagi «O‘tkan kunlar») ham sayt ichida ochiladi.
   · 🔥 Tayyor katalog: Mutolaa'ning «Eng ko‘p o‘qilgan» 20 kitobi (lib/library-catalog.ts).
   · Boshqa havolali manbalar yangi oynada ochiladi. 💎 belgili manbalar — obunachilarga.
   Manzil: #library, #library/<kitob> — kitob haqida, #library/read/<kitob> — o'qish. */
type View = {
  items: LibraryItem[];
  premium: PremiumState | null;
  info: PremiumInfo | null;
  mine: MyReading | null;
};
type Sort = 'new' | 'popular' | 'az';
const hue = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
};
/** sayt ichida o'qiladigan kitob: saytga yuklangan yoki havoladagi PDF */
const isBook = (x: LibraryItem) => !!x.file || !!pdfLink(x);
/** qidiruv: katta-kichik harf va tutuq belgilari (o‘ / o' / oʻ) farq qilmaydi */
const searchText = (v: string) =>
  v
    .toLowerCase()
    .normalize('NFKC')
    .replace(/['’‘ʻʼ`]/g, '');
/** «2 soat 15 daq», «12 daq», «40 son» */
export function readTime(sec: number, lang: Lang) {
  const m = Math.round(sec / 60);
  if (sec < 60) return tr(lang, `${sec} son`, `${sec} s`, `${sec} с`);
  if (m < 60) return tr(lang, `${m} daq`, `${m} min`, `${m} мин`);
  const h = Math.floor(m / 60),
    r = m % 60;
  return r
    ? tr(lang, `${h} soat ${r} daq`, `${h} h ${r} min`, `${h} ч ${r} мин`)
    : tr(lang, `${h} soat`, `${h} h`, `${h} ч`);
}
const WEEK: Record<Lang, string[]> = {
  uz: ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'],
  en: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
};

type Shelf = 'all' | 'popular' | 'fav' | 'reading' | 'done';
const LAYOUT_KEY = 'sq-lib-view';
const GOAL_KEY = 'sq-lib-goal';

export function Library({ sub = '' }: { sub?: string }) {
  const { data, lang, request, toast } = useApp();
  const L = useCallback((uz: string, en: string, ru: string) => tr(lang, uz, en, ru), [lang]);
  const [view, setView] = useState<View | null>(null),
    [error, setError] = useState(''),
    [q, setQ] = useState(''),
    [kind, setKind] = useState<LibraryKind | ''>(''),
    [language, setLanguage] = useState<LibraryLanguage | ''>(''),
    [shelf, setShelf] = useState<Shelf>('all'),
    [sort, setSort] = useState<Sort>('new'),
    [offer, setOffer] = useState(false),
    // 📚 javon (muqovalar to'ri) yoki ro'yxat — tanlov shu brauzerda eslab qolinadi
    [layout, setLayout] = useState<'shelf' | 'rows'>('shelf');
  useEffect(() => {
    try {
      if (localStorage.getItem(LAYOUT_KEY) === 'rows') setLayout('rows');
    } catch {}
  }, []);
  const pickLayout = (v: 'shelf' | 'rows') => {
    setLayout(v);
    try {
      localStorage.setItem(LAYOUT_KEY, v);
    } catch {}
  };
  const uid = data?.user?.id;
  useEffect(() => {
    let live = true;
    request('/api/platform?view=library')
      .then(async (r) => {
        const v = await r.json();
        if (!r.ok) throw new Error(v.error);
        if (live) setView(v);
      })
      .catch((e) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [request, uid]);
  const onSaved = useCallback((mine: MyReading) => setView((v) => (v ? { ...v, mine } : v)), []);
  const items = useMemo(() => view?.items || [], [view]);
  const mine = view?.mine || null;
  const fav = mine?.fav || {};
  const counts = useMemo(() => {
    const c: Partial<Record<LibraryKind, number>> = {};
    for (const x of items) c[x.kind] = (c[x.kind] || 0) + 1;
    return c;
  }, [items]);
  const languages = LIBRARY_LANGUAGES.filter((l) => items.some((x) => x.language === l));
  const onShelf = (x: LibraryItem, s: Shelf) =>
    s === 'all' ||
    (s === 'popular' && !!x.popular) ||
    (s === 'fav' && !!fav[x.id]) ||
    (s === 'reading' && !!mine?.books[x.id] && !mine.books[x.id].done) ||
    (s === 'done' && !!mine?.books[x.id]?.done);
  const needle = searchText(q.trim());
  const list = items
    .filter(
      (x) =>
        onShelf(x, shelf) &&
        (!kind || x.kind === kind) &&
        (!language || x.language === language) &&
        (!needle || searchText([x.h, x.a, x.t].join(' ')).includes(needle)),
    )
    .sort((a, b) =>
      sort === 'popular'
        ? (b.readers || 0) - (a.readers || 0) || b.at - a.at
        : sort === 'az'
          ? a.h.localeCompare(b.h)
          : b.at - a.at,
    );
  const admin = data?.user?.role === 'admin';
  const signedIn = !!data?.user;
  // #library/<id> — kitob haqida; #library/read/<id> — o'qish
  const reading = sub.startsWith('read/') ? sub.slice(5) : '';
  const detailId = reading ? '' : sub;
  const opened = items.find((x) => x.id === (reading || detailId));
  const continuing = items
    .filter((x) => isBook(x) && !!mine?.books[x.id] && !mine.books[x.id].done)
    .sort((a, b) => (mine!.books[b.id].at || 0) - (mine!.books[a.id].at || 0))
    .slice(0, 6);
  const close = () => navigate('library');
  const read = (x: LibraryItem) => {
    if (x.locked) return setOffer(true);
    if (!isBook(x) && x.link) return void window.open(x.link, '_blank', 'noopener,noreferrer');
    if (!signedIn) return navigate('login');
    navigate('library/read/' + x.id);
  };
  const toggleFav = async (x: LibraryItem) => {
    if (!signedIn) return navigate('login');
    const on = !fav[x.id];
    // darhol ko'rinadi, server javobi bilan tasdiqlanadi
    setView((v) =>
      v
        ? {
            ...v,
            mine: {
              books: v.mine?.books || {},
              days: v.mine?.days || {},
              fav: { ...(v.mine?.fav || {}), ...(on ? { [x.id]: Date.now() } : {}) },
            },
          }
        : v,
    );
    if (!on)
      setView((v) => {
        if (!v?.mine?.fav) return v;
        const next = { ...v.mine.fav };
        delete next[x.id];
        return { ...v, mine: { ...v.mine, fav: next } };
      });
    try {
      const r = await request('/api/platform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'libraryFavorite', input: { id: x.id, on } }),
      });
      if (r.ok) onSaved(await r.json());
    } catch {}
  };
  const share = async (x: LibraryItem) => {
    const url = location.origin + '/#library/' + x.id;
    try {
      if (navigator.share) await navigator.share({ title: x.h, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(L('🔗 Havola nusxalandi', '🔗 Link copied', '🔗 Ссылка скопирована'));
      }
    } catch {}
  };
  const shelves: { id: Shelf; icon: typeof BookOpen; label: string; n: number }[] = [
    {
      id: 'all',
      icon: Library2,
      label: L('Barcha kitoblar', 'All books', 'Все книги'),
      n: items.length,
    },
    ...(items.some((x) => x.popular)
      ? [
          {
            id: 'popular' as const,
            icon: Flame,
            label: L('Eng ko‘p o‘qilgan', 'Most read', 'Самые читаемые'),
            n: items.filter((x) => x.popular).length,
          },
        ]
      : []),
    ...(signedIn
      ? [
          {
            id: 'fav' as const,
            icon: Heart,
            label: L('Sevimlilar', 'Favourites', 'Избранное'),
            n: items.filter((x) => fav[x.id]).length,
          },
          {
            id: 'reading' as const,
            icon: BookOpen,
            label: L('O‘qiyotganlarim', 'Reading now', 'Читаю'),
            n: items.filter((x) => onShelf(x, 'reading')).length,
          },
          {
            id: 'done' as const,
            icon: CheckCircle2,
            label: L('O‘qib chiqilganlar', 'Finished', 'Прочитано'),
            n: items.filter((x) => onShelf(x, 'done')).length,
          },
        ]
      : []),
  ];
  const title =
    shelves.find((s) => s.id === shelf)?.label +
    (kind ? ' · ' + tr(lang, ...LIBRARY_KIND[kind].name) : '') +
    (language ? ' · ' + LIBRARY_LANGUAGE_NAME[language] : '');
  return (
    <div className="lib-page lib-app">
      <aside
        className="lib-side"
        aria-label={L('Kutubxona menyusi', 'Library menu', 'Меню библиотеки')}
      >
        <h1 className="lib-brand">
          <Emo e="📚" /> <span>{L('Kutubxona', 'Library', 'Библиотека')}</span>
        </h1>
        <p className="lib-side-h">{L('Menyu', 'Menu', 'Меню')}</p>
        <nav className="lib-side-list">
          {shelves.map((s) => (
            <button
              key={s.id}
              type="button"
              className={shelf === s.id ? 'is-on' : ''}
              aria-pressed={shelf === s.id}
              onClick={() => setShelf(s.id)}
            >
              <s.icon size={17} aria-hidden="true" />
              <span>{s.label}</span>
              <em>{s.n}</em>
            </button>
          ))}
        </nav>
        {!!items.length && (
          <>
            <p className="lib-side-h">{L('Turlari', 'Types', 'Типы')}</p>
            <nav className="lib-side-list lib-kinds" aria-label={L('Manba turi', 'Kind', 'Тип')}>
              <button className={!kind ? 'is-on on' : ''} onClick={() => setKind('')}>
                <span>{L('Hammasi', 'All', 'Все')}</span> <em>{items.length}</em>
              </button>
              {LIBRARY_KINDS.filter((k) => counts[k]).map((k) => (
                <button key={k} className={kind === k ? 'is-on on' : ''} onClick={() => setKind(k)}>
                  <span>
                    <Emo e={LIBRARY_KIND[k].icon} /> {tr(lang, ...LIBRARY_KIND[k].name)}
                  </span>{' '}
                  <em>{counts[k]}</em>
                </button>
              ))}
            </nav>
          </>
        )}
        {admin && (
          <Button
            variant="outline"
            className="lib-side-add"
            onClick={() => {
              openBackOffice('library');
              navigate('admin');
            }}
          >
            <Plus size={16} /> {L('Kitob qo‘shish', 'Add a book', 'Добавить книгу')}
          </Button>
        )}
      </aside>

      <div className="lib-main">
        <div className="lib-topbar">
          <label className="lib-search">
            <Search size={17} aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={L(
                'Kitob, muallif yoki mavzu bo‘yicha qidirish',
                'Search books, authors or topics',
                'Поиск книг, авторов или тем',
              )}
              aria-label={L('Kutubxonadan qidirish', 'Search the library', 'Поиск в библиотеке')}
            />
          </label>
          <PremiumBadge state={view?.premium} />
        </div>

        {view && !!items.length && shelf === 'all' && !kind && !language && !needle && (
          <Spotlight
            items={items}
            mine={mine}
            lang={lang}
            onRead={read}
            onOpen={(x) => navigate('library/' + x.id)}
          />
        )}

        {signedIn && view && shelf === 'all' && !kind && !needle && (
          <ReadingStats mine={mine} items={items} lang={lang} />
        )}

        {shelf === 'all' && !kind && !needle && !!continuing.length && (
          <section className="lib-shelf" aria-labelledby="lib-cont">
            <h2 id="lib-cont">
              <BookOpen size={19} aria-hidden="true" />{' '}
              {L('Davom ettirish', 'Continue reading', 'Продолжить чтение')}
            </h2>
            <ul>
              {continuing.map((x) => {
                const p = mine!.books[x.id];
                const pct = Math.round((p.p / p.n) * 100);
                return (
                  <li key={x.id}>
                    <button type="button" className="lib-cont" onClick={() => read(x)}>
                      <Cover x={x} lang={lang} small />
                      <span className="lib-cont-body">
                        <b>{x.h}</b>
                        <small>
                          {L(
                            `${p.p}-bet / ${p.n}`,
                            `Page ${p.p} of ${p.n}`,
                            `Стр. ${p.p} из ${p.n}`,
                          )}{' '}
                          · {readTime(p.t, lang)}
                        </small>
                        <span className="lib-bar" aria-hidden="true">
                          <i style={{ width: pct + '%' }} />
                        </span>
                        <em>
                          {pct}% · {L('Davom ettirish', 'Continue', 'Продолжить')} →
                        </em>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="lib-list-head">
          <h2>{title}</h2>
          <div className="lib-list-tools">
            <select
              className="lib-pill-select"
              value={kind}
              aria-label={L('Turi', 'Type', 'Тип')}
              onChange={(e) => setKind(e.target.value as LibraryKind | '')}
            >
              <option value="">{L('Barcha turlar', 'All categories', 'Все категории')}</option>
              {LIBRARY_KINDS.filter((k) => counts[k]).map((k) => (
                <option key={k} value={k}>
                  {tr(lang, ...LIBRARY_KIND[k].name)}
                </option>
              ))}
            </select>
            {languages.length > 1 && (
              <select
                className="lib-pill-select"
                value={language}
                aria-label={L('Tili', 'Language', 'Язык')}
                onChange={(e) => setLanguage(e.target.value as LibraryLanguage | '')}
              >
                <option value="">{L('Barcha tillar', 'All languages', 'Все языки')}</option>
                {languages.map((l) => (
                  <option key={l} value={l}>
                    {LIBRARY_LANGUAGE_NAME[l]}
                  </option>
                ))}
              </select>
            )}
            <select
              className="lib-pill-select"
              value={sort}
              aria-label={L('Tartib', 'Sort', 'Сортировка')}
              onChange={(e) => setSort(e.target.value as Sort)}
            >
              <option value="new">{L('Yangilari', 'Newest', 'Новые')}</option>
              <option value="popular">{L('Ko‘p o‘qilgan', 'Most read', 'Популярные')}</option>
              <option value="az">{L('A–Z', 'A–Z', 'А–Я')}</option>
            </select>
            <span className="lib-layout" role="group" aria-label={L('Ko‘rinish', 'View', 'Вид')}>
              <button
                type="button"
                aria-pressed={layout === 'shelf'}
                aria-label={L('Javon ko‘rinishi', 'Shelf view', 'Полка')}
                title={L('Javon', 'Shelf', 'Полка')}
                onClick={() => pickLayout('shelf')}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                aria-pressed={layout === 'rows'}
                aria-label={L('Ro‘yxat ko‘rinishi', 'List view', 'Список')}
                title={L('Ro‘yxat', 'List', 'Список')}
                onClick={() => pickLayout('rows')}
              >
                <Rows3 size={16} />
              </button>
            </span>
          </div>
        </div>
        {error && <p className="error-state">{error}</p>}
        {!view && !error && <div className="skeleton h-64" />}
        {view && !items.length && (
          <div className="soft-empty panel">
            <span>📚</span>
            <p>
              {admin
                ? L(
                    'Kutubxona hozircha bo‘sh. «Kitob qo‘shish» orqali birinchi PDF kitob yoki qo‘llanmani joylang.',
                    'The library is empty. Use “Add a book” to post the first PDF book or guide.',
                    'Библиотека пока пуста. Добавьте первую книгу в PDF или пособие.',
                  )
                : L(
                    'Kutubxona to‘ldirilmoqda — tez orada kitob va qo‘llanmalar shu yerda chiqadi.',
                    'The library is being filled — books and guides will appear here soon.',
                    'Библиотека наполняется — скоро здесь появятся книги и пособия.',
                  )}
            </p>
          </div>
        )}
        {view && !!items.length && !list.length && (
          <div className="soft-empty panel">
            <span>{shelf === 'fav' ? '🤍' : '🔎'}</span>
            <p>
              {shelf === 'fav'
                ? L(
                    'Sevimli kitob yo‘q. Kitob kartasidagi ♡ ni bosib qo‘shing.',
                    'No favourites yet. Tap ♡ on a book to add it.',
                    'Избранного пока нет. Нажмите ♡ на книге.',
                  )
                : L('Hech narsa topilmadi.', 'Nothing found.', 'Ничего не найдено.')}
            </p>
          </div>
        )}
        <ul className={'lib-rows' + (layout === 'shelf' ? ' is-shelf' : '')}>
          {list.map((x, i) => {
            const k = LIBRARY_KIND[x.kind] || LIBRARY_KIND.other;
            const p = mine?.books[x.id];
            const pct = p ? Math.round((p.p / p.n) * 100) : 0;
            const liked = !!fav[x.id];
            return (
              <li key={x.id} style={{ animationDelay: Math.min(i, 12) * 35 + 'ms' }}>
                <article className="lib-card" onClick={() => navigate('library/' + x.id)}>
                  <button
                    type="button"
                    className={'lib-icon lib-fav' + (liked ? ' is-liked' : '')}
                    aria-pressed={liked}
                    aria-label={
                      liked
                        ? L(
                            'Sevimlilardan olish',
                            'Remove from favourites',
                            'Убрать из избранного',
                          ) +
                          ': ' +
                          x.h
                        : L('Sevimlilarga qo‘shish', 'Add to favourites', 'В избранное') +
                          ': ' +
                          x.h
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleFav(x);
                    }}
                  >
                    <Heart size={17} fill={liked ? 'currentColor' : 'none'} />
                  </button>
                  <Cover x={x} lang={lang} row={layout === 'rows'} shelf={layout === 'shelf'} />
                  {layout === 'shelf' && p && (
                    <span className={'lib-ribbon' + (p.done ? ' is-done' : '')} aria-hidden="true">
                      {p.done ? '✓' : pct + '%'}
                    </span>
                  )}
                  <div className="lib-body">
                    <button
                      type="button"
                      className="lib-row-title"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('library/' + x.id);
                      }}
                    >
                      {x.h}
                    </button>
                    <span className="lib-meta">
                      <Emo e={k.icon} /> {tr(lang, ...k.name)}
                      {x.a && ' · ' + x.a}
                    </span>
                    {x.t && <span className="lib-text">{x.t}</span>}
                    <span className="lib-meta">
                      {isBook(x) ? (
                        <>
                          <FileText size={13} aria-hidden="true" />
                          {x.file?.pages
                            ? L(
                                `${x.file.pages} bet`,
                                `${x.file.pages} pages`,
                                `${x.file.pages} стр.`,
                              )
                            : 'PDF'}
                        </>
                      ) : (
                        <>
                          <ArrowUpRight size={13} aria-hidden="true" />
                          {L('Havola', 'Link', 'Ссылка')}
                        </>
                      )}
                      {!!x.readers && (
                        <>
                          {' · '}
                          <Users size={13} aria-hidden="true" />
                          {x.readers}
                        </>
                      )}
                      {p && !p.done && (
                        <span className="lib-mine">
                          <span className="lib-bar" aria-hidden="true">
                            <i style={{ width: pct + '%' }} />
                          </span>
                          {pct}%
                        </span>
                      )}
                    </span>
                    <span className="lib-row-foot">
                      <button
                        type="button"
                        className={
                          'lib-read' + (x.locked ? ' is-locked' : p?.done ? ' is-done' : '')
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          read(x);
                        }}
                      >
                        {x.locked ? (
                          <>
                            <Lock size={14} /> {L('Obuna bilan', 'With Premium', 'С подпиской')}
                          </>
                        ) : p?.done ? (
                          <>
                            <CheckCircle2 size={14} />{' '}
                            {L('O‘qib chiqilgan', 'Finished', 'Прочитано')}
                          </>
                        ) : p ? (
                          <>
                            <BookOpen size={14} /> {L('Davom ettirish', 'Continue', 'Продолжить')}
                          </>
                        ) : isBook(x) ? (
                          <>
                            <BookOpen size={14} /> {L('O‘qish', 'Read', 'Читать')}
                          </>
                        ) : (
                          <>
                            {L('Ochish', 'Open', 'Открыть')} <ArrowUpRight size={14} />
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="lib-icon"
                        aria-label={L('Ulashish', 'Share', 'Поделиться') + ': ' + x.h}
                        onClick={(e) => {
                          e.stopPropagation();
                          void share(x);
                        }}
                      >
                        <Share2 size={16} />
                      </button>
                    </span>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
      {detailId && opened && (
        <BookSheet
          x={opened}
          progress={mine?.books[opened.id]}
          lang={lang}
          signedIn={signedIn}
          onClose={close}
          onRead={() => read(opened)}
          onLocked={() => setOffer(true)}
        />
      )}
      {reading && opened && isBook(opened) && signedIn && (
        <BookReader
          key={opened.id}
          item={opened}
          progress={mine?.books[opened.id]}
          onClose={() => navigate('library/' + opened.id)}
          onSaved={onSaved}
        />
      )}
      {offer && <PremiumOffer info={view?.info} onClose={() => setOffer(false)} />}
    </div>
  );
}

/** Muqova: yuklangan rasm yoki nomi yozilgan chiroyli rangli muqova (kitob ko'rinishida). */
function Cover({
  x,
  lang,
  small,
  row,
  shelf,
}: {
  x: LibraryItem;
  lang: Lang;
  small?: boolean;
  /** ro'yxatdagi karta chap tomonidagi muqova */
  row?: boolean;
  /** javondagi katta muqova */
  shelf?: boolean;
}) {
  const k = LIBRARY_KIND[x.kind] || LIBRARY_KIND.other;
  const h = hue(x.id);
  return (
    <span
      className={
        'lib-cover' +
        (small ? ' is-small' : '') +
        (row ? ' is-row' : '') +
        (shelf ? ' is-shelf' : '') +
        (x.img ? ' has-img' : '')
      }
      style={
        x.img
          ? undefined
          : {
              background: `linear-gradient(150deg, hsl(${h} 62% 50%), hsl(${(h + 40) % 360} 66% 30%))`,
            }
      }
    >
      <SitePicture
        imageKey={visualPath('library-items', x.id)}
        original={x.img}
        fallback={
          <span className="lib-cover-title">
            <SiteVisual
              className="lib-cover-icon"
              imageKey={visualPath('library', x.kind)}
              icon={k.icon}
            />
            {!small && <b>{x.h}</b>}
            {!small && x.a && <small>{x.a}</small>}
          </span>
        }
      />
      {x.pro && <em className="lib-pro">💎 {tr(lang, 'Obuna', 'Premium', 'Подписка')}</em>}
    </span>
  );
}

/** 📅 Kun kitobi: har kuni boshqa kitob (o'qib chiqilmaganlardan) va «🎲 Tasodifiy kitob» — muqovalar aylanib, bittasida
    to'xtaydi. Harakatni kamaytirish yoqilgan bo'lsa — aylanishsiz darhol tanlanadi. */
function Spotlight({
  items,
  mine,
  lang,
  onRead,
  onOpen,
}: {
  items: LibraryItem[];
  mine: MyReading | null;
  lang: Lang;
  onRead: (x: LibraryItem) => void;
  onOpen: (x: LibraryItem) => void;
}) {
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const fresh = items.filter((x) => !mine?.books[x.id]?.done);
  const pool = fresh.length ? fresh : items;
  const daily = pool[hue(readingDay(Date.now())) % pool.length];
  const [picked, setPicked] = useState<string | null>(null);
  const [rolling, setRolling] = useState<LibraryItem | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearInterval(timer.current);
    },
    [],
  );
  const chosen = pool.find((x) => x.id === picked);
  const x = rolling || chosen || daily;
  if (!x) return null;
  const p = mine?.books[x.id];
  const k = LIBRARY_KIND[x.kind] || LIBRARY_KIND.other;
  const random = () => {
    const others = pool.filter((y) => y.id !== x.id);
    return (others.length ? others : pool)[
      Math.floor(Math.random() * (others.length || pool.length))
    ];
  };
  const surprise = () => {
    if (timer.current) return;
    const final = random();
    let still = false;
    try {
      still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {}
    if (still || pool.length < 3) return setPicked(final.id);
    let n = 0;
    timer.current = setInterval(() => {
      n++;
      if (n < 12) return setRolling(random());
      clearInterval(timer.current!);
      timer.current = null;
      setRolling(null);
      setPicked(final.id);
    }, 90);
  };
  const pct = p ? Math.round((p.p / p.n) * 100) : 0;
  return (
    <section
      className={'lib-spot' + (rolling ? ' is-rolling' : '')}
      aria-labelledby="lib-spot-h"
      style={{ '--h': hue(x.id) } as CSSProperties}
    >
      <button
        type="button"
        className="lib-spot-cover"
        onClick={() => onOpen(x)}
        aria-label={L('Kitob haqida', 'About the book', 'О книге') + ': ' + x.h}
        tabIndex={-1}
      >
        <Cover x={x} lang={lang} shelf />
      </button>
      <div className="lib-spot-body" aria-live="polite">
        <span className="lib-spot-eyebrow">
          <EmoText
            text={
              chosen
                ? '🎲 ' + L('Siz uchun tanlandi', 'Picked for you', 'Выбрано для вас')
                : '📅 ' + L('Kun kitobi', 'Book of the day', 'Книга дня')
            }
          />
        </span>
        <h2 id="lib-spot-h">{x.h}</h2>
        <p className="lib-spot-meta">
          <Emo e={k.icon} /> {tr(lang, ...k.name)}
          {x.a && ' · ' + x.a}
          {!!x.readers &&
            ' · ' + L(`${x.readers} kishi o‘qigan`, `${x.readers} readers`, `читали: ${x.readers}`)}
        </p>
        {x.t && <p className="lib-spot-text">{x.t}</p>}
        {p && !p.done && (
          <span className="lib-spot-progress">
            <span className="lib-bar" aria-hidden="true">
              <i style={{ width: pct + '%' }} />
            </span>
            {L(`${pct}% o‘qilgan`, `${pct}% read`, `прочитано ${pct}%`)}
          </span>
        )}
        <div className="lib-spot-actions">
          <Button onClick={() => (x.locked ? onOpen(x) : onRead(x))} disabled={!!rolling}>
            {x.locked ? (
              <>
                <Lock size={16} /> {L('Obuna bilan', 'With Premium', 'С подпиской')}
              </>
            ) : isBook(x) ? (
              <>
                <BookOpen size={16} />{' '}
                {p && !p.done
                  ? L('Davom ettirish', 'Continue', 'Продолжить')
                  : L('O‘qish', 'Read', 'Читать')}
              </>
            ) : (
              <>
                {L('Ochish', 'Open', 'Открыть')} <ArrowUpRight size={16} />
              </>
            )}
          </Button>
          <Button variant="outline" onClick={() => onOpen(x)} disabled={!!rolling}>
            {L('Batafsil', 'Details', 'Подробнее')}
          </Button>
          {pool.length > 1 && (
            <Button
              variant="ghost"
              className="lib-spot-dice"
              onClick={surprise}
              disabled={!!rolling}
            >
              <Shuffle size={16} /> {L('Tasodifiy kitob', 'Surprise me', 'Случайная книга')}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

/** 📊 Mening o'qishim: jami vaqt, shu hafta, sahifalar, tugatilgan kitoblar, ketma-ket kunlar va 7 kunlik grafik. */
function ReadingStats({
  mine,
  items,
  lang,
}: {
  mine: MyReading | null;
  items: LibraryItem[];
  lang: Lang;
}) {
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const books = Object.entries(mine?.books || {}).filter(([id]) => items.some((x) => x.id === id));
  const days = mine?.days || {};
  const now = Date.now();
  const week = Array.from({ length: 7 }, (_, i) => {
    const t = now - (6 - i) * 86400000;
    const d = readingDay(t);
    return {
      d,
      sec: days[d] || 0,
      w: WEEK[lang][new Date(t + 18000000).getUTCDay()],
      today: i === 6,
    };
  });
  const total = books.reduce((n, [, b]) => n + b.t, 0);
  const weekSec = week.reduce((n, x) => n + x.sec, 0);
  const pagesRead = books.reduce((n, [, b]) => n + b.p, 0);
  const done = books.filter(([, b]) => b.done).length;
  const streak = readingStreak(days, now);
  const max = Math.max(...week.map((x) => x.sec), 60);
  const [tip, setTip] = useState<number | null>(null);
  // 🎯 kunlik maqsad (daqiqa) — shu brauzerda eslab qolinadi
  const [goal, setGoal] = useState(15);
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(GOAL_KEY));
      if ([10, 15, 30].includes(v)) setGoal(v);
    } catch {}
  }, []);
  const pickGoal = (v: number) => {
    setGoal(v);
    try {
      localStorage.setItem(GOAL_KEY, String(v));
    } catch {}
  };
  const todaySec = week[6].sec;
  const share = Math.min(1, todaySec / (goal * 60));
  if (!books.length)
    return (
      <section className="lib-stats is-empty">
        <span aria-hidden="true">
          <Emo e="📖" />
        </span>
        <p>
          {L(
            'Kitobni sayt ichida o‘qishni boshlang — o‘qish vaqtingiz, sahifalaringiz va ketma-ket kunlaringiz shu yerda chiqadi.',
            'Start reading a book on the site — your reading time, pages and daily streak will appear here.',
            'Начните читать книгу на сайте — здесь появятся время чтения, страницы и серия дней.',
          )}
        </p>
      </section>
    );
  const tiles: { icon: typeof Clock3; label: string; value: string }[] = [
    {
      icon: Clock3,
      label: L('O‘qish vaqti', 'Reading time', 'Время чтения'),
      value: readTime(total, lang),
    },
    {
      icon: FileText,
      label: L('O‘qilgan sahifalar', 'Pages read', 'Прочитано страниц'),
      value: String(pagesRead),
    },
    {
      icon: CheckCircle2,
      label: L('Tugatilgan kitoblar', 'Books finished', 'Прочитано книг'),
      value: String(done),
    },
    {
      icon: Flame,
      label: L('Ketma-ket kunlar', 'Day streak', 'Дней подряд'),
      value: String(streak),
    },
  ];
  return (
    <section className="lib-stats has-goal" aria-labelledby="lib-stats-h">
      <h2 id="lib-stats-h">
        <Emo e="📊" /> {L('Mening o‘qishim', 'My reading', 'Моё чтение')}
      </h2>
      <figure className={'lib-goal' + (share >= 1 ? ' is-done' : '')}>
        <svg viewBox="0 0 84 84" aria-hidden="true">
          <circle cx="42" cy="42" r="34" className="lib-goal-track" />
          <circle
            cx="42"
            cy="42"
            r="34"
            className="lib-goal-fill"
            strokeDasharray={213.6}
            strokeDashoffset={213.6 * (1 - share)}
          />
        </svg>
        <span className="lib-goal-value">
          <b>{Math.floor(todaySec / 60)}</b>
          <small>
            / {goal} {L('daq', 'min', 'мин')}
          </small>
        </span>
        <figcaption>
          <b>
            {share >= 1
              ? '🎉 ' +
                L('Bugungi maqsad bajarildi', 'Today’s goal reached', 'Цель на сегодня выполнена')
              : L('Kunlik maqsad', 'Daily goal', 'Цель на день')}
          </b>
          <span
            className="lib-goal-pick"
            role="group"
            aria-label={L('Kunlik maqsad', 'Daily goal', 'Цель на день')}
          >
            {[10, 15, 30].map((v) => (
              <button key={v} type="button" aria-pressed={goal === v} onClick={() => pickGoal(v)}>
                {v} {L('daq', 'min', 'мин')}
              </button>
            ))}
          </span>
        </figcaption>
      </figure>
      <div className="lib-tiles">
        {tiles.map((t) => (
          <div className="lib-tile" key={t.label}>
            <t.icon size={18} aria-hidden="true" />
            <span>{t.label}</span>
            <b>{t.value}</b>
          </div>
        ))}
      </div>
      <figure className="lib-week">
        <figcaption>
          {L('So‘nggi 7 kun', 'Last 7 days', 'Последние 7 дней')} · <b>{readTime(weekSec, lang)}</b>
        </figcaption>
        <div
          className="lib-week-plot"
          role="img"
          aria-label={L(
            'Kunlar bo‘yicha o‘qish vaqti',
            'Reading time per day',
            'Время чтения по дням',
          )}
        >
          <span className="lib-week-max" aria-hidden="true">
            {readTime(max, lang)}
          </span>
          {week.map((x, i) => (
            <button
              type="button"
              key={x.d}
              className={'lib-week-col' + (x.today ? ' is-today' : '')}
              onMouseEnter={() => setTip(i)}
              onMouseLeave={() => setTip(null)}
              onFocus={() => setTip(i)}
              onBlur={() => setTip(null)}
              aria-label={`${x.d}: ${readTime(x.sec, lang)}`}
            >
              <span className="lib-week-bar" style={{ height: (x.sec / max) * 100 + '%' }} />
              <small>{x.w}</small>
              {tip === i && (
                <span className="lib-week-tip" role="tooltip">
                  {x.d.slice(8, 10)}.{x.d.slice(5, 7)} · {readTime(x.sec, lang)}
                </span>
              )}
            </button>
          ))}
        </div>
        <table className="sr-only">
          <caption>
            {L('Kunlar bo‘yicha o‘qish vaqti', 'Reading time per day', 'Время чтения по дням')}
          </caption>
          <tbody>
            {week.map((x) => (
              <tr key={x.d}>
                <th scope="row">{x.d}</th>
                <td>{readTime(x.sec, lang)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
    </section>
  );
}

/** Kitob haqida: katta muqova, izoh, sahifalar, o'qiganlar, mening joyim va «O'qish» / «Davom ettirish». */
function BookSheet({
  x,
  progress,
  lang,
  signedIn,
  onClose,
  onRead,
  onLocked,
}: {
  x: LibraryItem;
  progress?: ReadProgress;
  lang: Lang;
  signedIn: boolean;
  onClose: () => void;
  onRead: () => void;
  onLocked: () => void;
}) {
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const k = LIBRARY_KIND[x.kind] || LIBRARY_KIND.other;
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const pct = progress ? Math.round((progress.p / progress.n) * 100) : 0;
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className="panel lib-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lib-sheet-h"
      >
        <button
          type="button"
          className="av-close"
          aria-label={L('Yopish', 'Close', 'Закрыть')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <Cover x={x} lang={lang} />
        <div className="lib-sheet-body">
          <small>
            {k.icon} {tr(lang, ...k.name)}
          </small>
          <h2 id="lib-sheet-h">{x.h}</h2>
          {x.a && <p className="lib-author">{x.a}</p>}
          <ul className="lib-facts">
            {x.file?.pages && (
              <li>
                <FileText size={15} />{' '}
                {L(`${x.file.pages} bet`, `${x.file.pages} pages`, `${x.file.pages} стр.`)}
              </li>
            )}
            {x.file && (
              <li>
                📄 PDF ·{' '}
                {x.file.size < 1048576
                  ? Math.max(1, Math.round(x.file.size / 1024)) + ' KB'
                  : (x.file.size / 1048576).toFixed(1) + ' MB'}
              </li>
            )}
            {!!x.readers && (
              <li>
                <Users size={15} />{' '}
                {L(`${x.readers} kishi o‘qigan`, `${x.readers} readers`, `Читали: ${x.readers}`)}
              </li>
            )}
            {x.language && <li>🌐 {LIBRARY_LANGUAGE_NAME[x.language]}</li>}
            {x.popular && (
              <li>
                <Flame size={15} />{' '}
                <a href={LIBRARY_POPULAR_SOURCE} target="_blank" rel="noopener noreferrer">
                  {L(
                    'Mutolaa’da eng ko‘p o‘qilgan',
                    'Most read on Mutolaa',
                    'Самые читаемые на Mutolaa',
                  )}
                </a>
              </li>
            )}
          </ul>
          {x.t && <p className="lib-desc">{x.t}</p>}
          {progress && (
            <div className="lib-sheet-progress">
              <span>
                {progress.done
                  ? '✅ ' + L('O‘qib chiqilgan', 'Finished', 'Прочитано')
                  : L(
                      `${progress.p}-betda to‘xtagansiz`,
                      `You stopped at page ${progress.p}`,
                      `Вы остановились на стр. ${progress.p}`,
                    )}{' '}
                · {readTime(progress.t, lang)}
              </span>
              <span className="lib-bar" aria-hidden="true">
                <i style={{ width: (progress.done ? 100 : pct) + '%' }} />
              </span>
            </div>
          )}
          <div className="lib-sheet-actions">
            {x.locked ? (
              <Button onClick={onLocked}>
                <Lock size={16} />{' '}
                {L('Obuna bilan ochiladi', 'Opens with Premium', 'Откроется с подпиской')}
              </Button>
            ) : isBook(x) ? (
              signedIn ? (
                <Button onClick={onRead}>
                  <BookOpen size={16} />{' '}
                  {progress && !progress.done
                    ? L(
                        `Davom ettirish (${progress.p}-bet)`,
                        `Continue (page ${progress.p})`,
                        `Продолжить (стр. ${progress.p})`,
                      )
                    : progress?.done
                      ? L('Qayta o‘qish', 'Read again', 'Читать снова')
                      : L('O‘qishni boshlash', 'Start reading', 'Начать читать')}
                </Button>
              ) : (
                <Button onClick={onRead}>
                  {L('Kirib o‘qish', 'Sign in to read', 'Войти и читать')}
                </Button>
              )
            ) : null}
            {x.link && !x.locked && (
              <Button variant="outline" asChild>
                <a href={x.link} target="_blank" rel="noopener noreferrer">
                  {/^https:\/\/mutolaa\.com\//.test(x.link)
                    ? L('Mutolaa’da o‘qish', 'Read on Mutolaa', 'Читать на Mutolaa')
                    : isBook(x)
                      ? L('Manba saytida ochish', 'Open on the source site', 'Открыть на сайте')
                      : L('Havolani ochish', 'Open the link', 'Открыть ссылку')}{' '}
                  <ArrowUpRight size={15} />
                </a>
              </Button>
            )}
            <ReportProblem kind="library" about={x.id} subject={x.h} />
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
