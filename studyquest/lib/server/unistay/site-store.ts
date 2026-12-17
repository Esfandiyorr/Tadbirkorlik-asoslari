import 'server-only';
import { query, transaction } from './db';

/* 🛠 Sayt sozlamalari (avval asl bazadagi site/* daraxti) — mustaqil rejimda PostgreSQL'da: documents jadvalidagi
   bitta ('site', 'root') yozuv. O'qish — kerakli yo'lning o'zi (data #> yo'l), yozish — qator qulfi bilan
   tranzaksiyada (bir vaqtda ikki yozuv bir-birini o'chirib yubormaydi). lib/server/site-content.ts shu yerga
   yo'naltiradi, shuning uchun bo'limlar, eslatmalar, kurs ruxsatlari kabi xizmatlar kodi o'zgarmaydi. */

type Tree = Record<string, unknown>;
const KEY = ['site', 'root'] as const;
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

export async function pgSiteGet<T>(path: string): Promise<T | null> {
  const rows = await query<{ v: unknown }>(
    'select data #> $3::text[] as v from documents where collection = $1 and id = $2',
    [...KEY, parts(path)],
  );
  const v = rows[0]?.v;
  return v === undefined || v === null ? null : (v as T);
}

async function mutate<T>(f: (root: Tree) => { result: T; changed: boolean }): Promise<T> {
  return transaction(async (c) => {
    const r = await c.query(
      'select data from documents where collection = $1 and id = $2 for update',
      [...KEY],
    );
    const root = ((r.rows[0]?.data as Tree | undefined) ?? {}) as Tree;
    const { result, changed } = f(root);
    if (changed)
      await c.query(
        `insert into documents (collection, id, data, updated_at) values ($1, $2, $3, now())
         on conflict (collection, id) do update set data = excluded.data, updated_at = now()`,
        [...KEY, JSON.stringify(root)],
      );
    return result;
  });
}

/** Bir nechta yo'lni birdan yozish (null — o'chirish), asl bazadagi update() kabi. */
export async function pgSiteUpdate(o: Record<string, unknown>) {
  await mutate((root) => {
    for (const [path, value] of Object.entries(o)) {
      const { parent, key } = walk(root, path, value !== null);
      if (!parent || !key) continue;
      if (value === null) delete parent[key];
      else parent[key] = JSON.parse(JSON.stringify(value));
    }
    return { result: undefined, changed: true };
  });
}

/** Asl bazadagi transaction() kabi: change undefined qaytarsa — hech narsa yozilmaydi. */
export async function pgSiteTransaction<T>(path: string, change: (current: T | null) => T | null) {
  return mutate<T | null>((root) => {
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
  });
}
