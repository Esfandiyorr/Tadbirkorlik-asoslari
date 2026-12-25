'use client';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { LoadFail, Sheet, timeText, useAdminData } from '../kit';
import { Fault, Reconfirm, sumInput, sumValue, useDo } from './common';
import {
  bpsText,
  money,
  payeeFull,
  percentOff,
  toTiyin,
  type DiscountBy,
} from '@/lib/commerce/money';
import { tashDay } from '@/lib/commerce/time';
import type { ShareRule } from '@/lib/commerce/types';

/* ⚖️ 15/16.1-9: ulush qoidalari. Avval kurs, keyin o'qituvchi (ijrochi), so'ng platforma standarti olinadi.
   Yangi qoida faqat keyingi sotuvlarga: har sotuv o'z kelishuvini o'zida saqlaydi. */
type Rules = {
  rules: ShareRule[];
  people: { id: string; name: string; role: string }[];
  courses: { id: string; title: string }[];
};
export const DISCOUNT_WHO: Record<DiscountBy, string> = {
  shared: 'Ikkalasi: chegirmadan keyingi summa bo‘linadi',
  platform: 'UniStay: o‘qituvchi ulushi to‘liq narxdan (tushgan puldan oshmaydi)',
  payee: 'O‘qituvchi yoki ijrochi: UniStay ulushi to‘liq narxdan',
};
const place = (r: Pick<ShareRule, 'scope' | 'kind' | 'refTitle'>) =>
  r.scope === 'course'
    ? `Kurs: ${r.refTitle}`
    : r.scope === 'person'
      ? `${r.kind === 'course' ? 'O‘qituvchi' : 'Ijrochi'}: ${r.refTitle}`
      : `Platforma standarti (${r.kind === 'course' ? 'kurslar' : 'xizmatlar'})`;
