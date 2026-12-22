'use client';
import { useEffect, useMemo, useState } from 'react';
import { History, RotateCcw, Save, Send } from 'lucide-react';
import { Button } from '../../ui/button';
import { Confirm, Sheet, timeText, useSend } from '../../admin/kit';
import {
  KIND_TITLE,
  MAX_LEN,
  PAGES,
  langsOf,
  linkedKeys,
  textDef,
  textProblem,
  tooLong,
} from '@/lib/cms/registry';
import { varsOf } from '@/lib/cms/runtime';
import { ANY, itemId, type HistoryRow, type ItemRef } from '@/lib/cms/types';
import type { Lang } from '@/lib/types';
import { shownText, useDesk, type Conflict } from '../desk';
import { DesignSelect, LANG_TITLE, LANGS, Seg, useFocusOnce } from './bits';

/* ✏️ Matn muharriri: ro'yxatdagi oynada ham, saytning o'zidagi muharrirda ham shu qism ishlaydi. */
export type TextTarget = { key: string; lang: Lang; design: string };
export type Scope = 'one' | 'all';

/** Ta'sir qiladigan joylar: sahifa → nechta yozuv. */
export function useLinks(key: string, lang: Lang) {
  return useMemo(() => {
    const keys = linkedKeys(key, lang);
    const pages = new Map<string, number>();
    for (const k of keys) {
      const p = PAGES[textDef(k)!.p]?.[0] || '';
      pages.set(p, (pages.get(p) || 0) + 1);
    }
    return { keys, pages: [...pages] };
  }, [key, lang]);
}

export function TextFields({
  target,
  onTarget,
  value,
  onValue,
  scope,
  onScope,
  current,
}: {
  target: TextTarget;
  onTarget: (t: TextTarget) => void;
  value: string;
  onValue: (v: string) => void;
  scope: Scope;
  onScope: (s: Scope) => void;
  /** «Hozirgi matn» — berilmasa saytdagi nashr */
  current?: string;
}) {
  const desk = useDesk();
  const area = useFocusOnce<HTMLTextAreaElement>();
  const d = textDef(target.key)!;
  const s = shownText(desk, target.key, target.lang, target.design);
  const links = useLinks(target.key, target.lang);
  const problem = value === s.base ? '' : textProblem(d, target.lang, value);
  const vars = varsOf(s.base);
  const long = !problem && value !== s.base && tooLong(d, target.lang, value);
  const langs = langsOf(d);
  return (
    <div className="st-text">
      <p className="st-where">
        <b>{PAGES[d.p]?.[0] || d.p}</b> → {d.s} · {KIND_TITLE[d.k]}
      </p>
      <Seg
        label="Til"
        value={target.lang}
        options={LANGS.map((l) => ({ id: l, name: LANG_TITLE[l], off: !langs.includes(l) }))}
        onChange={(lang) => onTarget({ ...target, lang })}
      />
      <dl className="st-now">
        <div>
          <dt>Standart matn</dt>
          <dd>{s.base}</dd>
        </div>
        <div>
          <dt>Hozirgi matn</dt>
          <dd>{current ?? s.live}</dd>
        </div>
      </dl>
      <label className="ad-field">
        Yangi matn
        <textarea
          ref={area}
          rows={Math.min(7, Math.max(2, Math.ceil(value.length / 46)))}
          maxLength={MAX_LEN[d.k] + 200}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-invalid={!!problem}
        />
        <small className={problem ? 'st-bad' : ''} role={problem ? 'alert' : undefined}>
          {problem || `${value.length} / ${MAX_LEN[d.k]} belgi`}
        </small>
      </label>
      {long && (
        <p className="st-warn" role="status">
          Matn asl matndan ancha uzun — telefonda tugma yoki sarlavhaga sig‘masligi mumkin.
          Saqlashdan oldin telefon ko‘rinishida tekshiring.
        </p>
      )}
      {vars.length > 0 && (
        <p className="bo-hint">
          {vars.map((v) => '{' + v + '}').join(', ')} — o‘zgaruvchi: uning o‘rniga sayt ism, son
          yoki sanani o‘zi qo‘yadi. Matnda qolishi kerak.
        </p>
      )}
      {links.keys.length > 1 && (
        <fieldset className="st-scope">
          <legend>Qayerda o‘zgarsin?</legend>
          <label>
            <input
              type="radio"
              name={'scope-' + target.key}
              checked={scope === 'one'}
              onChange={() => onScope('one')}
            />
            Faqat shu joyda
          </label>
          <label>
            <input
              type="radio"
              name={'scope-' + target.key}
              checked={scope === 'all'}
              onChange={() => onScope('all')}
            />
            Barcha bog‘langan joylarda ({links.keys.length} ta yozuv)
          </label>
          <p className="bo-hint">
            {scope === 'all' ? 'O‘zgaradi: ' : 'Xuddi shu yozuv yana bor: '}
            {links.pages.map(([p, n]) => (n > 1 ? `${p} (${n})` : p)).join(', ')}.
          </p>
        </fieldset>
      )}
      <DesignSelect value={target.design} onChange={(design) => onTarget({ ...target, design })} />
      {s.item && (
        <p className="bo-hint">
          Oxirgi o‘zgarish: {timeText(s.item.at)}, {s.item.n || 'administrator'}.
        </p>
      )}
    </div>
  );
}

