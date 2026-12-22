'use client';
import { useState } from 'react';
import {
  Activity,
  CircleCheck,
  CircleHelp,
  CircleMinus,
  CircleX,
  RotateCcw,
  TriangleAlert,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { sizeText } from '@/lib/library';
import {
  STATE_TITLE,
  type CheckState,
  type Fact,
  type SystemCheck,
  type SystemView,
} from '@/lib/admin/system';
import { Confirm, timeText, useAdminData, useSend } from './kit';

/* 🩺 10: «Tizim holati» — nima ishlayapti, nima ishlamayapti va nima qilish kerak. Har tekshiruv alohida yangilanadi;
   bittasi olinmasa ham qolganlari ko'rinadi. */
const ICON: Record<CheckState, typeof CircleCheck> = {
  ok: CircleCheck,
  warn: TriangleAlert,
  down: CircleX,
  unknown: CircleHelp,
  none: CircleMinus,
};
const ORDER: CheckState[] = ['down', 'warn', 'unknown', 'ok', 'none'];
const factText = (f: Fact) =>
  'at' in f
    ? timeText(f.at)
    : 'size' in f
      ? sizeText(f.size)
      : 'ms' in f
        ? f.ms < 1000
          ? `${f.ms} ms`
          : `${(f.ms / 1000).toFixed(1).replace('.', ',')} soniya`
        : f.text;

export function SystemStatus() {
  const { toast } = useApp();
  const send = useSend();
  const { data, setData, error, busy, load } = useAdminData<SystemView>('/api/admin/system');
  const [one, setOne] = useState('');
  const [ask, setAsk] = useState<boolean | null>(null);
  const put = (x: SystemCheck) =>
    setData((v) => v && { ...v, checks: v.checks.map((y) => (y.id === x.id ? x : y)) });
  async function again(id: string) {
    setOne(id);
    try {
      put(await send<SystemCheck>('/api/admin/system?id=' + id));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setOne('');
    }
  }
  async function record(ok: boolean) {
    setOne('restore');
    try {
      put(await send<SystemCheck>('/api/admin/system', { op: 'restore', ok }));
      setAsk(null);
      toast('Sinov natijasi qayd etildi.');
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setOne('');
    }
  }
  if (!data && !error)
    return (
      <div className="sy" aria-busy="true">
        <div className="skeleton h-24" />
        <div className="skeleton h-64" />
      </div>
    );
  // server umuman javob bermadi — bu ham holat: taxminiy son ko'rsatilmaydi
  if (!data)
    return (
      <div className="sy">
        <section className="sy-sum is-down" role="alert">
          <CircleX size={26} aria-hidden="true" />
          <div>
            <h2>Holatni olib bo‘lmadi</h2>
            <p>{error!.message}</p>
          </div>
          <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void load()}>
            <RotateCcw size={15} aria-hidden="true" /> Qayta urinish
          </Button>
        </section>
      </div>
    );
  const n = (s: CheckState) => data.checks.filter((x) => x.state === s).length;
  const top: CheckState = n('down') ? 'down' : n('warn') ? 'warn' : n('unknown') ? 'unknown' : 'ok';
  const Icon = ICON[top];
  const list = [...data.checks].sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state));
  return (
    <div className="sy">
      <section className={'sy-sum is-' + top} role="status">
        <Icon size={26} aria-hidden="true" />
        <div>
          <h2>
            {top === 'down'
              ? `${n('down')} ta xizmat ishlamayapti`
              : top === 'warn'
                ? `${n('warn')} ta joyga e’tibor kerak`
                : top === 'unknown'
                  ? `${n('unknown')} ta ma’lumot olinmadi`
                  : 'Hammasi joyida'}
          </h2>
          <p>
            Tekshirildi: {timeText(data.now)}
            {!!n('none') && ` · ${n('none')} tasi ulanmagan yoki qayd etilmagan`}
          </p>
        </div>
        <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void load()}>
          <RotateCcw size={15} aria-hidden="true" /> Hammasini tekshirish
        </Button>
      </section>
      {error && (
        <p className="error-state" role="alert">
          Yangilanmadi: {error.message} Ko‘rinib turgani — avvalgi natija.
        </p>
      )}
      <ul className="sy-list" aria-label="Tekshiruvlar">
        {list.map((x) => {
          const Mark = ICON[x.state];
          return (
            <li key={x.id} data-check={x.id} className={'is-' + x.state}>
              <div className="sy-head">
                <Mark size={20} aria-hidden="true" />
                <h3>{x.title}</h3>
                <span className="sy-state">{x.label || STATE_TITLE[x.state]}</span>
              </div>
              <p>{x.text}</p>
              {x.fix && (
                <p className="sy-fix">
                  <b>Nima qilish kerak:</b> {x.fix}
                </p>
              )}
              {!!x.facts?.length && (
                <dl>
                  {x.facts.map((f) => (
                    <div key={f.label}>
                      <dt>{f.label}</dt>
                      <dd>{factText(f)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="sy-acts">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!!one || !!busy}
                  aria-label={'Qayta tekshirish: ' + x.title}
                  onClick={() => void again(x.id)}
                >
                  <RotateCcw size={14} aria-hidden="true" />{' '}
                  {one === x.id ? 'Tekshirilmoqda…' : 'Qayta tekshirish'}
                </Button>
                {x.to && (
                  <a className="sy-link" href={x.to.href}>
                    {x.to.label}
                  </a>
                )}
                {x.id === 'restore' && data.manualRestore && (
                  <Button size="sm" variant="outline" onClick={() => setAsk(true)}>
                    Natijani qayd etish
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <section className="sy-errors" aria-labelledby="sy-errors-h">
        <h2 id="sy-errors-h">
          <Activity size={18} aria-hidden="true" /> Server xatolari, 7 kun
        </h2>
        {data.errors === null ? (
          <p className="error-state" role="alert">
            Ma’lumot olinmadi.
          </p>
        ) : data.errors.length ? (
          <div className="sy-table">
            <table>
              <thead>
                <tr>
                  <th scope="col">Qayerda</th>
                  <th scope="col">Turi</th>
                  <th scope="col">Necha marta</th>
                  <th scope="col">Oxirgisi</th>
                </tr>
              </thead>
              <tbody>
                {data.errors.map((x) => (
                  <tr key={x.where + x.kind}>
                    <td data-label="Qayerda">
                      <code>{x.where}</code>
                    </td>
                    <td data-label="Turi">
                      <code>{x.kind}</code>
                    </td>
                    <td data-label="Necha marta">{x.n}</td>
                    <td data-label="Oxirgisi">{timeText(x.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">Qayd etilgan xato yo‘q.</p>
        )}
      </section>
      {ask !== null && (
        <Confirm
          title="Tiklash sinovi natijasi"
          text="Faqat haqiqatan o‘tkazilgan sinovni qayd eting: zaxira alohida sinov bazasiga tiklangan bo‘lsin."
          yes="Qayd etish"
          busy={one === 'restore'}
          onYes={() => void record(ask)}
          onClose={() => setAsk(null)}
        >
          <fieldset className="sy-pick">
            <legend>Natija</legend>
            {(
              [
                [true, 'Muvaffaqiyatli tiklandi'],
                [false, 'Tiklanmadi yoki ma’lumot to‘liq emas'],
              ] as const
            ).map(([ok, text]) => (
              <label key={text}>
                <input
                  type="radio"
                  name="restore-result"
                  checked={ask === ok}
                  onChange={() => setAsk(ok)}
                />
                {text}
              </label>
            ))}
          </fieldset>
        </Confirm>
      )}
    </div>
  );
}
