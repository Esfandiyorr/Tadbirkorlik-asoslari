import crypto from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import sharp from 'sharp';
import { NextRequest } from 'next/server';
import { closePool, query } from '@/lib/server/unistay/db';
import { hashPassword } from '@/lib/server/unistay/password';
import {
  SESSION_COOKIE,
  login,
  markSessionMfa,
  resetLoginLimits,
  sessionActor,
} from '@/lib/server/unistay/sessions';
import { beginSetup, enableMfa } from '@/lib/server/unistay/mfa';
import { base32Decode, totp } from '@/lib/server/unistay/totp';
import { siteUpdate } from '@/lib/server/site-content';
import { tashDay, tashTime } from '@/lib/commerce/time';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { GET as payGet, POST as payPost } from '@/app/api/pay/route';
import { GET as financeGet, POST as financePost } from '@/app/api/finance/route';
import { POST as servicesPost } from '@/app/api/services/route';
import { joinCourseRow } from './joined';

/* 🧪 15–16.1 PostgreSQL sinovlari uchun umumiy tayyorlov: toza sxema, sun'iy hisoblar va API chaqiruvlari.
   BAZA TOZALANADI — faqat sinov bazasi (UNISTAY_TEST_DATABASE_URL). */
export const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
export const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
export const BASE = 'https://example.test';
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');
const saved: Record<string, string | undefined> = {};
type Handler = (r: NextRequest) => Promise<Response>;
export type Person = { id: string; token: string; name: string; codes: string[] };

const mem = globalThis as Record<string, unknown>;
const forget = () => {
  mem.studyquestRepository = undefined;
  mem.__sqCourseRules = undefined;
};
let files = '';
export async function start(modules: string, env: Record<string, string> = {}) {
  files = mkdtempSync(path.join(os.tmpdir(), 'unistay-savdo-'));
  const set: Record<string, string> = {
    UNISTAY_BACKEND: 'postgres',
    DATABASE_URL: APP_URL!,
    PLATFORM_ACCESS_SECRET: 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex'),
    UNISTAY_MODULES: modules,
    UNISTAY_FILES_DIR: files,
    ...env,
  };
  for (const k of [...Object.keys(set), 'STUDYQUEST_DEMO']) saved[k] = process.env[k];
  delete process.env.STUDYQUEST_DEMO;
  Object.assign(process.env, set);
  forget();
  await closePool();
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
    for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
    await migrate(c);
  } finally {
    await c.end();
  }
  resetLoginLimits();
}
export async function stop() {
  forget();
  await closePool();
  rmSync(files, { recursive: true, force: true });
  for (const [k, v] of Object.entries(saved))
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
}
/** Kurs narxi keshini tozalash (administrator boshqa yo'l bilan o'zgartirganda). */
export const freshRules = () => (mem.__sqCourseRules = undefined);

