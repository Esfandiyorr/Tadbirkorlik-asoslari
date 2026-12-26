import 'server-only';
import crypto from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../../types';
import {
  ARENA,
  CODE_RE,
  answerPoints,
  autoTeams,
  cleanNick,
  newCode,
  places,
  raceStandings,
  shortName,
  smallestTeam,
  splitEven,
  type RaceRound,
} from '../../arena/core';
import { SET_ID } from '../../arena/bank';
import type {
  ArenaHome,
  ArenaQuestionInput,
  ArenaReport,
  ArenaResult,
  ArenaReview,
  ArenaRoomCard,
  ArenaRoomView,
  ArenaTeamView,
  ArenaTop,
} from '../../arena/types';
import { ApiError, check } from '../auth';
import { learnConfig, partOpenFor } from '../learn-config';
import { closedFor } from '../student-limits';
import { groupLimitKey } from '../../student-limits';
import { requireCourse } from '../course-access';
import { legacyAccess } from '../legacy-access';
import { bankOf, isChoice, noteArenaAnswers, plain, qid } from '../mistakes';
import { quizTopics } from '../site-content';
import { lessons } from '../../seed';
import { ModuleDisabled } from '../unistay/mode';
import {
  dropSet,
  dropSetInput,
  hideSet,
  hideSetInput,
  mySets,
  openSets,
  saveSet,
  setForReport,
  setForRoom,
  setInput,
  shareSet,
  shareSetInput,
} from './bank';
import brandsJson from '../../../public/brands/brands.json';
import {
  arenaStore,
  roomLive,
  type AnswerRec,
  type ArenaStore,
  type PlayerRec,
  type RoomQ,
  type RoomRec,
} from './store';

/* 🏟 09: Arena «Jonli test» dvigateli. Hamma qaror serverda:
   • vaqt: savol ochilgan va yopiladigan payt (qStart, qEnd) serverda; mijoz qolgan vaqtni ko'rsatadi xolos;
     sahifa yangilansa yoki internet uzilib qaytsa — vaqt qaytadan boshlanmaydi;
   • ball: javob kelgan zahoti server hisoblaydi (core.ts: answerPoints); mijozdan ball qabul qilinmaydi;
   • javob foydalanuvchi + xona + savolga bog'langan: ikkinchi javob (ikki qurilma, qayta yuborish) yozilmaydi;
   • to'g'ri javob va izoh savol yopilmaguncha hech kimga yuborilmaydi;
   • xonani faqat uning egasi boshqaradi (administrator ko'radi va bekor qila oladi);
   • yopiq xonaga faqat ko'rsatilgan guruh talabalari kiradi; kod terish urinishlari cheklangan;
   • katta ekranda va ro'yxatlarda faqat taxallus (telefon, e-pochta, ichki id yo'q);
   • rasmiy xona (o'qituvchi) — Arena bali bir marta yoziladi; talaba xonasi — ballsiz; rasmiy bahoga qo'shilmaydi;
   • tashkilotchi o'zi ham o'ynasa (play) yoki bir o'zi ishlasa (solo) — xona doim ballsiz: o'z savollari bilan
     Arena bali yig'ib bo'lmaydi. Javobi qabul qilinmaguncha unga ham to'g'ri javob ko'rsatilmaydi.
   Bo'lim learnConfig.arena bilan boshqariladi: off (standart) | pilot | all; UNISTAY_MODULES=-arena — o'chirish. */

type Brand = {
  id: string;
  name: string;
  hex: string;
  path: string;
  cat: string;
  country: string;
  year: number;
  fact: [string, string, string];
  text?: boolean;
  vb?: string;
  body?: string;
  img?: string;
};
const BRANDS = (brandsJson as unknown as Brand[]).filter(
  (b) => b.path && !b.img && !b.text && !b.body,
);

const isStaff = (a: Pick<Actor, 'role'>) => a.role === 'teacher' || a.role === 'admin';
const hex = (n: number) => crypto.randomBytes(n).toString('hex');
const g = globalThis as {
  __arenaCfg?: { at: number; v: Awaited<ReturnType<typeof learnConfig>> };
  __arenaTries?: Map<string, number[]>;
  __arenaSeen?: Map<string, number>;
  __arenaData?: Map<string, { at: number; players: PlayerRec[]; answers: AnswerRec[] }>;
};
const tries = (g.__arenaTries ??= new Map<string, number[]>());
const seen = (g.__arenaSeen ??= new Map<string, number>());
const dataCache = (g.__arenaData ??= new Map<
  string,
  { at: number; players: PlayerRec[]; answers: AnswerRec[] }
>());

/** Sinovlar uchun: jarayon ichidagi keshlarni tozalash. */
export function resetArenaMemory() {
  g.__arenaCfg = undefined;
  tries.clear();
  seen.clear();
  dataCache.clear();
}

/* ---------------------------------- 🔐 kirish ---------------------------------- */

/** Sozlama har so'rovda o'qilmaydi: 5 soniyalik kesh (40 kishi har 1,5 soniyada so'raydi). */
async function config(now: number) {
  if (g.__arenaCfg && now - g.__arenaCfg.at < 5000) return g.__arenaCfg.v;
  const v = await learnConfig();
  g.__arenaCfg = { at: now, v };
  return v;
}
async function opened(a: Actor, now: number) {
  if (!partOpenFor(await config(now), 'arena', a)) return false;
  if (a.role === 'student' && (await closedFor(a)).includes('arena')) return false;
  return true;
}
async function gate(a: Actor, now: number) {
  if (!(await opened(a, now))) throw new ModuleDisabled('arena');
}
/** Arena shu odamga ochiqmi (rasm va blanka so'rovlari uchun ham). */
export const requireArena = (a: Actor, now = Date.now()) => gate(a, now);

