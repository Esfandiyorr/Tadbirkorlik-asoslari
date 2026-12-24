'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useApp } from './provider';
import { dueText, tr } from '@/lib/points';
import { PROMO_KIND, type PromoItem } from '@/lib/promo';
import { liveNewsId } from '@/lib/live-quiz';
import { SitePicture } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import type { Vars } from '@/lib/cms/runtime';
import {
  NewsItem,
  LiveGame,
  serverNow,
  newsKicker,
  when,
  left,
  liveState,
  gameHref,
  gameIcon,
  gameName,
} from './announcements';

/** Bitta e'lonning to'liq matni (yon oyna, bosh sahifa). */
export function NewsItemReader({ item, onClose }: { item: NewsItem; onClose: () => void }) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  return (
    <NewsReader
      kicker={<>📢 {newsKicker(item, lang)}</>}
      title={item.h}
      text={item.t}
      imageKey={visualPath('news', item.id)}
      img={item.img}
      link={item.link}
      meta={
        L('Joylangan', 'Posted', 'Опубликовано', 'news.posted.text') +
        ': ' +
        dueText(item.at, lang, serverNow()).date +
        (item.until
          ? ' · ' +
            L('ko‘rinadi', 'visible until', 'до', 'news.visible-until.text') +
            ' ' +
            dueText(item.until, lang, serverNow()).date
          : '')
      }
      onClose={onClose}
    />
  );
}

