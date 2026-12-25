'use client';
import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '../../ui/button';
import { LoadFail, Sheet, timeText, useAdminData, useSend } from '../kit';
import {
  BankFacts,
  Fault,
  actionText,
  factsBody,
  factsReady,
  newFacts,
  sumInput,
  sumStart,
  sumValue,
  useDo,
} from './common';
import { money } from '@/lib/commerce/money';
import {
  METHODS,
  METHOD_TITLE,
  type Decision,
  type FinanceDesk,
  type FoundPurchase,
} from '@/lib/commerce/types';

/* ↩️ 15/16.1-2: qaytarish. Avval tasdiqlanadi (summa band bo'ladi), keyin bankda o'tkazilib, bir marta qayd etiladi. */
const STATE: Record<FoundPurchase['state'], string> = {
  open: 'To‘lanmagan',
  paid: 'To‘langan',
  refunded: 'Qaytarilgan',
  cancelled: 'Bekor qilingan',
};
export function RefundsPanel() {
  const { data, error, busy, load } = useAdminData<FinanceDesk>('/api/finance');
  const send = useSend();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<FoundPurchase[] | null>(null);
  const [fault, setFault] = useState('');
  const [pick, setPick] = useState<FoundPurchase | null>(null);
  const [history, setHistory] = useState<FoundPurchase | null>(null);
  const [done, setDone] = useState<FinanceDesk['refunds'][number] | null>(null);
  const [off, setOff] = useState<FinanceDesk['refunds'][number] | null>(null);
  const find = async (text = q) => {
    try {
      setFound(
        (
          await send<{ found: FoundPurchase[] }>(
            '/api/finance?view=find&q=' + encodeURIComponent(text),
          )
        ).found,
      );
      setFault('');
    } catch (e) {
      setFault((e as Error).message);
    }
  };
  const again = async () => {
    await load();
    if (found) await find();
  };
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  const row = (p: FoundPurchase) => (
    <li key={p.id}>
      <span className="fn-row-main">
        <b>{p.title}</b>
        <span>{p.buyer}</span>
        <small>
          {p.no} · {timeText(p.at)} · {STATE[p.state]}
          {p.returned > 0 && ' · qaytarilgan: ' + money(p.returned)}
        </small>
      </span>
      <span className="fn-row-side">
        <b>{money(p.received)}</b>
        {p.surplus > 0 && <small className="fn-diff">ortiqcha: {money(p.surplus)}</small>}
        <span className="ad-actions">
          <Button size="sm" variant="ghost" onClick={() => setHistory(p)}>
            Tarix
          </Button>
          {p.free > 0 && (
            <Button size="sm" variant="outline" onClick={() => setPick(p)}>
              Pul qaytarish
            </Button>
          )}
        </span>
      </span>
    </li>
  );
  return (
    <div className="fn-report">
      <section className="panel fn-ops" aria-labelledby="fn-ref-h">
        <h3 id="fn-ref-h">Tasdiqlangan, pul hali qaytarilmagan</h3>
        {!data.refunds.length && <p className="muted">Hozir yo‘q.</p>}
        <ul className="fn-rows is-plain">
          {data.refunds.map((r) => (
            <li key={r.id}>
              <span className="fn-row-main">
                <b>{r.title}</b>
                <span>{r.buyer}</span>
                <small>
                  {r.no} · {timeText(r.at)} · {r.reason}
                </small>
              </span>
              <span className="fn-row-side">
                <b>{money(r.amount)}</b>
                <span className="ad-actions">
                  <Button size="sm" onClick={() => setDone(r)}>
                    Pul qaytarildi
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setOff(r)}>
                    Bekor qilish
                  </Button>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel fn-ops" aria-labelledby="fn-sur-h">
        <h3 id="fn-sur-h">Ortiqcha tushumlar</h3>
        {!data.surplus.length && <p className="muted">Ortiqcha yoki ikkinchi tushum yo‘q.</p>}
        <ul className="fn-rows is-plain">{data.surplus.map(row)}</ul>
      </section>
      <section className="panel fn-ops" aria-labelledby="fn-find-h">
        <h3 id="fn-find-h">Xaridni topish</h3>
        <form
          className="ad-search"
          onSubmit={(e) => {
            e.preventDefault();
            void find();
          }}
        >
          <input
            value={q}
            minLength={2}
            aria-label="Buyurtma raqami yoki ism"
            placeholder="US-XXXXXXXX yoki ism"
            onChange={(e) => setQ(e.target.value)}
          />
          <Button type="submit" variant="outline" disabled={q.trim().length < 2}>
            <Search size={16} aria-hidden="true" /> Topish
          </Button>
        </form>
        <Fault text={fault} />
        {found && !found.length && <p className="muted">Hech narsa topilmadi.</p>}
        {found && <ul className="fn-rows is-plain">{found.map(row)}</ul>}
      </section>
      {pick && <RefundSheet p={pick} onClose={() => setPick(null)} onDone={again} />}
      {history && <HistorySheet p={history} onClose={() => setHistory(null)} />}
      {done && <DoneSheet r={done} onClose={() => setDone(null)} onDone={again} />}
      {off && <OffSheet r={off} onClose={() => setOff(null)} onDone={again} />}
    </div>
  );
}

export type Preview = {
  max: number;
  ok: boolean;
  full: boolean;
  payee: number;
  platform: number;
  surplus: number;
  closes: boolean;
};
/** Qarordan oldingi aniq hisob: kimning ulushidan qancha ayriladi, kirish huquqiga nima bo'ladi. */
export function RefundEffect({
  purchase,
  sum,
  kind,
  keep,
}: {
  purchase: string;
  sum: number;
  kind: 'course' | 'service';
  keep: boolean;
}) {
  const send = useSend();
  const [v, setV] = useState<Preview | null>(null);
  useEffect(() => {
    if (!(sum > 0)) return setV(null);
    let live = true;
    const t = setTimeout(
      () =>
        void send<Preview>(`/api/finance?view=refund&id=${purchase}&sum=${sum}`)
          .then((x) => live && setV(x))
          .catch(() => live && setV(null)),
      250,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [send, purchase, sum]);
  if (!v) return null;
  if (!v.ok) return <p className="fn-warn">Ko‘pi bilan {money(v.max)} qaytarish mumkin.</p>;
  return (
    <div className="fn-effect">
      <b>Qaytarilsa:</b>
      <ul>
        {v.surplus > 0 && <li>Ortiqcha tushumdan: {money(v.surplus)}</li>}
        {v.payee > 0 && (
          <li>
            {kind === 'course' ? 'O‘qituvchi' : 'Ijrochi'} ulushidan: {money(v.payee)}
          </li>
        )}
        {v.platform > 0 && <li>UniStay ulushidan: {money(v.platform)}</li>}
        <li>
          {v.closes && !keep
            ? kind === 'course'
              ? 'Pul to‘liq qaytadi — bu kurs faqat shu akkauntda yopiladi. Boshqa kurslar, bepul ruxsat va ballar joyida qoladi.'
              : 'Pul to‘liq qaytadi — bu buyurtmaning asl fayllari yopiladi.'
            : 'Kirish huquqi saqlanadi.'}
        </li>
      </ul>
    </div>
  );
}
function RefundSheet({
  p,
  onClose,
  onDone,
}: {
  p: FoundPurchase;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [amount, setAmount] = useState(sumStart(p.surplus || p.free));
  const [reason, setReason] = useState('');
  const [keep, setKeep] = useState(false);
  const { run, busy, error } = useDo(onDone);
  const sum = sumValue(amount);
  return (
    <Sheet title="Pul qaytarish" onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(
              { op: 'refund', purchase: p.id, amount: sum, reason: reason.trim(), keep },
              'Qaytarish tasdiqlandi. Endi pulni bankda o‘tkazing.',
            )
          )
            onClose();
        }}
      >
        <p className="ad-text">
          {p.title} · {p.buyer} · {p.no}. Qaytarish mumkin: <b>{money(p.free)}</b>
        </p>
        <label className="ad-field">
          Summa (so‘m)
          <input
            required
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(sumInput(e.target.value))}
          />
        </label>
        <label className="ad-field">
          Sabab
          <textarea
            required
            minLength={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <label className="fn-check">
          <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          To‘liq qaytarilsa ham kirish huquqi qolsin
        </label>
        <RefundEffect purchase={p.id} sum={sum} kind={p.kind} keep={keep} />
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" disabled={busy || !(sum > 0) || reason.trim().length < 3}>
            Qaytarishni tasdiqlash
          </Button>
        </div>
        <p className="pw-note">
          Tizim pul o‘tkazmaydi. Bankda o‘zingiz o‘tkazib, «Pul qaytarildi»ni bosganingizdan keyin
          hisobotga yoziladi.
        </p>
      </form>
    </Sheet>
  );
}
function DoneSheet({
  r,
  onClose,
  onDone,
}: {
  r: FinanceDesk['refunds'][number];
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [facts, setFacts] = useState(() => newFacts(r.amount));
  const [method, setMethod] = useState('bank');
  const { run, busy, error } = useDo(onDone);
  return (
    <Sheet title="Pul qaytarildi" onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(
              { op: 'refundDone', id: r.id, method, ...factsBody(facts) },
              'Qaytarish qayd etildi',
            )
          )
            onClose();
        }}
      >
        <p className="ad-text">
          {r.title} · {r.buyer} · {r.no}
        </p>
        <label className="ad-field">
          Qaysi yo‘l bilan qaytarildi
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_TITLE[m]}
              </option>
            ))}
          </select>
        </label>
        <BankFacts
          value={facts}
          onChange={setFacts}
          amountText="Qaytarilgan summa (so‘m)"
          checkText="Bankdan pul chiqqanini tekshirdim"
        />
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" disabled={busy || !factsReady(facts)}>
            Qayd etish
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
function OffSheet({
  r,
  onClose,
  onDone,
}: {
  r: FinanceDesk['refunds'][number];
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const { run, busy, error } = useDo(onDone);
  return (
    <Sheet title="Qaytarishni bekor qilish" onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run({ op: 'refundOff', id: r.id, reason: reason.trim() }, 'Bekor qilindi'))
            onClose();
        }}
      >
        <p className="ad-text">
          {money(r.amount)} — {r.title}. Pul hali bankdan chiqmagan bo‘lsagina bekor qiling.
        </p>
        <label className="ad-field">
          Sabab
          <textarea
            required
            minLength={3}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" variant="danger" disabled={busy || reason.trim().length < 3}>
            Bekor qilish
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
function HistorySheet({ p, onClose }: { p: FoundPurchase; onClose: () => void }) {
  const { data, error, busy, load } = useAdminData<{ log: Decision[] }>(
    '/api/finance?view=history&id=' + p.id,
  );
  return (
    <Sheet title={'Tarix: ' + p.no} onClose={onClose}>
      {error && <LoadFail detail={error.message} retry={load} busy={!!busy} />}
      {data && <DecisionList log={data.log} />}
    </Sheet>
  );
}
export function DecisionList({ log }: { log: Decision[] }) {
  if (!log.length) return <p className="muted">Hali yozuv yo‘q.</p>;
  return (
    <ul className="fn-log">
      {log.map((d) => (
        <li key={d.id}>
          <b>{actionText(d.action)}</b>
          {d.reason && <span>{d.reason}</span>}
          <small>
            № {d.id} · {timeText(d.at)} · {d.by || 'tizim'}
          </small>
        </li>
      ))}
    </ul>
  );
}
