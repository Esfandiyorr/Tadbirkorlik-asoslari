import 'server-only';
import crypto from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import type { MistakesFeed, MistakesView, PracticeItem, PracticeView } from '../learn';
import { check } from './auth';
import { quizTopics, siteGet, siteTransaction, topicQuiz } from './site-content';
import type { TopicQuestion } from './site-content';
import { ModuleDisabled } from './unistay/mode';
import { learnConfig, partOpenFor } from './learn-config';
import { legacyAccess } from './legacy-access';
import { lessons } from '../seed';
import banks from '../topic-quiz.generated.json';

/* 📕 08: «Xatolarim daftari». Mavzu testida (taqdimot ichida) har bir javob platformaga keladi: server javobni o'z
   bankidan tekshiradi (administrator o'zgartirgan savollar bo'lsa — o'shalardan) va noto'g'risini talabaning
   daftariga yozadi; keyinroq testda to'g'ri topsa — o'chiradi. Ertasi kuni «Bugun» sahifasi 5 daqiqalik mashqni
   taklif qiladi: o'sha mavzularning BOSHQA test savollari (xato qilingan savolning o'z javobi ochilmaydi — uni talaba
   testda qayta ishlaydi), har javobdan keyin to'g'ri variant va izoh. Yakuniy imtihon banki ishlatilmaydi. Mashq
   uchun ball, XP yoki baho berilmaydi.
   site/mistakes/<foydalanuvchi> = {w: {<savol>: {t, at, n, rev?}}, s?: mashq, last?: oxirgi yakunlangan mashq}.
   Savol kaliti — mavzu va savol matnining xeshi: savollar o'zgarsa eski yozuv shunchaki chiqmay qoladi. */

type Wrong = { t: string; at: number; n: number; rev?: number };
type Item = { id: string; t: string };
type Session = {
  id: string;
  at: number;
  items: Item[];
  picks?: Record<string, number>;
  done?: number;
};
type Book = { w?: Record<string, Wrong>; s?: Session; last?: number };
type Bank = { v: string; q: TopicQuestion[] };

const DAY = 86_400_000;
const TZ = 5 * 3_600_000; // Toshkent vaqti (UTC+5, yozgi vaqt yo'q)
const MAX_WRONG = 150;
const PRACTICE = 6;
const SESSION_TTL = DAY;

/** Toshkent bo'yicha bugungi kun boshlanishi. */
export const dayStart = (now: number) => Math.floor((now + TZ) / DAY) * DAY - TZ;
const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const pathOf = (a: Pick<Actor, 'id'>) => 'mistakes/' + keyOf(a.id);
export const qid = (t: string, q: TopicQuestion) =>
  t + '-' + crypto.createHash('sha256').update(String(q.q)).digest('hex').slice(0, 12);
export const isChoice = (
  q: TopicQuestion | undefined,
): q is Required<Pick<TopicQuestion, 'a' | 'c'>> & TopicQuestion =>
  !!q && Array.isArray(q.a) && q.a.length > 1 && Number.isInteger(q.c);
const openSession = (s: Session | undefined, now: number): s is Session =>
  !!s && !s.done && s.at > now - SESSION_TTL;
