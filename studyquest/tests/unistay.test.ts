import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  enabledModules,
  MODULES,
  standaloneClosed,
  standaloneActionAllowed,
  standaloneApiAllowed,
  standaloneModules,
  standalonePageAllowed,
  standaloneViewAllowed,
} from '@/lib/unistay/modules';
import { Conflict, ModuleDisabled, moduleDisabled } from '@/lib/server/unistay/mode';
import { disabledLegacyDb } from '@/lib/server/unistay/legacy-stub';
import { failure } from '@/lib/server/http';
import { defaultSitePolicy, sitePolicy } from '@/lib/server/site-policy';
import { hashPassword, verifyPassword } from '@/lib/server/unistay/password';
import { disabledAi, disabledPayments } from '@/lib/server/unistay/providers';
import { proxy } from '../proxy';
import { listMigrations, MIGRATIONS_DIR } from '../scripts/unistay-migrate.mjs';
import { backoffSeconds, today } from '../scripts/unistay-worker.mjs';
import { PASSWORD_OPTIONS as SCRIPT_OPTIONS, userRecord } from '../scripts/unistay-user.mjs';
import { PASSWORD_OPTIONS } from '@/lib/server/unistay/password';

/* 🧩 02-topshiriq: mustaqil (UZCLOUD) rejim asoslari — modullar ro'yxati, yopiq modul darvozasi, parol, migratsiya
   fayllari. Baza bilan ishlaydigan qismi — tests/unistay-postgres.test.ts. */

const read = (f: string) => fs.readFileSync(f, 'utf8');

describe('modullar ro‘yxati', () => {
  it('har modulning kodi noyob, holati aniq, yoqilganlari faqat asosiy yo‘l', () => {
    const codes = MODULES.map((m) => m.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const m of MODULES) {
      expect(m.code).toMatch(/^[a-z][a-z0-9-]+$/);
      expect(['on', 'off']).toContain(m.standalone);
      expect(m.roles.length).toBeGreaterThan(0);
    }
    expect(standaloneModules()).toEqual([
      'auth',
      'account',
      'accounts',
      'signup',
      'course-groups',
      'course-access',
      'courses',
      'quizzes',
      'lesson-points',
      'ranking',
    ]);
  });

  it('har bir API yo‘li biror modulga yozilgan (yangi yo‘l avval ro‘yxatga kiritiladi)', () => {
    const routes: string[] = [];
    const walk = (d: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (e.name === 'route.ts') routes.push('/' + path.relative('app', path.dirname(p)));
      }
    };
    walk('app/api');
    const prefixes = MODULES.flatMap((m) => m.api || []);
    const missing = routes.filter((r) => !prefixes.some((p) => r === p || r.startsWith(p + '/')));
    expect(missing).toEqual([]);
  });

  it('/api/platform dagi har bir view va action biror modulga yozilgan', () => {
    const route = read('app/api/platform/route.ts'),
      platform = read('lib/server/platform.ts');
    const views = new Set(
      [...route.matchAll(/searchParams\.get\('view'\) === '([a-zA-Z]+)'/g)].map((m) => m[1]),
    );
    const actions = new Set([
      ...[...route.matchAll(/p\.action === '([a-zA-Z]+)'/g)].map((m) => m[1]),
      ...[...platform.matchAll(/action === '([a-zA-Z]+)'/g)].map((m) => m[1]),
      'beginLesson',
      'slide',
      'completeLesson',
    ]);
    const knownViews = new Set(MODULES.flatMap((m) => m.views || []));
    const knownActions = new Set(MODULES.flatMap((m) => m.actions || []));
    expect([...views].filter((v) => !knownViews.has(v))).toEqual([]);
    expect([...actions].filter((a) => !knownActions.has(a))).toEqual([]);
  });

  it('yopiq modul darvozasi: faqat aniq ruxsat berilganlar ochiq', () => {
    expect(standaloneApiAllowed('/api/platform')).toBe(true);
    expect(standaloneApiAllowed('/api/auth/session')).toBe(true);
    expect(standaloneApiAllowed('/api/health')).toBe(true);
    expect(standaloneApiAllowed('/api/platformx')).toBe(false);
    expect(standaloneApiAllowed('/api/exam')).toBe(false);
    expect(standaloneApiAllowed('/api/auth/demo')).toBe(false);
    expect(standaloneApiAllowed('/api/site/news')).toBe(false);
    expect(standaloneApiAllowed('/api/unknown')).toBe(false);
    expect(standaloneViewAllowed(null)).toBe(true);
    expect(standaloneViewAllowed('legacyLesson')).toBe(true);
    for (const v of ['staff', 'studentsHub', 'me', 'roster', 'news', 'backup'])
      expect(standaloneViewAllowed(v)).toBe(false);
    for (const a of ['enroll', 'beginQuiz', 'submitQuiz', 'profile'])
      expect(standaloneActionAllowed(a)).toBe(true);
    for (const a of ['role', 'settings', 'news', 'saveCourse', 'backup', 'liveAdmin', 1])
      expect(standaloneActionAllowed(a)).toBe(false);
    // eski hisobot va muharrir sozlama bilan ham ochilmaydi
    expect(enabledModules('+legacy-panel,+teaching').map((m) => m.code)).not.toContain(
      'legacy-panel',
    );
    expect(standalonePageAllowed('/poyga')).toBe(false);
    expect(standalonePageAllowed('/arena.html')).toBe(false);
    expect(standalonePageAllowed('/')).toBe(true);
    expect(standalonePageAllowed('/privacy')).toBe(true);
    // menyuda yashiriladi, lekin asosiy yo'l bo'limlari ochiq
    expect(standaloneClosed()).toEqual(
      expect.arrayContaining(['arena', 'live', 'library', 'services', 'chat']),
    );
    expect(standaloneClosed()).not.toContain('lessons');
    expect(standaloneClosed()).not.toContain('tests');
    expect(standaloneClosed()).not.toContain('ranking');
  });
});

