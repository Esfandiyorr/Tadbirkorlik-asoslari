import 'server-only';
import type pg from 'pg';
import { query, transaction } from './db';

/* 🛠 Sayt sozlamalari (avval asl bazadagi site/* daraxti) — mustaqil rejimda PostgreSQL'da: documents jadvalidagi
   bitta ('site', 'root') yozuv. O'qish — kerakli yo'lning o'zi (data #> yo'l), yozish — qator qulfi bilan
   tranzaksiyada (bir vaqtda ikki yozuv bir-birini o'chirib yubormaydi). lib/server/site-content.ts shu yerga
   yo'naltiradi, shuning uchun bo'limlar, eslatmalar, kurs ruxsatlari kabi xizmatlar kodi o'zgarmaydi.

   📦 Fayl baytlari (rasmlar, buyurtma fayllari, cheklar) shu yozuvda EMAS: har biri documents jadvalida alohida
   ('site_file', '<yo'l>') qatori. Aks holda har bir kichik yozuv hamma rasmni qayta yozardi. Avval umumiy yozuvga
   tushib qolgan fayllar birinchi yozuvda o'zi ko'chadi. */

type Tree = Record<string, unknown>;
const KEY = ['site', 'root'] as const;
const FILES = 'site_file';
/** Baytlari alohida qatorda turadigan bo'limlar (lib/server/backup.ts dagi FILE_SECTIONS bilan bir xil). */
export const FILE_SECTIONS = [
  'blob',
  'libfile',
  'serviceFiles',
  'serviceSamples',
  'courseReceipts',
  'premiumReceipts',
];
const isFile = (p: string[]) => p.length > 1 && FILE_SECTIONS.includes(p[0]);
const parts = (path: string) => path.split('/').filter(Boolean);

function walk(root: Tree, path: string, create: boolean) {
  const p = parts(path);
  let cur: Tree | undefined = root;
  for (const part of p.slice(0, -1)) {
    if (!cur) return { parent: undefined, key: '' };
    if (create && (cur[part] === undefined || cur[part] === null || typeof cur[part] !== 'object'))
      cur[part] = {};
    cur = cur[part] as Tree | undefined;
  }
  return { parent: cur, key: p[p.length - 1] };
}

/** Faylning o'zi yoki papkadagi hamma fayl (yo'l bo'yicha daraxt qilib). */
async function fileGet(p: string[]): Promise<unknown> {
  const at = p.join('/');
  const rows = await query<{ id: string; data: unknown }>(
    `select id, data from documents where collection = $1 and (id = $2 or starts_with(id, $2 || '/'))`,
    [FILES, at],
  );
  const own = rows.find((r) => r.id === at);
  if (own) return own.data;
  if (!rows.length) return null;
  const tree: Tree = {};
  for (const r of rows) {
    const { parent, key } = walk(tree, r.id.slice(at.length + 1), true);
    parent![key] = r.data;
  }
  return tree;
}
async function fileSet(c: pg.PoolClient, at: string, value: unknown, keep = false) {
  if (!keep)
    await c.query(
      `delete from documents where collection = $1 and (id = $2 or starts_with(id, $2 || '/'))`,
      [FILES, at],
    );
  if (value !== null)
    await c.query(
      `insert into documents (collection, id, data) values ($1, $2, $3) on conflict (collection, id) do nothing`,
      [FILES, at, JSON.stringify(value)],
    );
}
/** Eski nusxadagi fayl yozuvi: {t, d, …} yoki base64 bo'lak; qolgani — papka. */
const isLeaf = (v: unknown) =>
  typeof v !== 'object' || v === null || typeof (v as Tree).d === 'string';
async function moveOut(c: pg.PoolClient, at: string, v: unknown): Promise<void> {
  if (v === null || v === undefined) return;
  if (isLeaf(v)) return fileSet(c, at, v, true);
  for (const [k, x] of Object.entries(v as Tree)) await moveOut(c, at + '/' + k, x);
}

