'use client';
import { useState } from 'react';
import { ArrowRight, LockKeyhole, UserRoundCheck } from 'lucide-react';
import { Button } from '../ui/button';
import { StageNow, StageTrack, Terms } from '../order-stage';
import { MoveAsk } from '../service-deal';
import { timeText } from '../admin/kit';
import { UNITS } from '@/lib/service-tariff';
import {
  BUDGET_MAX,
  PAY_MIN,
  formatSum,
  type AdminOrder,
  type OrderStage,
  type ServicesAdminView,
} from '@/lib/services';

/* 🧭 10: administratorda buyurtmaning boshqaruvi — bosqich, narx, ijrochi va ichki izohlar.
   Har bir amal brauzer ko'rgan holat bilan yuboriladi: boshqa administrator o'zgartirgan bo'lsa server 409 qaytaradi. */
type Act = (input: Record<string, unknown>, key: string, done?: string) => Promise<boolean>;

const digits = (v: string) => v.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9);
const group = (v: string) => v.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function OrderDesk({
  order: o,
  execs,
  act,
  busy,
}: {
  order: AdminOrder;
  execs: ServicesAdminView['execs'];
  act: Act;
  busy: boolean;
}) {
  const [total, setTotal] = useState(
    o.offer?.total || o.total ? group(String(o.offer?.total || o.total)) : '',
  );
  const [offer, setOffer] = useState({
    ready: o.offer?.ready || o.ready || '',
    fixes: String(o.offer?.fixes ?? o.fixes ?? ''),
    result: o.offer?.result || '',
  });
  const sum = Number(digits(total)) || 0;
  const badSum = !!total && (sum < PAY_MIN || sum > BUDGET_MAX);
  const working = o.status === 'work';
  // to'lov yoki natijadan keyin narx o'zgarmaydi; sinov tarifida narx qat'iy
  const canPrice = working && !o.trial && !o.paidAt && !o.payOk && !o.deliveredAt;
  const wait = !!o.total && !o.agreedAt;
  const same =
    sum === (o.offer?.total ?? o.total ?? 0) &&
    offer.ready === (o.offer?.ready || o.ready || '') &&
    offer.fixes === String(o.offer?.fixes ?? o.fixes ?? '') &&
    offer.result === (o.offer?.result || '');
  const go = (to: OrderStage, done: string) =>
    void act(
      {
        op: 'stage',
        to,
        was: o.stage,
        ...(to === 'accepted' && canPrice && sum && sum !== o.total ? { total: sum } : {}),
      },
      'stage',
      done,
    );
  const next: Partial<Record<OrderStage, [OrderStage, string, string]>> = {
    new: ['seen', 'Ko‘rib chiqishni boshlash', 'Ko‘rib chiqilmoqda.'],
    seen: ['accepted', 'Qabul qilish', 'Buyurtma qabul qilindi.'],
    accepted: ['work', 'Ishni boshlash', 'Ish boshlandi.'],
    work: ['check', 'Tekshirishga o‘tkazish', 'Tekshirishga o‘tdi.'],
    check: ['work', 'Ishga qaytarish', 'Ishga qaytarildi.'],
  };
  const step = next[o.stage];
  return (
    <section className="od" aria-label="Buyurtma boshqaruvi">
      <StageTrack stage={o.stage} />
      {o.status !== 'done' && <StageNow stage={o.stage} />}
      {o.terms && (
        <Terms
          price={o.terms.price}
          days={o.terms.days}
          result={o.terms.result}
          dir={o.terms.dir}
        />
      )}
      {canPrice && (
        <form
          className="od-price"
          onSubmit={(e) => {
            e.preventDefault();
            void act(
              {
                op: 'total',
                total: sum || null,
                was: o.total || null,
                ...(sum && offer.ready ? { ready: offer.ready } : {}),
                ...(sum && offer.fixes !== '' ? { fixes: Number(offer.fixes) } : {}),
                ...(sum && offer.result.trim().length > 2 ? { result: offer.result.trim() } : {}),
              },
              'total',
              sum ? 'Narx buyurtmachiga yuborildi.' : 'Narx olib tashlandi.',
            );
          }}
        >
          <label className="ad-field">
            Umumiy narx (so‘m)
            <input
              className="input"
              inputMode="numeric"
              value={total}
              onChange={(e) => setTotal(group(digits(e.target.value)))}
              placeholder="Kelishilmagan"
              aria-invalid={badSum || undefined}
            />
          </label>
          <Button type="submit" size="sm" variant="outline" disabled={busy || badSum || same}>
            Narxni saqlash
          </Button>
          <details className="od-more" open={!!(o.offer?.ready || o.offer?.result) || undefined}>
            <summary>Muddat, tuzatish va natija</summary>
            <label className="ad-field">
              Tayyor bo‘ladigan kun
              <input
                className="input"
                type="date"
                min={today()}
                value={offer.ready}
                onChange={(e) => setOffer({ ...offer, ready: e.target.value })}
              />
            </label>
            <label className="ad-field">
              Bepul tuzatishlar soni
              <input
                className="input"
                inputMode="numeric"
                value={offer.fixes}
                onChange={(e) =>
                  setOffer({ ...offer, fixes: e.target.value.replace(/\D/g, '').slice(0, 2) })
                }
              />
            </label>
            <label className="ad-field">
              Buyurtmachi nima oladi
              <input
                className="input"
                maxLength={240}
                value={offer.result}
                onChange={(e) => setOffer({ ...offer, result: e.target.value })}
              />
            </label>
          </details>
        </form>
      )}
      {!!o.total && (
        <p className={'od-agree' + (wait ? ' is-wait' : '')}>
          {wait
            ? `${formatSum(o.total)} — buyurtmachi hali tasdiqlamagan. Ish tasdiqdan keyin boshlanadi.`
            : `Kelishilgan narx: ${formatSum(o.total)}` +
              (o.ready ? ` · muddat ${o.ready}` : '') +
              (o.fixes !== undefined ? ` · tuzatish ${o.fixUsed || 0}/${o.fixes}` : '')}
        </p>
      )}
      {!wait && o.offer && (
        <p className="od-agree is-wait">
          Yangi taklif {formatSum(o.offer.total)} rozilik kutmoqda. Ungacha avvalgi kelishuv kuchda.
        </p>
      )}
      {o.deal?.quote && (
        <p className="muted">
          Tarif bo‘yicha: {o.deal.quote.qty} {UNITS[o.deal.quote.unit][0]}
          {o.deal.quote.lines
            .filter((l) => l.k !== 'base')
            .map((l) => ` + ${l.k === 'rush' ? 'shoshilinch' : l.name![0]}`)
            .join('')}
        </p>
      )}
      <Side order={o} act={act} busy={busy} />
      {working && (
        <div className="od-row">
          {o.stage === 'new' && (
            <Button
              size="sm"
              disabled={busy || badSum}
              onClick={() => go('accepted', 'Buyurtma qabul qilindi.')}
            >
              Qabul qilish
            </Button>
          )}
          {step && (
            <Button
              size="sm"
              variant={o.stage === 'new' || o.stage === 'check' ? 'outline' : 'default'}
              disabled={
                busy ||
                (step[0] === 'accepted' && badSum) ||
                (wait && (step[0] === 'work' || step[0] === 'check'))
              }
              onClick={() => go(step[0], step[2])}
            >
              {step[1]} <ArrowRight size={14} aria-hidden="true" />
            </Button>
          )}
        </div>
      )}
      {(o.status === 'work' || o.status === 'review') && (
        <label className="ad-field od-exec">
          <span>
            <UserRoundCheck size={15} aria-hidden="true" /> Ijrochi
          </span>
          <select
            className="input"
            value={o.exec?.id || ''}
            disabled={busy}
            onChange={(e) =>
              void act(
                { op: 'assign', to: e.target.value, was: o.exec?.id || '' },
                'assign',
                e.target.value ? 'Ijrochi biriktirildi.' : 'Ijrochi olib tashlandi.',
              )
            }
          >
            <option value="">Biriktirilmagan</option>
            {o.exec && !execs.some((p) => p.id === o.exec!.id) && (
              <option value={o.exec.id}>{o.exec.name} (vakolati olingan)</option>
            )}
            {execs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <small>Ijrochi faqat shu buyurtmani ko‘radi: to‘lov va aloqa ma’lumoti yashirin.</small>
        </label>
      )}
      <Notes notes={o.notes} act={act} busy={busy} />
    </section>
  );
}

const today = () => new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);

