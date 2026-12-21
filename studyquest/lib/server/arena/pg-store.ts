import 'server-only';
import type { ArenaStore, AnswerRec, PlayerRec, QSetRec, RoomRec } from './store';
import { query, transaction } from '../unistay/db';
import { audit } from '../unistay/audit';
import { conflict } from '../unistay/mode';

/* 🐘 09: Arena — PostgreSQL ombori (mustaqil rejim, db/migrations/0005_arena.sql). Xona — bitta qator (holat va
   sozlamalar jsonb da, o'zgarish SELECT … FOR UPDATE bilan), ishtirokchi va javob — alohida qatorlar. Javobning
   birlamchi kaliti (xona, foydalanuvchi, savol): bir xil savolga ikkinchi javob yozilmaydi — birinchisi qaytadi.
   Audit — umumiy audit_log jadvaliga (o'zgartirib bo'lmaydi). */

type RoomRow = {
  id: string;
  code: string;
  owner_id: string;
  official: boolean;
  status: RoomRec['status'];
  data: Omit<RoomRec, 'id' | 'code' | 'owner' | 'official' | 'status' | 'v'>;
  v: number;
};
const toRoom = (r: RoomRow): RoomRec => ({
  ...r.data,
  id: r.id,
  code: r.code,
  owner: r.owner_id,
  official: r.official,
  status: r.status,
  v: r.v,
});
const dataOf = (r: RoomRec) => {
  const { id: _i, code: _c, owner: _o, official: _f, status: _s, v: _v, ...data } = r;
  return data;
};
const ms = (v: unknown) => (v instanceof Date ? v.getTime() : Number(new Date(String(v))));

