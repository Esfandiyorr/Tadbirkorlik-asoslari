import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { Actor } from '../lib/types';
import type { CheckId, SystemView } from '../lib/admin/system';

/* 🩺 10-8: «Tizim holati» — haqiqiy o'lchov, bitta xizmat yiqilsa qolganlari ko'rinadi, xato matni yozilmaydi. */
const backup = vi.hoisted(() => ({ view: null as unknown, wait: 0 }));
vi.mock('../lib/server/backup', async (real) => ({
  ...(await real<object>()),
  backupView: async () => {
    if (backup.wait) await new Promise((r) => setTimeout(r, backup.wait));
    if (backup.view instanceof Error) throw backup.view;
    return backup.view;
  },
}));
import { systemAct, systemCheck, systemView } from '../lib/server/admin/system';
import { errorKind, errorPlace, readErrors, recordError } from '../lib/server/error-log';
import { failure } from '../lib/server/http';
import { ApiError } from '../lib/server/auth';
import { forceDbStatus } from '../lib/server/db-health';
import { MemoryRepository, repository } from '../lib/server/repository';
import { resetSiteMemory, siteGet, siteUpdate } from '../lib/server/site-content';
import { staffActivity } from '../lib/server/staff-activity';
import { tasksAct, tasksView } from '../lib/server/admin/tasks';
import { countOf, tileValue } from '../lib/admin/tasks';

beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
const NOW = Date.UTC(2026, 11, 22, 7);
const HOUR = 3600_000;
const who = (id: string, role = 'student') =>
  ({ id, uid: id, role, name: id, classId: '', learnerType: 'university' }) as unknown as Actor;
const admin = who('demo-admin', 'admin');
beforeEach(() => {
  resetSiteMemory();
  forceDbStatus(null);
  backup.view = null;
  backup.wait = 0;
  // xotiradagi ombor: demo faylga (.studyquest-demo) sinov odamlari yozilmasin
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(
    new MemoryRepository(),
  );
});
afterEach(() => {
  process.env.STUDYQUEST_DEMO = 'true';
  delete process.env.UNISTAY_MODULES;
  forceDbStatus(null);
  vi.restoreAllMocks();
});
const of = (v: SystemView, id: CheckId) => v.checks.find((x) => x.id === id)!;

it('faqat administrator ko‘radi', async () => {
  for (const a of [who('ustoz', 'teacher'), who('ali')]) {
    await expect(systemView(a, NOW)).rejects.toMatchObject({ status: 403 });
    await expect(systemCheck(a, 'server', NOW)).rejects.toMatchObject({ status: 403 });
    await expect(systemAct(a, { op: 'restore', ok: true }, NOW)).rejects.toMatchObject({
      status: 403,
    });
  }
  await expect(systemCheck(admin, 'yoq', NOW)).rejects.toMatchObject({ status: 404 });
});

it('kuzatuv bo‘lmagan joyda son o‘ylab topilmaydi', async () => {
  const v = await systemView(admin, NOW);
  expect(of(v, 'server').state).toBe('ok');
  expect(of(v, 'database').state).toBe('ok');
  // demo: zaxira yo'q, tiklash sinovi va antivirus qayd etilmagan — «ishlayapti» ham, 0 ham emas
  for (const id of ['backup', 'restore', 'scan', 'push'] as const) {
    expect(of(v, id).state, id).toBe('none');
    expect(of(v, id).facts, id).toBeUndefined();
  }
  expect(of(v, 'errors')).toMatchObject({ state: 'ok', label: 'Xato yo‘q' });
  expect(v.errors).toEqual([]);
  // mustaqil rejimga xos tekshiruvlar bu yerda chiqmaydi
  expect(v.checks.map((x) => x.id)).not.toContain('worker');
});

it('bitta xizmat yiqilsa yoki osilib qolsa qolganlari ko‘rinadi', async () => {
  forceDbStatus('down');
  const repo = await repository();
  repo.get = () => new Promise<never>(() => {}); // javob bermaydi
  const v = await systemView(admin, NOW, 60);
  expect(of(v, 'database')).toMatchObject({ state: 'down' });
  expect(of(v, 'database').fix).toBeTruthy();
  expect(of(v, 'accounts')).toMatchObject({ state: 'unknown' });
  expect(of(v, 'server').state).toBe('ok');
  expect(of(v, 'files').state).toBe('none');
  // kvota tugagani alohida tushuntiriladi
  repo.get = () =>
    Promise.reject(Object.assign(new Error('RESOURCE_EXHAUSTED: Quota exceeded'), { code: 8 }));
  const q = await systemCheck(admin, 'accounts', NOW);
  expect(q.state).toBe('down');
  expect(q.text).toContain('chegarasi tugagan');
});

it('zaxira: vaqti va hajmi haqiqiy, eskirgani va qismani aytiladi', async () => {
  delete process.env.STUDYQUEST_DEMO;
  const run = async (view: unknown) => {
    backup.view = view;
    return systemCheck(admin, 'backup', NOW);
  };
  const set = { config: { blob: true, key: true }, error: '', backups: [] as unknown[] };
  const full = (h: number) => ({ at: NOW - h * HOUR, size: 5_242_880, complete: true });
  expect(await run({ ...set, config: { blob: false, key: false } })).toMatchObject({
    state: 'warn',
    label: 'Sozlanmagan',
  });
  expect(await run({ ...set, lastFull: null })).toMatchObject({ state: 'down' });
  const good = await run({ ...set, backups: [full(5)], lastFull: full(5) });
  expect(good.state).toBe('ok');
  expect(good.facts).toEqual([
    { label: 'Oxirgi muvaffaqiyatli zaxira', at: NOW - 5 * HOUR },
    { label: 'Hajmi', size: 5_242_880 },
  ]);
  expect(await run({ ...set, backups: [full(40)], lastFull: full(40) })).toMatchObject({
    state: 'warn',
    text: 'Oxirgi to‘liq zaxira 40 soat oldin olingan.',
  });
  const partial = { at: NOW - HOUR, size: 10, complete: false };
  expect((await run({ ...set, backups: [partial, full(20)], lastFull: full(20) })).text).toContain(
    'qisman',
  );
  expect((await run({ ...set, error: 'xato', lastFull: null })).state).toBe('unknown');
  expect((await run(new Error('maxfiy-kalit'))).state).toBe('unknown');
  expect(JSON.stringify(await run(new Error('maxfiy-kalit')))).not.toContain('maxfiy');
});