/** ➕ Qo'shimcha xarajat va 📅 yangi muddat: ikkinchi tomon rozi bo'lmaguncha kuchga kirmaydi. */
function Side({ order: o, act, busy }: { order: AdminOrder; act: Act; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ sum: '', why: '', ready: '' });
  const live = o.status === 'work' || o.status === 'review';
  if (!live) return null;
  const sum = Number(digits(f.sum)) || 0;
  const canExtra =
    !o.trial && !!o.total && !!o.agreedAt && !o.offer && !o.extra && !o.paidAt && !o.payOk;
  return (
    <div className="od-side">
      {o.fixAsk && (
        <p className="od-agree is-wait">
          Bepul tuzatishlar tugagan. Buyurtmachi so‘radi: «{o.fixAsk.text}». Narxini qo‘shimcha
          xarajat qilib yuboring.
        </p>
      )}
      {o.extra && (
        <p className="od-agree is-wait">
          Qo‘shimcha xarajat {formatSum(o.extra.sum)} ({o.extra.why}) rozilik kutmoqda.{' '}
          <button
            type="button"
            className="sm-link"
            disabled={busy}
            onClick={() => void act({ op: 'extraOff' }, 'extra', 'So‘rov olib tashlandi.')}
          >
            Olib tashlash
          </button>
        </p>
      )}
      <MoveState order={o} act={act} busy={busy} />
      <div className="od-row">
        {canExtra && !open && (
          <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
            + Qo‘shimcha xarajat so‘rash
          </Button>
        )}
      </div>
      {canExtra && open && (
        <form
          className="sd-move"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await act(
                {
                  op: 'extra',
                  sum,
                  why: f.why.trim(),
                  ...(f.ready ? { ready: f.ready } : {}),
                },
                'extra',
                'Yuborildi. Buyurtmachi rozi bo‘lsa jamiga qo‘shiladi.',
              )
            ) {
              setOpen(false);
              setF({ sum: '', why: '', ready: '' });
            }
          }}
        >
          <label className="ad-field">
            Summa (so‘m)
            <input
              className="input"
              inputMode="numeric"
              value={f.sum}
              onChange={(e) => setF({ ...f, sum: group(digits(e.target.value)) })}
            />
          </label>
          <label className="ad-field">
            Nima uchun
            <input
              className="input"
              maxLength={300}
              value={f.why}
              onChange={(e) => setF({ ...f, why: e.target.value })}
            />
          </label>
          <label className="ad-field">
            Yangi muddat (ixtiyoriy)
            <input
              className="input"
              type="date"
              min={today()}
              value={f.ready}
              onChange={(e) => setF({ ...f, ready: e.target.value })}
            />
          </label>
          <div className="svc-row">
            <Button
              type="submit"
              size="sm"
              disabled={busy || sum < PAY_MIN || sum > BUDGET_MAX || f.why.trim().length < 3}
            >
              Buyurtmachiga yuborish
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
              Bekor
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

