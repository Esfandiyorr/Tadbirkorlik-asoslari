import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { gzipSync } from 'node:zlib';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { ApiError } from '@/lib/server/auth';
import { closePool, query } from '@/lib/server/unistay/db';
import { LocalFileStore } from '@/lib/server/unistay/files';
import {
  applyBatch,
  computePlan,
  decide,
  dryRun,
  importView,
  myLegacy,
  rollbackBatch,
  stageFile,
  type Plan,
} from '@/lib/server/unistay/legacy-import';
import { beginSetup, enableMfa } from '@/lib/server/unistay/mfa';
import { hashPassword } from '@/lib/server/unistay/password';
import {
  SESSION_COOKIE,
  login,
  markSessionMfa,
  resetLoginLimits,
  sessionActor,
  type SessionActor,
} from '@/lib/server/unistay/sessions';
import { base32Decode, totp } from '@/lib/server/unistay/totp';
import { standaloneApiAllowed } from '@/lib/unistay/modules';
import { GET, POST, PUT } from '@/app/api/legacy-import/route';
import { generateKeys, openStream, privateKeyFrom } from '../scripts/unistay-backup.mjs';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { openOriginal, sealedOriginal } from '../scripts/unistay-import-open.mjs';
import { sampleExport } from '../scripts/unistay-legacy-sample.mjs';