/** E'lonning to'liq matni — alohida oynada (Esc, «×» yoki tashqariga bosish bilan yopiladi). */
export function NewsReader({
  kicker,
  title,
  text,
  img,
  imageKey,
  link,
  cta,
  meta,
  tone = 'news',
  onClose,
}: {
  kicker: ReactNode;
  title?: string;
  text?: string;
  img?: string;
  imageKey: string;
  link?: string;
  cta?: string;
  meta?: string;
  tone?: 'news' | 'promo';
  onClose: () => void;
}) {
  const { lang } = useApp();
  const closeRef = useRef<HTMLButtonElement>(null),
    done = useRef(onClose);
  done.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && done.current();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      before?.focus?.();
    };
  }, []);
  return createPortal(
    <div
      className="modal-backdrop news-reader-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className={'panel news-reader is-' + tone}
        role="dialog"
        aria-modal="true"
        aria-labelledby="news-reader-h"
      >
        <header>
          <span className="news-reader-kicker">{kicker}</span>
          <button
            ref={closeRef}
            type="button"
            className="av-close"
            aria-label={tr(lang, 'Yopish', 'Close', 'Закрыть', 'news.close.aria')}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        <SitePicture className="news-reader-img" imageKey={imageKey} original={img} />
        <h2 id="news-reader-h">
          {title || tr(lang, 'E’lon', 'Announcement', 'Объявление', 'news.announcement.title')}
        </h2>
        {text && <p className="news-reader-text">{text}</p>}
        {meta && <small className="news-reader-meta">{meta}</small>}
        {link && (
          <a
            className="news-reader-cta"
            href={link}
            onClick={() => !link.startsWith('http') && onClose()}
            {...(link.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            {cta || tr(lang, 'Batafsil', 'Learn more', 'Подробнее', 'news.learn-more.label')} →
          </a>
        )}
      </section>
    </div>,
    document.body,
  );
}
/** Hamma e'lonlar, takliflar (2-oyna) va yaqin jonli test — bitta oynada, to'liq matni bilan. */
export function NewsList({
  g,
  news,
  promo,
  fresh,
  now,
  onClose,
}: {
  g: LiveGame | null;
  news: NewsItem[];
  promo: PromoItem[];
  /** ochilishdan oldin ko'rilgan e'lonlar — qolganlari «YANGI» */
  fresh: Set<string>;
  now: number;
  onClose: () => void;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const closeRef = useRef<HTMLButtonElement>(null),
    done = useRef(onClose),
    [before] = useState(() => new Set(fresh));
  done.current = onClose;
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && done.current();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      prev?.focus?.();
    };
  }, []);
  const st = g ? liveState(g, now) : 'wait';
  const isNew = (id: string) => !before.has(id);
  const ext = (link: string) =>
    link.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};
  return (
    <div
      className="modal-backdrop news-reader-backdrop news-inbox-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <section
        className="panel news-reader news-list"
        role="dialog"
        aria-modal="true"
        aria-labelledby="news-list-h"
      >
        <header>
          <h2 id="news-list-h" className="news-reader-kicker">
            ✉️ {L('E’LONLAR', 'ANNOUNCEMENTS', 'ОБЪЯВЛЕНИЯ', 'news.announcements.title')}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="av-close"
            aria-label={L('Yopish', 'Close', 'Закрыть', 'news.close-2.aria')}
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>
        {g && (
          <article className={'news-list-item is-live' + (isNew(liveNewsId(g)) ? ' is-new' : '')}>
            <h3>
              {gameIcon(g)} {gameName(g, lang)} · {when(g.start, lang, now)}
            </h3>
            <p>
              {st === 'live'
                ? L('Hozir ketmoqda!', 'On now!', 'Идёт сейчас!', 'news.on-now.text')
                : st === 'lobby'
                  ? L(
                      'Lobbi ochiq — qo‘shiling!',
                      'Lobby open — join now!',
                      'Лобби открыто!',
                      'news.lobby-open-join-now.text',
                    )
                  : L('Boshlanishiga', 'Starts in', 'До старта', 'news.starts-in.text') +
                    ' ' +
                    left(g.start - now, lang)}
            </p>
            {st !== 'wait' && (
              <a className="news-reader-cta" href={gameHref(g)} onClick={onClose}>
                🎮 {L('O‘yinga kirish', 'Join the game', 'Войти в игру', 'news.join-game.label')}
              </a>
            )}
          </article>
        )}
        {news.map((x) => (
          <article key={x.id} className={'news-list-item' + (isNew(x.id) ? ' is-new' : '')}>
            <span className="news-list-kind">
              📢 {L('E’lon', 'Announcement', 'Объявление', 'news.announcement.text')}
              {isNew(x.id) && <em>{L('YANGI', 'NEW', 'НОВОЕ', 'news.new-2.text')}</em>}
            </span>
            <SitePicture
              className="news-reader-img"
              imageKey={visualPath('news', x.id)}
              original={x.img}
            />
            {x.h && <h3>{x.h}</h3>}
            <p className="news-reader-text">{x.t}</p>
            <small className="news-reader-meta">{dueText(x.at, lang, now).date}</small>
            {x.link && (
              <a
                className="news-reader-cta"
                href={x.link}
                onClick={() => !x.link!.startsWith('http') && onClose()}
                {...ext(x.link)}
              >
                {L('Batafsil', 'Learn more', 'Подробнее', 'news.learn-more-2.label')} →
              </a>
            )}
          </article>
        ))}
        {promo.map((x) => {
          const k = PROMO_KIND[x.kind] || PROMO_KIND.other;
          return (
            <article
              key={x.id}
              className={'news-list-item is-promo' + (isNew(x.id) ? ' is-new' : '')}
            >
              <SitePicture
                className="news-reader-img"
                imageKey={visualPath('promo', x.id)}
                original={x.img}
              />
              <span className="news-list-kind">
                {k.icon} {tr(lang, ...k.name)}
                {isNew(x.id) && <em>{L('YANGI', 'NEW', 'НОВОЕ', 'news.new-3.text')}</em>}
              </span>
              <h3>{x.h}</h3>
              {x.t && <p className="news-reader-text">{x.t}</p>}
              {x.link && (
                <a
                  className="news-reader-cta is-promo"
                  href={x.link}
                  onClick={() => !x.link!.startsWith('http') && onClose()}
                  {...ext(x.link)}
                >
                  {x.cta || L('Batafsil', 'Learn more', 'Подробнее', 'news.learn-more-3.label')} →
                </a>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
