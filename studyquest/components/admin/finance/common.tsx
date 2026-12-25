'use client';
import { useCallback, useState, type ReactNode } from 'react';
import { useApp } from '../../provider';
import { useSend } from '../kit';
import { tashDay, tashTime } from '@/lib/commerce/time';

/* 🏦 15: «Moliya» bo'limining umumiy qismlari. Matnlar o'zbekcha: bu bo'limni faqat administrator ko'radi. */

/** Amal: xatoda matn shu shaklning o'zida ko'rinadi, muvaffaqiyatda ro'yxat yangilanadi. */
export function useDo(done: () => Promise<void> | void) {
  const send = useSend();
  const { toast } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const run = useCallback(
    async (body: Record<string, unknown>, ok: string, url = '/api/finance') => {
      setBusy(true);
      setError('');
      setCode('');
      try {
        await send(url, body);
        toast(ok);
        await done();
        return true;
      } catch (e) {
        const code = (e as { code?: string }).code;
        setError((e as Error).message);
        setCode(code || '');
        // boshqa administrator ulgurgan yoki yozuv o'zgargan — ro'yxat yangilanadi
        if (code === 'DECIDED' || code === 'STALE') {
          toast((e as Error).message);
          await done();
        }
        return false;
      } finally {
        setBusy(false);
      }
    },
    [send, toast, done],
  );
  return { run, busy, error, setError, code };
}
export type Run = ReturnType<typeof useDo>['run'];

export const sumInput = (v: string) =>
  v
    .replace(/[^\d,.]/g, '')
    .replace('.', ',')
    .replace(
      /^(\d+),?(\d{0,2}).*$/,
      (_, a: string, b: string) =>
        a.replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + (v.match(/[,.]/) ? ',' + b : ''),
    );
export const sumValue = (v: string) => Number(v.replace(/\s/g, '').replace(',', '.')) || 0;
export const sumStart = (tiyin: number) => sumInput(String(tiyin / 100).replace('.', ','));

export type Facts = { amount: string; opRef: string; date: string; time: string; checked: boolean };
export const newFacts = (tiyin = 0, at = Date.now()): Facts => ({
  amount: tiyin ? sumStart(tiyin) : '',
  opRef: '',
  date: tashDay(at),
  time: tashTime(at),
  checked: false,
});
export const factsBody = (f: Facts) => ({
  ...f,
  amount: sumValue(f.amount),
  opRef: f.opRef.trim(),
});
export const factsReady = (f: Facts) =>
  f.checked && sumValue(f.amount) > 0 && f.opRef.trim().length > 2 && !!f.date && !!f.time;

