'use client';
import { useEffect, useState } from 'react';
import {
  Bell,
  ClipboardCheck,
  Flag,
  Keyboard,
  Megaphone,
  MessageCircleQuestion,
  NotebookPen,
  PlayCircle,
  Radio,
} from 'lucide-react';
import { tr } from '@/lib/points';
import { REMINDER_ROTATE_MS } from '@/lib/reminders';
import type { Lang } from '@/lib/types';
import { levelRank, type Level } from '@/lib/announce';

/* 🔔 Bosh sahifa bannerdagi «Eslatmalar»: bir vaqtda bitta eslatma, har REMINDER_ROTATE_MS da keyingisi
   (sichqoncha ustida yoki fokusda — to'xtaydi; nuqtalar bilan tanlash mumkin). */

export type ReminderCard = {
  key: string;
  at: number;
  /** reply — 08: savolga javob keldi (talaba) yoki javob kutayotgan savollar (xodim) */
  kind: 'topic' | 'quiz' | 'yz' | 'race' | 'note' | 'reply' | 'resume' | 'practice' | 'news';
  title: string;
  /** «23:59 gacha» yoki «15:00 da» (administrator eslatmasida bo'lmaydi) */
  when?: string;
  go?: () => void;
};
const ICON = {
  topic: ClipboardCheck,
  quiz: Radio,
  yz: Keyboard,
  race: Flag,
  note: Bell,
  reply: MessageCircleQuestion,
  resume: PlayCircle,
  practice: NotebookPen,
  news: Megaphone,
} as const;

/** 📢 10: e'lonlar bosh sahifada — muhim va shoshilinchlari eslatmalar boshida, oddiylari oxirida. */
export function newsCards<
  T extends { id: string; h?: string; t: string; at: number; level?: Level },
>(news: T[] | undefined, read: (x: T) => void) {
  const card = (x: T): ReminderCard => ({
    key: 'news-' + x.id,
    at: x.at,
    kind: 'news',
    title: x.h || x.t.replace(/\s+/g, ' ').slice(0, 90),
    go: () => read(x),
  });
  const list = (news || []).slice(0, 4);
  return {
    first: list.filter((x) => levelRank(x.level) > 0).map(card),
    rest: list.filter((x) => !levelRank(x.level)).map(card),
  };
}

/** Administrator eslatmasidagi havola: «#bo'lim», «/sahifa» yoki https:// (yangi oynada). */
export function followLink(link: string) {
  if (link.startsWith('#')) location.hash = link.slice(1);
  else if (link.startsWith('/')) location.href = link;
  else window.open(link, '_blank', 'noopener,noreferrer');
}

export function HomeReminders({ items, lang }: { items: ReminderCard[]; lang: Lang }) {
  const [index, setIndex] = useState(0),
    [paused, setPaused] = useState(false);
  const n = items.length,
    current = n ? index % n : 0,
    first = items[0]?.key;
  // yangi muhim karta (masalan, savolga javob) boshiga qo'shilsa — darhol o'sha ko'rsatiladi
  useEffect(() => setIndex(0), [first]);
  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % n), REMINDER_ROTATE_MS);
    return () => clearInterval(t);
  }, [n, paused]);
  return (
    <div
      className="hb-plans hb-reminders"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <h2>
        {tr(lang, 'Eslatmalar', 'Reminders', 'Напоминания', 'home.reminders.title')}
        {n > 1 && (
          <span className="hb-count">
            {current + 1}/{n}
          </span>
        )}
      </h2>
      {n ? (
        <ul>
          {items.map((p, j) => {
            const Icon = ICON[p.kind];
            const body = (
              <>
                <Icon size={16} aria-hidden="true" />
                <span className="hb-plan-title">{p.title}</span>
                {p.when && <em>{p.when}</em>}
              </>
            );
            return (
              <li key={p.key} hidden={j !== current} className={j === current ? 'is-on' : ''}>
                {p.go ? (
                  <button type="button" onClick={p.go}>
                    {body}
                  </button>
                ) : (
                  <div className="hb-note">{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="hb-empty">
          {tr(
            lang,
            'Hozircha eslatma yo‘q',
            'No reminders yet',
            'Пока нет напоминаний',
            'home.no-reminders-yet.empty',
          )}
        </p>
      )}
      {n > 1 && (
        <div
          className="hb-dots"
          role="group"
          aria-label={tr(lang, 'Eslatmalar', 'Reminders', 'Напоминания', 'home.reminders.aria')}
        >
          {items.map((p, j) => (
            <button
              key={p.key}
              type="button"
              aria-label={tr(
                lang,
                '{j}-eslatma',
                'Reminder {j}',
                'Напоминание {j}',
                'home.reminder.aria',
                { j: j + 1 },
              )}
              aria-current={j === current ? 'true' : undefined}
              onClick={() => setIndex(j)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
