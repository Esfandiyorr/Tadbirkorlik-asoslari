import 'server-only';
import crypto from 'node:crypto';
import type { ArenaMode, ArenaShow, ArenaStatus } from '../../arena/core';
import type { ArenaLogo } from '../../arena/types';
import { siteGet, siteTransaction, siteUpdate } from '../site-content';
import { standalone } from '../unistay/mode';

/* 🗄 09: Arena ma'lumotlari uchun bitta interfeys (ArenaStore). Dvigatel (engine.ts) faqat shu interfeys bilan
   ishlaydi, shuning uchun saqlash joyi almashtiriladi, dvigatel kodi o'zgarmaydi:
   • mustaqil rejim (UZCLOUD, PostgreSQL) — alohida jadvallar (pg-store.ts, db/migrations/0005_arena.sql): har
     javob alohida qator, bir vaqtda 40 kishi javob berganda ham bitta umumiy yozuv qulflanmaydi;
   • demo va sinovlar — xotira (site-content xotira nusxasi orqali);
   • hozirgi asl sayt — site/arenaLive/* (server o'qiydi va yozadi, brauzer bu bo'limga tegolmaydi). Bu vaqtinchalik
     o'tish yo'li: Arena Firebase'ga majburiy bog'lanmaydi va brauzerdan bazaga to'g'ridan-to'g'ri yozilmaydi. */

export type RoomQ = {
  q: string;
  a: string[];
  c: number;
  e?: string;
  /** kurs mavzusi id si (m1…) */
  t?: string;
  /** «Xatolarim daftari» kaliti (mavzu testidagi savol bo'lsa) */
  k?: string;
  logo?: ArenaLogo;
};
export type RoomRec = {
  id: string;
  code: string;
  owner: string;
  ownerName: string;
  official: boolean;
  mode: ArenaMode;
  show: ArenaShow;
  title: string;
  topics: string[];
  perQ: number;
  /** yopiq xona: faqat shu guruhlar (bo'sh — kodni bilgan har kim) */
  groups: string[];
  /** poyga: jamoalar soni (0 — avtomatik) */
  teamsN: number;
  qs: RoomQ[];
  status: ArenaStatus;
  qi: number;
  qStart: number;
  qEnd: number;
  /** poyga: jamoalar tartibi va o'yinchi → jamoa */
  teams?: string[];
  assign?: Record<string, string>;
  /** poyga: har raund boshidagi a'zolar (raund raqami → jamoa → o'yinchilar) */
  rounds?: Record<string, Record<string, string[]>>;
  createdAt: number;
  startedAt?: number;
  endedAt?: number;
  expiresAt: number;
  awarded?: boolean;
  v: number;
};
export type PlayerRec = {
  uid: string;
  nick: string;
  classId: string;
  role: string;
  at: number;
  seen: number;
};
export type AnswerRec = {
  uid: string;
  qi: number;
  choice: number;
  ok: boolean;
  pts: number;
  ms: number;
  at: number;
};
export type QSetRec = {
  id: string;
  title: string;
  qs: { q: string; a: string[]; c: number; e?: string }[];
  at: number;
};