/** Kech kelgan to'lovda chegirma: standart javob yo'q — administrator o'zi tanlaydi. */
export function Honor({
  value,
  onChange,
  text,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
  text?: string;
}) {
  return (
    <fieldset className="fn-secret">
      <legend>Chegirma muddati o‘tgan. Nima qilamiz?</legend>
      <label className="fn-check">
        <input type="radio" name="honor" checked={value === true} onChange={() => onChange(true)} />
        Chegirmani saqlayman
      </label>
      <label className="fn-check">
        <input
          type="radio"
          name="honor"
          checked={value === false}
          onChange={() => onChange(false)}
        />
        Saqlamayman — to‘liq narx bo‘yicha hisoblansin
      </label>
      {text && <small>{text}</small>}
    </fieldset>
  );
}
/** Bank ko'chirmasidagi haqiqiy raqamlar va «tekshirdim» belgisi — har pul yozuvida bir xil. */
export function BankFacts({
  value: f,
  onChange,
  amountText = 'Bankda ko‘ringan summa (so‘m)',
  checkText = 'Bankda tushumni tekshirdim',
}: {
  value: Facts;
  onChange: (f: Facts) => void;
  amountText?: string;
  checkText?: string;
}) {
  const set = (v: Partial<Facts>) => onChange({ ...f, ...v });
  return (
    <>
      <div className="ad-grid">
        <label className="ad-field">
          {amountText}
          <input
            required
            inputMode="decimal"
            value={f.amount}
            onChange={(e) => set({ amount: sumInput(e.target.value) })}
          />
        </label>
        <label className="ad-field">
          Bank operatsiyasi raqami
          <input
            required
            maxLength={60}
            autoComplete="off"
            value={f.opRef}
            onChange={(e) => set({ opRef: e.target.value })}
          />
          <small>Bank ko‘chirmasidagi takrorlanmas raqam. Karta raqami emas.</small>
        </label>
        <label className="ad-field">
          Sana
          <input
            type="date"
            required
            max={tashDay(Date.now())}
            value={f.date}
            onChange={(e) => set({ date: e.target.value })}
          />
        </label>
        <label className="ad-field">
          Vaqt (Toshkent)
          <input
            type="time"
            required
            value={f.time}
            onChange={(e) => set({ time: e.target.value })}
          />
        </label>
      </div>
      <label className="fn-check">
        <input
          type="checkbox"
          checked={f.checked}
          onChange={(e) => set({ checked: e.target.checked })}
        />
        {checkText}
      </label>
    </>
  );
}
export type Secret = { password: string; code: string };
/** Qayta tasdiq: rekvizit, ulush, usul va vakolat o'zgarishida parol va ikki bosqichli kod so'raladi. */
export function Reconfirm({
  value,
  onChange,
  words = ['Qayta tasdiqlash', 'Parolingiz', 'Ilovadagi 6 xonali kod'],
}: {
  value: Secret;
  onChange: (v: Secret) => void;
  /** foydalanuvchi sahifasida — tanlangan tilda */
  words?: [string, string, string];
}) {
  return (
    <fieldset className="fn-secret">
      <legend>{words[0]}</legend>
      <div className="ad-grid">
        <label className="ad-field">
          {words[1]}
          <input
            type="password"
            required
            autoComplete="current-password"
            value={value.password}
            onChange={(e) => onChange({ ...value, password: e.target.value })}
          />
        </label>
        <label className="ad-field">
          {words[2]}
          <input
            required
            autoComplete="one-time-code"
            maxLength={20}
            value={value.code}
            onChange={(e) => onChange({ ...value, code: e.target.value })}
          />
        </label>
      </div>
    </fieldset>
  );
}
export function Fault({ text }: { text: string }) {
  return text ? (
    <p className="form-error" role="alert">
      {text}
    </p>
  ) : null;
}
export function Facts2({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="pw-facts">
      {rows
        .filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}

const ACTIONS: Record<string, string> = {
  'claim.approved': 'To‘lov tasdiqlandi',
  'claim.asked': 'Savol yuborildi',
  'claim.rejected': 'To‘lov rad etildi',
  'income.recorded': 'Tushum yozildi',
  'refund.approved': 'Qaytarish tasdiqlandi',
  'refund.done': 'Pul qaytarildi',
  'refund.cancelled': 'Qaytarish bekor qilindi',
  'provider.paid': 'Provayder to‘lovni tasdiqladi',
  'provider.refunded': 'Provayder pulni qaytardi',
  'provider.fee': 'Provayder haqi yozildi',
  'provider.fee_back': 'Provayder haqi qaytdi',
  'expense.recorded': 'Xarajat yozildi',
  'requisites.changed': 'Rekvizit o‘zgardi',
  'settings.changed': 'Moliyaviy qoida o‘zgardi',
  'share.changed': 'Ulush qoidasi o‘zgardi',
  'purchase.opened': 'Buyurtma ochildi',
  'purchase.repriced': 'Narx qayta kelishildi',
  'purchase.executor': 'Ijrochi o‘zgardi',
  'purchase.cancelled': 'Buyurtma bekor qilindi',
  'finance.granted': 'Moliyaviy vakolat berildi',
  'finance.revoked': 'Moliyaviy vakolat olindi',
};
/** Yangi bo'limlar (nizo, pul yechish, promokod …) o'z nomlarini shu yerga qo'shadi. */
export const actionText = (a: string) =>
  a.startsWith('methods.') ? 'To‘lov usullari o‘zgardi' : ACTIONS[a] || a;
export const nameActions = (m: Record<string, string>) => void Object.assign(ACTIONS, m);
