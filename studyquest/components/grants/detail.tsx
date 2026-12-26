'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  ExternalLink,
  Info,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Confirm } from '../admin/kit';
import {
  GRANTS_API,
  Lost,
  MatchBadge,
  STATE_ICON,
  useGrantData,
  useGrantPost,
  Wait,
} from './common';
import {
  countriesText,
  docName,
  fundText,
  gpaText,
  KIND_ICON,
  langNeedText,
  someText,
  useNames,
  whenText,
  type L,
  type Names,
} from './names';
import { dateText } from '@/lib/points';
import { tashDay } from '@/lib/commerce/time';
import { isPlayApp } from '@/lib/play-app';
import type { RequestError } from '@/lib/outcome';
import {
  docId,
  openReminders,
  remindTime,
  siteOf,
  TESTS,
  type GrantData,
  type GrantPage,
  type GrantSave,
  type MatchItem,
} from '@/lib/grants';

/* 🌍 17: bitta imkoniyat — #grantlar/<id>. Tepada muddat va rasmiy manba, keyin shartlar, moslik (bandma-band) va
   saqlagan odamning shaxsiy rejasi: hujjatlar ro'yxati, eslatma, qoralama. Arizani sayt yubormaydi. */
export function GrantView({ id }: { id: string }) {
  const { data: app, toast } = useApp();
  const { L } = useNames();
  const url = GRANTS_API + '?id=' + encodeURIComponent(id);
  const { data, set, error, load } = useGrantData<GrantPage>(url);
  const post = useGrantPost();
  const [busy, setBusy] = useState(false);
  const latest = useRef<GrantPage | null>(null);
  useEffect(() => void (latest.current = data), [data]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  /** Amallar navbat bilan ketadi: tez-tez belgilashda ham har biri oxirgi holatdan boshlanadi. Boshqa oynada o'zgargan
      bo'lsa — yangisi yuklanadi. */
  const act: Act = (body, ok = '') => {
    const go = async () => {
      if (!latest.current) return null;
      setBusy(true);
      try {
        const r = await post<GrantPage & { gone?: true }>({
          ...(typeof body === 'function' ? body(latest.current) : body),
          id,
        });
        if (r.gone) {
          window.location.hash = '#grantlar/saqlangan';
          return null;
        }
        latest.current = r;
        set(r);
        if (ok) toast(ok);
        return r;
      } catch (e) {
        toast((e as Error).message);
        const { code, status } = e as RequestError;
        if (code === 'STALE' || status === 404 || status === 409) await load();
        return null;
      } finally {
        setBusy(false);
      }
    };
    const next = queue.current.then(go);
    queue.current = next;
    return next;
  };
  return (
    <div className="gr gr-one">
      <a className="cb-back" href="#grantlar">
        <ArrowLeft size={16} aria-hidden="true" />{' '}
        {L(
          'Hamma imkoniyatlar',
          'All opportunities',
          'Все возможности',
          'grants.all-opportunities.link',
        )}
      </a>
      {data ? (
        <One key={id} p={data} signed={!!app?.user} busy={busy} act={act} />
      ) : error ? (
        <Lost
          text={
            error.status === 404
              ? L(
                  'Bu imkoniyat saytda yo‘q',
                  'This opportunity is not on the site',
                  'Этой возможности нет на сайте',
                  'grants.not-on-site.text',
                )
              : undefined
          }
          retry={() => void load()}
        />
      ) : (
        <Wait />
      )}
    </div>
  );
}
type Act = (body: object | ((p: GrantPage) => object), ok?: string) => Promise<GrantPage | null>;

function One({ p, signed, busy, act }: { p: GrantPage; signed: boolean; busy: boolean; act: Act }) {
  const { lang } = useApp();
  const { L, N } = useNames();
  const g = p.data,
    me = p.me,
    save = me?.save;
  const [now] = useState(() => Date.now());
  const w = whenText(g.deadline, lang, now);
  const Icon = KIND_ICON[g.kind];
  const anyField = L('Hamma yo‘nalish', 'Any field', 'Любое направление', 'grants.any-field.text');
  const anyLevel = L('Hamma bosqich', 'Any stage', 'Любой уровень', 'grants.any-stage.text');
  const facts: [string, string][] = [
    [L('Tashkilot', 'Organisation', 'Организация', 'grants.organisation.text'), g.org],
    [
      L('Davlat', 'Country', 'Страна', 'grants.country.text'),
      countriesText(g.countries, lang, L, 40),
    ],
    [
      L('Yo‘nalish', 'Field', 'Направление', 'grants.field.text'),
      someText(g.fields, N.field, anyField),
    ],
    [
      L('Kimlar uchun', 'Who can apply', 'Для кого', 'grants.who-can-apply.text'),
      someText(g.levels, N.level, anyLevel),
    ],
    [L('Til', 'Language', 'Язык', 'grants.language.text'), langText(g, N, L)],
    [
      L('O‘rtacha baho (GPA)', 'Grade average (GPA)', 'Средний балл (GPA)', 'grants.gpa.text'),
      gpaNeedText(g, L),
    ],
    [L('Mablag‘', 'Funding', 'Финансирование', 'grants.funding.text'), fundText(N, g)],
  ];
  const about = g.about[lang] || g.about.uz || g.about.en || g.about.ru;
  return (
    <>
      <article className="gr-top panel" data-kind={g.kind}>
        <span className="gr-kind">
          <Icon size={16} aria-hidden="true" />
          {N.kind[g.kind]}
        </span>
        <h1>{g.title}</h1>
        {about && <p className="gr-about">{about}</p>}
        <div className="gr-due">
          <CalendarClock size={26} aria-hidden="true" />
          <div>
            <small>{L('Ariza muddati', 'Deadline', 'Срок подачи', 'grants.deadline.text')}</small>
            <b>{w.main}</b>
            {w.left && (
              <em className={w.days !== null && w.days <= 7 ? 'is-soon' : ''}>{w.left}</em>
            )}
            {w.more.map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
        </div>
        {p.place !== 'live' && <Closed place={p.place} />}
        <div className="gr-acts">
          <Button asChild>
            <a href={g.url} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={17} aria-hidden="true" />
              {L(
                'Rasmiy sahifani ochish',
                'Open the official page',
                'Открыть официальную страницу',
                'grants.open-official-page.link',
              )}
            </a>
          </Button>
          {signed && !save && p.place === 'live' && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void act(
                  { op: 'save' },
                  L('Saqlandi', 'Saved', 'Сохранено', 'grants.saved.message'),
                )
              }
            >
              <Bookmark size={17} aria-hidden="true" />
              {L('Saqlash', 'Save', 'Сохранить', 'grants.save.button')}
            </Button>
          )}
          {save && (
            <span className="gr-kept">
              <BookmarkCheck size={18} aria-hidden="true" />
              {L('Saqlangan', 'Saved', 'Сохранено', 'grants.saved.text')}
            </span>
          )}
        </div>
        <p className="gr-source">
          <ShieldCheck size={17} aria-hidden="true" />
          {L(
            'Rasmiy manba: {site}. Oxirgi tekshiruv: {day}.',
            'Official source: {site}. Last checked: {day}.',
            'Официальный источник: {site}. Последняя проверка: {day}.',
            'grants.official-source-checked.text',
            { site: siteOf(g.url), day: dateText(p.checkedAt, lang) },
          )}
        </p>
      </article>

      {!!me?.changed.length && (
        <div className="gr-changed" role="status">
          <Info size={20} aria-hidden="true" />
          <span>
            {L(
              'Saqlaganingizdan beri o‘zgargan: {what}.',
              'Changed since you saved it: {what}.',
              'Изменилось после сохранения: {what}.',
              'grants.changed-since-saved.text',
              { what: me.changed.map((c) => N.change[c]).join(', ') },
            )}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => void act({ op: 'seen' })}
          >
            {L('Ko‘rdim', 'Got it', 'Понятно', 'grants.got-it.button')}
          </Button>
        </div>
      )}

      <div className="gr-cols">
        <div className="gr-main">
          <section className="panel">
            <h2>{L('Shartlar', 'Conditions', 'Условия', 'grants.conditions.title')}</h2>
            <dl className="gr-facts">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {!save && g.docs.length > 0 && (
              <>
                <h3>
                  {L(
                    'Kerakli hujjatlar',
                    'Documents needed',
                    'Нужные документы',
                    'grants.documents-needed.title',
                  )}
                </h3>
                <ul className="gr-plain">
                  {g.docs.map((d) => (
                    <li key={docId(d)}>{docName(N, d)}</li>
                  ))}
                </ul>
              </>
            )}
            {!g.docs.length && !save && <NoDocs />}
          </section>
          <Fit p={p} signed={signed} busy={busy} act={act} />
        </div>
        <div className="gr-side">
          {save && me ? (
            <Plan g={g} place={p.place} save={save} busy={busy} act={act} now={now} />
          ) : (
            <section className="panel gr-join">
              <h2>
                {L(
                  'Tayyorgarlikni rejalang',
                  'Plan your application',
                  'Спланируйте подготовку',
                  'grants.plan-application.title',
                )}
              </h2>
              <p>
                {signed
                  ? L(
                      'Saqlasangiz, hujjatlar ro‘yxati, eslatma va qoralama shu yerda ochiladi.',
                      'Save it to get a document list, reminders and a draft here.',
                      'Сохраните, и здесь появятся список документов, напоминания и черновик.',
                      'grants.save-get-document-list.text',
                    )
                  : L(
                      'Hisobingizga kirsangiz, imkoniyatni saqlaysiz, hujjatlarni belgilaysiz va eslatma qo‘yasiz.',
                      'Sign in to save it, tick off documents and set reminders.',
                      'Войдите, чтобы сохранить, отмечать документы и ставить напоминания.',
                      'grants.sign-in-save.text',
                    )}
              </p>
              {!signed && (
                <Button asChild variant="outline">
                  <a href="#profile">
                    {L(
                      'Kirish yoki ro‘yxatdan o‘tish',
                      'Sign in or sign up',
                      'Войти или зарегистрироваться',
                      'grants.sign-in.link',
                    )}
                  </a>
                </Button>
              )}
            </section>
          )}
          <Advice />
        </div>
      </div>
    </>
  );
}
const NoDocs = () => {
  const { L } = useNames();
  return (
    <p className="muted">
      {L(
        'Hujjatlar ro‘yxati manbadan hali kiritilmagan. Rasmiy sahifadan ko‘ring.',
        'The document list is not entered yet. See the official page.',
        'Список документов ещё не внесён. Смотрите официальную страницу.',
        'grants.document-list-not-entered.text',
      )}
    </p>
  );
};
const langText = (g: GrantData, N: Names, L: L) =>
  g.langNeed === 'none'
    ? L(
        'Til talabi yo‘q',
        'No language requirement',
        'Требований к языку нет',
        'grants.no-language-requirement.text',
      )
    : g.langNeed === 'unknown'
      ? L(
          'Manbada yozilmagan',
          'Not stated in the source',
          'В источнике не указано',
          'grants.not-stated.text',
        )
      : g.langs
          .map(
            (x) =>
              langNeedText(N, L, x) +
              (x.must
                ? ''
                : ' ' +
                  L(
                    '(afzal, shart emas)',
                    '(preferred, not required)',
                    '(желательно, необязательно)',
                    'grants.preferred.text',
                  )),
          )
          .join('; ');
