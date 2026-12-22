import 'server-only';
import { randomBytes } from 'node:crypto';
import { siteGet, siteList, siteTransaction, siteUpdate } from '../site-content';
import { standalone } from '../unistay/mode';
import {
  EMPTY_LIVE,
  type CmsConfig,
  type CmsDraft,
  type CmsItem,
  type CmsLive,
  type CmsMedia,
  type CmsPlan,
  type CmsTheme,
  type HistoryRow,
} from '../../cms/types';

/* 🗄 10.1–10.3: yagona ombor. Matn, rasm joylari, dizaynlar, rejalar, media ro'yxati, vakolatlar va tarix shu yerda.
     - mustaqil (UZCLOUD) rejim: PostgreSQL — cms_records va cms_history (db/migrations/0006_cms.sql);
     - Firebase va demo rejimi: site/cms/state va site/cms/history (avvalgi sayt sozlamalari turgan daraxt).
   Xizmat kodi omborni bilmaydi: tx(fn) — bitta tranzaksiya, fn(jadvallar) ularni o'zgartiradi va tarix qatorlarini
   qaytaradi. fn sinxron va qayta chaqirilishi mumkin (to'qnashuvda qayta urinish) — ichida tashqi amal bo'lmaydi.
   Saytga beriladigan tayyor nashr (live) shu tranzaksiyada yoziladi: yarim nashr bo'lib qolmaydi. */

export type CmsTables = {
  items: Record<string, CmsItem>;
  drafts: Record<string, CmsDraft>;
  themes: Record<string, CmsTheme>;
  plans: Record<string, CmsPlan>;
  media: Record<string, CmsMedia>;
  cfg: CmsConfig;
  live: CmsLive;
};
export type HistoryQuery = {
  before?: string;
  limit?: number;
  key?: string;
  page?: string;
  kind?: string;
  rev?: number;
};
export type HistoryPage = { rows: HistoryRow[]; next: string };

const COLLS = ['items', 'drafts', 'themes', 'plans', 'media'] as const;
export const emptyConfig = (): CmsConfig => ({
  mode: 'test',
  rev: 0,
  seq: 0,
  log: 0,
  at: 0,
  perms: {},
  v: 0,
});
const defaults = (t: Partial<CmsTables> | null | undefined): CmsTables => ({
  items: t?.items || {},
  drafts: t?.drafts || {},
  themes: t?.themes || {},
  plans: t?.plans || {},
  media: t?.media || {},
  cfg: { ...emptyConfig(), ...(t?.cfg || {}), perms: t?.cfg?.perms || {} },
  live: { ...EMPTY_LIVE, ...(t?.live || {}) },
});
/** Tarix kaliti: tranzaksiya ichidagi hisoblagich — tartib aniq va takrorlanmaydi. */
export const historyId = (cfg: CmsConfig) => {
  cfg.log = (cfg.log || 0) + 1;
  return 'h' + cfg.log.toString(36).padStart(9, '0');
};
export const shortId = (prefix: string) =>
  prefix +
  '-' +
  BigInt('0x' + randomBytes(8).toString('hex'))
    .toString(36)
    .padStart(12, '0');

/* ---------- daraxt (Firebase, demo) ----------
   Asl baza kalitida . # $ [ ] / bo'lmaydi, null va bo'sh obyekt esa saqlanmaydi. Shuning uchun har yozuv JSON matni
   ko'rinishida turadi: null qiymat («standartga qaytarilgan») va bo'sh ro'yxatlar yo'qolmaydi. */