it('tiklash sinovi faqat qayd etilganda ko‘rinadi, jurnalga yoziladi', async () => {
  await systemAct(admin, { op: 'restore', ok: true }, NOW);
  expect(await systemCheck(admin, 'restore', NOW + HOUR)).toMatchObject({
    state: 'ok',
    facts: [{ label: 'Sinov vaqti', at: NOW }],
  });
  expect((await systemCheck(admin, 'restore', NOW + 100 * 24 * HOUR)).state).toBe('warn');
  await systemAct(admin, { op: 'restore', ok: false }, NOW + HOUR);
  expect((await systemCheck(admin, 'restore', NOW + HOUR)).state).toBe('down');
  expect(JSON.stringify(await staffActivity(admin))).toContain('system:restore');
});

it('xato jurnali: manzil va tur, shaxsiy ma’lumot va matn yo‘q, 7 kundan keyin yo‘qoladi', async () => {
  const req = (url: string, method = 'GET') =>
    new NextRequest('https://unistay.test' + url, { method });
  expect(errorPlace(req('/api/files/AbC123xyz789?view=me&token=sir'))).toBe('GET /api/files/…?me');
  expect(errorPlace(req('/api/platform?view=../../x'))).toBe('GET /api/platform');
  expect(errorKind(Object.assign(new TypeError('ali@example.uz topilmadi'), { code: 'X1' }))).toBe(
    'TypeError X1',
  );
  expect(errorKind(Object.assign(new Error('x'), { code: 'parol: 123 456' }))).toBe('Error');
  const bad = new TypeError('Ali Valiyev paroli 12345');
  await recordError(bad, req('/api/platform?view=news'), NOW);
  await recordError(bad, req('/api/platform?view=news'), NOW + HOUR);
  await recordError(new Error('boshqa'), req('/api/exam', 'POST'), NOW + 2 * HOUR);
  expect(await readErrors(NOW + 3 * HOUR)).toEqual([
    { where: 'POST /api/exam', kind: 'Error', n: 1, last: NOW + 2 * HOUR },
    { where: 'GET /api/platform?news', kind: 'TypeError', n: 2, last: NOW + HOUR },
  ]);
  expect(JSON.stringify(await siteGet('errorLog'))).not.toMatch(/Ali|12345/);
  expect(await systemCheck(admin, 'errors', NOW + 3 * HOUR)).toMatchObject({
    state: 'warn',
    label: '3 ta xato',
  });
  expect(await readErrors(NOW + 9 * 24 * HOUR)).toEqual([]);
  // yangi kundagi birinchi yozuv eski kunlarni o'chiradi
  await recordError(bad, req('/api/exam'), NOW + 9 * 24 * HOUR);
  expect(Object.keys((await siteGet<object>('errorLog'))!)).toEqual(['2026-12-31']);
});

it('failure(): kutilgan javoblar yozilmaydi, kutilmagan xato yoziladi', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const req = new NextRequest('https://unistay.test/api/services', { method: 'POST' });
  expect(failure(new ApiError(403, 'Ruxsat yo‘q'), req).status).toBe(403);
  await new Promise((r) => setTimeout(r, 20));
  expect(await readErrors()).toEqual([]);
  expect(failure(new RangeError('ichki'), req).status).toBe(500);
  await vi.waitFor(async () =>
    expect(await readErrors()).toMatchObject([
      { where: 'POST /api/services', kind: 'RangeError', n: 1 },
    ]),
  );
});

it('muammo «Bugungi ishlar»da chiqadi; xato «Bajarildi» qilinsa — yangisi kelganda qayta ochiladi', async () => {
  const errors = async (now: number) => {
    const v = await tasksView(admin, now);
    return {
      v,
      n: countOf(v.tasks, 'errors', now),
      t: v.tasks.filter((x) => x.section === 'system'),
    };
  };
  expect((await errors(NOW)).n).toBe(0);
  await recordError(new Error('a'), undefined, NOW - HOUR);
  const one = await errors(NOW);
  expect(one.n).toBe(1);
  expect(tileValue(one.v.tasks, 'errors', one.v.failed, NOW)).toEqual({ n: 1, partial: false });
  expect(one.t[0]).toMatchObject({ key: 'y:errors', href: '#ishlar/tizim', closable: true });
  await tasksAct(admin, { op: 'done', items: [{ key: 'y:errors', v: one.t[0].v }] }, NOW);
  expect((await errors(NOW + 1)).n).toBe(0);
  await recordError(new Error('b'), undefined, NOW + HOUR);
  expect((await errors(NOW + 2 * HOUR)).n).toBe(1);
  // xizmat ishlamasa — shoshilinch
  forceDbStatus('down');
  expect((await errors(NOW)).t.find((x) => x.key === 'y:database')?.urgent).toBeTruthy();
  // o'qituvchiga bu ish chiqmaydi
  expect(
    (await tasksView(who('ustoz', 'teacher'), NOW)).tasks.filter((x) => x.section === 'system'),
  ).toEqual([]);
  await siteUpdate({ errorLog: null });
});