export async function account(
  name: string,
  role = 'student',
  o: { group?: string; mfa?: boolean } = {},
): Promise<Person> {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const loginName = 'sinov.' + crypto.randomBytes(5).toString('hex');
  if (o.group)
    await query(`insert into groups (id, title) values ($1, $1) on conflict do nothing`, [o.group]);
  await query(
    `insert into users (id, login, display_name, role, group_id, learner_type, password_hash, data)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      loginName,
      name,
      role,
      o.group || null,
      o.group ? 'university' : 'independent',
      await hashPassword(PASSWORD),
      JSON.stringify({ id, name, role, classId: o.group || '', createdAt: Date.now() }),
    ],
  );
  if (role === 'student' && o.group) await joinCourseRow(id);
  const s = await login(loginName, PASSWORD, '198.51.100.7');
  let codes: string[] = [];
  if (o.mfa ?? role !== 'student') {
    const actor = await sessionActor(
      new NextRequest(BASE, { headers: { cookie: SESSION_COOKIE + '=' + s.token } }),
    );
    codes = await enableMfa(id, totp(base32Decode((await beginSetup(id, name)).secret)));
    await markSessionMfa(actor.sessionId);
  }
  return { id, token: s.token, name, codes };
}
/** Parol va bir martalik zaxira kod — qayta tasdiq talab qiladigan amallar uchun. */
export const sure = (p: Person) => ({ password: PASSWORD, code: p.codes.pop()! });

export type Reply = { status: number; json: any; text: string; type: string; body: Buffer };
export async function call(
  h: Handler,
  who: Person | null,
  url: string,
  body?: unknown,
  file?: { field: string; bytes: Buffer; name?: string; type?: string },
): Promise<Reply> {
  const headers: Record<string, string> = who ? { cookie: SESSION_COOKIE + '=' + who.token } : {};
  let payload: BodyInit | undefined;
  if (file) {
    const f = new FormData();
    f.set('input', JSON.stringify(body));
    f.set(
      file.field,
      new File([new Uint8Array(file.bytes)], file.name || 'chek.png', {
        type: file.type || 'image/png',
      }),
    );
    // hajm sarlavhasi brauzerdagidek yuboriladi
    const raw = new Response(f);
    const buf = Buffer.from(await raw.arrayBuffer());
    headers['content-type'] = raw.headers.get('content-type')!;
    headers['content-length'] = String(buf.length);
    payload = new Uint8Array(buf);
  } else if (body !== undefined) {
    payload = JSON.stringify(body);
    headers['content-type'] = 'application/json';
  }
  const r = await h(
    new NextRequest(BASE + url, {
      method: payload === undefined ? 'GET' : 'POST',
      headers,
      ...(payload === undefined ? {} : { body: payload }),
    }),
  );
  const buf = Buffer.from(await r.arrayBuffer());
  const type = r.headers.get('content-type') || '';
  const text = type.startsWith('image/') ? '' : buf.toString('utf8');
  return {
    status: r.status,
    text,
    type,
    body: buf,
    json: type.includes('json') ? JSON.parse(text || 'null') : null,
  };
}

/* ---------- to'lov amallari ---------- */
export const status = async (p: Person, kind: string, product: string) =>
  (await call(payGet, p, `/api/pay?kind=${kind}&product=${encodeURIComponent(product)}`)).json;
export const pay = (p: Person, body: unknown, receipt?: Buffer) =>
  call(
    payPost,
    p,
    '/api/pay',
    body,
    receipt && { field: 'receipt', bytes: receipt, name: 'chek.png' },
  );
export const receiptOf = (p: Person | null, claim: string) =>
  call(payGet, p, '/api/pay?receipt=' + claim);
export const desk = async (p: Person) => (await call(financeGet, p, '/api/finance')).json;
export const finance = (p: Person, body: unknown) => call(financePost, p, '/api/finance', body);
export const financeView = (p: Person, q: string) => call(financeGet, p, '/api/finance?' + q);
export const services = (p: Person, scope: string, input: unknown) =>
  call(servicesPost, p, '/api/services', { scope, input });

export const nowFields = (at = Date.now() - 60_000) => ({ date: tashDay(at), time: tashTime(at) });
export const today = () => tashDay(Date.now());
export const claimBody = (id: string, amount: number, payer = 'Anvar Sinovov', extra = {}) => ({
  op: 'claim',
  id,
  payer,
  amount,
  ...nowFields(),
  opNo: '',
  ...extra,
});
export const approveBody = (
  c: { id: string; v: number },
  amount: number,
  opRef: string,
  extra = {},
) => ({ op: 'approve', id: c.id, v: c.v, amount, opRef, ...nowFields(), checked: true, ...extra });

export const picture = (w = 300, h = 400) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#d8e8ff' } })
    .png()
    .toBuffer();
export async function requisites(admin: Person) {
  return finance(admin, {
    op: 'requisites',
    receiver: 'SINOV QABUL QILUVCHI',
    card: '8600 0000 0000 0007',
    account: '',
    bank: 'Sinov bank',
    mfo: '',
    inn: '',
    note: '',
    ...sure(admin),
  });
}
export const setCourse = (id: string, price: string, paid = true, groups: string[] = []) =>
  siteUpdate({ ['courseShop/' + id]: { price, how: '', paid, groups } }).then(freshRules);
/** Butun yo'l: buyurtma ochish, xabar yuborish va tasdiqlash. */
export async function buy(
  p: Person,
  admin: Person,
  kind: string,
  product: string,
  o: { code?: string; bonus?: string; opRef?: string } = {},
) {
  const opened = await pay(p, {
    op: 'open',
    kind,
    product,
    ...(o.code ? { code: o.code } : {}),
    ...(o.bonus ? { bonus: o.bonus } : {}),
  });
  if (opened.status !== 200) throw new Error(opened.text);
  const purchase = opened.json.purchase;
  const sent = await pay(p, claimBody(purchase.id, purchase.rest / 100, p.name));
  if (sent.status !== 200) throw new Error(sent.text);
  const c = (await desk(admin)).claims.find((x: any) => x.purchase === purchase.id);
  const ok = await finance(
    admin,
    approveBody(c, purchase.rest / 100, o.opRef || 'OP' + crypto.randomBytes(5).toString('hex')),
  );
  if (ok.status !== 200) throw new Error(ok.text);
  return purchase as { id: string; no: string; amount: number };
}