describe('proxy: mustaqil rejimda yopiq modul', () => {
  const before = process.env.UNISTAY_BACKEND;
  afterEach(() => {
    if (before === undefined) delete process.env.UNISTAY_BACKEND;
    else process.env.UNISTAY_BACKEND = before;
  });
  it('yopiq API va sahifa 404, yoqilganlari o‘tadi', async () => {
    process.env.UNISTAY_BACKEND = 'postgres';
    for (const p of ['/api/exam', '/api/admin-access', '/api/backup', '/api/site/news', '/api/x']) {
      const r = await proxy(new NextRequest('https://example.test' + p));
      expect(r.status).toBe(404);
      expect(await r.json()).toMatchObject({ code: 'MODULE_DISABLED' });
    }
    expect((await proxy(new NextRequest('https://example.test/poyga'))).status).toBe(404);
    for (const p of ['/api/platform', '/api/health', '/api/auth/session', '/'])
      expect((await proxy(new NextRequest('https://example.test' + p))).status).toBe(200);
  });
  it('Firebase rejimiga ta’sir qilmaydi', async () => {
    delete process.env.UNISTAY_BACKEND;
    expect((await proxy(new NextRequest('https://example.test/api/exam'))).status).toBe(200);
    // 09: eski poyga sahifasi yopilgan (Arena'ga yo'naltiriladi); ortga qaytarish bayrog'i bilan yana ochiladi
    const closed = await proxy(new NextRequest('https://example.test/poyga'));
    expect(closed.status).toBe(307);
    expect(closed.headers.get('location')).toBe('https://example.test/#arena/yopiq/poyga');
    process.env.NEXT_PUBLIC_ARENA_OLD_GAMES = 'open';
    try {
      expect((await proxy(new NextRequest('https://example.test/poyga'))).status).toBe(200);
    } finally {
      delete process.env.NEXT_PUBLIC_ARENA_OLD_GAMES;
    }
  });
});

describe('xatolar va o‘chirilgan xizmatlar', () => {
  it('ModuleDisabled — 404 MODULE_DISABLED, Conflict — 409', async () => {
    const a = failure(new ModuleDisabled('exam'));
    expect(a.status).toBe(404);
    expect(await a.json()).toMatchObject({ code: 'MODULE_DISABLED' });
    const b = failure(new Conflict());
    expect(b.status).toBe(409);
    expect(await b.json()).toMatchObject({ code: 'CONFLICT' });
  });
  it('asl baza o‘rnidagi obyekt hech qayerga ulanmaydi va rad etadi', async () => {
    const db = disabledLegacyDb() as any;
    const ref = db.ref('students/x').child('y').orderByChild('a').equalTo('b');
    await expect(ref.get()).rejects.toSatisfy(moduleDisabled);
    await expect(db.ref('a').set(1)).rejects.toSatisfy(moduleDisabled);
    await expect(db.ref('a').transaction(() => 1)).rejects.toSatisfy(moduleDisabled);
    expect(
      await db
        .ref('a')
        .get()
        .catch(() => null),
    ).toBeNull();
    expect(typeof db.then).toBe('undefined');
  });
  it('to‘lov va AI 02-bosqichda o‘chiq', async () => {
    expect(disabledPayments.enabled).toBe(false);
    expect(disabledAi.enabled).toBe(false);
    await expect(
      disabledPayments.createInvoice({
        orderId: 'o',
        userId: 'u',
        total: { amount: 1, currency: 'UZS' },
      }),
    ).rejects.toSatisfy(moduleDisabled);
    await expect(disabledAi.complete({ purpose: 'x', prompt: 'y', userId: 'u' })).rejects.toSatisfy(
      moduleDisabled,
    );
  });
});

