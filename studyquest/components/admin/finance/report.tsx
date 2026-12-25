'use client';
import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { LoadFail, Pager, Sheet, timeText, useAdminData } from '../kit';
import { BankFacts, Fault, factsBody, factsReady, newFacts, useDo } from './common';
import { IncomeChart } from './chart';
import { money } from '@/lib/commerce/money';
import { tashDay } from '@/lib/commerce/time';
import { responseError } from '@/lib/outcome';
import { METHODS, METHOD_TITLE, type FinanceReport, type LedgerKind } from '@/lib/commerce/types';

/* 📊 15/16.1-5: hisobot. Karta, grafik, taqsimot jadvali va operatsiyalar — bitta so'rovning bitta javobi. */
const KIND: Record<LedgerKind, string> = {
  income: 'Tushum',
  refund: 'Qaytarish',
  adjust: 'Ulush tuzatildi',
  fee: 'Provayder haqi',
  fee_back: 'Provayder haqi qaytdi',
  expense: 'Xarajat',
};
const month = (day: string, back = 0) => {
  const d = new Date(day.slice(0, 7) + '-01T00:00:00Z');
  d.setUTCMonth(d.getUTCMonth() - back);
  const from = d.toISOString().slice(0, 10);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return { from, to: new Date(d.getTime() - 86400_000).toISOString().slice(0, 10) };
};
type Filter = {
  from: string;
  to: string;
  kind: string;
  item: string;
  payee: string;
  method: string;
};
export function ReportPanel() {
  const { request, toast } = useApp();
  const today = tashDay(Date.now());
  const [f, setF] = useState<Filter>(() => ({
    ...month(today),
    kind: '',
    item: '',
    payee: '',
    method: '',
  }));
  const [page, setPage] = useState(0);
  const query = useMemo(() => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v) q.set(k, v);
    return q;
  }, [f]);
  const good = f.from && f.to && f.from <= f.to;
  const {
    data: r,
    error,
    busy,
    load,
  } = useAdminData<FinanceReport>(
    `/api/finance?view=report&${query}${page ? '&page=' + page : ''}`,
  );
  const [write, setWrite] = useState<'' | 'fee' | 'expense'>('');
  const set = (v: Partial<Filter>) => {
    setPage(0);
    setF((x) => ({ ...x, ...v }));
  };
  const presets: [string, { from: string; to: string }][] = [
    ['Bugun', { from: today, to: today }],
    ['Shu oy', month(today)],
    ['O‘tgan oy', month(today, 1)],
    ['Shu yil', { from: today.slice(0, 4) + '-01-01', to: today.slice(0, 4) + '-12-31' }],
  ];
  const save = async () => {
    try {
      const res = await request('/api/finance?view=csv&' + query);
      if (!res.ok) throw await responseError(res);
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `moliya-${f.from}-${f.to}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const t = r?.total;
  const net = t ? t.income - t.refunds : 0;
  const share = (v: number) => (net > 0 ? Math.round((v / net) * 1000) / 10 + '%' : '—');
  const rows: [string, number][] = t
    ? [
        ['O‘qituvchilar ulushi', t.teachers],
        ['Ijrochilar ulushi', t.executors],
        ['To‘lov xizmati haqi', t.fees],
        ['UniStay platforma ulushi', t.platform],
        ...(t.surplus
          ? ([['Ortiqcha tushum (qaror kutmoqda)', t.surplus]] as [string, number][])
          : []),
      ]
    : [];
  return (
    <div className="fn-report">
      <div className="fn-seg" role="group" aria-label="Davr">
        {presets.map(([name, v]) => (
          <button
            key={name}
            type="button"
            className={f.from === v.from && f.to === v.to ? 'on' : ''}
            aria-pressed={f.from === v.from && f.to === v.to}
            onClick={() => set(v)}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="ad-filters">
        <label>
          <span className="sr-only">Boshlanish sanasi</span>
          <input type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} />
        </label>
        <label>
          <span className="sr-only">Tugash sanasi</span>
          <input type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} />
        </label>
        <label>
          <span className="sr-only">Mahsulot</span>
          <select
            value={f.kind + ':' + f.item}
            onChange={(e) => {
              const [kind, item] = e.target.value.split(':');
              set({ kind, item });
            }}
          >
            <option value=":">Hamma mahsulot</option>
            <option value="course:">Hamma kurslar</option>
            {r?.pick.courses.map((c) => (
              <option key={c.id} value={'course:' + c.id}>
                Kurs: {c.title}
              </option>
            ))}
            <option value="service:">Hamma xizmatlar</option>
            {r?.pick.services.map((s) => (
              <option key={s.id} value={'service:' + s.id}>
                Xizmat: {s.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">O‘qituvchi yoki ijrochi</span>
          <select value={f.payee} onChange={(e) => set({ payee: e.target.value })}>
            <option value="">Hamma o‘qituvchi va ijrochi</option>
            {r?.pick.payees.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.kind === 'teacher' ? 'o‘qituvchi' : 'ijrochi'})
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">To‘lov usuli</span>
          <select value={f.method} onChange={(e) => set({ method: e.target.value })}>
            <option value="">Hamma usul</option>
            {METHODS.map((m) => (
              <option key={m} value={m}>
                {METHOD_TITLE[m]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!good && <Fault text="Davr boshi oxiridan keyin turibdi." />}
      {good && error && <LoadFail detail={error.message} retry={load} busy={!!busy} />}
      {good && !r && !error && <p className="muted">Yuklanmoqda…</p>}
      {good && r && t && !error && (
        <>
          <div className="fn-cards">
            <div className="fn-card is-main">
              <small>Davr tushumi</small>
              <b>{money(t.income)}</b>
              <span>
                {t.refunds
                  ? `Qaytarildi: ${money(t.refunds)}. Qolgani: ${money(net)}`
                  : 'Faqat tasdiqlangan to‘lovlar'}
              </span>
            </div>
            <div className="fn-card">
              <small>Bugungi tushum</small>
              <b>{money(r.today.income)}</b>
              <span>
                {r.today.refunds
                  ? `Bugun qaytarildi: ${money(r.today.refunds)}`
                  : f.from <= r.today.day && r.today.day <= f.to
                    ? 'Davr tushumining ichida'
                    : 'Tanlangan davrga kirmaydi'}
              </span>
            </div>
            <div className="fn-card">
              <small>UniStay platforma ulushi</small>
              <b>{money(t.platform)}</b>
              <span>Sof foyda emas: soliq va boshqa xarajatlar alohida</span>
            </div>
          </div>
          <IncomeChart report={r} />
          <section className="panel fn-split" aria-labelledby="fn-split-h">
            <h3 id="fn-split-h">Tushum qanday bo‘lindi</h3>
            <table className="fn-table">
              <thead>
                <tr>
                  <th>Kimga</th>
                  <th>Summa</th>
                  <th>Ulush</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([name, v]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{money(v)}</td>
                    <td>{share(v)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Jami</td>
                  <td>{money(net)}</td>
                  <td>{net > 0 ? '100%' : '—'}</td>
                </tr>
              </tfoot>
            </table>
            {!!t.expenses && (
              <p className="pw-note">
                Alohida yozilgan boshqa xarajatlar va soliqlar: {money(t.expenses)}. Bu jadvalga
                qo‘shilmagan.
              </p>
            )}
            <p className="pw-note">
              O‘qituvchi va ijrochiga to‘lab berilgan pul bu yerda ikkinchi marta xarajat bo‘lib
              yozilmaydi — ulush allaqachon ajratilgan.
            </p>
            {!!r.waiting.n && (
              <p className="pw-note">
                Hisobga kirmagan: {r.waiting.n} ta so‘rov ({money(r.waiting.sum)}) hali
                tekshirilmoqda.
              </p>
            )}
            {!!r.unknownShare && (
              <p className="fn-warn">
                {r.unknownShare} ta eski sotuvda ulush kelishuvi topilmadi. Ularni «Ulushlar»da
                ko‘rib chiqing — tizim o‘zi taxmin qilmaydi.
              </p>
            )}
          </section>
          <section className="panel fn-ops" aria-labelledby="fn-ops-h">
            <header>
              <h3 id="fn-ops-h">Operatsiyalar</h3>
              <span className="ad-actions">
                <Button size="sm" variant="outline" onClick={() => void save()}>
                  <Download size={15} aria-hidden="true" /> CSV
                </Button>
                <Button size="sm" variant="outline" onClick={() => setWrite('fee')}>
                  Provayder haqi
                </Button>
                <Button size="sm" variant="outline" onClick={() => setWrite('expense')}>
                  Boshqa xarajat
                </Button>
              </span>
            </header>
            {!r.ops.length && <p className="muted">Bu davrda tasdiqlangan operatsiya yo‘q.</p>}
            <ul className="fn-rows is-plain">
              {r.ops.map((o) => (
                <li key={o.id}>
                  <span className="fn-row-main">
                    <b>{o.title || o.note || KIND[o.kind]}</b>
                    <small>
                      {KIND[o.kind]} · {timeText(o.at)}
                      {o.method !== 'system' && ' · ' + METHOD_TITLE[o.method]}
                      {o.no && ' · ' + o.no}
                    </small>
                    <small>
                      Yozuv № {o.id}
                      {o.by && ' · mas’ul: ' + o.by}
                      {o.payee && ` · ${o.payee}: ${money(o.payeeShare)}`}
                    </small>
                  </span>
                  <span className="fn-row-side">
                    <b className={o.amount < 0 ? 'fn-minus' : ''}>{money(o.amount)}</b>
                  </span>
                </li>
              ))}
            </ul>
            <Pager
              page={r.page + 1}
              pages={r.pages}
              total={r.count}
              onPage={(p) => setPage(p - 1)}
            />
          </section>
        </>
      )}
      {write && <WriteSheet kind={write} onClose={() => setWrite('')} onDone={load} />}
    </div>
  );
}
function WriteSheet({
  kind,
  onClose,
  onDone,
}: {
  kind: 'fee' | 'expense';
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [facts, setFacts] = useState(() => newFacts());
  const [no, setNo] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState('click');
  const [back, setBack] = useState(false);
  const { run, busy, error } = useDo(onDone);
  return (
    <Sheet title={kind === 'fee' ? 'Provayder haqi' : 'Boshqa xarajat'} onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            kind === 'fee'
              ? { op: 'fee', kind: back ? 'fee_back' : 'fee', no, method, ...factsBody(facts) }
              : { op: 'expense', note: note.trim(), ...factsBody(facts) },
            'Yozildi',
          );
          if (ok) onClose();
        }}
      >
        {kind === 'fee' ? (
          <>
            <p className="ad-text">
              Bank yoki provayder hisobotidagi haqiqiy raqamni yozing. Bu haq UniStay ulushidan
              ayriladi.
            </p>
            <div className="ad-grid">
              <label className="ad-field">
                Buyurtma raqami
                <input
                  required
                  value={no}
                  placeholder="US-XXXXXXXX"
                  onChange={(e) => setNo(e.target.value.toUpperCase())}
                />
              </label>
              <label className="ad-field">
                Usul
                <select value={method} onChange={(e) => setMethod(e.target.value)}>
                  {METHODS.map((m) => (
                    <option key={m} value={m}>
                      {METHOD_TITLE[m]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="fn-check">
              <input type="checkbox" checked={back} onChange={(e) => setBack(e.target.checked)} />
              Provayder haqni qaytardi (pul qaytarilganda)
            </label>
          </>
        ) : (
          <label className="ad-field">
            Nimaga sarflandi (soliq, server, reklama…)
            <input
              required
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        )}
        <BankFacts
          value={facts}
          onChange={setFacts}
          amountText="Haqiqiy summa (so‘m)"
          checkText="Bank yoki provayder hisobotidan tekshirdim"
        />
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" disabled={busy || !factsReady(facts)}>
            Yozib qo‘yish
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
