'use client';
import { useEffect } from 'react';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import { outage, responseError } from '@/lib/outcome';

/* 🎁 16.1-6: taklif havolasi — `/?taklif=<tasodifiy belgi>`. Belgi brauzerda 30 kun saqlanadi va manzildan olib
   tashlanadi; odam kirgach server uni bir marta tekshiradi (yangi hisobmi, o'zi emasmi, avval bog'langanmi). */
const KEY = 'unistay-taklif';
const KEEP = 30 * 86400_000;
const CODE = /^[A-Za-z0-9]{10,20}$/;

export function invited(): string {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as {
      code: string;
      at: number;
    } | null;
    if (v && CODE.test(v.code) && Date.now() - v.at < KEEP) return v.code;
    if (v) localStorage.removeItem(KEY);
  } catch {
    /* xotira yopiq — havola shu safar ishlamaydi, xolos */
  }
  return '';
}
const forget = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* yuqoridagidek */
  }
};

export function useInvite() {
  const { data, request, toast, lang } = useApp();
  const user = data?.user?.id || '';
  const on = !!data?.enabledModules?.includes('referral');
  useEffect(() => {
    const url = new URL(location.href);
    const code = url.searchParams.get('taklif');
    if (code === null) return;
    // birinchi havola saqlanadi: keyin ochilgan boshqasi uni almashtirmaydi
    if (CODE.test(code) && !invited())
      try {
        localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
      } catch {
        /* yuqoridagidek */
      }
    url.searchParams.delete('taklif');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, []);
  useEffect(() => {
    const code = user && on ? invited() : '';
    if (!code) return;
    let live = true;
    void (async () => {
      try {
        const r = await request('/api/referral', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op: 'join', code }),
        });
        if (!r.ok) throw await responseError(r);
        forget();
        if (live && (await r.json()).joined)
          toast(
            tr(
              lang,
              'Do‘stingizning taklifi qabul qilindi',
              'Your friend’s invitation is accepted',
              'Приглашение друга принято',
              'invite.friends-invitation-accepted.message',
            ),
          );
      } catch (e) {
        // aloqa uzilgan bo'lsa keyingi ochilishda qayta uriniladi
        if (!outage(e) && (e as { status?: number }).status !== 429) forget();
      }
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, on]);
}
