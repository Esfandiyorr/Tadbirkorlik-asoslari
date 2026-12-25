'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, Paperclip } from 'lucide-react';
import { Button } from '../ui/button';
import { LoadFail, timeText, useAdminData, useSend } from './kit';
import {
  Facts2,
  Fault,
  actionText,
  nameActions,
  sumInput,
  sumStart,
  sumValue,
  useDo,
} from './finance/common';
import { SampleSheet } from '../care/staff-works';
import { money, toTiyin } from '@/lib/commerce/money';
import { FILE_TYPES, STAGE_LABEL, type OrderStage, type WorkVersion } from '@/lib/services';
import type { CaseDetail } from '@/lib/server/commerce/cases';
import type { CaseOutcome, CaseRow, HelpTopic } from '@/lib/commerce/types';

/* 🛟 16.1-2: «Buyurtma bo'yicha murojaatlar» (#ishlar/murojaat). Faqat shu buyurtmaning shartlari, versiyalari va
   yozishmasi ko'rinadi; qarordan oldin uning pulga va kirish huquqiga ta'siri aytiladi. */
nameActions({
  'case.opened': 'Murojaat ochildi',
  'case.viewed': 'Murojaat ko‘rildi',
  'case.asked': 'Izoh so‘raldi',
  'case.withdrawn': 'Xaridor qaytarib oldi',
  'case.refund': 'Qaytarish tasdiqlandi',
  'case.revise': 'Tuzatishga yuborildi',
  'case.answer': 'Javob berildi',
  'case.rejected': 'Rad etildi',
  'payee.account': 'Hisob raqami yangilandi',
  'payout.asked': 'Pul yechish so‘raldi',
  'payout.viewed': 'So‘rov ko‘rildi',
  'payout.paid': 'Ulush o‘tkazildi',
  'payout.rejected': 'Pul yechish rad etildi',
  'payout.cancelled': 'So‘rov qaytarib olindi',
});
const TOPIC: Record<HelpTopic, string> = {
  quality: 'Ish sifati',
  late: 'Muddat o‘tgan',
  terms: 'Shartga mos emas',
  access: 'Ochilmayapti',
  other: 'Boshqa',
};
const OUT: Record<CaseOutcome, string> = {
  refund: 'Qaytarish tasdiqlangan',
  revise: 'Tuzatishga yuborilgan',
  answer: 'Javob berilgan',
  rejected: 'Rad etilgan',
  withdrawn: 'Qaytarib olingan',
};
const stateText = (c: Pick<CaseRow, 'state' | 'waits' | 'outcome'>) =>
  c.outcome
    ? OUT[c.outcome]
    : c.waits === 'buyer'
      ? 'Xaridor javobi kutilmoqda'
      : c.waits === 'exec'
        ? 'Ijrochi izohi kutilmoqda'
        : 'Qaror kutmoqda';
const tone = (c: Pick<CaseRow, 'state' | 'waits'>) =>
  c.state === 'closed' ? 'paid' : c.waits ? 'question' : 'checking';