/* 🗂 05-topshiriq qabul sinovi: eski akkaunt va ballarni import qilish (PostgreSQL). Ma'lumotlar SUN'IY
   (scripts/unistay-legacy-sample.mjs). Tekshiriladi: bir faylni ikki marta yuklash, uzilishdan keyin davom etish,
   aynan shu partiyani bekor qilish, ismdoshlar aralashmasligi, guruh kesimida hisob/ball/fayl nazorat summasi,
   umumiy ball yo'q bo'lsa nol yozilmasligi, parollar ko'chirilmasligi, keyingi natijalar saqlanishi, ruxsatlar.
   BAZA TOZALANADI — faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_BACKUP_PUBLIC_KEY',
  'UNISTAY_FILES_DIR',
  'UNISTAY_MODULES',
  'UNISTAY_IMPORT_MAX_MB',
];
const saved: Record<string, string | undefined> = {};
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');
const URL_ = 'https://example.test/api/legacy-import';

const sample = sampleExport({ students: 40, seed: 7 });
const truth = sample.truth;
const fileBytes = (file: unknown) => gzipSync(Buffer.from(JSON.stringify(file)));
const bytes = fileBytes(sample.file);

const req = (
  token: string,
  init: {
    method?: string;
    body?: unknown;
    raw?: Buffer;
    headers?: Record<string, string>;
    q?: string;
  } = {},
) =>
  new NextRequest(URL_ + (init.q || ''), {
    method: init.method || 'GET',
    headers: {
      cookie: SESSION_COOKIE + '=' + token,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(init.raw ? { 'content-type': 'application/octet-stream' } : {}),
      ...(init.headers || {}),
    },
    body: init.raw ? new Uint8Array(init.raw) : init.body ? JSON.stringify(init.body) : undefined,
  });
async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
async function user(
  loginName: string,
  role: string,
  extra: { group?: string; email?: string; password?: boolean } = {},
) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const learner = role === 'student' && extra.group ? 'university' : 'independent';
  const data = {
    id,
    name: 'Sinov ' + role,
    role,
    classId: extra.group || '',
    learnerType: learner,
  };
  await query(
    `insert into users (id, login, display_name, role, group_id, learner_type, password_hash, email,
       email_verified_at, data)
     values ($1, $2, $3, $4, $5, $6, $7, $8, case when $8::text is null then null else now() end, $9)`,
    [
      id,
      loginName,
      data.name,
      role,
      extra.group || null,
      learner,
      extra.password === false ? null : await hashPassword(PASSWORD),
      extra.email || null,
      JSON.stringify(data),
    ],
  );
  return id;
}
async function signIn(loginName: string) {
  const s = await login(loginName, PASSWORD, '198.51.100.9', 'Firefox · Linux');
  return { token: s.token, actor: s.mfa ? null : await sessionActor(req(s.token)) };
}
async function withMfa(loginName: string) {
  const s = await signIn(loginName);
  const setup = await beginSetup(s.actor!.id, loginName);
  const secret = base32Decode(setup.secret);
  await enableMfa(s.actor!.id, totp(secret));
  await markSessionMfa(s.actor!.sessionId);
  return { token: s.token, actor: await sessionActor(req(s.token)), secret };
}
async function failure(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (x) => x,
  );
  expect(e).toBeInstanceOf(ApiError);
  return e as ApiError & { code?: string };
}
const count = async (sql: string, values: unknown[] = []) =>
  Number((await query<{ n: string }>(sql, values))[0].n);
const audits = (action: string) =>
  query<{ actor_id: string; target: string; meta: Record<string, unknown> }>(
    'select actor_id, target, meta from audit_log where action = $1 order by id',
    [action],
  );

describe.skipIf(!APP_URL || !OWNER_URL)(
  '05: eski akkaunt va ballarni import qilish (PostgreSQL)',
  () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'unistay-import-'));
    const keys = generateKeys();
    let admin: { token: string; actor: SessionActor; secret: Buffer };
    let teacher: { token: string; actor: SessionActor | null };
    let googleUser = '';
    let batch = 0;
    let plan: Plan;
    /** 2FA kodi: har tekshiruv uchun yangi (oxirgi ishlatilgan qadam qayta ishlatilmaydi) */
    const code = async () => {
      await query('update user_mfa set last_step = 0 where user_id = $1', [admin.actor.id]);
      return totp(admin.secret);
    };
    const auth = async () => ({ password: PASSWORD, code: await code() });
    const api = async (
      method: 'GET' | 'POST' | 'PUT',
      init: Parameters<typeof req>[1] = {},
      token = admin.token,
    ) => {
      const r = req(token, { ...init, method });
      const res = await (method === 'GET' ? GET(r) : method === 'PUT' ? PUT(r) : POST(r));
      return { status: res.status, body: (await res.json()) as Record<string, any> };
    };
    /** brauzer kabi: bo'laklab yuborish, keyin «finish» */
    const upload = async (data: Buffer, part = 5000) => {
      const uploadId = crypto.randomUUID();
      let n = 0;
      for (let off = 0; off < data.length; off += part, n++) {
        const r = await api('PUT', {
          raw: data.subarray(off, off + part),
          headers: { 'x-upload-id': uploadId, 'x-upload-part': String(n) },
        });
        expect(r.status).toBe(200);
      }
      return api('POST', {
        body: {
          action: 'finish',
          uploadId,
          parts: n,
          sha256: crypto.createHash('sha256').update(data).digest('hex'),
        },
      });
    };
    const userOf = async (actor: string) =>
      (
        await query<{ user_id: string }>('select user_id from legacy_accounts where actor = $1', [
          actor,
        ])
      )[0]?.user_id;

    beforeAll(async () => {
      for (const k of ENV) saved[k] = process.env[k];
      process.env.UNISTAY_BACKEND = 'postgres';
      process.env.DATABASE_URL = APP_URL;
      process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
      process.env.UNISTAY_BACKUP_PUBLIC_KEY = keys.publicKey;
      process.env.UNISTAY_FILES_DIR = path.join(root, 'files');
      delete process.env.STUDYQUEST_DEMO;
      delete process.env.UNISTAY_MODULES;
      delete process.env.UNISTAY_IMPORT_MAX_MB;
      await closePool();
      await owner(async (c) => {
        const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
        for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
        await migrate(c);
      });
      resetLoginLimits();
      await user('sinov.admin', 'admin');
      await user('sinov.ustoz', 'teacher');
      admin = await withMfa('sinov.admin');
      teacher = await signIn('sinov.ustoz');
      // yangi tizimda allaqachon bor talaba: reyestrdagi Student ID si va tasdiqlangan pochtasi bilan
      googleUser = await user(truth.google.studentId, 'student', {
        group: 'SINOV-102',
        email: truth.google.email,
      });
    });
    afterAll(async () => {
      await closePool();
      fs.rmSync(root, { recursive: true, force: true });
      for (const k of ENV)
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
    });

    it('modul sukut bo‘yicha o‘chiq; faqat 2FA li administrator; o‘qituvchi kira olmaydi', async () => {
      expect(standaloneApiAllowed('/api/legacy-import')).toBe(false);
      process.env.UNISTAY_MODULES = '+legacy-import';
      expect(standaloneApiAllowed('/api/legacy-import')).toBe(true);
      delete process.env.UNISTAY_MODULES;
      expect((await failure(importView(teacher.actor!))).status).toBe(403);
      expect((await api('GET', {}, teacher.token)).status).toBe(403);
      expect(
        (
          await api(
            'POST',
            { body: { action: 'registry', csv: 'student_id,full_name\nst1,A B' } },
            teacher.token,
          )
        ).status,
      ).toBe(403);
      await user('sinov.admin2', 'admin');
      const noMfa = await signIn('sinov.admin2');
      expect((await failure(importView(noMfa.actor!))).code).toBe('MFA_REQUIRED');
      const v = (await api('GET')).body;
      expect(v.settings).toMatchObject({ keyConfigured: true, keyId: keys.keyId, maxMb: 100 });
      expect(v.batches).toEqual([]);
    });

    it('kalit sozlanmagan bo‘lsa asl fayl saqlanmaydi; buzuq fayl qabul qilinmaydi', async () => {
      delete process.env.UNISTAY_BACKUP_PUBLIC_KEY;
      expect((await failure(stageFile(admin.actor, bytes))).code).toBe('IMPORT_KEY');
      process.env.UNISTAY_BACKUP_PUBLIC_KEY = keys.publicKey;
      expect((await failure(stageFile(admin.actor, Buffer.from('{"version":2}')))).code).toBe(
        'IMPORT_FORMAT',
      );
      expect(await count('select count(*) as n from import_batches')).toBe(0);
    });

    it('bo‘laklab yuklash: har manba alohida oraliq jadvalda, asl fayl faqat shifrlangan', async () => {
      const r = await upload(bytes);
      expect(r.status).toBe(200);
      expect(r.body.duplicate).toBe(false);
      batch = r.body.batch;
      expect(await count('select count(*) as n from import_uploads')).toBe(0);
      expect(
        await count(
          `select count(*) as n from import_rtdb where batch_id = $1 and section = 'students'`,
          [batch],
        ),
      ).toBe(truth.students);
      expect(
        await count(
          `select count(*) as n from import_rtdb where batch_id = $1 and record ? 'pwSalt'`,
          [batch],
        ),
      ).toBe(0);
      expect(
        await count(
          `select count(*) as n from import_fs_docs where batch_id = $1 and collection = 'lessons'`,
          [batch],
        ),
      ).toBe(0);
      expect(
        await count('select count(*) as n from import_files where batch_id = $1', [batch]),
      ).toBe(truth.receipts);
      // asl fayl: ochiq matn yo'q, egasining yopiq kaliti bilan aynan o'sha baytlar
      const parts = await query<{ data: Buffer }>(
        'select data from import_originals where batch_id = $1 order by part',
        [batch],
      );
      const sealed = Buffer.concat(parts.map((p) => p.data));
      expect(sealed.subarray(0, 4).toString()).toBe('USB2');
      expect(sealed.includes(bytes.subarray(0, 32))).toBe(false);
      const out: Buffer[] = [];
      for await (const c of Readable.from([sealed]).pipe(
        openStream(privateKeyFrom(keys.privateKey)),
      ))
        out.push(c as Buffer);
      expect(Buffer.concat(out).equals(bytes)).toBe(true);
      // egasining oflayn yo'li: serverdan shifrlangan faylni olish → yopiq kalit bilan ochish
      const sealedFile = path.join(root, 'asl.usb2');
      fs.writeFileSync(sealedFile, await owner((c) => sealedOriginal(c, batch)));
      const opened = await openOriginal(
        sealedFile,
        String(keys.privateKey),
        path.join(root, 'asl.json.gz'),
      );
      expect(opened.size).toBe(bytes.length);
      expect(fs.readFileSync(path.join(root, 'asl.json.gz')).equals(bytes)).toBe(true);
      await expect(
        openOriginal(
          sealedFile,
          String(generateKeys().privateKey),
          path.join(root, 'boshqa.json.gz'),
        ),
      ).rejects.toThrow(/boshqa kalit/);
      const v = (await api('GET', { q: '?batch=' + batch })).body.batch;
      expect(v.sources.rtdb.students.rows).toBe(truth.students);
      expect(v.sources.skipped.collections).toEqual(['lessons']);
      expect(v.counts.all).toBe(truth.students + 1);
    });

    it('bir faylni ikki marta yuklash yangi partiya ochmaydi', async () => {
      const again = await upload(bytes, 3000);
      expect(again.body).toEqual({ batch, duplicate: true });
      expect(await count('select count(*) as n from import_batches')).toBe(1);
      expect((await audits('import.duplicate_upload')).length).toBe(1);
    });

    it('reyestr: ismdoshlar nizo, boshqa guruhdagi ismdosh — nomzod, pochta bilan bog‘lanadi', async () => {
      const r = await api('POST', { body: { action: 'registry', csv: sample.registryCsv } });
      expect(r.status).toBe(200);
      expect(r.body.errors).toEqual([]);
      const rows = new Map(
        ((await api('GET', { q: '?batch=' + batch })).body.batch.rows as any[]).map((x) => [
          x.actor,
          x,
        ]),
      );
      for (const t of truth.namesakes) {
        const m = rows.get(t.actor);
        expect(m.outcome).toBe('conflict');
        expect(m.reasons).toContain('namesake');
        expect(m.candidates).toHaveLength(2);
      }
      expect(rows.get(truth.otherGroupNamesake.actor)).toMatchObject({
        outcome: 'candidate',
        targetStudentId: truth.otherGroupNamesake.studentId,
      });
      expect(rows.get(truth.google.actor)).toMatchObject({
        outcome: 'linked',
        evidence: 'email',
        targetUser: googleUser,
      });
      expect(rows.get(truth.blocked[0].actor).reasons).toContain('blocked');
      expect(rows.get(truth.pending[0].actor).reasons).toContain('unconfirmed');
      expect(rows.get(truth.emptyTotal[0].actor)).toMatchObject({ total: null, check: 'missing' });
      expect(rows.get(truth.emptyTotal[0].actor).reasons).toContain('missing_total');
      expect(rows.get(truth.mismatch[0].actor).reasons).toContain('total_mismatch');
      expect(rows.get(truth.notInRegistry[0].actor).outcome).toBe('new');
      for (const x of truth.regular) expect(rows.get(x.actor).outcome).toBe('candidate');
    });

    it('administrator qarorlari: tekshiruvlar va audit', async () => {
      const [a, b] = truth.namesakes;
      // ismdoshni nomzod bo'lmagan begona Student ID ga ham bog'lash mumkin emas (yo'q bo'lsa)
      expect(
        (
          await failure(
            decide(admin.actor, batch, { actor: a.actor, decision: 'link', studentId: 'st99999' }),
          )
        ).status,
      ).toBe(404);
      await decide(admin.actor, batch, {
        actor: a.actor,
        decision: 'link',
        studentId: a.studentId,
      });
      await decide(admin.actor, batch, {
        actor: b.actor,
        decision: 'link',
        studentId: b.studentId,
      });
      await decide(admin.actor, batch, { actor: truth.emptyTotal[0].actor, decision: 'link' });
      await decide(admin.actor, batch, { actor: truth.mismatch[0].actor, decision: 'link' });
      await decide(admin.actor, batch, { actor: truth.blocked[0].actor, decision: 'skip' });
      // yangi hisob: reyestrdagi Student ID yoki band login bilan — yo'q
      expect(
        (
          await failure(
            decide(admin.actor, batch, {
              actor: truth.notInRegistry[0].actor,
              decision: 'create',
              login: truth.regular[0].studentId,
            }),
          )
        ).status,
      ).toBe(409);
      expect(
        (
          await failure(
            decide(admin.actor, batch, {
              actor: truth.notInRegistry[0].actor,
              decision: 'create',
              login: 'sinov.ustoz',
            }),
          )
        ).status,
      ).toBe(409);
      await decide(admin.actor, batch, {
        actor: truth.notInRegistry[0].actor,
        decision: 'create',
        login: 'notanish.sinov',
      });
      await decide(admin.actor, batch, {
        actor: truth.independent.actor,
        decision: 'create',
        login: 'mustaqil.sinov',
      });
      const r = await api('POST', {
        body: {
          action: 'decide',
          batch,
          actor: truth.googleOnly.actor,
          decision: 'create',
          login: truth.googleOnly.email,
        },
      });
      expect(r.status).toBe(200);
      const bulk = await api('POST', { body: { action: 'confirm', batch, group: null } });
      expect(bulk.body.count).toBe(truth.regular.length + 1);
      expect((await audits('import.decision')).length).toBe(8);
      expect((await audits('import.bulk_confirm'))[0].meta).toEqual({
        count: truth.regular.length + 1,
      });
    });

    it('yozuvsiz sinov: eski / yangi / takroriy / nizoli / yakuniy; bazaga hech narsa yozilmaydi', async () => {
      const users = await count('select count(*) as n from users');
      const r = await api('POST', { body: { action: 'plan', batch } });
      expect(r.status).toBe(200);
      plan = r.body as Plan;
      const link = truth.regular.length + 1 + 1 + 2 + 2; // oddiy + boshqa guruh ismdoshi + Google + ismdoshlar + 2 nizo
      expect(plan.summary).toEqual({
        old: truth.students + 1,
        link,
        create: 3,
        duplicate: 0,
        pending: 1,
        skip: 1,
        applied: 0,
        final: link + 3,
      });
      const pending = plan.rows.find((x) => x.action === 'pending')!;
      expect(pending.actor).toBe(truth.pending[0].actor);
      expect(pending.why).toEqual(['unconfirmed']);
      // guruh kesimi: hisoblar soni yoziladiganlar soniga teng
      expect(plan.groups.reduce((k, g) => k + g.accounts, 0)).toBe(link + 3);
      expect(plan.groups.map((g) => g.group).sort()).toEqual([
        '',
        'SINOV-101',
        'SINOV-102',
        'SINOV-103',
      ]);
      expect(plan.groups.reduce((k, g) => k + g.files, 0)).toBe(truth.receipts);
      expect(await count('select count(*) as n from users')).toBe(users);
      expect(await count('select count(*) as n from legacy_accounts')).toBe(0);
      expect(await count('select count(*) as n from legacy_scores')).toBe(0);
      // reja izi o'zgarmas: qayta hisoblansa ham bir xil
      expect((await computePlan(batch)).sha).toBe(plan.sha);
    });

    it('tasdiq: parol va 2FA qayta so‘raladi, reja o‘zgarsa qabul qilinmaydi', async () => {
      resetLoginLimits();
      const bad = await api('POST', {
        body: {
          action: 'apply',
          batch,
          planSha: plan.sha,
          password: 'noto‘g‘ri-parol',
          code: await code(),
        },
      });
      expect(bad.status).toBe(400);
      const badMfa = await api('POST', {
        body: { action: 'apply', batch, planSha: plan.sha, password: PASSWORD, code: '000000' },
      });
      expect(badMfa.body.code).toBe('MFA_CODE');
      expect((await audits('import.apply_denied')).map((x) => x.meta.reason)).toEqual([
        'password',
        'mfa',
      ]);
      const stale = await api('POST', {
        body: { action: 'apply', batch, planSha: '0'.repeat(64), ...(await auth()) },
      });
      expect(stale).toMatchObject({ status: 409, body: { code: 'PLAN_CHANGED' } });
      expect(await count('select count(*) as n from legacy_accounts')).toBe(0);
      resetLoginLimits();
    });

    it('uzilish: 20 ta yozilgach to‘xtaydi, keyin aynan qolganidan davom etadi', async () => {
      const e = await failure(
        applyBatch(
          admin.actor,
          batch,
          { planSha: plan.sha, ...(await auth()) },
          { stopAfterChunks: 1 },
        ),
      );
      expect(e.code).toBe('IMPORT_INTERRUPTED');
      expect(await count('select count(*) as n from legacy_accounts')).toBe(20);
      const v = (await api('GET', { q: '?batch=' + batch })).body.batch;
      expect(v.status).toBe('applying');
      expect(v.approvedSha).toBe(plan.sha);
      expect(v.error).toMatch(/uzildi/);
      // yozish davomida qaror va sinov yopiq
      expect((await failure(dryRun(admin.actor, batch))).status).toBe(409);
      expect(
        (
          await failure(
            decide(admin.actor, batch, { actor: truth.pending[0].actor, decision: 'skip' }),
          )
        ).status,
      ).toBe(409);
      const r = await api('POST', {
        body: { action: 'apply', batch, planSha: plan.sha, ...(await auth()) },
      });
      expect(r.status).toBe(200);
      expect(r.body.status).toBe('applied');
      expect(r.body.stats.accounts).toBe(plan.summary.final - 20);
      expect(r.body.stats.skipped).toBe(0);
      expect(await count('select count(*) as n from legacy_accounts')).toBe(plan.summary.final);
      expect((await audits('import.resumed')).length).toBe(1);
      // takror yozish yo'q: har eski hisob bitta, har ball qatori bitta
      expect(await count('select count(distinct actor) as n from legacy_accounts')).toBe(
        plan.summary.final,
      );
      expect(
        await count(
          `select count(*) as n from (select user_id, kind, course_id, topic, attempt, source, source_id, rule
           from legacy_scores group by 1,2,3,4,5,6,7,8 having count(*) > 1) x`,
        ),
      ).toBe(0);
    });

    it('guruh kesimida: hisoblar soni, ball va fayl nazorat summasi mos', async () => {
      const v = (await api('GET', { q: '?batch=' + batch })).body.batch;
      expect(v.report.ok).toBe(true);
      expect(v.report.groups.map((g: { group: string }) => g.group)).toEqual([
        '',
        'SINOV-101',
        'SINOV-102',
        'SINOV-103',
      ]);
      for (const g of v.report.groups) {
        expect(g.actual).toEqual(g.expected);
        const planned = plan.groups.find((x) => x.group === g.group)!;
        expect(g.expected.accounts).toBe(planned.accounts);
        expect(g.expected.points).toBe(planned.points);
        expect(g.expected.filesSha).toBe(planned.filesSha);
      }
      // mustaqil va faqat Google hisoblarida umumiy ball solishtirilmaydi (none)
      expect(v.report.totals).toEqual({
        match: plan.summary.final - 2 - 2,
        mismatch: 1,
        missing: 1,
      });
      // fayllar diskda, SHA-256 bazadagisi bilan bir xil
      const files = await query<{ id: string; sha256: string }>(
        `select id, sha256 from files where purpose = 'legacy-receipt'`,
      );
      expect(files).toHaveLength(truth.receipts);
      const store = new LocalFileStore();
      for (const f of files) expect((await store.get(f.id))?.meta.sha256).toBe(f.sha256);
      // jurnal faqat qo'shiladi
      await expect(query('delete from import_writes')).rejects.toThrow();
    });

    it('ismdoshlar aralashmaydi; umumiy ball yo‘q — null; parollar ko‘chirilmaydi', async () => {
      const [a, b] = truth.namesakes;
      const [ua, ub] = [await userOf(a.actor), await userOf(b.actor)];
      expect(ua).not.toBe(ub);
      const logins = await query<{ id: string; login: string }>(
        'select id, login from users where id = any($1)',
        [[ua, ub]],
      );
      expect(new Map(logins.map((x) => [x.id, x.login]))).toEqual(
        new Map([
          [ua, a.studentId],
          [ub, b.studentId],
        ]),
      );
      const other = await userOf(truth.otherGroupNamesake.actor);
      expect(
        (await query<{ login: string }>('select login from users where id = $1', [other]))[0].login,
      ).toBe(truth.otherGroupNamesake.studentId);
      const [empty] = await query<{
        total: string | null;
        total_check: string;
        components: string;
      }>('select total, total_check, components from legacy_accounts where actor = $1', [
        truth.emptyTotal[0].actor,
      ]);
      expect(empty.total).toBeNull();
      expect(empty.total_check).toBe('missing');
      expect(Number(empty.components)).toBeGreaterThan(0);
      // import yaratgan hisoblarning hech birida parol yo'q (kirish — taklif havolasi yoki tasdiqlangan pochta)
      expect(
        await count(
          `select count(*) as n from users u join import_writes w on w.ref = u.id and w.kind = 'user'
          where u.password_hash is not null`,
        ),
      ).toBe(0);
      expect(await count(`select count(*) as n from import_writes where kind = 'user'`)).toBe(
        plan.summary.final - 1,
      );
      const [solo] = await query<{
        email: string | null;
        email_verified_at: Date | null;
        role: string;
      }>('select email, email_verified_at, role from users where login = $1', [
        truth.googleOnly.email,
      ]);
      expect(solo).toMatchObject({ email: truth.googleOnly.email, role: 'independent' });
      expect(solo.email_verified_at).not.toBeNull();
      // bloklangan (o'tkazib yuborilgan) va tasdiqlanmagan (hal qilinmagan) yozilmagan
      expect(await userOf(truth.blocked[0].actor)).toBeUndefined();
      expect(await userOf(truth.pending[0].actor)).toBeUndefined();
    });

    it('talaba eski tarixini yangi natijadan alohida ko‘radi: 850 + 120 = 970 qoidasi', async () => {
      const old = (
        await query<{ n: string }>(
          `select coalesce(sum(value), 0) as n from legacy_scores where user_id = $1 and kind = 'xp'`,
          [googleUser],
        )
      )[0].n;
      // yangi tizimda: bitta mavjud topshiriq (eski bilan bir xil, qayta sanalmaydi) va bitta yangi (120 XP)
      await query(
        `insert into point_events (id, user_id, course_id, kind, target, points) values
         ('pe_sinov_1', $1, 'tad-asoslari', 'lesson', 'm1', 10),
         ('pe_sinov_2', $1, 'tad-asoslari', 'quiz', 'yangi-test', 120)`,
        [googleUser],
      );
      resetLoginLimits();
      const s = await signIn(truth.google.studentId);
      const r = await api('GET', { q: '?mine=1' }, s.token);
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({ imported: true, group: 'SINOV-102', totalCheck: 'match' });
      expect(r.body.academic.length).toBeGreaterThan(0);
      expect(r.body.xp).toEqual({
        old: Number(old),
        new: 130,
        final: Number(old) + 120,
        overlap: 1,
        reason: 'ok',
      });
      // boshqa talabaning tarixi ko'rinmaydi; import qilinmagan hisob — bo'sh
      expect(await myLegacy(teacher.actor!)).toEqual({ imported: false });
    });

    it('o‘zgargan eksport: o‘zgarmaganlar takroriy, o‘zgargani nizo', async () => {
      const file = structuredClone(sample.file);
      file.redacted = { ...file.redacted, note: 'qayta eksport' };
      const changed = truth.regular[2].actor.replace(/^legacy_/, '');
      file.rtdb.students[changed].topics.m1.p = 1;
      const r = await upload(fileBytes(file));
      expect(r.body.duplicate).toBe(false);
      const second = r.body.batch;
      const p2 = await dryRun(admin.actor, second);
      expect(p2.summary.duplicate).toBe(plan.summary.final - 1);
      const row = p2.rows.find((x) => x.actor === truth.regular[2].actor)!;
      expect(row.action).toBe('pending');
      expect(row.why).toContain('changed_since_import');
      expect(
        (
          await failure(
            decide(admin.actor, second, { actor: truth.regular[2].actor, decision: 'link' }),
          )
        ).status,
      ).toBe(409);
    });

    it('bekor qilish: aynan shu partiya o‘chadi, keyingi natijalar va faol hisoblar qoladi', async () => {
      const active = await userOf(truth.regular[0].actor);
      const withPassword = await userOf(truth.regular[1].actor);
      await query(
        `insert into point_events (id, user_id, course_id, kind, target, points) values ('pe_sinov_3', $1, 'tad-asoslari', 'lesson', 'm9', 10)`,
        [active],
      );
      await query(
        `insert into attempts (id, user_id, quiz_id, course_id, started_at, submitted_at, score, passed)
       values ('at_sinov_1', $1, 'q1', 'tad-asoslari', now(), now(), 80, true)`,
        [active],
      );
      await query('update users set password_hash = $2 where id = $1', [
        withPassword,
        await hashPassword(PASSWORD),
      ]);
      const fileIds = (
        await query<{ id: string }>(`select id from files where purpose = 'legacy-receipt'`)
      ).map((x) => x.id);
      resetLoginLimits();
      const denied = await api('POST', {
        body: { action: 'rollback', batch, password: PASSWORD, code: '000000' },
      });
      expect(denied.body.code).toBe('MFA_CODE');
      expect(
        await count('select count(*) as n from legacy_accounts where batch_id = $1', [batch]),
      ).toBe(plan.summary.final);
      const r = await api('POST', { body: { action: 'rollback', batch, ...(await auth()) } });
      expect(r.status).toBe(200);
      expect(r.body).toMatchObject({
        accounts: plan.summary.final,
        files: truth.receipts,
        usersKept: 2,
        usersRemoved: plan.summary.final - 1 - 2,
      });
      expect(
        await count('select count(*) as n from legacy_accounts where batch_id = $1', [batch]),
      ).toBe(0);
      expect(
        await count('select count(*) as n from legacy_scores where batch_id = $1', [batch]),
      ).toBe(0);
      expect(
        await count(`select count(*) as n from external_identities where provider = 'legacy'`),
      ).toBe(0);
      expect(await count(`select count(*) as n from files where purpose = 'legacy-receipt'`)).toBe(
        0,
      );
      const store = new LocalFileStore();
      for (const id of fileIds) expect(await store.get(id)).toBeNull();
      // keyin yozilgan natijalar va faollik bo'lgan hisoblar joyida; oldindan bor hisob tegilmagan
      expect(await count(`select count(*) as n from point_events where id like 'pe_sinov_%'`)).toBe(
        3,
      );
      expect(await count(`select count(*) as n from attempts where id = 'at_sinov_1'`)).toBe(1);
      expect(
        await count('select count(*) as n from users where id = any($1)', [
          [active, withPassword, googleUser],
        ]),
      ).toBe(3);
      expect((await api('GET', { q: '?batch=' + batch })).body.batch.status).toBe('rolled_back');
      expect((await audits('import.rolled_back')).length).toBe(1);
      // ikkinchi marta bekor qilib bo'lmaydi; jurnal tarix sifatida qoladi
      expect((await failure(rollbackBatch(admin.actor, batch, await auth()))).status).toBe(409);
      expect(
        await count('select count(*) as n from import_writes where batch_id = $1', [batch]),
      ).toBeGreaterThan(0);
    });

    it('bekor qilingandan keyin o‘sha faylni qayta yuklash mumkin (yangi partiya)', async () => {
      const r = await upload(bytes);
      expect(r.body.duplicate).toBe(false);
      expect(r.body.batch).not.toBe(batch);
      const v = (await api('GET', { q: '?batch=' + r.body.batch })).body.batch;
      expect(v.counts.duplicate).toBe(0);
      expect(v.counts.linked).toBe(1);
    });
  },
);
