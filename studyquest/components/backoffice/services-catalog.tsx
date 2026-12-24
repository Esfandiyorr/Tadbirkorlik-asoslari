'use client';
import { useMemo, useState, type FormEvent } from 'react';
import { Archive, ImagePlus, Pause, PencilLine, Play, Plus } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { SiteVisual, openSiteImageEditor } from '../site-content';
import { servicesAct } from '../service-files';
import { Confirm, Sheet, isStale } from '../admin/kit';
import { TariffForm, draftOf, tariffInput, tariffProblem } from './service-tariff';
import { visualPath } from '@/lib/site-visuals';
import {
  BUDGET_MAX,
  DIR_IDS,
  PAY_MIN,
  SERVICE_ARTS,
  SERVICE_DIRS,
  SERVICE_GROUPS,
  cardPrice,
  formatSum,
  isActive,
  type PriceMode,
  type ServiceCard,
  type ServiceDir,
  type ServiceGroup,
  type ServicesAdminView,
} from '@/lib/services';

/* 🗂 10: xizmatlar katalogi — nom, rasm, tavsif, narx tartibi, muddat, natija, ijrochi va holat.
   O'zgarish faqat yangi buyurtmalarga ta'sir qiladi: berilgan buyurtmada o'z shartlari saqlangan. */
const MODE_NAME: Record<PriceMode, string> = {
  agree: 'Kelishiladi',
  fixed: 'Aniq narx',
  from: 'Shu narxdan boshlab',
  page: 'Har sahifasiga',
  hour: 'Har soatiga',
};
type State = 'on' | 'paused' | 'archived';
const STATE_NAME: Record<State, string> = {
  on: 'Ishlayapti',
  paused: 'To‘xtatilgan',
  archived: 'Arxivda',
};
const stateOf = (k: ServiceCard): State => k.state || 'on';
const digits = (v: string) => v.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9);
const group = (v: string) => v.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function ServicesCatalog({
  view,
  onView,
  reload,
}: {
  view: ServicesAdminView;
  onView: (v: ServicesAdminView) => void;
  reload: () => Promise<void>;
}) {
  const { request, toast } = useApp();
  const [show, setShow] = useState<State | 'all'>('all');
  const [edit, setEdit] = useState<ServiceCard | 'new' | null>(null);
  const [ask, setAsk] = useState<{ card: ServiceCard; to: State } | null>(null);
  const [busy, setBusy] = useState(false);
  const count = (s: State | 'all') =>
    s === 'all' ? view.catalog.length : view.catalog.filter((k) => stateOf(k) === s).length;
  const list = view.catalog.filter((k) => show === 'all' || stateOf(k) === show);
  const openOrders = useMemo(() => {
    const n: Record<string, number> = {};
    for (const o of view.orders) if (isActive(o.status)) n[o.kind] = (n[o.kind] || 0) + 1;
    return n;
  }, [view.orders]);
  async function send(input: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      const r = await servicesAct<{ admin: ServicesAdminView }>(request, 'admin', input);
      onView(r.admin);
      toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) {
        setEdit(null);
        await reload();
      }
      return false;
    } finally {
      setBusy(false);
    }
  }
  const setState = async (card: ServiceCard, to: State) => {
    if (
      await send(
        { op: 'serviceState', id: card.id, v: card.v || 0, state: to },
        to === 'on' ? 'Xizmat ochildi.' : to === 'paused' ? 'Xizmat to‘xtatildi.' : 'Arxivlandi.',
      )
    )
      setAsk(null);
  };
  return (
    <section className="sc" aria-label="Xizmatlar katalogi">
      <div className="sc-tools">
        <div className="sc-filters" role="group" aria-label="Holat">
          {(['all', 'on', 'paused', 'archived'] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={show === s}
              className={show === s ? 'is-on' : ''}
              onClick={() => setShow(s)}
            >
              {s === 'all' ? 'Hammasi' : STATE_NAME[s]} <em>{count(s)}</em>
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setEdit('new')}>
          <Plus size={15} aria-hidden="true" /> Xizmat qo‘shish
        </Button>
      </div>
      <p className="muted">
        Yangi narx faqat yangi buyurtmalarga amal qiladi. Berilgan buyurtmalar eski shartda qoladi.
      </p>
      <ul className="sc-list">
        {list.map((k) => {
          const st = stateOf(k);
          return (
            <li key={k.id} className={'is-' + st}>
              <SiteVisual
                className="svc-card-art"
                imageKey={visualPath('services', k.id)}
                icon={k.art}
              />
              <div className="sc-main">
                <b>{k.name[0]}</b>
                <span className={'sc-state is-' + st}>{STATE_NAME[st]}</span>
                <small>
                  {cardPrice(k)} · {k.days || 'muddat kelishiladi'}
                  {k.tariff && !k.tariff.ok ? ' · tarif tasdiqlanmagan' : ''}
                  {k.exec ? ` · ijrochi: ${k.exec.name}` : ''}
                </small>
                <small className="muted">
                  Ochiq buyurtmalar: {openOrders[k.id] || 0} · foydalangan: {k.used}
                </small>
              </div>
              <div className="sc-acts">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEdit(k)}
                  aria-label={'Tahrirlash: ' + k.name[0]}
                >
                  <PencilLine size={14} aria-hidden="true" /> Tahrirlash
                </Button>
                {st === 'on' ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAsk({ card: k, to: 'paused' })}
                    aria-label={'To‘xtatish: ' + k.name[0]}
                  >
                    <Pause size={14} aria-hidden="true" /> To‘xtatish
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void setState(k, 'on')}
                    aria-label={'Ochish: ' + k.name[0]}
                  >
                    <Play size={14} aria-hidden="true" /> Ochish
                  </Button>
                )}
                {st !== 'archived' && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setAsk({ card: k, to: 'archived' })}
                    aria-label={'Arxivlash: ' + k.name[0]}
                  >
                    <Archive size={14} aria-hidden="true" /> Arxiv
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="muted">Bu holatda xizmat yo‘q.</p>}
      {edit && (
        <CardForm
          card={edit === 'new' ? null : edit}
          execs={view.execs}
          busy={busy}
          onClose={() => setEdit(null)}
          save={async (input) => {
            if (await send({ op: 'service', ...input }, 'Saqlandi.')) setEdit(null);
          }}
        />
      )}
      {ask && (
        <Confirm
          title={
            (ask.to === 'paused' ? 'To‘xtatilsinmi: ' : 'Arxivlansinmi: ') + ask.card.name[0] + '?'
          }
          text={
            ask.to === 'paused'
              ? 'Xizmat katalogda ko‘rinadi, lekin yangi buyurtma olinmaydi. Ochiq buyurtmalar davom etadi.'
              : 'Xizmat katalogdan olinadi. Buyurtmalar tarixi saqlanadi, keyin qayta ochish mumkin.'
          }
          count={openOrders[ask.card.id] || 0}
          yes={ask.to === 'paused' ? 'To‘xtatish' : 'Arxivlash'}
          busy={busy}
          onYes={() => void setState(ask.card, ask.to)}
          onClose={() => setAsk(null)}
        />
      )}
    </section>
  );
}