/** Kod terish: shuncha noto'g'ri urinishdan keyin 5 daqiqa kutish (foydalanuvchi va manzil bo'yicha). */
function triesLeft(keys: string[], now: number) {
  return keys.every(
    (k) =>
      (tries.get(k) || []).filter((t) => now - t < ARENA.codeWindowMs).length < ARENA.codeTries,
  );
}
function noteMiss(keys: string[], now: number) {
  for (const k of keys) {
    const list = (tries.get(k) || []).filter((t) => now - t < ARENA.codeWindowMs);
    list.push(now);
    tries.set(k, list);
  }
  if (tries.size > 5000) tries.delete(tries.keys().next().value!);
}

/* ---------------------------------- 📦 ma'lumot ---------------------------------- */

const alive = (r: RoomRec, now: number) => roomLive(r) && now < r.expiresAt;

/** Xona; muddati o'tgan ochiq xona shu yerda yopiladi (kod bo'shaydi). */
async function load(store: ArenaStore, id: string, now: number) {
  check(/^r[a-f0-9]{16}$/.test(id), 404, 'Xona topilmadi.');
  let r = await store.room(id);
  check(r, 404, 'Xona topilmadi.');
  if (roomLive(r!) && now >= r!.expiresAt) {
    r = await store.mutateRoom(id, (x) =>
      roomLive(x) ? { ...x, status: 'closed', endedAt: now } : x,
    );
    if (r) await store.releaseCode(r);
  }
  return r!;
}

/** 🐞 Muammo xabari uchun: xona nomi va (egasi o'qituvchi bo'lsa) mas'uli. Faqat xona egasi yoki ishtirokchisiga. */
export async function roomForReport(a: Actor, id: string) {
  // blanka haqidagi shikoyat — har doim administratorlarga
  if (SET_ID.test(id))
    return { title: ('Blanka: ' + (await setForReport(a, id)).title).slice(0, 200), teacher: null };
  const store = await arenaStore();
  const r = /^r[a-f0-9]{16}$/.test(id) ? await store.room(id) : null;
  if (!r) return null;
  if (r.owner !== a.id && !(await store.players(r.id)).some((p) => p.uid === a.id)) return null;
  const teacher = r.official && r.owner !== a.id ? { id: r.owner, name: r.ownerName } : null;
  return { title: r.title.slice(0, 200), teacher };
}

/** Ishtirokchilar va javoblar: bitta server nusxasida 1 soniyalik kesh (har so'rov bazaga bormaydi). */
async function roomData(store: ArenaStore, id: string, now: number, fresh = false) {
  const c = dataCache.get(id);
  if (!fresh && c && now - c.at < 1000 && now >= c.at) return c;
  const [players, answers] = await Promise.all([store.players(id), store.answers(id)]);
  const v = { at: now, players, answers };
  dataCache.set(id, v);
  if (dataCache.size > 500) dataCache.delete(dataCache.keys().next().value!);
  return v;
}

const topicInfo = (t?: string) => {
  if (!t) return undefined;
  const l = lessons.find((x) => x.id === t);
  return l ? { t, n: (l.order ?? 0) + 1, title: l.title } : undefined;
};

function shuffle<T>(xs: T[]) {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [xs[i], xs[j]] = [xs[j], xs[i]];
  }
  return xs;
}
/** Variantlarni aralashtiradi (to'g'ri javob indeksi ham yangilanadi). */
function mixOptions(q: RoomQ): RoomQ {
  const order = shuffle(q.a.map((_, i) => i));
  return { ...q, a: order.map((i) => q.a[i]), c: order.indexOf(q.c) };
}

/* ---------------------------------- ❓ savollar ---------------------------------- */

/** Kurs mavzulari testlaridan (administrator o'zgartirgan bo'lsa — o'shalardan), mavzular navbatma-navbat. */
async function topicQuestions(topics: string[], count: number) {
  const pools: RoomQ[][] = [];
  for (const t of topics) {
    const bank = await bankOf(t);
    if (!bank) continue;
    const pool = bank.q.filter(isChoice).map((q): RoomQ => ({
      q: plain(q.q),
      a: q.a!.map(plain),
      c: q.c!,
      ...(plain(q.e) ? { e: plain(q.e) } : {}),
      t,
      k: qid(t, q),
    }));
    if (pool.length) pools.push(shuffle(pool));
  }
  const out: RoomQ[] = [];
  while (out.length < count && pools.some((p) => p.length))
    for (const p of pools) {
      const x = p.shift();
      if (x && out.length < count) out.push(mixOptions(x));
    }
  return out;
}

