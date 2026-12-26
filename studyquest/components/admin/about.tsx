'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useApp } from '../provider';
import { openBackOffice } from '../backoffice/sections';
import { useAsks } from '../passport/asks';
import { Button } from '../ui/button';
import { Fault } from './finance/common';
import { Confirm, isStale, LoadFail, Pager, Sheet, timeText, useAdminData, useSend } from './kit';
import {
  kindOf,
  OTHER,
  OWN_LIMITS,
  type AnswerPeople,
  type AnswerTexts,
  type AskKind,
  type DeskQuestion,
  type OwnKind,
  type OwnOption,
  type OwnQuestion,
  type PersonAnswers,
  type QuestionId,
  type QuestionsDesk,
  type Words3,
} from '@/lib/answers';
import type { RequestError } from '@/lib/outcome';

/* 🧭 19: «Men haqimda: savol va javoblar» (#ishlar/men-haqimda) — faqat administrator.
     ''                         savollar: qo'shish, tartib, yashirish
     natijalar                  nechta odam nimani tanlagan
     natijalar/<savol>          o'zi yozilgan javoblar;  natijalar/<savol>/<variant> — shuni tanlaganlar
     odamlar, odamlar/<id>      kim javob bergan va bitta odamning javoblari
   Bu yerga faqat o'qilishiga rozi bo'lgan odamlarning javobi keladi (lib/server/answers.ts). */
const API = '/api/passport/desk';
const HOME = '#ishlar/men-haqimda';
const KIND: Record<AskKind, string> = {
  one: 'Bitta javob',
  many: 'Bir nechta javob',
  text: 'O‘zi yozadi',
  gpa: 'O‘rtacha baho',
  langs: 'Tillar ro‘yxati',
};
const LANG: [keyof Words3, string][] = [
  ['uz', 'O‘zbekcha'],
  ['en', 'Inglizcha'],
  ['ru', 'Ruscha'],
];

export function AboutDesk({ sub }: { sub: string }) {
  const [tab, id = '', pick = ''] = sub.split('/').map(decodeURIComponent);
  const link = (to: string, name: string) => (
    <a
      href={HOME + (to && '/' + to)}
      className={(tab || '') === to ? 'on' : ''}
      aria-current={(tab || '') === to ? 'page' : undefined}
    >
      {name}
    </a>
  );
  return (
    <div className="gd aq">
      <nav className="fn-tabs" aria-label="Bo‘lim qismlari">
        {link('', 'Savollar')}
        {link('natijalar', 'Natijalar')}
        {link('odamlar', 'Odamlar')}
      </nav>
      {tab === 'natijalar' ? (
        pick ? (
          <Picked key={id + pick} id={id} pick={pick} />
        ) : id ? (
          <Texts key={id} id={id} />
        ) : (
          <Results />
        )
      ) : tab === 'odamlar' ? (
        id ? (
          <Person key={id} id={id} />
        ) : (
          <People />
        )
      ) : (
        <Asks />
      )}
    </div>
  );
}

/** Yuklanish, xato va qayta urinish — hamma qismda bir xil. */
function Loaded<T>({
  from,
  children,
}: {
  from: ReturnType<typeof useAdminData<T>>;
  children: (data: T) => ReactNode;
}) {
  if (from.data) return children(from.data);
  return from.error ? (
    <LoadFail
      text={from.error.status === 404 ? 'Topilmadi' : undefined}
      detail={from.error.message}
      retry={from.load}
      busy={!!from.busy}
    />
  ) : (
    <p className="muted" role="status">
      Yuklanmoqda…
    </p>
  );
}
const Back = ({ to, children }: { to: string; children: ReactNode }) => (
  <a className="cb-back" href={HOME + '/' + to}>
    <ArrowLeft size={16} aria-hidden="true" /> {children}
  </a>
);

