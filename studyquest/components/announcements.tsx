'use client';
import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Mail, Megaphone, Pause, Play, Plus, Trash2, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { dueText, tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import type { Reminders } from '@/lib/reminders';
import { FRESH_MS, PROMO_KIND, type PromoItem } from '@/lib/promo';
import { liveNewsId } from '@/lib/live-quiz';
import { levelRank, type Level } from '@/lib/announce';
import { ImagePick } from './image-pick';
import { SitePicture, openSiteImageEditor } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import type { Vars } from '@/lib/cms/runtime';

/* 📢 E'lonlar oynasi (yon menyuda, har 10 soniyada almashadi) va ⚡ jonli test oynasi.
   Matni uzun e'lon ustiga bosilsa — to'liq matn alohida oynada ochiladi.
   Ma'lumot: GET /api/platform?view=news → {news, live, now}. Jonli testni o'qituvchi asl panelda rejalashtiradi
   (Kursni boshqarish → 🔑 O'qituvchi → ⚡ Jonli test); o'yinning o'zi arenada (#/live, #/yozuv). */

export type NewsItem = {
  id: string;
  h?: string;
  t: string;
  link?: string;
  until?: number;
  at: number;
  /** saytga kirganda katta oynada chiqadi (foydalanuvchi «O'qildi» bosguncha) */
  pop?: boolean;
  /** rasm (administrator biriktirgan) */
  img?: string;
  /** muhim va shoshilinch e'lon ro'yxat boshida turadi */
  level?: Level;
};
export type LiveGame = {
  d: string;
  open: number;
  start: number;
  end: number;
  /** race — 🏁 jamoaviy poyga (jonli test o'rnida, /poyga) */
  type: 'quiz' | 'yz' | 'race';
  nq?: number;
  qsec?: number;
  note?: string;
};
type NewsData = {
  news: NewsItem[];
  live: LiveGame | null;
  promo: PromoItem[];
  /** 🔔 bosh sahifadagi «Eslatmalar» */
  reminders?: Reminders;
  /** faqat tanlanganlarga atalgan e'lonlar belgisi (o'zgarsa — /api/announcements qayta so'raladi) */
  mine?: string;
  now: number;
};

/** Boshlanishidan necha daqiqa oldin jonli test oynasi chiqadi (asl dvigatel: KH_GATE_MS). */
export const GATE_MS = 20 * 60000;
/** E'lonlar oynalari (1- va 2-oyna) shuncha vaqtda almashadi. */
export const ROTATE_MS = 10000;
const navigate = (view: string) => {
  // 🏁 poyga — alohida sahifa (/poyga), qolganlari — sayt ichidagi bo'lim (#…)
  if (view.startsWith('/')) location.href = view;
  else location.hash = view;
};

// Bitta umumiy holat: yon menyudagi oyna va jonli test oynasi bitta so'rovdan foydalanadi.
let shared: NewsData | null = null,
  // shu foydalanuvchiga atalgan e'lonlar (ochiq ro'yxatda bo'lmaydi) — MyNews to'ldiradi
  own: NewsItem[] = [],
  merged: NewsData | null = null,
  skew = 0,
  // oxirgi so'rov javobsiz qoldi (hali biror marta olinmagan bo'lsa — «Ma'lumot olinmadi» ko'rsatiladi)
  failed = false,
  timer: ReturnType<typeof setTimeout> | undefined,
  inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();
const serverNow = () => Date.now() + skew;
/** Ochiq va shaxsiy e'lonlar bitta ro'yxatda: muhimi oldin, keyin yangisi. */
function publish() {
  merged = shared && {
    ...shared,
    news: own.length
      ? [...shared.news, ...own]
          .filter((x, i, all) => all.findIndex((y) => y.id === x.id) === i)
          .sort((a, b) => levelRank(b.level) - levelRank(a.level) || b.at - a.at)
      : shared.news,
  };
  listeners.forEach((f) => f());
}
function schedule() {
  clearTimeout(timer);
  const soon = !!shared?.live && shared.live.start - serverNow() < 30 * 60000;
  timer = setTimeout(() => void load(), soon ? 15000 : 60000);
}
async function load(fresh = false) {
  try {
    // administrator hozirgina saqlagan bo'lsa — brauzer keshidagi 20 soniyalik nusxa emas
    const r = await fetch('/api/platform?view=news', fresh ? { cache: 'reload' } : undefined);
    if (r.ok) {
      const v = (await r.json()) as NewsData;
      if (Number.isFinite(v.now)) skew = v.now - Date.now();
      shared = {
        news: v.news || [],
        live: v.live || null,
        promo: v.promo || [],
        reminders: v.reminders,
        mine: v.mine,
        now: v.now,
      };
      failed = false;
      publish();
    } else failed = true;
  } catch {
    failed = true;
  }
  if (failed && !shared) publish();
  if (listeners.size) schedule();
}
export function useNews() {
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    listeners.add(rerender);
    if (!shared && !inflight) inflight = load().finally(() => (inflight = null));
    else if (!timer) schedule();
    return () => {
      listeners.delete(rerender);
      if (!listeners.size) {
        clearTimeout(timer);
        timer = undefined;
      }
    };
  }, []);
  const setNews = useCallback((news: NewsItem[]) => {
    shared = { ...(shared || { live: null, promo: [], now: Date.now() }), news };
    publish();
  }, []);
  const setPromo = useCallback((promo: PromoItem[]) => {
    shared = { ...(shared || { live: null, news: [], now: Date.now() }), promo };
    publish();
  }, []);
  return { data: merged, failed: failed && !merged, now: serverNow, setNews, setPromo };
}
/** E'lon o'zgardi (administrator saqladi) — hamma oynalar darhol yangilanadi. */
export const refreshNews = () => load(true);
/** Kurs, guruh, Premium yoki tanlangan odamlarga atalgan e'lonlar: belgi o'zgarganda faqat o'ziniki so'raladi. */
export function MyNews() {
  const { request, data } = useApp();
  const { data: d } = useNews();
  const [again, retry] = useReducer((x: number) => x + 1, 0);
  const uid = data?.user?.id || '',
    stamp = d?.mine || '';
  useEffect(() => {
    const put = (news: NewsItem[]) => {
      if (!news.length && !own.length) return;
      own = news;
      publish();
    };
    if (!uid || !stamp) return put([]);
    let live = true,
      later: ReturnType<typeof setTimeout> | undefined;
    request('/api/announcements')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((v) => live && put(v.news || []))
      // olinmadi: borlari turaveradi, yarim daqiqadan keyin yana so'raladi
      .catch(() => live && (later = setTimeout(retry, 30_000)));
    return () => {
      live = false;
      clearTimeout(later);
    };
  }, [request, uid, stamp, again]);
  // boshqa odam kirsa oldingisining e'lonlari ko'rinmasin
  useEffect(
    () => () => {
      own = [];
      publish();
    },
    [uid],
  );
  return null;
}
export const newsKicker = (x: Pick<NewsItem, 'level'>, lang: Lang) =>
  x.level === 'urgent'
    ? tr(lang, 'SHOSHILINCH E’LON', 'URGENT', 'СРОЧНОЕ ОБЪЯВЛЕНИЕ', 'news.urgent.text')
    : x.level === 'important'
      ? tr(lang, 'MUHIM E’LON', 'IMPORTANT', 'ВАЖНОЕ ОБЪЯВЛЕНИЕ', 'news.important.text')
      : tr(lang, 'E’LON', 'NEWS', 'ОБЪЯВЛЕНИЕ', 'news.news.text');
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
/** Har soniyada qayta chizish (teskari sanoq uchun). */
function useTick(on: boolean) {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [on]);
}
function useHash() {
  const [hash, setHash] = useState('');
  useEffect(() => {
    const sync = () => setHash(location.hash);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return hash;
}

const hm = (ms: number) => new Date(ms + 18000000).toISOString().slice(11, 16);
const day = (ms: number) => new Date(ms + 18000000).toISOString().slice(0, 10);
export function when(ms: number, lang: Lang, now: number) {
  const d = day(ms);
  if (d === day(now))
    return tr(lang, 'bugun', 'today', 'сегодня', 'news.today.text') + ' ' + hm(ms);
  if (d === day(now + 86400000))
    return tr(lang, 'ertaga', 'tomorrow', 'завтра', 'news.tomorrow.text') + ' ' + hm(ms);
  return dueText(ms, lang, now).date;
}
export function left(ms: number, lang: Lang) {
  const s = Math.max(0, Math.floor(ms / 1000)),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  if (h)
    return (
      h +
      ' ' +
      tr(lang, 'soat', 'h', 'ч', 'news.h.text') +
      ' ' +
      String(m).padStart(2, '0') +
      ' ' +
      tr(lang, 'daq', 'min', 'мин', 'news.min.text')
    );
  return String(m).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}
export function liveState(g: LiveGame, now: number) {
  return now < g.open ? 'wait' : now < g.start ? 'lobby' : 'live';
}
export const gamePath = (g: LiveGame) =>
  g.type === 'race' ? '/poyga' : 'arena/play/' + (g.type === 'yz' ? 'yozuv' : 'live');
/** Havola: poyga — /poyga, qolganlari — #arena/… */
export const gameHref = (g: LiveGame) => (g.type === 'race' ? '/poyga' : '#' + gamePath(g));
export const gameIcon = (g: LiveGame) => (g.type === 'yz' ? '⌨️' : g.type === 'race' ? '🏁' : '⚡');
export const gameName = (g: LiveGame, lang: Lang) =>
  g.type === 'yz'
    ? tr(lang, 'Yozuv marafoni', 'Typing race', 'Марафон печати', 'news.typing-race.text')
    : g.type === 'race'
      ? tr(lang, 'Jamoaviy poyga', 'Team race', 'Командная гонка', 'news.team-race.text')
      : tr(lang, 'Jonli test', 'Live quiz', 'Живой тест', 'news.live-quiz.text');

type Slide = { key: string; node: React.ReactNode };

/** Matn o'z joyiga sig'madimi (qisqartirib ko'rsatilyaptimi) — «To'liq o'qish» belgisi uchun. */
export function useClamped<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [clamped, setClamped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setClamped(el.scrollHeight > el.clientHeight + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, clamped] as const;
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

/** Administrator e'loni (oynadagi bitta slayd): sarlavha va matnga bosilsa — to'liq matn ochiladi. */
export function NewsSlide({
  item,
  now,
  onOpen,
}: {
  item: NewsItem;
  now: number;
  onOpen: () => void;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [ref, clamped] = useClamped<HTMLSpanElement>();
  // Uzun e'londa «Batafsil» tugmasi to'liq matn oynasida (kichik oynada matnga joy qolsin).
  const long = item.t.length > 140 || item.t.includes('\n');
  return (
    <div className="news-slide is-item">
      <span className="news-kicker">
        <i className="news-ping" aria-hidden="true" />
        📢 {newsKicker(item, lang)}
        {now - item.at < FRESH_MS && (
          <em className="news-new">{L('YANGI', 'NEW', 'НОВОЕ', 'news.new.text')}</em>
        )}
      </span>
      <button
        type="button"
        className={'news-open' + (clamped ? ' is-clamped' : '')}
        aria-haspopup="dialog"
        onClick={onOpen}
      >
        <SitePicture
          className="news-slide-img"
          imageKey={visualPath('news', item.id)}
          original={item.img}
        />
        {item.h && <b>{item.h}</b>}
        <span className="news-text" ref={ref}>
          {item.t}
        </span>
        {clamped && (
          <span className="news-more">
            {L('To‘liq o‘qish', 'Read all', 'Читать полностью', 'news.read-all.button')} →
          </span>
        )}
      </button>
      {item.link && !long && (
        <a
          className="news-cta"
          href={item.link}
          {...(item.link.startsWith('http')
            ? { target: '_blank', rel: 'noopener noreferrer' }
            : {})}
        >
          {L('Batafsil', 'More', 'Подробнее', 'news.more.label')} →
        </a>
      )}
    </div>
  );
}

/** Yon menyudagi doimiy e'lonlar oynasi: jonli test + administrator e'lonlari, har 10 soniyada almashadi. */
export function NewsBox({ className = '' }: { className?: string }) {
  const { lang, data } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { data: d, now } = useNews();
  // ⚡ jonli test bu yerda ko'rsatilmaydi — u haqida bildirishnoma (push) va boshlanishidan oldin kichik eslatma
  // boradi; 💎 obuna taklifi — alohida kartada (PremiumSideCard)
  const [index, setIndex] = useState(0),
    [hover, setHover] = useState(false),
    [paused, setPaused] = useState(false),
    [reading, setReading] = useState<NewsItem | null>(null);
  const slides: Slide[] = [];
  for (const item of d?.news || [])
    slides.push({
      key: item.id,
      node: <NewsSlide item={item} now={now()} onOpen={() => setReading(item)} />,
    });
  // e'lon yo'q — talabaga bo'sh quti ko'rsatilmaydi (joyini obuna kartasi oladi); administrator «+» uchun ko'radi
  const hidden = !slides.length && data?.user?.role !== 'admin';
  if (!slides.length)
    slides.push({
      key: 'empty',
      node: (
        <div className="news-slide news-empty">
          <span className="news-kicker">
            📢 {L('E’LONLAR', 'NEWS', 'ОБЪЯВЛЕНИЯ', 'news.news-2.text')}
          </span>
          <p>
            {L(
              'Yangiliklar va e’lonlar shu yerda chiqadi.',
              'News and announcements appear here.',
              'Здесь появятся новости и объявления.',
              'news.news-announcements-appear-here.empty',
            )}
          </p>
        </div>
      ),
    });
  const count = slides.length,
    current = index % count;
  useEffect(() => {
    if (count < 2 || hover || paused || reading) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => clearInterval(t);
  }, [count, hover, paused, reading]);
  if (hidden) return null;
  return (
    <section
      className={'news-box ' + className}
      aria-roledescription="carousel"
      aria-label={L('E’lonlar', 'Announcements', 'Объявления', 'news.announcements.aria')}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="news-stage" key={slides[current].key}>
        {slides[current].node}
      </div>
      <div className="news-foot">
        {count > 1 && (
          <>
            <div
              className="news-dots"
              role="tablist"
              aria-label={L('E’lonlar', 'News', 'Объявления', 'news.news.aria')}
            >
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  role="tab"
                  aria-selected={i === current}
                  aria-label={i + 1 + ' / ' + count}
                  className={i === current ? 'on' : ''}
                  onClick={() => setIndex(i)}
                />
              ))}
            </div>
            <button
              type="button"
              className="news-pause"
              aria-label={
                paused
                  ? L('Davom ettirish', 'Play', 'Продолжить', 'news.play.aria')
                  : L('To‘xtatish', 'Pause', 'Пауза', 'news.pause.aria')
              }
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play size={12} /> : <Pause size={12} />}
            </button>
          </>
        )}
        {data?.user?.role === 'admin' && (
          <button
            type="button"
            className="news-admin"
            onClick={() => {
              // Boshqaruv → 🛠 Sayt boshqaruvi → 📢 E'lonlar.
              try {
                sessionStorage.setItem('sq-staff-tab', 'site');
                sessionStorage.setItem('sq-bo-section', 'news');
              } catch {}
              navigate('admin');
            }}
            aria-label={L(
              'E’lon qo‘shish',
              'Add news',
              'Добавить объявление',
              'news.add-news.aria',
            )}
            title={L('E’lon qo‘shish', 'Add news', 'Добавить объявление', 'news.add-news-2.aria')}
          >
            <Plus size={14} />
          </button>
        )}
      </div>
      {reading && <NewsItemReader item={reading} onClose={() => setReading(null)} />}
    </section>
  );
}

