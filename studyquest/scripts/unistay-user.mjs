#!/usr/bin/env node
/* 👤 Mustaqil rejim: serverda foydalanuvchi yaratish yoki parolini almashtirish.

     UNISTAY_USER_PASSWORD=… node scripts/unistay-user.mjs --login ali --name "Ali V." --role student --group AP-223
     node scripts/unistay-user.mjs --login ali --reset-password        # parol stdin'dan so'raladi

   Parol hech qachon buyruq qatorida berilmaydi (u jarayonlar ro'yxatida va tarixda ko'rinadi): UNISTAY_USER_PASSWORD
   yoki stdin orqali. Parol va xesh ekranga, jurnalga chiqmaydi. Argon2id sozlamalari lib/server/unistay/password.ts
   bilan AYNAN bir xil. Ulanish — DATABASE_URL (ilova roli unistay_app). */
import crypto from 'node:crypto';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { hash } from '@node-rs/argon2';

export const PASSWORD_OPTIONS = { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 };
export const ROLES = ['student', 'independent', 'teacher', 'admin'];
const LOGIN = /^[a-z0-9][a-z0-9._-]{2,119}$/;

export function userRecord({ id, name, role, group, independent, now = Date.now() }) {
  const learnerType = role === 'student' && group && !independent ? 'university' : 'independent';
  return {
    id,
    name,
    role,
    classId: learnerType === 'university' ? group : '',
    learnerType,
    xp: 0,
    streak: 0,
    leaderboardVisible: true,
    createdAt: now,
  };
}

async function readPassword() {
  if (process.env.UNISTAY_USER_PASSWORD) return process.env.UNISTAY_USER_PASSWORD;
  if (!process.stdin.isTTY) {
    let s = '';
    for await (const chunk of process.stdin) s += chunk;
    return s.replace(/\r?\n$/, '');
  }
  process.stderr.write('Parol (ko‘rinmaydi): ');
  process.stdin.setRawMode(true);
  let s = '';
  for await (const chunk of process.stdin) {
    for (const ch of chunk.toString('utf8')) {
      if (ch === '\r' || ch === '\n') {
        process.stdin.setRawMode(false);
        process.stderr.write('\n');
        process.stdin.pause();
        return s;
      }
      if (ch === '\u0003') process.exit(130);
      if (ch === '\u007f') s = s.slice(0, -1);
      else s += ch;
    }
  }
  return s;
}

async function main() {
  const { values: o } = parseArgs({
    options: {
      login: { type: 'string' },
      name: { type: 'string' },
      role: { type: 'string', default: 'student' },
      group: { type: 'string', default: '' },
      independent: { type: 'boolean', default: false },
      'reset-password': { type: 'boolean', default: false },
    },
  });
  const login = String(o.login || '')
    .trim()
    .toLowerCase();
  if (!LOGIN.test(login)) throw new Error('--login: 3–120 belgi (a-z, 0-9, . _ -)');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL berilmagan');
  const password = await readPassword();
  if (password.length < 10 || password.length > 200) throw new Error('Parol 10–200 belgi bo‘lsin');
  const passwordHash = await hash(password.normalize('NFC'), PASSWORD_OPTIONS);
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('begin');
    const [existing] = (await client.query('select id from users where login = $1', [login])).rows;
    if (o['reset-password']) {
      if (!existing) throw new Error('Bunday login yo‘q');
      await client.query(
        'update users set password_hash = $2, password_changed_at = now(), updated_at = now() where id = $1',
        [existing.id, passwordHash],
      );
      await client.query(
        'update sessions set revoked_at = now() where user_id = $1 and revoked_at is null',
        [existing.id],
      );
      await client.query(
        "insert into audit_log (actor_id, action, target) values (null, 'user.password_reset', $1)",
        [existing.id],
      );
      await client.query('commit');
      console.log('Parol almashtirildi, eski seanslar yopildi:', existing.id);
      return;
    }
    if (existing) throw new Error('Bu login band. Parolni almashtirish uchun --reset-password');
    const role = String(o.role);
    if (!ROLES.includes(role)) throw new Error('--role: ' + ROLES.join(', '));
    const name = String(o.name || '').trim();
    if (name.length < 2 || name.length > 120) throw new Error('--name: 2–120 belgi');
    const group = String(o.group || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 60);
    const id = 'u_' + crypto.randomBytes(12).toString('base64url');
    const data = userRecord({ id, name, role, group, independent: o.independent });
    await client.query(
      `insert into users (id, login, display_name, role, group_id, learner_type, status, password_hash,
                          password_changed_at, data)
       values ($1, $2, $3, $4, $5, $6, 'active', $7, now(), $8)`,
      [id, login, name, role, data.classId || null, data.learnerType, passwordHash, data],
    );
    if (data.classId)
      await client.query(
        `insert into groups (id, title, data) values ($1, $1, $2) on conflict (id) do nothing`,
        [data.classId, { id: data.classId, title: data.classId }],
      );
    await client.query(
      "insert into audit_log (actor_id, action, target, meta) values (null, 'user.create', $1, $2)",
      [id, { role }],
    );
    await client.query('commit');
    console.log('Foydalanuvchi yaratildi:', id, '(' + role + ')');
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally {
    await client.end();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href)
  main().catch((e) => {
    console.error('Xato:', e instanceof Error ? e.message : e);
    process.exit(1);
  });
