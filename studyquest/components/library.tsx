'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Download,
  FileText,
  Copyright,
  Flame,
  GraduationCap,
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
import { broke, reached, technical } from './usage';
import { SitePicture, SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { Button } from './ui/button';
import { ReportProblem } from './report-problem';
import { navigate } from './nav';
import { openBackOffice } from './backoffice/sections';
import { PremiumBadge } from './premium';
import { PremiumOffer } from './parts';
import { BookReader } from './book-reader';
import { tr } from '@/lib/points';
import { downloadFile } from '@/lib/library-upload';
import { parseYouTube, ytEmbed } from '@/lib/youtube';
import {
  LIBRARY_KIND,
  LIBRARY_KINDS,
  LIBRARY_LANGUAGES,
  LIBRARY_LANGUAGE_NAME,
  LIBRARY_POPULAR_SOURCE,
  FILE_NAME,
  RIGHTS_INFO,
  fileType,
  pdfLink,
  sizeText,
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
import type { Vars } from '@/lib/cms/runtime';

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
/** sayt ichida o'qiladigan kitob: saytga yuklangan yoki havoladagi PDF (Word, Excel, PowerPoint — faqat yuklab olinadi) */
const isBook = (x: LibraryItem) => (x.file ? fileType(x.file) === 'pdf' : !!pdfLink(x));
/** sayt ichida ko'riladigan YouTube videodars */
const videoOf = (x: LibraryItem) =>
  x.kind === 'video' && x.link && !x.locked ? parseYouTube(x.link) : null;
/** yopiq materialning tugma yozuvi: obuna, kursga ruxsat yoki saytga kirish kerak */
const lockText = (x: LibraryItem, lang: Lang) =>
  x.why === 'course'
    ? tr(lang, 'Kurs uchun', 'Course only', 'Для курса', 'library.course-only.text')
    : x.why === 'signed'
      ? tr(lang, 'Kirib ko‘rish', 'Sign in to open', 'Войти и открыть', 'library.sign-in-open.text')
      : tr(lang, 'Obuna bilan', 'With Premium', 'С подпиской', 'library.with-premium.text');
/** qidiruv: katta-kichik harf va tutuq belgilari (o‘ / o' / oʻ) farq qilmaydi */
const searchText = (v: string) =>
  v
    .toLowerCase()
    .normalize('NFKC')
    .replace(/['’‘ʻʼ`]/g, '');
/** «2 soat 15 daq», «12 daq», «40 son» */
export function readTime(sec: number, lang: Lang) {
  const m = Math.round(sec / 60);
  if (sec < 60)
    return tr(lang, '{seconds} son', '{seconds} s', '{seconds} с', 'library.s.text', {
      seconds: sec,
    });
  if (m < 60)
    return tr(lang, '{minutes} daq', '{minutes} min', '{minutes} мин', 'library.min.text', {
      minutes: m,
    });
  const h = Math.floor(m / 60),
    r = m % 60;
  return r
    ? tr(
        lang,
        '{hours} soat {r} daq',
        '{hours} h {r} min',
        '{hours} ч {r} мин',
        'library.h-min.text',
        { hours: h, r },
      )
    : tr(lang, '{hours} soat', '{hours} h', '{hours} ч', 'library.h.text', { hours: h });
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
  const L = useCallback(
    (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
      tr(lang, uz, en, ru, key, vars),
    [lang],
  );
  const [view, setView] = useState<View | null>(null),
    [error, setError] = useState(''),
    [q, setQ] = useState(''),
    [kind, setKind] = useState<LibraryKind | ''>(''),
    [language, setLanguage] = useState<LibraryLanguage | ''>(''),
    [course, setCourse] = useState(''),
    [topic, setTopic] = useState(''),
    [tries, setTries] = useState(0),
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
        if (!r.ok) throw Object.assign(new Error(v.error), { status: r.status });
        if (!live) return;
        setView(v);
        setError('');
      })
      .catch((e) => {
        if (!live) return;
        setError((e as Error).message);
        if (technical(e)) broke('book', 'look');
      });
    return () => {
      live = false;
    };
  }, [request, uid, tries]);
  // tarmoq uzilganda yoki fayl yangilanganda ro'yxat qayta olinadi
  const reload = useCallback(() => setTries((n) => n + 1), []);
  const onSaved = useCallback((mine: MyReading) => setView((v) => (v ? { ...v, mine } : v)), []);
  const items = useMemo(() => view?.items || [], [view]);
  const mine = view?.mine || null;
  const fav = mine?.fav || {};
  const counts = useMemo(() => {
    const c: Partial<Record<LibraryKind, number>> = {};
    for (const x of items) c[x.kind] = (c[x.kind] || 0) + 1;
    return c;
  }, [items]);
  // kurs va mavzu filtri — faqat materiali borlari
  const courses = (data?.courses || []).filter((c) => items.some((x) => x.course === c.id));
  const topics = (data?.lessons || [])
    .filter((l) => l.courseId === course && items.some((x) => x.lesson === l.id))
    .sort((a, b) => a.order - b.order);
  const languages = LIBRARY_LANGUAGES.filter((l) => items.some((x) => x.language === l));
  const onShelf = (x: LibraryItem, s: Shelf) =>
    s === 'all' ||
    (s === 'popular' && !!x.popular) ||
    (s === 'fav' && !!fav[x.id]) ||
    (s === 'reading' && !!mine?.books[x.id] && !mine.books[x.id].done) ||
    (s === 'done' && !!mine?.books[x.id]?.done);
  const needle = searchText(q.trim());
  // ro'yxat hali kelmagan: joyi oldindan band qilinadi — kelganda sahifa sakramaydi, sanoqlar «0» ko'rinmaydi
  const wait = !view && !error;
  const list = items
    .filter(
      (x) =>
        onShelf(x, shelf) &&
        (!kind || x.kind === kind) &&
        (!language || x.language === language) &&
        (!course || x.course === course) &&
        (!topic || x.lesson === topic) &&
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
  // 📈 11: bo'lim ko'rildi, kitob tanlandi (qaysi kitob ekani yozilmaydi)
  const step =
    !view || !signedIn ? '' : !sub ? 'look' : detailId && opened && isBook(opened) ? 'pick' : '';
  useEffect(() => {
    if (step) reached('book', step);
  }, [step]);
  const continuing = items
    .filter((x) => isBook(x) && !!mine?.books[x.id] && !mine.books[x.id].done)
    .sort((a, b) => (mine!.books[b.id].at || 0) - (mine!.books[a.id].at || 0))
    .slice(0, 6);
  const close = () => navigate('library');
  const read = (x: LibraryItem) => {
    if (x.locked)
      return x.why === 'signed'
        ? navigate('login')
        : x.why === 'course'
          ? navigate('library/' + x.id)
          : setOffer(true);
    // video va Office fayli — kartasida ko'riladi yoki yuklab olinadi
    if (videoOf(x) || (x.file && !isBook(x))) return navigate('library/' + x.id);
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
        toast(
          L(
            '🔗 Havola nusxalandi',
            '🔗 Link copied',
            '🔗 Ссылка скопирована',
            'library.link-copied.message',
          ),
        );
      }
    } catch {}
  };
  const shelves: { id: Shelf; icon: typeof BookOpen; label: string; n: number }[] = [
    {
      id: 'all',
      icon: Library2,
      label: L('Barcha kitoblar', 'All books', 'Все книги', 'library.all-books.label'),
      n: items.length,
    },
    ...(items.some((x) => x.popular)
      ? [
          {
            id: 'popular' as const,
            icon: Flame,
            label: L('Eng ko‘p o‘qilgan', 'Most read', 'Самые читаемые', 'library.most-read.label'),
            n: items.filter((x) => x.popular).length,
          },
        ]
      : []),
    ...(signedIn
      ? [
          {
            id: 'fav' as const,
            icon: Heart,
            label: L('Sevimlilar', 'Favourites', 'Избранное', 'library.favourites.label'),
            n: items.filter((x) => fav[x.id]).length,
          },
          {
            id: 'reading' as const,
            icon: BookOpen,
            label: L('O‘qiyotganlarim', 'Reading now', 'Читаю', 'library.reading-now.label'),
            n: items.filter((x) => onShelf(x, 'reading')).length,
          },
          {
            id: 'done' as const,
            icon: CheckCircle2,
            label: L('O‘qib chiqilganlar', 'Finished', 'Прочитано', 'library.finished.label'),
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
        aria-label={L(
          'Kutubxona menyusi',
          'Library menu',
          'Меню библиотеки',
          'library.library-menu.aria',
        )}
      >
        <h1 className="lib-brand">
          <Emo e="📚" />{' '}
          <span>{L('Kutubxona', 'Library', 'Библиотека', 'library.library.title')}</span>
        </h1>
        <p className="lib-side-h">{L('Menyu', 'Menu', 'Меню', 'library.menu.text')}</p>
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
              {view && <em>{s.n}</em>}
            </button>
          ))}
        </nav>
        {wait && (
          <nav className="lib-side-list lib-kinds is-wait" aria-hidden="true">
            <button type="button" disabled tabIndex={-1}>
              <span>…</span>
            </button>
          </nav>
        )}
        {!!items.length && (
          <>
            <p className="lib-side-h">{L('Turlari', 'Types', 'Типы', 'library.types.text')}</p>
            <nav
              className="lib-side-list lib-kinds"
              aria-label={L('Manba turi', 'Kind', 'Тип', 'library.kind.aria')}
            >
              <button className={!kind ? 'is-on on' : ''} onClick={() => setKind('')}>
                <span>{L('Hammasi', 'All', 'Все', 'library.all.button')}</span>{' '}
                <em>{items.length}</em>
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
            <Plus size={16} />{' '}
            {L('Kitob qo‘shish', 'Add a book', 'Добавить книгу', 'library.add-book.button')}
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
                'library.search-books-authors-topics.placeholder',
              )}
              aria-label={L(
                'Kutubxonadan qidirish',
                'Search the library',
                'Поиск в библиотеке',
                'library.search-library.aria',
              )}
            />
          </label>
          <PremiumBadge state={view?.premium} />
        </div>

        {view && !!items.length && shelf === 'all' && !kind && !language && !course && !needle && (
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
              {L(
                'Davom ettirish',
                'Continue reading',
                'Продолжить чтение',
                'library.continue-reading.title',
              )}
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
                            '{page}-bet / {count}',
                            'Page {page} of {count}',
                            'Стр. {page} из {count}',
                            'library.page.text',
                            { page: p.p, count: p.n },
                          )}{' '}
                          · {readTime(p.t, lang)}
                        </small>
                        <span className="lib-bar" aria-hidden="true">
                          <i style={{ width: pct + '%' }} />
                        </span>
                        <em>
                          {pct}% ·{' '}
                          {L('Davom ettirish', 'Continue', 'Продолжить', 'library.continue.button')}{' '}
                          →
                        </em>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div className="lib-list-head" hidden={wait}>
          <h2>{title}</h2>
          <div className="lib-list-tools">
            <select
              className="lib-pill-select"
              value={kind}
              aria-label={L('Turi', 'Type', 'Тип', 'library.type.aria')}
              onChange={(e) => setKind(e.target.value as LibraryKind | '')}
            >
              <option value="">
                {L(
                  'Barcha turlar',
                  'All categories',
                  'Все категории',
                  'library.all-categories.label',
                )}
              </option>
              {LIBRARY_KINDS.filter((k) => counts[k]).map((k) => (
                <option key={k} value={k}>
                  {tr(lang, ...LIBRARY_KIND[k].name)}
                </option>
              ))}
            </select>
            {courses.length > 0 && (
              <select
                className="lib-pill-select"
                value={course}
                aria-label={L('Kurs', 'Course', 'Курс', 'library.course.aria')}
                onChange={(e) => {
                  setCourse(e.target.value);
                  setTopic('');
                }}
              >
                <option value="">
                  {L('Barcha kurslar', 'All courses', 'Все курсы', 'library.all-courses.label')}
                </option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            {topics.length > 0 && (
              <select
                className="lib-pill-select"
                value={topic}
                aria-label={L('Mavzu', 'Topic', 'Тема', 'library.topic.aria')}
                onChange={(e) => setTopic(e.target.value)}
              >
                <option value="">
                  {L('Barcha mavzular', 'All topics', 'Все темы', 'library.all-topics.label')}
                </option>
                {topics.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            )}
            {languages.length > 1 && (
              <select
                className="lib-pill-select"
                value={language}
                aria-label={L('Tili', 'Language', 'Язык', 'library.language.aria')}
                onChange={(e) => setLanguage(e.target.value as LibraryLanguage | '')}
              >
                <option value="">
                  {L('Barcha tillar', 'All languages', 'Все языки', 'library.all-languages.label')}
                </option>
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
              aria-label={L('Tartib', 'Sort', 'Сортировка', 'library.sort.aria')}
              onChange={(e) => setSort(e.target.value as Sort)}
            >
              <option value="new">
                {L('Yangilari', 'Newest', 'Новые', 'library.newest.label')}
              </option>
              <option value="popular">
                {L('Ko‘p o‘qilgan', 'Most read', 'Популярные', 'library.most-read-2.label')}
              </option>
              <option value="az">{L('A–Z', 'A–Z', 'А–Я', 'library.z.label')}</option>
            </select>
            <span
              className="lib-layout"
              role="group"
              aria-label={L('Ko‘rinish', 'View', 'Вид', 'library.view.aria')}
            >
              <button
                type="button"
                aria-pressed={layout === 'shelf'}
                aria-label={L('Javon ko‘rinishi', 'Shelf view', 'Полка', 'library.shelf-view.aria')}
                title={L('Javon', 'Shelf', 'Полка', 'library.shelf.aria')}
                onClick={() => pickLayout('shelf')}
              >
                <LayoutGrid size={16} />
              </button>
              <button
                type="button"
                aria-pressed={layout === 'rows'}
                aria-label={L(
                  'Ro‘yxat ko‘rinishi',
                  'List view',
                  'Список',
                  'library.list-view.aria',
                )}
                title={L('Ro‘yxat', 'List', 'Список', 'library.list.aria')}
                onClick={() => pickLayout('rows')}
              >
                <Rows3 size={16} />
              </button>
            </span>
          </div>
        </div>
        {error && (
          <div className="error-state lib-fail" role="alert">
            <span>
              {view
                ? error
                : L(
                    'Ma’lumot olinmadi.',
                    'Could not load.',
                    'Не удалось загрузить.',
                    'library.could-not-load.text',
                  )}
            </span>
            <Button size="sm" variant="outline" onClick={reload}>
              {L('Qayta urinish', 'Try again', 'Повторить', 'library.try-again.button')}
            </Button>
          </div>
        )}
        {wait && (
          <div className="part-wait" role="status" aria-busy="true">
            <i />
            <i />
            <i />
          </div>
        )}
        {view && !!(reading || detailId) && !opened && (
          <div className="lib-gone" role="status">
            <span>
              {L(
                'Bu material topilmadi yoki yopilgan.',
                'This item was not found or is closed.',
                'Материал не найден или закрыт.',
                'library.this-item-was-not.text',
              )}
            </span>
            <Button size="sm" variant="outline" onClick={close}>
              {L(
                'Kutubxonaga qaytish',
                'Back to the library',
                'В библиотеку',
                'library.back-library.button',
              )}
            </Button>
          </div>
        )}
        {view && !items.length && (
          <div className="soft-empty panel">
            <span>📚</span>
            <p>
              {admin
                ? L(
                    'Kutubxona hozircha bo‘sh. «Kitob qo‘shish» orqali birinchi PDF kitob yoki qo‘llanmani joylang.',
                    'The library is empty. Use “Add a book” to post the first PDF book or guide.',
                    'Библиотека пока пуста. Добавьте первую книгу в PDF или пособие.',
                    'library.library-empty-use-add.empty',
                  )
                : L(
                    'Kutubxona to‘ldirilmoqda — tez orada kitob va qo‘llanmalar shu yerda chiqadi.',
                    'The library is being filled — books and guides will appear here soon.',
                    'Библиотека наполняется — скоро здесь появятся книги и пособия.',
                    'library.library-being-filled-books.empty',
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
                    'library.no-favourites-yet-tap.empty',
                  )
                : L(
                    'Hech narsa topilmadi.',
                    'Nothing found.',
                    'Ничего не найдено.',
                    'library.nothing-found.empty',
                  )}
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
                            'library.remove-from-favourites.aria',
                          ) +
                          ': ' +
                          x.h
                        : L(
                            'Sevimlilarga qo‘shish',
                            'Add to favourites',
                            'В избранное',
                            'library.add-favourites.aria',
                          ) +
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
                                '{pages} bet',
                                '{pages} pages',
                                '{pages} стр.',
                                'library.pages.text',
                                { pages: x.file.pages },
                              )
                            : 'PDF'}
                        </>
                      ) : x.file ? (
                        <>
                          <FileText size={13} aria-hidden="true" />
                          {FILE_NAME[fileType(x.file)]} · {sizeText(x.file.size)}
                        </>
                      ) : (
                        <>
                          <ArrowUpRight size={13} aria-hidden="true" />
                          {L('Havola', 'Link', 'Ссылка', 'library.link.text')}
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
                            <Lock size={14} /> {lockText(x, lang)}
                          </>
                        ) : p?.done ? (
                          <>
                            <CheckCircle2 size={14} />{' '}
                            {L(
                              'O‘qib chiqilgan',
                              'Finished',
                              'Прочитано',
                              'library.finished.button',
                            )}
                          </>
                        ) : p ? (
                          <>
                            <BookOpen size={14} />{' '}
                            {L(
                              'Davom ettirish',
                              'Continue',
                              'Продолжить',
                              'library.continue-2.button',
                            )}
                          </>
                        ) : isBook(x) ? (
                          <>
                            <BookOpen size={14} />{' '}
                            {L('O‘qish', 'Read', 'Читать', 'library.read.button')}
                          </>
                        ) : x.file || videoOf(x) ? (
                          <>{L('Ochish', 'Open', 'Открыть', 'library.open.button')}</>
                        ) : (
                          <>
                            {L('Ochish', 'Open', 'Открыть', 'library.open-2.button')}{' '}
                            <ArrowUpRight size={14} />
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        className="lib-icon"
                        aria-label={
                          L('Ulashish', 'Share', 'Поделиться', 'library.share.aria') + ': ' + x.h
                        }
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
          courseTitle={data?.courses.find((c) => c.id === opened.course)?.title}
          topicTitle={data?.lessons.find((l) => l.id === opened.lesson)?.title}
        />
      )}
      {reading && opened && isBook(opened) && signedIn && (
        <BookReader
          key={opened.id}
          item={opened}
          progress={mine?.books[opened.id]}
          onClose={() => navigate('library/' + opened.id)}
          onSaved={onSaved}
          onStale={reload}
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
      {x.pro && (
        <em className="lib-pro">
          💎 {tr(lang, 'Obuna', 'Premium', 'Подписка', 'library.premium.text')}
        </em>
      )}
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
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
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
        aria-label={
          L('Kitob haqida', 'About the book', 'О книге', 'library.about-book.aria') + ': ' + x.h
        }
        tabIndex={-1}
      >
        <Cover x={x} lang={lang} shelf />
      </button>
      <div className="lib-spot-body" aria-live="polite">
        <span className="lib-spot-eyebrow">
          <EmoText
            text={
              chosen
                ? '🎲 ' +
                  L(
                    'Siz uchun tanlandi',
                    'Picked for you',
                    'Выбрано для вас',
                    'library.picked-for.text',
                  )
                : '📅 ' + L('Kun kitobi', 'Book of the day', 'Книга дня', 'library.book-day.text')
            }
          />
        </span>
        <h2 id="lib-spot-h">{x.h}</h2>
        <p className="lib-spot-meta">
          <Emo e={k.icon} /> {tr(lang, ...k.name)}
          {x.a && ' · ' + x.a}
          {!!x.readers &&
            ' · ' +
              L(
                '{readers} kishi o‘qigan',
                '{readers} readers',
                'читали: {readers}',
                'library.readers.text',
                { readers: x.readers },
              )}
        </p>
        {x.t && <p className="lib-spot-text">{x.t}</p>}
        {p && !p.done && (
          <span className="lib-spot-progress">
            <span className="lib-bar" aria-hidden="true">
              <i style={{ width: pct + '%' }} />
            </span>
            {L('{pct}% o‘qilgan', '{pct}% read', 'прочитано {pct}%', 'library.read.text', { pct })}
          </span>
        )}
        <div className="lib-spot-actions">
          <Button onClick={() => (x.locked ? onOpen(x) : onRead(x))} disabled={!!rolling}>
            {x.locked ? (
              <>
                <Lock size={16} /> {lockText(x, lang)}
              </>
            ) : isBook(x) ? (
              <>
                <BookOpen size={16} />{' '}
                {p && !p.done
                  ? L('Davom ettirish', 'Continue', 'Продолжить', 'library.continue-3.button')
                  : L('O‘qish', 'Read', 'Читать', 'library.read-2.button')}
              </>
            ) : (
              <>
                {L('Ochish', 'Open', 'Открыть', 'library.open-3.button')} <ArrowUpRight size={16} />
              </>
            )}
          </Button>
          <Button variant="outline" onClick={() => onOpen(x)} disabled={!!rolling}>
            {L('Batafsil', 'Details', 'Подробнее', 'library.details.button')}
          </Button>
          {pool.length > 1 && (
            <Button
              variant="ghost"
              className="lib-spot-dice"
              onClick={surprise}
              disabled={!!rolling}
            >
              <Shuffle size={16} />{' '}
              {L('Tasodifiy kitob', 'Surprise me', 'Случайная книга', 'library.surprise-me.button')}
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
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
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
            'library.start-reading-book-on.empty',
          )}
        </p>
      </section>
    );
  const tiles: { icon: typeof Clock3; label: string; value: string }[] = [
    {
      icon: Clock3,
      label: L('O‘qish vaqti', 'Reading time', 'Время чтения', 'library.reading-time.label'),
      value: readTime(total, lang),
    },
    {
      icon: FileText,
      label: L('O‘qilgan sahifalar', 'Pages read', 'Прочитано страниц', 'library.pages-read.label'),
      value: String(pagesRead),
    },
    {
      icon: CheckCircle2,
      label: L(
        'Tugatilgan kitoblar',
        'Books finished',
        'Прочитано книг',
        'library.books-finished.label',
      ),
      value: String(done),
    },
    {
      icon: Flame,
      label: L('Ketma-ket kunlar', 'Day streak', 'Дней подряд', 'library.day-streak.label'),
      value: String(streak),
    },
  ];
  return (
    <section className="lib-stats has-goal" aria-labelledby="lib-stats-h">
      <h2 id="lib-stats-h">
        <Emo e="📊" />{' '}
        {L('Mening o‘qishim', 'My reading', 'Моё чтение', 'library.my-reading.title')}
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
            / {goal} {L('daq', 'min', 'мин', 'library.min-2.text')}
          </small>
        </span>
        <figcaption>
          <b>
            {share >= 1
              ? '🎉 ' +
                L(
                  'Bugungi maqsad bajarildi',
                  'Today’s goal reached',
                  'Цель на сегодня выполнена',
                  'library.todays-goal-reached.text',
                )
              : L('Kunlik maqsad', 'Daily goal', 'Цель на день', 'library.daily-goal.text')}
          </b>
          <span
            className="lib-goal-pick"
            role="group"
            aria-label={L('Kunlik maqsad', 'Daily goal', 'Цель на день', 'library.daily-goal.aria')}
          >
            {[10, 15, 30].map((v) => (
              <button key={v} type="button" aria-pressed={goal === v} onClick={() => pickGoal(v)}>
                {v} {L('daq', 'min', 'мин', 'library.min.button')}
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
          {L('So‘nggi 7 kun', 'Last 7 days', 'Последние 7 дней', 'library.last-7-days.text')} ·{' '}
          <b>{readTime(weekSec, lang)}</b>
        </figcaption>
        <div
          className="lib-week-plot"
          role="img"
          aria-label={L(
            'Kunlar bo‘yicha o‘qish vaqti',
            'Reading time per day',
            'Время чтения по дням',
            'library.reading-time-per-day.aria',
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
            {L(
              'Kunlar bo‘yicha o‘qish vaqti',
              'Reading time per day',
              'Время чтения по дням',
              'library.reading-time-per-day.text',
            )}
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
  courseTitle,
  topicTitle,
}: {
  x: LibraryItem;
  progress?: ReadProgress;
  lang: Lang;
  signedIn: boolean;
  onClose: () => void;
  onRead: () => void;
  onLocked: () => void;
  courseTitle?: string;
  topicTitle?: string;
}) {
  const { request, toast } = useApp();
  const video = videoOf(x);
  const [down, setDown] = useState<number | null>(null);
  const download = async () => {
    setDown(0);
    try {
      await downloadFile(request, x, setDown);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setDown(null);
    }
  };
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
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
          aria-label={L('Yopish', 'Close', 'Закрыть', 'library.close.aria')}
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
                {L('{pages} bet', '{pages} pages', '{pages} стр.', 'library.pages-2.text', {
                  pages: x.file.pages,
                })}
              </li>
            )}
            {x.file && (
              <li>
                <Emo e="📄" /> {FILE_NAME[fileType(x.file)]} · {sizeText(x.file.size)}
              </li>
            )}
            {!!x.readers && (
              <li>
                <Users size={15} />{' '}
                {L(
                  '{readers} kishi o‘qigan',
                  '{readers} readers',
                  'Читали: {readers}',
                  'library.readers-2.text',
                  { readers: x.readers },
                )}
              </li>
            )}
            {x.language && (
              <li>
                <Emo e="🌐" /> {LIBRARY_LANGUAGE_NAME[x.language]}
              </li>
            )}
            {courseTitle && (
              <li>
                <GraduationCap size={15} aria-hidden="true" /> {courseTitle}
                {topicTitle && ' → ' + topicTitle}
              </li>
            )}
            {x.rights && x.rights !== 'link' && (
              <li>
                <Copyright size={15} aria-hidden="true" /> {tr(lang, ...RIGHTS_INFO[x.rights])}
              </li>
            )}
            {x.popular && (
              <li>
                <Flame size={15} />{' '}
                <a href={LIBRARY_POPULAR_SOURCE} target="_blank" rel="noopener noreferrer">
                  {L(
                    'Mutolaa’da eng ko‘p o‘qilgan',
                    'Most read on Mutolaa',
                    'Самые читаемые на Mutolaa',
                    'library.most-read-on-mutolaa.label',
                  )}
                </a>
              </li>
            )}
          </ul>
          {x.t && <p className="lib-desc">{x.t}</p>}
          {video && (
            <div className="topic-video-frame lib-video">
              <iframe
                src={ytEmbed(video.id, video.s)}
                title={x.h}
                allow="encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            </div>
          )}
          {x.why === 'course' && (
            <p className="lib-closed">
              {L(
                'Bu material shu kursga ruxsati bor qatnashchilar uchun ochiladi.',
                'This item opens for participants who have access to the course.',
                'Материал открыт участникам, у которых есть доступ к курсу.',
                'library.this-item-opens-for.text',
              )}
            </p>
          )}
          {progress && (
            <div className="lib-sheet-progress">
              <span>
                {progress.done
                  ? '✅ ' + L('O‘qib chiqilgan', 'Finished', 'Прочитано', 'library.finished.text')
                  : L(
                      '{page}-betda to‘xtagansiz',
                      'You stopped at page {page}',
                      'Вы остановились на стр. {page}',
                      'library.stopped-at-page.text',
                      { page: progress.p },
                    )}{' '}
                · {readTime(progress.t, lang)}
              </span>
              <span className="lib-bar" aria-hidden="true">
                <i style={{ width: (progress.done ? 100 : pct) + '%' }} />
              </span>
            </div>
          )}
          <div className="lib-sheet-actions">
            {x.why === 'course' ? null : x.why === 'signed' ? (
              <Button onClick={onRead}>
                <Lock size={16} /> {lockText(x, lang)}
              </Button>
            ) : x.locked ? (
              <Button onClick={onLocked}>
                <Lock size={16} />{' '}
                {L(
                  'Obuna bilan ochiladi',
                  'Opens with Premium',
                  'Откроется с подпиской',
                  'library.opens-with-premium.button',
                )}
              </Button>
            ) : isBook(x) ? (
              signedIn ? (
                <Button onClick={onRead}>
                  <BookOpen size={16} />{' '}
                  {progress && !progress.done
                    ? L(
                        'Davom ettirish ({page}-bet)',
                        'Continue (page {page})',
                        'Продолжить (стр. {page})',
                        'library.continue-page.button',
                        { page: progress.p },
                      )
                    : progress?.done
                      ? L('Qayta o‘qish', 'Read again', 'Читать снова', 'library.read-again.button')
                      : L(
                          'O‘qishni boshlash',
                          'Start reading',
                          'Начать читать',
                          'library.start-reading.button',
                        )}
                </Button>
              ) : (
                <Button onClick={onRead}>
                  {L(
                    'Kirib o‘qish',
                    'Sign in to read',
                    'Войти и читать',
                    'library.sign-in-read.button',
                  )}
                </Button>
              )
            ) : null}
            {x.file && x.dl && !x.locked && (
              <Button
                variant={isBook(x) ? 'outline' : 'default'}
                disabled={down !== null}
                onClick={() => (signedIn ? void download() : navigate('login'))}
              >
                <Download size={16} />{' '}
                {down === null
                  ? L('Yuklab olish', 'Download', 'Скачать', 'library.download.button')
                  : L('Yuklanmoqda', 'Downloading', 'Загрузка', 'library.downloading.button') +
                    ` ${down}%`}
              </Button>
            )}
            {x.link && !x.locked && (
              <Button variant="outline" asChild>
                <a href={x.link} target="_blank" rel="noopener noreferrer">
                  {/^https:\/\/mutolaa\.com\//.test(x.link)
                    ? L(
                        'Mutolaa’da o‘qish',
                        'Read on Mutolaa',
                        'Читать на Mutolaa',
                        'library.read-on-mutolaa.label',
                      )
                    : isBook(x)
                      ? L(
                          'Manba saytida ochish',
                          'Open on the source site',
                          'Открыть на сайте',
                          'library.open-on-source-site.label',
                        )
                      : L(
                          'Havolani ochish',
                          'Open the link',
                          'Открыть ссылку',
                          'library.open-link.label',
                        )}{' '}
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