export const pgStore: ArenaStore = {
  kind: 'pg',
  async insertRoom(r) {
    try {
      await query(
        `insert into arena_rooms (id, code, owner_id, official, status, data, v, created_at, expires_at)
         values ($1, $2, $3, $4, $5, $6, 0, to_timestamp($7 / 1000.0), to_timestamp($8 / 1000.0))`,
        [
          r.id,
          r.code,
          r.owner,
          r.official,
          r.status,
          JSON.stringify(dataOf(r)),
          r.createdAt,
          r.expiresAt,
        ],
      );
      return true;
    } catch (e) {
      // kod boshqa ochiq xonada band (arena_rooms_live_code)
      if (conflict(e)) return false;
      throw e;
    }
  },
  async room(id) {
    const rows = await query<RoomRow>(
      'select id, code, owner_id, official, status, data, v from arena_rooms where id = $1',
      [id],
    );
    return rows[0] ? toRoom(rows[0]) : null;
  },
  async roomIdByCode(code, now) {
    const rows = await query<{ id: string }>(
      `select id from arena_rooms where code = $1 and status in ('lobby', 'question')
         and expires_at > to_timestamp($2 / 1000.0)`,
      [code, now],
    );
    return rows[0]?.id || null;
  },
  async mutateRoom(id, f) {
    return transaction(async (c) => {
      const r = await c.query<RoomRow>(
        'select id, code, owner_id, official, status, data, v from arena_rooms where id = $1 for update',
        [id],
      );
      if (!r.rows[0]) return null;
      const cur = toRoom(r.rows[0]);
      const copy = structuredClone(cur);
      const next = f(copy);
      if (!next || next === copy) return cur;
      const v = cur.v + 1;
      await c.query(
        `update arena_rooms set status = $2, data = $3, v = $4,
           ended_at = case when $2 in ('done', 'closed') then coalesce(ended_at, now()) else ended_at end
         where id = $1`,
        [id, next.status, JSON.stringify(dataOf(next)), v],
      );
      return { ...next, v };
    });
  },
  // kod qisman indeks orqali bo'shaydi: holat 'done' yoki 'closed' bo'lishi kifoya
  async releaseCode() {},
  async players(id) {
    const rows = await query<{
      user_id: string;
      nick: string;
      class_id: string;
      role: string;
      joined_at: Date;
      seen_at: Date;
    }>(
      'select user_id, nick, class_id, role, joined_at, seen_at from arena_players where room_id = $1',
      [id],
    );
    return rows.map((r): PlayerRec => ({
      uid: r.user_id,
      nick: r.nick,
      classId: r.class_id,
      role: r.role,
      at: ms(r.joined_at),
      seen: ms(r.seen_at),
    }));
  },
  async join(id, p) {
    const ins = await query<{ user_id: string }>(
      `insert into arena_players (room_id, user_id, nick, class_id, role, joined_at, seen_at)
       values ($1, $2, $3, $4, $5, to_timestamp($6 / 1000.0), to_timestamp($6 / 1000.0))
       on conflict (room_id, user_id) do nothing returning user_id`,
      [id, p.uid, p.nick, p.classId, p.role, p.at],
    );
    if (ins.length) return { player: p, fresh: true };
    const cur = (await this.players(id)).find((x) => x.uid === p.uid);
    return { player: cur || p, fresh: false };
  },
  async touch(id, uid, now) {
    await query(
      'update arena_players set seen_at = to_timestamp($3 / 1000.0) where room_id = $1 and user_id = $2',
      [id, uid, now],
    );
  },
  async answers(id) {
    const rows = await query<{
      user_id: string;
      qi: number;
      choice: number;
      ok: boolean;
      points: number;
      ms: number;
      at: Date;
    }>('select user_id, qi, choice, ok, points, ms, at from arena_answers where room_id = $1', [
      id,
    ]);
    return rows.map((r): AnswerRec => ({
      uid: r.user_id,
      qi: r.qi,
      choice: r.choice,
      ok: r.ok,
      pts: r.points,
      ms: r.ms,
      at: ms(r.at),
    }));
  },
  async answer(id, a) {
    const ins = await query<{ user_id: string }>(
      `insert into arena_answers (room_id, user_id, qi, choice, ok, points, ms, at)
       values ($1, $2, $3, $4, $5, $6, $7, to_timestamp($8 / 1000.0))
       on conflict (room_id, user_id, qi) do nothing returning user_id`,
      [id, a.uid, a.qi, a.choice, a.ok, a.pts, a.ms, a.at],
    );
    if (ins.length) return { answer: a, fresh: true };
    const rows = await query<{ choice: number; ok: boolean; points: number; ms: number; at: Date }>(
      'select choice, ok, points, ms, at from arena_answers where room_id = $1 and user_id = $2 and qi = $3',
      [id, a.uid, a.qi],
    );
    const r = rows[0];
    return {
      answer: r
        ? {
            uid: a.uid,
            qi: a.qi,
            choice: r.choice,
            ok: r.ok,
            pts: r.points,
            ms: r.ms,
            at: ms(r.at),
          }
        : a,
      fresh: false,
    };
  },
  async award(id, rows, now) {
    return transaction(async (c) => {
      const r = await c.query<{ data: { awarded?: boolean } }>(
        'select data from arena_rooms where id = $1 for update',
        [id],
      );
      if (!r.rows[0] || r.rows[0].data?.awarded) return false;
      await c.query(
        `update arena_rooms set data = jsonb_set(data, '{awarded}', 'true'::jsonb), v = v + 1 where id = $1`,
        [id],
      );
      for (const x of rows)
        await c.query(
          `insert into arena_points (user_id, room_id, points, at) values ($1, $2, $3, to_timestamp($4 / 1000.0))
           on conflict (user_id, room_id) do nothing`,
          [x.uid, id, x.pts, now],
        );
      return true;
    });
  },
  async points(uid) {
    const rows = await query<{ s: string | null }>(
      'select sum(points)::text as s from arena_points where user_id = $1',
      [uid],
    );
    return Number(rows[0]?.s) || 0;
  },
  async ownedRooms(owner, limit) {
    const rows = await query<RoomRow>(
      `select id, code, owner_id, official, status, data, v from arena_rooms
       where owner_id = $1 order by created_at desc limit $2`,
      [owner, limit],
    );
    return rows.map(toRoom);
  },
  async joinedRooms(uid, limit) {
    const rows = await query<RoomRow>(
      `select r.id, r.code, r.owner_id, r.official, r.status, r.data, r.v
         from arena_players p join arena_rooms r on r.id = p.room_id
        where p.user_id = $1 order by p.joined_at desc limit $2`,
      [uid, limit],
    );
    return rows.map(toRoom);
  },
  async log(id, action, actor, meta = {}) {
    await audit('arena.' + action, actor, 'arena:' + id, meta);
  },
  async sets(owner) {
    const rows = await query<{ id: string; title: string; data: QSetRec['qs']; updated_at: Date }>(
      'select id, title, data, updated_at from arena_sets where owner_id = $1 order by updated_at desc',
      [owner],
    );
    return rows.map((r) => ({ id: r.id, title: r.title, qs: r.data, at: ms(r.updated_at) }));
  },
  async saveSet(owner, s) {
    await query(
      `insert into arena_sets (owner_id, id, title, data, updated_at) values ($1, $2, $3, $4, to_timestamp($5 / 1000.0))
       on conflict (owner_id, id) do update set title = excluded.title, data = excluded.data,
         updated_at = excluded.updated_at`,
      [owner, s.id, s.title, JSON.stringify(s.qs), s.at],
    );
  },
  async dropSet(owner, id) {
    await query('delete from arena_sets where owner_id = $1 and id = $2', [owner, id]);
  },
};
