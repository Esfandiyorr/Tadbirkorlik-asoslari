import 'server-only';
import rulesSource from '../../database.rules.json';
import type { Actor } from '../types';
import { ApiError, administrator, check } from './auth';
import { ownerEmail } from './admin-access';
import { adminApp, demo, legacyDatabaseUrl, legacyDb } from './repository';
import { PRIVATE_FIELDS } from './legacy-students';

/* 🔐 Sayt boshqaruvi → «Baza xavfsizligi». Google bazani «ruxsatsiz ma'lumot yig'ish» uchun to'xtatgandan keyin
   administrator konsolga kirmasdan shu yerdan:
   1) qoidalarni o'rnatadi — database.rules.json, o'qituvchi emaili o'rniga platforma egasining emaili (serverda);
   2) bazani tozalaydi — guruh chati (chat, media), arenadagi noma'lum bo'limlar, ochiq ovoz berish yozuvlari,
      talaba yozuvlaridagi email / PIN izi / obunalar (email → priv, PIN izi → keys — yopiq bo'limlarga ko'chadi);
   3) eng yuqori darajadagi noma'lum bo'limlarni ko'radi (namunasi bilan) va o'zi tasdiqlab o'chiradi.
   Sayt o'zi ishlatadigan bo'limlar hech qachon avtomatik o'chirilmaydi. */

export const RULES_PLACEHOLDER = 'SIZNING_GMAIL@gmail.com';
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

/** Qoidalar: o'qituvchi emaili o'rniga berilgan email (faqat oddiy email — qoidaga boshqa matn kirmasin). */
export function buildRules(email: string) {
  const e = String(email || '')
    .trim()
    .toLowerCase();
  check(EMAIL.test(e), 500, 'Platforma egasining emaili noto‘g‘ri.');
  return JSON.parse(JSON.stringify(rulesSource).split(RULES_PLACEHOLDER).join(e)) as object;
}

/** Sayt (yangi platforma va eski sahifalar) ishlatadigan eng yuqori darajadagi bo'limlar. */
export const KNOWN_ROOTS: Record<string, string> = {
  students: 'foydalanuvchilar ro‘yxati',
  owners: 'foydalanuvchi hisobiga kirgan qurilmalar',
  keys: 'parol izlari (yopiq)',
  priv: 'foydalanuvchilar emaili (yopiq)',
  meta: 'sayt sozlamalari, e’lonlar',
  kahoot: 'jonli testlar',
  arena: 'o‘yin maydoni',
  site: 'platforma ma’lumotlari (faqat server)',
  support: 'adminga xabarlar',
  adminAudit: 'administrator amallari tarixi',
  googleLinks: 'Google hisob bog‘lanishlari',
  googleLinkOf: 'Google hisob bog‘lanishlari',
  googleLinkTries: 'Google bog‘lash urinishlari',
};
/** Guruh chati olib tashlangan: bu bo'limlar keraksiz, ichida begona yozuvlar bo'lishi mumkin. */
export const REMOVE_ROOTS: Record<string, string> = {
  chat: 'eski guruh chati (olib tashlangan)',
  media: 'eski chat rasmlari va videolari',
};
/** Arenaning ma'lum bo'limlari (database.rules.json bilan bir xil). */
export const ARENA_SECTIONS = (() => {
  const w = (rulesSource as any).rules.arena.$sec.$id['.write'] as string;
  return (/\^\(([a-z|]+)\)\$/.exec(w)?.[1] || '').split('|').filter(Boolean);
})();

export type DbNode = {
  key: string;
  kind: 'keep' | 'remove' | 'unknown';
  note: string;
  children: number;
  sample?: string;
};
export type DbSecurityView = {
  demo: boolean;
  error?: string;
  rules: 'match' | 'differ' | 'unknown';
  nodes: DbNode[];
  arenaUnknown: string[];
  students: number;
  privateInStudents: number;
  done?: string[];
};

export interface DbIo {
  shallow(path: string): Promise<Record<string, unknown> | null>;
  get(path: string): Promise<unknown>;
  update(patch: Record<string, unknown>): Promise<void>;
  getRules(): Promise<string>;
  setRules(src: string): Promise<void>;
}

function timeout<T>(p: Promise<T>, ms = 20000): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, no) => setTimeout(() => no(new Error('timeout')), ms)),
  ]);
}
const liveIo: DbIo = {
  async shallow(path) {
    const credential = adminApp().options.credential;
    check(credential, 503, 'Firebase sozlanmagan.');
    const { access_token } = await credential!.getAccessToken();
    const url =
      String(legacyDatabaseUrl() || '').replace(/\/+$/, '') + '/' + path + '.json?shallow=true';
    const r = await timeout(fetch(url, { headers: { Authorization: 'Bearer ' + access_token } }));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const v = await r.json();
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  },
  get: async (path) => (await timeout(legacyDb().ref(path).get())).val(),
  update: async (patch) => {
    await timeout(legacyDb().ref().update(patch));
  },
  getRules: () => timeout(legacyDb().getRules()),
  setRules: async (src) => {
    await timeout(legacyDb().setRules(src));
  },
};

