'use client';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Mail, Pause, Play, Plus } from 'lucide-react';
import { useApp } from './provider';
import { dueText, tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import type { Reminders } from '@/lib/reminders';
import { FRESH_MS, type PromoItem } from '@/lib/promo';
import { liveNewsId } from '@/lib/live-quiz';
import { levelRank, type Level } from '@/lib/announce';
import { SitePicture } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import type { Vars } from '@/lib/cms/runtime';
import { NewsItemReader, NewsList } from './parts';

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
export const navigate = (view: string) => {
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
export const serverNow = () => Date.now() + skew;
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
/** Har soniyada qayta chizish (teskari sanoq uchun). */
export function useTick(on: boolean) {
  const [, tick] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [on]);
}
export function useHash() {
  const [hash, setHash] = useState('');
  useEffect(() => {
    const sync = () => setHash(location.hash);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return hash;
}

export const hm = (ms: number) => new Date(ms + 18000000).toISOString().slice(11, 16);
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

const SEEN_KEY = 'sq-news-seen';
export const localSeen = (): string[] => {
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
export type Pop = {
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
