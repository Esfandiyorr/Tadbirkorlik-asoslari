'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Minus, Plus } from 'lucide-react';
import DOMPurify from 'dompurify';
import { useApp } from './provider';
import { useReaderGestures } from './reader-controls';
import { PdfBook } from './pdf-book';
import { libraryReadingMode, type LibraryItem } from '@/lib/library';
import { readBookPosition, writeBookPosition } from '@/lib/book-position';
import { tr } from '@/lib/points';

type Manifest = {
  chapters: string[];
  attribution?: string;
  license?: { label: string; url: string };
};
type Theme = 'light' | 'paper' | 'night';
type Preferences = { size: number; theme: Theme };
const THEMES: Theme[] = ['light', 'paper', 'night'];
const MIN_SIZE = 16;
const MAX_SIZE = 28;
const PREFS_KEY = 'sq-book-preferences';

export function LibraryBack() {
  const { lang } = useApp();
  return (
    <a className="book-back" href="#library">
      <ArrowLeft size={19} aria-hidden="true" />
      {tr(lang, 'Kutubxona', 'Library', 'Библиотека')}
    </a>
  );
}

export function BookReader({ item }: { item: LibraryItem }) {
  const { lang } = useApp();
  const mode = libraryReadingMode(item);
  return (
    <div className="book-reader">
      <header className="book-topbar">
        <LibraryBack />
        <h1 title={item.h}>{item.h}</h1>
        {item.link && (
          <a className="book-source" href={item.link} target="_blank" rel="noopener noreferrer">
            {tr(lang, 'Asl manba', 'Original', 'Оригинал')}{' '}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        )}
      </header>
      {mode === 'text' && <TextBook item={item} />}
      {mode === 'pdf' && item.link && <PdfBook id={item.id} url={item.link} />}
      {mode === 'source' && item.link && (
        <div className="book-message">
          <BookOpen aria-hidden="true" />
          <a href={item.link} target="_blank" rel="noopener noreferrer">
            {tr(lang, 'Manbada o‘qish', 'Read at source', 'Читать в источнике')}
          </a>
        </div>
      )}
    </div>
  );
}