const key = (r: ShareRule) => r.scope + '/' + r.kind + '/' + r.ref;
export function SharesPanel() {
  const { data, error, busy, load } = useAdminData<Rules>('/api/finance?view=shares');
  const [open, setOpen] = useState(false);
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  const now = Date.now();
  const active = new Map<string, ShareRule>();
  // ro'yxat yangisidan eskisiga: birinchi uchragan va boshlangan yozuv — amaldagisi
  for (const r of data.rules) if (r.from <= now && !active.has(key(r))) active.set(key(r), r);
  const live = [...active.values()].filter((r) => r.bps !== null);
  const soon = data.rules.filter((r) => r.from > now);
  return (
    <div className="fn-report">
      <section className="panel fn-ops" aria-labelledby="fn-sh-h">
        <header>
          <h3 id="fn-sh-h">Amaldagi ulushlar</h3>
          <Button size="sm" onClick={() => setOpen(true)}>
            Ulush belgilash
          </Button>
        </header>
        <p className="pw-note">
          Tartib: avval kurs qoidasi, u bo‘lmasa o‘qituvchi yoki ijrochi, u ham bo‘lmasa platforma
          standarti. 0% ham haqiqiy qoida.
        </p>
        {!live.length && (
          <p className="fn-warn">
            Hali ulush belgilanmagan. O‘qituvchisi yoki ijrochisi bor mahsulotni sotish shu
            belgilanmaguncha boshlanmaydi.
          </p>
        )}
        <ul className="fn-rows is-plain">
          {live.map((r) => (
            <li key={r.id}>
              <span className="fn-row-main">
                <b>{place(r)}</b>
                <small>Chegirmani ko‘taradi: {DISCOUNT_WHO[r.discountBy]}</small>
                <small>
                  {timeText(r.from)} dan · {r.by} · {r.reason}
                </small>
              </span>
              <span className="fn-row-side">
                <b>
                  {bpsText(r.bps!)} / {bpsText(10000 - r.bps!)}
                </b>
                <small>sotuvchi / UniStay</small>
              </span>
            </li>
          ))}
        </ul>
      </section>
      {!!soon.length && (
        <section className="panel fn-ops" aria-labelledby="fn-sn-h">
          <h3 id="fn-sn-h">Keyin boshlanadi</h3>
          <ul className="fn-rows is-plain">
            {soon.map((r) => (
              <li key={r.id}>
                <span className="fn-row-main">
                  <b>{place(r)}</b>
                  <small>
                    {timeText(r.from)} dan · {r.by} · {r.reason}
                  </small>
                </span>
                <span className="fn-row-side">
                  <b>{r.bps === null ? 'olib tashlanadi' : bpsText(r.bps)}</b>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <details className="panel fn-ops">
        <summary>O‘zgarishlar tarixi ({data.rules.length})</summary>
        <ul className="fn-log">
          {data.rules.map((r) => (
            <li key={r.id}>
              <b>
                {place(r)} — {r.bps === null ? 'qoida olib tashlandi' : bpsText(r.bps)}
              </b>
              <span>{r.reason}</span>
              <small>
                № {r.id} · {timeText(r.at)} · {r.by} · amal qiladi: {timeText(r.from)} dan
              </small>
            </li>
          ))}
        </ul>
      </details>
      {open && <ShareSheet data={data} onClose={() => setOpen(false)} onDone={load} />}
    </div>
  );
}
function ShareSheet({
  data,
  onClose,
  onDone,
}: {
  data: Rules;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [where, setWhere] = useState('platform:course');
  const [ref, setRef] = useState('');
  const [percent, setPercent] = useState('');
  const [off, setOff] = useState(false);
  const [by, setBy] = useState<DiscountBy>('shared');
  const [from, setFrom] = useState('');
  const [reason, setReason] = useState('');
  const [secret, setSecret] = useState({ password: '', code: '' });
  const [price, setPrice] = useState('100 000');
  const [cut, setCut] = useState('');
  const { run, busy, error } = useDo(onDone);
  const [scope, kind] = where.split(':') as [ShareRule['scope'], ShareRule['kind']];
  const p = sumValue(percent);
  const good = off || (percent !== '' && p >= 0 && p <= 100);
  const list = toTiyin(sumValue(price));
  const amount = list - percentOff(list, Math.min(100, sumValue(cut)));
  const mine = payeeFull(list, amount, Math.round(p * 100), by);
  return (
    <Sheet title="Ulush belgilash" onClose={onClose} wide>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            {
              op: 'share',
              scope,
              kind,
              ref: scope === 'platform' ? '' : ref,
              percent: off ? null : p,
              by,
              from,
              reason: reason.trim(),
              ...secret,
              code: secret.code.trim(),
            },
            'Ulush qoidasi saqlandi',
          );
          if (ok) onClose();
        }}
      >
        <div className="ad-grid">
          <label className="ad-field">
            Nimaga
            <select
              value={where}
              onChange={(e) => {
                setWhere(e.target.value);
                setRef('');
              }}
            >
              <option value="platform:course">Hamma kurslar (standart)</option>
              <option value="person:course">Bitta o‘qituvchining kurslari</option>
              <option value="course:course">Bitta kurs</option>
              <option value="platform:service">Hamma xizmatlar (standart)</option>
              <option value="person:service">Bitta ijrochining ishlari</option>
            </select>
          </label>
          {scope !== 'platform' && (
            <label className="ad-field">
              {scope === 'course' ? 'Qaysi kurs' : 'Kim'}
              <select required value={ref} onChange={(e) => setRef(e.target.value)}>
                <option value="">Tanlang</option>
                {(scope === 'course'
                  ? data.courses.map((c) => ({ id: c.id, name: c.title }))
                  : data.people
                ).map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="ad-field">
            Sotuvchi ulushi, %
            <input
              inputMode="decimal"
              required={!off}
              disabled={off}
              value={percent}
              placeholder="masalan: 80"
              onChange={(e) =>
                setPercent(
                  e.target.value
                    .replace(/[^\d,.]/g, '')
                    .replace('.', ',')
                    .slice(0, 6),
                )
              }
            />
            <small>
              {good && !off && percent !== '' && `UniStay: ${bpsText(Math.round((100 - p) * 100))}`}
            </small>
          </label>
          <label className="ad-field">
            Qaysi kundan
            <input
              type="date"
              min={tashDay(Date.now())}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
            <small>Bo‘sh qoldirilsa — hozirdan. O‘tgan sotuvlar o‘zgarmaydi.</small>
          </label>
        </div>
        <label className="fn-check">
          <input type="checkbox" checked={off} onChange={(e) => setOff(e.target.checked)} />
          Bu darajadagi qoidani olib tashlash (keyingi daraja ishlaydi)
        </label>
        {!off && (
          <label className="ad-field">
            Chegirma bo‘lsa, uni kim ko‘taradi
            <select value={by} onChange={(e) => setBy(e.target.value as DiscountBy)}>
              {Object.entries(DISCOUNT_WHO).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
        {!off && (
          <div className="fn-effect">
            <b>Taxminiy sotuvda qanday bo‘linadi</b>
            <div className="ad-grid">
              <label className="ad-field">
                Narx (so‘m)
                <input
                  inputMode="numeric"
                  value={price}
                  onChange={(e) => setPrice(sumInput(e.target.value))}
                />
              </label>
              <label className="ad-field">
                Chegirma, %
                <input
                  inputMode="numeric"
                  value={cut}
                  placeholder="0"
                  onChange={(e) => setCut(e.target.value.replace(/\D/g, '').slice(0, 2))}
                />
              </label>
            </div>
            <ul>
              <li>Xaridor to‘laydi: {money(amount)}</li>
              <li>Sotuvchiga: {good ? money(mine) : '—'}</li>
              <li>UniStay’ga: {good ? money(amount - mine) : '—'}</li>
            </ul>
          </div>
        )}
        <label className="ad-field">
          Sabab
          <input
            required
            minLength={3}
            maxLength={300}
            value={reason}
            placeholder="Masalan: shartnoma № 3"
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <Reconfirm value={secret} onChange={setSecret} />
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" disabled={busy || !good || (scope !== 'platform' && !ref)}>
            Saqlash
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
