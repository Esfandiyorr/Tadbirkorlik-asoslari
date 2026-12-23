'use client';
import { useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';
import { ChevronsLeft, ChevronsRight, Moon, PanelLeft, PanelTop, Sun } from 'lucide-react';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import { t } from '@/lib/i18n';
import type { Lang } from '@/lib/types';

/* 🧭 Menyu joyi. Kompyuterda foydalanuvchi o'zi tanlaydi: chapda (boshlang'ich) yoki tepada — har bir dizaynda bir xil
   ishlaydi. Chapda: qidiruv, bo'limlar, til, tungi rejim, bildirishnoma va profil bitta ustunda, tepadagi yo'lak yo'q;
   ustunni belgilargacha yig'ish mumkin. Tepada: hammasi bitta qatorda, chapdagi ustun yo'q. Tor oynada
   (1100 pikseldan kichik) qator sig'maydi — menyu chapda turadi; telefonda avvalgidek pastki menyu va ☰.
   Tanlov shu brauzerda saqlanadi (til va tungi rejim kabi), hisobga yozilmaydi. */

export type MenuPlace = 'left' | 'top';
export type MenuLayout = 'phone' | 'side' | 'top';
const PLACE = 'sq-menu',
  MINI = 'sq-menu-mini';
const SIDE_FROM = '(min-width: 761px)',
  TOP_FROM = '(min-width: 1100px)';

type State = { place: MenuPlace; mini: boolean; layout: MenuLayout; wide: boolean };
const START: State = { place: 'left', mini: false, layout: 'side', wide: true };
let state = START;
const listeners = new Set<() => void>();
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // brauzer xotirasi yopiq — boshlang'ich ko'rinish
  }
};
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* saqlanmasa ham shu oynada ishlaydi */
  }
}
function compute(place = state.place, mini = state.mini) {
  const wide = matchMedia(TOP_FROM).matches;
  const layout: MenuLayout = !matchMedia(SIDE_FROM).matches
    ? 'phone'
    : wide && place === 'top'
      ? 'top'
      : 'side';
  if (
    state !== START &&
    state.place === place &&
    state.mini === mini &&
    state.layout === layout &&
    state.wide === wide
  )
    return;
  state = { place, mini, layout, wide };
  listeners.forEach((f) => f());
}
const fromStore = () => compute(read(PLACE) === 'top' ? 'top' : 'left', read(MINI) === '1');
const resized = () => compute();
function subscribe(f: () => void) {
  if (!listeners.size) {
    matchMedia(SIDE_FROM).addEventListener('change', resized);
    matchMedia(TOP_FROM).addEventListener('change', resized);
    window.addEventListener('storage', fromStore);
  }
  listeners.add(f);
  if (state === START) fromStore();
  return () => {
    listeners.delete(f);
    if (listeners.size) return;
    matchMedia(SIDE_FROM).removeEventListener('change', resized);
    matchMedia(TOP_FROM).removeEventListener('change', resized);
    window.removeEventListener('storage', fromStore);
    state = START;
  };
}
export function useMenu() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => START,
  );
}
export function setMenuPlace(place: MenuPlace) {
  write(PLACE, place);
  compute(place);
}
export function setMenuMini(mini: boolean) {
  write(MINI, mini ? '1' : '0');
  compute(state.place, mini);
}
/** html[data-menu] — uslublar shu belgiga qaraydi (app/menu.css). */
export function useMenuMarks() {
  const { layout, mini } = useMenu();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.menu = layout;
    root.toggleAttribute('data-menu-mini', layout === 'side' && mini);
  }, [layout, mini]);
}