const gpaNeedText = (g: GrantData, L: L) =>
  g.gpaNeed === 'none'
    ? L(
        'GPA talabi yo‘q',
        'No GPA requirement',
        'Требований к GPA нет',
        'grants.no-gpa-requirement.text',
      )
    : g.gpa
      ? L('Kamida {gpa}', 'At least {gpa}', 'Не ниже {gpa}', 'grants.at-least.text', {
          gpa: gpaText(g.gpa.min, g.gpa.scale),
        }) +
        (g.gpa.scale
          ? ''
          : ' ' +
            L(
              '(shkalasi yozilmagan)',
              '(scale not stated)',
              '(шкала не указана)',
              'grants.scale-not-stated.text',
            ))
      : L(
          'Manbada yozilmagan',
          'Not stated in the source',
          'В источнике не указано',
          'grants.not-stated.text',
        );

function Closed({ place }: { place: GrantPage['place'] }) {
  const { L } = useNames();
  return (
    <p className="gr-closed" role="status">
      <Info size={19} aria-hidden="true" />
      {place === 'archive'
        ? L(
            'Qabul tugagan. Yangi qabul e’lon qilinsa, u alohida tekshirilib qo‘shiladi.',
            'Applications are closed. A new round will be added once it is announced and checked.',
            'Приём закрыт. Новый набор добавим, когда его объявят и мы его проверим.',
            'grants.applications-closed.text',
          )
        : place === 'recheck'
          ? L(
              'Manba qayta tekshirilmoqda. Muddat va shartlarni rasmiy sahifadan aniqlang.',
              'The source is being rechecked. Confirm the deadline and conditions on the official page.',
              'Источник перепроверяется. Уточните срок и условия на официальной странице.',
              'grants.source-being-rechecked.text',
            )
          : L(
              'Bu e’lon katalogdan olingan. Faqat saqlaganlar ko‘radi. Rasmiy sahifadan tekshiring.',
              'This listing was removed from the catalogue. Only people who saved it see it. Check the official page.',
              'Объявление снято с каталога. Его видят только сохранившие. Проверьте официальную страницу.',
              'grants.listing-removed.text',
            )}
    </p>
  );
}

