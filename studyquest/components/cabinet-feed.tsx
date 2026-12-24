'use client';
import { useEffect } from 'react';
import { useApp } from './provider';
import { feedStore } from './feed-store';
import type { CabinetFeed, CabinetMe } from '@/lib/cabinet';

/* 🗂 12: GET /api/cabinet — o'z buyurtmalari, savollari, kitoblari va sertifikatlari. Bosh sahifa va kabinet bitta
   so'rovni ishlatadi; boshqa bo'limda biror ish qilib qaytganda eskisi ko'rinib qolmasin — kesh 1 soniya.
   Modul yopiq bo'lsa so'rov umuman yuborilmaydi. */
const store = feedStore<CabinetFeed>('/api/cabinet', 1_000);
export const useCabinet = () => {
  const { data } = useApp();
  return store.useFeed(!!data?.cabinet);
};

/** Profil rasmi almashdi yoki o'chdi: kabinet va sozlamalar darhol yangisini ko'rsatadi. */
export const patchMe = (uid: string, change: Partial<CabinetMe>) =>
  store.patch(uid, (v) =>
    v.me?.ok ? { ...v, me: { ok: true, v: { ...v.me.v, ...change } } } : null,
  );

/** «Adminga xabar» yoki «Buyurtmalarim» ochildi: undagi javob o'qildi — «Bugun»da qayta chiqmaydi. stamp — oxirgi
    xabar vaqti (yangi javob kelsa yana belgilanadi); 0 — hali yuklanmagan. */
export function useSeen(what: 'chat' | 'orders', stamp: number) {
  const { data, request } = useApp();
  const uid = data?.cabinet ? data.user?.id || '' : '';
  useEffect(() => {
    if (!uid || !stamp) return;
    void request('/api/cabinet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seen: what }),
    })
      .then((r) => r.ok && store.stale())
      // belgi qo'yilmasa — keyingi ochilishda yana uriniladi
      .catch(() => {});
  }, [uid, what, stamp, request]);
}
