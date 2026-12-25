import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import pg from 'pg';
import { SMTPServer } from 'smtp-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { ApiError } from '@/lib/server/auth';
import { closePool, query } from '@/lib/server/unistay/db';
import { hashPassword } from '@/lib/server/unistay/password';
import {
  SESSION_COOKIE,
  changePassword,
  completeMfa,
  listSessions,
  login,
  markSessionMfa,
  resetLoginLimits,
  revokeOtherSessions,
  sessionActor,
  type SessionActor,
} from '@/lib/server/unistay/sessions';
import { beginSetup, enableMfa } from '@/lib/server/unistay/mfa';
import { base32Decode, hotp, stepAt, totp } from '@/lib/server/unistay/totp';
import {
  confirmEmailLink,
  createLink,
  linkKind,
  redeemPasswordLink,
} from '@/lib/server/unistay/account-links';
import {
  assignStaff,
  changeGroup,
  changeRole,
  correctScore,
  createAccount,
  decideDeletion,
  deletionRequests,
  emailLink,
  issueLink,
  listStudents,
  myAccount,
  requestDeletion,
  studentGrades,
} from '@/lib/server/unistay/accounts';
import { fileLink, openSigned, uploadFile } from '@/lib/server/unistay/private-files';
import { canReachOrder } from '@/lib/server/unistay/access';
import { resetMail, sendMail } from '@/lib/server/unistay/mail';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { POST as forgotPost } from '@/app/api/auth/forgot/route';
import { POST as linkPost } from '@/app/api/auth/link/route';
import { joinCourseRow } from './joined';

/* 🛡 03-topshiriq qabul sinovi (baza darajasi): sun'iy A va B talaba, o'qituvchi va admin.
   A boshqa talabaning bahosi, fayli va buyurtmasini ko'rmaydi; bekor qilingan seans ishlamaydi; ruxsat xatosi maxfiy
   maydonlarni oshkor qilmaydi; guruh almashganda o'qituvchining eski ruxsati darhol tugaydi; xodim ikki bosqichsiz
   xodim amalini bajara olmaydi; havolalar bir martalik; tuzatish sabab bilan va o'zgartirib bo'lmaydi; o'chirilgan
   hisob anonim. BAZA TOZALANADI — faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_FILES_DIR',
  'UNISTAY_MAIL_URL',
  'UNISTAY_PUBLIC_URL',
];
const saved: Record<string, string | undefined> = {};
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');
// eng kichik PNG sarlavhasi — tur baytlardan aniqlanadi
const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  crypto.randomBytes(64),
]);

const req = (token?: string) =>
  new NextRequest('https://example.test/api/account', {
    headers: token ? { cookie: SESSION_COOKIE + '=' + token } : {},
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
async function user(login: string, role: string, group: string | null, name: string) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const data = {
    id,
    name,
    role,
    classId: group || '',
    learnerType: group ? 'university' : 'independent',
  };
  await query(
    `insert into users (id, login, display_name, role, group_id, learner_type, password_hash, data)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      login,
      name,
      role,
      group,
      data.learnerType,
      await hashPassword(PASSWORD),
      JSON.stringify(data),
    ],
  );
  if (role === 'student' && group) await joinCourseRow(id);
  return id;
}
async function signIn(loginName: string) {
  const s = await login(loginName, PASSWORD, '198.51.100.7', 'Chrome · Android');
  return { token: s.token, mfa: s.mfa, actor: s.mfa ? null : await sessionActor(req(s.token)) };
}
/** Xodim: ikki bosqichli kirishni yoqadi va seansni tasdiqlangan qiladi. */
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

