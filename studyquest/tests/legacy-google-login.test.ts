import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { expect, it } from 'vitest';
import { adaptStudentRegistration } from '../scripts/legacy-credentials.mjs';

/* 🔗 Google bilan kirish talaba tizimida: kirish oynasi window.SQ_GLINK = {id, code, token} beradi — profil id
   bo'yicha olinadi, server (/api/student-login) Google tokenini tekshirib egalikni beradi, kirish 1111 seansidagidek
   («shared1111» belgisi) yakunlanadi. Boshqa parol yoki boshqa kod bilan bu yo'l ochilmaydi. */
const source = adaptStudentRegistration(
  fs.readFileSync(path.resolve(__dirname, '../../rt-engine.js'), 'utf8'),
);
function fn(name: string) {
  const start = source.indexOf('function ' + name + '(');
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(name);
}

function engine(ok: boolean) {
  const sent: { url: string; body: any; auth: string }[] = [];
  const context = vm.createContext({
    cloudOn: true,
    BASE: 'https://db.example',
    SQ_SAFAIL: false,
    SEC: false,
    T: (uz: string) => uz,
    setTimeout: (f: () => void) => f(),
    window: {
      SQ_GLINK: { id: 'gozal', code: 'g-secret-code-link', token: 'google-id-token' },
    } as Record<string, unknown>,
    document: { getElementById: () => null },
    cloudList: (cb: (a: unknown[]) => void) =>
      cb([
        { id: 'gozal', name: 'Go‘zal', surname: "Jo'rayeva", status: 'ok' },
        { id: 'ali1', name: 'Ali', surname: 'Valiyev', status: 'ok' },
      ]),
    saToken: (_make: boolean, cb: (t: string) => void) => cb('anon-token'),
    claimOwn: (_id: string, _k: string, cb: (ok: boolean) => void) => cb(false),
    fetch: (url: string, init: { body: string; headers: Record<string, string> }) => {
      sent.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization });
      return Promise.resolve({ ok, json: async () => ({}) });
    },
  });
  vm.runInContext(
    ['nrm', 'hash32', 'pkey', 'pinOk', 'passwordOk', 'sqBusy', 'findMe'].map(fn).join('\n'),
    context,
  );
  return { context: context as any, sent };
}
const login = (e: any, n: string, sn: string, pin: string) =>
  new Promise<{ hit: any; key: any }>((resolve) =>
    e.findMe(n, sn, pin, (hit: unknown, key: unknown) => resolve({ hit, key })),
  );

it('a linked Google sign-in opens the profile by id through the server, once', async () => {
  const { context, sent } = engine(true);
  // ism qanday yozilgani muhim emas — profil id bo'yicha
  const r = await login(context, 'Go', 'zal', 'g-secret-code-link');
  expect(r.hit?.id).toBe('gozal');
  expect(r.key).toBe('shared1111');
  expect(sent).toEqual([
    {
      url: '/api/student-login',
      body: { id: 'gozal', google: 'google-id-token' },
      auth: 'Bearer anon-token',
    },
  ]);
  // kod bir martalik
  expect(context.window.SQ_GLINK).toBeNull();
  expect((await login(context, 'Go', 'zal', 'g-secret-code-link')).hit).toBeNull();
});

it('the server refusing the Google link means no sign-in; another password never uses this path', async () => {
  const refused = engine(false);
  expect((await login(refused.context, 'Go', 'zal', 'g-secret-code-link')).hit).toBeNull();
  const other = engine(true);
  expect((await login(other.context, 'Go‘zal', "Jo'rayeva", 'wrong-password-1')).hit).toBeNull();
  expect(other.sent).toEqual([]);
  expect(other.context.window.SQ_GLINK).not.toBeNull();
});
