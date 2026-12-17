import { ModuleDisabled } from './mode';

/* 🔌 Mustaqil rejimda asl (Firebase Realtime Database) baza ulanmaydi. Eski kod yo'li legacyDb() ni chaqirsa,
   u shu «o'chirilgan» obyektni oladi: ref()/child()/orderByChild() kabi zanjirlar ishlaydi, lekin har bir
   o'qish yoki yozish (get, once, set, update, remove, transaction, push) ModuleDisabled bilan rad etiladi.
   `.catch(() => null)` bilan yozilgan ixtiyoriy o'qishlar jim davom etadi, qolganlari API'da 404 MODULE_DISABLED.
   Hech qanday tarmoq so'rovi yuborilmaydi. */

const TERMINAL = new Set([
  'get',
  'once',
  'set',
  'update',
  'remove',
  'transaction',
  'push',
  'setWithPriority',
  'setPriority',
]);

export function disabledLegacyDb(): unknown {
  const reject = () => Promise.reject(new ModuleDisabled('legacy-db'));
  const node: object = new Proxy(function disabled() {}, {
    get(_target, prop) {
      if (typeof prop === 'symbol' || prop === 'then') return undefined;
      if (TERMINAL.has(prop)) return reject;
      if (prop === 'key') return null;
      return () => node;
    },
    apply: () => node,
  });
  return node;
}
