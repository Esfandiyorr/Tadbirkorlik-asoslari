'use client';
import { ArrowRight, NotebookPen } from 'lucide-react';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import type { MistakesFeed } from '@/lib/learn';
import type { ReminderCard } from './home-reminders';
import type { Vars } from '@/lib/cms/runtime';

/* 📕 08: «Xatolarim daftari». Taqdimotdagi mavzu testida har javob serverga yuboriladi (server o'zi tekshiradi va
   xatolarni yozadi). Ertasi kuni «Bugun»da: «Bugun 5 daqiqa mashq qiling». Mashq (#mashq) — o'sha mavzuning boshqa
   test savollari; to'g'ri javob va izoh faqat javob berilgandan keyin serverdan keladi. Ball berilmaydi. Bo'lim
   yopiq bo'lsa — hech narsa yuborilmaydi va ko'rinmaydi. */
type Req = (u: string, i?: RequestInit) => Promise<Response>;
export type Answer = { t: string; qi: number; ai: number; open: boolean | null; v: string };
export const post = (request: Req, body: unknown) =>
  request('/api/mistakes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const due = (m: MistakesFeed | null | undefined) =>
  !!m?.open && (m.active || (m.due > 0 && !m.today));
const dueText = (m: MistakesFeed, lang: Lang) =>
  m.when === 'kecha'
    ? tr(
        lang,
        'Kecha {due} ta savolda xato qilgansiz.',
        'Yesterday you got {due} questions wrong.',
        'Вчера вы ошиблись в вопросах: {due}.',
        'lesson.yesterday-got-questions-wrong.text',
        { due: m.due },
      )
    : tr(
        lang,
        'Oldingi kunlarda {due} ta savolda xato qilgansiz.',
        'Earlier you got {due} questions wrong.',
        'Ранее вы ошиблись в вопросах: {due}.',
        'lesson.earlier-got-questions-wrong.text',
        { due: m.due },
      );

/** «Daftar» dizaynidagi «Bugungi ishlar» qatori. */
export function mistakesCards(
  feed: { mistakes?: MistakesFeed | null } | null,
  lang: Lang = 'uz',
): ReminderCard[] {
  const m = feed?.mistakes;
  if (!m || !due(m)) return [];
  return [
    {
      key: 'mistakes',
      at: 0,
      kind: 'practice',
      title: m.active
        ? tr(
            lang,
            'Boshlangan mashqni yakunlang',
            'Finish the practice you started',
            'Завершите начатую тренировку',
            'lesson.finish-practice-started.label',
          )
        : tr(
            lang,
            'Bugun 5 daqiqa mashq qiling',
            'Practise for 5 minutes today',
            'Потренируйтесь сегодня 5 минут',
            'lesson.practise-for-5-minutes.label',
          ) +
          ' — ' +
          dueText(m, lang).replace(/\.$/, ''),
      go: () => {
        location.hash = 'mashq';
      },
    },
  ];
}

/** Asl dizayndagi bosh sahifa kartasi. */
export function MistakesCard() {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { feed } = useLearnFeed();
  const m = feed?.mistakes;
  if (!m || !due(m)) return null;
  return (
    <section
      className="resume-card is-practice"
      aria-labelledby="practice-h"
      data-testid="practice-card"
    >
      <span className="resume-icon" aria-hidden="true">
        <NotebookPen size={24} />
      </span>
      <div className="resume-text">
        <p className="resume-kicker">
          {L('Xatolarim daftari', 'My mistakes', 'Мои ошибки', 'lesson.my-mistakes.text')}
        </p>
        <h2 id="practice-h">
          {m.active
            ? L(
                'Boshlangan mashqni yakunlang',
                'Finish the practice you started',
                'Завершите начатую тренировку',
                'lesson.finish-practice-started.title',
              )
            : L(
                'Bugun 5 daqiqa mashq qiling',
                'Practise for 5 minutes today',
                'Потренируйтесь сегодня 5 минут',
                'lesson.practise-for-5-minutes.title',
              )}
        </h2>
        {!m.active && (
          <p className="muted">
            {dueText(m, lang)}{' '}
            {L(
              'Ularni takrorlab, bilimingizni mustahkamlang.',
              'Go over them to make it stick.',
              'Повторите их, чтобы закрепить знания.',
              'lesson.go-over-them-make.text',
            )}
          </p>
        )}
      </div>
      <a className="resume-go" href="#mashq">
        {m.active
          ? L('Davom etish', 'Continue', 'Продолжить', 'lesson.continue.label')
          : L(
              'Mashqni boshlash',
              'Start practice',
              'Начать тренировку',
              'lesson.start-practice.label',
            )}{' '}
        <ArrowRight size={17} aria-hidden="true" />
      </a>
    </section>
  );
}
