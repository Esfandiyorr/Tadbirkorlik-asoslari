import 'server-only';
import { Pool, type PoolClient } from 'pg';
import { DbUnavailable } from '../db-health';
import { Conflict } from './mode';

/* 🐘 PostgreSQL ulanishi (mustaqil rejim). Ilova DATABASE_URL dagi unistay_app roli bilan ulanadi: u faqat
   o'qiydi va yozadi, jadval yarata olmaydi (deploy/uzcloud/db/10-unistay-roles.sh). Bitta umumiy ulanishlar
   hovuzi; baza javob bermasa so'rov uzoq kutmaydi — DbUnavailable (API 503, «texnik ishlar»). */

const g = globalThis as { __unistayPool?: Pool };

export function pool(): Pool {
  if (!g.__unistayPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new DbUnavailable();
    const p = new Pool({
      connectionString,
      max: Math.min(Math.max(Number(process.env.DATABASE_POOL_MAX) || 10, 1), 50),
      application_name: 'unistay-app',
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 15_000,
      query_timeout: 20_000,
    });
    // bo'sh turgan ulanish uzilsa jarayon to'xtamasin — keyingi so'rov yangisini oladi
    p.on('error', () => {});
    g.__unistayPool = p;
  }
  return g.__unistayPool;
}

/** Sinovlar va to'xtash uchun: hovuzni yopadi. */
export async function closePool() {
  const p = g.__unistayPool;
  g.__unistayPool = undefined;
  if (p) await p.end();
}

const UNAVAILABLE = new Set(['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN']);
/** pg xatosini ilova xatosiga aylantiradi: ulanish yo'q — DbUnavailable, noyoblik — Conflict. */
export function mapError(e: unknown): unknown {
  const code = (e as { code?: string } | null)?.code || '';
  const message = e instanceof Error ? e.message : '';
  if (
    UNAVAILABLE.has(code) ||
    code.startsWith('08') || // ulanish xatolari
    code === '57P01' || // administrator to'xtatdi
    code === '57P03' || // baza ishga tushmoqda
    /timeout|terminated|Connection terminated/i.test(message)
  )
    return new DbUnavailable();
  if (code === '23505') return new Conflict();
  return e;
}

export async function query<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  try {
    return (await pool().query<T>(text, values)).rows;
  } catch (e) {
    throw mapError(e);
  }
}

const RETRY = new Set(['40001', '40P01']); // serializatsiya to'qnashuvi, o'zaro qulf
/** SERIALIZABLE tranzaksiya: to'qnashuvda 5 martagacha qayta urinadi (f qayta chaqirilishi xavfsiz bo'lsin).
    Ko'pchilik bitta qatorga talashadigan joyda (promokoddagi oxirgi joylar) urinishlar soni ko'proq beriladi. */
export async function transaction<T>(f: (c: PoolClient) => Promise<T>, tries = 5): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let client: PoolClient;
    try {
      client = await pool().connect();
    } catch (e) {
      throw mapError(e);
    }
    try {
      await client.query('begin isolation level serializable');
      const result = await f(client);
      await client.query('commit');
      return result;
    } catch (e) {
      await client.query('rollback').catch(() => {});
      const code = (e as { code?: string } | null)?.code || '';
      if (RETRY.has(code) && attempt < tries - 1) {
        await new Promise((r) =>
          setTimeout(r, 10 * 2 ** Math.min(attempt, 4) + Math.random() * 20),
        );
        continue;
      }
      throw mapError(e);
    } finally {
      client.release();
    }
  }
}
