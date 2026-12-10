import { afterAll, beforeAll, expect, it } from 'vitest';
import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';

/* 🔐 Asl bazaning (Realtime Database) qoidalari: database.rules.json. Hech bir bo'limga hisobsiz yozib bo'lmaydi;
   arena faqat platforma kaliti (auth.token.sq, lib/server/rt-token.ts) bilan ochiladi; chat va media yopiq.
   Mahalliy RTDB emulyatorida tekshiriladi: LIVE_RTDB_EMULATOR=1 npx vitest run tests/database-rules.test.ts */

const run = it.skipIf(process.env.LIVE_RTDB_EMULATOR !== '1');
const TEACHER = 'SIZNING_GMAIL@gmail.com';
let emulator: ChildProcess | undefined, env: RulesTestEnvironment;

beforeAll(async () => {
  if (process.env.LIVE_RTDB_EMULATOR !== '1') return;
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  await new Promise<void>((resolve) => server.close(() => resolve()));
  const jar = path.resolve(__dirname, '../../tests/.cache/firebase-database-emulator-v4.11.2.jar');
  if (!fs.existsSync(jar)) {
    const r = await fetch(
      'https://storage.googleapis.com/firebase-preview-drop/emulator/firebase-database-emulator-v4.11.2.jar',
      { signal: AbortSignal.timeout(60000) },
    );
    if (!r.ok) throw Error('RTDB emulator download failed: ' + r.status);
    fs.mkdirSync(path.dirname(jar), { recursive: true });
    fs.writeFileSync(jar, Buffer.from(await r.arrayBuffer()));
  }
  emulator = spawn('java', ['-Xmx256m', '-jar', jar, '--port', String(port)], { stdio: 'ignore' });
  let ready = false;
  for (let i = 0; i < 80 && !ready; i++) {
    try {
      ready = (await fetch(`http://127.0.0.1:${port}/.json?ns=demo-rules`)).status < 500;
    } catch {}
    if (!ready) await new Promise((r) => setTimeout(r, 250));
  }
  expect(ready, 'local RTDB emulator started').toBe(true);
  env = await initializeTestEnvironment({
    projectId: 'demo-rules',
    database: {
      host: '127.0.0.1',
      port,
      rules: fs.readFileSync(path.resolve(__dirname, '../database.rules.json'), 'utf8'),
    },
  });
  await env.withSecurityRulesDisabled(async (ctx) => {
    await ctx
      .database()
      .ref()
      .set({
        students: { s1: { name: 'Ali', surname: 'Valiyev', status: 'ok', total: 10 } },
        meta: { platformPolicy: { open: true } },
        chat: { c1: { id: 's1', n: 'Ali', t: 'salom', at: 1 } },
        arena: { on: { s1: { n: 'Ali', at: 1 } } },
      });
  });
}, 60000);
afterAll(async () => {
  await env?.cleanup();
  emulator?.kill('SIGTERM');
});

const nobody = () => env.unauthenticatedContext().database();
const anon = () =>
  env.authenticatedContext('anon1', { firebase: { sign_in_provider: 'anonymous' } }).database();
const user = () => env.authenticatedContext('sq-u1', { sq: 'u' }).database();
const guest = () => env.authenticatedContext('sqg-g1', { sq: 'g' }).database();
const teacher = () =>
  env.authenticatedContext('t1', { email: TEACHER, email_verified: true }).database();

run('nobody can write anywhere without an account, and old open paths are closed', async () => {
  const db = nobody();
  await assertFails(db.ref('arena/on/x').set({ n: 'x', at: 1 }));
  await assertFails(db.ref('arena/rooms/ABCD').set({ email: 'a@b.c', password: 'p' }));
  await assertFails(db.ref('meta/pollvotes/p1').set({ a: 1 }));
  await assertFails(db.ref('meta/cleanAt').set(1));
  await assertFails(db.ref('chat/c2').set({ id: 's1', n: 'x', at: 1 }));
  await assertFails(db.ref('media/m1').set({ t: 'img', d: 'x', at: 1, by: 's1' }));
  await assertFails(db.ref('students/evil').set({ name: 'x' }));
  await assertFails(db.ref('evil/data').set({ email: 'a@b.c', password: 'p' }));
  await assertFails(db.ref().update({ 'x/y': 1 }));
});

run('nobody can read the arena, chat or media; settings stay readable', async () => {
  const db = nobody();
  await assertFails(db.ref('arena').get());
  await assertFails(db.ref('arena/on').get());
  await assertFails(db.ref('chat').get());
  await assertFails(db.ref('media').get());
  await assertSucceeds(db.ref('meta/platformPolicy').get());
});

run('a plain anonymous Firebase account is not enough for the arena', async () => {
  const db = anon();
  await assertFails(db.ref('arena/on/anon1').set({ n: 'x', at: 1 }));
  await assertFails(db.ref('arena').get());
});