/** 📅 Muddat so'rovi holati — administrator va ijrochida bir xil. */
export function MoveState({
  order: o,
  act,
  busy,
}: {
  order: Pick<AdminOrder, 'move' | 'ready' | 'due' | 'status'>;
  act: Act;
  busy: boolean;
}) {
  if (o.status !== 'work' || !(o.ready || o.due)) return null;
  if (!o.move) return <MoveAsk ready={o.ready} act={act} busy={busy ? 'kut' : ''} />;
  if (o.move.by === 'team')
    return (
      <p className="od-agree is-wait">
        Yangi muddat {o.move.to} buyurtmachi javobini kutmoqda. Sababi: {o.move.why}
      </p>
    );
  return (
    <div className="os-price" role="status">
      <b>Buyurtmachi yangi muddat so‘radi: {o.move.to}</b>
      <p>
        {o.ready ? `Hozirgi muddat: ${o.ready}. ` : ''}Sababi: {o.move.why}
      </p>
      <div className="svc-row">
        {([true, false] as const).map((ok) => (
          <Button
            key={String(ok)}
            size="sm"
            variant={ok ? 'default' : 'outline'}
            disabled={busy}
            onClick={() =>
              void act(
                { op: 'moveAnswer', to: o.move!.to, ok },
                'move',
                ok ? 'Yangi muddat kelishildi.' : 'Avvalgi muddat qoldi.',
              )
            }
          >
            {ok ? 'Roziman' : 'Rozi emasman'}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** 🔒 Ichki izohlar: administrator va ijrochi o'zaro yozadi, buyurtmachiga yuborilmaydi. */
export function Notes({
  notes,
  act,
  busy,
}: {
  notes: AdminOrder['notes'];
  act: Act;
  busy: boolean;
}) {
  const [text, setText] = useState('');
  return (
    <details className="od-notes">
      <summary>
        <LockKeyhole size={14} aria-hidden="true" /> Ichki izohlar
        {notes.length ? ` (${notes.length})` : ''}
      </summary>
      <p className="muted">Faqat xodimlar ko‘radi. Buyurtmachiga ko‘rinmaydi.</p>
      {!!notes.length && (
        <ul>
          {notes.map((n) => (
            <li key={n.id}>
              <small>
                {n.by} · {timeText(n.at)}
              </small>
              <p>{n.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await act({ op: 'note', text: text.trim() }, 'note')) setText('');
        }}
      >
        <input
          className="input"
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Izoh yozing"
          aria-label="Ichki izoh"
        />
        <Button type="submit" size="sm" variant="outline" disabled={busy || !text.trim()}>
          Qo‘shish
        </Button>
      </form>
    </details>
  );
}