export interface ArenaStore {
  kind: 'site' | 'pg';
  /** yangi xona; kod boshqa ochiq xonada band bo'lsa — false */
  insertRoom(r: RoomRec): Promise<boolean>;
  room(id: string): Promise<RoomRec | null>;
  /** ochiq xona (kutish yoki savol) — kod bo'yicha; muddat dvigatel vaqti (`now`) bilan tekshiriladi */
  roomIdByCode(code: string, now: number): Promise<string | null>;
  /** xonani bitta tranzaksiyada o'zgartirish; f o'zgarmagan obyektni qaytarsa — yozilmaydi */
  mutateRoom(id: string, f: (r: RoomRec) => RoomRec | null): Promise<RoomRec | null>;
  /** xona tugadi: kod bo'shaydi */
  releaseCode(r: RoomRec): Promise<void>;
  players(id: string): Promise<PlayerRec[]>;
  /** qo'shilish: shu foydalanuvchi allaqachon bo'lsa — o'sha yozuv (yangi ishtirokchi yaratilmaydi) */
  join(id: string, p: PlayerRec): Promise<{ player: PlayerRec; fresh: boolean }>;
  touch(id: string, uid: string, now: number): Promise<void>;
  answers(id: string): Promise<AnswerRec[]>;
  /** javob: foydalanuvchi + xona + savol bo'yicha bitta; ikkinchisi — birinchisi qaytadi */
  answer(id: string, a: AnswerRec): Promise<{ answer: AnswerRec; fresh: boolean }>;
  /** Arena bali: xona bo'yicha bir marta; ikkinchi chaqiruv — false */
  award(id: string, rows: { uid: string; pts: number }[], now: number): Promise<boolean>;
  points(uid: string): Promise<number>;
  ownedRooms(owner: string, limit: number): Promise<RoomRec[]>;
  joinedRooms(uid: string, limit: number): Promise<RoomRec[]>;
  log(
    id: string,
    action: string,
    actor: string | null,
    meta?: Record<string, string | number | boolean>,
  ): Promise<void>;
  sets(owner: string): Promise<QSetRec[]>;
  saveSet(owner: string, s: QSetRec): Promise<void>;
  dropSet(owner: string, id: string): Promise<void>;
}

/** Foydalanuvchi id si yo'l kaliti sifatida: xesh (id ichidagi belgilar yo'lni buzmaydi, to'qnashmaydi). */
export const keyOf = (uid: string) =>
  crypto.createHash('sha256').update(uid).digest('hex').slice(0, 24);
const P = 'arenaLive/';
const live = (r: RoomRec) => r.status === 'lobby' || r.status === 'question';

