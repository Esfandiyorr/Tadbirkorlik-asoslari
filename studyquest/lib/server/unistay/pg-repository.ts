import 'server-only';
import type { PoolClient } from 'pg';
import type { Repository, Row, Tx } from '../repository';
import { query, transaction } from './db';

/* 🐘 PostgreSQL ombori — mavjud Repository interfeysi (get/list/find/transaction) uchun. Platform, Academic va
   boshqa xizmatlar kodi o'zgarmaydi: ular qaysi bazada ishlayotganini bilmaydi.
   Asosiy to'plamlar alohida jadvallarga tushadi (bog'lanish va noyoblik qoidalari bilan — db/migrations/0001):
     users → users, classes → groups, lessons → lessons, enrollments → enrollments, progress → progress,
     quizAttempts → attempts, xpTransactions → point_events.
   Qolgan to'plamlar — documents (collection, id, data). Qator `data` da to'liq saqlanadi; ustunlar undan olinadi. */

type Mapper = {
  table: string;
  /** qatordan jadval ustunlari (id va data dan tashqari) */
  columns: (row: Row, id: string) => Record<string, unknown>;
  /** find() uchun: qator maydoni → ustun */
  fields: Record<string, string>;
};

const ROLES = new Set([
  'student',
  'teacher',
  'admin',
  'independent',
  'mentor',
  'executor',
  'partner',
  'moderator',
]);
const when = (v: unknown) =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? new Date(v) : null;
const text = (v: unknown) => (v === undefined || v === null || v === '' ? null : String(v));
const int = (v: unknown) => (Number.isInteger(v) ? (v as number) : null);

export const MAPPERS: Record<string, Mapper> = {
  users: {
    table: 'users',
    columns: (r) => ({
      display_name: String(r.name ?? ''),
      role: ROLES.has(r.role) ? r.role : 'student',
      group_id: text(r.classId),
      learner_type:
        r.learnerType === 'university' || r.learnerType === 'independent' ? r.learnerType : null,
      status: r.deleted ? 'deleted' : r.blocked ? 'blocked' : 'active',
      updated_at: new Date(),
    }),
    fields: { classId: 'group_id', role: 'role' },
  },
  classes: {
    table: 'groups',
    columns: (r, id) => ({ title: String(r.title ?? id), updated_at: new Date() }),
    fields: {},
  },
  lessons: {
    table: 'lessons',
    columns: (r) => ({
      course_id: String(r.courseId ?? ''),
      module_id: text(r.moduleId),
      title: String(r.title ?? ''),
      position: int(r.order) ?? 0,
      published: r.published === true,
      updated_at: new Date(),
    }),
    fields: { courseId: 'course_id', moduleId: 'module_id' },
  },
  enrollments: {
    table: 'enrollments',
    columns: (r) => ({
      user_id: String(r.userId),
      course_id: String(r.courseId),
      created_at: when(r.at) ?? new Date(),
    }),
    fields: { userId: 'user_id', courseId: 'course_id' },
  },
  progress: {
    table: 'progress',
    columns: (r) => ({
      user_id: String(r.userId),
      lesson_id: String(r.lessonId),
      course_id: text(r.courseId),
      completed: r.completed === true,
      updated_at: when(r.updatedAt) ?? new Date(),
    }),
    fields: { userId: 'user_id', lessonId: 'lesson_id', courseId: 'course_id' },
  },
  quizAttempts: {
    table: 'attempts',
    columns: (r) => ({
      user_id: String(r.userId),
      quiz_id: String(r.quizId),
      course_id: text(r.courseId),
      started_at: when(r.startedAt) ?? new Date(),
      submitted_at: when(r.submittedAt),
      score: int(r.score),
      passed: typeof r.passed === 'boolean' ? r.passed : null,
    }),
    fields: { userId: 'user_id', quizId: 'quiz_id', courseId: 'course_id' },
  },
  xpTransactions: {
    table: 'point_events',
    columns: (r, id) => {
      const prefix = r.userId + '_' + r.kind + '_';
      return {
        user_id: String(r.userId),
        course_id: text(r.courseId),
        kind: String(r.kind),
        target: id.startsWith(prefix) ? id.slice(prefix.length) : id,
        points: int(r.points) ?? 0,
        created_at: when(r.createdAt) ?? new Date(),
      };
    },
    fields: { userId: 'user_id', courseId: 'course_id', kind: 'kind' },
  },
};

const NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const FIELD = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
function checkName(c: string) {
  if (!NAME.test(c)) throw new Error('Noto‘g‘ri to‘plam nomi');
}
/** JSON ga mos nusxa: undefined maydonlar tashlanadi (Firestore bilan bir xil). */
const plain = (v: Row): Row => JSON.parse(JSON.stringify(v));
const out = (id: string, data: Row): Row => ({ ...data, id });

type Run = (text: string, values: unknown[]) => Promise<Record<string, unknown>[]>;

