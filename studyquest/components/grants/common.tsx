'use client';
import { useCallback, useEffect, useState } from 'react';
import { CircleAlert, CircleCheck, CircleHelp, CloudOff, RotateCcw } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useNames } from './names';
import { responseError, type RequestError } from '@/lib/outcome';
import type { MatchState } from '@/lib/grants';

/* 🌍 17: grant sahifalarining umumiy qismlari — ma'lumot olish, yuborish, xato va moslik belgisi. */
export const GRANTS_API = '/api/grants';

/** Sahifa ma'lumoti: yuklash, xato va qayta urinish. set — amaldan keyingi javobni qo'yish. */
export function useGrantData<T>(url: string) {
  const { request } = useApp();
  const [data, set] = useState<T | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const load = useCallback(async () => {
    try {
      const r = await request(url);
      if (!r.ok) throw await responseError(r);
      set((await r.json()) as T);
      setError(null);
    } catch (e) {
      setError(e as RequestError);
    }
  }, [request, url]);
  useEffect(() => void load(), [load]);
  return { data, set, error, load };
}
export function useGrantPost() {
  const { request } = useApp();
  return useCallback(
    async <T,>(body: object): Promise<T> => {
      const r = await request(GRANTS_API, { method: 'POST', body: JSON.stringify(body) });
      if (!r.ok) throw await responseError(r);
      return (await r.json()) as T;
    },
    [request],
  );
}
export function Lost({ text, retry }: { text?: string; retry: () => void }) {
  const { L } = useNames();
  return (
    <div className="iv-lost panel" role="alert">
      <CloudOff size={26} aria-hidden="true" />
      <b>
        {text ||
          L(
            'Ma’lumot olinmadi',
            'Could not load',
            'Не удалось загрузить',
            'grants.could-not-load.text',
          )}
      </b>
      <Button variant="outline" onClick={retry}>
        <RotateCcw size={15} aria-hidden="true" />
        {L('Qayta urinish', 'Try again', 'Повторить', 'grants.try-again.button')}
      </Button>
    </div>
  );
}
export function Wait() {
  const { L } = useNames();
  return (
    <p className="muted" role="status">
      {L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'grants.loading.text')}
    </p>
  );
}

export const STATE_ICON = { ok: CircleCheck, no: CircleAlert, missing: CircleHelp } as const;
export function MatchBadge({ state, note }: { state: MatchState; note?: string }) {
  const { L } = useNames();
  const Icon = STATE_ICON[state];
  return (
    <span className={'gr-state is-' + state}>
      <Icon size={16} aria-hidden="true" />
      {state === 'ok'
        ? L('Mos', 'Fits', 'Подходит', 'grants.fits.text')
        : state === 'no'
          ? L(
              'Talab bajarilmagan',
              'Requirement not met',
              'Требование не выполнено',
              'grants.not-met.text',
            )
          : L(
              'Ma’lumot yetishmaydi',
              'Information missing',
              'Не хватает данных',
              'grants.info-missing.text',
            )}
      {note && <small>{note}</small>}
    </span>
  );
}
