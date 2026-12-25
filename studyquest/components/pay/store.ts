'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../provider';
import { isPlayApp } from '@/lib/play-app';
import { responseError } from '@/lib/outcome';
import type { PayStatus, ProductKind } from '@/lib/commerce/types';

/* 💳 15: to'lov holati — bitta mahsulot uchun bitta so'rov (karta va oyna bir xil holatni ko'radi). */
type Entry = { value: PayStatus | null; at: number; wait?: Promise<PayStatus> };
const memory = new Map<string, Entry>();
const listeners = new Set<() => void>();
const say = () => listeners.forEach((f) => f());

/** To'lash bo'limi shu yerda ko'rinadimi: modul yoqilgan va Play Market ilovasi emas (Google qoidasi). */
export function usePayOn() {
  const { data } = useApp();
  const [web, setWeb] = useState(false);
  useEffect(() => setWeb(!isPlayApp()), []);
  return web && !!data?.user && !!data.enabledModules?.includes('finance');
}
export function usePay(kind: ProductKind, product: string, on = true) {
  const { request, data } = useApp();
  const key = (data?.user?.id || '') + '|' + kind + '|' + product;
  const [, turn] = useState(0);
  const [error, setError] = useState('');
  const load = useCallback(
    async (force = true) => {
      const cur = memory.get(key);
      if (!force && cur && (cur.wait || Date.now() - cur.at < 15_000)) return;
      const wait = request(`/api/pay?kind=${kind}&product=${encodeURIComponent(product)}`).then(
        async (r) => {
          if (!r.ok) throw await responseError(r);
          return (await r.json()) as PayStatus;
        },
      );
      memory.set(key, { value: cur?.value || null, at: Date.now(), wait });
      try {
        memory.set(key, { value: await wait, at: Date.now() });
        setError('');
      } catch (e) {
        memory.set(key, { value: cur?.value || null, at: 0 });
        setError((e as Error).message);
      }
      say();
    },
    [request, key, kind, product],
  );
  useEffect(() => {
    if (!on) return;
    const f = () => turn((n) => n + 1);
    listeners.add(f);
    void load(false);
    // bankdan qaytganda holat yangilanadi
    const back = () => document.visibilityState === 'visible' && void load(false);
    document.addEventListener('visibilitychange', back);
    return () => {
      listeners.delete(f);
      document.removeEventListener('visibilitychange', back);
    };
  }, [on, load]);
  const set = useCallback(
    (value: PayStatus) => {
      memory.set(key, { value, at: Date.now() });
      say();
    },
    [key],
  );
  return { status: on ? memory.get(key)?.value || null : null, error, load, set };
}