/* ---------- ❓ savollar ---------- */
function Asks() {
  const desk = useAdminData<QuestionsDesk>(API);
  const send = useSend();
  const { toast } = useApp();
  const A = useAsks();
  const [edit, setEdit] = useState<DeskQuestion | 'new' | null>(null);
  const [drop, setDrop] = useState<DeskQuestion | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (body: object, ok: string) => {
    setBusy(true);
    setError('');
    try {
      desk.setData(await send<QuestionsDesk>(API, body));
      toast(ok);
      return true;
    } catch (e) {
      setError((e as Error).message);
      if (isStale(e) || (e as RequestError).status === 404) await desk.load();
      return false;
    } finally {
      setBusy(false);
    }
  };
  const move = (list: DeskQuestion[], i: number, by: number) => {
    const ids = list.map((q) => q.id);
    [ids[i], ids[i + by]] = [ids[i + by], ids[i]];
    // tugma joyi almashadi: klaviatura bilan ketma-ket surish mumkin bo'lsin
    void run({ op: 'order', ids }, 'Tartib saqlandi').then((ok) => {
      if (!ok) return;
      const row = document.querySelector(`[data-ask="${ids[i + by]}"]`);
      const same = row?.querySelector<HTMLButtonElement>(by < 0 ? '.is-up' : '.is-down');
      (same?.disabled
        ? row?.querySelector<HTMLButtonElement>(by < 0 ? '.is-down' : '.is-up')
        : same
      )?.focus();
    });
  };
  return (
    <Loaded from={desk}>
      {({ list }) => (
        <>
          <div className="gd-top">
            <small>
              Savollar foydalanuvchiga shu tartibda chiqadi. Tayyor savollar matnini{' '}
              <a href="#admin/site" onClick={() => openBackOffice('content')}>
                «Dizayn va kontent»
              </a>
              da o‘zgartirasiz.
            </small>
            <Button onClick={() => setEdit('new')}>
              <Plus size={17} aria-hidden="true" /> Yangi savol
            </Button>
          </div>
          <Fault text={error} />
          <ol className="aq-list">
            {list.map((q, i) => {
              const { title } = A.ask(q);
              return (
                <li key={q.id} data-ask={q.id} className={q.shown ? '' : 'is-off'}>
                  <span className="aq-move">
                    <button
                      type="button"
                      className="is-up"
                      disabled={busy || !i}
                      aria-label={`Yuqoriga: ${title}`}
                      onClick={() => move(list, i, -1)}
                    >
                      <ArrowUp size={18} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="is-down"
                      disabled={busy || i === list.length - 1}
                      aria-label={`Pastga: ${title}`}
                      onClick={() => move(list, i, 1)}
                    >
                      <ArrowDown size={18} aria-hidden="true" />
                    </button>
                  </span>
                  <span className="aq-main">
                    <b>{title}</b>
                    <small>
                      {KIND[kindOf(q)]} · {q.own ? 'siz qo‘shgan' : 'tayyor savol'}
                      {q.n > 0 && ` · ${q.n} kishi javob bergan`}
                    </small>
                    {!q.shown && <em className="px-badge is-off">Yashirilgan</em>}
                  </span>
                  <span className="aq-acts">
                    {q.own && (
                      <button
                        type="button"
                        aria-label={`Tahrirlash: ${title}`}
                        disabled={busy}
                        onClick={() => setEdit(q)}
                      >
                        <Pencil size={18} aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="is-word"
                      aria-label={`${q.shown ? 'Yashirish' : 'Ko‘rsatish'}: ${title}`}
                      disabled={busy}
                      onClick={() =>
                        void run(
                          { op: 'show', id: q.id, shown: !q.shown },
                          q.shown ? 'Savol yashirildi' : 'Savol ko‘rsatildi',
                        )
                      }
                    >
                      {q.shown ? (
                        <EyeOff size={18} aria-hidden="true" />
                      ) : (
                        <Eye size={18} aria-hidden="true" />
                      )}
                      {q.shown ? 'Yashirish' : 'Ko‘rsatish'}
                    </button>
                    {q.own && !q.n && (
                      <button
                        type="button"
                        className="is-drop"
                        aria-label={`O‘chirish: ${title}`}
                        disabled={busy}
                        onClick={() => setDrop(q)}
                      >
                        <Trash2 size={18} aria-hidden="true" />
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
          {edit && (
            <Editor
              q={edit === 'new' ? null : edit}
              onClose={() => setEdit(null)}
              saved={(d) => {
                desk.setData(d);
                setEdit(null);
                toast(edit === 'new' ? 'Savol qo‘shildi' : 'Savol saqlandi');
              }}
              reload={desk.load}
            />
          )}
          {drop && (
            <Confirm
              danger
              title="Savol o‘chirilsinmi?"
              text={`«${A.ask(drop).title}» butunlay o‘chadi. Unga hali hech kim javob bermagan.`}
              yes="O‘chirish"
              busy={busy}
              onClose={() => setDrop(null)}
              onYes={async () => {
                await run({ op: 'remove', id: drop.id }, 'Savol o‘chirildi');
                setDrop(null);
              }}
            />
          )}
        </>
      )}
    </Loaded>
  );
}

/* ---------- ✍️ savol muharriri ---------- */
const NONE: Words3 = { uz: '', en: '', ru: '' };
type Line = Words3 & { id: string; key: number };
const full = (w: Words3) => LANG.every(([l]) => w[l].trim());
const any = (w: Words3) => LANG.some(([l]) => w[l].trim());
const cut = (w: Words3): Words3 => ({ uz: w.uz.trim(), en: w.en.trim(), ru: w.ru.trim() });

/** Bitta matn uch tilda. */
function Three({
  legend,
  value,
  max,
  onChange,
  area,
}: {
  legend: string;
  value: Words3;
  max: number;
  onChange: (v: Words3) => void;
  area?: boolean;
}) {
  return (
    <fieldset className="aq-three">
      <legend>{legend}</legend>
      <div className="ad-grid">
        {LANG.map(([l, name]) => {
          const field = {
            lang: l,
            maxLength: max,
            value: value[l],
            onChange: (e: { target: { value: string } }) =>
              onChange({ ...value, [l]: e.target.value }),
          };
          return (
            <label key={l} className="ad-field">
              {name}
              {area ? <textarea rows={2} {...field} /> : <input {...field} />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
function Editor({
  q,
  onClose,
  saved,
  reload,
}: {
  q: DeskQuestion | null;
  onClose: () => void;
  saved: (d: QuestionsDesk) => void;
  reload: () => Promise<void>;
}) {
  const send = useSend();
  const own = q?.own;
  const next = useRef(0);
  const line = (o?: OwnOption): Line => ({
    ...(o ? { uz: o.uz, en: o.en, ru: o.ru, id: o.id } : { ...NONE, id: '' }),
    key: next.current++,
  });
  const [kind, setKind] = useState<OwnKind>(own?.kind || 'one');
  const [title, setTitle] = useState<Words3>(own?.title || NONE);
  const [hint, setHint] = useState<Words3>(own?.hint || NONE);
  const [lines, setLines] = useState<Line[]>(() => {
    const on = own?.options.filter((o) => !o.off) || [];
    return on.length ? on.map(line) : [line(), line()];
  });
  const [off, setOff] = useState<OwnOption[]>(() => own?.options.filter((o) => o.off) || []);
  const [other, setOther] = useState(own ? own.other : true);
  const [max, setMax] = useState(own?.max || 0);
  const [shown, setShown] = useState(q ? q.shown : true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const picks = kind !== 'text';
  const all = lines.length + Number(other);
  const wrong = () => {
    if (!full(title)) return 'Savol matnini uch tilda ham kiriting.';
    if (any(hint) && !full(hint)) return 'Izohni uch tilda ham kiriting yoki bo‘sh qoldiring.';
    if (!picks) return '';
    if (lines.some((l) => !full(l))) return 'Har variantni uch tilda kiriting yoki o‘chiring.';
    return all < 2 ? 'Kamida 2 ta variant kiriting.' : '';
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const bad = wrong();
    if (bad) return setError(bad);
    setBusy(true);
    setError('');
    const body: Omit<OwnQuestion, 'options'> & { options: (Words3 & { id: string })[] } = {
      kind,
      max: kind === 'many' && max < all ? max : 0,
      other: picks && other,
      title: cut(title),
      hint: any(hint) ? cut(hint) : null,
      options: picks ? lines.map((l) => ({ id: l.id, ...cut(l) })) : [],
    };
    try {
      saved(
        await send<QuestionsDesk>(API, {
          op: 'write',
          id: q?.id ?? null,
          v: q?.v ?? 0,
          shown,
          own: body,
        }),
      );
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
      if (isStale(e)) await reload();
    }
  };
  return (
    <Sheet wide title={q ? 'Savolni tahrirlash' : 'Yangi savol'} onClose={onClose}>
      <form className="fn-form aq-form" onSubmit={(e) => void save(e)}>
        {!!q?.n && (
          <p className="aq-note">
            Bu savolga {q.n} kishi javob bergan. Matnini aniqlashtirish mumkin, lekin ma’nosini
            o‘zgartirmang: eski javoblar yangi matn ostida ko‘rinadi. Boshqa narsa so‘ramoqchi
            bo‘lsangiz, buni yashirib, yangi savol qo‘shing.
          </p>
        )}
        <fieldset className="aq-three">
          <legend>Javob turi</legend>
          <div className="pp-choice is-row">
            {(['one', 'many', 'text'] as const).map((k) => (
              <label key={k} className={kind === k ? 'on' : ''}>
                <input
                  type="radio"
                  name="aq-kind"
                  checked={kind === k}
                  disabled={!!q?.n && kind !== k}
                  onChange={() => setKind(k)}
                />
                <span>{KIND[k]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Three legend="Savol" value={title} max={OWN_LIMITS.title} onChange={setTitle} area />
        <Three
          legend="Izoh (ixtiyoriy)"
          value={hint}
          max={OWN_LIMITS.hint}
          onChange={setHint}
          area
        />
        {picks && (
          <>
            {lines.map((l, i) => (
              <div key={l.key} className="aq-line">
                <Three
                  legend={`${i + 1}-variant`}
                  value={l}
                  max={OWN_LIMITS.option}
                  onChange={(v) =>
                    setLines(lines.map((x) => (x.key === l.key ? { ...x, ...v } : x)))
                  }
                />
                <button
                  type="button"
                  className="ad-icon"
                  aria-label={`${i + 1}-variantni o‘chirish`}
                  disabled={lines.length < 2 && !other}
                  onClick={() => {
                    setLines(lines.filter((x) => x.key !== l.key));
                    const was = own?.options.find((o) => o.id === l.id);
                    if (was) setOff([...off, was]);
                  }}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </div>
            ))}
            {off.length > 0 && (
              <div className="aq-off">
                <small>Olib tashlangan variantlar. Yangi javobda chiqmaydi.</small>
                {off.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className="gr-link"
                    onClick={() => {
                      setOff(off.filter((x) => x.id !== o.id));
                      setLines([...lines, line(o)]);
                    }}
                  >
                    <Undo2 size={15} aria-hidden="true" /> Qaytarish: {o.uz}
                  </button>
                ))}
              </div>
            )}
            <div>
              <Button
                type="button"
                variant="outline"
                disabled={lines.length >= OWN_LIMITS.options}
                onClick={() => setLines([...lines, line()])}
              >
                <Plus size={16} aria-hidden="true" /> Variant qo‘shish
              </Button>
            </div>
            <label className="fn-check">
              <input type="checkbox" checked={other} onChange={(e) => setOther(e.target.checked)} />
              <span>
                Oxiriga «Boshqa, o‘zim yozaman» qo‘shilsin
                <small>Odam o‘z javobini 200 belgigacha yozadi.</small>
              </span>
            </label>
            {kind === 'many' && all > 2 && (
              <label className="ad-field aq-max">
                Ko‘pi bilan nechta tanlaydi
                <select value={max < all ? max : 0} onChange={(e) => setMax(+e.target.value)}>
                  <option value={0}>Cheklanmagan</option>
                  {Array.from({ length: all - 2 }, (_, i) => (
                    <option key={i} value={i + 2}>
                      {i + 2} ta
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        <label className="fn-check">
          <input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} />
          Saytda darhol ko‘rinsin
        </label>
        <p className="aq-note">
          <ShieldCheck size={17} aria-hidden="true" /> Parol, karta va hujjat raqami, sog‘liq, din
          yoki siyosiy qarash haqida so‘ramang.
        </p>
        <Fault text={error} />
        <div className="ad-actions">
          <Button disabled={busy}>{q ? 'Saqlash' : 'Savolni qo‘shish'}</Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Bekor qilish
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/* ---------- 📊 natijalar ---------- */
const NoAnswers = () => (
  <p className="fn-empty">
    Hali javob yo‘q. Foydalanuvchi «Men haqimda» sahifasida rozilik berib, savollarga javob bersa,
    natija shu yerda chiqadi.
  </p>
);
function Results() {
  const desk = useAdminData<QuestionsDesk>(API);
  const A = useAsks();
  return (
    <Loaded from={desk}>
      {({ list, people }) =>
        !people ? (
          <NoAnswers />
        ) : (
          <>
            <p>
              <b>{people} kishi</b> kamida bitta savolga javob bergan. Variantni bossangiz, kim
              tanlaganini ko‘rasiz.
            </p>
            {list
              .filter((q) => q.shown || q.n)
              .map((q) => (
                <Result key={q.id} q={q} A={A} />
              ))}
          </>
        )
      }
    </Loaded>
  );
}
function Result({ q, A }: { q: DeskQuestion; A: ReturnType<typeof useAsks> }) {
  const kind = kindOf(q);
  // ko'p tanlangani yuqorida, «Boshqa» oxirida; tanlanmaganlari bitta qatorda (til savolida faqat tanlangani)
  const rows = Object.entries(q.picks)
    .map(([x, n]) => ({ x, n }))
    .filter(({ x }) => A.option(q, x))
    .sort((a, b) => Number(a.x === OTHER) - Number(b.x === OTHER) || b.n - a.n);
  const none = kind === 'langs' ? [] : A.options(q).filter((x) => !q.picks[x]);
  return (
    <section className="panel aq-result">
      <h2>{A.ask(q).title}</h2>
      <small>
        {q.n ? `${q.n} kishi javob bergan` : 'Hali javob yo‘q'}
        {!q.shown && ' · savol yashirilgan'}
      </small>
      {q.n > 0 && kind === 'text' && (
        <a href={`${HOME}/natijalar/${q.id}`}>Yozilgan javoblarni o‘qish</a>
      )}
      {q.n > 0 && kind === 'gpa' && <a href={`${HOME}/odamlar`}>Odamlar bo‘yicha ko‘rish</a>}
      {q.n > 0 && !['text', 'gpa'].includes(kind) && (
        <ul>
          {rows.map(({ x, n }) => (
            <li key={x}>
              <a href={`${HOME}/natijalar/${q.id}${x === OTHER ? '' : '/' + x}`}>
                <span>
                  {A.option(q, x)}
                  <b>
                    {n}
                    <small> · {Math.round((n / q.n) * 100)} %</small>
                  </b>
                </span>
                <i className="us-bar" aria-hidden="true">
                  <i style={{ width: (n / q.n) * 100 + '%' }} />
                </i>
              </a>
            </li>
          ))}
        </ul>
      )}
      {q.n > 0 && none.length > 0 && (
        <small>Hech kim tanlamagan: {none.map((x) => A.option(q, x)).join(', ')}</small>
      )}
    </section>
  );
}

/* ---------- 👥 odamlar ---------- */
const Trust = () => (
  <p className="aq-note">
    <ShieldCheck size={17} aria-hidden="true" /> Odamlar bu javoblarni faqat o‘zlariga mos tavsiya
    olish uchun bergan. Boshqalarga bermang. Kimning javobi qachon ochilgani jurnalda qoladi.
  </p>
);
function PeopleRows({ data }: { data: AnswerPeople }) {
  return (
    <ul className="fn-rows">
      {data.list.map((p) => (
        <li key={p.id}>
          <a href={`${HOME}/odamlar/${encodeURIComponent(p.id)}`}>
            <span className="fn-row-main">
              <b>{p.name}</b>
              <small>{p.login}</small>
            </span>
            <span className="fn-row-side">
              {p.n} ta javob
              <small>{timeText(p.at)}</small>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
function People() {
  const [q, setQ] = useState('');
  const [find, setFind] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setFind(q.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [q]);
  const from = useAdminData<AnswerPeople>(
    `${API}?view=people&page=${page}&q=${encodeURIComponent(find)}`,
  );
  return (
    <>
      <Trust />
      <div className="ad-search">
        <input
          type="search"
          value={q}
          maxLength={80}
          aria-label="Ism yoki login"
          placeholder="Ism yoki login"
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <Loaded from={from}>
        {(data) =>
          data.list.length ? (
            <>
              <PeopleRows data={data} />
              <Pager {...data} onPage={setPage} />
            </>
          ) : find ? (
            <p className="fn-empty">Bunday odam topilmadi yoki u hali javob bermagan.</p>
          ) : (
            <NoAnswers />
          )
        }
      </Loaded>
    </>
  );
}
/** Savolning o'zi (sarlavha uchun) — ro'yxatdan. */
function useQuestion(id: string) {
  const desk = useAdminData<QuestionsDesk>(API);
  return desk.data?.list.find((q) => q.id === (id as QuestionId));
}
function Picked({ id, pick }: { id: string; pick: string }) {
  const [page, setPage] = useState(1);
  const q = useQuestion(id);
  const A = useAsks();
  const from = useAdminData<AnswerPeople>(
    `${API}?view=people&page=${page}&by=${encodeURIComponent(id)}&pick=${encodeURIComponent(pick)}`,
  );
  return (
    <>
      <Back to="natijalar">Natijalar</Back>
      {q && (
        <header className="aq-head">
          <h2>{A.option(q, pick)}</h2>
          <small>{A.ask(q).title}</small>
        </header>
      )}
      <Trust />
      <Loaded from={from}>
        {(data) =>
          data.list.length ? (
            <>
              <PeopleRows data={data} />
              <Pager {...data} onPage={setPage} />
            </>
          ) : (
            <p className="fn-empty">Buni hech kim tanlamagan.</p>
          )
        }
      </Loaded>
    </>
  );
}
function Texts({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const q = useQuestion(id);
  const A = useAsks();
  const from = useAdminData<AnswerTexts>(
    `${API}?view=texts&page=${page}&id=${encodeURIComponent(id)}`,
  );
  return (
    <>
      <Back to="natijalar">Natijalar</Back>
      {q && (
        <header className="aq-head">
          <h2>{A.ask(q).title}</h2>
          <small>{kindOf(q) === 'text' ? 'Yozma javoblar' : '«Boshqa» deb o‘zi yozganlar'}</small>
        </header>
      )}
      <Trust />
      <Loaded from={from}>
        {(data) =>
          data.list.length ? (
            <>
              <ul className="aq-texts">
                {data.list.map((t) => (
                  <li key={t.id} className="panel">
                    <p>{t.text}</p>
                    <small>
                      <a href={`${HOME}/odamlar/${encodeURIComponent(t.id)}`}>{t.name}</a> ·{' '}
                      {timeText(t.at)}
                    </small>
                  </li>
                ))}
              </ul>
              <Pager {...data} onPage={setPage} />
            </>
          ) : (
            <p className="fn-empty">Hali yozma javob yo‘q.</p>
          )
        }
      </Loaded>
    </>
  );
}
function Person({ id }: { id: string }) {
  const from = useAdminData<PersonAnswers>(`${API}?view=person&id=${encodeURIComponent(id)}`);
  const A = useAsks();
  return (
    <>
      <Back to="odamlar">Odamlar</Back>
      <Loaded from={from}>
        {(p) => {
          const list = p.questions.filter((q) => p.answers[q.id] !== undefined);
          return (
            <section className="panel aq-person">
              <header className="aq-head">
                <h2>{p.name}</h2>
                <small>
                  {p.login} · {list.length} ta javob · oxirgi o‘zgarish: {timeText(p.at)} · rozilik
                  bergan: {timeText(p.agreed)}
                </small>
              </header>
              <dl>
                {list.map((q) => (
                  <div key={q.id}>
                    <dt>
                      {A.ask(q).title}
                      {!q.shown && ' (savol yashirilgan)'}
                    </dt>
                    <dd>{A.answer(q, p.answers, p.texts)}</dd>
                  </div>
                ))}
              </dl>
              <Trust />
            </section>
          );
        }}
      </Loaded>
    </>
  );
}