/** Ikki administrator bir matnni o'zgartirganda: hech kimning ishi jimgina yo'qolmaydi. */
export function ConflictNote({
  list,
  onTake,
  onForce,
  busy,
}: {
  list: Conflict[];
  onTake: () => void;
  onForce: () => void;
  busy?: boolean;
}) {
  const d = list[0].draft;
  return (
    <div className="st-conflict" role="alert">
      <b>
        {d
          ? `Shu elementni ${d.n || 'boshqa administrator'} ham o‘zgartirdi (${timeText(d.at)}).`
          : 'Bu qoralama boshqa oynada nashr qilingan yoki bekor qilingan.'}
      </b>
      {d && typeof d.value === 'string' && <p>Uning matni: «{d.value}»</p>}
      <div className="ad-actions">
        <Button size="sm" variant="outline" onClick={onTake} disabled={busy}>
          Uning variantini qoldirish
        </Button>
        <Button size="sm" onClick={onForce} disabled={busy}>
          Menikini saqlash
        </Button>
      </div>
    </div>
  );
}

export function TextSheet({ target: first, onClose }: { target: TextTarget; onClose: () => void }) {
  const desk = useDesk();
  const [target, setTarget] = useState(first);
  const s = shownText(desk, target.key, target.lang, target.design);
  const start = s.draft ? ((s.draft.value as string | null) ?? s.base) : s.live;
  const [value, setValue] = useState(start);
  const [scope, setScope] = useState<Scope>('one');
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [ask, setAsk] = useState<'reset' | ''>('');
  const [past, setPast] = useState(false);
  const links = useLinks(target.key, target.lang);
  const id = target.key + target.lang + target.design;
  useEffect(() => {
    // boshqa til yoki dizayn tanlansa — o'sha yerdagi qiymat bilan boshlanadi
    setValue(start);
    setConflicts([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const d = textDef(target.key)!;
  const problem = value === s.base ? '' : textProblem(d, target.lang, value);
  const refs = (scope === 'all' ? links.keys : [target.key]).map((key): ItemRef => ({
    kind: 'text',
    key,
    lang: target.lang,
    design: target.design,
  }));
  const save = async (then: 'draft' | 'publish', force = false) => {
    const list = refs.map((r) => ({
      ...r,
      value: value.trim() === s.base ? null : value.trim(),
      ...(force
        ? { expect: conflicts.find((c) => c.id === itemId(r))?.draft?.v ?? undefined }
        : {}),
    }));
    const r = await desk.saveDrafts(then, list, then === 'draft' ? 'Qoralama saqlandi' : undefined);
    if (!r) return;
    setConflicts(r.conflicts);
    if (r.conflicts.length) return void desk.reload();
    if (then === 'publish' && !(await desk.publish(then, r.saved))) return;
    onClose();
  };
  // «Barcha bog'langan joylarda»: tanlangan yozuv o'zgarmagan bo'lsa ham boshqalari farq qilishi mumkin
  const changed = refs.some((r) => {
    const x = shownText(desk, r.key, target.lang, target.design);
    return value.trim() !== (x.draft ? ((x.draft.value as string | null) ?? x.base) : x.live);
  });
  return (
    <Sheet title="Matnni o‘zgartirish" onClose={onClose}>
      <TextFields
        target={target}
        onTarget={setTarget}
        value={value}
        onValue={setValue}
        scope={scope}
        onScope={setScope}
      />
      {s.draft && (
        <p className="st-note">
          Qoralama bor: {s.draft.n || 'administrator'}, {timeText(s.draft.at)}. Hali saytda
          ko‘rinmaydi.
        </p>
      )}
      {conflicts.length > 0 && (
        <ConflictNote
          list={conflicts}
          busy={!!desk.busy}
          onForce={() => void save('draft', true)}
          onTake={() => {
            const v = conflicts[0].draft?.value;
            setValue(typeof v === 'string' ? v : s.base);
            setConflicts([]);
          }}
        />
      )}
      <div className="ad-actions">
        <Button
          disabled={!desk.can('text') || !!problem || !changed || !!desk.busy}
          onClick={() => void save('draft')}
        >
          <Save size={16} />
          Qoralamani saqlash
        </Button>
        {desk.can('publish') && (
          <Button
            variant="secondary"
            disabled={!!problem || (!changed && !s.draft) || !!desk.busy}
            onClick={() =>
              changed
                ? void save('publish')
                : void desk.publish('publish', [s.draft!.id]).then((ok) => ok && onClose())
            }
          >
            <Send size={16} />
            Nashr qilish
          </Button>
        )}
      </div>
      <div className="ad-actions st-more">
        <Button size="sm" variant="outline" onClick={() => setPast(true)}>
          <History size={15} />
          Oldingi versiyalar
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!!desk.busy || (s.from === 'default' && !s.draft)}
          onClick={() => setAsk('reset')}
        >
          <RotateCcw size={15} />
          Standartga qaytarish
        </Button>
        {s.draft && (
          <Button
            size="sm"
            variant="ghost"
            disabled={!!desk.busy}
            onClick={() =>
              void desk
                .act(
                  'drop',
                  { op: 'drop', ids: [{ id: s.draft!.id, v: s.draft!.v }] },
                  'Qoralama bekor qilindi',
                )
                .then((ok) => ok && onClose())
            }
          >
            Qoralamani bekor qilish
          </Button>
        )}
      </div>
      {past && <PastVersions r={refs[0]} onClose={() => setPast(false)} onDone={onClose} />}
      {ask === 'reset' && (
        <ResetAsk r={refs[0]} base={s.base} onClose={() => setAsk('')} onDone={onClose} />
      )}
    </Sheet>
  );
}

/** «Standartga qaytarish» — koddagi asl qiymat. Tarix o'chmaydi, tiklash huquqi bo'lmasa — qoralama bo'lib tushadi. */
export function ResetAsk({
  r,
  base,
  onClose,
  onDone,
}: {
  r: ItemRef;
  base?: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const desk = useDesk();
  const now = desk.can('restore');
  const go = async () => {
    const ok = now
      ? await desk.act(
          'reset',
          { op: 'reset', items: [{ ...r, base: desk.items.get(itemId(r))?.v || 0 }] },
          'Standart holat qaytarildi',
        )
      : await desk.saveDrafts(
          'reset',
          [{ ...r, value: null }],
          'Qoralama saqlandi: standartga qaytarish',
        );
    if (ok) onDone();
  };
  return (
    <Confirm
      title="Standartga qaytarish"
      text={
        (base ? `Saytning asl matni qaytadi: «${base}». ` : 'Saytning asl rasmi qaytadi. ') +
        (r.design === ANY ? '' : `Faqat «${desk.designName(r.design)}» dizaynida. `) +
        (now
          ? 'O‘zgarish darhol nashr qilinadi. Hozirgi variant tarixda qoladi va uni tiklash mumkin.'
          : 'Avval qoralama bo‘lib saqlanadi, nashrni vakolatli administrator qiladi.')
      }
      yes="Standartga qaytarish"
      busy={!!desk.busy}
      onYes={() => void go()}
      onClose={onClose}
    />
  );
}

/** Shu elementning tarixi: eski va yangi qiymat, tiklash — yangi versiya bo'lib yoziladi. */
export function PastVersions({
  r,
  onClose,
  onDone,
}: {
  r: ItemRef;
  onClose: () => void;
  onDone: () => void;
}) {
  const desk = useDesk();
  const send = useSend();
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let on = true;
    send<{ rows: HistoryRow[] }>(
      '/api/cms?view=history&kind=' + r.kind + '&key=' + encodeURIComponent(r.key),
    )
      .then((v) => on && setRows(v.rows.filter((x) => x.lang === r.lang && x.design === r.design)))
      .catch((e: Error) => on && setError(e.message));
    return () => {
      on = false;
    };
  }, [send, r.kind, r.key, r.lang, r.design]);
  const base = desk.items.get(itemId(r))?.v || 0;
  const text = (v: unknown) =>
    v === null || (typeof v === 'object' && (v as { none?: boolean })?.none)
      ? 'standart'
      : typeof v === 'string'
        ? `«${v}»`
        : 'rasm';
  const img = (v: unknown) =>
    r.kind === 'image' && v && typeof v === 'object' && 'src' in v ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        className="st-value-img"
        src={String((v as { small?: string; src: string }).small || (v as { src: string }).src)}
        alt=""
      />
    ) : null;
  const back = (h: string, side: 'old' | 'new') =>
    void desk
      .act('restore', { op: 'restore', h, side, base }, 'Tiklandi va nashr qilindi')
      .then((ok) => ok && onDone());
  return (
    <Sheet title="Oldingi versiyalar" onClose={onClose}>
      {error && <p className="error-state">{error}</p>}
      {!rows && !error && <div className="skeleton h-64" />}
      {rows?.length === 0 && (
        <p className="ad-text">
          Bu element hali nashr orqali o‘zgartirilmagan — saytda standart holati turibdi.
        </p>
      )}
      <ol className="st-past">
        {rows?.map((x, i) => (
          <li key={x.id}>
            <div className="st-diff">
              <span>
                <small>Oldin</small>
                {img(x.old) || text(x.old)}
              </span>
              <span>
                <small>{i === 0 ? 'Keyin (hozirgi)' : 'Keyin'}</small>
                {img(x.new) || text(x.new)}
              </span>
            </div>
            <small className="bo-hint">
              {timeText(x.at)}, {x.n}
            </small>
            {desk.can('restore') && (
              <span className="ad-actions">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!desk.busy}
                  onClick={() => back(x.id, 'old')}
                >
                  <RotateCcw size={14} />
                  {i === 0 ? 'Oldingi versiyani tiklash' : '«Oldin»gisini tiklash'}
                </Button>
                {i > 0 && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={!!desk.busy}
                    onClick={() => back(x.id, 'new')}
                  >
                    «Keyin»gisini tiklash
                  </Button>
                )}
              </span>
            )}
          </li>
        ))}
      </ol>
      {!!rows?.length && !desk.can('restore') && (
        <p className="bo-hint">Tiklash uchun «Versiyani tiklash» vakolati kerak.</p>
      )}
    </Sheet>
  );
}