/** Chapdagi ustunni yig'ish va ochish. */
export function MenuFold() {
  const { lang } = useApp();
  const { mini } = useMenu();
  const label = mini
    ? tr(lang, 'Menyuni ochish', 'Expand the menu', 'Развернуть меню', 'menu.expand.aria')
    : tr(lang, 'Menyuni yig‘ish', 'Collapse the menu', 'Свернуть меню', 'menu.collapse.aria');
  return (
    <button
      type="button"
      className="side-fold"
      aria-label={label}
      title={label}
      aria-expanded={!mini}
      onClick={() => setMenuMini(!mini)}
    >
      {mini ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
    </button>
  );
}
/** Tepadagi qatordagi tugma: menyuni chapga qaytarish. */
export function MenuToLeft() {
  const { lang } = useApp();
  const label = tr(
    lang,
    'Menyuni chapga o‘tkazish',
    'Move the menu to the left',
    'Переместить меню влево',
    'menu.move-left.aria',
  );
  return (
    <button
      type="button"
      className="menu-move"
      aria-label={label}
      title={label}
      onClick={() => setMenuPlace('left')}
    >
      <PanelLeft size={19} />
    </button>
  );
}
export const LANGS: [Lang, string][] = [
  ['uz', 'UZ'],
  ['en', 'EN'],
  ['ru', 'RU'],
];
export function LanguageSelect() {
  const { lang, setLang } = useApp();
  return (
    <select
      aria-label={tr(lang, 'Til', 'Language', 'Язык', 'menu.language.aria')}
      className="language-switch"
      value={lang}
      onChange={(e) => setLang(e.target.value as Lang)}
    >
      {LANGS.map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
/** Chapdagi ustun pasti: tungi rejim, menyuni tepaga o'tkazish. */
export function SideTools({ children }: { children?: ReactNode }) {
  const { lang, dark, setDark } = useApp();
  const { wide } = useMenu();
  const theme = t(lang, 'theme', 'menu.dark-mode-2.aria');
  const move = tr(
    lang,
    'Menyuni tepaga o‘tkazish',
    'Move the menu to the top',
    'Переместить меню наверх',
    'menu.move-top.aria',
  );
  return (
    <div className="side-tools">
      <button
        type="button"
        className="side-tool"
        aria-label={theme}
        aria-pressed={dark}
        title={theme}
        onClick={() => setDark(!dark)}
      >
        {dark ? <Sun size={18} /> : <Moon size={18} />}
        <span>{theme}</span>
        <i className={'side-switch' + (dark ? ' on' : '')} aria-hidden="true" />
      </button>
      {wide && (
        <button
          type="button"
          className="side-tool"
          aria-label={move}
          title={move}
          onClick={() => setMenuPlace('top')}
        >
          <PanelTop size={18} />
          <span>{tr(lang, 'Menyu tepada', 'Menu on top', 'Меню сверху', 'menu.on-top.label')}</span>
          <i className="side-switch" aria-hidden="true" />
        </button>
      )}
      {children}
    </div>
  );
}

/** Kabinet → Sozlamalar → «Menyu joyi» (faqat kompyuterda: telefonda menyu doim pastda). */
export function MenuPlaceSettings() {
  const { lang } = useApp();
  const { place, wide } = useMenu();
  if (!wide) return null;
  const options: [MenuPlace, string, string][] = [
    [
      'left',
      tr(lang, 'Chapda', 'On the left', 'Слева', 'cabinet.menu-left.label'),
      tr(
        lang,
        'Bo‘limlar, qidiruv va profil chap ustunda',
        'Sections, search and profile in the left column',
        'Разделы, поиск и профиль в левой колонке',
        'cabinet.menu-left.hint',
      ),
    ],
    [
      'top',
      tr(lang, 'Tepada', 'On top', 'Сверху', 'cabinet.menu-top.label'),
      tr(
        lang,
        'Hammasi tepada bir qatorda, sahifa kengroq',
        'Everything in one row on top, the page is wider',
        'Всё в одной строке сверху, страница шире',
        'cabinet.menu-top.hint',
      ),
    ],
  ];
  return (
    <section className="panel profile-card menu-place" aria-labelledby="menu-place-title">
      <h2 id="menu-place-title">
        <PanelLeft size={20} aria-hidden="true" />{' '}
        {tr(lang, 'Menyu joyi', 'Menu position', 'Место меню', 'cabinet.menu-place.title')}
      </h2>
      <p className="muted">
        {tr(
          lang,
          'Kompyuterda menyu qayerda turishini tanlang. Istalgan payt o‘zgartirasiz.',
          'Choose where the menu sits on a computer. You can change it at any time.',
          'Выберите, где будет меню на компьютере. Изменить можно в любой момент.',
          'cabinet.menu-place.text',
        )}
      </p>
      <div className="menu-place-options" role="radiogroup" aria-labelledby="menu-place-title">
        {options.map(([id, name, hint]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={place === id}
            className={'menu-place-option' + (place === id ? ' on' : '')}
            onClick={() => setMenuPlace(id)}
          >
            <span className={'mp-art is-' + id} aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <b>{name}</b>
            <small>{hint}</small>
          </button>
        ))}
      </div>
    </section>
  );
}