run('a platform token opens only the known arena sections', async () => {
  const db = user();
  await assertSucceeds(db.ref('arena').get());
  await assertSucceeds(db.ref('arena/on/s1').set({ n: 'Ali', s: 'Valiyev', g: 'AP', at: 2 }));
  await assertSucceeds(db.ref('arena/on/s1').remove());
  await assertSucceeds(db.ref('arena/inv/s2/s1').set({ code: 'ABCD', at: 1 }));
  await assertSucceeds(db.ref('arena/rooms/ABCD/meta').set({ at: 1 }));
  await assertSucceeds(db.ref('arena/biz/WXYZ/p/s1').set({ n: 'Ali' }));
  await assertSucceeds(db.ref('arena/edu/123456/meta').set({ k: 'quiz', at: 1 }));
  await assertSucceeds(db.ref('arena/meta/cleanAt').set(5));
  // noma'lum bo'lim, butun bo'lim yoki juda uzun kalit — yo'q
  await assertFails(db.ref('arena/evil/x').set({ email: 'a@b.c' }));
  await assertFails(db.ref('arena/on').set({ a: 1 }));
  await assertFails(db.ref('arena').remove());
  await assertFails(db.ref('arena/rooms/' + 'A'.repeat(65)).set(1));
  // arenadan tashqariga — yo'q
  await assertFails(db.ref('meta/x').set(1));
  await assertFails(db.ref('chat').get());
  await assertFails(db.ref('site/x').set(1));
});

run('a guest token (PIN live rooms, duel links) can play in the arena', async () => {
  const db = guest();
  await assertSucceeds(db.ref('arena/edu/123456/p/g1').set({ n: 'Mehmon', at: 1 }));
  await assertSucceeds(db.ref('arena/edu/123456/a/0/g1').set({ c: 1, t: 1 }));
  await assertSucceeds(db.ref('arena/edu/123456/meta').get());
  await assertFails(db.ref('arena/evil/x').set(1));
});

run('the teacher keeps full control of the arena, chat and media', async () => {
  const db = teacher();
  await assertSucceeds(db.ref('arena').remove());
  await assertSucceeds(db.ref('chat').get());
  await assertSucceeds(db.ref('chat').remove());
  await assertSucceeds(db.ref('media').remove());
  await assertSucceeds(db.ref('meta/pollvotes').remove());
});

run(
  'the student list is closed to everyone but the teacher (the site server reads it)',
  async () => {
    await assertFails(nobody().ref('students').get());
    await assertFails(nobody().ref('students/s1').get());
    await assertFails(anon().ref('students').get());
    await assertFails(user().ref('students').get());
    await assertSucceeds(teacher().ref('students').get());
    await assertFails(nobody().ref('priv').get());
    await assertFails(nobody().ref('keys').get());
  },
);

run('an anonymous account can register only a real-looking student record', async () => {
  const ctx = (uid: string) =>
    env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).database();
  const claim = (uid: string, sid: string, key: string) =>
    ctx(uid)
      .ref()
      .update({ ['keys/' + sid]: key, ['owners/' + sid + '/' + uid]: key });
  // kalit juda uzun bo'lsa — rad
  await assertFails(claim('a0', 'sx0', 'k'.repeat(201)));
  await assertSucceeds(claim('a1', 'sx1', 'key-1'));
  const ok = { name: 'Ali', surname: 'Valiyev', status: 'pending', at: 1, total: 0 };
  // ismsiz, juda uzun ism yoki guruh — rad
  await assertFails(
    ctx('a1').ref('students/sx1').set({ login: 'victim@example.com', password: 'p' }),
  );
  await assertFails(
    ctx('a1')
      .ref('students/sx1')
      .set({ ...ok, name: 'x'.repeat(81) }),
  );
  await assertFails(
    ctx('a1')
      .ref('students/sx1')
      .set({ ...ok, group: 'g'.repeat(61) }),
  );
  await assertSucceeds(ctx('a1').ref('students/sx1').set(ok));
  // o'z yozuvini yangilaydi; boshqa birovning yozuviga — yo'q
  await assertSucceeds(ctx('a1').ref('students/sx1/total').set(5));
  // eski sahifa ballni ism-familiya bilan birga yuboradi (PATCH) — qabul qilinadi
  await assertSucceeds(
    ctx('a1')
      .ref('students/sx1')
      .update({
        name: 'Ali',
        surname: 'Valiyev',
        total: 6,
        'prog/m1/sl/1': 1,
        topics: { m1: { p: 1 } },
      }),
  );
  await assertFails(ctx('a1').ref('students/sx1/name').set(''));
  await assertFails(
    ctx('a1')
      .ref('students/sx1')
      .update({ group: 'g'.repeat(61) }),
  );
  await assertFails(ctx('a2').ref('students/sx1/total').set(9));
  // yopiq bo'limda faqat email
  await assertSucceeds(ctx('a1').ref('priv/sx1/email').set('ali@example.com'));
  await assertFails(ctx('a1').ref('priv/sx1/card').set('4111 1111 1111 1111'));
  await assertFails(ctx('a1').ref('priv/sx1/email').set('e'.repeat(121)));
});
