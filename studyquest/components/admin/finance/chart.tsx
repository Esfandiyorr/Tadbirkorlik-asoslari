'use client';
import { useMemo, useState } from 'react';
import { money } from '@/lib/commerce/money';
import type { FinanceReport } from '@/lib/commerce/types';

/* 📈 16.1-5: kunlik (62 kundan uzun davrda — oylik) tushum. Bitta qator — bitta rang, bitta o'q; aniq qiymat ustun
   ustida va «Jadval» ko'rinishida. Ustunlar yig'indisi kartadagi tushum bilan bir xil manbadan. */
type Bar = { id: string; name: string; full: string; income: number; refunds: number };
const MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];
const next = (d: string) =>
  new Date(Date.parse(d + 'T00:00:00Z') + 86400_000).toISOString().slice(0, 10);
export function barsOf(r: Pick<FinanceReport, 'from' | 'to' | 'days' | 'today'>): Bar[] {
  const by = new Map(r.days.map((d) => [d.day, d]));
  // kelajakdagi kunlar bo'sh ustun bo'lib chiqmaydi
  const last = r.to > r.today.day ? r.today.day : r.to;
  const days: string[] = [];
  for (let d = r.from; d <= last && days.length < 800; d = next(d)) days.push(d);
  for (const d of by.keys()) if (d > last) days.push(d);
  const monthly = days.length > 62;
  const out = new Map<string, Bar>();
  for (const d of days) {
    const id = monthly ? d.slice(0, 7) : d;
    const [y, m, n] = d.split('-').map(Number);
    const b = out.get(id) || {
      id,
      name: monthly ? MONTHS[m - 1].slice(0, 3) : String(n),
      full: monthly ? `${MONTHS[m - 1]} ${y}` : `${n}-${MONTHS[m - 1]} ${y}`,
      income: 0,
      refunds: 0,
    };
    b.income += by.get(d)?.income || 0;
    b.refunds += by.get(d)?.refunds || 0;
    out.set(id, b);
  }
  return [...out.values()];
}
/** O'q uchun yaxlit chegara: 1, 2, 2.5, 5 × 10ⁿ so'm. */
export function niceTop(tiyin: number) {
  const v = Math.max(tiyin / 100, 1);
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 2.5, 5, 10].find((k) => k * p >= v) || 10) * p * 100;
}
const short = (tiyin: number) => {
  const v = tiyin / 100;
  const cut = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
  return v >= 1e9
    ? cut(v / 1e9) + ' mlrd'
    : v >= 1e6
      ? cut(v / 1e6) + ' mln'
      : v >= 1000
        ? cut(v / 1000) + ' ming'
        : cut(v);
};
export function IncomeChart({ report: r }: { report: FinanceReport }) {
  const bars = useMemo(() => barsOf(r), [r]);
  const [table, setTable] = useState(false);
  const [at, setAt] = useState<number | null>(null);
  const top = niceTop(Math.max(...bars.map((b) => b.income), 0));
  const monthly = bars[0]?.id.length === 7;
  const every = Math.ceil(bars.length / 10);
  const title = monthly ? 'Oylik tushum' : 'Kunlik tushum';
  const on = at === null ? null : bars[at];
  return (
    <section className="fn-chart panel" aria-label={title}>
      <header>
        <h3>{title}</h3>
        <button type="button" className="sm-link" onClick={() => setTable(!table)}>
          {table ? 'Grafik' : 'Jadval'}
        </button>
      </header>
      {table ? (
        <div className="fn-scroll">
          <table className="fn-table">
            <thead>
              <tr>
                <th>{monthly ? 'Oy' : 'Kun'}</th>
                <th>Tushum</th>
                <th>Qaytarildi</th>
              </tr>
            </thead>
            <tbody>
              {bars
                .filter((b) => b.income || b.refunds)
                .map((b) => (
                  <tr key={b.id}>
                    <td>{b.full}</td>
                    <td>{money(b.income)}</td>
                    <td>{b.refunds ? money(b.refunds) : '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="fn-plot">
          <div className="fn-axis" aria-hidden="true">
            {[1, 0.5, 0].map((k) => (
              <span key={k}>{short(top * k)}</span>
            ))}
          </div>
          <div
            className="fn-bars"
            role="img"
            aria-label={`${title}: jami ${money(r.total.income)}. Aniq raqamlar «Jadval» ko‘rinishida.`}
            onPointerLeave={() => setAt(null)}
          >
            {bars.map((b, i) => (
              <span
                key={b.id}
                className={'fn-bar' + (i === at ? ' is-on' : '')}
                onPointerEnter={() => setAt(i)}
                onPointerDown={() => setAt(i)}
              >
                <i style={{ height: (b.income / top) * 100 + '%' }} />
                {i % every === 0 && <small>{b.name}</small>}
              </span>
            ))}
            {on && (
              <div
                className="fn-tip"
                style={{
                  left: `clamp(70px, ${((at! + 0.5) / bars.length) * 100}%, calc(100% - 70px))`,
                }}
              >
                <b>{money(on.income)}</b>
                <small>{on.full}</small>
                {!!on.refunds && <small>qaytarildi: {money(on.refunds)}</small>}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