describe.skipIf(!APP_URL || !OWNER_URL)('03: akkauntlar va talaba maxfiyligi (PostgreSQL)', () => {
  const ids: Record<string, string> = {};
  let filesDir = '';
  let smtp: SMTPServer;
  const mails: string[] = [];

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    filesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'unistay-files-'));
    process.env.UNISTAY_FILES_DIR = filesDir;
    delete process.env.STUDYQUEST_DEMO;
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
    resetLoginLimits();
    ids.a = await user('sinov.a', 'student', 'G-BIR', 'Sinov Alfa');
    ids.b = await user('sinov.b', 'student', 'G-IKKI', 'Sinov Beta');
    ids.t = await user('sinov.ustoz', 'teacher', null, 'Sinov Ustoz');
    ids.admin = await user('sinov.admin', 'admin', null, 'Sinov Admin');
    await query(`insert into group_staff (group_id, user_id) values ('G-BIR', $1)`, [ids.t]);
    smtp = new SMTPServer({
      authOptional: true,
      disabledCommands: ['STARTTLS'],
      logger: false,
      onData(stream, _session, done) {
        let text = '';
        stream.on('data', (d) => (text += d.toString('utf8')));
        stream.on('end', () => {
          mails.push(text);
          done();
        });
      },
    });
    await new Promise<void>((r) => smtp.listen(0, '127.0.0.1', () => r()));
  });
  afterAll(async () => {
    await new Promise<void>((r) => smtp.close(() => r()));
    await closePool();
    fs.rmSync(filesDir, { recursive: true, force: true });
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('A boshqa talabaning bahosi, fayli va buyurtmasini ko‘rmaydi; xato B haqida hech narsa aytmaydi', async () => {
    const a = (await signIn('sinov.a')).actor!;
    const b = (await signIn('sinov.b')).actor!;
    // B ning fayli
    const file = await uploadFile(b, PNG, 'homework');
    // A: B ning baholari — 404, javobda B ning ismi, logini, guruhi yo'q
    const e1 = await failure(studentGrades(a, ids.b));
    expect(e1.status).toBe(404);
    expect(JSON.stringify({ m: e1.message })).not.toMatch(/Beta|sinov\.b|G-IKKI/);
    // A: mavjud bo'lmagan id bilan ham aynan shu javob (mavjudligi oshkor bo'lmaydi)
    expect((await failure(studentGrades(a, 'u_yoq'))).message).toBe(e1.message);
    // A: talabalar ro'yxati — umuman ruxsat yo'q
    expect((await failure(listStudents(a))).status).toBe(403);
    // A: B ning fayli — havola berilmaydi, B ning havolasi A ning seansida ishlamaydi
    expect((await failure(fileLink(a, file.id))).status).toBe(404);
    const link = await fileLink(b, file.id);
    const q = new URL(link.url, 'https://example.test').searchParams;
    expect((await failure(openSigned(a, file.id, q.get('exp')!, q.get('sig')!))).status).toBe(404);
    // B o'zi ochadi; muddati o'tgan havola ishlamaydi
    expect((await openSigned(b, file.id, q.get('exp')!, q.get('sig')!)).body.equals(PNG)).toBe(
      true,
    );
    expect((await failure(openSigned(b, file.id, '1', q.get('sig')!))).status).toBe(404);
    // buyurtma: A — faqat o'ziniki, ijrochi — faqat o'ziga biriktirilgani
    expect(canReachOrder(a, { userId: ids.b })).toBe(false);
    expect(canReachOrder(a, { userId: ids.a })).toBe(true);
    const executor = {
      ...a,
      id: 'u_ijrochi',
      role: 'executor',
      mfaReady: true,
    } as unknown as SessionActor;
    expect(canReachOrder(executor, { userId: ids.a, executorId: 'u_ijrochi' })).toBe(true);
    expect(canReachOrder(executor, { userId: ids.a, executorId: 'u_boshqa' })).toBe(false);
    ids.fileB = file.id;
  });

  it('xodim ikki bosqichli kirishsiz xodim amalini bajara olmaydi', async () => {
    const t = (await signIn('sinov.ustoz')).actor!;
    expect(t.mfaRequired).toBe(true);
    const e = await failure(studentGrades(t, ids.a));
    expect(e.status).toBe(403);
    expect(e.code).toBe('MFA_REQUIRED');
  });

  it('o‘qituvchi faqat o‘z guruhini ko‘radi; guruh almashsa eski ruxsat darhol tugaydi', async () => {
    const t = (await withMfa('sinov.ustoz')).actor;
    const admin = (await withMfa('sinov.admin')).actor;
    const list = await listStudents(t);
    expect(list.students.map((s) => s.id)).toEqual([ids.a]);
    expect(list.groups).toEqual(['G-BIR']);
    expect((await studentGrades(t, ids.a)).student.id).toBe(ids.a);
    expect((await failure(studentGrades(t, ids.b))).status).toBe(404);
    // o'qituvchi B ning faylini ham ocha olmaydi
    expect((await failure(fileLink(t, ids.fileB))).status).toBe(404);
    // o'qituvchi guruhni o'zgartira olmaydi, admin — sabab bilan
    expect((await failure(changeGroup(t, ids.a, 'G-IKKI', 'Ko‘chirish sinovi'))).status).toBe(403);
    expect((await failure(changeGroup(admin, ids.a, 'G-IKKI', 'qisq'))).status).toBe(400);
    await changeGroup(admin, ids.a, 'G-IKKI', 'Talaba boshqa guruhga o‘tdi');
    // o'sha seans, keyingi so'rov — ruxsat yo'q
    expect((await failure(studentGrades(t, ids.a))).status).toBe(404);
    expect((await listStudents(t)).students).toEqual([]);
    // talabaning o'z seansida ham yangi guruh darhol ko'rinadi
    const a = (await signIn('sinov.a')).actor!;
    expect(a.classId).toBe('G-IKKI');
    // admin o'qituvchini G-IKKI ga biriktiradi — endi A va B ko'rinadi
    await assignStaff(admin, ids.t, 'G-IKKI', true);
    expect((await listStudents(t)).students.map((s) => s.id).sort()).toEqual([ids.a, ids.b].sort());
    await assignStaff(admin, ids.t, 'G-IKKI', false);
    expect((await listStudents(t)).students).toEqual([]);
    const [c] = await query<{ field: string; reason: string; actor_id: string }>(
      `select field, reason, actor_id from corrections where user_id = $1`,
      [ids.a],
    );
    expect(c).toMatchObject({
      field: 'group',
      reason: 'Talaba boshqa guruhga o‘tdi',
      actor_id: ids.admin,
    });
    await changeGroup(admin, ids.a, 'G-BIR', 'Sinov uchun qaytarildi');
  });

  it('bekor qilingan seans qayta ishlamaydi; parol almashsa boshqa qurilmalar chiqadi', async () => {
    const phone = await signIn('sinov.a');
    const laptop = await signIn('sinov.a');
    const sessions = await listSessions(ids.a, laptop.actor!.sessionId);
    expect(sessions.length).toBeGreaterThanOrEqual(2);
    expect(sessions.find((s) => s.current)?.device).toBe('Chrome · Android');
    expect(JSON.stringify(sessions)).not.toMatch(/[0-9a-f]{64}/); // xesh brauzerga berilmaydi
    await revokeOtherSessions(ids.a, laptop.actor!.sessionId);
    expect((await failure(sessionActor(req(phone.token)))).status).toBe(401);
    expect((await sessionActor(req(laptop.token))).id).toBe(ids.a);
    const tablet = await signIn('sinov.a');
    await changePassword(laptop.actor!, PASSWORD, PASSWORD + '-yangi');
    expect((await failure(sessionActor(req(tablet.token)))).status).toBe(401);
    expect((await sessionActor(req(laptop.token))).id).toBe(ids.a);
    await changePassword(laptop.actor!, PASSWORD + '-yangi', PASSWORD);
  });

  it('ikki bosqichli kirish: kodsiz seans yopiq, noto‘g‘ri kod rad, bir kod ikki marta ishlamaydi', async () => {
    const pending = await login('sinov.ustoz', PASSWORD, '198.51.100.8');
    expect(pending.mfa).toBe(true);
    const e = await failure(sessionActor(req(pending.token)));
    expect(e).toMatchObject({ status: 401, code: 'MFA_PENDING' });
    expect((await failure(completeMfa(req(pending.token), '000000'))).status).toBe(401);
    const [m] = await query<{ secret_enc: string }>(
      'select secret_enc from user_mfa where user_id = $1',
      [ids.t],
    );
    expect(m.secret_enc.startsWith('v1.')).toBe(true); // kalit bazada shifrlangan
    // admin ham ikki bosqichni yoqqan — kirishi «kutilmoqda»
    expect((await signIn('sinov.admin')).mfa).toBe(true);
    // o'qituvchi kalitini qayta sozlaydi (sinov kalitni va zaxira kodlarni biladi)
    const codes = await (async () => {
      await query('delete from user_mfa where user_id = $1', [ids.t]);
      const s = await signIn('sinov.ustoz');
      const setup = await beginSetup(ids.t, 'sinov.ustoz');
      const secret = base32Decode(setup.secret);
      const list = await enableMfa(ids.t, totp(secret));
      await markSessionMfa(s.actor!.sessionId);
      return { list, secret };
    })();
    const second = await login('sinov.ustoz', PASSWORD, '198.51.100.8');
    // yoqishda ishlatilgan kod (o'sha 30 soniyalik qadam) qayta qabul qilinmaydi
    const [used] = await query<{ last_step: string }>(
      'select last_step from user_mfa where user_id = $1',
      [ids.t],
    );
    const replay = hotp(codes.secret, Number(used.last_step));
    expect((await failure(completeMfa(req(second.token), replay))).status).toBe(401);
    await completeMfa(req(second.token), hotp(codes.secret, stepAt(Date.now()) + 1));
    expect((await sessionActor(req(second.token))).mfaReady).toBe(true);
    const third = await login('sinov.ustoz', PASSWORD, '198.51.100.8');
    await completeMfa(req(third.token), codes.list[0].toUpperCase());
    const fourth = await login('sinov.ustoz', PASSWORD, '198.51.100.8');
    expect((await failure(completeMfa(req(fourth.token), codes.list[0]))).status).toBe(401);
  });

  it('taklif va tiklash havolalari bir martalik, muddatli; o‘qituvchi faqat o‘z guruhiga', async () => {
    const t = await (async () => {
      const s = await login('sinov.ustoz', PASSWORD, '198.51.100.9');
      // sinov o'qituvchi seansini to'g'ridan-to'g'ri tasdiqlaydi (kod yuqorida sinaldi)
      await query(
        'update sessions set mfa_pending = false, mfa_at = now() where user_id = $1 and mfa_pending',
        [ids.t],
      );
      return sessionActor(req(s.token));
    })();
    expect(
      (
        await failure(
          createAccount(t, {
            name: 'Sinov Gamma',
            login: 'sinov.g',
            group: 'G-IKKI',
            role: 'admin',
          }),
        )
      ).status,
    ).toBe(404);
    const made = await createAccount(t, {
      name: 'Sinov Gamma',
      login: 'sinov.g',
      group: 'G-BIR',
      role: 'admin', // o'qituvchi faqat talaba yarata oladi
    });
    const [g] = await query<{ role: string; password_hash: string | null }>(
      'select role, password_hash from users where id = $1',
      [made.id],
    );
    expect(g).toEqual({ role: 'student', password_hash: null });
    const token = made.link.path.split('=')[1];
    expect(made.link.path.startsWith('/#taklif=')).toBe(true);
    expect(await linkKind(token)).toBe('invite');
    await redeemPasswordLink(token, 'gamma-parol-123');
    expect(await linkKind(token)).toBeNull();
    expect((await failure(redeemPasswordLink(token, 'boshqa-parol-123'))).status).toBe(400);
    expect((await login('sinov.g', 'gamma-parol-123', '198.51.100.9')).userId).toBe(made.id);
    // tiklash havolasi: o'qituvchi B (boshqa guruh) uchun ololmaydi
    expect((await failure(issueLink(t, ids.b))).status).toBe(404);
    const reset = await issueLink(t, made.id);
    expect(reset.path.startsWith('/#tiklash=')).toBe(true);
    // muddati o'tgan havola
    const old = await createLink('reset', made.id, { ttlMs: 1 });
    await new Promise((r) => setTimeout(r, 10));
    expect((await failure(redeemPasswordLink(old.token, 'yangi-parol-12345'))).status).toBe(400);
  });

  it('e-pochta: tasdiqlangach parolni tiklash xati faqat havola bilan, shaxsiy ma’lumotsiz', async () => {
    const a = (await signIn('sinov.a')).actor!;
    const { link } = await emailLink(a, 'Alfa.Sinov@Example.TEST');
    expect((await myAccount(a)).emailVerified).toBe(false);
    await confirmEmailLink(link.token);
    expect(await myAccount(a)).toMatchObject({
      email: 'alfa.sinov@example.test',
      emailVerified: true,
    });
    const b = (await signIn('sinov.b')).actor!;
    expect((await failure(emailLink(b, 'alfa.sinov@example.test'))).status).toBe(409);
    process.env.UNISTAY_MAIL_URL =
      'smtp://127.0.0.1:' + (smtp.server.address() as AddressInfo).port;
    process.env.UNISTAY_PUBLIC_URL = 'http://127.0.0.1:3204';
    const reset = await createLink('reset', ids.a, { ttlMs: 30 * 60_000 });
    await sendMail(resetMail('alfa.sinov@example.test', reset.path));
    // quoted-printable: «=» qator ko'chishi olib tashlanadi, =XX baytlarga qaytariladi
    const mail = Buffer.from(
      mails
        .at(-1)!
        .replace(/=\r?\n/g, '')
        .replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))),
      'latin1',
    ).toString('utf8');
    expect(mail).toContain('alfa.sinov@example.test');
    expect(mail).toContain('http://127.0.0.1:3204/#tiklash=' + reset.token);
    expect(mail).toContain('30 daqiqa');
    expect(mail).not.toMatch(/Sinov Alfa|sinov\.a\b|G-BIR/);
    delete process.env.UNISTAY_MAIL_URL;
  });

  it('baho tuzatish: sabab va mas’ul bilan, jurnalni o‘zgartirib bo‘lmaydi; rolni faqat admin', async () => {
    const admin = await (async () => {
      const s = await login('sinov.admin', PASSWORD, '198.51.100.10');
      await query(
        'update sessions set mfa_pending = false, mfa_at = now() where user_id = $1 and mfa_pending',
        [ids.admin],
      );
      return sessionActor(req(s.token));
    })();
    await query(
      `insert into attempts (id, user_id, quiz_id, started_at, submitted_at, score, passed, data)
       values ('att-a', $1, 'entrepreneurship-check', now(), now(), 50, false, '{}')`,
      [ids.a],
    );
    expect((await failure(correctScore(admin, ids.a, 'att-a', 70, 'yo‘q'))).status).toBe(400);
    await correctScore(admin, ids.a, 'att-a', 70, 'Javob kaliti xato edi');
    const [att] = await query<{ score: number; passed: boolean }>(
      'select score, passed from attempts where id = $1',
      ['att-a'],
    );
    expect(att).toEqual({ score: 70, passed: true });
    const grades = await studentGrades(admin, ids.a);
    expect(grades.corrections[0]).toMatchObject({
      field: 'score',
      reason: 'Javob kaliti xato edi',
    });
    await expect(query('update corrections set reason = $1', ['xxxxx'])).rejects.toThrow(
      /permission denied/,
    );
    await expect(query('delete from corrections')).rejects.toThrow(/permission denied/);
    // talaba o'z bahosini tuzata olmaydi
    const a = (await signIn('sinov.a')).actor!;
    expect((await failure(correctScore(a, ids.a, 'att-a', 100, 'O‘zim xohladim'))).status).toBe(
      403,
    );
    // rol: o'qituvchi o'zgartira olmaydi, admin — sabab bilan
    expect((await failure(changeRole(a, ids.b, 'admin', 'Sinov uchun rol'))).status).toBe(403);
    await changeRole(admin, ids.b, 'independent', 'Universitetdan chiqdi');
    expect((await sessionActor(req((await signIn('sinov.b')).token))).role).toBe('independent');
    await changeRole(admin, ids.b, 'student', 'Qayta tiklandi');
  });

  it('hisobni o‘chirish: shaxsiy ma’lumot, fayl va seanslar o‘chadi, baho ismsiz qoladi', async () => {
    const b = await signIn('sinov.b');
    await requestDeletion(b.actor!);
    await requestDeletion(b.actor!); // takror — bitta ochiq so'rov
    const admin = await (async () => {
      const s = await login('sinov.admin', PASSWORD, '198.51.100.11');
      await query(
        'update sessions set mfa_pending = false, mfa_at = now() where user_id = $1 and mfa_pending',
        [ids.admin],
      );
      return sessionActor(req(s.token));
    })();
    const open = await deletionRequests(admin);
    expect(open).toHaveLength(1);
    await query(
      `insert into attempts (id, user_id, quiz_id, started_at, submitted_at, score, passed, data)
       values ('att-b', $1, 'entrepreneurship-check', now(), now(), 80, true, '{}')`,
      [ids.b],
    );
    const fileOnDisk = path.join(filesDir, ids.fileB.slice(0, 2), ids.fileB);
    expect(fs.existsSync(fileOnDisk)).toBe(true);
    await decideDeletion(admin, open[0].id, true);
    const [u] = await query<Record<string, unknown>>(
      'select login, email, password_hash, display_name, status, data from users where id = $1',
      [ids.b],
    );
    expect(u).toMatchObject({ login: null, email: null, password_hash: null, status: 'deleted' });
    expect(JSON.stringify(u)).not.toMatch(/Beta|sinov\.b/);
    expect(fs.existsSync(fileOnDisk)).toBe(false);
    expect((await failure(sessionActor(req(b.token)))).status).toBe(401);
    expect((await failure(login('sinov.b', PASSWORD, '198.51.100.11'))).status).toBe(401);
    const [kept] = await query<{ score: number }>('select score from attempts where id = $1', [
      'att-b',
    ]);
    expect(kept.score).toBe(80);
    // o'chirilgan hisob talabalar ro'yxatida ham, baholarda ham yo'q
    expect((await failure(studentGrades(admin, ids.b))).status).toBe(404);
  });

  it('so‘rovlar chegarasi: 2FA kodi, parol, havola va «parolni unutdim» ketma-ket taxmin qilinmaydi', async () => {
    resetLoginLimits();
    const post = (url: string, body: unknown, ip: string) =>
      new NextRequest('https://example.test' + url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify(body),
      });
    // 2FA: 5 ta noto'g'ri koddan keyin «kutilmoqda» seans yopiladi
    const pending = await login('sinov.ustoz', PASSWORD, '198.51.100.20');
    expect(pending.mfa).toBe(true);
    for (let i = 0; i < 5; i++)
      expect((await failure(completeMfa(req(pending.token), '000000'))).status).toBe(401);
    expect((await failure(completeMfa(req(pending.token), '000000'))).status).toBe(429);
    expect((await failure(sessionActor(req(pending.token)))).status).toBe(401);
    // parol: 5 ta noto'g'ri joriy paroldan keyin to'g'risi ham vaqtincha qabul qilinmaydi
    await user('sinov.chegara', 'student', 'G-BIR', 'Sinov Chegara');
    const me = (await signIn('sinov.chegara')).actor!;
    for (let i = 0; i < 5; i++)
      expect((await failure(changePassword(me, 'notogri-parol', PASSWORD + '-yangi'))).status).toBe(
        400,
      );
    expect((await failure(changePassword(me, PASSWORD, PASSWORD + '-yangi'))).status).toBe(429);
    // bir martalik havola: bir IP dan 20 ta noto'g'ri kalitdan keyin 429
    for (let i = 0; i < 20; i++) {
      const r = await linkPost(
        post(
          '/api/auth/link',
          { action: 'check', token: crypto.randomBytes(24).toString('base64url') },
          '203.0.113.30',
        ),
      );
      expect(r.status).toBe(400);
    }
    const blocked = await linkPost(
      post(
        '/api/auth/link',
        { action: 'check', token: crypto.randomBytes(24).toString('base64url') },
        '203.0.113.30',
      ),
    );
    expect(blocked.status).toBe(429);
    // boshqa IP ishlayveradi
    const other = await linkPost(
      post(
        '/api/auth/link',
        { action: 'check', token: crypto.randomBytes(24).toString('base64url') },
        '203.0.113.31',
      ),
    );
    expect(other.status).toBe(400);
    // «parolni unutdim»: javob bir xil, bir IP dan soatiga 20 ta
    process.env.UNISTAY_MAIL_URL =
      'smtp://127.0.0.1:' + (smtp.server.address() as AddressInfo).port;
    process.env.UNISTAY_PUBLIC_URL = 'http://127.0.0.1:3204';
    const sent = mails.length;
    for (let i = 0; i < 20; i++) {
      const r = await forgotPost(
        post('/api/auth/forgot', { login: 'yoq.hisob' + i }, '203.0.113.40'),
      );
      expect(r.status).toBe(200);
    }
    const tooMany = await forgotPost(
      post('/api/auth/forgot', { login: 'yoq.hisob' }, '203.0.113.40'),
    );
    expect(tooMany.status).toBe(429);
    expect(mails.length).toBe(sent); // mavjud bo'lmagan hisobga xat ketmaydi
    resetLoginLimits();
  });
});