/* ---------- 🧭 moslik ---------- */
function Fit({ p, signed, busy, act }: { p: GrantPage; signed: boolean; busy: boolean; act: Act }) {
  const { L } = useNames();
  const m = p.me?.match;
  if (!m)
    return (
      <section className="panel gr-fit">
        <h2>
          {L('Sizga mosmi?', 'Does it fit you?', 'Подходит ли вам?', 'grants.does-it-fit.title')}
        </h2>
        <p>
          {L(
            'Bosqich, yo‘nalish, GPA va til darajangizni yozsangiz, har bir talab alohida solishtiriladi.',
            'Enter your stage, field, GPA and language level, and each requirement is compared separately.',
            'Укажите уровень, направление, GPA и язык — каждое требование сравним отдельно.',
            'grants.enter-stage-field.text',
          )}
        </p>
        <Button asChild variant="outline">
          <a href={signed ? '#grantlar/moslik' : '#profile'}>
            {signed
              ? L(
                  'Ma’lumotlarimni yozish',
                  'Enter my details',
                  'Указать мои данные',
                  'grants.enter-my-details.link',
                )
              : L(
                  'Kirish yoki ro‘yxatdan o‘tish',
                  'Sign in or sign up',
                  'Войти или зарегистрироваться',
                  'grants.sign-in.link',
                )}
          </a>
        </Button>
        {p.data.rules.length > 0 && (
          <>
            <h3>
              {L(
                'Boshqa shartlar',
                'Other conditions',
                'Другие условия',
                'grants.other-conditions.title',
              )}
            </h3>
            <ul className="gr-plain">
              {p.data.rules.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </>
        )}
      </section>
    );
  return (
    <section className="panel gr-fit" data-testid="grant-match">
      <header>
        <h2>
          {L('Sizga mosmi?', 'Does it fit you?', 'Подходит ли вам?', 'grants.does-it-fit.title')}
        </h2>
        <MatchBadge state={m.state} />
      </header>
      {m.items.length ? (
        <ul className="gr-items">
          {m.items.map((x, i) => (
            <Item
              key={x.on === 'rule' ? x.id : x.on + i}
              x={x}
              busy={busy}
              act={act}
              open={p.place === 'live' || !!p.me?.save}
            />
          ))}
        </ul>
      ) : (
        <p>
          {L(
            'Manbada majburiy talab yozilmagan.',
            'The source lists no mandatory requirements.',
            'В источнике нет обязательных требований.',
            'grants.no-mandatory-requirements.text',
          )}
        </p>
      )}
      <p className="gr-sum">
        {m.must > 0 && (
          <b>
            {L(
              'Majburiy {must} ta talabdan {ok} tasi mos.',
              '{ok} of {must} mandatory requirements met.',
              'Выполнено обязательных требований: {ok} из {must}.',
              'grants.mandatory-met.text',
              { must: m.must, ok: m.ok },
            )}
          </b>
        )}{' '}
        {L(
          'Bu grant yutish ehtimoli emas: qarorni tashkilot qabul qiladi.',
          'This is not your chance of winning: the organisation decides.',
          'Это не вероятность победы: решение принимает организация.',
          'grants.not-chance-winning.text',
        )}
      </p>
      <a className="gr-link" href="#grantlar/moslik">
        {L(
          'Ma’lumotlarimni o‘zgartirish',
          'Change my details',
          'Изменить мои данные',
          'grants.change-my-details.link',
        )}
      </a>
    </section>
  );
}
function Item({ x, busy, act, open }: { x: MatchItem; busy: boolean; act: Act; open: boolean }) {
  const { L, N } = useNames();
  const Icon = STATE_ICON[x.state];
  const { title, note } = itemText(x, N, L);
  return (
    <li className={'is-' + x.state}>
      <Icon size={20} aria-hidden="true" />
      <div>
        <b>
          {title}
          {!x.must && (
            <small>
              {' '}
              {L('(shart emas)', '(not required)', '(необязательно)', 'grants.not-required.text')}
            </small>
          )}
        </b>
        <span>{note}</span>
        {x.on === 'rule' && open && (
          <span className="gr-yes" role="group" aria-label={x.text}>
            {(
              [
                [true, L('Ha, mos', 'Yes', 'Да', 'grants.yes.button')],
                [false, L('Yo‘q', 'No', 'Нет', 'grants.no.button')],
              ] as const
            ).map(([yes, name]) => {
              const on = x.state === (yes ? 'ok' : 'no');
              return (
                <button
                  key={name}
                  type="button"
                  className={on ? 'on' : ''}
                  aria-pressed={on}
                  disabled={busy}
                  onClick={() => void act({ op: 'answer', rule: x.id, yes: on ? null : yes })}
                >
                  {name}
                </button>
              );
            })}
          </span>
        )}
      </div>
    </li>
  );
}
function itemText(x: MatchItem, N: Names, L: L): { title: string; note: string } {
  const yours = (v: string) =>
    L('Sizda: {value}.', 'You: {value}.', 'У вас: {value}.', 'grants.yours.text', { value: v });
  const need = (v: string) =>
    L('Kerak: {value}.', 'Needed: {value}.', 'Нужно: {value}.', 'grants.needed.text', { value: v });
  switch (x.on) {
    case 'level':
    case 'field': {
      const names: Record<string, string> = x.on === 'level' ? N.level : N.field;
      const list = (v: string[]) => v.map((k) => names[k] || k).join(', ');
      return {
        title:
          x.on === 'level'
            ? L('Bosqich', 'Stage', 'Уровень', 'grants.stage.text')
            : L('Yo‘nalish', 'Field', 'Направление', 'grants.field.text'),
        note:
          x.why === 'fits'
            ? yours(list(x.have))
            : x.why === 'empty'
              ? need(list(x.need)) +
                ' ' +
                L(
                  'Siz hali yozmagansiz.',
                  'You have not entered yours.',
                  'Вы ещё не указали.',
                  'grants.have-not-entered.text',
                )
              : need(list(x.need)) + ' ' + yours(list(x.have)),
      };
    }
    case 'gpa': {
      const n = x.need ? need(gpaText(x.need.min, x.need.scale)) : '',
        h = x.have ? yours(gpaText(x.have.value, x.have.scale)) : '';
      const why =
        x.why === 'source'
          ? L(
              'Manbada GPA talabi aniq yozilmagan. Rasmiy sahifadan so‘rang.',
              'The source does not state the GPA requirement. Ask the organisation.',
              'Требование к GPA в источнике не указано. Уточните у организации.',
              'grants.gpa-not-in-source.text',
            )
          : x.why === 'empty'
            ? L(
                'Siz hali yozmagansiz.',
                'You have not entered yours.',
                'Вы ещё не указали.',
                'grants.have-not-entered.text',
              )
            : x.why === 'scale-source'
              ? L(
                  'Manbada shkala yozilmagan, shuning uchun solishtirilmaydi.',
                  'The source does not name the scale, so it cannot be compared.',
                  'Шкала в источнике не указана, поэтому сравнить нельзя.',
                  'grants.scale-not-in-source.text',
                )
              : x.why === 'scale-me'
                ? L(
                    'Bahongiz qaysi shkalada ekanini yozmagansiz.',
                    'You have not said which scale your grade uses.',
                    'Вы не указали, по какой шкале ваша оценка.',
                    'grants.which-scale-yours.text',
                  )
                : x.why === 'scales'
                  ? L(
                      'Shkalalar har xil. Aylantirish qoidasini tashkilotdan so‘rang.',
                      'The scales differ. Ask the organisation how to convert.',
                      'Шкалы разные. Узнайте у организации правила пересчёта.',
                      'grants.scales-differ.text',
                    )
                  : '';
      return {
        title: L(
          'O‘rtacha baho (GPA)',
          'Grade average (GPA)',
          'Средний балл (GPA)',
          'grants.gpa.text',
        ),
        note: [n, h, why].filter(Boolean).join(' '),
      };
    }
    case 'lang': {
      const have =
        x.have &&
        [
          x.have.level,
          x.have.test && x.have.score !== null
            ? TESTS[x.have.test].name + ' ' + String(x.have.score).replace('.', ',')
            : '',
        ]
          .filter(Boolean)
          .join(', ');
      const why =
        x.why === 'source'
          ? L(
              'Kerakli daraja manbada yozilmagan.',
              'The source does not state the level needed.',
              'Нужный уровень в источнике не указан.',
              'grants.level-not-in-source.text',
            )
          : x.why === 'empty'
            ? L(
                'Siz hali yozmagansiz.',
                'You have not entered yours.',
                'Вы ещё не указали.',
                'grants.have-not-entered.text',
              )
            : x.why === 'test'
              ? L(
                  'Boshqa test natijasi kerak. Biri ikkinchisiga aylantirilmaydi.',
                  'A different test is needed. Results are not converted.',
                  'Нужен другой тест. Результаты не пересчитываются.',
                  'grants.different-test-needed.text',
                )
              : '';
      return {
        title: x.need
          ? langNeedText(N, L, x.need)
          : L(
              'Til talabi',
              'Language requirement',
              'Требование к языку',
              'grants.language-requirement.text',
            ),
        note: [have ? yours(have) : '', why].filter(Boolean).join(' '),
      };
    }
    case 'rule':
      return {
        title: x.text,
        note:
          x.state === 'missing'
            ? L(
                'Buni sayt tekshira olmaydi. O‘zingiz javob bering.',
                'The site cannot check this. Answer it yourself.',
                'Сайт не может это проверить. Ответьте сами.',
                'grants.site-cannot-check.text',
              )
            : L(
                'O‘zingiz belgiladingiz.',
                'You marked this yourself.',
                'Вы отметили это сами.',
                'grants.marked-yourself.text',
              ),
      };
  }
}

/* ---------- 🗒 mening rejam ---------- */
/** Belgi darhol o'zgaradi, serverga orqasidan yoziladi. Yozilmasa — eski holatiga qaytadi (sababi xabarda chiqadi). */
function Tick({ on, save }: { on: boolean; save: (on: boolean) => Promise<unknown> }) {
  const [wish, setWish] = useState<boolean | null>(null);
  const turn = useRef(0);
  return (
    <input
      type="checkbox"
      checked={wish ?? on}
      onChange={(e) => {
        const mine = ++turn.current;
        setWish(e.target.checked);
        void save(e.target.checked).finally(() => mine === turn.current && setWish(null));
      }}
    />
  );
}
const newId = () => Math.random().toString(36).slice(2, 10).padEnd(6, '0');
function Plan({
  g,
  place,
  save,
  busy,
  act,
  now,
}: {
  g: GrantData;
  place: GrantPage['place'];
  save: GrantSave;
  busy: boolean;
  act: Act;
  now: number;
}) {
  const { lang } = useApp();
  const { L, N } = useNames();
  const [draft, setDraft] = useState(save.draft);
  const [title, setTitle] = useState('');
  const [sure, setSure] = useState(false);
  const dirty = draft.trim() !== save.draft;
  // yozilayotgan qoralama sahifadan chiqishda yo'qolmasin
  useEffect(() => {
    if (!dirty) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [dirty]);
  // boshqa oynada saqlangan matn: bu yerda yozilgani bo'lmasa — o'rniga qo'yiladi, bo'lsa — yonida ko'rsatiladi
  const [other, setOther] = useState('');
  const last = useRef(save.draft);
  useEffect(() => {
    if (save.draft === last.current) return;
    if (draft.trim() === last.current) setDraft(save.draft);
    else if (draft.trim() !== save.draft) setOther(save.draft);
    last.current = save.draft;
  }, [save.draft, draft]);
  // belgilash ham, qoralama ham bitta yozuvda: yozilgani har safar birga saqlanadi
  const put = (x: (s: GrantSave) => Partial<GrantSave> = () => ({}), ok = '') =>
    act((p) => {
      const s = p.me!.save!;
      return { op: 'plan', v: s.v, have: s.have, own: s.own, draft, sentOn: s.sentOn, ...x(s) };
    }, ok);
  const saved = L('Saqlandi', 'Saved', 'Сохранено', 'grants.saved.message');
  const keys = g.docs.map(docId);
  const all = keys.length + save.own.length,
    done = keys.filter((k) => save.have.includes(k)).length + save.own.filter((x) => x.done).length;
  const head = useId();
  return (
    <>
      <section className="panel gr-plan" aria-labelledby={head} data-testid="grant-plan">
        <header>
          <h2 id={head}>
            {L('Hujjatlarim', 'My documents', 'Мои документы', 'grants.my-documents.title')}
          </h2>
          {all > 0 && (
            <b className="gr-n">
              {done}/{all}
            </b>
          )}
        </header>
        {!keys.length && <NoDocs />}
        <ul className="gr-docs">
          {g.docs.map((d) => {
            const k = docId(d);
            return (
              <li key={k}>
                <label>
                  <Tick
                    on={save.have.includes(k)}
                    save={(on) =>
                      put((s) => ({
                        have: [...s.have.filter((x) => x !== k), ...(on ? [k] : [])],
                      }))
                    }
                  />
                  <span>{docName(N, d)}</span>
                </label>
              </li>
            );
          })}
          {save.own.map((d) => (
            <li key={d.id}>
              <label>
                <Tick
                  on={d.done}
                  save={(done) =>
                    put((s) => ({ own: s.own.map((x) => (x.id === d.id ? { ...x, done } : x)) }))
                  }
                />
                <span>
                  {d.title}{' '}
                  <small>
                    {L(
                      'o‘zim qo‘shganman',
                      'added by me',
                      'добавлено мной',
                      'grants.added-by-me.text',
                    )}
                  </small>
                </span>
              </label>
              <button
                type="button"
                className="gr-x"
                disabled={busy}
                aria-label={L(
                  'Ro‘yxatdan olish: {title}',
                  'Remove: {title}',
                  'Убрать: {title}',
                  'grants.remove.aria',
                  { title: d.title },
                )}
                onClick={() => void put((s) => ({ own: s.own.filter((x) => x.id !== d.id) }))}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="gr-add"
          onSubmit={(e) => {
            e.preventDefault();
            const t = title.trim();
            if (t.length < 2) return;
            void put((s) => ({ own: [...s.own, { id: newId(), title: t, done: false }] })).then(
              (r) => r && setTitle(''),
            );
          }}
        >
          <input
            value={title}
            maxLength={120}
            aria-label={L(
              'Yana hujjat qo‘shish',
              'Add another document',
              'Добавить документ',
              'grants.add-document.aria',
            )}
            placeholder={L(
              'Yana hujjat',
              'Another document',
              'Ещё документ',
              'grants.another-document.placeholder',
            )}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Button size="sm" variant="outline" disabled={busy || title.trim().length < 2}>
            <Plus size={16} aria-hidden="true" />
            {L('Qo‘shish', 'Add', 'Добавить', 'grants.add.button')}
          </Button>
        </form>
        <p className="gr-note">
          {L(
            'Bu faqat ro‘yxat. Hujjat faylini saytga yuklamaysiz, uni rasmiy sahifaga o‘zingiz topshirasiz.',
            'This is only a list. You do not upload files here; you submit them on the official page yourself.',
            'Это только список. Файлы сюда не загружаются — вы сами подаёте их на официальной странице.',
            'grants.only-list.text',
          )}
        </p>
      </section>

      {place === 'live' && !save.sentOn && <Remind g={g} save={save} act={act} now={now} />}

      <section className="panel gr-plan">
        <h2>{L('Qoralama', 'Draft', 'Черновик', 'grants.draft.title')}</h2>
        <label className="ad-field">
          {L(
            'Motivatsion xat yoki eslatmalar',
            'Motivation letter or notes',
            'Мотивационное письмо или заметки',
            'grants.motivation-letter-notes.label',
          )}
          <small>
            {L(
              'Buni faqat siz ko‘rasiz. Matnni sayt yozib bermaydi va hech qayerga yubormaydi.',
              'Only you can see this. The site does not write or send it for you.',
              'Это видите только вы. Сайт не пишет и никуда не отправляет текст.',
              'grants.only-you-see-this.text',
            )}
          </small>
          <textarea
            rows={7}
            maxLength={8000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => dirty && void put()}
          />
        </label>
        {other && (
          <details className="gr-other">
            <summary>
              {L(
                'Boshqa oynada saqlangan matn',
                'Text saved in another window',
                'Текст, сохранённый в другом окне',
                'grants.text-saved-another-window.text',
              )}
            </summary>
            <p>{other}</p>
          </details>
        )}
        <div className="ad-actions" hidden={!dirty && !save.draft}>
          <Button size="sm" disabled={busy || !dirty} onClick={() => void put(undefined, saved)}>
            {dirty
              ? L(
                  'Qoralamani saqlash',
                  'Save the draft',
                  'Сохранить черновик',
                  'grants.save-draft.button',
                )
              : L('Saqlangan', 'Saved', 'Сохранено', 'grants.draft-saved.button')}
          </Button>
        </div>
      </section>

      <section className="panel gr-plan">
        <h2>{L('Topshirish', 'Applying', 'Подача', 'grants.applying.title')}</h2>
        <p>
          {L(
            'Qoralamani o‘zingiz tekshirib, arizani rasmiy sahifada o‘zingiz yuborasiz.',
            'Check your draft yourself and send the application on the official page yourself.',
            'Проверьте черновик и сами отправьте заявку на официальной странице.',
            'grants.send-application-yourself.text',
          )}
        </p>
        {save.sentOn ? (
          <p className="gr-sent">
            <BookmarkCheck size={18} aria-hidden="true" />
            {L(
              'Topshirganman: {day}',
              'I applied on {day}',
              'Подано: {day}',
              'grants.applied-on.text',
              {
                day: dateText(Date.parse(save.sentOn + 'T07:00:00Z'), lang),
              },
            )}
            <button
              type="button"
              className="gr-link"
              disabled={busy}
              onClick={() => void put(() => ({ sentOn: '' }))}
            >
              {L('Bekor qilish', 'Undo', 'Отменить', 'grants.undo.button')}
            </button>
          </p>
        ) : (
          <label className="ad-field">
            {L(
              'Topshirgan bo‘lsangiz, kunini belgilang',
              'If you have applied, mark the day',
              'Если уже подали, отметьте день',
              'grants.mark-day-applied.label',
            )}
            <input
              type="date"
              max={tashDay(now)}
              disabled={busy}
              onChange={(e) => {
                const v = e.target.value;
                // sana to'liq yozilgandagina (yozib turgan paytdagi oraliq qiymat emas)
                if (/^20\d\d-\d\d-\d\d$/.test(v) && v <= tashDay(now))
                  void put(() => ({ sentOn: v }), saved);
              }}
            />
          </label>
        )}
        <button
          type="button"
          className="gr-link is-off"
          disabled={busy}
          onClick={() => setSure(true)}
        >
          {L(
            'Saqlanganlardan olib tashlash',
            'Remove from saved',
            'Убрать из сохранённых',
            'grants.remove-from-saved.button',
          )}
        </button>
      </section>
      {sure && (
        <Confirm
          title={L(
            'Saqlanganlardan olinsinmi?',
            'Remove from saved?',
            'Убрать из сохранённых?',
            'grants.remove-from-saved.title',
          )}
          text={L(
            'Hujjat belgilari, eslatma va qoralamangiz ham o‘chadi.',
            'Your document ticks, reminders and draft will be deleted too.',
            'Отметки документов, напоминания и черновик тоже удалятся.',
            'grants.ticks-reminders-draft-deleted.text',
          )}
          yes={L('Olib tashlash', 'Remove', 'Убрать', 'grants.remove.button')}
          no={L('Qoldirish', 'Keep', 'Оставить', 'grants.keep.button')}
          danger
          onClose={() => setSure(false)}
          onYes={() => {
            setSure(false);
            void act(
              { op: 'unsave' },
              L('Olib tashlandi', 'Removed', 'Убрано', 'grants.removed.message'),
            );
          }}
        />
      )}
    </>
  );
}

function Remind({ g, save, act, now }: { g: GrantData; save: GrantSave; act: Act; now: number }) {
  const { lang } = useApp();
  const { L } = useNames();
  const can = openReminders(g.deadline, now);
  const at = (n: number) => dateText(remindTime(g.deadline, n)!, lang);
  return (
    <section className="panel gr-plan" data-testid="grant-remind">
      <h2>
        <Bell size={19} aria-hidden="true" />{' '}
        {L('Eslatma', 'Reminder', 'Напоминание', 'grants.reminder.title')}
      </h2>
      {can.length ? (
        <ul className="gr-docs">
          {can.map((n) => {
            return (
              <li key={n}>
                <label>
                  <Tick
                    on={save.remind.includes(n)}
                    save={(on) =>
                      act((p) => ({
                        op: 'remind',
                        days: [...p.me!.save!.remind.filter((x) => x !== n), ...(on ? [n] : [])],
                      }))
                    }
                  />
                  <span>
                    {L(
                      '{n} kun oldin',
                      '{n} days before',
                      'За {n} дн.',
                      'grants.days-before.label',
                      { n },
                    )}{' '}
                    <small>{at(n)}, 09:00</small>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">
          {remindTime(g.deadline, 1) === null
            ? L(
                'Aniq muddat yo‘q, shuning uchun eslatma qo‘yib bo‘lmaydi.',
                'There is no exact deadline, so no reminder can be set.',
                'Точного срока нет, поэтому напоминание поставить нельзя.',
                'grants.no-exact-deadline.text',
              )
            : L(
                'Muddat juda yaqin, eslatmaga vaqt qolmagan.',
                'The deadline is too close for a reminder.',
                'Срок слишком близко для напоминания.',
                'grants.deadline-too-close.text',
              )}
        </p>
      )}
      <p className="gr-note">
        {L(
          'Eslatma saytdagi qo‘ng‘iroqchaga keladi. Vaqt Toshkent bo‘yicha.',
          'Reminders arrive in the bell on the site, Tashkent time.',
          'Напоминание придёт в колокольчик на сайте, время ташкентское.',
          'grants.reminders-arrive-bell.text',
        )}
      </p>
    </section>
  );
}

/** Maslahat: xizmatlar bo'limi ochiq bo'lsagina (Play ilovasida pullik xizmat yo'q). */
function Advice() {
  const { data } = useApp();
  const { L } = useNames();
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  if (play || !data?.servicesShown || data.user?.closed?.includes('services')) return null;
  const line: ReactNode = L(
    'Hujjatlar bo‘yicha savolingiz bo‘lsa, xizmatlar bo‘limida maslahat olishingiz mumkin. Arizani baribir o‘zingiz yozasiz va yuborasiz.',
    'If you have questions about documents, you can ask for advice in Services. You still write and send the application yourself.',
    'Если есть вопросы по документам, в разделе услуг можно получить консультацию. Заявку вы всё равно пишете и отправляете сами.',
    'grants.advice-in-services.text',
  );
  return (
    <p className="gr-advice">
      {line}{' '}
      <a href="#services">
        {L('Maslahat olish', 'Get advice', 'Получить консультацию', 'grants.get-advice.link')}
      </a>
    </p>
  );
}