/** Bosh sahifada e’lonlar, takliflar va yaqin jonli test uchun tugma. */
export function NewsInbox() {
  const { lang, data, request } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { data: d, now } = useNews();
  const [open, setOpen] = useState<Set<string> | null>(null);
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    setSeen(new Set(localSeen()));
    const on = (e: Event) => setSeen((x) => new Set(x).add((e as CustomEvent<string>).detail));
    window.addEventListener('sq-news-seen', on);
    return () => window.removeEventListener('sq-news-seen', on);
  }, []);
  const n = now();
  const g = d?.live && d.live.end > n && d.live.start - n < 86400000 ? d.live : null;
  const news = d?.news || [],
    promo = d?.promo || [];
  const ids = [...news.map((x) => x.id), ...promo.map((x) => x.id), ...(g ? [liveNewsId(g)] : [])];
  const total = ids.length;
  const unread = ids.filter((id) => !seen.has(id)).length;
  if (!total) return null;

  function show() {
    setOpen(new Set(seen));
    for (const id of ids) if (!seen.has(id)) markLocalSeen(id);
    if (!data?.user) return;
    const persistent = [
      ...news.filter((x) => x.pop).map((x) => x.id),
      ...promo.filter((x) => x.pop).map((x) => x.id),
      ...(g && canJoinLive(data.user, g) ? [liveNewsId(g)] : []),
    ];
    for (const id of persistent) {
      if (seen.has(id)) continue;
      void request('/api/platform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'newsSeen', input: { id } }),
      }).catch(() => {});
    }
  }
  return (
    <>
      <button
        type="button"
        className={'news-chip' + (unread ? ' has-new' : '')}
        aria-haspopup="dialog"
        aria-expanded={open !== null}
        aria-label={
          L('E’lonlar', 'Announcements', 'Объявления', 'news.announcements-2.aria') +
          ': ' +
          total +
          (unread ? ', ' + L('yangi', 'new', 'новых', 'news.new.aria') + ': ' + unread : '')
        }
        onClick={show}
      >
        <span className="news-chip-env" aria-hidden="true">
          <Mail size={21} />
        </span>
        <em className={'news-chip-count' + (unread ? ' is-new' : '')}>{unread || total}</em>
      </button>
      {open &&
        createPortal(
          <NewsList
            g={g}
            news={news}
            promo={promo}
            fresh={open}
            now={n}
            onClose={() => setOpen(null)}
          />,
          document.body,
        )}
    </>
  );
}
/** Hamma e'lonlar, takliflar (2-oyna) va yaqin jonli test — bitta oynada, to'liq matni bilan. */
function NewsList({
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

const SEEN_KEY = 'sq-news-seen';
const localSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
  } catch {
    return [];
  }
};
/** E'lonni shu brauzerda «o'qildi» deb belgilaydi va ochiq katta oynaga xabar beradi. */
/** Jonli o'yinga kim kira oladi: o'qituvchi va har qanday talaba; Yozuv marafoni (yz) — faqat guruh talabalari. */
export function canJoinLive(
  u: { role: string; learnerType?: string; closed?: readonly string[] } | undefined,
  g: LiveGame,
) {
  if (u?.role === 'teacher') return true;
  if (u?.role !== 'student') return false;
  // 🎚 guruh yoki talabaga jonli o'yinlar yopilgan — taklif va eslatma ko'rsatilmaydi
  if (u.closed?.includes('live')) return false;
  // 🏁 poyga va jonli test — hamma talabaga; Yozuv marafoni — faqat guruh talabalariga
  return g.type !== 'yz' || u.learnerType !== 'independent';
}