type Tree = {
  c?: Partial<Record<(typeof COLLS)[number], Record<string, string>>>;
  cfg?: string;
  live?: string;
  /** hali tarix bo'limiga ko'chirilmagan qatorlar (server shu orada to'xtasa ham yo'qolmaydi) */
  out?: Record<string, string>;
};
const parse = <T>(s: unknown): T | undefined => {
  if (typeof s !== 'string') return undefined;
  try {
    return JSON.parse(s) as T;
  } catch {
    return undefined;
  }
};
const safeKey = (id: string) => id.replace(/[.#$[\]/]/g, '_');
function fromTree(tree: Tree | null): CmsTables {
  const t: Record<string, unknown> = { cfg: parse(tree?.cfg), live: parse(tree?.live) };
  for (const c of COLLS)
    t[c] = Object.fromEntries(
      Object.entries(tree?.c?.[c] || {})
        .map(([k, v]) => [k, parse(v)] as const)
        .filter(([, v]) => v),
    );
  return defaults(t as Partial<CmsTables>);
}
const treeStore = {
  async read() {
    return fromTree(await siteGet<Tree>('cms/state'));
  },
  async live() {
    return parse<CmsLive>(await siteGet<string>('cms/state/live')) || null;
  },
  async config() {
    return defaults({ cfg: parse<CmsConfig>(await siteGet<string>('cms/state/cfg')) }).cfg;
  },
  async tx<T>(fn: (t: CmsTables) => { out: T; log?: HistoryRow[] }): Promise<T> {
    const got = { error: null as unknown, out: undefined as T | undefined, sent: [] as string[] };
    const after = await siteTransaction<Tree>('cms/state', (cur) => {
      got.error = null;
      try {
        const before = fromTree(cur);
        const next = structuredClone(before);
        const r = fn(next);
        got.out = r.out;
        const tree: Tree = { ...(cur || {}), c: { ...(cur?.c || {}) } };
        for (const c of COLLS) {
          const rows: Record<string, string> = {};
          for (const [id, x] of Object.entries(next[c])) rows[safeKey(id)] = JSON.stringify(x);
          if (Object.keys(rows).length) tree.c![c] = rows;
          else delete tree.c![c];
        }
        tree.cfg = JSON.stringify(next.cfg);
        tree.live = JSON.stringify(next.live);
        const out = { ...(cur?.out || {}) };
        for (const row of r.log || []) out[row.id] = JSON.stringify(row);
        if (Object.keys(out).length) tree.out = out;
        return tree;
      } catch (e) {
        got.error = e;
        return cur;
      }
    });
    if (got.error) throw got.error;
    await flush(after?.out).catch(() => {});
    return got.out as T;
  },
  async history(q: HistoryQuery): Promise<HistoryPage> {
    await flush(await siteGet<Record<string, string>>('cms/state/out')).catch(() => {});
    const limit = q.limit || 50,
      rows: HistoryRow[] = [];
    let before = q.before || '';
    // tartib bo'yicha orqaga: kerakli son to'lguncha 200 tadan o'qiladi
    for (let pages = 0; pages < 25; pages++) {
      const part = await siteList<string>('cms/history', { before, limit: 200 });
      for (const [k, v] of part) {
        before = k;
        const x = parse<HistoryRow>(v);
        if (!x) continue;
        if (q.key && x.key !== q.key) continue;
        if (q.page && x.page !== q.page) continue;
        if (q.kind && x.kind !== q.kind) continue;
        if (q.rev && x.rev !== q.rev) continue;
        rows.push(x);
        if (rows.length === limit) return { rows, next: k };
      }
      if (part.length < 200) return { rows, next: '' };
    }
    return { rows, next: before };
  },
  async entry(id: string) {
    await flush(await siteGet<Record<string, string>>('cms/state/out')).catch(() => {});
    return parse<HistoryRow>(await siteGet<string>('cms/history/' + safeKey(id))) || null;
  },
};
async function flush(out: Record<string, string> | null | undefined) {
  const list = Object.entries(out || {});
  if (!list.length) return;
  const patch: Record<string, unknown> = {};
  for (const [id, row] of list) {
    patch['cms/history/' + id] = row;
    patch['cms/state/out/' + id] = null;
  }
  await siteUpdate(patch);
}

/* ---------- PostgreSQL ---------- */
type Row = { coll: string; id: string; data: unknown };
function fromRows(rows: Row[]): CmsTables {
  const t: Record<string, Record<string, unknown>> = {};
  for (const r of rows) (t[r.coll] ??= {})[r.id] = r.data;
  return defaults({
    ...(t as unknown as Partial<CmsTables>),
    cfg: t.main?.cfg as CmsConfig,
    live: t.main?.live as CmsLive,
  });
}
const pg = () => import('../unistay/db');
type HistoryDb = {
  id: string;
  at: Date;
  by_id: string;
  by_name: string;
  action: string;
  kind: string;
  key: string;
  page: string;
  lang: string;
  design: string;
  rev: number;
  old: unknown;
  new: unknown;
  note: string;
};
const toHistory = (r: HistoryDb): HistoryRow => ({
  id: r.id,
  at: +new Date(r.at),
  by: r.by_id,
  n: r.by_name,
  action: r.action as HistoryRow['action'],
  kind: r.kind,
  key: r.key,
  ...(r.page ? { page: r.page } : {}),
  ...(r.lang ? { lang: r.lang } : {}),
  ...(r.design ? { design: r.design } : {}),
  rev: r.rev,
  old: r.old,
  new: r.new,
  ...(r.note ? { note: r.note } : {}),
});
const HISTORY_COLS =
  'id, at, by_id, by_name, action, kind, key, page, lang, design, rev, old, new, note';
const pgStore: typeof treeStore = {
  async read() {
    const { query } = await pg();
    return fromRows(await query<Row>('select coll, id, data from cms_records order by coll, id'));
  },
  async live() {
    const { query } = await pg();
    const r = await query<{ data: CmsLive }>(
      "select data from cms_records where coll = 'main' and id = 'live'",
    );
    return r[0]?.data || null;
  },
  async config() {
    const { query } = await pg();
    const r = await query<{ data: CmsConfig }>(
      "select data from cms_records where coll = 'main' and id = 'cfg'",
    );
    return defaults({ cfg: r[0]?.data }).cfg;
  },
  async tx<T>(fn: (t: CmsTables) => { out: T; log?: HistoryRow[] }): Promise<T> {
    const { transaction } = await pg();
    return transaction(async (c) => {
      // bitta yozuvchi: parallel nashrlar navbat bilan bajariladi
      await c.query("select pg_advisory_xact_lock(hashtext('unistay-cms'))");
      const rows = (await c.query<Row>('select coll, id, data from cms_records order by coll, id'))
        .rows;
      // avvalgi holat fn dan oldin olinadi: u yozuvlarni joyida o'zgartirishi mumkin
      const had = new Map(rows.map((x) => [x.coll + '\n' + x.id, JSON.stringify(x.data)]));
      const next = fromRows(rows);
      const r = fn(next);
      const want: [string, string, unknown][] = [
        ...COLLS.flatMap((coll) =>
          Object.entries(next[coll]).map(([id, x]) => [coll, id, x] as [string, string, unknown]),
        ),
        ['main', 'cfg', next.cfg],
        ['main', 'live', next.live],
      ];
      for (const [coll, id, data] of want) {
        const json = JSON.stringify(data),
          k = coll + '\n' + id,
          old = had.get(k);
        had.delete(k);
        // jsonb kalitlar tartibini saqlamaydi — mazmuni bo'yicha solishtiriladi
        if (old !== undefined && same(JSON.parse(old), JSON.parse(json))) continue;
        await c.query(
          `insert into cms_records (coll, id, data, updated_at) values ($1, $2, $3, now())
           on conflict (coll, id) do update set data = excluded.data, updated_at = now()`,
          [coll, id, json],
        );
      }
      for (const k of had.keys()) {
        const [coll, id] = k.split('\n');
        await c.query('delete from cms_records where coll = $1 and id = $2', [coll, id]);
      }
      for (const h of r.log || [])
        await c.query(
          `insert into cms_history (${HISTORY_COLS})
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
          [
            h.id,
            new Date(h.at),
            h.by,
            h.n,
            h.action,
            h.kind,
            h.key,
            h.page || '',
            h.lang || '',
            h.design || '',
            h.rev,
            JSON.stringify(h.old ?? null),
            JSON.stringify(h.new ?? null),
            h.note || '',
          ],
        );
      return r.out;
    });
  },
  async history(q: HistoryQuery) {
    const { query } = await pg();
    const limit = q.limit || 50,
      where: string[] = [],
      args: unknown[] = [];
    const add = (sql: string, v: unknown) => {
      args.push(v);
      where.push(sql.replace('?', '$' + args.length));
    };
    if (q.before) add('seq < (select seq from cms_history where id = ?)', q.before);
    if (q.key) add('key = ?', q.key);
    if (q.page) add('page = ?', q.page);
    if (q.kind) add('kind = ?', q.kind);
    if (q.rev) add('rev = ?', q.rev);
    args.push(limit + 1);
    const rows = (
      await query<HistoryDb>(
        `select ${HISTORY_COLS} from cms_history
         ${where.length ? 'where ' + where.join(' and ') : ''} order by seq desc limit $${args.length}`,
        args,
      )
    ).map(toHistory);
    return { rows: rows.slice(0, limit), next: rows.length > limit ? rows[limit - 1].id : '' };
  },
  async entry(id: string) {
    const { query } = await pg();
    const r = await query<HistoryDb>(`select ${HISTORY_COLS} from cms_history where id = $1`, [id]);
    return r[0] ? toHistory(r[0]) : null;
  },
};
function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>,
    keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => k in y && same(x[k], y[k]));
}

export const cmsStore = () => (standalone() ? pgStore : treeStore);
