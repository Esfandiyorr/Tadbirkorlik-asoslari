'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from './provider';
import type { LearnFeedView, Place } from '@/lib/learn';
import type { ReminderCard } from './home-reminders';

/* 📚 08: GET /api/learn — «Savol berish» ochiqmi, javob kelgan savollar va javob kutayotganlar soni. Bir sahifada
   bir necha joy (dars paneli, «Bugun», menyu) ishlatadi — bitta so'rov, 60 soniya keshda. Xato bo'lsa bo'limlar
   shunchaki ko'rinmaydi: sayt to'xtamaydi. */
type Cache = { uid: string; at: number; v: LearnFeedView };
let cache: Cache | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<(v: LearnFeedView) => void>();
const TTL = 60_000;

export function useLearnFeed() {
  const { data, request } = useApp();
  const uid = data?.user?.id || '';
  const [feed, setFeed] = useState<LearnFeedView | null>(
    cache && cache.uid === uid ? cache.v : null,
  );
  const reload = useCallback(
    async (force = true) => {
      if (!uid) return;
      if (!force && cache?.uid === uid && Date.now() - cache.at < TTL) return setFeed(cache.v);
      pending ??= (async () => {
        try {
          const r = await request('/api/learn');
          if (!r.ok) return;
          const v = (await r.json()) as LearnFeedView;
          cache = { uid, at: Date.now(), v };
          for (const f of listeners) f(v);
        } catch {
          // tarmoq yoki server xatosi — oldingi holat qoladi
        } finally {
          pending = null;
        }
      })();
      await pending;
    },
    [uid, request],
  );
  useEffect(() => {
    listeners.add(setFeed);
    void reload(false);
    return () => {
      listeners.delete(setFeed);
    };
  }, [reload]);
  return { feed: uid && cache?.uid === uid ? feed : null, reload };
}

/** Dars sahifasi joyni saqlagach: keshdagi «Davom etish» darhol yangilanadi (bosh sahifa eski joyni ko'rsatmasin). */
export function patchResume(uid: string, place: Place) {
  const r = cache?.uid === uid ? cache.v.resume : null;
  if (!cache || !r?.open) return;
  const v: LearnFeedView = {
    ...cache.v,
    resume: { ...r, last: place, by: { ...r.by, [place.course]: place } },
  };
  cache = { ...cache, v };
  for (const f of listeners) f(v);
}

/** «Bugun»dagi kartalar: talabaga — savoliga javob keldi (bosilsa yozishma ochiladi); xodimga — javob kutayotganlar. */
export function learnCards(feed: LearnFeedView | null, role?: string): ReminderCard[] {
  const ask = feed?.ask;
  if (!ask?.open) return [];
  const go = (hash: string) => () => {
    location.hash = hash;
  };
  if (role === 'teacher' || role === 'admin')
    return ask.waiting
      ? [
          {
            key: 'ask-wait',
            at: 0,
            kind: 'reply',
            title: `Javob kutayotgan savollar: ${ask.waiting} ta`,
            go: go('savollar'),
          },
        ]
      : [];
  if (!ask.replies) return [];
  return [
    {
      key: 'ask-reply',
      at: 0,
      kind: 'reply',
      title:
        ask.replies === 1 && ask.latest
          ? `Savolingizga javob keldi: «${ask.latest.lessonTitle}»`
          : `${ask.replies} ta savolingizga javob keldi`,
      go: go(ask.replies === 1 && ask.latest ? 'savollar/' + ask.latest.ref : 'savollar'),
    },
  ];
}