/** Taqdimot matni ichidagi <b>, <i>, <br> kabi teglar — oddiy matnga. */
export const plain = (s: unknown) =>
  String(s || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const topicOf = (t: string) => {
  const l = lessons.find((x) => x.id === t);
  return { lesson: l, topic: (l?.order ?? 0) + 1, title: l?.title || t };
};

/** Taqdimotdagi test qaysi savollar bilan ishlayotgan bo'lsa — o'sha bank (app/api/site/quiz bilan bir xil qoida). */
export async function bankOf(t: string): Promise<Bank | null> {
  const topic = quizTopics().find((x) => x.id === t);
  const base = (banks as Record<string, TopicQuestion[]>)[t];
  if (!topic?.count || !base) return null;
  const saved = await topicQuiz(t);
  if (saved?.q?.length === topic.count) return { v: String(saved.v || ''), q: saved.q };
  return { v: '', q: base };
}

async function opened(a: Actor) {
  return partOpenFor(await learnConfig(), 'mistakes', a);
}

function feedOf(b: Book | null, now: number): MistakesFeed {
  const start = dayStart(now);
  const w = Object.values(b?.w || {}).filter((x) => x && typeof x.at === 'number');
  const due = w.filter((x) => x.at < start && !(x.rev && x.rev >= x.at));
  return {
    open: true,
    due: due.length,
    when: due.length ? (due.some((x) => x.at >= start - DAY) ? 'kecha' : 'oldin') : null,
    total: w.length,
    today: !!b?.last && b.last >= start,
    active: openSession(b?.s, now),
  };
}

/** «Bugun» uchun (GET /api/learn). Bo'lim yopiq bo'lsa — null. */
export async function mistakesFeed(a: Actor, now = Date.now()): Promise<MistakesFeed | null> {
  if (!(await opened(a).catch(() => false))) return null;
  return feedOf(await siteGet<Book>(pathOf(a)), now);
}

async function sessionView(s: Session | undefined, now: number): Promise<PracticeView | null> {
  if (!s || (!s.done && s.at <= now - SESSION_TTL)) return null;
  const cache = new Map<string, Bank | null>();
  const items: PracticeItem[] = [];
  for (const [i, it] of s.items.entries()) {
    if (!cache.has(it.t)) cache.set(it.t, await bankOf(it.t).catch(() => null));
    const q = cache.get(it.t)?.q.find((x) => qid(it.t, x) === it.id);
    const { topic, title } = topicOf(it.t);
    const pick = s.picks?.['p' + i];
    const answered = pick !== undefined ? { pick } : {};
    if (!isChoice(q)) {
      // administrator savolni almashtirgan — o'tkazib yuboriladi
      items.push({ i, topic, title, q: '', a: [], gone: true, ...answered });
      continue;
    }
    items.push({
      i,
      topic,
      title,
      q: plain(q.q),
      a: q.a.map(plain),
      ...(pick !== undefined ? { pick, ok: pick === q.c, c: q.c, e: plain(q.e) } : {}),
    });
  }
  return {
    id: s.id,
    at: s.at,
    items,
    done: s.done || null,
    right: items.filter((x) => x.ok).length,
    total: items.length,
  };
}

/** GET /api/mistakes */
export async function mistakesView(a: Actor, now = Date.now()): Promise<MistakesView> {
  if (!(await opened(a))) throw new ModuleDisabled('mistakes');
  const b = await siteGet<Book>(pathOf(a));
  const by = new Map<string, number>();
  for (const x of Object.values(b?.w || {})) if (x?.t) by.set(x.t, (by.get(x.t) || 0) + 1);
  return {
    open: true,
    feed: feedOf(b, now),
    topics: [...by.entries()]
      .map(([t, n]) => ({ t, n, ...topicOf(t) }))
      .sort((x, y) => x.topic - y.topic)
      .map(({ t, n, topic, title }) => ({ t, n, topic, title })),
    session: await sessionView(b?.s, now),
  };
}

const answerInput = z
  .object({
    op: z.literal('answer'),
    t: z.string().regex(/^m\d{1,2}$/),
    qi: z.number().int().min(0).max(99),
    ai: z.number().int().min(-1).max(9),
    open: z.boolean().nullable().optional(),
    v: z.string().max(24).default(''),
  })
  .strict();
const startInput = z.object({ op: z.literal('start') }).strict();
const pickInput = z
  .object({
    op: z.literal('pick'),
    sid: z.string().regex(/^[a-f0-9]{16}$/),
    i: z
      .number()
      .int()
      .min(0)
      .max(PRACTICE - 1),
    ai: z.number().int().min(0).max(9),
  })
  .strict();

/** Taqdimotdagi mavzu testidan: bitta javob. Noto'g'ri — daftarga, to'g'ri — daftardan chiqadi. */
async function recordAnswer(a: Actor, p: z.infer<typeof answerInput>, now: number) {
  const bank = await bankOf(p.t);
  check(bank, 404, 'Bu mavzuda test yo‘q.');
  // test boshlangandan keyin administrator savollarni almashtirgan — eski savollar bo'yicha yozilmaydi
  if (p.v !== bank!.v) return { saved: false };
  const q = bank!.q[p.qi];
  check(q, 400, 'Savol topilmadi.');
  const choice = isChoice(q);
  check(
    choice ? p.ai >= 0 && p.ai < q.a!.length : typeof p.open === 'boolean',
    400,
    'Javob noto‘g‘ri yuborildi.',
  );
  // variantli savolni server o'zi tekshiradi; yozma (ochiq) savolda taqdimotning o'z tekshiruvi
  const wrong = choice ? p.ai !== q.c : !p.open;
  const id = qid(p.t, q);
  await siteTransaction<Book>(pathOf(a), (cur) => {
    const b: Book = cur && typeof cur === 'object' ? cur : {};
    const w = { ...(b.w || {}) };
    if (wrong) w[id] = { t: p.t, at: now, n: (Number(w[id]?.n) || 0) + 1 };
    else if (w[id]) delete w[id];
    else return cur;
    const keys = Object.keys(w);
    if (keys.length > MAX_WRONG)
      for (const k of keys.sort((x, y) => w[x].at - w[y].at).slice(0, keys.length - MAX_WRONG))
        delete w[k];
    return { ...b, w };
  });
  return { saved: true };
}

function shuffle<T>(xs: T[]) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}