async function readOne(run: Run, c: string, id: string): Promise<Row | null> {
  checkName(c);
  const m = MAPPERS[c];
  const rows = m
    ? await run(`select data from ${m.table} where id = $1`, [id])
    : await run('select data from documents where collection = $1 and id = $2', [c, id]);
  return rows[0] ? out(id, rows[0].data as Row) : null;
}
async function readAll(run: Run, c: string): Promise<Row[]> {
  checkName(c);
  const m = MAPPERS[c];
  const rows = m
    ? await run(`select id, data from ${m.table} order by id`, [])
    : await run('select id, data from documents where collection = $1 order by id', [c]);
  return rows.map((r) => out(String(r.id), r.data as Row));
}
async function readWhere(run: Run, c: string, field: string, value: string): Promise<Row[]> {
  checkName(c);
  if (!FIELD.test(field)) throw new Error('Noto‘g‘ri maydon nomi');
  const m = MAPPERS[c];
  let rows;
  if (m && m.fields[field])
    rows = await run(`select id, data from ${m.table} where ${m.fields[field]} = $1 order by id`, [
      value,
    ]);
  else if (m)
    rows = await run(`select id, data from ${m.table} where data->>$1 = $2 order by id`, [
      field,
      value,
    ]);
  else
    rows = await run(
      'select id, data from documents where collection = $1 and data->>$2 = $3 order by id',
      [c, field, value],
    );
  return rows.map((r) => out(String(r.id), r.data as Row));
}
/** Bitta hujjatni berilgan tranzaksiyada yozish (null — o'chirish). Nashr kabi bir nechta jadvalga tegadigan amallar uchun. */
export async function write(
  client: Pick<PoolClient, 'query'>,
  c: string,
  id: string,
  value: Row | null,
) {
  checkName(c);
  const m = MAPPERS[c];
  if (value === null) {
    if (m) await client.query(`delete from ${m.table} where id = $1`, [id]);
    else await client.query('delete from documents where collection = $1 and id = $2', [c, id]);
    return;
  }
  const data = plain({ ...value, id });
  if (!m) {
    await client.query(
      `insert into documents (collection, id, data, updated_at) values ($1, $2, $3, now())
       on conflict (collection, id) do update set data = excluded.data, updated_at = now()`,
      [c, id, data],
    );
    return;
  }
  const cols = m.columns(data, id);
  const names = Object.keys(cols);
  const all = ['id', 'data', ...names];
  const params = all.map((_, i) => '$' + (i + 1));
  await client.query(
    `insert into ${m.table} (${all.join(', ')}) values (${params.join(', ')})
     on conflict (id) do update set ${['data', ...names].map((n) => n + ' = excluded.' + n).join(', ')}`,
    [id, data, ...names.map((n) => cols[n])],
  );
}

/** Faqat yo'q bo'lsa qo'shadi (mavjud yozuv — masalan, administrator o'zgartirgan dars — tegilmaydi). */
async function insertMissing(client: PoolClient, c: string, id: string, value: Row) {
  checkName(c);
  const m = MAPPERS[c];
  const data = plain({ ...value, id });
  if (!m) {
    await client.query(
      `insert into documents (collection, id, data) values ($1, $2, $3)
       on conflict (collection, id) do nothing`,
      [c, id, data],
    );
    return;
  }
  const cols = m.columns(data, id);
  const names = Object.keys(cols);
  const all = ['id', 'data', ...names];
  await client.query(
    `insert into ${m.table} (${all.join(', ')}) values (${all.map((_, i) => '$' + (i + 1)).join(', ')})
     on conflict do nothing`,
    [id, data, ...names.map((n) => cols[n])],
  );
}

/** Bo'sh bazaga yuklanmaydigan to'plamlar: namunaviy (demo) hisoblar va guruhlar. */
const NOT_SEEDED = new Set(['users', 'classes', 'authLinks']);

export class PostgresRepository implements Repository {
  /** Ilova ishga tushganda: kurs katalogi (kurs, modullar, darslar, test, sozlamalar, nishonlar) bazada
      bo'lmasa qo'shiladi. Bir nechta nusxa bir vaqtda ishga tushsa ham bir marta bajariladi (qulf). */
  static async open(seed: Record<string, Record<string, Row>>) {
    await transaction(async (client) => {
      await client.query('select pg_advisory_xact_lock(7461053902)');
      for (const [c, rows] of Object.entries(seed)) {
        if (NOT_SEEDED.has(c)) continue;
        for (const [id, row] of Object.entries(rows)) await insertMissing(client, c, id, row);
      }
    });
    return new PostgresRepository();
  }
  private run: Run = (text, values) => query(text, values);
  get(c: string, id: string) {
    return readOne(this.run, c, id);
  }
  list(c: string) {
    return readAll(this.run, c);
  }
  find(c: string, field: string, value: string) {
    return readWhere(this.run, c, field, value);
  }
  /** Platform/Firestore tranzaksiyasi kabi: o'qishlar darhol, yozuvlar oxirida bir martada; to'qnashuvda butun
      funksiya qayta bajariladi. Tranzaksiya ichidagi o'qish shu tranzaksiyaning yozilmagan o'zgarishini ham ko'radi. */
  transaction<T>(f: (tx: Tx) => Promise<T>): Promise<T> {
    return transaction(async (client) => {
      const run: Run = async (text, values) => (await client.query(text, values)).rows;
      const pending = new Map<string, Row | null>();
      const order: [string, string][] = [];
      const key = (c: string, id: string) => c + '\u0000' + id;
      const tx: Tx = {
        get: async (c, id) => {
          const k = key(c, id);
          if (pending.has(k)) {
            const v = pending.get(k);
            return v ? structuredClone(out(id, v)) : null;
          }
          return readOne(run, c, id);
        },
        list: async (c) => {
          const rows = new Map((await readAll(run, c)).map((r) => [String(r.id), r]));
          for (const [k, v] of pending) {
            const [pc, id] = k.split('\u0000');
            if (pc !== c) continue;
            if (v) rows.set(id, structuredClone(out(id, v)));
            else rows.delete(id);
          }
          return [...rows.values()];
        },
        set: (c, id, v) => {
          checkName(c);
          const k = key(c, id);
          if (!pending.has(k)) order.push([c, id]);
          pending.set(k, plain(v));
        },
        delete: (c, id) => {
          checkName(c);
          const k = key(c, id);
          if (!pending.has(k)) order.push([c, id]);
          pending.set(k, null);
        },
      };
      const result = await f(tx);
      for (const [c, id] of order) await write(client, c, id, pending.get(key(c, id)) ?? null);
      return result;
    });
  }
}
