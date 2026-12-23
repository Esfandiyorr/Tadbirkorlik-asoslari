import 'server-only';
import crypto from 'node:crypto';
import { ApiError, check } from '../auth';
import { userRecord } from './accounts';
import { audit } from './audit';
import { query } from './db';
import { conflict } from './mode';
import { hashPassword } from './password';
import {
  checkNewPassword,
  createSession,
  hit,
  limited,
  normalizeLogin,
  tooManyMessage,
} from './sessions';

/* 🙋 Mustaqil (UZCLOUD) rejim: istalgan odam o'zi ro'yxatdan o'tadi va darhol oddiy foydalanuvchi bo'ladi.
   Kursda guruh tanlash va o'qituvchi tasdig'i — course-groups.ts.
   Bitta manzildan soatiga 100 tagacha urinish (sessions.ts, «signup»). */

export const LOGIN_RULE = /^[a-z0-9._@-]{3,120}$/;
export const loginRuleMessage = 'Login: 3–120 belgi (lotin harf, raqam, . _ - @).';
const NAME = /^[\p{L}\p{M}'‘’ʻʼ`. -]{2,60}$/u;
const clean = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim();

export type SignupInput = { firstName: string; lastName: string; login: string; password: string };

/** Yangi hisob (faol, guruhsiz) va shu zahoti seans. */
export async function register(p: SignupInput, ip: string, device = '') {
  if (limited('signup', ip)) {
    await audit('account.signup_limited');
    throw new ApiError(429, tooManyMessage);
  }
  hit('signup', ip);
  const first = clean(p.firstName),
    last = clean(p.lastName);
  check(
    NAME.test(first) && NAME.test(last),
    400,
    'Ism va familiyani to‘liq yozing (2–60 harf, raqamsiz).',
  );
  const login = normalizeLogin(p.login);
  check(LOGIN_RULE.test(login), 400, loginRuleMessage);
  checkNewPassword(p.password);
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const name = first + ' ' + last;
  const rec = { ...userRecord({ id, name, role: 'student', group: '' }), signupAt: Date.now() };
  const hash = await hashPassword(p.password);
  await query(
    `insert into users (id, login, display_name, role, learner_type, password_hash, password_changed_at, data)
     values ($1, $2, $3, 'student', 'independent', $4, now(), $5)`,
    [id, login, name, hash, JSON.stringify(rec)],
  ).catch((e) => {
    if (conflict(e)) throw new ApiError(409, 'Bu login band. Boshqasini tanlang.');
    throw e;
  });
  await audit('account.signup', id, id);
  return createSession(id, device);
}
