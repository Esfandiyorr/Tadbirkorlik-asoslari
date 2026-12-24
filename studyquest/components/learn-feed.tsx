'use client';
import { feedStore } from './feed-store';
import type { LearnFeedView, Place } from '@/lib/learn';
import type { ReminderCard } from './home-reminders';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';

/* 📚 08: GET /api/learn — «Savol berish» ochiqmi, javob kelgan savollar va javob kutayotganlar soni. Bir sahifada
   bir necha joy (dars paneli, «Bugun», menyu) ishlatadi — bitta so'rov, 60 soniya keshda. Xato bo'lsa bo'limlar
   shunchaki ko'rinmaydi: sayt to'xtamaydi (failed — bosh sahifa «Ma'lumot olinmadi» deb aytishi uchun). */
const store = feedStore<LearnFeedView>('/api/learn', 60_000);
export const useLearnFeed = () => store.useFeed();

/** Dars sahifasi joyni saqlagach: keshdagi «Davom etish» darhol yangilanadi (bosh sahifa eski joyni ko'rsatmasin). */
export const patchResume = (uid: string, place: Place) =>
  store.patch(uid, (v) =>
    v.resume?.open
      ? {
          ...v,
          resume: { ...v.resume, last: place, by: { ...v.resume.by, [place.course]: place } },
        }
      : null,
  );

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