/** «Logoni top»: belgi (SVG) va to'rtta nom; nomi yozilgan yoki rastr belgilar ishlatilmaydi. */
function brandQuestions(count: number): RoomQ[] {
  const pick = shuffle([...BRANDS]).slice(0, count);
  return pick.map((b) => {
    const same = shuffle(BRANDS.filter((x) => x.id !== b.id && x.cat === b.cat));
    const rest = shuffle(BRANDS.filter((x) => x.id !== b.id && x.cat !== b.cat));
    const wrong = [...same, ...rest].slice(0, 3).map((x) => x.name);
    return mixOptions({
      q: 'Bu qaysi brendning belgisi?',
      a: [b.name, ...wrong],
      c: 0,
      e: (b.fact?.[0] || '') + (b.year ? ' (' + b.year + ')' : ''),
      logo: {
        d: b.path,
        hex: '#' + String(b.hex || '334155').replace(/^#/, ''),
        ...(b.vb ? { vb: b.vb } : {}),
      },
    });
  });
}

const customQ = z
  .object({
    q: z.string().trim().min(3).max(300),
    a: z.array(z.string().trim().min(1).max(120)).min(2).max(4),
    c: z.number().int().min(0).max(3),
    e: z.string().trim().max(300).optional(),
  })
  .strict()
  .refine((x) => x.c < x.a.length, { message: 'To‘g‘ri javob variantlar orasida bo‘lsin' });

const roomId = z.string().regex(/^r[a-f0-9]{16}$/);
const setId = z.string().regex(SET_ID);
const createInput = z
  .object({
    op: z.literal('create'),
    mode: z.enum(['classic', 'race', 'brand']),
    title: z.string().trim().max(80).default(''),
    source: z.enum(['topics', 'set', 'custom', 'brand']),
    topics: z
      .array(z.string().regex(/^m\d{1,2}$/))
      .max(20)
      .default([]),
    set: setId.optional(),
    custom: z.array(customQ).max(ARENA.maxQ).optional(),
    count: z.number().int().min(ARENA.minQ).max(ARENA.maxQ),
    perQ: z
      .number()
      .int()
      .refine((v) => (ARENA.perQ as readonly number[]).includes(v)),
    groups: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    show: z.enum(['each', 'end', 'self']).default('each'),
    teams: z.number().int().min(0).max(ARENA.teamsMax).default(0),
    /** men ham o'ynayman (xona ballsiz bo'ladi) */
    play: z.boolean().default(false),
    /** bir o'zim: kutish xonasisiz darhol boshlanadi, kodi hech kimga ko'rinmaydi */
    solo: z.boolean().default(false),
    nick: z.string().max(60).optional(),
  })
  .strict();
const joinInput = z
  .object({
    op: z.literal('join'),
    code: z.string().trim().max(12),
    nick: z.string().max(60).optional(),
  })
  .strict();
const roomOp = (op: string) => z.object({ op: z.literal(op), room: roomId }).strict();
const answerInput = z
  .object({
    op: z.literal('answer'),
    room: roomId,
    qi: z.number().int().min(0).max(99),
    choice: z.number().int().min(0).max(9),
  })
  .strict();

/* ---------------------------------- 🏗 xona ---------------------------------- */

async function create(a: Actor, p: z.infer<typeof createInput>, now: number) {
  const store = await arenaStore();
  const staff = isStaff(a);
  const play = p.play || p.solo;
  // tashkilotchi o'zi o'ynasa — ballsiz: savollarni o'zi tuzgan bo'lishi mumkin
  const official = staff && !play;
  check(!p.solo || p.mode !== 'race', 400, 'Jamoaviy poyga bir kishi bilan o‘ynalmaydi.');
  check(
    (p.mode === 'brand') === (p.source === 'brand'),
    400,
    '«Logoni top» faqat brend belgilari bilan o‘ynaladi.',
  );
  // talaba: bir vaqtda bitta ochiq xona; yopiq xona — faqat o'z guruhi uchun
  let groups = Array.from(new Set(p.groups.map(groupLimitKey).filter(Boolean)));
  const mine = play || !staff ? await store.ownedRooms(a.id, 10) : [];
  if (!staff) {
    const own = groupLimitKey(a.classId);
    check(
      groups.every((x) => x === own),
      403,
      'Foydalanuvchi xonani faqat o‘z guruhi uchun yopa oladi.',
    );
    check(
      !mine.some((r) => alive(r, now) && !r.solo),
      409,
      'Sizda ochiq xona bor — avval uni yakunlang.',
    );
  }
  let qs: RoomQ[] = [];
  let topics: string[] = [];
  let setTitle = '';
  if (p.source === 'topics') {
    const known = new Set(
      quizTopics()
        .filter((t) => t.count > 0)
        .map((t) => t.id),
    );
    topics = Array.from(new Set(p.topics)).filter((t) => known.has(t));
    check(topics.length, 400, 'Kamida bitta mavzu tanlang.');
    if (!staff) {
      // talaba faqat o'ziga ochiq mavzulardan xona tuzadi
      await requireCourse(a);
      for (const t of topics) {
        const l = lessons.find((x) => x.id === t);
        check(l, 404, 'Mavzu topilmadi.');
        await legacyAccess(a, l!);
      }
    }
    qs = await topicQuestions(topics, p.count);
  } else if (p.source === 'brand') qs = brandQuestions(p.count);
  else {
    let list: ArenaQuestionInput[] = p.custom || [];
    if (p.source === 'set') {
      const s = await setForRoom(a, p.set || '');
      list = s.qs;
      setTitle = s.title;
    }
    qs = shuffle(
      list.map((x): RoomQ => ({
        q: x.q,
        a: x.a,
        c: x.c,
        ...(x.e ? { e: x.e } : {}),
        ...(x.img ? { img: x.img } : {}),
      })),
    )
      .slice(0, p.count)
      .map(mixOptions);
  }
  check(qs.length >= ARENA.minQ, 409, 'Savollar yetarli emas (kamida ' + ARENA.minQ + ' ta).');
  check(p.mode !== 'race' || p.teams !== 1, 400, 'Poygada kamida 2 ta jamoa bo‘ladi.');
  const title =
    p.title ||
    setTitle ||
    (p.mode === 'brand'
      ? 'Logoni top'
      : p.mode === 'race'
        ? 'Jamoaviy poyga'
        : topics.length === 1
          ? topicInfo(topics[0])?.title || 'Jonli test'
          : 'Jonli test');
  const pics = qs.map((q) => q.img).filter((x): x is string => !!x);
  // tashlab ketilgan bir kishilik o'yin yangisiga xalaqit bermaydi
  for (const r of mine.filter((x) => x.solo && alive(x, now))) {
    const shut = await store.mutateRoom(r.id, (x) =>
      roomLive(x) ? { ...x, status: 'closed', endedAt: now } : x,
    );
    if (shut) await store.releaseCode(shut);
  }
  const base: Omit<RoomRec, 'code'> = {
    id: 'r' + hex(8),
    owner: a.id,
    ownerName: (a.name || '').slice(0, 60),
    official,
    ...(play ? { play: true } : {}),
    ...(p.solo ? { solo: true } : {}),
    ...(pics.length ? { pics } : {}),
    mode: p.mode,
    show: p.show,
    title,
    topics,
    perQ: p.perQ,
    groups,
    teamsN: p.mode === 'race' ? p.teams : 0,
    qs,
    status: 'lobby',
    qi: -1,
    qStart: 0,
    qEnd: 0,
    createdAt: now,
    expiresAt: now + ARENA.lobbyMs,
    v: 0,
  };
  for (let i = 0; i < 6; i++) {
    const r: RoomRec = { ...base, code: newCode(() => crypto.randomInt(1_000_000) / 1_000_000) };
    if (await store.insertRoom(r)) {
      if (!p.solo) await store.log(r.id, 'create', a.id, { mode: r.mode, official, q: qs.length });
      if (p.source === 'set' && p.set) await store.usedSet(p.set);
      if (play)
        await store.join(r.id, {
          uid: a.id,
          nick: cleanNick(p.nick) || shortName(a.name),
          classId: groupLimitKey(a.classId),
          role: a.role,
          at: now,
          seen: now,
        });
      if (!p.solo) return { room: r.id, code: r.code };
      await start(a, r.id, now);
      return { room: r.id };
    }
  }
  throw new ApiError(503, 'Kod band — birozdan keyin qayta urinib ko‘ring.');
}

async function join(a: Actor, p: z.infer<typeof joinInput>, ip: string, now: number) {
  const store = await arenaStore();
  const keys = ['u:' + a.id, ...(ip ? ['ip:' + ip] : [])];
  if (!triesLeft(keys, now)) {
    await store.log('-', 'code-limit', a.id);
    throw new ApiError(429, 'Juda ko‘p noto‘g‘ri urinish. 5 daqiqadan keyin qayta urinib ko‘ring.');
  }
  const code = p.code.replace(/\s+/g, '');
  const id = CODE_RE.test(code) ? await store.roomIdByCode(code, now) : null;
  const r = id ? await load(store, id, now) : null;
  if (!r || !alive(r, now) || r.code !== code || (r.solo && r.owner !== a.id)) {
    noteMiss(keys, now);
    throw new ApiError(404, 'Kod topilmadi yoki muddati tugagan.');
  }
  if (r.owner === a.id) return { room: r.id, host: true };
  if (r.groups.length && a.role !== 'admin' && !r.groups.includes(groupLimitKey(a.classId))) {
    await store.log(r.id, 'join-denied', a.id, { reason: 'group' });
    throw new ApiError(403, 'Bu xona boshqa guruh uchun ochilgan.');
  }
  // kurs savollari — kursga kirishi bor talabaga (mustaqil o'quvchi kursni ochgan bo'lsin)
  if (a.role === 'student' && r.qs.some((q) => q.t)) await requireCourse(a);
  const { players } = await roomData(store, r.id, now, true);
  const already = players.find((x) => x.uid === a.id);
  if (!already) check(players.length < ARENA.maxPlayers, 409, 'Xona to‘lgan.');
  let nick = cleanNick(p.nick) || shortName(a.name);
  const taken = new Set(players.filter((x) => x.uid !== a.id).map((x) => x.nick.toLowerCase()));
  for (let i = 2; taken.has(nick.toLowerCase()) && i < 99; i++)
    nick = (cleanNick(p.nick) || shortName(a.name)).slice(0, ARENA.nickMax - 3) + ' ' + i;
  const { player, fresh } = await store.join(r.id, {
    uid: a.id,
    nick,
    classId: groupLimitKey(a.classId),
    role: a.role,
    at: now,
    seen: now,
  });
  dataCache.delete(r.id);
  // poyga boshlangandan keyin kelgan — eng kichik jamoaga (keyingi raunddan hisobga olinadi)
  if (r.mode === 'race' && r.teams?.length && !r.assign?.[a.id])
    await store.mutateRoom(r.id, (x) =>
      x.teams?.length && !x.assign?.[a.id]
        ? { ...x, assign: { ...x.assign, [a.id]: smallestTeam(x.teams, x.assign || {}) } }
        : x,
    );
  return { room: r.id, host: false, nick: player.nick, again: !fresh };
}

async function own(a: Actor, id: string, now: number, admin = false) {
  const store = await arenaStore();
  const r = await load(store, id, now);
  check(
    r.owner === a.id || (admin && a.role === 'admin'),
    403,
    'Bu xonani faqat uning egasi boshqaradi.',
  );
  return { store, r };
}

/** Raund boshidagi jamoa a'zolari: shu payt faol bo'lganlar (yoki oldingi savolga javob berganlar). */
function rosterOf(
  r: RoomRec,
  players: PlayerRec[],
  answers: AnswerRec[],
  now: number,
  all: boolean,
): Record<string, string[]> {
  const answeredPrev = new Set(answers.filter((x) => x.qi === r.qi).map((x) => x.uid));
  const out: Record<string, string[]> = Object.fromEntries((r.teams || []).map((t) => [t, []]));
  for (const p of players) {
    const team = r.assign?.[p.uid];
    if (!team || !(team in out)) continue;
    if (all || now - p.seen < ARENA.presentMs || answeredPrev.has(p.uid)) out[team].push(p.uid);
  }
  return out;
}

async function start(a: Actor, id: string, now: number) {
  const { store, r } = await own(a, id, now);
  check(r.status === 'lobby' && alive(r, now), 409, 'Xona allaqachon boshlangan yoki yopilgan.');
  const { players } = await roomData(store, id, now, true);
  check(players.length, 409, 'Hali hech kim qo‘shilmadi.');
  let race: Partial<RoomRec> = {};
  if (r.mode === 'race') {
    const n = r.teamsN || autoTeams(players.length);
    check(
      players.length >= 2 && n >= 2 && n <= players.length,
      409,
      'Poyga uchun har jamoaga kamida bitta ishtirokchi kerak (' + Math.max(2, n) + ' kishi).',
    );
    const { assign, teams } = splitEven(
      players.map((p) => p.uid),
      n,
      () => crypto.randomInt(1_000_000) / 1_000_000,
    );
    race = { teams, assign };
  }
  const next = await store.mutateRoom(id, (x) => {
    if (x.status !== 'lobby') return x;
    const y: RoomRec = {
      ...x,
      ...race,
      status: 'question',
      qi: 0,
      qStart: now,
      qEnd: now + x.perQ * 1000,
      startedAt: now,
      expiresAt: now + ARENA.roomMs,
    };
    if (y.mode === 'race') y.rounds = { '0': rosterOf(y, players, [], now, true) };
    return y;
  });
  if (!r.solo) await store.log(id, 'start', a.id, { players: players.length });
  return next;
}

async function closeQuestion(a: Actor, id: string, now: number) {
  const { store } = await own(a, id, now);
  return store.mutateRoom(id, (x) =>
    x.status === 'question' && now < x.qEnd ? { ...x, qEnd: now } : x,
  );
}

async function next(a: Actor, id: string, now: number) {
  const { store, r } = await own(a, id, now);
  check(r.status === 'question', 409, 'Xona boshlanmagan yoki tugagan.');
  check(now >= r.qEnd, 409, 'Avval joriy savolni yoping.');
  if (r.qi + 1 >= r.qs.length) return finish(a, id, now);
  const { players, answers } = await roomData(store, id, now, true);
  return store.mutateRoom(id, (x) => {
    if (x.status !== 'question' || x.qi !== r.qi || now < x.qEnd) return x;
    const qi = x.qi + 1;
    const y: RoomRec = { ...x, qi, qStart: now, qEnd: now + x.perQ * 1000 };
    if (y.mode === 'race')
      y.rounds = { ...(x.rounds || {}), [String(qi)]: rosterOf(x, players, answers, now, false) };
    return y;
  });
}

/** Yakunlash: bir marta. Qayta bosilsa (yoki ikki qurilmadan) — ball ikkinchi marta yozilmaydi. */
async function finish(a: Actor, id: string, now: number) {
  const { store } = await own(a, id, now);
  let did = false;
  const r = await store.mutateRoom(id, (x) => {
    did = false;
    if (x.status !== 'question') return x;
    did = true;
    return { ...x, status: 'done', endedAt: now, qEnd: Math.min(x.qEnd, now) };
  });
  if (!r || !did) return r;
  await store.releaseCode(r);
  const { players, answers } = await roomData(store, id, now, true);
  if (r.official) {
    const sum = new Map<string, number>();
    for (const x of answers) sum.set(x.uid, (sum.get(x.uid) || 0) + x.pts);
    await store.award(
      id,
      players
        .filter((p) => p.uid !== r.owner)
        .map((p) => ({ uid: p.uid, pts: sum.get(p.uid) || 0 })),
      now,
    );
  }
  // «Xatolarim daftari»: kurs savollaridagi xatolar (javob bermagani yozilmaydi)
  await Promise.all(
    players
      .filter((p) => p.role === 'student')
      .map((p) =>
        noteArenaAnswers(
          { id: p.uid, role: 'student', classId: p.classId },
          answers
            .filter((x) => x.uid === p.uid && r.qs[x.qi]?.t && r.qs[x.qi]?.k)
            .map((x) => ({ t: r.qs[x.qi].t!, k: r.qs[x.qi].k!, ok: x.ok })),
          now,
        ).catch(() => false),
      ),
  );
  if (!r.solo)
    await store.log(id, 'finish', a.id, { players: players.length, answers: answers.length });
  dataCache.delete(id);
  return store.room(id);
}

async function cancel(a: Actor, id: string, now: number) {
  const { store } = await own(a, id, now, true);
  const r = await store.mutateRoom(id, (x) =>
    roomLive(x) ? { ...x, status: 'closed', endedAt: now } : x,
  );
  if (r) await store.releaseCode(r);
  if (!r?.solo) await store.log(id, 'cancel', a.id);
  return r;
}

async function answer(a: Actor, p: z.infer<typeof answerInput>, now: number) {
  const store = await arenaStore();
  const r = await load(store, p.room, now);
  check(r.status === 'question', 409, 'Savol yopilgan — javob qabul qilinmadi.');
  check(p.qi === r.qi, 409, 'Bu savol yopilgan — javob qabul qilinmadi.');
  check(now < r.qEnd, 409, 'Vaqt tugadi — javob qabul qilinmadi.');
  let { players } = await roomData(store, r.id, now);
  if (!players.some((x) => x.uid === a.id)) ({ players } = await roomData(store, r.id, now, true));
  check(
    players.some((x) => x.uid === a.id),
    403,
    'Avval xonaga kod bilan qo‘shiling.',
  );
  const q = r.qs[r.qi];
  check(p.choice < q.a.length, 400, 'Javob noto‘g‘ri yuborildi.');
  const ok = p.choice === q.c;
  const ms = Math.max(0, now - r.qStart);
  const got = await store.answer(r.id, {
    uid: a.id,
    qi: r.qi,
    choice: p.choice,
    ok,
    pts: answerPoints(ok, ms, r.perQ * 1000, r.mode),
    ms,
    at: now,
  });
  const c = dataCache.get(r.id);
  if (c && got.fresh) c.answers.push(got.answer);
  // tashkilotchi o'ynayotgan xonada hamma javob bersa, vaqt tugashini kutish shart emas
  if (r.play && got.fresh) {
    const all = await roomData(store, r.id, now, true);
    const done = new Set(all.answers.filter((x) => x.qi === r.qi).map((x) => x.uid));
    if (all.players.every((x) => done.has(x.uid)))
      await store.mutateRoom(r.id, (x) =>
        x.status === 'question' && x.qi === r.qi && now < x.qEnd ? { ...x, qEnd: now } : x,
      );
  }
  // to'g'ri yoki noto'g'ri — savol yopilmaguncha aytilmaydi
  return { accepted: true, qi: r.qi, choice: got.answer.choice, again: !got.fresh };
}

/* ---------------------------------- 👀 ko'rinish ---------------------------------- */

function reviewOf(q: RoomQ, list: AnswerRec[]): ArenaReview {
  const counts = q.a.map(() => 0);
  for (const x of list) if (x.choice < counts.length) counts[x.choice]++;
  const right = counts[q.c] || 0;
  let common: number | null = null;
  counts.forEach((n, i) => {
    if (i !== q.c && n > 0 && (common === null || n > counts[common])) common = i;
  });
  return {
    c: q.c,
    ...(q.e ? { e: q.e } : {}),
    pct: list.length ? Math.round((right * 100) / list.length) : 0,
    counts,
    answered: list.length,
    common,
  };
}

function totals(players: PlayerRec[], answers: AnswerRec[], r: RoomRec) {
  const by = new Map<string, { points: number; correct: number; answered: number }>();
  for (const p of players)
    if (r.play || p.uid !== r.owner) by.set(p.uid, { points: 0, correct: 0, answered: 0 });
  for (const x of answers) {
    const t = by.get(x.uid);
    if (!t) continue;
    t.points += x.pts;
    t.correct += x.ok ? 1 : 0;
    t.answered++;
  }
  const rows = players
    .filter((p) => by.has(p.uid))
    .map((p) => ({ uid: p.uid, nick: p.nick, ...by.get(p.uid)! }))
    .sort((x, y) => y.points - x.points || y.correct - x.correct);
  const pl = places(rows.map((x) => x.points));
  return rows.map((x, i) => ({ ...x, place: pl[i] }));
}

/** Jamoalar jadvali: faqat yopilgan raundlar (ochiq savol natijasi hali yo'q). */
function teamsOf(r: RoomRec, answers: AnswerRec[], now: number): ArenaTeamView[] | undefined {
  if (r.mode !== 'race' || !r.teams?.length) return undefined;
  const lastClosed =
    r.status === 'done' || r.status === 'closed'
      ? r.qi
      : r.status === 'question'
        ? now >= r.qEnd
          ? r.qi
          : r.qi - 1
        : -1;
  const rounds: RaceRound[] = [];
  for (let i = 0; i <= lastClosed; i++) {
    const roster = r.rounds?.[String(i)];
    if (!roster) continue;
    rounds.push({ roster, correct: answers.filter((x) => x.qi === i && x.ok).map((x) => x.uid) });
  }
  const st = raceStandings(r.teams, rounds);
  const members = (t: string) => Object.values(r.assign || {}).filter((x) => x === t).length;
  return st.map((s) => ({
    key: s.key,
    members: members(s.key),
    avg: s.avg,
    place: s.place,
    last: s.rounds.length ? (s.rounds[s.rounds.length - 1] ?? null) : null,
    rounds: s.rounds.length,
  }));
}

function resultOf(r: RoomRec, mine: AnswerRec[], place: number | null): ArenaResult {
  const by = new Map(mine.map((x) => [x.qi, x]));
  const items = r.qs.map((q, i) => {
    const x = by.get(i);
    return {
      i,
      q: q.q,
      a: q.a,
      c: q.c,
      ...(q.e ? { e: q.e } : {}),
      choice: x ? x.choice : null,
      ok: !!x?.ok,
      ...(q.logo ? { logo: q.logo } : {}),
      ...(q.img ? { img: q.img } : {}),
      ...(q.t ? { topic: topicInfo(q.t) } : {}),
    };
  });
  const wrong = new Map<string, number>();
  for (const it of items)
    if (!it.ok && it.topic) wrong.set(it.topic.t, (wrong.get(it.topic.t) || 0) + 1);
  return {
    points: mine.reduce((s, x) => s + x.pts, 0),
    correct: mine.filter((x) => x.ok).length,
    total: r.qs.length,
    place,
    counted: r.official,
    items,
    review: [...wrong]
      .map(([t, n]) => ({ ...topicInfo(t)!, wrong: n }))
      .filter((x) => x.title)
      .sort((x, y) => y.wrong - x.wrong),
  };
}

const verOf = (r: RoomRec, now: number) =>
  r.v + '.' + (r.status === 'question' && now >= r.qEnd ? 1 : 0);

export async function arenaView(a: Actor, id: string, ver = '', now = Date.now()) {
  await gate(a, now);
  const store = await arenaStore();
  const r = await load(store, id, now);
  const host = r.owner === a.id;
  const isIn = (d: { players: PlayerRec[] }) => d.players.some((p) => p.uid === a.id);
  const joined =
    !host && (isIn(await roomData(store, id, now)) || isIn(await roomData(store, id, now, true)));
  // administrator kod bilan qo'shilgan bo'lsa — oddiy ishtirokchi, qo'shilmagan bo'lsa — kuzatuvchi
  const role: ArenaRoomView['role'] = host
    ? 'host'
    : a.role === 'admin' && !joined
      ? 'viewer'
      : 'player';
  const running = r.status === 'question';
  const endsIn = running ? Math.max(0, r.qEnd - now) : 0;
  if (role === 'player') {
    // o'qituvchi yo'q bo'lsa ham xona holati serverda; o'yinchi faqat o'z xonasini ko'radi
    check(joined, 403, 'Avval xonaga kod bilan qo‘shiling.');
    // faollik belgisi (poyga raundi uchun): bir server nusxasida 15 soniyada bir marta yoziladi
    const sk = id + ':' + a.id;
    if (roomLive(r) && now - (seen.get(sk) || 0) > 15_000) {
      seen.set(sk, now);
      if (seen.size > 20000) seen.delete(seen.keys().next().value!);
      await store.touch(id, a.id, now).catch(() => {});
    }
    if (ver && ver === verOf(r, now)) return { same: true as const, ver, endsIn };
  }
  const { players, answers } = await roomData(store, id, now);
  const open = running && now < r.qEnd;
  const closedQ = running && !open;
  const q = running ? r.qs[r.qi] : null;
  const nowList = q ? answers.filter((x) => x.qi === r.qi) : [];
  const done = r.status === 'done';
  // o'ynayotgan tashkilotchi ham oddiy ishtirokchi kabi: natija sozlamasi unga ham tegishli
  const playing = role === 'player' || (host && !!r.play);
  const reveal = !playing || r.show === 'each';
  const board = totals(players, answers, r);
  const meP = playing ? players.find((p) => p.uid === a.id) : undefined;
  const mine = meP ? answers.filter((x) => x.uid === a.id) : [];
  const myRow = board.find((x) => x.uid === a.id);
  const showScore = reveal || done;
  const cur = q ? mine.find((x) => x.qi === r.qi) : undefined;
  const view: ArenaRoomView = {
    id: r.id,
    code: roomLive(r) && !r.solo ? r.code : '',
    title: r.title,
    mode: r.mode,
    ...(r.play ? { play: true } : {}),
    ...(r.solo ? { solo: true } : {}),
    show: r.show,
    status: r.status,
    official: r.official,
    role,
    total: r.qs.length,
    qi: r.qi,
    perQ: r.perQ,
    endsIn: open ? endsIn : 0,
    open,
    question: q
      ? {
          i: r.qi,
          q: q.q,
          a: q.a,
          ...(q.logo ? { logo: q.logo } : {}),
          ...(q.img ? { img: q.img } : {}),
          ...(q.t ? { topic: topicInfo(q.t) } : {}),
        }
      : null,
    review: q && closedQ && reveal ? reviewOf(q, nowList) : null,
    players: board.length,
    ...(r.status === 'lobby' || role !== 'player'
      ? { nicks: board.map((x) => x.nick).slice(0, 120) }
      : {}),
    ...(role !== 'player' ? { answeredNow: nowList.length, groups: r.groups } : {}),
    me: meP
      ? {
          nick: meP.nick,
          ...(r.assign?.[a.id] ? { team: r.assign[a.id] } : {}),
          points: showScore ? myRow?.points || 0 : null,
          correct: showScore ? myRow?.correct || 0 : null,
          answer: cur ? { choice: cur.choice, ...(closedQ && reveal ? { ok: cur.ok } : {}) } : null,
        }
      : null,
    ver: verOf(r, now),
  };
  const teams = teamsOf(r, answers, now);
  if (teams && (reveal || done)) view.teams = teams;
  else if (teams)
    // natija yashirin bo'lsa ham jamoa tarkibi (soni) ko'rinadi
    view.teams = teams.map((t) => ({ ...t, avg: 0, place: 0, last: null }));
  if (
    r.mode !== 'race' &&
    !r.solo &&
    (!playing || (r.show === 'each' && (closedQ || done)) || (done && r.show === 'end'))
  )
    view.top = board.slice(0, 10).map((x): ArenaTop => ({
      nick: x.nick,
      points: x.points,
      correct: x.correct,
      place: x.place,
      ...(x.uid === a.id ? { me: true } : {}),
    }));
  if (done && meP) view.result = resultOf(r, mine, myRow ? myRow.place : null);
  return view;
}

/* ---------------------------------- 🏠 bosh sahifa ---------------------------------- */

const cardOf = (r: RoomRec, extra: Partial<ArenaRoomCard> = {}): ArenaRoomCard => ({
  id: r.id,
  code: roomLive(r) && !r.solo ? r.code : '',
  title: r.title,
  mode: r.mode,
  status: r.status,
  at: r.createdAt,
  ...(r.solo ? { solo: true } : {}),
  ...extra,
});

export async function arenaHome(a: Actor, now = Date.now()): Promise<ArenaHome> {
  const empty: ArenaHome = {
    open: false,
    canHost: false,
    official: false,
    points: 0,
    active: [],
    hosted: [],
    recent: [],
    review: [],
    topics: [],
    sets: [],
    bank: [],
    stats: null,
  };
  if (!(await opened(a, now))) return empty;
  const store = await arenaStore();
  const [points, ownRooms, joinedRooms, sets, bank, stats] = await Promise.all([
    store.points(a.id),
    store.ownedRooms(a.id, 24),
    store.joinedRooms(a.id, 12),
    mySets(a),
    openSets(a),
    store.stats(a.id),
  ]);
  // bir kishilik o'yin tashkilotchi ro'yxatida emas, natijalar orasida turadi
  const hostedRooms = ownRooms.filter((r) => !r.solo || alive(r, now)).slice(0, 12);
  const recentDone = joinedRooms.filter((r) => r.status === 'done').slice(0, 6);
  const mineBy = new Map<string, AnswerRec[]>();
  await Promise.all(
    recentDone.map(async (r) =>
      mineBy.set(
        r.id,
        (await store.answers(r.id)).filter((x) => x.uid === a.id),
      ),
    ),
  );
  const wrong = new Map<string, number>();
  for (const r of recentDone)
    for (const x of mineBy.get(r.id) || []) {
      const t = r.qs[x.qi]?.t;
      if (!x.ok && t) wrong.set(t, (wrong.get(t) || 0) + 1);
    }
  return {
    open: true,
    canHost: true,
    official: isStaff(a),
    points,
    active: [
      ...hostedRooms.filter((r) => alive(r, now)).map((r) => cardOf(r, { own: true })),
      ...joinedRooms.filter((r) => alive(r, now) && r.owner !== a.id).map((r) => cardOf(r)),
    ],
    hosted: hostedRooms.filter((r) => !alive(r, now)).map((r) => cardOf(r)),
    recent: recentDone.map((r) => {
      const mine = mineBy.get(r.id) || [];
      return cardOf(r, {
        mine: {
          points: mine.reduce((s, x) => s + x.pts, 0),
          correct: mine.filter((x) => x.ok).length,
          total: r.qs.length,
        },
      });
    }),
    review: [...wrong]
      .map(([t, n]) => ({ ...topicInfo(t)!, wrong: n }))
      .filter((x) => x.title)
      .sort((x, y) => y.wrong - x.wrong)
      .slice(0, 6),
    topics: quizTopics()
      .filter((t) => t.count > 0)
      .map((t) => ({ t: t.id, n: topicInfo(t.id)?.n || 0, title: t.title, count: t.count }))
      .filter((t) => t.n),
    sets,
    bank: bank.slice(0, 8),
    stats: { ...stats, shared: sets.filter((s) => s.shared && !s.hidden).length },
  };
}

/* ---------------------------------- 📊 hisobot ---------------------------------- */

export async function arenaReport(a: Actor, id: string, now = Date.now()): Promise<ArenaReport> {
  await gate(a, now);
  const { store, r } = await own(a, id, now, true);
  const { players, answers } = await roomData(store, id, now, true);
  const board = totals(players, answers, r);
  const asked =
    r.status === 'done' || r.status === 'closed'
      ? r.qi + 1
      : Math.max(0, r.qi + (now >= r.qEnd ? 1 : 0));
  const questions = r.qs.slice(0, Math.max(0, asked)).map((q, i) => {
    const rv = reviewOf(
      q,
      answers.filter((x) => x.qi === i),
    );
    return {
      i,
      q: q.q,
      c: q.a[q.c],
      ...(q.img ? { img: q.img } : {}),
      ...(q.t ? { topic: topicInfo(q.t) } : {}),
      answered: rv.answered,
      pct: rv.pct,
      common: rv.common === null ? null : q.a[rv.common],
    };
  });
  const byTopic = new Map<string, { ok: number; n: number; asked: number }>();
  for (const q of questions) {
    if (!q.topic) continue;
    const t = byTopic.get(q.topic.t) || { ok: 0, n: 0, asked: 0 };
    t.asked++;
    t.n += q.answered;
    t.ok += Math.round((q.pct * q.answered) / 100);
    byTopic.set(q.topic.t, t);
  }
  const topics = [...byTopic].map(([t, x]) => ({
    ...topicInfo(t)!,
    pct: x.n ? Math.round((x.ok * 100) / x.n) : 0,
    asked: x.asked,
  }));
  const totalAnswered = board.reduce((s, x) => s + x.answered, 0);
  const totalCorrect = board.reduce((s, x) => s + x.correct, 0);
  return {
    id: r.id,
    title: r.title,
    mode: r.mode,
    status: r.status,
    official: r.official,
    createdAt: r.createdAt,
    endedAt: r.endedAt || null,
    participants: board.length,
    avgPct: totalAnswered
      ? Math.round((totalCorrect * 100) / Math.max(1, board.length * questions.length))
      : 0,
    avgPoints: board.length
      ? Math.round(board.reduce((s, x) => s + x.points, 0) / board.length)
      : 0,
    questions,
    hardest: [...questions]
      .filter((q) => q.answered)
      .sort((x, y) => x.pct - y.pct)
      .slice(0, 3)
      .map((q) => q.i),
    topics,
    reteach: topics.filter((t) => t.pct < 60).map(({ t, n, title, pct }) => ({ t, n, title, pct })),
    ...(r.mode === 'race' ? { teams: teamsOf(r, answers, now) } : {}),
    rows: board.map((x) => ({
      nick: x.nick,
      ...(r.assign?.[x.uid] ? { team: r.assign[x.uid] } : {}),
      points: x.points,
      correct: x.correct,
      answered: x.answered,
      place: x.place,
    })),
  };
}

/* ---------------------------------- ✍️ amallar ---------------------------------- */

export async function arenaAct(a: Actor, raw: unknown, ip = '', now = Date.now()) {
  await gate(a, now);
  const op = (raw as { op?: unknown } | null)?.op;
  switch (op) {
    case 'create':
      return create(a, createInput.parse(raw), now);
    case 'join':
      return join(a, joinInput.parse(raw), ip, now);
    case 'answer':
      return answer(a, answerInput.parse(raw), now);
    case 'start':
      await start(a, roomOp('start').parse(raw).room, now);
      break;
    case 'close':
      await closeQuestion(a, roomOp('close').parse(raw).room, now);
      break;
    case 'next':
      await next(a, roomOp('next').parse(raw).room, now);
      break;
    case 'finish':
      await finish(a, roomOp('finish').parse(raw).room, now);
      break;
    case 'cancel':
      await cancel(a, roomOp('cancel').parse(raw).room, now);
      break;
    case 'saveSet':
      return saveSet(a, setInput.parse(raw), now);
    case 'shareSet':
      return shareSet(a, shareSetInput.parse(raw), now);
    case 'hideSet':
      return hideSet(a, hideSetInput.parse(raw), now);
    case 'dropSet':
      return dropSet(a, dropSetInput.parse(raw));
    default:
      throw new ApiError(400, 'Noma’lum amal.');
  }
  return arenaView(a, (raw as { room: string }).room, '', now);
}
