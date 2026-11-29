import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { expect, it } from 'vitest';

/* 🔑 Talaba dvigateli ballni saqlaganda parol turi va tuzini (authVersion, pwSalt) yubormaydi. Aks holda parol
   almashtirilgach ochiq qolgan eski dars sahifasi yangi parolni eskisiga qaytarib, talaba kira olmay qolardi. */
const source = fs.readFileSync(path.resolve(__dirname, '../../rt-engine.js'), 'utf8');
function fn(name: string) {
  const start = source.indexOf('function ' + name + '(');
  let depth = 0;
  for (let i = source.indexOf('{', start); i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(name);
}

it('saving progress never sends the password version or salt', () => {
  const sent: { url: string; body: Record<string, unknown> }[] = [];
  const context = vm.createContext({
    cloudOn: true,
    BASE: 'https://db.example',
    DEAD: false,
    // eski nusxa: sahifa ochilganda 1111 bilan kirilgan edi
    S: { id: 'alice', name: 'Ali', surname: 'Valiyev', authVersion: 1, pwSalt: '' },
    P: { total: 42 },
    staleTab: () => false,
    rec: () => ({ id: 'alice', total: 42, authVersion: 1, pwSalt: '' }),
    progPaths: () => ({ 'prog/m1/sl/1': 1 }),
    fetch: (url: string, init: { body: string }) => {
      sent.push({ url, body: JSON.parse(init.body) });
      return Promise.resolve({ status: 200 });
    },
  });
  vm.runInContext(fn('cloudSave'), context);
  (context as unknown as { cloudSave: () => void }).cloudSave();
  expect(sent).toHaveLength(1);
  expect(sent[0].body).toMatchObject({ total: 42, 'prog/m1/sl/1': 1 });
  expect(sent[0].body).not.toHaveProperty('authVersion');
  expect(sent[0].body).not.toHaveProperty('pwSalt');
});