export function CasesDesk({ initial = '' }: { initial?: string }) {
  const [closed, setClosed] = useState(false);
  if (initial) return <CasePage id={initial} />;
  return (
    <>
      <div className="fn-seg" role="group" aria-label="Ko‘rinish">
        {(
          [
            [false, 'Ochiq'],
            [true, 'Yopilgan'],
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
      <CaseList key={String(closed)} closed={closed} />
    </>
  );
}
function CaseList({ closed }: { closed: boolean }) {
  const { data, error, busy, load } = useAdminData<{ cases: CaseRow[] }>(
    '/api/order-care?view=desk' + (closed ? '&closed=1' : ''),
  );
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  if (!data.cases.length)
    return (
      <p className="fn-empty">
        {closed ? 'Yopilgan murojaat yo‘q.' : 'Javob kutayotgan murojaat yo‘q.'}
      </p>
    );
  return (
    <ul className="fn-rows">
      {data.cases.map((c) => (
        <li key={c.id}>
          <a href={'#ishlar/murojaat/' + c.id}>
            <span className="fn-row-main">
              <b>{c.buyer}</b>
              <span>{c.title}</span>
              <small>
                {c.type === 'refund' ? 'Pul qaytarish so‘rovi' : 'Murojaat'} · {TOPIC[c.topic]} ·{' '}
                {timeText(c.at)}
              </small>
            </span>
            <span className="fn-row-side">
              {c.amount > 0 && <b>{money(c.amount)}</b>}
              <em className={'px-badge is-' + tone(c)}>{stateText(c)}</em>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
function CasePage({ id }: { id: string }) {
  const { data, error, busy, load } = useAdminData<CaseDetail>(
    '/api/order-care?view=case&id=' + encodeURIComponent(id),
  );
  if (!data)
    return error ? (
      <LoadFail
        text={error.status === 404 ? 'Murojaat topilmadi' : undefined}
        detail={error.status === 404 ? undefined : error.message}
        retry={load}
        busy={!!busy}
      />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return <CaseCard key={data.id + data.v} c={data} reload={load} />;
}

type Mode = '' | 'ask' | 'revise' | 'refund' | 'answer' | 'reject';
const MODES: Record<
  Exclude<Mode, ''>,
  { title: string; label: string; button: string; done: string }
> = {
  ask: {
    title: 'Izoh so‘rash',
    label: 'Savolingiz',
    button: 'Savolni yuborish',
    done: 'Savol yuborildi',
  },
  revise: {
    title: 'Tuzatishga yuborish',
    label: 'Nimani tuzatish kerak? (ikkala tomon ko‘radi)',
    button: 'Tuzatishga yuborish',
    done: 'Ish tuzatishga yuborildi',
  },
  refund: {
    title: 'Pulni qaytarish',
    label: 'Sababi (ikkala tomon ko‘radi)',
    button: 'Qaytarishni tasdiqlash',
    done: 'Qaytarish tasdiqlandi',
  },
  answer: {
    title: 'Javob berib yopish',
    label: 'Javobingiz (ikkala tomon ko‘radi)',
    button: 'Javob berish va yopish',
    done: 'Murojaat yopildi',
  },
  reject: {
    title: 'Rad etish',
    label: 'Sababi (ikkala tomon ko‘radi)',
    button: 'Rad etish',
    done: 'Murojaat rad etildi',
  },
};
function CaseCard({ c, reload }: { c: CaseDetail; reload: () => Promise<void> }) {
  const [mode, setMode] = useState<Mode>('');
  const [show, setShow] = useState<WorkVersion | null>(null);
  const live = c.state !== 'closed';
  const o = c.order,
    m = c.money;
  const works = [...(o?.works || [])].reverse();
  return (
    <article className="fn-claim panel">
      <a className="cb-back" href="#ishlar/murojaat">
        <ArrowLeft size={16} aria-hidden="true" /> Hamma murojaatlar
      </a>
      <header>
        <span>
          <small>
            {c.type === 'refund' ? 'Pul qaytarish so‘rovi' : 'Murojaat'} · {TOPIC[c.topic]} ·{' '}
            {timeText(c.at)}
          </small>
          <h2>{c.title}</h2>
        </span>
        <em className={'px-badge is-' + tone(c)}>{stateText(c)}</em>
      </header>
      <Facts2
        rows={[
          ['Xaridor', c.buyer],
          [c.kind === 'course' ? 'O‘qituvchi' : 'Ijrochi', c.payee || 'biriktirilmagan'],
          ['Buyurtma raqami', m?.no || 'pul olinmagan'],
          ['To‘langan', m ? money(m.received) : ''],
          ['Avval qaytarilgan', m?.returned ? money(m.returned) : ''],
          ['Tasdiqlangan, hali o‘tkazilmagan', m?.held ? money(m.held) : ''],
          [
            c.type === 'refund' ? 'So‘ralgan summa' : 'Bahsli summa',
            c.amount ? <b key="a">{money(c.amount)}</b> : '',
          ],
        ]}
      />
      <ul className="pw-thread">
        <li>
          <small>
            {c.buyer} · {timeText(c.at)}
          </small>
          {c.text}
        </li>
        {c.thread.map((t, i) => (
          <li key={i} className={t.by === 'admin' ? 'is-admin' : ''}>
            <small>
              {t.by === 'admin'
                ? 'Administrator → ' + (t.to === 'exec' ? 'ijrochi' : 'xaridor')
                : t.by === 'exec'
                  ? c.payee || 'Ijrochi'
                  : c.buyer}{' '}
              · {timeText(t.at)}
            </small>
            {t.text}
          </li>
        ))}
        {c.answer && (
          <li className="is-admin">
            <small>Qaror</small>
            {c.answer}
          </li>
        )}
      </ul>
      {!!c.files.length && (
        <ul className="cr-proofs">
          {c.files.map((f) => (
            <li key={f.id}>
              <a
                href={`/api/order-care?case=${encodeURIComponent(c.id)}&file=${encodeURIComponent(f.id)}`}
                target="_blank"
                rel="noreferrer"
              >
                <Paperclip size={14} aria-hidden="true" /> {f.name}
              </a>
            </li>
          ))}
        </ul>
      )}
      {o && (
        <details className="svc-details" open>
          <summary>Shartlar va versiyalar</summary>
          <Facts2
            rows={[
              ['Holati', STAGE_LABEL[o.stage as OrderStage]?.[0] || o.stage],
              [
                'Vazifa',
                <span key="t" className="cr-pre">
                  {o.text}
                </span>,
              ],
              ['Kelishilgan narx', o.total ? money(o.total) : 'kelishilmagan'],
              ['Rozilik', o.agreedAt ? timeText(o.agreedAt) : ''],
              ['Muddat', o.ready],
              [
                'Tuzatishlar',
                o.fixes !== undefined ? `${o.fixUsed || 0} / ${o.fixes} ishlatilgan` : '',
              ],
              ['Topshirilgan', o.deliveredAt ? timeText(o.deliveredAt) : 'hali yo‘q'],
            ]}
          />
          {works.length ? (
            <ul className="cr-versions">
              {works.map((w) => (
                <li key={w.n}>
                  <span>
                    <b>{w.n}-versiya</b>
                    <small>
                      {timeText(w.at)} · {w.shown ? 'mijozga topshirilgan' : 'topshirilmagan'}
                    </small>
                    {w.note && <small>{w.note}</small>}
                    {w.files.map((f) => (
                      <small key={f.id}>
                        {FILE_TYPES[f.ext].icon} {f.name}
                      </small>
                    ))}
                  </span>
                  {!!w.pages.length && (
                    <Button size="sm" variant="outline" onClick={() => setShow(w)}>
                      <Eye size={15} aria-hidden="true" /> Namuna
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">Hali versiya topshirilmagan.</p>
          )}
        </details>
      )}
      {!!o?.msgs.length && (
        <details className="svc-details">
          <summary>Buyurtma yozishmasi · {o.msgs.length}</summary>
          <ul className="pw-thread">
            {o.msgs.map((t, i) => (
              <li key={i} className={t.from === 'team' ? 'is-admin' : ''}>
                <small>
                  {t.from === 'team' ? 'Jamoa' : c.buyer} · {timeText(t.at)}
                </small>
                {t.text}
              </li>
            ))}
          </ul>
        </details>
      )}
      {live && c.own && (
        <p className="fn-warn" role="status">
          Bu murojaat o‘z ishingizga tegishli. Qarorni boshqa administrator chiqaradi.
        </p>
      )}
      {live && !c.own && !mode && <Choices c={c} onPick={setMode} />}
      {live && !c.own && mode && (
        <DecideForm key={mode} c={c} mode={mode} reload={reload} onBack={() => setMode('')} />
      )}
      {!!c.before.length && (
        <p className="pw-note">
          Shu buyurtma bo‘yicha oldingi murojaatlar:{' '}
          {c.before
            .map((b) => `${OUT[b.outcome as CaseOutcome] || b.outcome} (${timeText(b.at)})`)
            .join(', ')}
          .
        </p>
      )}
      <details className="svc-details">
        <summary>Ko‘rish va qaror tarixi · {c.history.length}</summary>
        <ul className="fn-log">
          {c.history.map((h, i) => (
            <li key={i}>
              <small>
                {timeText(h.at)} · {h.by || '—'}
              </small>
              <span>
                {actionText(h.action)}
                {h.reason && `: ${h.reason}`}
              </span>
            </li>
          ))}
        </ul>
      </details>
      {show && o && (
        <SampleSheet
          product={c.product}
          shown={show}
          title={show.n + '-versiya namunasi'}
          onClose={() => setShow(null)}
        />
      )}
    </article>
  );
}
/** Bitta asosiy tugma: so'rovning o'ziga mos qaror; qolganlari ikkinchi darajali. */
function Choices({ c, onPick }: { c: CaseDetail; onPick: (m: Mode) => void }) {
  const canRefund = !!c.money && c.money.max > 0 && c.finance;
  const canRevise = c.kind === 'service' && !!c.order && c.order.stage !== 'cancel';
  const main: Mode =
    c.type === 'refund' && canRefund
      ? 'refund'
      : canRevise && !!c.order?.works.length
        ? 'revise'
        : 'answer';
  const list: { id: Mode; name: string; on: boolean }[] = [
    { id: 'refund', name: 'Pulni qaytarish', on: canRefund },
    { id: 'revise', name: 'Tuzatishga yuborish', on: canRevise },
    { id: 'ask', name: 'Izoh so‘rash', on: true },
    { id: 'answer', name: 'Javob berib yopish', on: true },
    { id: 'reject', name: 'Rad etish', on: true },
  ];
  return (
    <>
      <div className="ad-actions">
        {[...list]
          .filter((x) => x.on)
          .sort((a, b) => Number(b.id === main) - Number(a.id === main))
          .map((x) => (
            <Button
              key={x.id}
              variant={x.id === main ? 'default' : 'outline'}
              onClick={() => onPick(x.id)}
            >
              {x.name}
            </Button>
          ))}
      </div>
      {!!c.money && c.money.max > 0 && !c.finance && (
        <p className="pw-note">
          Pul qaytarishni faqat moliyaviy vakolati bor administrator tasdiqlaydi.
        </p>
      )}
    </>
  );
}
type Effect = {
  max: number;
  ok: boolean;
  full: boolean;
  payee: number;
  platform: number;
  surplus: number;
  closes: boolean;
};
function DecideForm({
  c,
  mode,
  reload,
  onBack,
}: {
  c: CaseDetail;
  mode: Exclude<Mode, ''>;
  reload: () => Promise<void>;
  onBack: () => void;
}) {
  const M = MODES[mode];
  const send = useSend();
  const { run, busy, error } = useDo(reload);
  const [text, setText] = useState('');
  const [to, setTo] = useState<'buyer' | 'exec'>(c.payee ? 'exec' : 'buyer');
  const [sum, setSum] = useState(sumStart(c.amount || c.money?.max || 0));
  const [keep, setKeep] = useState(false);
  const [fx, setFx] = useState<Effect | null>(null);
  const [fxError, setFxError] = useState('');
  const value = sumValue(sum);
  useEffect(() => {
    if (mode !== 'refund' || value <= 0) return setFx(null);
    let live = true;
    const t = setTimeout(() => {
      send<Effect>(`/api/order-care?view=preview&id=${encodeURIComponent(c.id)}&sum=${value}`).then(
        (v) => live && (setFx(v), setFxError('')),
        (e: Error) => live && (setFx(null), setFxError(e.message)),
      );
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [mode, value, c.id, send]);
  const over = !!c.money && toTiyin(value) > c.money.max;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await run(
      {
        op: 'decide',
        act: mode,
        id: c.id,
        v: c.v,
        text: text.trim(),
        ...(mode === 'ask' ? { to } : {}),
        ...(mode === 'refund' ? { sum: value, keep: !!fx?.closes && keep } : {}),
      },
      M.done,
      '/api/order-care',
    );
    if (ok) onBack();
  };
  return (
    <form className="fn-form" onSubmit={submit}>
      <h3>{M.title}</h3>
      {mode === 'ask' && c.payee && (
        <div className="fn-seg" role="group" aria-label="Kimdan">
          {(
            [
              ['exec', c.kind === 'course' ? 'O‘qituvchidan' : 'Ijrochidan'],
              ['buyer', 'Xaridordan'],
            ] as const
          ).map(([v, name]) => (
            <button
              key={v}
              type="button"
              className={to === v ? 'on' : ''}
              aria-pressed={to === v}
              onClick={() => setTo(v)}
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {mode === 'refund' && (
        <label className="ad-field">
          Qaytariladigan summa (so‘m)
          <input
            className="input"
            inputMode="decimal"
            required
            value={sum}
            aria-invalid={over || undefined}
            onChange={(e) => setSum(sumInput(e.target.value))}
          />
          <small>
            Ko‘pi bilan {money(c.money?.max || 0)}: to‘langan puldan avvalgi qaytarishlar ayrilgan.
          </small>
        </label>
      )}
      <label className="ad-field">
        {M.label}
        <textarea
          required
          minLength={3}
          maxLength={mode === 'refund' ? 300 : 500}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {mode === 'refund' && fx?.closes && (
        <label className="fn-check">
          <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          Pul to‘liq qaytsa ham {c.kind === 'course' ? 'kurs' : 'fayllar'} ochiq qolsin
        </label>
      )}
      {mode === 'refund' && fx?.ok && (
        <div className="fn-effect">
          <b>Tasdiqlansa:</b>
          <ul>
            <li>
              {c.payee || 'Ijrochi'} ulushidan {money(fx.payee)}, platforma qismidan{' '}
              {money(fx.platform)} ayriladi.
            </li>
            <li>
              {fx.closes && !keep
                ? c.kind === 'course'
                  ? 'Pul to‘liq qaytadi: kurs yopiladi. Natijalari va ballari saqlanadi.'
                  : 'Pul to‘liq qaytadi: asl fayllar yana yopiladi.'
                : 'Kirish huquqi saqlanadi.'}
            </li>
            <li>Boshqa xaridlari, bepul berilgan huquqlari va ballari o‘zgarmaydi.</li>
            <li>
              Pul o‘zi o‘tkazilmaydi: bankda qaytargach, «Moliya → Qaytarish»da «Pul qaytarildi» deb
              yozasiz.
            </li>
          </ul>
        </div>
      )}
      {mode === 'revise' && (
        <div className="fn-effect">
          <b>Yuborilsa:</b>
          <ul>
            <li>Buyurtma ishga qaytadi va yangi muddat qo‘yiladi.</li>
            <li>Mijozning bepul tuzatish hisobidan ketmaydi.</li>
            <li>Ushlab turilgan summa bo‘shaydi, pul qaytarilmaydi.</li>
          </ul>
        </div>
      )}
      {(mode === 'answer' || mode === 'reject') && c.amount > 0 && (
        <p className="pw-note">Yopilsa, ushlab turilgan {money(c.amount)} bo‘shaydi.</p>
      )}
      <Fault text={error || (mode === 'refund' ? fxError : '')} />
      <div className="ad-actions">
        <Button
          type="submit"
          variant={mode === 'reject' ? 'danger' : 'default'}
          disabled={busy || text.trim().length < 3 || (mode === 'refund' && (value <= 0 || over))}
        >
          {M.button}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onBack}>
          Orqaga
        </Button>
      </div>
    </form>
  );
}
