'use client';
import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../ui/button';
import { CopyRow } from '../pay/window';
import { LoadFail, timeText, useAdminData } from './kit';
import { BankFacts, Facts2, Fault, factsBody, factsReady, newFacts, useDo } from './finance/common';
import { money } from '@/lib/commerce/money';
import type { PayoutState, PayoutTask } from '@/lib/commerce/types';

/* 💸 16.1-3: «Pul yechish so'rovlari» (#ishlar/yechish). Pul avtomatik ketmaydi: administrator bankda o'tkazib,
   operatsiya raqamini bir marta yozadi. Rad etilsa — sabab bilan, summa shu zahoti bo'shaydi. */
const STATE: Record<PayoutState, string> = {
  asked: 'Kutmoqda',
  paid: 'O‘tkazilgan',
  rejected: 'Rad etilgan',
  cancelled: 'Qaytarib olingan',
};
const tone = (s: PayoutState) =>
  s === 'asked' ? 'checking' : s === 'paid' ? 'paid' : s === 'rejected' ? 'rejected' : 'open';

export function PayoutsDesk({ initial = '' }: { initial?: string }) {
  const [closed, setClosed] = useState(false);
  if (initial) return <PayoutPage id={initial} />;
  return (
    <>
      <div className="fn-seg" role="group" aria-label="Ko‘rinish">
        {(
          [
            [false, 'Kutayotganlar'],
            [true, 'Qaror qilinganlar'],
          ] as const
        ).map(([v, name]) => (
          <button
            key={name}
            type="button"
            className={closed === v ? 'on' : ''}
            aria-pressed={closed === v}
            onClick={() => setClosed(v)}
          >
            {name}
          </button>
        ))}
      </div>
      <PayoutList key={String(closed)} closed={closed} />
    </>
  );
}
function PayoutList({ closed }: { closed: boolean }) {
  const { data, error, busy, load } = useAdminData<{ payouts: PayoutTask[] }>(
    '/api/earnings?view=desk' + (closed ? '&closed=1' : ''),
  );
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  if (!data.payouts.length)
    return (
      <p className="fn-empty">
        {closed ? 'Hali qaror qilingan so‘rov yo‘q.' : 'Kutayotgan so‘rov yo‘q.'}
      </p>
    );
  return (
    <ul className="fn-rows">
      {data.payouts.map((w) => (
        <li key={w.id}>
          <a href={'#ishlar/yechish/' + w.id}>
            <span className="fn-row-main">
              <b>{w.who}</b>
              <span>{w.hint}</span>
              <small>
                {timeText(w.at)}
                {w.reason && ' · ' + w.reason}
                {w.op && ' · № ' + w.op}
              </small>
            </span>
            <span className="fn-row-side">
              <b>{money(w.amount)}</b>
              <em className={'px-badge is-' + tone(w.state)}>{STATE[w.state]}</em>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
function PayoutPage({ id }: { id: string }) {
  const { data, error, busy, load } = useAdminData<PayoutTask>(
    '/api/earnings?view=one&id=' + encodeURIComponent(id),
  );
  if (!data)
    return error ? (
      <LoadFail
        text={error.status === 404 ? 'So‘rov topilmadi' : undefined}
        detail={error.status === 404 ? undefined : error.message}
        retry={load}
        busy={!!busy}
      />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return <PayoutCard key={data.id + data.v} w={data} reload={load} />;
}
function PayoutCard({ w, reload }: { w: PayoutTask; reload: () => Promise<void> }) {
  const [mode, setMode] = useState<'' | 'paid' | 'refuse'>('');
  const [facts, setFacts] = useState(() => newFacts(w.amount));
  const [reason, setReason] = useState('');
  const { run, busy, error, setError } = useDo(reload);
  const s = w.sums;
  const go = (m: typeof mode) => {
    setError('');
    setMode(m);
  };
  return (
    <article className="fn-claim panel">
      <a className="cb-back" href="#ishlar/yechish">
        <ArrowLeft size={16} aria-hidden="true" /> Hamma so‘rovlar
      </a>
      <header>
        <span>
          <small>Pul yechish · {timeText(w.at)}</small>
          <h2>{w.who}</h2>
        </span>
        <em className={'px-badge is-' + tone(w.state)}>{STATE[w.state]}</em>
      </header>
      <Facts2
        rows={[
          ['So‘ralgan summa', <b key="a">{money(w.amount)}</b>],
          ['Hisob', w.hint],
          ['Hozirgi jami ulushi', s ? money(s.total) : ''],
          ['Nizoda', s?.dispute ? money(s.dispute) : ''],
          ['Avval o‘tkazilgan', s?.paid ? money(s.paid) : ''],
          ['Bank operatsiyasi', w.op],
          ['Sababi', w.reason],
          ['Qaror vaqti', w.decidedAt ? timeText(w.decidedAt) : ''],
        ]}
      />
      {w.to && (
        <div className="pw-where">
          <CopyRow big name="O‘tkaziladigan summa" value={money(w.amount)} />
          <CopyRow name="Kimga" value={w.to.holder} />
          <CopyRow name="Bank" value={w.to.bank} />
          <CopyRow name="Hisob yoki karta raqami" value={w.to.account} />
          <p className="pw-note">
            Rekvizit faqat shu sahifada ko‘rinadi, kim ochgani tarixga yoziladi. Pul o‘zi ketmaydi —
            avval bank ilovasida o‘tkazing.
          </p>
        </div>
      )}
      {w.state === 'asked' && !mode && (
        <div className="ad-actions">
          <Button onClick={() => go('paid')}>Bankda o‘tkazdim</Button>
          <Button variant="outline" onClick={() => go('refuse')}>
            Rad etish
          </Button>
        </div>
      )}
      {mode === 'paid' && (
        <form
          className="fn-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                { op: 'paid', id: w.id, v: w.v, ...factsBody(facts) },
                'O‘tkazma yozildi',
                '/api/earnings',
              )
            )
              setMode('');
          }}
        >
          <h3>O‘tkazmani yozish</h3>
          <BankFacts
            value={facts}
            onChange={setFacts}
            amountText="O‘tkazilgan summa (so‘m)"
            checkText="Bankda pul ketganini tekshirdim"
          />
          <Fault text={error} />
          <div className="ad-actions">
            <Button type="submit" disabled={busy || !factsReady(facts)}>
              O‘tkazildi deb yozish
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => go('')}>
              Orqaga
            </Button>
          </div>
        </form>
      )}
      {mode === 'refuse' && (
        <form
          className="fn-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                { op: 'refuse', id: w.id, v: w.v, reason: reason.trim() },
                'So‘rov rad etildi',
                '/api/earnings',
              )
            )
              setMode('');
          }}
        >
          <h3>Rad etish</h3>
          <label className="ad-field">
            Qisqa sabab (so‘ragan odam ko‘radi)
            <textarea
              required
              minLength={3}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Masalan: hisob raqami boshqa odamga tegishli. To‘g‘rilab qayta yuboring."
            />
            <small>Summa shu zahoti «Yechish mumkin»ga qaytadi.</small>
          </label>
          <Fault text={error} />
          <div className="ad-actions">
            <Button type="submit" variant="danger" disabled={busy || reason.trim().length < 3}>
              Rad etish
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => go('')}>
              Orqaga
            </Button>
          </div>
        </form>
      )}
    </article>
  );
}