export function markLocalSeen(id: string) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...localSeen(), id].slice(-50)));
  } catch {}
  window.dispatchEvent(new CustomEvent('sq-news-seen', { detail: id }));
}
/** 📣 Yangi e'lon — saytga kirganda katta oynada (har bir foydalanuvchiga, u «O'qildi» bosguncha).
   2-oynaning (🛍 reklama) «katta oynada ko'rsatish» belgili e'loni ham shu yerda chiqadi — u faqat bir marta: «×» yoki Esc
   bosilsa ham ko'rilgan hisoblanadi (keyin yon menyudagi 2-oynada turadi).
   O'qilganlar serverda saqlanadi (kirgan foydalanuvchi uchun; boshqa qurilmada ham chiqmaydi), mehmonda — brauzerda.
   Bir nechta bo'lsa — navbat bilan, eng yangisi birinchi. 1-oyna e'lonida «×» yoki Esc — shu safar yopiladi, keyingi
   kirishda yana chiqadi. O'yin ichida (#arena…) chiqmaydi. */
type Pop = {
  id: string;
  at: number;
  promo?: PromoItem;
  /** ⚡ tuzilgan jonli test (yoki yozuv marafoni) — qatnasha oladiganlarga bir marta katta oynada */
  live?: LiveGame;
  h?: string;
  t?: string;
  img?: string;
  link?: string;
  cta?: string;
  until?: number;
};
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

