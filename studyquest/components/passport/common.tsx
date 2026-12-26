'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, CircleUserRound, Clock3, CloudOff, RotateCcw } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useL } from '../courses/parts';
import { passportWords } from '@/lib/passport-text';
import { responseError, type RequestError } from '@/lib/outcome';
import type { PassportView, ShownState } from '@/lib/passport';

/* 🪪 19: pasport sahifalarining umumiy qismlari — matn, ma'lumot olish, yuborish va uch xil holat belgisi. */
export const PASSPORT_API = '/api/passport';
export function useWords() {
  const L = useL();
  return useMemo(() => ({ L, W: passportWords(L) }), [L]);
}

export function usePassport() {
  const { request } = useApp();
  const [data, set] = useState<PassportView | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await request(PASSPORT_API);
      if (!r.ok) throw await responseError(r);
      set((await r.json()) as PassportView);
      setError(null);
    } catch (e) {
      setError(e as RequestError);
    }
  }, [request]);
  useEffect(() => void load(), [load]);
  return { data, set, error, load };
}
/** Sahifaning umumiy holati: hamma amal yangi ko'rinishni qaytaradi va u shu yerga qo'yiladi. */
export type Mine = {
  view: PassportView;
  set: (v: PassportView) => void;
  load: () => Promise<void>;
};
/** Amal: band, xato matni; yozuv boshqa oynada o'zgargan bo'lsa — yangisi olinadi. */
export function useAct({ set, load }: Pick<Mine, 'set' | 'load'>) {
  const { request } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(
    async (body: object | FormData): Promise<PassportView | null> => {
      setBusy(true);
      setError('');
      try {
        const r = await request(PASSPORT_API, {
          method: 'POST',
          body: body instanceof FormData ? body : JSON.stringify(body),
        });
        if (!r.ok) throw await responseError(r);
        const v = (await r.json()) as PassportView;
        set(v);
        return v;
      } catch (e) {
        setError((e as Error).message);
        if (['STALE', 'PREVIEW'].includes((e as RequestError).code || '')) await load();
        return null;
      } finally {
        setBusy(false);
      }
    },
    [request, set, load],
  );
  return { run, busy, error, setError };
}
export function Oops({ text }: { text: string }) {
  return text ? (
    <p className="form-error" role="alert">
      {text}
    </p>
  ) : null;
}
export function Lost({ text, retry }: { text?: string; retry: () => void }) {
  const { L } = useWords();
  return (
    <div className="iv-lost panel" role="alert">
      <CloudOff size={26} aria-hidden="true" />
      <b>
        {text ||
          L(
            'Ma’lumot olinmadi',
            'Could not load',
            'Не удалось загрузить',
            'passport.could-not-load.text',
          )}
      </b>
      <Button variant="outline" onClick={retry}>
        <RotateCcw size={15} aria-hidden="true" />
        {L('Qayta urinish', 'Try again', 'Повторить', 'passport.try-again.button')}
      </Button>
    </div>
  );
}
export function Wait() {
  const { L } = useWords();
  return (
    <p className="muted" role="status">
      {L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'passport.loading.text')}
    </p>
  );
}

const STATE_ICON = { ok: BadgeCheck, sent: Clock3, own: CircleUserRound } as const;
/** Kim tasdiqlagan: belgi va so'z birga (faqat rangga tayanmaydi). */
export function StateMark({ state }: { state: ShownState }) {
  const { W } = useWords();
  const Icon = STATE_ICON[state];
  return (
    <span className={'pp-state is-' + state}>
      <Icon size={15} aria-hidden="true" />
      {W.state[state]}
    </span>
  );
}
