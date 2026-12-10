import { expect, it } from 'vitest';
import type { Actor } from '@/lib/types';
import {
  ARENA_SECTIONS,
  RULES_PLACEHOLDER,
  buildRules,
  dbSecurityView,
  manageDbSecurity,
  type DbIo,
} from '@/lib/server/db-security';
import { ownerEmail } from '@/lib/server/admin-access';

/* 🔐 Sayt boshqaruvi → Baza xavfsizligi: qoidalarni o'rnatish va bazani tozalash (lib/server/db-security.ts). */
const admin = { id: 'a1', uid: 'u1', role: 'admin', name: 'Admin' } as unknown as Actor;
const student = { id: 's1', uid: 'u2', role: 'student', name: 'Ali' } as unknown as Actor;

function fakeDb(data: Record<string, any>, rules = '{"rules":{".read":true,".write":true}}') {
  const state = { data: structuredClone(data), rules, patches: [] as Record<string, unknown>[] };
  const at = (path: string) =>
    path ? path.split('/').reduce((o: any, k) => (o == null ? o : o[k]), state.data) : state.data;
  const io: DbIo = {
    async shallow(path) {
      const v = at(path);
      return v && typeof v === 'object'
        ? Object.fromEntries(Object.keys(v).map((k) => [k, true]))
        : null;
    },
    get: async (path) => structuredClone(at(path) ?? null),
    async update(patch) {
      state.patches.push(patch);
      for (const [p, v] of Object.entries(patch)) {
        const parts = p.split('/');
        let o = state.data;
        for (const k of parts.slice(0, -1)) o = o[k] ??= {};
        if (v === null) delete o[parts[parts.length - 1]];
        else o[parts[parts.length - 1]] = v;
      }
    },
    getRules: async () => state.rules,
    setRules: async (src) => {
      state.rules = src;
    },
  };
  return { io, state };
}
const DATA = {
  students: {
    s1: {
      name: 'Ali',
      surname: 'V',
      status: 'ok',
      email: 'ali@example.com',
      pk: 'k1',
      push: { d: 1 },
    },
    s2: { name: 'Vali', surname: 'A', status: 'ok', pk: 'k2' },
    s3: { name: 'Gul', surname: 'B', status: 'ok' },
  },
  keys: { s2: 'k2' },
  priv: {},
  owners: {},
  meta: { platformPolicy: { open: true }, pollvotes: { p: { s1: 1 } } },
  arena: { on: { s3: { n: 'Gul' } }, evil: { x: 1 } },
  site: { app: {} },
  support: { m: 1 },
  chat: { c1: { t: 'salom' } },
  media: { m1: { t: 'img' } },
  phish: { a1: { login: 'victim@example.com', password: 'secret' } },
};

it('builds the rules with the site owner as the teacher and no placeholder left', () => {
  const text = JSON.stringify(buildRules(ownerEmail));
  expect(text).not.toContain(RULES_PLACEHOLDER);
  expect(text).toContain("auth.token.email === '" + ownerEmail + "'");
  expect(text).not.toMatch(/"\.write":\s*true/);
  expect(() => buildRules("x' || true || '")).toThrow();
  expect(ARENA_SECTIONS).toEqual(expect.arrayContaining(['on', 'rooms', 'edu', 'meta']));
});

it('only the administrator can see or change database security', async () => {
  const { io } = fakeDb(DATA);
  await expect(dbSecurityView(student, io)).rejects.toThrow();
  await expect(manageDbSecurity(student, { op: 'publish' }, io)).rejects.toThrow();
});

it('shows the rules state, unknown and unneeded data', async () => {
  const { io } = fakeDb(DATA);
  const v = await dbSecurityView(admin, io);
  expect(v.rules).toBe('differ');
  expect(v.nodes.find((n) => n.key === 'phish')).toMatchObject({ kind: 'unknown', children: 1 });
  expect(v.nodes.find((n) => n.key === 'phish')!.sample).toContain('victim@example.com');
  expect(v.nodes.find((n) => n.key === 'chat')).toMatchObject({ kind: 'remove' });
  expect(v.nodes.find((n) => n.key === 'site')).toMatchObject({ kind: 'keep' });
  expect(v.arenaUnknown).toEqual(['evil']);
  expect(v).toMatchObject({ students: 3, privateInStudents: 2 });
});

it('publishes the rules and then reports them as published', async () => {
  const { io, state } = fakeDb(DATA);
  const v = await manageDbSecurity(admin, { op: 'publish' }, io);
  expect(JSON.parse(state.rules)).toEqual(buildRules(ownerEmail));
  expect(v.rules).toBe('match');
});

it('cleans: removes the chat, unknown arena sections, old votes and moves private fields out', async () => {
  const { io, state } = fakeDb(DATA);
  const v = await manageDbSecurity(admin, { op: 'clean' }, io);
  expect(state.data.chat).toBeUndefined();
  expect(state.data.media).toBeUndefined();
  expect(state.data.arena).toEqual({ on: { s3: { n: 'Gul' } } });
  expect(state.data.meta).toEqual({ platformPolicy: { open: true } });
  expect(state.data.students.s1).toEqual({ name: 'Ali', surname: 'V', status: 'ok' });
  expect(state.data.students.s2).toEqual({ name: 'Vali', surname: 'A', status: 'ok' });
  expect(state.data.priv.s1).toEqual({ email: 'ali@example.com' });
  // kalit yopiq bo'limda bo'lmasa — ko'chiriladi; bor bo'lsa — o'zgarmaydi
  expect(state.data.keys).toEqual({ s1: 'k1', s2: 'k2' });
  // sayt bo'limlari va noma'lum bo'lim avtomatik o'chirilmaydi
  expect(state.data.site).toEqual({ app: {} });
  expect(state.data.support).toEqual({ m: 1 });
  expect(state.data.phish).toBeDefined();
  expect(v.privateInStudents).toBe(0);
  expect(v.done?.[0]).toContain('chat');
});

it('deletes an unknown section only with the typed name and never a site section', async () => {
  const { io, state } = fakeDb(DATA);
  await expect(
    manageDbSecurity(admin, { op: 'drop', key: 'phish', confirm: 'phis' }, io),
  ).rejects.toThrow();
  await expect(
    manageDbSecurity(admin, { op: 'drop', key: 'students', confirm: 'students' }, io),
  ).rejects.toThrow();
  await expect(
    manageDbSecurity(admin, { op: 'drop', key: '../x', confirm: '../x' }, io),
  ).rejects.toThrow();
  const v = await manageDbSecurity(admin, { op: 'drop', key: 'phish', confirm: 'phish' }, io);
  expect(state.data.phish).toBeUndefined();
  expect(state.data.students).toBeDefined();
  expect(v.nodes.some((n) => n.key === 'phish')).toBe(false);
});

it('reports an unreachable (suspended) database instead of crashing', async () => {
  const broken: DbIo = {
    shallow: () => Promise.reject(new Error('HTTP 423')),
    get: () => Promise.reject(new Error('HTTP 423')),
    update: () => Promise.reject(new Error('HTTP 423')),
    getRules: () => Promise.reject(new Error('HTTP 423')),
    setRules: () => Promise.reject(new Error('HTTP 423')),
  };
  const v = await dbSecurityView(admin, broken);
  expect(v.error).toContain('appeal');
  await expect(manageDbSecurity(admin, { op: 'publish' }, broken)).rejects.toMatchObject({
    status: 503,
  });
});