function CardForm({
  card,
  execs,
  busy,
  save,
  onClose,
}: {
  card: ServiceCard | null;
  execs: ServicesAdminView['execs'];
  busy: boolean;
  save: (input: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
}) {
  // takroriy bosishda ikkinchi xizmat yaratilmasin
  const [rid] = useState(() => Math.random().toString(36).slice(2, 12).padEnd(8, '0'));
  const [f, setF] = useState(() => ({
    name: card?.name[0] || '',
    text: card?.text[0] || '',
    result: card?.result?.[0] || '',
    mode: (card?.price.mode || 'agree') as PriceMode,
    amount: card?.price.amount ? group(String(card.price.amount)) : '',
    days: card?.days || '',
    exec: card?.exec?.id || '',
    dirs: (card?.dirs || []) as ServiceDir[],
    group: (card?.group || 'create') as ServiceGroup,
    art: (card?.art || '🚀') as string,
  }));
  const [tariff, setTariff] = useState(() => draftOf(card?.tariff));
  const amount = Number(digits(f.amount)) || 0;
  const study = f.group === 'study';
  const problem =
    f.name.trim().length < 3
      ? 'Xizmat nomini yozing.'
      : f.text.trim().length < 5
        ? 'Qisqa tavsif yozing.'
        : f.result.trim().length < 3
          ? 'Buyurtmachi nima olishini yozing.'
          : f.mode !== 'agree' && (amount < PAY_MIN || amount > BUDGET_MAX)
            ? `Narxni yozing: ${formatSum(PAY_MIN)} dan ${formatSum(BUDGET_MAX)} gacha.`
            : study && !f.dirs.length
              ? 'Kamida bitta yordam turini tanlang.'
              : tariffProblem(tariff);
  const [tried, setTried] = useState(false);
  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    void save({
      ...(card ? { id: card.id } : { rid, group: f.group, art: f.art }),
      v: card?.v || 0,
      name: f.name.trim(),
      text: f.text.trim(),
      result: f.result.trim(),
      price: { mode: f.mode, ...(f.mode === 'agree' ? {} : { amount }) },
      days: f.days.trim(),
      exec: f.exec,
      dirs: study ? f.dirs : [],
      ...(tariff.on || card?.tariff
        ? { tariff: tariff.on ? { ...tariffInput(tariff), approve: tariff.approve } : null }
        : {}),
    });
  }
  return (
    <Sheet title={card ? 'Xizmatni tahrirlash' : 'Yangi xizmat'} onClose={onClose}>
      <form className="sc-form" onSubmit={submit} noValidate>
        <label className="ad-field">
          Nomi
          <input
            className="input"
            maxLength={80}
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </label>
        <label className="ad-field">
          Qisqa tavsif
          <textarea
            className="input"
            rows={2}
            maxLength={240}
            value={f.text}
            onChange={(e) => setF({ ...f, text: e.target.value })}
          />
        </label>
        <label className="ad-field">
          Buyurtmachi nima oladi
          <input
            className="input"
            maxLength={240}
            value={f.result}
            onChange={(e) => setF({ ...f, result: e.target.value })}
          />
        </label>
        <div className="sc-two">
          <label className="ad-field">
            Narx tartibi
            <select
              className="input"
              value={f.mode}
              onChange={(e) => setF({ ...f, mode: e.target.value as PriceMode })}
            >
              {(Object.keys(MODE_NAME) as PriceMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_NAME[m]}
                </option>
              ))}
            </select>
          </label>
          {f.mode !== 'agree' && (
            <label className="ad-field">
              Summa (so‘m)
              <input
                className="input"
                inputMode="numeric"
                value={f.amount}
                onChange={(e) => setF({ ...f, amount: group(digits(e.target.value)) })}
                placeholder="50 000"
              />
            </label>
          )}
          <label className="ad-field">
            Bajarish muddati
            <input
              className="input"
              maxLength={40}
              value={f.days}
              onChange={(e) => setF({ ...f, days: e.target.value })}
              placeholder="2–3 kun"
            />
          </label>
          <label className="ad-field">
            Odatdagi ijrochi
            <select
              className="input"
              value={f.exec}
              onChange={(e) => setF({ ...f, exec: e.target.value })}
            >
              <option value="">Tanlanmagan</option>
              {execs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <TariffForm d={tariff} set={setTariff} />
        {!card && (
          <>
            <label className="ad-field">
              Guruh
              <select
                className="input"
                value={f.group}
                onChange={(e) => setF({ ...f, group: e.target.value as ServiceGroup })}
              >
                {(Object.keys(SERVICE_GROUPS) as ServiceGroup[]).map((g) => (
                  <option key={g} value={g}>
                    {SERVICE_GROUPS[g][0]}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="sc-arts">
              <legend>Rasm</legend>
              {SERVICE_ARTS.map((a) => (
                <label key={a} className={f.art === a ? 'is-on' : ''}>
                  <input
                    type="radio"
                    name="art"
                    checked={f.art === a}
                    onChange={() => setF({ ...f, art: a })}
                    aria-label={'Rasm ' + (SERVICE_ARTS.indexOf(a) + 1)}
                  />
                  <SiteVisual className="svc-card-art" imageKey={'/visuals/pick/' + a} icon={a} />
                </label>
              ))}
            </fieldset>
          </>
        )}
        {study && (
          <fieldset className="sc-dirs">
            <legend>Yordam turlari</legend>
            {DIR_IDS.map((d) => (
              <label key={d}>
                <input
                  type="checkbox"
                  checked={f.dirs.includes(d)}
                  onChange={(e) =>
                    setF({
                      ...f,
                      dirs: e.target.checked ? [...f.dirs, d] : f.dirs.filter((x) => x !== d),
                    })
                  }
                />
                {SERVICE_DIRS[d][0]}
              </label>
            ))}
            <small>
              Baholanadigan ishni foydalanuvchi o‘rniga bajarish xizmati yo‘q — faqat yordam
              turlari.
            </small>
          </fieldset>
        )}
        {card && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => {
              onClose();
              openSiteImageEditor(visualPath('services', card.id), {
                icon: card.art,
                label: card.name[0],
              });
            }}
          >
            <ImagePlus size={15} aria-hidden="true" /> Rasmni almashtirish
          </Button>
        )}
        {tried && problem && (
          <p className="error-state" role="alert">
            {problem}
          </p>
        )}
        <div className="ad-actions">
          <Button type="submit" disabled={busy}>
            Saqlash
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Bekor qilish
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
