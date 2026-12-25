'use client';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { LoadFail, Sheet, timeText, useAdminData } from '../kit';
import { Facts2, Fault, Reconfirm, useDo } from './common';
import { DISCOUNT_WHO } from './shares';
import type { DiscountBy } from '@/lib/commerce/money';
import type { SettingsData } from '@/lib/commerce/settings';
import { METHOD_TITLE, type FinanceDesk, type Method } from '@/lib/commerce/types';

/* ⚙️ 15: rekvizit, usullar, egasi tasdiqlaydigan qoidalar va moliyaviy vakolat. Har o'zgarish — parol va kod bilan. */
type Data = { d: FinanceDesk; reload: () => Promise<void> };
export const MISSING: Record<string, string> = {
  refundDays: 'Qaytarish so‘rash muddati',
  holdDays: 'Ulushni yechishgacha kutish muddati',
  payoutMin: 'Eng kam yechish summasi',
  docDays: 'Ariza hujjatlarini saqlash muddati',
  referral: 'Taklif mukofoti shartlari',
};
export function SettingsPanel() {
  const { data, error, busy, load } = useAdminData<FinanceDesk>('/api/finance');
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return (
    <div className="fn-report">
      <RequisitesCard d={data} reload={load} />
      <MethodsCard key={'m' + data.v} d={data} reload={load} />
      <RulesCard key={'r' + data.v} d={data} reload={load} />
      {data.chief && <AdminsCard d={data} reload={load} />}
    </div>
  );
}
const sumText = (sum: number) => sum.toLocaleString('ru-RU') + ' so‘m';
const cardText = (v: string) => v.replace(/(\d{4})(?=\d)/g, '$1 ');
function RequisitesCard({ d, reload }: Data) {
  const [open, setOpen] = useState(false);
  const r = d.requisites;
  return (
    <section className="panel fn-ops" aria-labelledby="fn-rq-h">
      <header>
        <h3 id="fn-rq-h">Pul qabul qilinadigan rekvizit</h3>
        <Button size="sm" variant={r ? 'outline' : 'default'} onClick={() => setOpen(true)}>
          {r ? 'Almashtirish' : 'Kiritish'}
        </Button>
      </header>
      {r ? (
        <Facts2
          rows={[
            ['Qabul qiluvchi', r.receiver],
            ['Karta', r.card && cardText(r.card)],
            ['Hisob raqami', r.account],
            ['Bank', r.bank],
            ['MFO', r.mfo],
            ['STIR', r.inn],
            ['Izoh', r.note],
            ['Kiritgan', `${r.by}, ${timeText(r.at)}`],
          ]}
        />
      ) : (
        <p className="fn-warn">
          Rekvizit kiritilmagan. Shu sababli foydalanuvchilarga to‘lash taklif qilinmaydi.
        </p>
      )}
      {open && <RequisitesSheet d={d} reload={reload} onClose={() => setOpen(false)} />}
    </section>
  );
}
function RequisitesSheet({ d, reload, onClose }: Data & { onClose: () => void }) {
  const r = d.requisites;
  const [v, setV] = useState({
    receiver: r?.receiver || '',
    card: r?.card ? cardText(r.card) : '',
    account: r?.account || '',
    bank: r?.bank || '',
    mfo: r?.mfo || '',
    inn: r?.inn || '',
    note: r?.note || '',
  });
  const [secret, setSecret] = useState({ password: '', code: '' });
  const { run, busy, error } = useDo(reload);
  const field = (
    k: keyof typeof v,
    name: string,
    o: { hint?: string; max?: number; required?: boolean; numeric?: boolean } = {},
  ) => (
    <label className="ad-field">
      {name}
      <input
        value={v[k]}
        required={o.required}
        maxLength={o.max || 120}
        inputMode={o.numeric ? 'numeric' : undefined}
        autoComplete="off"
        onChange={(e) => setV({ ...v, [k]: e.target.value })}
      />
      {o.hint && <small>{o.hint}</small>}
    </label>
  );
  return (
    <Sheet title="Qabul qiluvchi rekviziti" onClose={onClose} wide>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await run(
              { op: 'requisites', ...v, ...secret, code: secret.code.trim() },
              'Rekvizit saqlandi',
            )
          )
            onClose();
        }}
      >
        <p className="ad-text">
          Faqat pul <b>qabul qilinadigan</b> karta yoki hisob raqami. Amal qilish muddati, PIN, CVV
          va SMS kod kerak emas.
        </p>
        <div className="ad-grid">
          {field('receiver', 'Qabul qiluvchi (bankdagi nomi)', { required: true })}
          {field('card', 'Karta raqami', {
            max: 23,
            numeric: true,
            hint: '16 raqam. Karta yoki hisob — kamida bittasi',
          })}
          {field('account', 'Hisob raqami', { max: 28, numeric: true, hint: '20 raqam' })}
          {field('bank', 'Bank nomi')}
          {field('mfo', 'MFO', { max: 6, numeric: true })}
          {field('inn', 'STIR yoki JSHSHIR', { max: 16, numeric: true })}
        </div>
        {field('note', 'To‘lovchiga qisqa izoh (ixtiyoriy)', { max: 300 })}
        <Reconfirm value={secret} onChange={setSecret} />
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" disabled={busy || !(v.card || v.account)}>
            Saqlash
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
function MethodsCard({ d, reload }: Data) {
  const [m, setM] = useState(d.methods);
  const [secret, setSecret] = useState({ password: '', code: '' });
  const { run, busy, error } = useDo(reload);
  const changed = (Object.keys(m) as Method[]).some((k) => m[k] !== d.methods[k]);
  const state = (k: Method) =>
    k === 'bank'
      ? d.requisites
        ? d.methods.bank
          ? 'Ishlayapti'
          : 'O‘chiq'
        : 'Rekvizit kerak'
      : !d.ready[k]
        ? 'Hali ulanmagan: shartnoma va kalitlar kerak'
        : d.methods[k]
          ? 'Ishlayapti'
          : 'O‘chiq';
  return (
    <section className="panel fn-ops" aria-labelledby="fn-mt-h">
      <h3 id="fn-mt-h">To‘lov usullari</h3>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          await run(
            { op: 'methods', v: d.v, ...m, ...secret, code: secret.code.trim() },
            'To‘lov usullari saqlandi',
          );
        }}
      >
        <ul className="fn-rows is-plain">
          {(Object.keys(METHOD_TITLE) as Method[]).map((k) => (
            <li key={k}>
              <label className="fn-check">
                <input
                  type="checkbox"
                  role="switch"
                  checked={m[k]}
                  disabled={k !== 'bank' && !d.ready[k] && !d.methods[k]}
                  onChange={(e) => setM({ ...m, [k]: e.target.checked })}
                />
                <span>
                  <b>{METHOD_TITLE[k]}</b>
                  <small>{state(k)}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
        {changed && (
          <>
            <Reconfirm value={secret} onChange={setSecret} />
            <Fault text={error} />
            <div className="ad-actions">
              <Button type="submit" disabled={busy}>
                Usullarni saqlash
              </Button>
              <Button type="button" variant="ghost" onClick={() => setM(d.methods)}>
                Bekor qilish
              </Button>
            </div>
          </>
        )}
      </form>
    </section>
  );
}
function RulesCard({ d, reload }: Data) {
  const [open, setOpen] = useState(false);
  const s = d.data;
  const days = (v: number | null) => (v === null ? 'belgilanmagan' : v + ' kun');
  return (
    <section className="panel fn-ops" aria-labelledby="fn-rl-h">
      <header>
        <h3 id="fn-rl-h">Egasi tasdiqlaydigan qoidalar</h3>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          O‘zgartirish
        </Button>
      </header>
      {!!d.missing.length && (
        <p className="fn-warn">
          Hali belgilanmagan: {d.missing.map((k) => MISSING[k] || k).join(', ')}. Tegishli bo‘lim
          shu qiymatsiz ishlamaydi.
        </p>
      )}
      <Facts2
        rows={[
          ['Narx necha soat saqlanadi', s.priceHours + ' soat'],
          [MISSING.refundDays, days(s.refundDays)],
          [MISSING.holdDays, days(s.holdDays)],
          [MISSING.payoutMin, s.payoutMin === null ? 'belgilanmagan' : sumText(s.payoutMin)],
          [MISSING.docDays, days(s.docDays)],
          [
            MISSING.referral,
            s.referral
              ? `${s.referral.percent}% chegirma, ${s.referral.days} kun amal qiladi, ${s.referral.wait} kun kutiladi` +
                (s.referral.min ? `, xarid kamida ${sumText(s.referral.min)}` : '')
              : 'belgilanmagan',
          ],
        ]}
      />
      {open && <RulesSheet d={d} reload={reload} onClose={() => setOpen(false)} />}
    </section>
  );
}
function RulesSheet({ d, reload, onClose }: Data & { onClose: () => void }) {
  const s = d.data;
  const text = (n: number | null) => (n === null ? '' : String(n));
  const [v, setV] = useState({
    priceHours: String(s.priceHours),
    refundDays: text(s.refundDays),
    holdDays: text(s.holdDays),
    payoutMin: text(s.payoutMin),
    docDays: text(s.docDays),
  });
  const [ref, setRef] = useState({
    on: !!s.referral,
    percent: String(s.referral?.percent || ''),
    days: String(s.referral?.days || ''),
    wait: s.referral ? String(s.referral.wait) : '',
    min: String(s.referral?.min || ''),
    course: s.referral?.kinds.includes('course') ?? true,
    service: s.referral?.kinds.includes('service') ?? false,
    by: (s.referral?.by || 'platform') as DiscountBy,
  });
  const [secret, setSecret] = useState({ password: '', code: '' });
  const { run, busy, error } = useDo(reload);
  const num = (x: string) => (x.trim() === '' ? null : Number(x));
  const field = (k: keyof typeof v, name: string, hint: string) => (
    <label className="ad-field">
      {name}
      <input
        inputMode="numeric"
        value={v[k]}
        required={k === 'priceHours'}
        onChange={(e) => setV({ ...v, [k]: e.target.value.replace(/\D/g, '').slice(0, 9) })}
      />
      <small>{hint}</small>
    </label>
  );
  return (
    <Sheet title="Egasi tasdiqlaydigan qoidalar" onClose={onClose} wide>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const data: SettingsData = {
            priceHours: Number(v.priceHours),
            refundDays: num(v.refundDays),
            holdDays: num(v.holdDays),
            payoutMin: num(v.payoutMin),
            docDays: num(v.docDays),
            referral: ref.on
              ? {
                  percent: Number(ref.percent),
                  days: Number(ref.days),
                  wait: Number(ref.wait || 0),
                  kinds: (['course', 'service'] as const).filter((k) => ref[k]),
                  min: Number(ref.min || 0),
                  by: ref.by,
                }
              : null,
          };
          if (
            await run(
              { op: 'settings', v: d.v, data, ...secret, code: secret.code.trim() },
              'Qoidalar saqlandi',
            )
          )
            onClose();
        }}
      >
        <div className="ad-grid">
          {field(
            'priceHours',
            'Narx necha soat saqlanadi',
            'Ochilgan buyurtmadagi narx va chegirma joyi',
          )}
          {field('refundDays', 'Qaytarish so‘rash muddati, kun', 'To‘lov tasdiqlangan kundan')}
          {field('holdDays', 'Ulush necha kundan keyin yechiladi', 'Qaytarish davri tugashi uchun')}
          {field('payoutMin', 'Eng kam yechish summasi, so‘m', 'Bitta so‘rov uchun')}
          {field(
            'docDays',
            'Ariza hujjatlari necha kun saqlanadi',
            'Qarordan keyin, so‘ng o‘chiriladi',
          )}
        </div>
        <fieldset className="fn-secret">
          <legend>Do‘stni taklif qilish mukofoti</legend>
          <label className="fn-check">
            <input
              type="checkbox"
              checked={ref.on}
              onChange={(e) => setRef({ ...ref, on: e.target.checked })}
            />
            Mukofot shartlarini tasdiqlayman
          </label>
          {ref.on && (
            <>
              <div className="ad-grid">
                {(
                  [
                    ['percent', 'Chegirma, %', 'Bir martalik'],
                    ['days', 'Necha kun amal qiladi', 'Ochilgan kundan'],
                    ['wait', 'Necha kun kutiladi', 'Do‘st xaridi tasdiqlangach'],
                    ['min', 'Do‘st xaridi kamida, so‘m', 'Bo‘sh qoldirilsa — chegarasiz'],
                  ] as const
                ).map(([k, name, hint]) => (
                  <label className="ad-field" key={k}>
                    {name}
                    <input
                      required={k !== 'min'}
                      inputMode="numeric"
                      value={ref[k]}
                      onChange={(e) =>
                        setRef({
                          ...ref,
                          [k]: e.target.value.replace(/\D/g, '').slice(0, k === 'min' ? 9 : 3),
                        })
                      }
                    />
                    <small>{hint}</small>
                  </label>
                ))}
              </div>
              <label className="fn-check">
                <input
                  type="checkbox"
                  checked={ref.course}
                  onChange={(e) => setRef({ ...ref, course: e.target.checked })}
                />
                Kurslar (do‘st xaridi va chegirma)
              </label>
              <label className="fn-check">
                <input
                  type="checkbox"
                  checked={ref.service}
                  onChange={(e) => setRef({ ...ref, service: e.target.checked })}
                />
                Xizmatlar (do‘st xaridi va chegirma)
              </label>
              <label className="ad-field">
                Chegirmani kim ko‘taradi
                <select
                  value={ref.by}
                  onChange={(e) => setRef({ ...ref, by: e.target.value as DiscountBy })}
                >
                  {Object.entries(DISCOUNT_WHO).map(([k, name]) => (
                    <option key={k} value={k}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </fieldset>
        <Reconfirm value={secret} onChange={setSecret} />
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" disabled={busy || (ref.on && !ref.course && !ref.service)}>
            Saqlash
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
function AdminsCard({ d, reload }: Data) {
  const [pick, setPick] = useState<FinanceDesk['admins'][number] | null>(null);
  const [secret, setSecret] = useState({ password: '', code: '' });
  const { run, busy, error } = useDo(reload);
  return (
    <section className="panel fn-ops" aria-labelledby="fn-ad-h">
      <h3 id="fn-ad-h">Moliyaviy vakolat</h3>
      <p className="pw-note">
        To‘lovni tasdiqlash, qaytarish va hisobotni faqat shu ro‘yxatda yoqilgan administratorlar
        ko‘radi. Ikki bosqichli kirish majburiy.
      </p>
      <ul className="fn-rows is-plain">
        {d.admins.map((a) => (
          <li key={a.id}>
            <span className="fn-row-main">
              <b>{a.name}</b>
              <small>{a.on ? 'Vakolati bor' : 'Vakolati yo‘q'}</small>
            </span>
            <span className="fn-row-side">
              <Button size="sm" variant="outline" onClick={() => setPick(a)}>
                {a.on ? 'Olib qo‘yish' : 'Vakolat berish'}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {pick && (
        <Sheet
          title={(pick.on ? 'Vakolatni olish: ' : 'Vakolat berish: ') + pick.name}
          onClose={() => setPick(null)}
        >
          <form
            className="fn-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await run(
                  { op: 'grant', user: pick.id, on: !pick.on, ...secret, code: secret.code.trim() },
                  'Vakolat o‘zgardi',
                )
              ) {
                setPick(null);
                setSecret({ password: '', code: '' });
              }
            }}
          >
            <Reconfirm value={secret} onChange={setSecret} />
            <Fault text={error} />
            <div className="ad-actions">
              <Button type="submit" variant={pick.on ? 'danger' : 'default'} disabled={busy}>
                {pick.on ? 'Vakolatni olish' : 'Vakolat berish'}
              </Button>
            </div>
          </form>
        </Sheet>
      )}
    </section>
  );
}
