'use client';
import { useState } from 'react';
import { ArrowRight, LockKeyhole, UserRoundCheck } from 'lucide-react';
import { Button } from '../ui/button';
import { StageNow, StageTrack, Terms } from '../order-stage';
import { timeText } from '../admin/kit';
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
  const [total, setTotal] = useState(o.total ? group(String(o.total)) : '');
  const sum = Number(digits(total)) || 0;
  const badSum = !!total && (sum < PAY_MIN || sum > BUDGET_MAX);
  const working = o.status === 'work';
  // to'lov yoki natijadan keyin narx o'zgarmaydi; sinov tarifida narx qat'iy
  const canPrice = working && !o.trial && !o.paidAt && !o.payOk && !o.deliveredAt;
  const wait = !!o.total && !o.agreedAt;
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
              { op: 'total', total: sum || null, was: o.total || null },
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
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={busy || badSum || sum === (o.total || 0)}
          >
            Narxni saqlash
          </Button>
        </form>
      )}
      {!!o.total && (
        <p className={'od-agree' + (wait ? ' is-wait' : '')}>
          {wait
            ? `${formatSum(o.total)} — buyurtmachi hali tasdiqlamagan. Ish tasdiqdan keyin boshlanadi.`
            : `Kelishilgan narx: ${formatSum(o.total)}`}
        </p>
      )}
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