/** Mashqni boshlash: ochiq mashq bo'lsa — o'sha (qayta boshlanmaydi). */
async function startPractice(a: Actor, now: number) {
  const b = (await siteGet<Book>(pathOf(a))) || {};
  if (openSession(b.s, now)) return;
  const w = Object.entries(b.w || {}).filter(([, x]) => x?.t);
  check(w.length, 409, 'Hozircha xatolar yo‘q — mavzu testini ishlang.');
  // eng yangi xato qilingan mavzu birinchi; har mavzudan navbatma-navbat
  const topics = [...new Set(w.sort((x, y) => y[1].at - x[1].at).map(([, x]) => x.t))];
  const wrongIds = new Set(w.map(([id]) => id));
  const pools: Item[][] = [];
  for (const t of topics) {
    const { lesson } = topicOf(t);
    const bank = lesson ? await bankOf(t) : null;
    if (!bank) continue;
    // savollar darsga ruxsati bor foydalanuvchiga ochiladi (taqdimotning o'zi kabi)
    if (
      !(await legacyAccess(a, lesson!).then(
        () => true,
        () => false,
      ))
    )
      continue;
    const pool = bank.q
      .filter((q) => isChoice(q) && !wrongIds.has(qid(t, q)))
      .map((q) => ({ id: qid(t, q), t }));
    if (pool.length) pools.push(shuffle(pool));
  }
  const items: Item[] = [];
  while (items.length < PRACTICE && pools.some((x) => x.length))
    for (const pool of pools) {
      const x = pool.shift();
      if (x && items.length < PRACTICE) items.push(x);
    }
  check(items.length, 409, 'Mashq uchun savol topilmadi.');
  const s: Session = { id: crypto.randomBytes(8).toString('hex'), at: now, items };
  // bir vaqtda ikki marta bosilsa — birinchisi qoladi
  await siteTransaction<Book>(pathOf(a), (cur) => {
    const c: Book = cur && typeof cur === 'object' ? cur : {};
    return openSession(c.s, now) ? cur : { ...c, s };
  });
}

/** Mashqdagi bitta javob: bir marta qabul qilinadi; oxirgisidan keyin mashq yakunlanadi. */
async function pick(a: Actor, p: z.infer<typeof pickInput>, now: number) {
  const s0 = (await siteGet<Book>(pathOf(a)))?.s;
  check(
    s0 && s0.id === p.sid && openSession(s0, now),
    409,
    'Bu mashq tugagan yoki eskirgan — yangisini boshlang.',
  );
  const it = s0!.items[p.i];
  check(it, 400, 'Savol topilmadi.');
  const q = (await bankOf(it.t))?.q.find((x) => qid(it.t, x) === it.id);
  if (isChoice(q)) check(p.ai < q.a.length, 400, 'Javob noto‘g‘ri yuborildi.');
  await siteTransaction<Book>(pathOf(a), (cur) => {
    const s = cur?.s;
    if (!cur || !s || s.id !== p.sid || !openSession(s, now) || s.picks?.['p' + p.i] !== undefined)
      return cur;
    const picks = { ...(s.picks || {}), ['p' + p.i]: isChoice(q) ? p.ai : -1 };
    const finished = Object.keys(picks).length >= s.items.length;
    if (!finished) return { ...cur, s: { ...s, picks } };
    // yakunlandi: shu mavzulardagi xatolar «mashq qilindi» — «Bugun»dagi taklif yangi xatogacha yo'qoladi
    const ts = new Set(s.items.map((x) => x.t));
    const w = { ...(cur.w || {}) };
    for (const [k, x] of Object.entries(w)) if (ts.has(x.t)) w[k] = { ...x, rev: now };
    return { ...cur, w, s: { ...s, picks, done: now }, last: now };
  });
}

export async function mistakesAct(a: Actor, raw: unknown, now = Date.now()) {
  if (!(await opened(a))) throw new ModuleDisabled('mistakes');
  const op = (raw as { op?: unknown } | null)?.op;
  if (op === 'answer') return recordAnswer(a, answerInput.parse(raw), now);
  if (op === 'start') {
    startInput.parse(raw);
    await startPractice(a, now);
  } else await pick(a, pickInput.parse(raw), now);
  return mistakesView(a, now);
}

/** 09: Arena xonasidagi javoblar (mavzu testidan olingan savollar) — daftarga: noto'g'risi yoziladi, to'g'risi
    o'chadi (mavzu testidagi kabi). Bo'lim shu foydalanuvchiga yopiq bo'lsa — hech narsa yozilmaydi. */
export async function noteArenaAnswers(
  a: Pick<Actor, 'id' | 'role' | 'classId'>,
  items: { t: string; k: string; ok: boolean }[],
  now = Date.now(),
) {
  if (!items.length || !(await opened(a as Actor))) return false;
  await siteTransaction<Book>(pathOf(a), (cur) => {
    const b: Book = cur && typeof cur === 'object' ? cur : {};
    const w = { ...(b.w || {}) };
    let changed = false;
    for (const x of items) {
      if (!x.ok) {
        w[x.k] = { t: x.t, at: now, n: (Number(w[x.k]?.n) || 0) + 1 };
        changed = true;
      } else if (w[x.k]) {
        delete w[x.k];
        changed = true;
      }
    }
    if (!changed) return cur;
    const keys = Object.keys(w);
    if (keys.length > MAX_WRONG)
      for (const k of keys.sort((x, y) => w[x].at - w[y].at).slice(0, keys.length - MAX_WRONG))
        delete w[k];
    return { ...b, w };
  });
  return true;
}

/** Hisob o'chirilganda. */
export const forgetMistakes = (key: string) => ({ ['mistakes/' + key]: null });
