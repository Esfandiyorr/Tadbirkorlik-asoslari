'use client';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import {
  BookMarked,
  BookOpen,
  BriefcaseBusiness,
  Check,
  CircleHelp,
  ClipboardCheck,
  Compass,
  Globe2,
  GraduationCap,
  LockKeyhole,
  Megaphone,
  NotebookText,
  RefreshCw,
  Search,
  SearchX,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { navigate } from './announcements';
import { setMenuMini, useMenu } from './menu-place';
import { tr } from '@/lib/points';
import { isPlayApp } from '@/lib/play-app';
import {
  SEARCH_KINDS,
  SEARCH_LANGS,
  SEARCH_MAX,
  SEARCH_STATES,
  type Mark,
  type SearchAnswer,
  type SearchFilters,
  type SearchHit,
  type SearchKind,
  type SearchState,
  type SearchWhy,
} from '@/lib/search';
import type { Lang } from '@/lib/types';

/* 🔎 13: bitta aqlli qidiruv (modul «smart-search»; o'chiq bo'lsa — shell.tsx dagi avvalgi qidiruv).
   Ro'yxat har doim serverdan: ruxsat, narx va nashr holati shu yerda hisoblanmaydi va saqlanmaydi.
   Yangi so'rov boshlanishi bilan eski ro'yxat yo'qoladi va eski javob (kech kelsa ham) hech qachon ko'rsatilmaydi.
   ↑/↓ — tanlash, Enter — ochish, Esc — yopish. */

const DELAY = 220; // yozib bo'lguncha kutish
const FRESH = 10_000; // shundan eski ro'yxatdagi natija bosilganda avval qayta tekshiriladi
const ICONS: Record<SearchKind, LucideIcon> = {
  course: GraduationCap,
  lesson: BookOpen,
  test: ClipboardCheck,
  book: BookMarked,
  guide: NotebookText,
  service: BriefcaseBusiness,
  grant: Globe2,
  news: Megaphone,
  help: CircleHelp,
  page: Compass,
};
const LANG_NAME: Record<Lang, string> = { uz: 'O‘zbekcha', en: 'English', ru: 'Русский' };

const kindNames = (lang: Lang): Record<SearchKind, string> => ({
  course: tr(lang, 'Kurs', 'Course', 'Курс', 'search.course.label'),
  lesson: tr(lang, 'Mavzu', 'Topic', 'Тема', 'search.lesson.label'),
  test: tr(lang, 'Test', 'Test', 'Тест', 'search.test.label'),
  book: tr(lang, 'Kitob', 'Book', 'Книга', 'search.book.label'),
  guide: tr(lang, 'Qo‘llanma', 'Guide', 'Пособие', 'search.guide.label'),
  service: tr(lang, 'Xizmat', 'Service', 'Услуга', 'search.service.label'),
  grant: tr(lang, 'Grant', 'Grant', 'Грант', 'search.grant.label'),
  news: tr(lang, 'E’lon', 'News', 'Объявление', 'search.news.label'),
  help: tr(lang, 'Yordam', 'Help', 'Помощь', 'search.help.label'),
  page: tr(lang, 'Sahifa', 'Page', 'Страница', 'search.page.label'),
});
const stateNames = (lang: Lang): Record<SearchState, string> => ({
  open: tr(lang, 'Ochiq', 'Available', 'Доступно', 'search.open.label'),
  started: tr(lang, 'Boshlangan', 'Started', 'Начато', 'search.started.label'),
  done: tr(lang, 'Tugatilgan', 'Finished', 'Завершено', 'search.done.label'),
  locked: tr(lang, 'Hali yopiq', 'Not open yet', 'Пока закрыто', 'search.locked.label'),
});
const whyNames = (lang: Lang): Record<SearchWhy, string> => ({
  signed: tr(lang, 'Kirish kerak', 'Sign in first', 'Нужно войти', 'search.why-signed.label'),
  join: tr(
    lang,
    'Avval kursga qo‘shiling',
    'Join the course first',
    'Сначала вступите в курс',
    'search.why-join.label',
  ),
  paid: tr(
    lang,
    'Kursga ruxsat kerak',
    'Course access needed',
    'Нужен доступ к курсу',
    'search.why-paid.label',
  ),
  closed: tr(
    lang,
    'O‘qituvchi hali ochmagan',
    'Not opened by the teacher yet',
    'Преподаватель ещё не открыл',
    'search.why-closed.label',
  ),
  premium: tr(
    lang,
    'Premium obuna bilan',
    'With Premium',
    'По подписке Premium',
    'search.why-premium.label',
  ),
  soon: tr(lang, 'Tayyorlanmoqda', 'Coming soon', 'Готовится', 'search.why-soon.label'),
});

function Marked({ text, marks }: { text: string; marks?: Mark[] }) {
  if (!marks?.length) return <>{text}</>;
  const out: (string | { m: string; at: number })[] = [];
  let at = 0;
  for (const [s, e] of marks) {
    if (s < at) continue;
    out.push(text.slice(at, s), { m: text.slice(s, e), at: s });
    at = e;
  }
  out.push(text.slice(at));
  return <>{out.map((x) => (typeof x === 'string' ? x : <mark key={x.at}>{x.m}</mark>))}</>;
}

type Shown = { key: string; at: number; answer: SearchAnswer; failed?: boolean };
const NONE: SearchAnswer = { hits: [], total: 0, more: false, kinds: {}, langs: {}, states: {} };

export function SmartSearch({ side = false }: { side?: boolean }) {
  const { data, lang, call, toast, request } = useApp();
  const { mini } = useMenu();
  const uid = useId();
  const [q, setQ] = useState(''),
    [filters, setFilters] = useState<SearchFilters>({}),
    [open, setOpen] = useState(false),
    [focus, setFocus] = useState(false),
    [active, setActive] = useState(0),
    [shown, setShown] = useState<Shown | null>(null),
    [more, setMore] = useState(false),
    [going, setGoing] = useState('');
  const box = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null),
    turn = useRef(0),
    running = useRef<AbortController | null>(null);
  const text = q.trim().replace(/\s+/g, ' ');
  // shu kalitga tegishli bo'lmagan javob ko'rsatilmaydi
  const key = JSON.stringify([text, lang, filters, data?.user?.id || '']);
  const enough = text.length > 1 || /^\d$/.test(text);
  const wanted = open && enough;
  const now = shown?.key === key ? shown : null;
  const filtered = !!(filters.kind || filters.lang || filters.state);

  const ask = useCallback(
    async (body: object, signal?: AbortSignal) => {
      const r = await request('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, ui: lang, ...(isPlayApp() ? { play: true } : {}) }),
        signal,
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error);
      return r.json();
    },
    [request, lang],
  );
  /** silent: ko'rinib turgan ro'yxat yangilanadi (ruxsat yoki narx o'zgargan bo'lishi mumkin) */
  const load = useCallback(
    async (silent = false) => {
      running.current?.abort();
      const mine = ++turn.current,
        stop = new AbortController();
      running.current = stop;
      try {
        const answer = (await ask(
          { q: text.slice(0, SEARCH_MAX), ...filters },
          stop.signal,
        )) as SearchAnswer;
        if (mine !== turn.current) return;
        setShown({ key, at: Date.now(), answer });
        if (!silent) setActive(0);
      } catch {
        if (mine !== turn.current || stop.signal.aborted) return;
        // olinmagan ma'lumot «0 ta natija» deb ko'rsatilmaydi
        setShown({ key, at: Date.now(), answer: NONE, failed: true });
      }
    },
    [ask, text, filters, key],
  );
  // yozish to'xtagach so'raladi; hisob ma'lumoti yangilansa (ruxsat, to'lov, guruh) — ochiq ro'yxat ham
  useEffect(() => {
    if (!wanted) return;
    const timer = setTimeout(() => void load(), DELAY);
    return () => clearTimeout(timer);
  }, [wanted, load, data]);
  useEffect(() => {
    if (!wanted) {
      turn.current++;
      running.current?.abort();
      return;
    }
    const again = () => document.visibilityState === 'visible' && void load(true);
    document.addEventListener('visibilitychange', again);
    window.addEventListener('online', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('online', again);
    };
  }, [wanted, load]);
  // tashqariga bosilsa yopiladi (filtr ro'yxatini tanlash yopmaydi)
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', out);
    return () => document.removeEventListener('pointerdown', out);
  }, [open]);

  const hits = now?.answer.hits || [];
  const current = hits[Math.min(active, hits.length - 1)];
  useEffect(() => {
    if (wanted && current)
      document.getElementById(uid + current.id)?.scrollIntoView({ block: 'nearest' });
  }, [wanted, current, uid]);

  async function next() {
    if (!now || more) return;
    const mine = turn.current;
    setMore(true);
    try {
      const add = (await ask({
        q: text.slice(0, SEARCH_MAX),
        ...filters,
        from: now.answer.hits.length,
      })) as SearchAnswer;
      if (mine !== turn.current) return;
      const known = new Set(now.answer.hits.map((h) => h.id));
      setShown({
        ...now,
        answer: { ...add, hits: [...now.answer.hits, ...add.hits.filter((h) => !known.has(h.id))] },
      });
    } catch {
      if (mine === turn.current)
        toast(
          tr(
            lang,
            'Ma’lumot olinmadi. Qayta urinib ko‘ring.',
            'Could not load. Try again.',
            'Данные не получены. Попробуйте ещё раз.',
            'search.more-failed.message',
          ),
        );
    } finally {
      setMore(false);
    }
  }
  const close = () => {
    setOpen(false);
    setQ('');
    setFilters({});
    setShown(null);
    input.current?.blur();
  };
  async function go(hit: SearchHit | undefined) {
    if (!hit || !now || going) return;
    let to: SearchHit = hit;
    setGoing(hit.id);
    try {
      if (Date.now() - now.at > FRESH) {
        // ro'yxat eskirgan: nashr, ruxsat yoki narx o'zgargan bo'lishi mumkin
        const { hit: live } = (await ask({ open: hit.id })) as { hit: SearchHit | null };
        if (!live) {
          toast(
            tr(
              lang,
              'Bu natija endi mavjud emas. Ro‘yxat yangilandi.',
              'This result is no longer available. The list was updated.',
              'Этот результат больше недоступен. Список обновлён.',
              'search.gone.message',
            ),
          );
          await load(true);
          return;
        }
        // topilgan slayd saqlanadi, lekin faqat dars hali ham ochiq bo'lsa
        to = live.state !== 'locked' && hit.state !== 'locked' ? { ...live, href: hit.href } : live;
      }
      if (to.join && data?.user) await call('enroll', { courseId: to.join });
      close();
      if (to.href.startsWith('#')) navigate(to.href.slice(1));
      else location.href = to.href;
    } catch (e) {
      toast(
        (e as Error).message ||
          tr(
            lang,
            'Ma’lumot olinmadi. Qayta urinib ko‘ring.',
            'Could not load. Try again.',
            'Данные не получены. Попробуйте ещё раз.',
            'search.more-failed.message',
          ),
      );
    } finally {
      setGoing('');
    }
  }
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActive((i) =>
        Math.max(0, Math.min(hits.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))),
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void go(current);
    } else if (e.key === 'Escape') {
      if (q) setQ('');
      else input.current?.blur();
      setFilters({});
      setOpen(false);
    }
  };
  const kinds = useMemo(() => kindNames(lang), [lang]),
    states = useMemo(() => stateNames(lang), [lang]),
    why = useMemo(() => whyNames(lang), [lang]);
  const set = (part: SearchFilters) => {
    setFilters((f) => ({ ...f, ...part }));
    setActive(0);
  };
  const name = tr(
    lang,
    'Saytdan qidirish',
    'Search the site',
    'Поиск по сайту',
    'search.search-site.aria',
  );

  // yig'ilgan ustunda faqat belgi: bosilsa ustun ochiladi va yozish joyi tayyor bo'ladi
  if (side && mini)
    return (
      <button
        type="button"
        className="side-find"
        aria-label={name}
        title={name}
        onClick={() => {
          setFocus(true);
          setMenuMini(false);
        }}
      >
        <Search size={19} />
      </button>
    );

  const { answer } = now || { answer: NONE };
  const all = Object.values(answer.kinds).reduce((n, v) => n + (v || 0), 0);
  const missed = answer.failed || [];
  return (
    <div
      className="search-wrap smart-search"
      ref={box}
      data-open={open || undefined}
      onBlur={(e: FocusEvent) => {
        // Tab bilan chiqib ketildi (bosilgan joy — yuqoridagi tinglovchida)
        if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <label className="search-box">
        <Search size={18} aria-hidden="true" />
        <input
          ref={input}
          value={q}
          type="search"
          maxLength={SEARCH_MAX}
          autoFocus={focus}
          autoComplete="off"
          enterKeyHint="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={wanted}
          aria-controls={uid + 'list'}
          aria-activedescendant={wanted && current ? uid + current.id : undefined}
          aria-label={name}
          placeholder={
            side
              ? tr(lang, 'Qidirish', 'Search', 'Поиск', 'search.side.placeholder')
              : tr(
                  lang,
                  'Mavzu, kitob, xizmat…',
                  'Topics, books, services…',
                  'Темы, книги, услуги…',
                  'search.header.placeholder',
                )
          }
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onKeyDown={keys}
        />
        {q && (
          <button
            type="button"
            className="search-clear"
            aria-label={tr(lang, 'Tozalash', 'Clear', 'Очистить', 'search.clear.aria')}
            onClick={() => {
              setQ('');
              setFilters({});
              input.current?.focus();
            }}
          >
            <X size={16} />
          </button>
        )}
      </label>
      {wanted && (
        <div
          className="search-results smart-results panel"
          // telefon: ro'yxat surilsa klaviatura yopiladi va hamma natija ko'rinadi
          onTouchMove={() => input.current?.blur()}
        >
          {now && !now.failed && (all > 1 || filtered) && (
            <div
              className="smart-filters"
              role="group"
              aria-label={tr(lang, 'Filtrlar', 'Filters', 'Фильтры', 'search.filters.aria')}
            >
              <div className="smart-kinds">
                <button
                  type="button"
                  aria-pressed={!filters.kind}
                  onClick={() => set({ kind: undefined })}
                >
                  {tr(lang, 'Hammasi', 'All', 'Все', 'search.all.button')} <small>{all}</small>
                </button>
                {SEARCH_KINDS.filter((k) => answer.kinds[k] || filters.kind === k).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={filters.kind === k}
                    onClick={() => set({ kind: filters.kind === k ? undefined : k })}
                  >
                    {kinds[k]} <small>{answer.kinds[k] || 0}</small>
                  </button>
                ))}
              </div>
              <div className="smart-selects">
                <select
                  value={filters.lang || ''}
                  data-on={filters.lang ? '' : undefined}
                  aria-label={tr(lang, 'Til', 'Language', 'Язык', 'search.language.aria')}
                  onChange={(e) => set({ lang: (e.target.value || undefined) as Lang | undefined })}
                >
                  <option value="">
                    {tr(
                      lang,
                      'Til: hammasi',
                      'Language: all',
                      'Язык: все',
                      'search.any-language.option',
                    )}
                  </option>
                  {SEARCH_LANGS.filter((l) => answer.langs[l] || filters.lang === l).map((l) => (
                    <option key={l} value={l}>
                      {LANG_NAME[l]} · {answer.langs[l] || 0}
                    </option>
                  ))}
                </select>
                <select
                  value={filters.state || ''}
                  data-on={filters.state ? '' : undefined}
                  aria-label={tr(lang, 'Holat', 'Status', 'Статус', 'search.state.aria')}
                  onChange={(e) =>
                    set({ state: (e.target.value || undefined) as SearchState | undefined })
                  }
                >
                  <option value="">
                    {tr(
                      lang,
                      'Holat: hammasi',
                      'Status: all',
                      'Статус: все',
                      'search.any-state.option',
                    )}
                  </option>
                  {SEARCH_STATES.filter((s) => answer.states[s] || filters.state === s).map((s) => (
                    <option key={s} value={s}>
                      {states[s]} · {answer.states[s] || 0}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          <p className="sr-only" role="status">
            {!now
              ? tr(lang, 'Qidirilmoqda…', 'Searching…', 'Идёт поиск…', 'search.searching.status')
              : now.failed
                ? ''
                : tr(
                    lang,
                    '{count} ta natija',
                    '{count} results',
                    'Результатов: {count}',
                    'search.found.status',
                    { count: answer.total },
                  )}
          </p>
          <div role="listbox" id={uid + 'list'} aria-label={name} aria-busy={!now}>
            {hits.map((h) => {
              const Icon = ICONS[h.kind];
              return (
                <a
                  key={h.id}
                  id={uid + h.id}
                  href={h.href}
                  role="option"
                  tabIndex={-1}
                  aria-selected={h === current}
                  aria-busy={going === h.id || undefined}
                  className={'smart-hit' + (h === current ? ' active' : '')}
                  data-kind={h.kind}
                  data-state={h.state}
                  onMouseMove={() => h !== current && setActive(hits.indexOf(h))}
                  onClick={(e) => {
                    // yangi oynada ochish (Ctrl/⌘) brauzerning o'ziga qoladi — sahifa ruxsatni o'zi tekshiradi
                    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                    e.preventDefault();
                    void go(h);
                  }}
                >
                  <span className={'search-result-icon ' + h.kind} aria-hidden="true">
                    <Icon size={17} />
                  </span>
                  <span className="smart-hit-body">
                    <b>
                      <Marked text={h.title} marks={h.marks} />
                    </b>
                    <small>
                      <span className="smart-kind">
                        {h.kind === 'lesson' && h.topic
                          ? tr(
                              lang,
                              '{order}-mavzu',
                              'Topic {order}',
                              'Тема {order}',
                              'search.topic.text',
                              { order: h.topic },
                            )
                          : kinds[h.kind]}
                      </span>
                      {h.from && <span className="smart-from">{h.from}</span>}
                      {h.slide && (
                        <span>
                          {tr(
                            lang,
                            '{slide}-slayd',
                            'slide {slide}',
                            'слайд {slide}',
                            'search.slide.text',
                            { slide: h.slide },
                          )}
                        </span>
                      )}
                      {h.price && <span className="smart-price">{h.price}</span>}
                      {h.state === 'locked' && (
                        <span className="smart-state locked">
                          <LockKeyhole size={12} aria-hidden="true" />
                          {h.why ? why[h.why] : states.locked}
                        </span>
                      )}
                      {(h.state === 'done' || h.state === 'started') && (
                        <span className={'smart-state ' + h.state}>
                          {h.state === 'done' && <Check size={12} aria-hidden="true" />}
                          {states[h.state]}
                        </span>
                      )}
                    </small>
                    {h.text && (
                      <span className="smart-text">
                        <Marked text={h.text} marks={h.textMarks} />
                      </span>
                    )}
                  </span>
                </a>
              );
            })}
            {!now &&
              [0, 1, 2].map((i) => (
                <span key={i} className="smart-wait" aria-hidden="true">
                  <i />
                  <span>
                    <i />
                    <i />
                  </span>
                </span>
              ))}
          </div>
          {now?.failed ? (
            <div className="smart-note" role="alert">
              <RefreshCw size={22} aria-hidden="true" />
              <b>
                {tr(
                  lang,
                  'Ma’lumot olinmadi',
                  'Could not load',
                  'Данные не получены',
                  'search.failed.title',
                )}
              </b>
              <p>
                {tr(
                  lang,
                  'Internetni tekshiring va qayta urinib ko‘ring.',
                  'Check your connection and try again.',
                  'Проверьте интернет и попробуйте ещё раз.',
                  'search.failed.text',
                )}
              </p>
              <button type="button" className="smart-act" onClick={() => void load()}>
                {tr(lang, 'Qayta urinish', 'Try again', 'Повторить', 'search.retry.button')}
              </button>
            </div>
          ) : (
            now &&
            !hits.length &&
            !missed.length && (
              <div className="smart-note">
                <SearchX size={22} aria-hidden="true" />
                <b>
                  {tr(
                    lang,
                    'Hech narsa topilmadi',
                    'Nothing found',
                    'Ничего не найдено',
                    'search.nothing-found.title',
                  )}
                </b>
                <p>
                  {filtered
                    ? tr(
                        lang,
                        'Tanlangan filtrlar bilan mos narsa yo‘q.',
                        'Nothing matches the selected filters.',
                        'С выбранными фильтрами совпадений нет.',
                        'search.nothing-filtered.text',
                      )
                    : tr(
                        lang,
                        'Qisqaroq yozing yoki boshqa so‘z bilan qidirib ko‘ring.',
                        'Try fewer words or a different one.',
                        'Попробуйте короче или другими словами.',
                        'search.nothing-found.text',
                      )}
                </p>
                {filtered && (
                  <button
                    type="button"
                    className="smart-act"
                    onClick={() => {
                      setFilters({});
                      input.current?.focus();
                    }}
                  >
                    {tr(
                      lang,
                      'Filtrlarni tozalash',
                      'Clear filters',
                      'Сбросить фильтры',
                      'search.clear-filters.button',
                    )}
                  </button>
                )}
              </div>
            )
          )}
          {missed.length > 0 && (
            <div className="smart-part" role="alert">
              <span>
                {tr(
                  lang,
                  'Ma’lumot olinmadi: {parts}',
                  'Could not load: {parts}',
                  'Данные не получены: {parts}',
                  'search.part-failed.text',
                  { parts: missed.map((k) => kinds[k]).join(', ') },
                )}
              </span>
              <button type="button" className="smart-act" onClick={() => void load()}>
                {tr(lang, 'Qayta urinish', 'Try again', 'Повторить', 'search.retry.button')}
              </button>
            </div>
          )}
          {answer.more && (
            <button
              type="button"
              className="smart-more"
              disabled={more}
              aria-busy={more}
              onClick={() => void next()}
            >
              {tr(
                lang,
                'Yana ko‘rsatish ({count})',
                'Show more ({count})',
                'Показать ещё ({count})',
                'search.show-more.button',
                { count: answer.total - hits.length },
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
