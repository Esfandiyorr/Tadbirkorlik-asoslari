'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, KeyRound, Search, X } from 'lucide-react';
import { useApp } from '../provider';
import { adminChatPath, navigate } from '../dashboard';
import { SiteVisual } from '../site-content';
import { ArenaOnline, type ArenaMe } from '../arena-online';
import {
  EDU_IMAGE,
  isExternal,
  mergeCatalog,
  T3,
  type EduCat,
  type EduData,
  type EduItem,
  type EduTag,
} from '@/lib/edu/catalog';
import { Emo } from '../emo';
import { CLOSED_CATS, closedItem } from '@/lib/arena/closed';

/* 🎮 «O'yin maydoni» bosh sahifasi (EduMetod katalogi): katta banner, rangli bo'lim plitkalari, xizmatlar to'ri
   (tablar, qidiruv, bo'lim filtri, «Ko'proq ko'rsatish»). Katalog — kod ichidagi ro'yxat + administrator
   o'zgarishlari (/api/site/edu). Rasmlar — saytning umumiy rasm tizimi (/visuals/edu/<id>). */

let cache: EduData | null = null;
export function useEduCatalog(fresh = false) {
  const [data, setData] = useState<EduData | null>(fresh ? null : cache);
  const [rev, setRev] = useState(0);
  useEffect(() => {
    let live = true;
    fetch('/api/site/edu' + (fresh ? '?fresh=1' : ''), { cache: fresh ? 'no-store' : 'default' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: EduData | null) => {
        if (!live || !d) return;
        cache = d;
        setData(d);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [fresh, rev]);
  return {
    data,
    reload: () => setRev((r) => r + 1),
    set: (d: EduData) => ((cache = d), setData(d)),
  };
}

const TAG_LABEL: Record<EduTag, [string, string, string]> = {
  solo: ['Yakka', 'Solo', 'Один'],
  live: ['Jonli', 'Live', 'Онлайн'],
  team: ['Jamoa', 'Teams', 'Команды'],
  print: ['PDF', 'PDF', 'PDF'],
  invite: ['Taklif', 'Invite', 'Приглашение'],
  new: ['Yangi', 'New', 'Новое'],
  popular: ['Ommabop', 'Popular', 'Популярное'],
  link: ['Sayt', 'Website', 'Сайт'],
};
type Tab = 'all' | 'popular' | 'new' | 'live' | 'print';
const PAGE = 16;

export function openItem(x: EduItem) {
  if (isExternal(x.to)) window.open(x.to, '_blank', 'noopener,noreferrer');
  else if (x.to.startsWith('/')) location.href = x.to;
  else if (x.to.startsWith('#')) location.hash = x.to.slice(1);
  else navigate(x.to);
}

export function EduHub({
  me,
  cat: initialCat = '',
  tools: toolsOnly = false,
}: {
  me: ArenaMe | null;
  cat?: string;
  /** 🏟 09: faqat o'yin bo'lmagan dars vositalari (eski o'yinlar yopilgan — lib/arena/closed.ts) */
  tools?: boolean;
}) {
  const { lang, data: app } = useApp();
  const L = (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
  const { data } = useEduCatalog();
  const { cats, items } = useMemo(() => {
    const all = mergeCatalog(data);
    if (!toolsOnly) return all;
    return {
      cats: all.cats.filter((c) => !CLOSED_CATS.includes(c.id)),
      items: all.items.filter((x) => !closedItem(x)),
    };
  }, [data, toolsOnly]);
  const [tab, setTab] = useState<Tab>('all');
  const [cat, setCat] = useState(initialCat);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [allCats, setAllCats] = useState(false);
  const [pin, setPin] = useState('');
  useEffect(() => setCat(initialCat), [initialCat]);
  useEffect(() => setShown(PAGE), [tab, cat, q]);
  const count = (c: EduCat) => items.filter((x) => x.cats.includes(c.id)).length;
  const norm = (s: string) => s.toLowerCase().replace(/[‘’ʻʼ`']/g, "'");
  const list = useMemo(() => {
    const needle = norm(q.trim());
    let xs = items.filter((x) => !cat || x.cats.includes(cat));
    if (tab !== 'all') xs = xs.filter((x) => x.tags.includes(tab));
    if (needle)
      xs = xs.filter((x) =>
        norm([...x.title, ...x.desc, x.n ? '№' + x.n : ''].join(' ')).includes(needle),
      );
    const rank = (x: EduItem) =>
      (x.order ?? 1000) * 1 + (x.tags.includes('popular') && tab === 'all' && !cat ? -0.5 : 0);
    return xs
      .map((x, i) => ({ x, i }))
      .sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i)
      .map((v) => v.x);
  }, [items, cat, tab, q]);
  const catName = (id: string) => {
    const c = cats.find((k) => k.id === id);
    return c ? T3(lang, c.title) : '';
  };
  const SHOWN = 4;
  const firstCats = allCats ? cats : cats.slice(0, SHOWN);
  const join = (e: React.FormEvent) => {
    e.preventDefault();
    const p = pin.replace(/\D/g, '');
    if (p.length === 6) navigate('arena/j/' + p);
  };
  const tools = items.filter((x) => x.n).length;
  return (
    <div className="edu-hub">
      <section className="edu-hero" aria-labelledby="edu-hero-h">
        <div className="edu-hero-text">
          <span className="edu-kicker">
            {toolsOnly
              ? 'ARENA · ' + L('DARS VOSITALARI', 'CLASS TOOLS', 'ИНСТРУМЕНТЫ УРОКА')
              : 'EDUMETOD · ' + L('O‘YIN MAYDONI', 'GAME ARENA', 'ИГРОВАЯ АРЕНА')}
          </span>
          <h1 id="edu-hero-h">
            {toolsOnly
              ? L(
                  'Darsda ishlatiladigan vositalar',
                  'Tools for your lessons',
                  'Инструменты для урока',
                )
              : L(
                  'Ta’limni interaktiv qiling',
                  'Make learning interactive',
                  'Сделайте учёбу интерактивной',
                )}
          </h1>
          <p>
            {toolsOnly
              ? L(
                  `${tools} ta vosita: pedagogik metodlar, so‘rovnoma va so‘zlar buluti, talaba xizmatlari va foydali saytlar.`,
                  `${tools} tools: teaching methods, polls and word clouds, student services and useful sites.`,
                  `${tools} инструментов: методы, опросы и облако слов, сервисы студента и полезные сайты.`,
                )
              : L(
                  `O‘yinlar, ${tools} ta interaktiv vosita, darsda ishlatiladigan metodlar va foydali saytlar — bir joyda. O‘z testingizni tuzing va kursdoshlaringizni PIN yoki havola orqali taklif qiling.`,
                  `Games, ${tools} interactive tools, teaching methods and useful sites — in one place. Build your own quiz and invite classmates by PIN or link.`,
                  `Игры, ${tools} интерактивных инструментов, методы для уроков и полезные сайты — в одном месте. Создайте свой тест и пригласите однокурсников по PIN или ссылке.`,
                )}
          </p>
          {toolsOnly ? (
            <div className="edu-hero-actions">
              <button type="button" className="edu-pill" onClick={() => navigate('arena')}>
                <ArrowLeft size={16} />{' '}
                {L('Arena — Jonli test', 'Arena — Live quiz', 'Арена — Живой тест')}
              </button>
            </div>
          ) : (
            <div className="edu-hero-actions">
              <button type="button" className="edu-pill" onClick={() => navigate('arena/jonli')}>
                <Emo e="⚡" /> {L('Jonli test tuzish', 'Create a live quiz', 'Создать живой тест')}
                <ArrowRight size={16} />
              </button>
              <form className="edu-pin" onSubmit={join}>
                <KeyRound size={16} aria-hidden="true" />
                <input
                  inputMode="numeric"
                  maxLength={7}
                  placeholder={L('PIN-kod', 'Game PIN', 'PIN-код')}
                  aria-label={L('O‘yin PIN-kodi', 'Game PIN', 'PIN-код игры')}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/[^\d ]/g, ''))}
                />
                <button type="submit" disabled={pin.replace(/\D/g, '').length !== 6}>
                  {L('Kirish', 'Join', 'Войти')}
                </button>
              </form>
            </div>
          )}
          <ul className="edu-hero-stats">
            {!toolsOnly && (
              <li>
                <b>{items.filter((x) => x.cats.includes('games')).length}</b>
                {L('o‘yin', 'games', 'игр')}
              </li>
            )}
            <li>
              <b>{tools}</b>
              {L('vosita', 'tools', 'инструментов')}
            </li>
            <li>
              <b>{items.filter((x) => x.cats.includes('methods')).length}</b>
              {L('metod', 'methods', 'методов')}
            </li>
            <li>
              <b>{items.filter((x) => x.tags.includes('link')).length}</b>
              {L('sayt', 'sites', 'сайтов')}
            </li>
          </ul>
        </div>
        <div className="edu-hero-art" aria-hidden="true">
          <SiteVisual
            className="edu-hero-img"
            imageKey={EDU_IMAGE('hero')}
            icon="🎮"
            section="arena"
          >
            <span className="edu-hero-collage">
              {(toolsOnly
                ? ['🧠', '📊', '💬', '🎓', '🗂️', '💡']
                : ['🎮', '🧩', '⚡', '🏆', '🧠', '💡']
              ).map((e, i) => (
                <i key={i} className={'b' + (i + 1)}>
                  {e}
                </i>
              ))}
            </span>
          </SiteVisual>
        </div>
      </section>

      <section className="edu-cats" aria-label={L('Bo‘limlar', 'Categories', 'Разделы')}>
        {firstCats.map((c) => (
          <button
            key={c.id}
            type="button"
            className={'edu-cat tone-' + c.tone + (cat === c.id ? ' is-on' : '')}
            aria-pressed={cat === c.id}
            onClick={() => {
              setCat(cat === c.id ? '' : c.id);
              document
                .getElementById('edu-all')
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            <span className="edu-cat-text">
              <b>{T3(lang, c.title)}</b>
              <small>
                {count(c)
                  ? count(c) + ' ' + L('ta', 'items', 'шт.')
                  : L('Tez orada', 'Coming soon', 'Скоро')}
              </small>
            </span>
            <SiteVisual className="edu-cat-art" imageKey={EDU_IMAGE('cat-' + c.id)} icon={c.icon} />
          </button>
        ))}
        {cats.length > SHOWN && (
          <button
            type="button"
            className="edu-cat edu-cat-more"
            onClick={() => setAllCats(!allCats)}
          >
            <span className="edu-cat-text">
              <b>
                {allCats
                  ? L('Kamroq', 'Show less', 'Свернуть')
                  : L('Barcha bo‘limlar', 'All categories', 'Все разделы')}
              </b>
              {!allCats && <small>+{cats.length - SHOWN}</small>}
            </span>
            <span className="edu-cat-plus">{allCats ? '−' : '+'}</span>
          </button>
        )}
      </section>

      {me && !toolsOnly && <ArenaOnline me={me} />}

      <section className="edu-all" id="edu-all" aria-labelledby="edu-all-h">
        <div className="edu-all-head">
          <div>
            <h2 id="edu-all-h">
              {cat ? catName(cat) : L('Barcha xizmatlar', 'All services', 'Все сервисы')}
            </h2>
            <div className="edu-tabs" role="tablist">
              {(
                [
                  ['all', L('Hammasi', 'All', 'Все')],
                  ['popular', L('Ommabop', 'Popular', 'Популярные')],
                  ['new', L('Yangi', 'New', 'Новые')],
                  ['live', L('Jonli', 'Live', 'Онлайн')],
                  ['print', L('Chop etish', 'Printable', 'Для печати')],
                ] as [Tab, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className={tab === id ? 'is-on' : ''}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="edu-filters">
            <label className="edu-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                placeholder={L(
                  'Kerakli vositani qidiring…',
                  'Search tools…',
                  'Поиск инструментов…',
                )}
                aria-label={L('Qidiruv', 'Search', 'Поиск')}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </label>
            <select
              aria-label={L('Bo‘lim', 'Category', 'Раздел')}
              value={cat}
              onChange={(e) => setCat(e.target.value)}
            >
              <option value="">{L('Barcha bo‘limlar', 'All categories', 'Все разделы')}</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {T3(lang, c.title)}
                </option>
              ))}
            </select>
            {(cat || q || tab !== 'all') && (
              <button
                type="button"
                className="edu-clear"
                onClick={() => {
                  setCat('');
                  setQ('');
                  setTab('all');
                }}
              >
                <X size={14} /> {L('Tozalash', 'Clear', 'Сбросить')}
              </button>
            )}
          </div>
        </div>
        {cat && cats.find((c) => c.id === cat) && (
          <p className="edu-cat-desc">{T3(lang, cats.find((c) => c.id === cat)!.desc)}</p>
        )}
        {list.length ? (
          <ul className="edu-grid">
            {list.slice(0, shown).map((x) => (
              <li key={x.id}>
                <EduCard x={x} catName={catName(x.cats[0])} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="edu-empty">
            <span aria-hidden="true">🗂️</span>
            <b>
              {cat && !q
                ? L('Bu bo‘lim hali bo‘sh', 'This category is empty for now', 'Раздел пока пуст')
                : L('Hech narsa topilmadi', 'Nothing found', 'Ничего не найдено')}
            </b>
            <small>
              {cat && !q
                ? L(
                    'Administrator tez orada bu yerga foydali havola va o‘yinlar qo‘shadi.',
                    'The administrator will add useful links and games here soon.',
                    'Скоро администратор добавит сюда полезные ссылки и игры.',
                  )
                : L(
                    'Boshqa so‘z bilan qidirib ko‘ring.',
                    'Try another word.',
                    'Попробуйте другое слово.',
                  )}
            </small>
          </div>
        )}
        {list.length > shown && (
          <div className="edu-more">
            <button type="button" onClick={() => setShown(shown + PAGE)}>
              {L('Ko‘proq ko‘rsatish', 'Show more', 'Показать ещё')} ({list.length - shown})
            </button>
          </div>
        )}
      </section>

      <section className="edu-foot">
        <div>
          <b>
            <Emo e="💬" />{' '}
            {L(
              'Sizga yana qanday xizmat kerak?',
              'What else would help you?',
              'Какой ещё сервис вам нужен?',
            )}
          </b>
          <p>
            {L(
              'Darsingiz uchun kerakli o‘yin, sayt yoki vositani yozing — administrator katalogga qo‘shadi.',
              'Tell us which game, site or tool you need for your lessons — the administrator will add it.',
              'Напишите, какая игра, сайт или инструмент нужны — администратор добавит.',
            )}
          </p>
        </div>
        <a className="edu-pill dark" href={app?.user ? '#' + adminChatPath(app) : '#login'}>
          {L('Taklif yozish', 'Send a suggestion', 'Написать')} <ArrowRight size={16} />
        </a>
      </section>
    </div>
  );
}

export function EduCard({ x, catName }: { x: EduItem; catName: string }) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
  const ext = isExternal(x.to);
  const tags = x.tags.filter((t) => t !== 'popular' && t !== 'new' && t !== 'link').slice(0, 2);
  const badge = x.tags.includes('new') ? 'new' : '';
  return (
    <button
      type="button"
      className={'edu-card tone-' + x.tone}
      onClick={() => openItem(x)}
      aria-label={
        T3(lang, x.title) +
        (ext ? ' — ' + L('yangi oynada', 'opens a new tab', 'в новой вкладке') : '')
      }
    >
      <span className="edu-card-cover">
        <SiteVisual className="edu-card-art" imageKey={EDU_IMAGE(x.id)} icon={x.icon} />
        {x.n ? <span className="edu-card-n">№ {String(x.n).padStart(2, '0')}</span> : null}
        {badge && (
          <span className={'edu-card-badge is-' + badge}>
            {badge === 'new' ? L('Yangi', 'New', 'Новое') : L('Ommabop', 'Popular', 'Популярное')}
          </span>
        )}
      </span>
      <span className="edu-card-body">
        <span className="edu-card-labels">
          <small>{catName}</small>
          {tags.map((t) => (
            <small key={t} className={'is-' + t}>
              {T3(lang, TAG_LABEL[t])}
            </small>
          ))}
        </span>
        <b>{T3(lang, x.title)}</b>
        <span className="edu-card-desc">{T3(lang, x.desc)}</span>
        <span className="edu-card-go">
          {ext ? (
            <>
              {L('Saytga o‘tish', 'Visit site', 'Перейти')} <ArrowUpRight size={15} />
            </>
          ) : (
            <>
              {L('Ochish', 'Open', 'Открыть')} <ArrowRight size={15} />
            </>
          )}
        </span>
      </span>
    </button>
  );
}
