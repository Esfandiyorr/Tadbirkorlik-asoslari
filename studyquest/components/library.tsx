'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowUpRight, BookOpen, Lock, Plus, Search } from 'lucide-react';
import { useApp } from './provider';
import { SitePicture, SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { Button } from './ui/button';
import { navigate } from './dashboard';
import { openBackOffice } from './backoffice';
import { PremiumBadge, PremiumOffer } from './premium';
import { tr } from '@/lib/points';
import { lastBookId } from '@/lib/book-position';
import { BookReader, LibraryBack } from './book-reader';
import {
  LIBRARY_KIND,
  LIBRARY_KINDS,
  LIBRARY_LANGUAGES,
  LIBRARY_LANGUAGE_NAME,
  LIBRARY_POPULAR_SOURCE,
  libraryReadingMode,
  type LibraryItem,
  type LibraryKind,
  type LibraryLanguage,
  type PremiumInfo,
  type PremiumState,
} from '@/lib/library';

type View = { items: LibraryItem[]; premium: PremiumState | null; info: PremiumInfo | null };
const hue = (s: string) => {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % 360;
};

const searchText = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKC')
    .replace(/['’‘ʻʼ`]/g, '');

export function Library({ bookId }: { bookId?: string }) {
  const { data, lang, request } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const [snapshot, setSnapshot] = useState<{ uid: string | undefined; view: View } | null>(null),
    [error, setError] = useState(''),
    [q, setQ] = useState(''),
    [kind, setKind] = useState<LibraryKind | ''>(''),
    [language, setLanguage] = useState<LibraryLanguage | ''>(''),
    [lastId, setLastId] = useState<string | null>(null),
    [offer, setOffer] = useState(false);
  const uid = data?.user?.id;
  const view = snapshot?.uid === uid ? snapshot?.view : null;
  useEffect(() => setLastId(lastBookId()), []);
  useEffect(() => {
    let live = true;
    setError('');
    request('/api/platform?view=library')
      .then(async (r) => {
        const v = await r.json();
        if (!r.ok) throw new Error(v.error);
        if (live) setSnapshot({ uid, view: v });
      })
      .catch((e) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [request, uid]);
  const items = view?.items || [];
  const counts = useMemo(() => {
    const c: Partial<Record<LibraryKind, number>> = {};
    for (const x of items) c[x.kind] = (c[x.kind] || 0) + 1;
    return c;
  }, [items]);
  const languages = LIBRARY_LANGUAGES.filter((value) =>
    items.some((item) => item.language === value),
  );
  const last = items.find((item) => item.id === lastId && libraryReadingMode(item) !== 'source');
  const needle = searchText(q.trim());
  const list = items.filter(
    (x) =>
      (!kind || x.kind === kind) &&
      (!language || x.language === language) &&
      (!needle || searchText([x.h, x.a, x.t].join(' ')).includes(needle)),
  );
  const admin = data?.user?.role === 'admin';

  if (bookId) {
    const book = items.find((item) => item.id === bookId);
    if (book && !book.locked) return <BookReader key={book.id} item={book} />;
    return (
      <div className="book-reader">
        <header className="book-topbar">
          <LibraryBack />
        </header>
        <div className="book-message" role={error ? 'alert' : 'status'}>
          {error ? (
            error
          ) : book?.locked ? (
            <button className="book-control" type="button" onClick={() => setOffer(true)}>
              <Lock size={17} aria-hidden="true" />
              {L('Obuna bilan ochiladi', 'Opens with Premium', 'Откроется с подпиской')}
            </button>
          ) : view ? (
            L('Kitob topilmadi.', 'Book not found.', 'Книга не найдена.')
          ) : (
            L('Yuklanmoqda…', 'Loading…', 'Загрузка…')
          )}
        </div>
        {offer && <PremiumOffer info={view?.info} onClose={() => setOffer(false)} />}
      </div>
    );
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {L('FOYDALI MANBALAR', 'USEFUL RESOURCES', 'ПОЛЕЗНЫЕ МАТЕРИАЛЫ')}
          </span>
          <h1>📚 {L('Kutubxona', 'Library', 'Библиотека')}</h1>
          <p>
            {items.some((item) => item.popular) ? (
              <a
                className="lib-catalog-source"
                href={LIBRARY_POPULAR_SOURCE}
                target="_blank"
                rel="noopener noreferrer"
              >
                {L(
                  'Mutolaa’da eng ko‘p o‘qilgan kitoblar',
                  'Most-read books on Mutolaa',
                  'Самые читаемые книги на Mutolaa',
                )}
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            ) : (
              L(
                'Kitoblar, qo‘llanmalar, maqolalar, videolar, qonunlar va tayyor namunalar — bir joyda.',
                'Books, guides, articles, videos, laws and ready templates — in one place.',
                'Книги, пособия, статьи, видео, законы и готовые шаблоны — в одном месте.',
              )
            )}
          </p>
        </div>
        <div className="page-heading-side">
          <PremiumBadge state={view?.premium} />
          {admin && (
            <Button
              variant="outline"
              onClick={() => {
                openBackOffice('library');
                navigate('admin');
              }}
            >
              <Plus size={16} /> {L('Manba qo‘shish', 'Add a resource', 'Добавить материал')}
            </Button>
          )}
        </div>
      </div>
      {last && (
        <a className="lib-resume" href={'#library/' + last.id}>
          <BookOpen size={21} aria-hidden="true" />
          <span>
            <small>{L('O‘qishni davom ettirish', 'Continue reading', 'Продолжить чтение')}</small>
            <b>{last.h}</b>
          </span>
          <ArrowRight size={19} aria-hidden="true" />
        </a>
      )}
      <div className="lib-tools">
        <div className="lib-search-row">
          <label className="lib-search">
            <Search size={17} aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={L(
                'Nomi yoki muallifi bo‘yicha qidirish',
                'Search by title or author',
                'Поиск по названию или автору',
              )}
              aria-label={L('Kutubxonadan qidirish', 'Search the library', 'Поиск в библиотеке')}
            />
          </label>
          {languages.length > 0 && (
            <select
              className="lib-language"
              value={language}
              aria-label={L('Kitob tili', 'Book language', 'Язык книги')}
              onChange={(e) => setLanguage(e.target.value as LibraryLanguage | '')}
            >
              <option value="">{L('Barcha tillar', 'All languages', 'Все языки')}</option>
              {languages.map((value) => (
                <option key={value} value={value}>
                  {LIBRARY_LANGUAGE_NAME[value]}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="lib-kinds" role="group" aria-label={L('Manba turi', 'Kind', 'Тип')}>
          <button className={!kind ? 'on' : ''} aria-pressed={!kind} onClick={() => setKind('')}>
            {L('Hammasi', 'All', 'Все')} <em>{items.length}</em>
          </button>
          {LIBRARY_KINDS.filter((k) => counts[k]).map((k) => (
            <button
              key={k}
              className={kind === k ? 'on' : ''}
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
            >
              {LIBRARY_KIND[k].icon} {tr(lang, ...LIBRARY_KIND[k].name)} <em>{counts[k]}</em>
            </button>
          ))}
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
                  'Kutubxona hozircha bo‘sh. «Manba qo‘shish» orqali birinchi kitob yoki qo‘llanmani joylang.',
                  'The library is empty. Use “Add a resource” to post the first book or guide.',
                  'Библиотека пока пуста. Добавьте первую книгу или пособие.',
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
          <span>🔎</span>
          <p>{L('Hech narsa topilmadi.', 'Nothing found.', 'Ничего не найдено.')}</p>
        </div>
      )}
      <ul className="lib-grid">
        {list.map((x, i) => {
          const k = LIBRARY_KIND[x.kind] || LIBRARY_KIND.other;
          const mode = libraryReadingMode(x);
          const reading = mode !== 'source';
          const body = (
            <>
              <span
                className={
                  'lib-cover' + (x.kind === 'book' || x.kind === 'guide' ? ' lib-book-cover' : '')
                }
                style={
                  x.img
                    ? undefined
                    : {
                        background: `linear-gradient(145deg, hsl(${hue(x.id)} 48% 47%), hsl(${(hue(x.id) + 26) % 360} 58% 27%))`,
                      }
                }
              >
                <SitePicture
                  imageKey={visualPath('library-items', x.id)}
                  original={x.img}
                  fallback={
                    <SiteVisual
                      className="lib-cover-icon"
                      imageKey={visualPath('library', x.kind)}
                      icon={k.icon}
                    />
                  }
                />
                {x.pro && <em className="lib-pro">💎 {L('Obuna', 'Premium', 'Подписка')}</em>}
              </span>
              <span className="lib-body">
                <small>
                  {k.icon} {tr(lang, ...k.name)}
                  {x.language && <> · {LIBRARY_LANGUAGE_NAME[x.language]}</>}
                </small>
                <b>{x.h}</b>
                {x.a && <span className="lib-author">{x.a}</span>}
                {x.t && <span className="lib-text">{x.t}</span>}
                <span className={'lib-open' + (x.locked ? ' is-locked' : '')}>
                  {x.locked ? (
                    <>
                      <Lock size={14} />{' '}
                      {L('Obuna bilan ochiladi', 'Opens with Premium', 'Откроется с подпиской')}
                    </>
                  ) : reading ? (
                    <>
                      {mode === 'pdf'
                        ? L('PDFni o‘qish', 'Read PDF', 'Читать PDF')
                        : L('Saytda o‘qish', 'Read here', 'Читать здесь')}
                      <ArrowRight size={15} aria-hidden="true" />
                    </>
                  ) : (
                    <>
                      {x.popular
                        ? L('Mutolaa’da ochish', 'Open on Mutolaa', 'Открыть на Mutolaa')
                        : x.kind === 'book' || x.kind === 'guide'
                          ? L('Manbada o‘qish', 'Read at source', 'Читать в источнике')
                          : L('Ochish', 'Open', 'Открыть')}{' '}
                      <ArrowUpRight size={15} aria-hidden="true" />
                    </>
                  )}
                </span>
              </span>
            </>
          );
          return (
            <li key={x.id} style={{ animationDelay: Math.min(i, 12) * 35 + 'ms' }}>
              {x.locked || (!x.link && !reading) ? (
                <button type="button" className="lib-card" onClick={() => setOffer(true)}>
                  {body}
                </button>
              ) : reading ? (
                <a className="lib-card" href={'#library/' + x.id}>
                  {body}
                </a>
              ) : (
                <a className="lib-card" href={x.link} target="_blank" rel="noopener noreferrer">
                  {body}
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {offer && <PremiumOffer info={view?.info} onClose={() => setOffer(false)} />}
    </>
  );
}
