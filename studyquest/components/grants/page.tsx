'use client';
import { useMemo, useState, type ReactNode } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Globe2,
  Search,
  SlidersHorizontal,
  UserRoundCheck,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { GRANTS_API, Lost, MatchBadge, useGrantData, Wait } from './common';
import { GrantView } from './detail';
import { MatchProfile } from './profile';
import { SavedGrants } from './saved';
import { countriesText, KIND_ICON, useNames, whenText } from './names';
import { countryName } from '@/lib/countries';
import { fold } from '@/lib/search-match';
import {
  ANY,
  deadlineAt,
  FUNDS,
  GRANT_KINDS,
  LANGS,
  LEVELS,
  STUDY_FIELDS,
  type GrantCard,
  type GrantKind,
  type GrantListView,
} from '@/lib/grants';

/* 🌍 17: grantlar — #grantlar (katalog), #grantlar/<id>, #grantlar/saqlangan, #grantlar/moslik.
   Katalogni hamma ko'radi va filtrlaydi, hisob shart emas. Moslik faqat o'zi ma'lumot bergan odamga hisoblanadi —
   serverda (lib/grants.ts matchGrant). Arizani sayt yubormaydi: rasmiy sahifaga odam o'zi o'tadi. */
export function GrantsPage({ sub }: { sub: string }) {
  const { data } = useApp();
  const signed = !!data?.user;
  if (sub.startsWith('g_')) return <GrantView key={sub} id={sub} />;
  return (
    <div className="gr">
      <Head sub={sub} signed={signed} />
      {signed && sub === 'saqlangan' ? (
        <SavedGrants />
      ) : signed && sub === 'moslik' ? (
        <MatchProfile />
      ) : (
        <Catalog signed={signed} />
      )}
    </div>
  );
}
function Head({ sub, signed }: { sub: string; signed: boolean }) {
  const { L } = useNames();
  const tab = (id: string, icon: ReactNode, name: string) => (
    <a
      href={'#grantlar' + (id && '/' + id)}
      className={sub === id ? 'on' : ''}
      aria-current={sub === id ? 'page' : undefined}
    >
      {icon}
      {name}
    </a>
  );
  return (
    <header className="page-heading gr-head">
      <div>
        <h1>
          {L(
            'Grantlar va stajirovkalar',
            'Grants and internships',
            'Гранты и стажировки',
            'grants.grants-internships.title',
          )}
        </h1>
        <p>
          {L(
            'Grant, yozgi maktab, almashinuv va stajirovkalar. Har bir e’lonni odam rasmiy manbadan tekshiradi.',
            'Grants, summer schools, exchanges and internships. A person checks every listing against its official source.',
            'Гранты, летние школы, обмены и стажировки. Каждое объявление человек сверяет с официальным источником.',
            'grants.person-checks-every-listing.text',
          )}
        </p>
      </div>
      {signed && (
        <nav
          className="gr-tabs"
          aria-label={L(
            'Grantlar bo‘limi',
            'Grants section',
            'Раздел грантов',
            'grants.section.aria',
          )}
        >
          {tab(
            '',
            <Globe2 size={17} aria-hidden="true" />,
            L('Katalog', 'Catalogue', 'Каталог', 'grants.catalogue.link'),
          )}
          {tab(
            'saqlangan',
            <Bookmark size={17} aria-hidden="true" />,
            L('Saqlanganlar', 'Saved', 'Сохранённые', 'grants.saved.link'),
          )}
          {tab(
            'moslik',
            <UserRoundCheck size={17} aria-hidden="true" />,
            L('Ma’lumotlarim', 'My details', 'Мои данные', 'grants.my-details.link'),
          )}
        </nav>
      )}
    </header>
  );
}

/* ---------- 🔎 katalog ---------- */
type Filters = {
  q: string;
  kind: GrantKind | '';
  country: string;
  field: string;
  level: string;
  fund: string;
  lang: string;
  soon: boolean;
  fit: boolean;
};
const NONE: Filters = {
  q: '',
  kind: '',
  country: '',
  field: '',
  level: '',
  fund: '',
  lang: '',
  soon: false,
  fit: false,
};
// imkoniyatni ochib, orqaga qaytganda filtr joyida tursin (sahifa yangilanguncha)
let kept = NONE;
const PAGE = 24;
const MONTH = 30 * 86400_000;
const covers = (list: string[], v: string) => !v || list.includes(v) || list.includes(ANY);