/** site/arenaLive/* — demo va sinovlarda xotira, asl saytda server yozadigan bo'lim. */
export const siteStore: ArenaStore = {
  kind: 'site',
  async insertRoom(r) {
    let won = false;
    await siteTransaction<{ id: string; until: number }>(P + 'codes/' + r.code, (cur) => {
      won = false;
      if (cur && cur.id !== r.id && cur.until > r.createdAt) return cur;
      won = true;
      return { id: r.id, until: r.expiresAt };
    });
    if (!won) return false;
    await siteUpdate({
      [P + 'rooms/' + r.id]: r,
      [P + 'owned/' + keyOf(r.owner) + '/' + r.id]: r.createdAt,
    });
    return true;
  },
  async room(id) {
    return siteGet<RoomRec>(P + 'rooms/' + id);
  },
  async roomIdByCode(code, now) {
    const c = await siteGet<{ id: string; until: number }>(P + 'codes/' + code);
    return c && c.until > now ? c.id : null;
  },
  async mutateRoom(id, f) {
    let out: RoomRec | null = null;
    await siteTransaction<RoomRec>(P + 'rooms/' + id, (cur) => {
      out = cur;
      if (!cur) return cur;
      // f o'zgartirish uchun YANGI obyekt qaytaradi; berilgan nusxani qaytarsa — o'zgarish yo'q
      const copy = structuredClone(cur);
      const next = f(copy);
      if (!next || next === copy) return cur;
      out = { ...next, v: (cur.v || 0) + 1 };
      return out;
    });
    return out;
  },
  async releaseCode(r) {
    await siteTransaction<{ id: string; until: number }>(P + 'codes/' + r.code, (cur) =>
      cur && cur.id === r.id ? null : cur,
    );
  },
  async players(id) {
    return Object.values((await siteGet<Record<string, PlayerRec>>(P + 'players/' + id)) || {});
  },
  async join(id, p) {
    let fresh = false;
    const player = await siteTransaction<PlayerRec>(
      P + 'players/' + id + '/' + keyOf(p.uid),
      (cur) => {
        fresh = !cur;
        return cur || p;
      },
    );
    if (fresh) await siteUpdate({ [P + 'joined/' + keyOf(p.uid) + '/' + id]: p.at });
    return { player: player || p, fresh };
  },
  async touch(id, uid, now) {
    await siteUpdate({ [P + 'players/' + id + '/' + keyOf(uid) + '/seen']: now });
  },
  async answers(id) {
    const all =
      (await siteGet<Record<string, Record<string, AnswerRec>>>(P + 'answers/' + id)) || {};
    return Object.values(all).flatMap((q) => Object.values(q || {}));
  },
  async answer(id, a) {
    const nonce = crypto.randomBytes(6).toString('hex');
    const mine = { ...a, n: nonce };
    const got = await siteTransaction<AnswerRec & { n?: string }>(
      P + 'answers/' + id + '/q' + a.qi + '/' + keyOf(a.uid),
      (cur) => cur || mine,
    );
    const { n, ...answer } = got || mine;
    return { answer, fresh: n === nonce };
  },
  async award(id, rows, now) {
    let won = false;
    await siteTransaction<RoomRec>(P + 'rooms/' + id, (cur) => {
      won = false;
      if (!cur || cur.awarded) return cur;
      won = true;
      return { ...cur, awarded: true, v: (cur.v || 0) + 1 };
    });
    if (!won) return false;
    const o: Record<string, unknown> = {};
    for (const r of rows) o[P + 'points/' + keyOf(r.uid) + '/' + id] = { p: r.pts, at: now };
    if (Object.keys(o).length) await siteUpdate(o);
    return true;
  },
  async points(uid) {
    const all = (await siteGet<Record<string, { p: number }>>(P + 'points/' + keyOf(uid))) || {};
    return Object.values(all).reduce((s, x) => s + (Number(x?.p) || 0), 0);
  },
  async ownedRooms(owner, limit) {
    const idx = (await siteGet<Record<string, number>>(P + 'owned/' + keyOf(owner))) || {};
    const ids = Object.entries(idx)
      .sort((x, y) => y[1] - x[1])
      .slice(0, limit)
      .map(([k]) => k);
    return (await Promise.all(ids.map((k) => this.room(k)))).filter((x): x is RoomRec => !!x);
  },
  async joinedRooms(uid, limit) {
    const idx = (await siteGet<Record<string, number>>(P + 'joined/' + keyOf(uid))) || {};
    const ids = Object.entries(idx)
      .sort((x, y) => y[1] - x[1])
      .slice(0, limit)
      .map(([k]) => k);
    return (await Promise.all(ids.map((k) => this.room(k)))).filter((x): x is RoomRec => !!x);
  },
  async log(id, action, actor, meta = {}) {
    const key = Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
    await siteUpdate({
      [P + 'log/' + id + '/' + key]: {
        a: action,
        by: actor ? keyOf(actor) : null,
        m: meta,
        at: Date.now(),
      },
    }).catch(() => {});
  },
  async sets(owner) {
    const all = (await siteGet<Record<string, QSetRec>>(P + 'sets/' + keyOf(owner))) || {};
    return Object.values(all).sort((x, y) => y.at - x.at);
  },
  async saveSet(owner, s) {
    await siteUpdate({ [P + 'sets/' + keyOf(owner) + '/' + s.id]: s });
  },
  async dropSet(owner, id) {
    await siteUpdate({ [P + 'sets/' + keyOf(owner) + '/' + id]: null });
  },
};

/** Joriy rejim uchun ombor. Sinovlarda globalThis.__arenaStore bilan almashtiriladi. */
export async function arenaStore(): Promise<ArenaStore> {
  const g = globalThis as { __arenaStore?: ArenaStore };
  if (g.__arenaStore) return g.__arenaStore;
  if (standalone()) return (await import('./pg-store')).pgStore;
  return siteStore;
}
export { live as roomLive };
