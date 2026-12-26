import 'server-only';
import type { Actor } from '../types';
import type { HomeMine } from '../home-facts';
import { moduleOff } from './admin/gate';
import { arenaStore } from './arena/store';
import { learnConfig, partOpenFor } from './learn-config';
import { canEarn, freeShare } from './commerce/earnings';
import { referralOn } from './commerce/on';
import { freeBonuses } from './commerce/referral';
import { currentBook, libraryCount } from './library';
import { openOrder, openServices } from './services';
import { myLearners } from './unistay/course-made';
import { usageWeek } from './usage';
import { grantsOn, nextGrant } from './grants';
import { passportFill, passportOn } from './passport';

/* 📊 Bosh sahifadagi ko'rsatkichlarning server qismi (qaysi biri chiqishini lib/home-facts.ts tanlaydi).
   Har bo'lim bitta manba beradi; bo'lim moduli o'chiq bo'lsa manba umuman o'qilmaydi. Bitta manbadagi xato
   boshqasini to'xtatmaydi: o'sha maydon kelmaydi, xolos. Faqat so'ragan odamning o'z ma'lumoti va umumiy sonlar.

   Keyingi promtlar shu ro'yxatga bittadan qator qo'shadi:
     14 — buyurtma bosqichi (order allaqachon bor), 17 — eng yaqin grant muddati (grant),
     18 — mentor bilan uchrashuv ('mentorship'), 19 — pasport to'ldirilgani (passport),
     20 — o'z e'lonlari ('marketplace'), 21 — chegirmalar ('discounts'), 23 — haftalik maqsad ('life-ai'). */
type Key = keyof HomeMine;
type Source<K extends Key> = {
  module: string;
  load: (a: Actor) => Promise<HomeMine[K] | null>;
};
const SOURCES: { [K in Key]-?: Source<K> } = {
  order: { module: 'services', load: openOrder },
  book: { module: 'library', load: currentBook },
  arena: {
    module: 'arena',
    load: async (a) =>
      partOpenFor(await learnConfig(), 'arena', a) ? (await arenaStore()).points(a.id) : null,
  },
  library: { module: 'library', load: () => shared('library', libraryCount) },
  services: { module: 'services', load: () => shared('services', openServices) },
  usage: { module: 'usage-stats', load: usageWeek },
  learners: { module: 'teacher-courses', load: myLearners },
  share: {
    module: 'earnings',
    load: async (a) => ((await canEarn(a)) ? await freeShare(a) : null),
  },
  bonus: {
    module: 'referral',
    load: async (a) => {
      if (!referralOn()) return null;
      const [b] = [...(await freeBonuses(a, 'course')), ...(await freeBonuses(a, 'service'))].sort(
        (x, y) => x.until - y.until,
      );
      return b ? { percent: b.percent, until: b.until } : null;
    },
  },
  grant: { module: 'grant-ai', load: async (a) => (grantsOn() ? nextGrant(a) : null) },
  passport: { module: 'passport', load: async (a) => (passportOn() ? passportFill(a) : null) },
};

/** Hamma uchun bir xil sonlar 5 daqiqa xotirada: har bosh sahifa ochilganda baza o'qilmaydi. Bo'lim yopiq bo'lsa (null)
    saqlanmaydi: administrator ochgan zahoti chiqsin. */
const TTL = 5 * 60_000;
const kept = new Map<string, { at: number; v: number }>();
async function shared(key: string, load: () => Promise<number | null>, now = Date.now()) {
  const hit = kept.get(key);
  if (hit && now - hit.at < TTL && process.env.STUDYQUEST_DEMO !== 'true') return hit.v;
  const v = await load();
  if (v) kept.set(key, { at: now, v });
  else kept.delete(key);
  return v;
}

export async function homeMine(a: Actor): Promise<HomeMine> {
  const out: HomeMine = {};
  await Promise.all(
    (Object.keys(SOURCES) as Key[]).map(async (k) => {
      const s = SOURCES[k];
      if (moduleOff(s.module)) return;
      const v = await s.load(a).catch(() => null);
      if (v) (out as Record<string, unknown>)[k] = v;
    }),
  );
  return out;
}
