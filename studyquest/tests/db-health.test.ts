import { afterEach, describe, expect, it } from 'vitest';
import type { Database } from 'firebase-admin/database';
import {
  DbUnavailable,
  dbUnavailable,
  forceDbStatus,
  guardDb,
  probeDb,
  statusFromResponse,
  withDbGuard,
} from '../lib/server/db-health';
import { failure } from '../lib/server/http';

afterEach(() => forceDbStatus(null));

describe('database health', () => {
  it('reads a deactivated database as down and a locked but live one as ok', () => {
    expect(statusFromResponse(423, '{"error":"... has been deactivated."}')).toBe('down');
    expect(statusFromResponse(200, 'null')).toBe('ok');
    expect(statusFromResponse(401, '{"error":"Permission denied"}')).toBe('ok');
    expect(statusFromResponse(500, 'oops')).toBe('unknown');
  });

  it('probes the REST address and never throws', async () => {
    const answer = (status: number, body: string) =>
      (async () => new Response(body, { status })) as unknown as typeof fetch;
    expect(await probeDb('https://db.example.test/', answer(423, 'deactivated'))).toBe('down');
    expect(await probeDb('https://db.example.test', answer(401, 'denied'))).toBe('ok');
    const broken = (async () => {
      throw new Error('network');
    }) as unknown as typeof fetch;
    expect(await probeDb('https://db.example.test', broken)).toBe('unknown');
    expect(await probeDb(undefined)).toBe('unknown');
  });

  it('stops waiting at the time limit', async () => {
    const started = Date.now();
    await expect(
      withDbGuard(
        () => new Promise(() => {}),
        60,
        async () => 'ok',
      ),
    ).rejects.toBeInstanceOf(DbUnavailable);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(
      await withDbGuard(
        async () => 7,
        1000,
        async () => 'ok',
      ),
    ).toBe(7);
  });

  it('guards reads, writes and query chains of the admin SDK', async () => {
    const calls: string[] = [];
    const node = (path: string): Record<string, unknown> => ({
      orderByKey: () => node(path + '?ordered'),
      limitToFirst: (n: number) => node(path + '&first=' + n),
      child: (k: string) => node(path + '/' + k),
      key: path.split('/').pop(),
      get: () => {
        calls.push('get ' + path);
        return path.startsWith('hang')
          ? new Promise(() => {})
          : Promise.resolve({ val: () => path });
      },
      set: (v: unknown) => {
        calls.push('set ' + path + '=' + String(v));
        return Promise.resolve();
      },
    });
    const fake = { ref: (p: string) => node(p) } as unknown as Database;
    forceDbStatus('ok');
    const db = guardDb(fake, 'https://db.example.test');
    const snap = (await db.ref('students').orderByKey().limitToFirst(2).get()) as unknown as {
      val: () => string;
    };
    expect(snap.val()).toBe('students?ordered&first=2');
    await db.ref('meta').child('x').set(1);
    expect(calls).toEqual(['get students?ordered&first=2', 'set meta/x=1']);
    expect(db.ref('a/b').key).toBe('b');

    forceDbStatus('down');
    const started = Date.now();
    const err = await db
      .ref('hang/forever')
      .get()
      .catch((e: unknown) => e);
    expect(dbUnavailable(err)).toBe(true);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('answers 503 with a clear message instead of a generic error', async () => {
    const r = failure(new DbUnavailable());
    expect(r.status).toBe(503);
    const body = await r.json();
    expect(body.code).toBe('DB_UNAVAILABLE');
    expect(body.error).toMatch(/texnik ishlar/);
  });
});
