'use client';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import {
  TARIFF_MAX,
  UNITS,
  UNIT_IDS,
  quoteOf,
  type Tariff,
  type UnitId,
} from '@/lib/service-tariff';
import { BUDGET_MAX, formatSum } from '@/lib/services';

/* 🧮 14: tarif muharriri — birlik, asosiy narx, hajm, qo'shimchalar, shoshilinchlik, ish kunlari va tuzatishlar.
   «Tarifni tasdiqlayman» belgilanmasa tarif saqlanadi, lekin buyurtmachiga ko'rinmaydi (u «Taklif so'rash» bosadi). */
const digits = (v: string, n = 9) =>
  v
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, n);
const group = (v: string) => v.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const num = (v: string) => Number(digits(v)) || 0;
type Extra = {
  id: string;
  name: string;
  en: string;
  ru: string;
  price: string;
  unit: boolean;
  days: string;
};
export type TariffDraft = {
  on: boolean;
  unit: UnitId;
  base: string;
  min: string;
  max: string;
  extras: Extra[];
  rush: boolean;
  pct: string;
  cut: string;
  days: string;
  per: string;
  fixes: string;
  approve: boolean;
};
export const draftOf = (t?: Tariff): TariffDraft => ({
  on: !!t,
  unit: t?.unit || 'ish',
  base: t ? group(String(t.base)) : '',
  min: String(t?.min ?? 1),
  max: String(t?.max ?? 1),
  extras: (t?.extras || []).map((x) => ({
    id: x.id,
    name: x.name[0],
    en: x.name[1] === x.name[0] ? '' : x.name[1],
    ru: x.name[2] === x.name[0] ? '' : x.name[2],
    price: x.price ? group(String(x.price)) : '',
    unit: !!x.unit,
    days: String(x.days || 0),
  })),
  rush: !!t?.rush,
  pct: String(t?.rush?.pct ?? 50),
  cut: String(t?.rush?.cut ?? 1),
  days: String(t?.days ?? 3),
  per: String(t?.per ?? 0),
  fixes: String(t?.fixes ?? 1),
  approve: !!t?.ok,
});
/** Serverga yuboriladigan tarif (approve alohida). */
export const tariffInput = (d: TariffDraft) => ({
  unit: d.unit,
  base: num(d.base),
  min: num(d.min),
  max: num(d.max),
  ...(d.extras.length
    ? {
        extras: d.extras.map((x) => ({
          id: x.id,
          name: [x.name.trim(), x.en.trim(), x.ru.trim()] as [string, string, string],
          ...(num(x.price) ? { price: num(x.price) } : {}),
          ...(x.unit ? { unit: true as const } : {}),
          ...(num(x.days) ? { days: num(x.days) } : {}),
        })),
      }
    : {}),
  ...(d.rush ? { rush: { pct: num(d.pct), cut: num(d.cut) } } : {}),
  days: num(d.days),
  per: num(d.per),
  fixes: num(d.fixes),
});
export function tariffProblem(d: TariffDraft): string {
  if (!d.on) return '';
  const t = tariffInput(d);
  if (t.base < 100 || t.base > BUDGET_MAX) return 'Tarif: bir birlik narxini yozing.';
  if (t.min < 1 || t.max < t.min || t.max > TARIFF_MAX.qty)
    return `Tarif: hajm 1 dan ${TARIFF_MAX.qty} gacha, eng kami eng ko‘pidan oshmasin.`;
  if (t.days < 1 || t.days > TARIFF_MAX.days) return 'Tarif: ish kunlarini yozing (kamida 1).';
  if (t.fixes > TARIFF_MAX.fixes) return `Tarif: bepul tuzatish ${TARIFF_MAX.fixes} dan oshmasin.`;
  if (t.rush && (t.rush.pct < 1 || t.rush.pct > TARIFF_MAX.pct))
    return `Tarif: shoshilinch ustama 1–${TARIFF_MAX.pct}% bo‘lsin.`;
  if (t.extras?.some((x) => x.name[0].length < 2)) return 'Tarif: qo‘shimcha nomini yozing.';
  return '';
}