function TextBook({ item }: { item: LibraryItem }) {
  const { lang, dark } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const [prefs, setPrefs] = useState<Preferences>({ size: 18, theme: dark ? 'night' : 'light' });
  const [start] = useState(() => readBookPosition(item.id));
  const [part, setPart] = useState(start.part);
  const [manifest, setManifest] = useState<Manifest>();
  const [chapter, setChapter] = useState<{ part: number; html: string }>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const scroll = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const restore = useRef(start.offset);
  const position = useRef(start);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const base = `/library-books/${encodeURIComponent(item.id)}`;
  const count = manifest?.chapters.length ?? 0;
  const index = count > 0 ? Math.min(part, count - 1) : 0;
  const ready = !!chapter && chapter.part === index;
  const go = useCallback(
    (next: number) => {
      if (next < 0 || next >= count || index === next) return;
      restore.current = 0;
      setError(false);
      setPart(next);
    },
    [count, index],
  );
  const gestures = useReaderGestures(index, count, ready, go);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (saved && THEMES.includes(saved.theme) && Number.isFinite(saved.size)) {
        setPrefs({
          theme: saved.theme,
          size: Math.min(MAX_SIZE, Math.max(MIN_SIZE, saved.size)),
        });
      }
    } catch {}
  }, []);

  useEffect(() => {
    const load = new AbortController();
    fetch(`${base}/contents.json`, { signal: load.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error('Book unavailable');
        const data: Manifest = await r.json();
        if (!Array.isArray(data.chapters) || !data.chapters.length) throw new Error('No chapters');
        if (!load.signal.aborted) setManifest(data);
      })
      .catch(() => {
        if (!load.signal.aborted) setError(true);
      });
    return () => load.abort();
  }, [base, retry]);

  useEffect(() => {
    if (!count) return;
    const load = new AbortController();
    fetch(`${base}/chapter-${index + 1}.json`, { signal: load.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error('Chapter unavailable');
        const body: unknown = await r.json();
        if (typeof body !== 'string' || !body) throw new Error('Empty chapter');
        if (load.signal.aborted) return;
        setChapter({
          part: index,
          html: DOMPurify.sanitize(body, {
            ALLOWED_TAGS: [
              'p',
              'br',
              'h3',
              'h4',
              'strong',
              'em',
              'sup',
              'sub',
              'ol',
              'ul',
              'li',
              'dl',
              'dt',
              'dd',
              'blockquote',
              'table',
              'caption',
              'thead',
              'tbody',
              'tr',
              'td',
              'th',
              'div',
            ],
            ALLOWED_ATTR: ['class', 'colspan', 'rowspan', 'scope', 'start'],
          }),
        });
      })
      .catch(() => {
        if (!load.signal.aborted) setError(true);
      });
    return () => load.abort();
  }, [base, count, index, retry]);

  useLayoutEffect(() => {
    const area = scroll.current;
    if (!ready || !area) return;
    area.scrollTop = restore.current * Math.max(0, area.scrollHeight - area.clientHeight);
    position.current = { part: index, offset: restore.current };
    writeBookPosition(item.id, position.current);
    heading.current?.focus({ preventScroll: true });
  }, [chapter, index, item.id, ready]);

  useEffect(() => {
    const save = () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (saveTimer.current) writeBookPosition(item.id, position.current);
      saveTimer.current = null;
    };
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, [item.id]);

  function updatePrefs(next: Preferences) {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {}
  }

  return (
    <div className="book-text-view" data-reading-theme={prefs.theme}>
      <div className="book-tools">
        <label className="book-contents">
          <span>{L('Mundarija', 'Contents', 'Оглавление')}</span>
          <select value={index} disabled={!count} onChange={(e) => go(Number(e.target.value))}>
            {!count && <option value={0}>…</option>}
            {manifest?.chapters.map((title, i) => (
              <option key={i} value={i}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <div className="book-tools-row">
          <button
            type="button"
            className="book-control"
            aria-label={L('Matnni kichraytirish', 'Decrease text size', 'Уменьшить текст')}
            disabled={prefs.size <= MIN_SIZE}
            onClick={() => updatePrefs({ ...prefs, size: prefs.size - 2 })}
          >
            A<Minus size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="book-control"
            aria-label={L('Matnni kattalashtirish', 'Increase text size', 'Увеличить текст')}
            disabled={prefs.size >= MAX_SIZE}
            onClick={() => updatePrefs({ ...prefs, size: prefs.size + 2 })}
          >
            A<Plus size={13} aria-hidden="true" />
          </button>
          <select
            aria-label={L('O‘qish foni', 'Reading background', 'Фон чтения')}
            value={prefs.theme}
            onChange={(e) => updatePrefs({ ...prefs, theme: e.target.value as Theme })}
          >
            <option value="light">{L('Oq', 'Light', 'Светлый')}</option>
            <option value="paper">{L('Qog‘oz', 'Paper', 'Бумага')}</option>
            <option value="night">{L('Tungi', 'Night', 'Ночной')}</option>
          </select>
        </div>
      </div>
      <div
        className="book-scroll"
        ref={scroll}
        onScroll={(e) => {
          if (!ready) return;
          const area = e.currentTarget;
          const range = area.scrollHeight - area.clientHeight;
          position.current = {
            part: index,
            offset: range > 0 ? Math.max(0, area.scrollTop / range) : 0,
          };
          if (saveTimer.current) clearTimeout(saveTimer.current);
          saveTimer.current = setTimeout(() => {
            writeBookPosition(item.id, position.current);
            saveTimer.current = null;
          }, 220);
        }}
        {...gestures}
      >
        {error ? (
          <div className="book-message" role="alert">
            <p>
              {L('Bob yuklanmadi.', 'The chapter could not load.', 'Не удалось загрузить главу.')}
            </p>
            <button
              type="button"
              className="book-control"
              onClick={() => {
                setError(false);
                setRetry((n) => n + 1);
              }}
            >
              {L('Qayta urinish', 'Try again', 'Повторить')}
            </button>
          </div>
        ) : ready ? (
          <article className="book-article" lang={item.language} style={{ fontSize: prefs.size }}>
            <h2 ref={heading} tabIndex={-1}>
              {manifest?.chapters[index]}
            </h2>
            <div className="book-prose" dangerouslySetInnerHTML={{ __html: chapter.html }} />
            {manifest?.attribution && (
              <footer className="book-credit">
                {manifest.attribution}{' '}
                {manifest.license && (
                  <a href={manifest.license.url} target="_blank" rel="noopener noreferrer">
                    {manifest.license.label}
                  </a>
                )}
              </footer>
            )}
          </article>
        ) : (
          <p className="book-message" role="status">
            {L('Yuklanmoqda…', 'Loading…', 'Загрузка…')}
          </p>
        )}
      </div>
      {!!count && (
        <nav className="book-pages" aria-label={L('Boblar', 'Chapters', 'Главы')}>
          <button
            type="button"
            className="book-control"
            onClick={() => go(index - 1)}
            disabled={index === 0}
          >
            <ArrowLeft size={17} aria-hidden="true" /> {L('Oldingi', 'Previous', 'Назад')}
          </button>
          <span aria-live="polite">
            {index + 1} / {count}
          </span>
          <button
            type="button"
            className="book-control"
            onClick={() => go(index + 1)}
            disabled={index + 1 === count}
          >
            {L('Keyingi', 'Next', 'Далее')} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
