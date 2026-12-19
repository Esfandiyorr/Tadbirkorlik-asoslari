import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { query } from './db';

/* 🩺 Mustaqil rejim holati (/api/health): baza javob beradimi va barcha migratsiyalar qo'llanganmi.
   Javobda maxfiy narsa yo'q: faqat holat so'zlari va migratsiya raqamlari. Docker healthcheck va
   tashqi kuzatuv shu manzilni so'raydi. */

export type Health = {
  status: 'ok' | 'degraded';
  db: 'ok' | 'down';
  migrations: 'ok' | 'pending' | 'unknown';
  schema?: number;
  expected?: number;
};

async function expectedVersion() {
  const dir =
    process.env.UNISTAY_MIGRATIONS_DIR ||
    path.join(/* turbopackIgnore: true */ process.cwd(), 'db', 'migrations');
  const names = await fs.readdir(dir).catch(() => [] as string[]);
  const versions = names
    .map((n) => /^(\d{4})_[a-z0-9_]+\.sql$/.exec(n)?.[1])
    .filter(Boolean)
    .map(Number);
  return versions.length ? Math.max(...versions) : undefined;
}

export async function health(): Promise<Health> {
  let schema: number | undefined;
  try {
    const [row] = await query<{ v: string | number | null }>(
      'select max(version) as v from schema_migrations',
    );
    schema = row?.v === null || row?.v === undefined ? undefined : Number(row.v);
  } catch {
    return { status: 'degraded', db: 'down', migrations: 'unknown' };
  }
  const expected = await expectedVersion();
  const migrations = !expected ? 'unknown' : schema === expected ? 'ok' : 'pending';
  return {
    status: migrations === 'pending' ? 'degraded' : 'ok',
    db: 'ok',
    migrations,
    ...(schema ? { schema } : {}),
    ...(expected ? { expected } : {}),
  };
}
