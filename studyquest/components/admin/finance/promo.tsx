'use client';
import { useState } from 'react';
import { Pause, Pencil, Play, Plus } from 'lucide-react';
import { Button } from '../../ui/button';
import { Confirm, LoadFail, Sheet, timeText, useAdminData } from '../kit';
import { Facts2, Fault, Reconfirm, nameActions, sumInput, sumValue, useDo } from './common';
import { DISCOUNT_WHO } from './shares';
import { money, percentOff, toTiyin, type DiscountBy } from '@/lib/commerce/money';
import { tashDay, tashTime } from '@/lib/commerce/time';
import type { PromoDesk, PromoRow, PromoState } from '@/lib/commerce/types';

/* 🏷 16.1-4: «Moliya → Promokodlar». Vaqtlar Toshkent bo'yicha; ishlatilgan, band va qolgan joylar alohida.
   O'zgarish faqat keyingi qo'llashlarga: ochilgan to'lovlar o'z narxida qoladi. */
nameActions({
  'promo.created': 'Promokod yaratildi',
  'promo.changed': 'Promokod o‘zgardi',
  'promo.stopped': 'Promokod to‘xtatildi',
  'promo.started': 'Promokod qayta yoqildi',
  'discount.kept': 'Kech kelgan to‘lovda chegirma saqlandi',
  'discount.dropped': 'Kech kelgan to‘lovda chegirma olib tashlandi',
});
const URL = '/api/promo-codes';
const STATE: Record<PromoState, [string, string]> = {
  live: ['Ishlamoqda', 'approved'],
  soon: ['Hali boshlanmagan', 'question'],
  full: ['Joylar tugagan', 'question'],
  ended: ['Muddati tugagan', 'rejected'],
  stopped: ['To‘xtatilgan', 'rejected'],
};
const pct = (n: number) => String(n).replace('.', ',') + '%';

