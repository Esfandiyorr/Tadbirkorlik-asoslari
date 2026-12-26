import 'server-only';
import type { ArenaStore, AnswerRec, PlayerRec, QSetRec, RoomRec, SetCard } from './store';
import type { BankCat } from '../../arena/bank';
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
type SetRow = {
  id: string;
  owner_id: string;
  title: string;
  category: BankCat;
  cover: string | null;
  shared: boolean;
  author: string;
  staff: boolean;
  uses: number;
  hidden: string | null;
  updated_at: Date;
};
const SET = 'id, owner_id, title, category, cover, shared, author, staff, uses, hidden, updated_at';
const toSet = (r: SetRow): Omit<QSetRec, 'qs'> => ({
  id: r.id,
  title: r.title,
  cat: r.category,
  ...(r.cover ? { cover: r.cover } : {}),
  shared: r.shared,
  by: r.author,
  ...(r.staff ? { staff: true } : {}),
  uses: r.uses,
  ...(r.hidden ? { hidden: r.hidden } : {}),
  at: ms(r.updated_at),
});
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
  async stats(uid) {
    const [[played], [own]] = await Promise.all([
      query<{ games: string; answered: string; correct: string; perfect: string }>(
        `select count(*) as games, coalesce(sum(n), 0) as answered, coalesce(sum(ok), 0) as correct,
                count(*) filter (where ok = total) as perfect
           from (select jsonb_array_length(r.data -> 'qs') as total, count(x.qi) as n,
                        count(x.qi) filter (where x.ok) as ok
                   from arena_players p
                   join arena_rooms r on r.id = p.room_id and r.status = 'done'
                   left join arena_answers x on x.room_id = p.room_id and x.user_id = p.user_id
                  where p.user_id = $1 group by r.id) t`,
        [uid],
      ),
      query<{ n: string }>(
        `select count(*) as n from arena_rooms
          where owner_id = $1 and status = 'done' and not coalesce((data ->> 'solo')::boolean, false)`,
        [uid],
      ),
    ]);
    return {
      games: Number(played.games),
      answered: Number(played.answered),
      correct: Number(played.correct),
      perfect: Number(played.perfect),
      hosted: Number(own.n),
    };
  },
  async sets(owner) {
    const rows = await query<SetRow & { data: QSetRec['qs'] }>(
      `select ${SET}, data from arena_sets where owner_id = $1 order by updated_at desc`,
      [owner],
    );
    return rows.map((r) => ({ ...toSet(r), qs: r.data }));
  },
  async saveSet(owner, s) {
    await query(
      `insert into arena_sets (owner_id, id, title, data, category, cover, shared, author, staff, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, to_timestamp($10 / 1000.0))
       on conflict (owner_id, id) do update set title = excluded.title, data = excluded.data,
         category = excluded.category, cover = excluded.cover, shared = excluded.shared,
         author = excluded.author, staff = excluded.staff, updated_at = excluded.updated_at`,
      [
        owner,
        s.id,
        s.title,
        JSON.stringify(s.qs),
        s.cat,
        s.cover ?? null,
        s.shared,
        s.by,
        !!s.staff,
        s.at,
      ],
    );
  },
  async dropSet(owner, id) {
    await query('delete from arena_sets where owner_id = $1 and id = $2', [owner, id]);
  },
  async set(id, uid) {
    const [r] = await query<SetRow & { data: QSetRec['qs'] }>(
      `select ${SET}, data from arena_sets where id = $1`,
      [id],
    );
    return r ? { ...toSet(r), qs: r.data, mine: r.owner_id === uid } : null;
  },
  async library(uid) {
    const rows = await query<SetRow & { n: number }>(
      `select ${SET}, jsonb_array_length(data) as n from arena_sets where shared
        order by updated_at desc limit 5000`,
    );
    return rows.map((r): SetCard => ({ ...toSet(r), n: r.n, mine: r.owner_id === uid }));
  },
  async usedSet(id) {
    await query('update arena_sets set uses = uses + 1 where id = $1', [id]);
  },
  async hideSet(id, why) {
    await query('update arena_sets set hidden = $2 where id = $1', [id, why]);
  },
  async picsInRooms(keys) {
    if (!keys.length) return [];
    const rows = await query<{ k: string }>(
      `select distinct k from arena_rooms, jsonb_array_elements_text(data -> 'pics') k
        where data ? 'pics' and data -> 'pics' ?| $1 and k = any($1)`,
      [keys],
    );
    return rows.map((r) => r.k);
  },
};