function Catalog({ signed }: { signed: boolean }) {
  const { lang } = useApp();
  const { L, N } = useNames();
  const { data, error, load } = useGrantData<GrantListView>(GRANTS_API);
  const [f, setF] = useState(kept);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const set = (x: Partial<Filters>) => {
    kept = { ...f, ...x };
    setF(kept);
    setShown(PAGE);
  };
  const [now] = useState(() => Date.now());
  const list = useMemo(() => data?.list || [], [data]);
  const words = fold(f.q).split(' ').filter(Boolean);
  const texts = useMemo(
    () =>
      new Map(
        list.map((g) => [
          g.id,
          fold(
            [
              g.title,
              g.org,
              ...g.countries.flatMap((c) => [
                countryName(c, 'uz'),
                countryName(c, 'en'),
                countryName(c, 'ru'),
              ]),
            ].join(' '),
          ),
        ]),
      ),
    [list],
  );
  const rows = list.filter((g) => {
    const at = deadlineAt(g.deadline);
    return (
      (!f.kind || g.kind === f.kind) &&
      (!f.country || g.countries.includes(f.country)) &&
      covers(g.fields, f.field) &&
      covers(g.levels, f.level) &&
      (!f.fund || g.fund === f.fund) &&
      (!f.lang || (g.langs as string[]).includes(f.lang)) &&
      (!f.soon || (at !== null && at - now <= MONTH)) &&
      (!f.fit || g.match?.state === 'ok') &&
      words.every((w) => texts.get(g.id)!.includes(w))
    );
  });
  // faqat katalogda bor davlat va tillar tanlanadi
  const countries = [...new Set(list.flatMap((g) => g.countries))].sort((a, b) =>
    countryName(a, lang).localeCompare(countryName(b, lang)),
  );
  const langs = LANGS.filter((l) => list.some((g) => g.langs.includes(l)));
  const more = [f.country, f.field, f.level, f.fund, f.lang, f.soon, f.fit].filter(Boolean).length;
  const any = more > 0 || !!f.kind || !!f.q;
  if (!data) return error ? <Lost retry={() => void load()} /> : <Wait />;
  if (!list.length)
    return (
      <section className="panel gr-empty">
        <Globe2 size={30} aria-hidden="true" />
        <h2>
          {L(
            'Hozircha ochiq imkoniyat yo‘q',
            'No open opportunities yet',
            'Пока нет открытых возможностей',
            'grants.no-open-opportunities.title',
          )}
        </h2>
        <p>
          {L(
            'Rasmiy manbasi tekshirilgan imkoniyatlar shu yerda chiqadi.',
            'Opportunities appear here once their official source has been checked.',
            'Возможности появятся здесь после проверки официального источника.',
            'grants.appear-once-checked.text',
          )}
        </p>
      </section>
    );
  const pick = (
    key: 'country' | 'field' | 'level' | 'fund' | 'lang',
    label: string,
    options: [string, string][],
  ) => (
    <label className="ad-field">
      {label}
      <select value={f[key]} onChange={(e) => set({ [key]: e.target.value })}>
        <option value="">{L('Hammasi', 'All', 'Все', 'grants.all.option')}</option>
        {options.map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {signed && !data.profile && (
        <p className="gr-invite">
          <UserRoundCheck size={20} aria-hidden="true" />
          <span>
            {L(
              'Sizga qaysi biri mosligini ko‘rish uchun to‘rtta savolga javob bering. Bu ixtiyoriy.',
              'Answer four questions to see which ones suit you. This is optional.',
              'Ответьте на четыре вопроса, чтобы увидеть подходящие. Это необязательно.',
              'grants.answer-four-questions.text',
            )}
          </span>
          <a href="#grantlar/moslik">
            {L('Javob berish', 'Answer', 'Ответить', 'grants.answer.link')}
          </a>
        </p>
      )}
      <section
        className="gr-filter"
        aria-label={L('Filtr', 'Filters', 'Фильтр', 'grants.filters.aria')}
      >
        <div className="gr-find">
          <label className="gr-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={f.q}
              maxLength={80}
              aria-label={L(
                'Grant qidirish',
                'Search grants',
                'Поиск грантов',
                'grants.search-grants.aria',
              )}
              placeholder={L(
                'Nomi, tashkilot yoki davlat',
                'Name, organisation or country',
                'Название, организация или страна',
                'grants.name-organisation-country.placeholder',
              )}
              onChange={(e) => set({ q: e.target.value })}
            />
          </label>
          <Button
            type="button"
            variant="outline"
            className="gr-more"
            aria-expanded={open}
            aria-controls="gr-fields"
            onClick={() => setOpen(!open)}
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
            {L('Filtr', 'Filters', 'Фильтр', 'grants.filters.button')}
            {more > 0 && <b className="gr-count">{more}</b>}
          </Button>
        </div>
        <div
          className="fn-seg"
          role="group"
          aria-label={L('Turi', 'Type', 'Тип', 'grants.type.aria')}
        >
          {(['', ...GRANT_KINDS] as const).map((k) => (
            <button
              key={k || 'all'}
              type="button"
              className={f.kind === k ? 'on' : ''}
              aria-pressed={f.kind === k}
              onClick={() => set({ kind: k })}
            >
              {k ? N.kind[k] : L('Hammasi', 'All', 'Все', 'grants.all.button')}
            </button>
          ))}
        </div>
        {open && (
          <div className="gr-fields" id="gr-fields">
            {pick(
              'country',
              L('Davlat', 'Country', 'Страна', 'grants.country.label'),
              countries.map((c) => [c, countryName(c, lang)]),
            )}
            {pick(
              'field',
              L('Yo‘nalish', 'Field', 'Направление', 'grants.field.label'),
              STUDY_FIELDS.map((x) => [x, N.field[x]]),
            )}
            {pick(
              'level',
              L(
                'Hozirgi bosqichingiz',
                'Your current stage',
                'Ваш уровень сейчас',
                'grants.current-stage.label',
              ),
              LEVELS.map((x) => [x, N.level[x]]),
            )}
            {pick(
              'fund',
              L('Mablag‘', 'Funding', 'Финансирование', 'grants.funding.label'),
              FUNDS.map((x) => [x, N.fund[x]]),
            )}
            {pick(
              'lang',
              L('Til talabi', 'Language needed', 'Нужен язык', 'grants.language-needed.label'),
              langs.map((x) => [x, N.lang[x]]),
            )}
            <div className="gr-checks">
              <label className="fn-check">
                <input
                  type="checkbox"
                  checked={f.soon}
                  onChange={(e) => set({ soon: e.target.checked })}
                />
                <span>
                  {L(
                    '30 kun ichida yopiladi',
                    'Closes within 30 days',
                    'Закрывается за 30 дней',
                    'grants.closes-within-30.label',
                  )}
                </span>
              </label>
              {data.profile && (
                <label className="fn-check">
                  <input
                    type="checkbox"
                    checked={f.fit}
                    onChange={(e) => set({ fit: e.target.checked })}
                  />
                  <span>
                    {L(
                      'Faqat menga moslari',
                      'Only those that fit me',
                      'Только подходящие мне',
                      'grants.only-fit-me.label',
                    )}
                  </span>
                </label>
              )}
            </div>
          </div>
        )}
        <p className="gr-found" role="status">
          {L(
            '{n} ta imkoniyat',
            'Opportunities: {n}',
            'Возможностей: {n}',
            'grants.opportunities.text',
            { n: rows.length },
          )}
          {any && (
            <button type="button" onClick={() => set(NONE)}>
              {L(
                'Filtrni tozalash',
                'Clear filters',
                'Сбросить фильтр',
                'grants.clear-filters.button',
              )}
            </button>
          )}
        </p>
      </section>
      {rows.length ? (
        <ul className="gr-list">
          {rows.slice(0, shown).map((g) => (
            <Card key={g.id} g={g} now={now} />
          ))}
        </ul>
      ) : (
        <p className="fn-empty">
          {L(
            'Bu filtr bo‘yicha imkoniyat topilmadi.',
            'Nothing matches these filters.',
            'По этому фильтру ничего не найдено.',
            'grants.nothing-matches.empty',
          )}
        </p>
      )}
      {rows.length > shown && (
        <Button variant="outline" className="gr-next" onClick={() => setShown(shown + PAGE)}>
          {L('Yana ko‘rsatish', 'Show more', 'Показать ещё', 'grants.show-more.button')}
        </Button>
      )}
    </>
  );
}

function Card({ g, now }: { g: GrantCard; now: number }) {
  const { lang } = useApp();
  const { L, N } = useNames();
  const Icon = KIND_ICON[g.kind];
  const w = whenText(g.deadline, lang, now);
  return (
    <li>
      <a className="gr-card" data-kind={g.kind} href={'#grantlar/' + g.id}>
        <span className="gr-kind">
          <Icon size={16} aria-hidden="true" />
          {N.kind[g.kind]}
          {g.saved && (
            <BookmarkCheck
              size={17}
              aria-label={L('Saqlangan', 'Saved', 'Сохранено', 'grants.saved.aria')}
            />
          )}
        </span>
        <b>{g.title}</b>
        <span className="gr-org">
          {g.org} · {countriesText(g.countries, lang, L, 2)}
        </span>
        <span className="gr-fund">{N.fund[g.fund]}</span>
        <span className={'gr-when' + (w.days !== null && w.days <= 7 ? ' is-soon' : '')}>
          <b>{w.main}</b>
          {w.left && <small>{w.left}</small>}
        </span>
        {g.match && (
          <MatchBadge
            state={g.match.state}
            note={L(
              '{ok} / {must} talab',
              '{ok} of {must} met',
              'требований: {ok} из {must}',
              'grants.requirements-met.text',
              {
                ok: g.match.ok,
                must: g.match.must,
              },
            )}
          />
        )}
      </a>
    </li>
  );
}