/** Administrator → «📢 E'lonlar»: e'lon qo'shish/o'chirish va jonli test holati. */
export function NewsAdmin({ openCourseControls }: { openCourseControls?: () => void }) {
  const { request, lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { data: d, now, setNews } = useNews();
  const [form, setForm] = useState({ h: '', t: '', link: '', until: '', pop: true, push: true }),
    [image, setImage] = useState<Blob | null>(null),
    [busy, setBusy] = useState('');
  // 📲 belgining boshlang'ich holati — «🔔 Bildirishnomalar» bo'limidagi «Yangi e'lon» sozlamasidan
  useEffect(() => {
    let live = true;
    request('/api/platform?view=pushAdmin')
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        if (live && v?.auto && typeof v.auto.news === 'boolean')
          setForm((f) => ({ ...f, push: v.auto.news }));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [request]);
  async function send(input: Record<string, unknown>, key: string, done: string) {
    setBusy(key);
    try {
      const r = await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'news', input }),
        }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message);
      // o'zi joylagan e'lon administratorning o'ziga katta oynada chiqmasin
      if (v.id) markLocalSeen(v.id);
      setNews(v.news || []);
      toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  }
  /** Rasmli e'lon — bitta so'rovda (e'lon + rasm; bildirishnoma ham rasm bilan ketadi). */
  async function sendWithImage(input: Record<string, unknown>, img: Blob, done: string) {
    setBusy('add');
    try {
      const body = new FormData();
      body.set('input', JSON.stringify(input));
      body.set('file', img, 'elon.' + (img.type.split('/')[1] || 'png'));
      const r = await request('/api/site/news', { method: 'POST', body }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Rasm yuklanmadi');
      if (v.id) markLocalSeen(v.id);
      setNews(v.news || []);
      toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    // «Muddat» — shu kun oxirigacha (Toshkent vaqti).
    const until = form.until ? Date.parse(form.until + 'T23:59:59+05:00') : undefined;
    const input = {
      op: 'add',
      t: form.t.trim(),
      ...(form.h.trim() ? { h: form.h.trim() } : {}),
      ...(form.link.trim() ? { link: form.link.trim() } : {}),
      ...(until ? { until } : {}),
      ...(form.pop ? { pop: true } : {}),
      push: form.push,
    };
    const done = '📢 ' + L('E’lon joylandi', 'Announcement posted', 'Объявление опубликовано');
    const ok = image ? await sendWithImage(input, image, done) : await send(input, 'add', done);
    if (ok) {
      setForm({ h: '', t: '', link: '', until: '', pop: form.pop, push: form.push });
      setImage(null);
    }
  }
  const g = d?.live,
    n = now();
  return (
    <section className="panel news-manage">
      <div className="section-heading">
        <div>
          <h2>
            <Megaphone size={20} /> {L('E’lonlar', 'Announcements', 'Объявления')}
          </h2>
          <p className="muted">
            {L(
              'E’lonlar yon menyudagi «📢 E’lonlar» oynasida chiqadi va har 10 soniyada almashadi. Matn uzun bo‘lsa, oynada qisqartirib ko‘rsatiladi — talaba e’lonni bosib to‘liq o‘qiydi. Keyingi jonli test u yerda o‘zi ko‘rinadi.',
              'Announcements appear in the “📢 News” box in the side menu and change every 10 seconds. Long texts are shortened there — students click an announcement to read all of it. The next live quiz is shown there automatically.',
              'Объявления показываются в окне «📢 Объявления» в боковом меню и меняются каждые 10 секунд. Длинный текст студент открывает нажатием. Ближайший живой тест показывается там автоматически.',
            )}
          </p>
        </div>
      </div>
      <div className="news-admin-live">
        <b>⚡ {L('Jonli test', 'Live quiz', 'Живой тест')}:</b>{' '}
        {g
          ? gameName(g, lang) +
            ' · ' +
            when(g.start, lang, n) +
            (g.type === 'quiz'
              ? ' · ' + (g.nq || 10) + ' ' + L('ta savol', 'questions', 'вопросов')
              : '')
          : L('hozircha rejalashtirilmagan', 'not scheduled yet', 'пока не запланирован')}
        <small>
          {L(
            'Rejalashtirish va savollar banki: O‘qituvchi → «Kursni boshqarish» → 🔑 O‘qituvchi → ⚡ Jonli test.',
            'Scheduling and the question bank: Teacher → “Course controls” → 🔑 Teacher → ⚡ Live quiz.',
            'Расписание и банк вопросов: Преподаватель → «Управление предметом» → 🔑 Преподаватель → ⚡ Живой тест.',
          )}
        </small>
        {openCourseControls && (
          <Button size="sm" variant="outline" onClick={openCourseControls}>
            {L('Jonli testni boshqarish', 'Manage the live quiz', 'Управлять живым тестом')}
          </Button>
        )}
      </div>
      <form className="news-admin-form" onSubmit={(e) => void add(e)}>
        <input
          className="input"
          maxLength={60}
          value={form.h}
          onChange={(e) => setForm({ ...form, h: e.target.value })}
          aria-label={L('Sarlavha', 'Title', 'Заголовок')}
          placeholder={L('Sarlavha (ixtiyoriy)', 'Title (optional)', 'Заголовок (необязательно)')}
        />
        <textarea
          className="input"
          required
          minLength={2}
          maxLength={1500}
          rows={4}
          value={form.t}
          onChange={(e) => setForm({ ...form, t: e.target.value })}
          aria-label={L('E’lon matni', 'Announcement text', 'Текст объявления')}
          placeholder={L(
            'E’lon matni (1500 belgigacha; uzun matnni talaba bosib to‘liq o‘qiydi)',
            'Announcement text (up to 1500 characters; students click to read long texts)',
            'Текст объявления (до 1500 символов)',
          )}
        />
        <div className="news-admin-row">
          <input
            className="input"
            maxLength={300}
            value={form.link}
            onChange={(e) => setForm({ ...form, link: e.target.value })}
            aria-label={L('Havola', 'Link', 'Ссылка')}
            placeholder={L(
              'Havola: https://… yoki #ranking (ixtiyoriy)',
              'Link: https://… or #ranking (optional)',
              'Ссылка: https://… или #ranking (необязательно)',
            )}
          />
          <label>
            <span>{L('Ko‘rinadi:', 'Visible until:', 'Показывать до:')}</span>
            <input
              className="input"
              type="date"
              value={form.until}
              onChange={(e) => setForm({ ...form, until: e.target.value })}
              aria-label={L('Qaysi kungacha ko‘rinadi', 'Visible until', 'Показывать до')}
            />
          </label>
        </div>
        <ImagePick
          value={image}
          onChange={setImage}
          hint={L(
            'Rasm e’lonlar oynasida, katta oynada va telefondagi bildirishnomada (Android, kompyuter) chiqadi.',
            'The picture appears in the news box, the big window and in phone notifications (Android, desktop).',
            'Картинка видна в окне объявлений, в большом окне и в уведомлении на телефоне (Android, компьютер).',
          )}
        />
        <label className="news-admin-pop">
          <input
            type="checkbox"
            checked={form.pop}
            onChange={(e) => setForm({ ...form, pop: e.target.checked })}
          />
          <span>
            📣{' '}
            {L(
              'Saytga kirganda hammaga katta oynada ko‘rsatish — «O‘qildi» bosilgach boshqa chiqmaydi',
              'Show it to everyone in a big window when they open the site — it stops after they press “Read”',
              'Показать всем в большом окне при входе — после «Прочитано» больше не появится',
            )}
          </span>
        </label>
        <label className="news-admin-pop">
          <input
            type="checkbox"
            checked={form.push}
            onChange={(e) => setForm({ ...form, push: e.target.checked })}
          />
          <span>
            📲{' '}
            {L(
              'Telefonlarga ham yuborilsin — bildirishnomani yoqqan talabalar va o‘qituvchilarga',
              'Also send to phones — to students and teachers who turned notifications on',
              'Отправить и на телефоны — тем, кто включил уведомления',
            )}
          </span>
        </label>
        <Button type="submit" disabled={busy === 'add' || form.t.trim().length < 2}>
          <Plus size={15} /> {L('E’lon joylash', 'Post', 'Опубликовать')}
        </Button>
      </form>
      <ul className="news-admin-list">
        {(d?.news || []).map((x) => (
          <li key={x.id}>
            <SitePicture
              className="news-admin-img"
              imageKey={visualPath('news', x.id)}
              original={x.img}
            />
            <span>
              {x.h && <b>{x.h}</b>}
              <span>{x.t}</span>
              <small>
                {x.pop ? '📣 ' : ''}
                {dueText(x.at, lang, n).date}
                {x.until ? ' → ' + dueText(x.until, lang, n).date : ''}
                {x.link ? ' · ' + x.link : ''}
              </small>
            </span>
            <span className="bo-row-btns">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  openSiteImageEditor(visualPath('news', x.id), {
                    shown: x.img,
                    label: x.h || x.t.slice(0, 80),
                  })
                }
              >
                {L('Rasm', 'Picture', 'Картинка')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy}
                aria-label={L('O‘chirish', 'Delete', 'Удалить') + ': ' + (x.h || x.t.slice(0, 30))}
                onClick={() =>
                  void send(
                    { op: 'remove', id: x.id },
                    'rm' + x.id,
                    L('E’lon o‘chirildi', 'Deleted', 'Удалено'),
                  )
                }
              >
                <Trash2 size={14} />
              </Button>
            </span>
          </li>
        ))}
        {!d?.news?.length && (
          <li className="muted">
            {L('Hozircha e’lon yo‘q.', 'No announcements yet.', 'Объявлений пока нет.')}
          </li>
        )}
      </ul>
    </section>
  );
}
