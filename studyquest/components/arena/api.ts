'use client';
import { useCallback } from 'react';
import { useApp } from '../provider';
import { responseError } from '@/lib/outcome';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';
import { tr } from '@/lib/points';

/* 🏟 09: Arena — brauzer tomoni so'rovlari (/api/arena). Ball, vaqt va to'g'ri javob faqat serverda;
   bu yerda faqat tanlov yuboriladi va server holati o'qiladi. */

export function useArenaApi() {
  const { request } = useApp();
  const get = useCallback(
    async <T>(query = ''): Promise<T> => {
      const r = await request('/api/arena' + query);
      if (!r.ok) throw await responseError(r);
      return (await r.json()) as T;
    },
    [request],
  );
  const post = useCallback(
    async <T>(body: Record<string, unknown>): Promise<T> => {
      const r = await request('/api/arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw await responseError(r);
      return (await r.json()) as T;
    },
    [request],
  );
  return { get, post };
}

/** Uch tilli matn (kaliti va o'zgaruvchilari bilan — lib/points.ts dagi tr). */
export const tri =
  (lang: Lang) => (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);

/** Qurilmada saqlangan «Mening testlarim» (eski jonli test vositasi) — yangi xonaga savol manbai sifatida.
    Faqat bitta to'g'ri javobli, 2–4 variantli savollar olinadi (server ham shuni talab qiladi). */
export type LocalQuiz = {
  id: string;
  title: string;
  qs: { q: string; a: string[]; c: number; e?: string }[];
};
export function localQuizzes(): LocalQuiz[] {
  try {
    const raw = JSON.parse(localStorage.getItem('sq-edu-quizzes') || '[]') as {
      id?: string;
      title?: string;
      qs?: { t?: string; o?: string[]; c?: number[]; e?: string }[];
    }[];
    if (!Array.isArray(raw)) return [];
    return raw
      .map((x) => ({
        id: String(x.id || ''),
        title: String(x.title || '').slice(0, 80),
        qs: (Array.isArray(x.qs) ? x.qs : [])
          .filter(
            (q) =>
              typeof q.t === 'string' &&
              q.t.trim().length >= 3 &&
              Array.isArray(q.o) &&
              q.o.length >= 2 &&
              q.o.length <= 4 &&
              q.o.every((o) => typeof o === 'string' && o.trim()) &&
              Array.isArray(q.c) &&
              q.c.length === 1 &&
              q.c[0] < q.o.length,
          )
          .slice(0, 30)
          .map((q) => ({
            q: q.t!.trim().slice(0, 300),
            a: q.o!.map((o) => o.trim().slice(0, 120)),
            c: q.c![0],
            ...(q.e ? { e: String(q.e).trim().slice(0, 300) } : {}),
          })),
      }))
      .filter((x) => x.id && x.qs.length >= 1);
  } catch {
    return [];
  }
}