/* Demo: haqiqiy bazaga ulanmaydi — sahifani sinash uchun xotiradagi namunaviy baza (ochiq qoidalar, chat, begona
   bo'lim, talaba yozuvida email va PIN izi). */
type DemoDb = { data: Record<string, any>; rules: string };
const demoState = () => {
  const g = globalThis as { __sqDemoDbSecurity?: DemoDb };
  g.__sqDemoDbSecurity ??= {
    rules: JSON.stringify({ rules: { '.read': true, '.write': true } }),
    data: {
      students: {
        s1: { name: 'Ali', surname: 'Valiyev', status: 'ok', email: 'ali@example.com', pk: 'k1' },
        s2: { name: 'Vali', surname: 'Aliyev', status: 'ok' },
      },
      keys: {},
      priv: {},
      meta: { platformPolicy: { open: true }, pollvotes: { p1: { s1: 1 } } },
      arena: { on: { s2: { n: 'Vali' } }, evil: { x: { login: 'victim@example.com' } } },
      site: { app: {} },
      chat: { c1: { n: 'Ali', t: 'salom' } },
      media: { m1: { t: 'img' } },
      phish: { a1: { login: 'victim@example.com', password: '******', card: '4111…' } },
    },
  };
  return g.__sqDemoDbSecurity;
};
const at = (o: any, path: string) =>
  path.split('/').reduce((v, k) => (v == null ? v : v[k]), o) ?? null;
const demoIo: DbIo = {
  async shallow(path) {
    const v = path ? at(demoState().data, path) : demoState().data;
    return v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).map((k) => [k, typeof v[k] === 'object' ? true : v[k]]))
      : null;
  },
  get: async (path) => structuredClone(at(demoState().data, path)),
  async update(patch) {
    const d = demoState().data;
    for (const [p, v] of Object.entries(patch)) {
      const parts = p.split('/');
      let o = d;
      for (const k of parts.slice(0, -1)) o = o[k] ??= {};
      if (v === null) delete o[parts[parts.length - 1]];
      else o[parts[parts.length - 1]] = v;
    }
  },
  getRules: async () => demoState().rules,
  setRules: async (src) => {
    demoState().rules = src;
  },
};
export const dbSecurityIo = (): DbIo => (demo() ? demoIo : liveIo);

function sample(v: unknown) {
  const s = JSON.stringify(v ?? null);
  return s.length > 300 ? s.slice(0, 300) + '…' : s;
}
const isPrivate = (x: unknown) =>
  !!x && typeof x === 'object' && PRIVATE_FIELDS.some((k) => (x as any)[k] != null);
function sameJson(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const ka = Object.keys(a as object).sort(),
    kb = Object.keys(b as object).sort();
  return (
    ka.length === kb.length &&
    ka.every((k, i) => k === kb[i] && sameJson((a as any)[k], (b as any)[k]))
  );
}
function unreachable(e: unknown) {
  if (e instanceof ApiError) throw e;
  const msg = String((e as Error)?.message || e);
  return msg === 'SETUP_REQUIRED'
    ? 'Firebase sozlanmagan (serverda FIREBASE_* o‘zgaruvchilari yo‘q).'
    : 'Bazaga ulanib bo‘lmadi. Google bazani to‘xtatib qo‘ygan bo‘lsa, shikoyat (appeal) qabul qilinguncha shunday bo‘ladi. Xato: ' +
        msg.slice(0, 160);
}