describe('sayt siyosati mustaqil rejimda', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it('Firebase manzili qo‘yilgan bo‘lsa ham unga so‘rov ketmaydi', async () => {
    const fetch = vi.fn(async () => new Response('{"maintenance":true}'));
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('UNISTAY_BACKEND', 'postgres');
    vi.stubEnv('PLATFORM_MAINTENANCE', '');
    vi.stubEnv('FIREBASE_DATABASE_URL', 'https://example-rtdb.test');
    expect(await sitePolicy()).toEqual(defaultSitePolicy);
    expect(fetch).not.toHaveBeenCalled();
    // texnik ishlar rejimi faqat muhit o'zgaruvchisi orqali
    vi.stubEnv('PLATFORM_MAINTENANCE', 'true');
    expect((await sitePolicy()).maintenance).toBe(true);
  });
});

describe('parollar (Argon2id)', () => {
  it('OWASP sozlamalari, to‘g‘ri va noto‘g‘ri parol, hisob yo‘q', async () => {
    const h = await hashPassword('sinov-parol-123');
    expect(h.startsWith('$argon2id$v=19$m=19456,t=2,p=1$')).toBe(true);
    expect(await verifyPassword(h, 'sinov-parol-123')).toBe(true);
    expect(await verifyPassword(h, 'sinov-parol-124')).toBe(false);
    expect(await verifyPassword(null, 'sinov-parol-123')).toBe(false);
    expect(await verifyPassword('buzilgan', 'sinov-parol-123')).toBe(false);
    // server va foydalanuvchi skripti bir xil sozlamada
    expect(SCRIPT_OPTIONS).toEqual(PASSWORD_OPTIONS);
  });
  it('skript yozuvi: guruhli talaba — university, guruhsiz — independent', () => {
    expect(
      userRecord({ id: 'u1', name: 'A', role: 'student', group: 'AP-1', independent: false }),
    ).toMatchObject({
      classId: 'AP-1',
      learnerType: 'university',
      xp: 0,
    });
    expect(
      userRecord({ id: 'u2', name: 'B', role: 'student', group: '', independent: false }),
    ).toMatchObject({
      classId: '',
      learnerType: 'independent',
    });
    expect(
      userRecord({ id: 'u3', name: 'C', role: 'teacher', group: 'AP-1', independent: false })
        .learnerType,
    ).toBe('independent');
  });
});

describe('migratsiya fayllari va navbat', () => {
  it('fayllar ketma-ket va nazorat summasi bilan', () => {
    const list = listMigrations(MIGRATIONS_DIR);
    expect(list.map((m: { version: number }) => m.version)).toEqual(
      list.map((_: unknown, i: number) => i + 1),
    );
    expect(list[0]).toMatchObject({ version: 1, name: 'core', file: '0001_core.sql' });
    expect(list[0].checksum).toMatch(/^[0-9a-f]{64}$/);
  });
  it('noto‘g‘ri nom va uzilgan raqam rad etiladi', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-'));
    fs.writeFileSync(path.join(d, '0001_a.sql'), 'select 1;');
    fs.writeFileSync(path.join(d, '0003_c.sql'), 'select 1;');
    expect(() => listMigrations(d)).toThrow();
    fs.rmSync(d, { recursive: true });
    const e = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-'));
    fs.writeFileSync(path.join(e, '1_bad.sql'), 'select 1;');
    expect(() => listMigrations(e)).toThrow();
    fs.rmSync(e, { recursive: true });
  });
  it('qayta urinish kechikishi o‘sadi va 1 soatdan oshmaydi; kunlik kalit Toshkent vaqtida', () => {
    expect([1, 2, 3, 10].map(backoffSeconds)).toEqual([30, 60, 120, 3600]);
    expect(today(Date.UTC(2026, 11, 17, 19, 30))).toBe('2026-12-18');
    expect(today(Date.UTC(2026, 11, 17, 18, 30))).toBe('2026-12-17');
  });
  it('migratsiyada asosiy jadvallar va noyoblik qoidalari bor', () => {
    const sql = read('db/migrations/0001_core.sql');
    for (const t of [
      'users',
      'external_identities',
      'roles',
      'groups',
      'enrollments',
      'lessons',
      'attempts',
      'progress',
      'point_events',
      'audit_log',
      'sessions',
      'jobs',
      'files',
    ])
      expect(sql).toMatch(new RegExp('create table ' + t + ' \\('));
    expect(sql).toContain('unique (user_id, course_id)');
    expect(sql).toContain('unique (user_id, lesson_id)');
    expect(sql).toContain('unique (user_id, kind, target)');
    expect(sql).toContain('unique (provider, subject)');
  });
});
