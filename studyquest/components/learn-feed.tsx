'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from './provider';
import type { LearnFeedView, Place } from '@/lib/learn';
import type { ReminderCard } from './home-reminders';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';

/* 📚 08: GET /api/learn — «Savol berish» ochiqmi, javob kelgan savollar va javob kutayotganlar soni. Bir sahifada
   bir necha joy (dars paneli, «Bugun», menyu) ishlatadi — bitta so'rov, 60 soniya keshda. Xato bo'lsa bo'limlar
   shunchaki ko'rinmaydi: sayt to'xtamaydi (failed — bosh sahifa «Ma'lumot olinmadi» deb aytishi uchun). */
type Cache = { uid: string; at: number; v: LearnFeedView };
let cache: Cache | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<(v: LearnFeedView) => void>();
const troubles = new Set<(failed: boolean) => void>();
const TTL = 60_000;

export function useLearnFeed() {
  const { data, request } = useApp();
  const uid = data?.user?.id || '';
  const [feed, setFeed] = useState<LearnFeedView | null>(
    cache && cache.uid === uid ? cache.v : null,
  );
  const [failed, setFailed] = useState(false);
  const reload = useCallback(
    async (force = true) => {
      if (!uid) return;
      if (!force && cache?.uid === uid && Date.now() - cache.at < TTL) return setFeed(cache.v);
      pending ??= (async () => {
        let ok = false;
        try {
          const r = await request('/api/learn');
          if (!r.ok) return;
          const v = (await r.json()) as LearnFeedView;
          cache = { uid, at: Date.now(), v };
          for (const f of listeners) f(v);
          ok = true;
        } catch {
          // tarmoq yoki server xatosi — oldingi holat qoladi
        } finally {
          pending = null;
          for (const f of troubles) f(!ok);
        }
      })();
      await pending;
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
export function learnCards(
  feed: LearnFeedView | null,
  role?: string,
  lang: Lang = 'uz',
): ReminderCard[] {
  const ask = feed?.ask;
  if (!ask) return [];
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
            title: tr(
              lang,
              'Javob kutayotgan savollar: {waiting} ta',
              'Questions waiting: {waiting}',
              'Ждут ответа: {waiting}',
              'home.questions-waiting.label',
              { waiting: ask.waiting },
            ),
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
          ? tr(
              lang,
              'Savolingizga javob keldi: «{lessonTitle}»',
              'Your question was answered: “{lessonTitle}”',
              'На ваш вопрос ответили: «{lessonTitle}»',
              'home.question-was-answered.label',
              { lessonTitle: ask.latest.lessonTitle },
            )
          : tr(
              lang,
              '{replies} ta savolingizga javob keldi',
              'Your questions were answered: {replies}',
              'Ответов на ваши вопросы: {replies}',
              'home.questions-were-answered.label',
              { replies: ask.replies },
            ),
      go: go(ask.replies === 1 && ask.latest ? 'savollar/' + ask.latest.ref : 'savollar'),
    },
  ];
}
