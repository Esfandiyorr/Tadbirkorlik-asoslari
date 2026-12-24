'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from './provider';

/* 📥 Kirgan odamning shaxsiy ma'lumoti (masalan, GET /api/learn): bir sahifada bir necha joy ishlatadi — bitta so'rov
   va qisqa kesh. Xato bo'lsa oldingi holat qoladi va failed = true (chaqiruvchi «Ma'lumot olinmadi» deydi). Boshqa
   hisobga o'tilganda eski odamning ma'lumoti ko'rinmaydi. */
export function feedStore<T>(url: string, ttl: number) {
  type Cache = { uid: string; at: number; v: T };
  let cache: Cache | null = null;
  let pending: { uid: string; job: Promise<void> } | null = null;
  const listeners = new Set<(v: T) => void>();
  const troubles = new Set<(failed: boolean) => void>();

  /** enabled = false — so'rov yuborilmaydi (bo'lim yopiq). */
  function useFeed(enabled = true) {
    const { data, request } = useApp();
    const uid = (enabled && data?.user?.id) || '';
    const [feed, setFeed] = useState<T | null>(cache && cache.uid === uid ? cache.v : null);
    const [failed, setFailed] = useState(false);
    const reload = useCallback(
      async (force = true) => {
        if (!uid) return;
        if (!force && cache?.uid === uid && Date.now() - cache.at < ttl) return setFeed(cache.v);
        if (pending?.uid !== uid) {
          const mine = { uid, job: Promise.resolve() };
          pending = mine;
          mine.job = (async () => {
            let ok = false;
            try {
              const r = await request(url);
              if (!r.ok) return;
              const v = (await r.json()) as T;
              // shu orada boshqa hisobga kirilgan bo'lsa — kechikkan javob tashlab yuboriladi
              if (pending !== mine) return;
              cache = { uid, at: Date.now(), v };
              for (const f of listeners) f(v);
              ok = true;
            } catch {
              // tarmoq yoki server xatosi — oldingi holat qoladi
            } finally {
              if (pending === mine) {
                pending = null;
                for (const f of troubles) f(!ok);
              }
            }
          })();
        }
        await pending?.job;
      },
      [uid, request],
    );
    useEffect(() => {
      listeners.add(setFeed);
      troubles.add(setFailed);
      void reload(false);
      return () => {
        listeners.delete(setFeed);
        troubles.delete(setFailed);
      };
    }, [reload]);
    return { feed: uid && cache?.uid === uid ? feed : null, failed, reload };
  }
  /** Keshdagi holatni joyida yangilaydi (masalan, dars sahifasi joyni saqlagach). */
  function patch(uid: string, change: (v: T) => T | null) {
    const v = cache?.uid === uid ? change(cache.v) : null;
    if (!cache || !v) return;
    cache = { ...cache, v };
    for (const f of listeners) f(v);
  }
  /** Ma'lumot o'zgardi: keyingi ko'rsatishda kesh kutilmasdan qayta so'raladi. */
  function stale() {
    if (cache) cache = { ...cache, at: 0 };
  }
  return { useFeed, patch, stale };
}