export function PromoPanel() {
  const { data, error, busy, load } = useAdminData<PromoDesk>(URL);
  const [edit, setEdit] = useState<PromoRow | 'new' | null>(null);
  const [stop, setStop] = useState<PromoRow | null>(null);
  const act = useDo(load);
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  const names = (ids: string[], from: { id: string; title: string }[]) =>
    ids.map((id) => from.find((x) => x.id === id)?.title || id).join(', ');
  const scope = (k: PromoRow) => {
    const c =
      k.courses === null ? 'hamma kurslar' : k.courses.length ? names(k.courses, data.courses) : '';
    const s =
      k.services === null
        ? 'hamma xizmatlar'
        : k.services.length
          ? names(k.services, data.services)
          : '';
    return [c, s].filter(Boolean).join('; ') || '—';
  };
  const live = (k: PromoRow, on: boolean) =>
    act.run(
      { op: 'live', id: k.id, v: k.v, on },
      on ? 'Promokod yoqildi' : 'Promokod to‘xtatildi',
      URL,
    );
  return (
    <div className="fn-report">
      <section className="panel fn-ops" aria-labelledby="fn-pr-h">
        <header>
          <h3 id="fn-pr-h">Promokodlar</h3>
          <Button size="sm" onClick={() => setEdit('new')}>
            <Plus size={15} aria-hidden="true" /> Yangi promokod
          </Button>
        </header>
        <p className="pw-note">
          Bitta xaridda bitta chegirma ishlaydi. «Band» — odam to‘lovga o‘tgan, puli hali
          tasdiqlanmagan. To‘lamasa, joy o‘zi bo‘shaydi. Bepul dars va bepul ruxsat birinchi xarid
          hisoblanmaydi.
        </p>
        <Fault text={act.error} />
        {!data.codes.length && <p className="fn-empty">Hali promokod yo‘q.</p>}
        <ul className="fn-codes">
          {data.codes.map((k) => (
            <li key={k.id}>
              <header>
                <b className="fn-code">{k.code}</b>
                <strong>−{pct(k.percent)}</strong>
                <em className={'px-badge is-' + STATE[k.state][1]}>{STATE[k.state][0]}</em>
              </header>
              <dl className="fn-count">
                <div>
                  <dt>Ishlatilgan</dt>
                  <dd>{k.used}</dd>
                </div>
                <div>
                  <dt>Vaqtincha band</dt>
                  <dd>{k.held}</dd>
                </div>
                <div>
                  <dt>Qolgan</dt>
                  <dd>{k.left === null ? 'cheklanmagan' : k.left}</dd>
                </div>
              </dl>
              <Facts2
                rows={[
                  [
                    'Muddat (Toshkent)',
                    timeText(k.starts) + (k.ends ? ' — ' + timeText(k.ends) : ' dan, tugashi yo‘q'),
                  ],
                  ['Nimaga', scope(k)],
                  ['Guruhlar', k.groups.length ? k.groups.join(', ') + ' (tasdiqlanganlar)' : ''],
                  [
                    'Shart',
                    [
                      k.first && 'faqat birinchi pullik xarid',
                      `bir kishiga ${k.perUser} marta`,
                      k.max !== null && `jami ${k.max} ta`,
                    ]
                      .filter(Boolean)
                      .join(', '),
                  ],
                  ['Chegirmani ko‘taradi', k.by ? DISCOUNT_WHO[k.by] : 'ulush qoidasidagidek'],
                  ['Izoh', k.note],
                ]}
              />
              <div className="ad-actions">
                <Button size="sm" variant="outline" onClick={() => setEdit(k)}>
                  <Pencil size={14} aria-hidden="true" /> Tahrirlash
                </Button>
                {k.state === 'stopped' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={act.busy}
                    onClick={() => void live(k, true)}
                  >
                    <Play size={14} aria-hidden="true" /> Qayta yoqish
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setStop(k)}>
                    <Pause size={14} aria-hidden="true" /> To‘xtatish
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      {edit && (
        <PromoSheet
          key={edit === 'new' ? 'new' : edit.id}
          desk={data}
          old={edit === 'new' ? undefined : edit}
          onClose={() => setEdit(null)}
          onDone={load}
        />
      )}
      {stop && (
        <Confirm
          title={`${stop.code} to‘xtatilsinmi?`}
          text={
            stop.held
              ? `Yangi xaridlarda ishlamaydi. To‘lovga o‘tgan ${stop.held} kishining narxi muddati tugaguncha saqlanadi.`
              : 'Yangi xaridlarda ishlamaydi. Keyin qayta yoqish mumkin.'
          }
          yes="To‘xtatish"
          busy={act.busy}
          onClose={() => setStop(null)}
          onYes={async () => {
            await live(stop, false);
            setStop(null);
          }}
        />
      )}
    </div>
  );
}

type Scope = 'all' | 'some' | 'none';
const scopeOf = (v?: string[] | null): Scope => (v == null ? 'all' : v.length ? 'some' : 'none');
function PromoSheet({
  desk,
  old,
  onClose,
  onDone,
}: {
  desk: PromoDesk;
  old?: PromoRow;
  onClose: () => void;
  onDone: () => Promise<void>;
}) {
  const [v, setV] = useState(() => ({
    code: old?.code || '',
    percent: old ? String(old.percent).replace('.', ',') : '',
    startDay: tashDay(old?.starts || Date.now()),
    startTime: tashTime(old?.starts || Date.now()),
    endDay: old?.ends ? tashDay(old.ends) : '',
    endTime: old?.ends ? tashTime(old.ends) : '23:59',
    max: old?.max ? String(old.max) : '',
    perUser: String(old?.perUser || 1),
    first: !!old?.first,
    courses: old?.courses || [],
    services: old?.services || [],
    groups: old?.groups || [],
    by: old?.by || '',
    note: old?.note || '',
  }));
  const [onCourses, setOnCourses] = useState<Scope>(old ? scopeOf(old.courses) : 'all');
  const [onServices, setOnServices] = useState<Scope>(old ? scopeOf(old.services) : 'none');
  const [price, setPrice] = useState('100 000');
  const [secret, setSecret] = useState({ password: '', code: '' });
  const { run, busy, error } = useDo(onDone);
  const set = (x: Partial<typeof v>) => setV((o) => ({ ...o, ...x }));
  const digits = (t: string, n: number) => t.replace(/\D/g, '').slice(0, n);
  const p = sumValue(v.percent);
  const good =
    p >= 1 &&
    p <= 99 &&
    v.code.trim().length > 2 &&
    (onCourses !== 'none' || onServices !== 'none') &&
    (onCourses !== 'some' || v.courses.length > 0) &&
    (onServices !== 'some' || v.services.length > 0);
  const list = toTiyin(sumValue(price));
  const off = p >= 1 && p <= 99 ? percentOff(list, p) : 0;
  return (
    <Sheet title={old ? `${old.code}: tahrirlash` : 'Yangi promokod'} onClose={onClose} wide>
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(
            {
              op: 'save',
              id: old?.id || '',
              v: old?.v || 0,
              code: v.code,
              percent: p,
              startDay: v.startDay,
              startTime: v.startTime,
              endDay: v.endDay,
              endTime: v.endDay ? v.endTime : '',
              max: v.max ? Number(v.max) : null,
              perUser: Number(v.perUser) || 1,
              first: v.first,
              courses: onCourses === 'all' ? null : onCourses === 'some' ? v.courses : [],
              services: onServices === 'all' ? null : onServices === 'some' ? v.services : [],
              groups: v.groups,
              by: v.by || null,
              note: v.note.trim(),
              password: secret.password,
              code2: secret.code.trim(),
            },
            'Promokod saqlandi',
            URL,
          );
          if (ok) onClose();
        }}
      >
        {old && (old.used > 0 || old.held > 0) && (
          <p className="pw-note">
            O‘zgarish faqat keyingi qo‘llashlarga. {old.used} ta ishlatilgan va {old.held} ta band
            chegirma o‘z shartida qoladi.
          </p>
        )}
        <div className="ad-grid">
          <label className="ad-field">
            Kod
            <input
              required
              minLength={3}
              maxLength={24}
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
              className="fn-code"
              value={v.code}
              placeholder="masalan: YANGIYIL"
              onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, '') })}
            />
            <small>3–24 ta lotin harfi, raqam, «-» yoki «_».</small>
          </label>
          <label className="ad-field">
            Chegirma, %
            <input
              required
              inputMode="decimal"
              value={v.percent}
              onChange={(e) =>
                set({
                  percent: e.target.value
                    .replace(/[^\d,.]/g, '')
                    .replace('.', ',')
                    .slice(0, 5),
                })
              }
            />
          </label>
          <label className="ad-field">
            Boshlanadi (sana)
            <input
              type="date"
              required
              value={v.startDay}
              onChange={(e) => set({ startDay: e.target.value })}
            />
          </label>
          <label className="ad-field">
            Boshlanadi (soat, Toshkent)
            <input
              type="time"
              required
              value={v.startTime}
              onChange={(e) => set({ startTime: e.target.value })}
            />
          </label>
          <label className="ad-field">
            Tugaydi (sana)
            <input
              type="date"
              min={v.startDay}
              value={v.endDay}
              onChange={(e) => set({ endDay: e.target.value })}
            />
            <small>Bo‘sh — muddatsiz.</small>
          </label>
          <label className="ad-field">
            Tugaydi (soat, Toshkent)
            <input
              type="time"
              disabled={!v.endDay}
              required={!!v.endDay}
              value={v.endTime}
              onChange={(e) => set({ endTime: e.target.value })}
            />
          </label>
          <label className="ad-field">
            Hamma uchun jami necha marta
            <input
              inputMode="numeric"
              value={v.max}
              placeholder="cheklanmagan"
              onChange={(e) => set({ max: digits(e.target.value, 7) })}
            />
          </label>
          <label className="ad-field">
            Bir kishiga necha marta
            <input
              required
              inputMode="numeric"
              value={v.perUser}
              onChange={(e) => set({ perUser: digits(e.target.value, 4) })}
            />
          </label>
        </div>
        <label className="fn-check">
          <input
            type="checkbox"
            checked={v.first}
            onChange={(e) => set({ first: e.target.checked })}
          />
          Faqat birinchi pullik xarid uchun
        </label>
        <Scoped
          name="Kurslar"
          all="Hamma kurslar"
          some="Tanlangan kurslar"
          none="Kurslarga emas"
          value={onCourses}
          onChange={setOnCourses}
          items={desk.courses}
          picked={v.courses}
          onPick={(courses) => set({ courses })}
        />
        <Scoped
          name="Xizmatlar"
          all="Hamma xizmatlar"
          some="Tanlangan xizmatlar"
          none="Xizmatlarga emas"
          value={onServices}
          onChange={setOnServices}
          items={desk.services}
          picked={v.services}
          onPick={(services) => set({ services })}
        />
        {!!desk.groups.length && (
          <details className="pw-more" open={!!v.groups.length || undefined}>
            <summary>
              Faqat guruhlarga {v.groups.length ? `(${v.groups.length} ta)` : '(ixtiyoriy)'}
            </summary>
            <p className="pw-tip">
              Guruh tanlansa, kod faqat shu guruhda tasdiqlangan odamga ishlaydi. Tasdiq
              kutayotganga ishlamaydi.
            </p>
            <Checks
              items={desk.groups.map((g) => ({ id: g, title: g }))}
              picked={v.groups}
              onPick={(groups) => set({ groups })}
            />
          </details>
        )}
        <label className="ad-field">
          Chegirmani kim ko‘taradi
          <select value={v.by} onChange={(e) => set({ by: e.target.value as DiscountBy | '' })}>
            <option value="">Ulush qoidasidagidek</option>
            {Object.entries(DISCOUNT_WHO).map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="ad-field">
          Izoh (faqat administratorlarga)
          <input maxLength={300} value={v.note} onChange={(e) => set({ note: e.target.value })} />
        </label>
        <div className="fn-effect">
          <b>Xaridor nimani ko‘radi</b>
          <label className="ad-field">
            Namunaviy narx (so‘m)
            <input
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(sumInput(e.target.value))}
            />
          </label>
          <ul>
            <li>Dastlabki narx: {money(list)}</li>
            <li>Chegirma: {off ? '−' + money(off) : '—'}</li>
            <li>To‘lanadi: {off ? money(list - off) : '—'}</li>
          </ul>
        </div>
        <Reconfirm value={secret} onChange={setSecret} />
        <Fault text={error} />
        <div className="ad-actions">
          <Button type="submit" disabled={busy || !good}>
            Saqlash
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
type Item = { id: string; title: string };
function Scoped({
  name,
  all,
  some,
  none,
  value,
  onChange,
  items,
  picked,
  onPick,
}: {
  name: string;
  all: string;
  some: string;
  none: string;
  value: Scope;
  onChange: (v: Scope) => void;
  items: Item[];
  picked: string[];
  onPick: (v: string[]) => void;
}) {
  return (
    <>
      <label className="ad-field">
        {name}
        <select value={value} onChange={(e) => onChange(e.target.value as Scope)}>
          <option value="all">{all}</option>
          <option value="some">{some}</option>
          <option value="none">{none}</option>
        </select>
      </label>
      {value === 'some' && <Checks items={items} picked={picked} onPick={onPick} />}
    </>
  );
}
function Checks({
  items,
  picked,
  onPick,
}: {
  items: Item[];
  picked: string[];
  onPick: (v: string[]) => void;
}) {
  return (
    <div className="fn-checks">
      {items.map((x) => (
        <label key={x.id} className="fn-check">
          <input
            type="checkbox"
            checked={picked.includes(x.id)}
            onChange={(e) =>
              onPick(e.target.checked ? [...picked, x.id] : picked.filter((y) => y !== x.id))
            }
          />
          {x.title}
        </label>
      ))}
    </div>
  );
}