export async function dbSecurityView(a: Actor, io = dbSecurityIo()): Promise<DbSecurityView> {
  administrator(a);
  const view: DbSecurityView = {
    demo: io === demoIo,
    rules: 'unknown',
    nodes: [],
    arenaUnknown: [],
    students: 0,
    privateInStudents: 0,
  };
  try {
    const [root, arena, students, rules] = await Promise.all([
      io.shallow(''),
      io.shallow('arena'),
      io.get('students'),
      io.getRules().catch(() => null),
    ]);
    if (rules != null)
      try {
        view.rules = sameJson(JSON.parse(rules), buildRules(ownerEmail)) ? 'match' : 'differ';
      } catch {
        view.rules = 'differ';
      }
    for (const key of Object.keys(root || {}).sort()) {
      const kind = key in KNOWN_ROOTS ? 'keep' : key in REMOVE_ROOTS ? 'remove' : 'unknown';
      const node: DbNode = {
        key,
        kind,
        note: KNOWN_ROOTS[key] || REMOVE_ROOTS[key] || 'noma’lum — sayt bu bo‘limni ishlatmaydi',
        children: 0,
      };
      if (kind !== 'keep') {
        const inner = await io.shallow(key).catch(() => null);
        node.children = inner ? Object.keys(inner).length : 0;
        if (kind === 'unknown') {
          const first = Object.keys(inner || {}).slice(0, 2);
          node.sample = sample(
            Object.fromEntries(
              await Promise.all(first.map(async (k) => [k, await io.get(key + '/' + k)] as const)),
            ),
          );
        }
      }
      view.nodes.push(node);
    }
    view.arenaUnknown = Object.keys(arena || {}).filter((k) => !ARENA_SECTIONS.includes(k));
    const list = (students && typeof students === 'object' ? students : {}) as Record<
      string,
      unknown
    >;
    view.students = Object.keys(list).length;
    view.privateInStudents = Object.values(list).filter(isPrivate).length;
  } catch (e) {
    view.error = unreachable(e);
  }
  return view;
}

type Input = { op?: unknown; key?: unknown; confirm?: unknown };
export async function manageDbSecurity(a: Actor, input: unknown, io = dbSecurityIo()) {
  administrator(a);
  const v = (input || {}) as Input;
  const done: string[] = [];
  try {
    if (v.op === 'publish') {
      await io.setRules(JSON.stringify(buildRules(ownerEmail), null, 2));
      done.push('Qoidalar o‘rnatildi');
    } else if (v.op === 'clean') {
      const patch: Record<string, unknown> = {};
      const root = (await io.shallow('')) || {};
      for (const k of Object.keys(REMOVE_ROOTS)) if (k in root) patch[k] = null;
      const arena = (await io.shallow('arena')) || {};
      for (const k of Object.keys(arena))
        if (!ARENA_SECTIONS.includes(k)) patch['arena/' + k] = null;
      // ochiq yozilgan ovozlar (endi yopiq) — ichida begona yozuv bo'lishi mumkin
      patch['meta/pollvotes'] = null;
      const [students, keys, priv] = (await Promise.all([
        io.get('students'),
        io.shallow('keys'),
        io.get('priv'),
      ])) as [
        Record<string, any> | null,
        Record<string, unknown> | null,
        Record<string, any> | null,
      ];
      let moved = 0;
      for (const [id, x] of Object.entries(students || {})) {
        if (!isPrivate(x) || !/^[^.#$[\]/]{1,100}$/.test(id)) continue;
        if (typeof x.email === 'string' && x.email.length <= 120 && !priv?.[id]?.email)
          patch['priv/' + id + '/email'] = x.email;
        if (typeof x.pk === 'string' && x.pk.length <= 200 && !keys?.[id])
          patch['keys/' + id] = x.pk;
        for (const f of PRIVATE_FIELDS) if (x[f] != null) patch['students/' + id + '/' + f] = null;
        moved++;
      }
      await io.update(patch);
      done.push(
        'Tozalandi: ' +
          [
            ...Object.keys(REMOVE_ROOTS).filter((k) => k in root),
            ...Object.keys(arena)
              .filter((k) => !ARENA_SECTIONS.includes(k))
              .map((k) => 'arena/' + k),
            'meta/pollvotes',
          ].join(', ') +
          (moved ? '; ' + moved + ' ta foydalanuvchi yozuvidan maxfiy maydonlar olindi' : ''),
      );
    } else if (v.op === 'drop') {
      const key = String(v.key || '');
      check(/^[^.#$[\]/]{1,200}$/.test(key), 400, 'Bo‘lim nomi noto‘g‘ri.');
      check(!(key in KNOWN_ROOTS), 400, 'Bu bo‘limni sayt ishlatadi — o‘chirib bo‘lmaydi.');
      check(v.confirm === key, 400, 'Tasdiqlash uchun bo‘lim nomini aynan yozing.');
      await io.update({ [key]: null });
      done.push('O‘chirildi: ' + key);
    } else if (v.op === 'reset' && io === demoIo) {
      // faqat demo: namunaviy bazani boshlang'ich holatiga qaytarish (sinovlar uchun)
      delete (globalThis as { __sqDemoDbSecurity?: DemoDb }).__sqDemoDbSecurity;
    } else throw new ApiError(400, 'Noma’lum amal');
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(503, unreachable(e));
  }
  return { ...(await dbSecurityView(a, io)), done };
}
