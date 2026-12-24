/* 🕘 Kabinetdagi «So'nggi faollik»: yangi yozuv saqlanmaydi — har manbaning o'zidagi oxirgi vaqt yig'iladi (dars —
   to'xtagan joy, buyurtma, savol, suhbat, kitob, sertifikat). Vaqti noma'lum yozuv kirmaydi. */
import { got, type CabinetFeed } from './cabinet';
import { lessonHref } from './lesson-questions';
import type { Place } from './learn';
import type { OrderStage } from './services';
import { bookHref } from './today';

export type Activity = { key: string; at: number; href: string } & (
  | { kind: 'lesson'; title: string; topic: number; slide: number }
  | { kind: 'order'; title: string; stage: OrderStage }
  | { kind: 'ask'; title: string; reply: boolean }
  | { kind: 'chat'; reply: boolean }
  | { kind: 'book'; title: string; page?: number; done: boolean }
  | { kind: 'cert'; pct: number }
);

export function activityOf({
  feed,
  places = {},
  chatHref,
  now,
}: {
  feed: CabinetFeed | null;
  places?: Record<string, Place>;
  chatHref: string;
  now: number;
}): Activity[] {
  const out: Activity[] = [];
  for (const p of Object.values(places))
    out.push({
      key: 'lesson:' + p.course,
      kind: 'lesson',
      at: p.at,
      href: lessonHref(p.lesson, p.slide),
      title: p.lessonTitle,
      topic: p.topic,
      slide: p.slide + 1,
    });
  for (const o of got(feed?.orders) || [])
    out.push({
      key: 'order:' + o.id,
      kind: 'order',
      at: o.at,
      href: 'services/mine/' + o.id,
      title: o.title,
      stage: o.stage,
    });
  for (const a of got(feed?.asks) || [])
    out.push({
      key: 'ask:' + a.ref,
      kind: 'ask',
      at: a.at,
      href: 'savollar/' + a.ref,
      title: a.title,
      reply: !!a.reply,
    });
  const chat = got(feed?.chat);
  if (chat)
    out.push({ key: 'chat', kind: 'chat', at: chat.at, href: chatHref, reply: !!chat.reply });
  for (const b of got(feed?.books) || [])
    out.push({
      key: 'book:' + b.id,
      kind: 'book',
      at: b.at,
      href: bookHref(b),
      title: b.title,
      ...(b.page ? { page: b.page } : {}),
      done: !!b.done,
    });
  for (const c of got(feed?.certs) || [])
    out.push({
      key: 'cert:' + c.id,
      kind: 'cert',
      at: c.at,
      href: 'sertifikat/' + c.id,
      pct: c.pct,
    });
  // qurilma soati orqada bo'lsa ham bugungi ish yo'qolmasin: 1 kungacha «kelajak» — bugun
  return out.filter((x) => x.at > 0 && x.at <= now + 86400000).sort((a, b) => b.at - a.at);
}