export async function pgSiteGet<T>(path: string): Promise<T | null> {
  const p = parts(path);
  if (isFile(p)) {
    const v = await fileGet(p);
    if (v !== null) return v as T;
  }
  const rows = await query<{ v: unknown }>(
    'select data #> $3::text[] as v from documents where collection = $1 and id = $2',
    [...KEY, p],
  );
  const v = rows[0]?.v;
  return v === undefined || v === null ? null : (v as T);
}

async function mutate<T>(
  f: (root: Tree) => { result: T; changed: boolean },
  files: [string, unknown][] = [],
): Promise<T> {
  return transaction((c) => mutateOn(c, f, files));
}
async function mutateOn<T>(
  c: pg.PoolClient,
  f: (root: Tree) => { result: T; changed: boolean },
  files: [string, unknown][] = [],
): Promise<T> {
  const r = await c.query(
    'select data from documents where collection = $1 and id = $2 for update',
    [...KEY],
  );
  const root = ((r.rows[0]?.data as Tree | undefined) ?? {}) as Tree;
  // avval umumiy yozuvda qolgan fayllar alohida qatorlarga ko'chadi
  let moved = false;
  for (const s of FILE_SECTIONS)
    if (root[s] !== undefined) {
      await moveOut(c, s, root[s]);
      delete root[s];
      moved = true;
    }
  const { result, changed } = f(root);
  for (const [at, value] of files) await fileSet(c, at, value);
  if (changed || moved)
    await c.query(
      `insert into documents (collection, id, data, updated_at) values ($1, $2, $3, now())
         on conflict (collection, id) do update set data = excluded.data, updated_at = now()`,
      [...KEY, JSON.stringify(root)],
    );
  return result;
}

/** Bir nechta yo'lni birdan yozish (null — o'chirish), asl bazadagi update() kabi. */
export async function pgSiteUpdate(o: Record<string, unknown>) {
  const files: [string, unknown][] = [],
    rest: [string, unknown][] = [];
  for (const [path, value] of Object.entries(o)) {
    const p = parts(path);
    if (isFile(p)) files.push([p.join('/'), value]);
    else rest.push([path, value]);
  }
  await mutate((root) => {
    for (const [path, value] of rest) {
      const { parent, key } = walk(root, path, value !== null);
      if (!parent || !key) continue;
      if (value === null) delete parent[key];
      else parent[key] = JSON.parse(JSON.stringify(value));
    }
    return { result: undefined, changed: rest.length > 0 };
  }, files);
}

/** Asl bazadagi transaction() kabi: change undefined qaytarsa — hech narsa yozilmaydi. Fayl bo'limlariga
    (FILE_SECTIONS) qo'llanmaydi — ular pgSiteUpdate bilan yoziladi. */
export async function pgSiteTransaction<T>(path: string, change: (current: T | null) => T | null) {
  return mutate<T | null>(editor(path, change));
}
/** 💳 Xuddi shu, lekin chaqiruvchining o'z tranzaksiyasida: pul yozuvi va buyurtma holati birga saqlanadi yoki
    birga bekor bo'ladi (lib/server/commerce). */
export const pgSiteEditOn = <T>(
  c: pg.PoolClient,
  path: string,
  change: (current: T | null) => T | null,
) => mutateOn<T | null>(c, editor(path, change));
const editor =
  <T>(path: string, change: (current: T | null) => T | null) =>
  (root: Tree): { result: T | null; changed: boolean } => {
    if (!parts(path).length) {
      const value = change(structuredClone(root) as T);
      if (value === undefined) return { result: root as T, changed: false };
      for (const k of Object.keys(root)) delete root[k];
      if (value) Object.assign(root, JSON.parse(JSON.stringify(value)));
      return { result: value, changed: true };
    }
    const { parent, key } = walk(root, path, true);
    const current = (parent![key] as T | undefined) ?? null;
    const value = change(current === null ? null : structuredClone(current));
    if (value === undefined) return { result: current, changed: false };
    if (value === null) delete parent![key];
    else parent![key] = JSON.parse(JSON.stringify(value));
    return { result: value, changed: true };
  };