export function TariffForm({ d, set }: { d: TariffDraft; set: (d: TariffDraft) => void }) {
  const [try_, setTry] = useState('');
  const bad = tariffProblem(d);
  const t = !bad && d.on ? (tariffInput(d) as unknown as Tariff) : null;
  const qty = t ? Math.min(t.max, Math.max(t.min, num(try_) || t.min)) : 0;
  const q = t && quoteOf(t, { qty, extras: [], rush: false });
  const full = t && quoteOf(t, { qty, extras: (t.extras || []).map((x) => x.id), rush: !!t.rush });
  const field = (key: 'min' | 'max' | 'days' | 'per' | 'fixes', label: string, note?: string) => (
    <label className="ad-field">
      {label}
      <input
        className="input"
        inputMode="numeric"
        value={d[key]}
        onChange={(e) => set({ ...d, [key]: digits(e.target.value, 5) })}
      />
      {note && <small>{note}</small>}
    </label>
  );
  const extra = (i: number, change: Partial<Extra>) =>
    set({ ...d, extras: d.extras.map((x, j) => (j === i ? { ...x, ...change } : x)) });
  return (
    <fieldset className="st-form">
      <legend>Narx hisoblagichi (tarif)</legend>
      <label className="st-check">
        <input
          type="checkbox"
          checked={d.on}
          onChange={(e) => set({ ...d, on: e.target.checked })}
        />
        <span>
          Hajmga qarab narx hisoblansin
          <small>O‘chiq bo‘lsa yuqoridagi narx ishlaydi.</small>
        </span>
      </label>
      {d.on && (
        <>
          <div className="sc-two">
            <label className="ad-field">
              Birlik
              <select
                className="input"
                value={d.unit}
                onChange={(e) => set({ ...d, unit: e.target.value as UnitId })}
              >
                {UNIT_IDS.map((u) => (
                  <option key={u} value={u}>
                    {UNITS[u][0]}
                  </option>
                ))}
              </select>
            </label>
            <label className="ad-field">
              Bir birlik narxi (so‘m)
              <input
                className="input"
                inputMode="numeric"
                value={d.base}
                onChange={(e) => set({ ...d, base: group(digits(e.target.value)) })}
                placeholder="5 000"
              />
            </label>
            {field('min', 'Eng kam hajm')}
            {field('max', 'Eng ko‘p hajm')}
            {field('days', 'Ish kunlari (eng kam hajmda)')}
            {field('per', 'Har shuncha birlikka +1 kun', '0 — muddat hajmga bog‘liq emas.')}
            {field('fixes', 'Bepul tuzatishlar soni')}
          </div>
          <b className="svc-sub">Qo‘shimchalar</b>
          {d.extras.map((x, i) => (
            <div key={x.id} className="st-extra">
              <input
                className="input"
                maxLength={80}
                value={x.name}
                aria-label={`Qo‘shimcha ${i + 1}: nomi`}
                placeholder="Nomi"
                onChange={(e) => extra(i, { name: e.target.value })}
              />
              <input
                className="input"
                maxLength={80}
                value={x.en}
                aria-label={`Qo‘shimcha ${i + 1}: inglizcha nomi`}
                placeholder="English"
                onChange={(e) => extra(i, { en: e.target.value })}
              />
              <input
                className="input"
                maxLength={80}
                value={x.ru}
                aria-label={`Qo‘shimcha ${i + 1}: ruscha nomi`}
                placeholder="Русский"
                onChange={(e) => extra(i, { ru: e.target.value })}
              />
              <input
                className="input"
                inputMode="numeric"
                value={x.price}
                aria-label={`Qo‘shimcha ${i + 1}: narxi`}
                placeholder="Narxi (bo‘sh — kelishiladi)"
                onChange={(e) => extra(i, { price: group(digits(e.target.value)) })}
              />
              <input
                className="input"
                inputMode="numeric"
                value={x.days}
                aria-label={`Qo‘shimcha ${i + 1}: necha kun qo‘shadi`}
                placeholder="+ kun"
                onChange={(e) => extra(i, { days: digits(e.target.value, 3) })}
              />
              <label>
                <input
                  type="checkbox"
                  checked={x.unit}
                  onChange={(e) => extra(i, { unit: e.target.checked })}
                />{' '}
                har birlikka
              </label>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={`Qo‘shimcha ${i + 1}: olib tashlash`}
                onClick={() => set({ ...d, extras: d.extras.filter((_, j) => j !== i) })}
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </div>
          ))}
          {d.extras.length < TARIFF_MAX.extras && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                set({
                  ...d,
                  extras: [
                    ...d.extras,
                    {
                      id: 'x' + Math.random().toString(36).slice(2, 9).padEnd(6, '0'),
                      name: '',
                      en: '',
                      ru: '',
                      price: '',
                      unit: false,
                      days: '0',
                    },
                  ],
                })
              }
            >
              <Plus size={15} aria-hidden="true" /> Qo‘shimcha qo‘shish
            </Button>
          )}
          <label className="st-check">
            <input
              type="checkbox"
              checked={d.rush}
              onChange={(e) => set({ ...d, rush: e.target.checked })}
            />
            <span>Shoshilinch buyurtma mumkin</span>
          </label>
          {d.rush && (
            <div className="sc-two">
              <label className="ad-field">
                Ustama (%)
                <input
                  className="input"
                  inputMode="numeric"
                  value={d.pct}
                  onChange={(e) => set({ ...d, pct: digits(e.target.value, 3) })}
                />
              </label>
              <label className="ad-field">
                Necha ish kuni oldin
                <input
                  className="input"
                  inputMode="numeric"
                  value={d.cut}
                  onChange={(e) => set({ ...d, cut: digits(e.target.value, 3) })}
                />
              </label>
            </div>
          )}
          {q && full && (
            <div className="st-try">
              <label className="ad-field">
                Sinab ko‘rish: hajm
                <input
                  className="input"
                  inputMode="numeric"
                  value={try_}
                  onChange={(e) => setTry(digits(e.target.value, 5))}
                  placeholder={String(t!.min)}
                />
              </label>
              <p role="status">
                {qty} {UNITS[d.unit][0]}: <b>{formatSum(q.total || 0)}</b>, {q.days} ish kuni.
                <br />
                Hamma qo‘shimcha{t!.rush ? ' va shoshilinch' : ''} bilan:{' '}
                <b>{full.total === null ? 'narx kelishiladi' : formatSum(full.total)}</b>,{' '}
                {full.days} ish kuni.
              </p>
            </div>
          )}
          <label className="st-check is-approve">
            <input
              type="checkbox"
              checked={d.approve}
              onChange={(e) => set({ ...d, approve: e.target.checked })}
            />
            <span>
              Tarifni tasdiqlayman
              <small>
                Belgilanmasa buyurtmachi narxni ko‘rmaydi: «Narx kelishiladi» va «Taklif so‘rash»
                chiqadi.
              </small>
            </span>
          </label>
        </>
      )}
    </fieldset>
  );
}
