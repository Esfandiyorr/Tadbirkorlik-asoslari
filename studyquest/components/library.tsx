'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileText,
  Flame,
  Lock,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useApp } from './provider';
import { SitePicture, SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { Button } from './ui/button';
import { navigate } from './dashboard';
import { openBackOffice } from './backoffice';
import { PremiumBadge, PremiumOffer } from './premium';
import { BookReader } from './book-reader';
import { tr } from '@/lib/points';
import {
  LIBRARY_KIND,
  LIBRARY_KINDS,
  readingDay,
  readingStreak,
  type LibraryItem,
  type LibraryKind,
  type MyReading,
  type PremiumInfo,
  type PremiumState,
  type ReadProgress,
} from '@/lib/library';
import type { Lang } from '@/lib/types';

/* 📚 Kutubxona: kitob, qo'llanma, maqola, video, qonun va namunalar.
   · 📖 Saytga yuklangan kitoblar (PDF) sayt ichida o'qiladi (components/book-reader.tsx) — qayerda to'xtagani,
     o'qish vaqti va kunlar bo'yicha statistika saqlanadi; tepada «Mening o'qishim» va «Davom ettirish».
   · Havolali manbalar yangi oynada ochiladi. 💎 belgili manbalar — obunachilarga.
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
type Book = LibraryItem & { file: NonNullable<LibraryItem['file']> };
const isBook = (x: LibraryItem): x is Book => !!x.file;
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

export function Library({ sub = '' }: { sub?: string }) {
  const { data, lang, request } = useApp();
  const L = useCallback((uz: string, en: string, ru: string) => tr(lang, uz, en, ru), [lang]);
  const [view, setView] = useState<View | null>(null),
    [error, setError] = useState(''),
    [q, setQ] = useState(''),
    [kind, setKind] = useState<LibraryKind | ''>(''),
    [sort, setSort] = useState<Sort>('new'),
    [offer, setOffer] = useState(false);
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
  const counts = useMemo(() => {
    const c: Partial<Record<LibraryKind, number>> = {};
    for (const x of items) c[x.kind] = (c[x.kind] || 0) + 1;
    return c;
  }, [items]);
  const needle = q.trim().toLowerCase();
  const list = items
    .filter(
      (x) =>
        (!kind || x.kind === kind) &&
        (!needle || (x.h + ' ' + (x.a || '') + ' ' + (x.t || '')).toLowerCase().includes(needle)),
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
    .filter((x): x is Book => isBook(x) && !!mine?.books[x.id] && !mine.books[x.id].done)
    .sort((a, b) => (mine!.books[b.id].at || 0) - (mine!.books[a.id].at || 0))
    .slice(0, 6);
  const close = () => navigate('library');
  const read = (x: LibraryItem) => {
    if (x.locked) return setOffer(true);
    if (!signedIn) return navigate('login');
    navigate('library/read/' + x.id);
  };
  return (
    <div className="lib-page">
      <section className="lib-hero">
        <div>
          <span className="eyebrow">
            {L('KITOB O‘QISH MUHITI', 'YOUR READING ROOM', 'ЧИТАЛЬНЫЙ ЗАЛ')}
          </span>
          <h1>📚 {L('Kutubxona', 'Library', 'Библиотека')}</h1>
          <p>
            {L(
              'Kitoblarni sayt ichida o‘qing — qayerda to‘xtaganingiz va o‘qish vaqtingiz saqlanadi. Qo‘llanmalar, maqolalar, qonunlar va namunalar ham shu yerda.',
              'Read books right on the site — your place and reading time are saved. Guides, articles, laws and templates are here too.',
              'Читайте книги прямо на сайте — место остановки и время чтения сохраняются. Пособия, статьи, законы и шаблоны — тоже здесь.',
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
              <Plus size={16} /> {L('Kitob qo‘shish', 'Add a book', 'Добавить книгу')}
            </Button>
          )}
        </div>
      </section>

      {signedIn && view && <ReadingStats mine={mine} items={items} lang={lang} />}

      {!!continuing.length && (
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
                        {L(`${p.p}-bet / ${p.n}`, `Page ${p.p} of ${p.n}`, `Стр. ${p.p} из ${p.n}`)}{' '}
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

      <div className="lib-tools">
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
        <select
          className="input lib-sort"
          value={sort}
          aria-label={L('Tartib', 'Sort', 'Сортировка')}
          onChange={(e) => setSort(e.target.value as Sort)}
        >
          <option value="new">{L('Yangilari', 'Newest', 'Новые')}</option>
          <option value="popular">{L('Ko‘p o‘qilgan', 'Most read', 'Популярные')}</option>
          <option value="az">{L('A–Z', 'A–Z', 'А–Я')}</option>
        </select>
        <div className="lib-kinds" role="group" aria-label={L('Manba turi', 'Kind', 'Тип')}>
          <button className={!kind ? 'on' : ''} onClick={() => setKind('')}>
            {L('Hammasi', 'All', 'Все')} <em>{items.length}</em>
          </button>
          {LIBRARY_KINDS.filter((k) => counts[k]).map((k) => (
            <button key={k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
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
          <span>🔎</span>
          <p>{L('Hech narsa topilmadi.', 'Nothing found.', 'Ничего не найдено.')}</p>
        </div>
      )}
      <ul className="lib-grid">
        {list.map((x, i) => {
          const k = LIBRARY_KIND[x.kind] || LIBRARY_KIND.other;
          const p = mine?.books[x.id];
          const pct = p ? Math.round((p.p / p.n) * 100) : 0;
          return (
            <li key={x.id} style={{ animationDelay: Math.min(i, 12) * 35 + 'ms' }}>
              <button
                type="button"
                className="lib-card"
                onClick={() => navigate('library/' + x.id)}
                aria-label={x.h}
              >
                <Cover x={x} lang={lang} />
                <span className="lib-body">
                  <small>
                    {k.icon} {tr(lang, ...k.name)}
                  </small>
                  <b>{x.h}</b>
                  {x.a && <span className="lib-author">{x.a}</span>}
                  <span className="lib-meta">
                    {x.file ? (
                      <>
                        <FileText size={13} aria-hidden="true" />
                        {x.file.pages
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
                  </span>
                  {p?.done ? (
                    <span className="lib-done">
                      <CheckCircle2 size={14} /> {L('O‘qib chiqilgan', 'Finished', 'Прочитано')}
                    </span>
                  ) : p ? (
                    <span className="lib-mine">
                      <span className="lib-bar" aria-hidden="true">
                        <i style={{ width: pct + '%' }} />
                      </span>
                      {pct}%
                    </span>
                  ) : (
                    <span className={'lib-open' + (x.locked ? ' is-locked' : '')}>
                      {x.locked ? (
                        <>
                          <Lock size={14} /> {L('Obuna bilan', 'With Premium', 'С подпиской')}
                        </>
                      ) : x.file ? (
                        <>
                          <BookOpen size={14} /> {L('O‘qish', 'Read', 'Читать')}
                        </>
                      ) : (
                        <>
                          {L('Ochish', 'Open', 'Открыть')} <ArrowUpRight size={15} />
                        </>
                      )}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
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
      {reading && opened && isBook(opened) && !opened.locked && signedIn && (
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
function Cover({ x, lang, small }: { x: LibraryItem; lang: Lang; small?: boolean }) {
  const k = LIBRARY_KIND[x.kind] || LIBRARY_KIND.other;
  const h = hue(x.id);
  return (
    <span
      className={'lib-cover' + (small ? ' is-small' : '') + (x.img ? ' has-img' : '')}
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
  if (!books.length)
    return (
      <section className="lib-stats is-empty">
        <span aria-hidden="true">📖</span>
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
    <section className="lib-stats" aria-labelledby="lib-stats-h">
      <h2 id="lib-stats-h">📊 {L('Mening o‘qishim', 'My reading', 'Моё чтение')}</h2>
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
            ) : x.file ? (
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
                  {L('Havolani ochish', 'Open the link', 'Открыть ссылку')}{' '}
                  <ArrowUpRight size={15} />
                </a>
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
}
