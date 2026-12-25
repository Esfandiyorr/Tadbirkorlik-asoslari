import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { ApiError } from '@/lib/server/auth';
import { repository } from '@/lib/server/repository';
import { Platform } from '@/lib/server/platform';
import { legacyAccess } from '@/lib/server/legacy-access';
import { siteGet, siteTransaction, siteUpdate } from '@/lib/server/site-content';
import { closePool, query } from '@/lib/server/unistay/db';
import { hashPassword } from '@/lib/server/unistay/password';
import {
  SESSION_COOKIE,
  login,
  logout,
  resetLoginLimits,
  revokeUserSessions,
  sessionActor,
} from '@/lib/server/unistay/sessions';
import { LocalFileStore } from '@/lib/server/unistay/files';
import { health } from '@/lib/server/unistay/health';
import { enqueue } from '@/lib/server/unistay/jobs';
import { conflict } from '@/lib/server/unistay/mode';
import { lessons } from '@/lib/seed';
import type { Actor } from '@/lib/types';
import { listMigrations, migrate, migrationStatus } from '../scripts/unistay-migrate.mjs';
import { runOnce, scheduleDaily } from '../scripts/unistay-worker.mjs';
import { joinCourseRow } from './joined';

/* 🐘 02-topshiriq qabul sinovi (baza darajasi): BO'SH bazadan migratsiya → talaba → dars → test → «server qayta
   ishga tushdi» (ulanishlar hovuzi va ombor yangidan) → qayta kirib natijani o'qish. Firebase/Vercel kalitlari yo'q.
   Faqat sinov bazasi berilganda ishlaydi (BAZA TOZALANADI — haqiqiy bazani bermang):
     UNISTAY_TEST_DATABASE_URL — ilova roli (unistay_app), UNISTAY_TEST_MIGRATE_URL — egasi (unistay_owner).
   Ma'lumotlar sun'iy: haqiqiy odamlar ismi yo'q. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const saved: Record<string, string | undefined> = {};
const ENV = ['UNISTAY_BACKEND', 'DATABASE_URL', 'PLATFORM_ACCESS_SECRET', 'STUDYQUEST_DEMO'];
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');

const req = (token?: string) =>
  new NextRequest('https://example.test/api/platform', {
    headers: token ? { cookie: SESSION_COOKIE + '=' + token } : {},
  });
const restart = async () => {
  // «server qayta ishga tushdi»: barcha ulanishlar yopiladi, ombor va kesh yangidan ochiladi
  await closePool();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
};
async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
async function createUser(loginName: string, extra: { group?: string; status?: string } = {}) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const group = extra.group ?? 'AP-SINOV';
  const data = {
    id,
    name: 'Sinov Foydalanuvchi',
    role: 'student',
    classId: group,
    learnerType: group ? 'university' : 'independent',
    xp: 0,
    streak: 0,
    leaderboardVisible: true,
    createdAt: Date.now(),
  };
  await query(
    `insert into users (id, login, display_name, role, group_id, learner_type, status, password_hash, data)
     values ($1, $2, $3, 'student', $4, $5, $6, $7, $8)`,
    [
      id,
      loginName,
      data.name,
      group || null,
      data.learnerType,
      extra.status || 'active',
      await hashPassword(PASSWORD),
      JSON.stringify(data),
    ],
  );
  if (group) await joinCourseRow(id);
  return id;
}
const rejectsWith = async (p: Promise<unknown>, status: number) => {
  const e = await p.then(
    () => null,
    (x) => x,
  );
  expect(e).toBeInstanceOf(ApiError);
  expect((e as ApiError).status).toBe(status);
};

describe.skipIf(!APP_URL || !OWNER_URL)('mustaqil rejim: PostgreSQL', () => {
  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    await restart();
    // bo'sh baza: oldingi sinovdan qolgan hamma jadval o'chiriladi
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
    });
    resetLoginLimits();
  });
  afterAll(async () => {
    await restart();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('bo‘sh bazaga migratsiya qo‘llanadi, ikkinchi marta — o‘zgarishsiz', async () => {
    await owner(async (c) => {
      expect(await migrate(c)).toEqual(listMigrations().map((m) => m.version));
      expect(await migrate(c)).toEqual([]);
      expect(await migrationStatus(c)).toMatchObject({
        applied: listMigrations().map((m) => m.version),
        pending: [],
      });
    });
    expect(await health()).toMatchObject({ status: 'ok', db: 'ok', migrations: 'ok' });
  });

  it('ilova roli: jadval yarata olmaydi, auditni o‘chira olmaydi, rollarni o‘zgartira olmaydi', async () => {
    await expect(query('create table x (id int)')).rejects.toThrow(/permission denied/);
    await query(`insert into audit_log (action) values ('sinov.yozuv')`);
    await expect(query('delete from audit_log')).rejects.toThrow(/permission denied/);
    await expect(query('update audit_log set action = $1', ['x.y'])).rejects.toThrow(
      /permission denied/,
    );
    await expect(
      query(`insert into roles (code, title, position) values ('xaker', 'x', 99)`),
    ).rejects.toThrow(/permission denied/);
    await expect(query('delete from schema_migrations')).rejects.toThrow(/permission denied/);
    await expect(query('drop table users')).rejects.toThrow(/must be owner|permission denied/);
  });

  it('asosiy yo‘l: kirish → dars → test → qayta ishga tushirish → qayta kirib natijani o‘qish', async () => {
    const userId = await createUser('sinov.talaba');
    const first = await login('Sinov.Talaba ', PASSWORD, '203.0.113.5');
    const a: Actor = await sessionActor(req(first.token));
    expect(a).toMatchObject({ id: userId, role: 'student', classId: 'AP-SINOV' });

    const service = new Platform(await repository(), () => Date.now(), legacyAccess);
    // dars: 7-mavzu ochiq, 9-mavzu katalog bo'yicha yopiq
    const m7 = lessons.find((l) => l.id === 'm7')!,
      m9 = lessons.find((l) => l.id === 'm9')!;
    await legacyAccess(a, m7);
    await rejectsWith(legacyAccess(a, m9), 403);
    await service.act(a, 'enroll', { courseId: m7.courseId });
    await service.act(a, 'beginLesson', { lessonId: 'm7' });
    // test: to'g'ri javoblar faqat serverdagi kalitda
    const begun = (await service.act(a, 'beginQuiz', { quizId: 'entrepreneurship-check' })) as {
      attempt: { id: string };
      questions: Record<string, unknown>[];
    };
    expect(begun.questions.every((q) => !('answer' in q) && !('accepted' in q))).toBe(true);
    const key = (await (await repository()).get('quizKeys', 'entrepreneurship-check'))!;
    const answers = Object.fromEntries(
      (key.questions as { id: string; type: string; answer?: unknown; accepted?: string[] }[]).map(
        (q) => [q.id, q.type === 'short' ? q.accepted![0] : q.answer],
      ),
    );
    const result = (await service.act(a, 'submitQuiz', {
      attemptId: begun.attempt.id,
      answers,
    })) as { score: number; passed: boolean };
    expect(result).toMatchObject({ score: 100, passed: true });

    await restart();

    // eski seans ham yangi jarayonda ishlaydi (seans bazada)
    expect((await sessionActor(req(first.token))).id).toBe(userId);
    await logout(req(first.token));
    await rejectsWith(sessionActor(req(first.token)), 401);
    // qayta kirish va natijani o'qish
    const again = await login('sinov.talaba', PASSWORD, '203.0.113.5');
    const b = await sessionActor(req(again.token));
    const state = await new Platform(await repository()).state(b);
    expect(state.attempts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          quizId: 'entrepreneurship-check',
          score: 100,
          passed: true,
          userId,
        }),
      ]),
    );
    expect(state.progress).toEqual(
      expect.arrayContaining([expect.objectContaining({ lessonId: 'm7', userId })]),
    );
    // bazadagi asosiy jadvallar (ustunlar bilan) — hujjat ombori emas
    const [att] = await query<{ score: number; passed: boolean }>(
      'select score, passed from attempts where user_id = $1',
      [userId],
    );
    expect(att).toMatchObject({ score: 100, passed: true });
    expect(
      await query('select 1 from progress where user_id = $1 and lesson_id = $2', [userId, 'm7']),
    ).toHaveLength(1);
    expect(
      await query('select 1 from enrollments where user_id = $1 and course_id = $2', [
        userId,
        m7.courseId,
      ]),
    ).toHaveLength(1);
    // audit: kirish/chiqish yozilgan, parol va login yo'q
    const log = await query<{ action: string; meta: unknown; target: string | null }>(
      `select action, meta, target from audit_log where action like 'auth.%' order by id`,
    );
    expect(log.map((r) => r.action)).toEqual(expect.arrayContaining(['auth.login', 'auth.logout']));
    expect(JSON.stringify(log)).not.toContain(PASSWORD);
    expect(JSON.stringify(log)).not.toContain('sinov.talaba');
  });

  it('noyoblik qoidalari: bir kursga ikki marta yozilish va bir ball ikki marta — rad', async () => {
    const userId = await createUser('noyob.talaba');
    await query(`insert into enrollments (id, user_id, course_id) values ($1, $2, 'k1')`, [
      'e1-' + userId,
      userId,
    ]);
    const dup = await query(
      `insert into enrollments (id, user_id, course_id) values ($1, $2, 'k1')`,
      ['e2-' + userId, userId],
    ).catch((e) => e);
    expect(conflict(dup)).toBe(true);
    await query(
      `insert into point_events (id, user_id, kind, target, points) values ($1, $2, 'quiz', 'q1', 10)`,
      ['p1-' + userId, userId],
    );
    const twice = await query(
      `insert into point_events (id, user_id, kind, target, points) values ($1, $2, 'quiz', 'q1', 10)`,
      ['p2-' + userId, userId],
    ).catch((e) => e);
    expect(conflict(twice)).toBe(true);
    const login2 = await query(
      `insert into users (id, login, display_name) values ('u_boshqa', 'noyob.talaba', 'X')`,
    ).catch((e) => e);
    expect(conflict(login2)).toBe(true);
  });

  it('ombor tranzaksiyasi: o‘z yozuvini ko‘radi, xato bo‘lsa hech narsa yozilmaydi', async () => {
    const repo = await repository();
    await repo.transaction(async (tx) => {
      tx.set('notes', 'n1', { text: 'bir' });
      expect(await tx.get('notes', 'n1')).toMatchObject({ id: 'n1', text: 'bir' });
      expect((await tx.list('notes')).map((x) => x.id)).toEqual(['n1']);
    });
    await expect(
      repo.transaction(async (tx) => {
        tx.set('notes', 'n2', { text: 'ikki' });
        tx.delete('notes', 'n1');
        throw new Error('to‘xtatildi');
      }),
    ).rejects.toThrow('to‘xtatildi');
    expect((await repo.list('notes')).map((x) => x.id)).toEqual(['n1']);
    expect(await repo.find('notes', 'text', 'bir')).toHaveLength(1);
  });

  it('seans: noto‘g‘ri parol, bloklangan hisob, urinishlar cheklovi, hamma seanslarni yopish', async () => {
    resetLoginLimits();
    await rejectsWith(login('sinov.talaba', 'notogri-parol', '198.51.100.1'), 401);
    await rejectsWith(login('mavjud.emas', 'notogri-parol', '198.51.100.1'), 401);
    const blockedId = await createUser('bloklangan.talaba', { status: 'blocked' });
    await rejectsWith(login('bloklangan.talaba', PASSWORD, '198.51.100.2'), 403);
    expect(blockedId).toBeTruthy();
    resetLoginLimits();
    for (let i = 0; i < 8; i++)
      await rejectsWith(login('cheklov.talaba', 'x' + i, '198.51.100.3'), 401);
    await rejectsWith(login('cheklov.talaba', 'yana', '198.51.100.3'), 429);
    resetLoginLimits();
    const s = await login('sinov.talaba', PASSWORD, '198.51.100.4');
    const [{ user_id }] = await query<{ user_id: string }>(
      'select user_id from sessions where revoked_at is null limit 1',
    );
    await revokeUserSessions(user_id);
    await rejectsWith(sessionActor(req(s.token)), 401);
    await rejectsWith(sessionActor(req('a'.repeat(43))), 401);
    await rejectsWith(sessionActor(req()), 401);
  });

  it('sayt sozlamalari ombori (site/*) PostgreSQL’da', async () => {
    await siteUpdate({ 'limits/g/AP-1': { arena: false }, 'quizMeta/m1': { v: 'a', at: 1 } });
    expect(await siteGet('limits/g/AP-1')).toEqual({ arena: false });
    expect(await siteGet('quizMeta')).toEqual({ m1: { v: 'a', at: 1 } });
    expect(await siteGet('yoq/narsa')).toBeNull();
    await siteTransaction<number>('counter', (n) => (n || 0) + 1);
    await siteTransaction<number>('counter', (n) => (n || 0) + 1);
    expect(await siteGet('counter')).toBe(2);
    await siteTransaction<number>('counter', () => undefined as unknown as number);
    expect(await siteGet('counter')).toBe(2);
    await siteUpdate({ 'limits/g/AP-1': null });
    expect(await siteGet('limits/g/AP-1')).toBeNull();
  });

  it('navbat: ish qo‘yiladi, takrorlanmaydi, ishchi bajaradi', async () => {
    expect(await enqueue('sessions.cleanup', {}, { dedupeKey: 'sinov:1' })).toBeTypeOf('number');
    expect(await enqueue('sessions.cleanup', {}, { dedupeKey: 'sinov:1' })).toBeNull();
    await owner(async () => {
      const db = new pg.Pool({ connectionString: APP_URL });
      try {
        await scheduleDaily(db);
        const done = [];
        for (let r = await runOnce(db, 'sinov'); r; r = await runOnce(db, 'sinov')) done.push(r);
        expect(done.every((r: { outcome: string }) => r.outcome === 'done')).toBe(true);
        expect(done.length).toBeGreaterThanOrEqual(3);
      } finally {
        await db.end();
      }
    });
  });

  it('fayllar ombori: yopiq papka, SHA-256, o‘zgartirilgan fayl berilmaydi', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'unistay-files-'));
    const store = new LocalFileStore(dir);
    const ownerId = await createUser('fayl.talaba');
    const f = await store.put({
      body: Buffer.from('salom'),
      contentType: 'text/plain',
      purpose: 'homework',
      ownerId,
    });
    expect(f.sha256).toBe(crypto.createHash('sha256').update('salom').digest('hex'));
    expect((await store.get(f.id))?.body.toString()).toBe('salom');
    expect(await store.get('../../etc/passwd')).toBeNull();
    fs.writeFileSync(path.join(dir, f.id.slice(0, 2), f.id), 'buzilgan');
    expect(await store.get(f.id)).toBeNull();
    await store.remove(f.id);
    expect(await store.get(f.id)).toBeNull();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
