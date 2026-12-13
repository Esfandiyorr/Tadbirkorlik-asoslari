'use client';
import { canJoinLive, gameName, gamePath, type LiveGame } from './announcements';
import { accessOf, topicPoints, tr } from '@/lib/points';
import { DEFAULT_REMINDERS, remindersFor, type Reminders } from '@/lib/reminders';
import type { Data, Lang, Lesson } from '@/lib/types';
import { followLink, type ReminderCard } from './home-reminders';

/* 🔔 Bosh sahifadagi «Eslatmalar» ma'lumoti: administrator yozgan qisqa eslatmalar hamda avtomatik — bugun muddati
   tugaydigan ball beriladigan mavzular va bugungi jonli o'yin (qaysi biri chiqishini administrator «📢 E'lonlar»da
   tanlaydi). Ko'rinishi — components/home.tsx. */

const TZ = 18000000; // Toshkent: UTC+5
const navigate = (view: string) => {
  // 🏁 poyga — alohida sahifa (/poyga)
  if (view.startsWith('/')) location.href = view;
  else location.hash = view;
};
const dayOf = (t: number) => new Date(t + TZ).toISOString().slice(0, 10);
const clock = (t: number) => {
  const d = new Date(t + TZ);
  return (
    String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0')
  );
};
export type Plan = ReminderCard & {
  kind: 'topic' | 'quiz' | 'yz' | 'race';
  /** «23:59 gacha» yoki «15:00 da» */
  when: string;
  go: () => void;
};
/** Bugungi rejalar: bugun (Toshkent) muddati tugaydigan, hali to'liq ball olinmagan mavzular va bugungi jonli o'yin. */
export function todayPlans(
  d: Data,
  lessons: Lesson[],
  live: LiveGame | null,
  lang: Lang,
  open: (l: Lesson) => void,
  now = Date.now(),
): Plan[] {
  const today = dayOf(now);
  const plans: Plan[] = [];
  for (const l of lessons) {
    const a = accessOf(d, l.id);
    if (a?.state !== 'score' || !a.due || a.due < now || dayOf(a.due) !== today) continue;
    if (topicPoints(d.user?.readingHistory?.[l.id]).total >= 100) continue;
    plans.push({
      key: 'topic-' + l.id,
      at: a.due,
      kind: 'topic',
      title: `${l.order + 1}-${tr(lang, 'mavzu', 'topic', 'тема')}: ${l.title}`,
      when: tr(lang, `${clock(a.due)} gacha`, `until ${clock(a.due)}`, `до ${clock(a.due)}`),
      go: () => open(l),
    });
  }
  if (
    live &&
    live.end > now &&
    dayOf(live.start) === today &&
    canJoinLive(d.user || undefined, live)
  )
    plans.push({
      key: 'live',
      at: live.start,
      kind: live.type,
      title: gameName(live, lang),
      when:
        live.start <= now
          ? tr(lang, 'hozir', 'now', 'сейчас')
          : tr(
              lang,
              `${clock(live.start)} da`,
              `at ${clock(live.start)}`,
              `в ${clock(live.start)}`,
            ),
      go: () => navigate(gamePath(live)),
    });
  return plans.sort((x, y) => x.at - y.at);
}

/** «Eslatmalar»: avval avtomatik (vaqti bo'yicha), keyin administrator yozganlari (yangisi oldin). */
export function homeReminders(
  d: Data,
  lessons: Lesson[],
  live: LiveGame | null,
  reminders: Reminders | null | undefined,
  lang: Lang,
  open: (l: Lesson) => void,
  now = Date.now(),
): ReminderCard[] {
  const auto = (reminders || DEFAULT_REMINDERS).auto;
  const plans = todayPlans(d, lessons, auto.live ? live : null, lang, open, now).filter(
    (p) => auto.topics || p.kind !== 'topic',
  );
  const who = { id: d.user?.id, group: d.user?.classId };
  // hammaga atalganlari (e'lonlar bilan) va shu talabaning guruhiga yoki o'ziga atalganlari (shaxsiy ma'lumotda)
  const mine = [...remindersFor(reminders?.items, who, now), ...remindersFor(d.reminders, who, now)]
    .filter((r, i, all) => all.findIndex((x) => x.id === r.id) === i)
    .sort((a, b) => b.at - a.at);
  const notes: ReminderCard[] = mine.map((r) => ({
    key: 'note-' + r.id,
    at: r.at,
    kind: 'note',
    title: r.t,
    ...(r.link ? { go: () => followLink(r.link!) } : {}),
  }));
  return [...plans, ...notes];
}
