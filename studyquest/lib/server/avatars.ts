import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import {
  AVATAR_ID,
  AVATAR_TOP,
  AVATAR_SHOP_DEFAULT,
  avatarOrderId,
  type AvatarItem,
  type AvatarOrder,
  type AvatarShop,
} from '../avatars';
import { administrator, ApiError, check } from './auth';
import { demo, legacyDb } from './repository';
import { siteGet, siteTransaction, siteUpdate } from './site-content';
import { standalone } from './unistay/mode';
import { moduleOff, moduleOpened } from './admin/gate';
import { activePremium, premiumLooks } from './premium';
import { DEFAULT_LOOK, isLook } from '../premium-look';

/* 🎭 Avatarlar (mukofot): bitta avatar bir vaqtda faqat bitta talabada bo'ladi. Avatar olish huquqi:
     🏆 umumiy reytingda 1–10-o'rin, ✅ administrator ruxsati, 💎 obuna (premium) yoki 💳 sotib olingan muddat.
   Huquq tugasa (top-10 dan tushdi, obuna yoki sotib olingan muddat tugadi) — avatar AVTOMATIK bo'shatiladi:
   egalik yozuvi o'chiriladi (talaba keyin qaytib kirsa ham avtomatik qaytmaydi) va talabaga bir marta xabar chiqadi.
   Asl bazada, faqat server yozadi: meta/avatars/own/<avatar> = {s: <talaba>, at}, meta/avatars/allow/<talaba> = vaqt.
   Mustaqil rejimda (UZCLOUD) shu ikkisi site/avatarStore ichida, PostgreSQL'da.
   site/* (brauzerlar tegolmaydi):
     site/avatarPass/<talaba>   = {uid, name, until, at, by}  — eski xarid muddati;
     site/avatarOrders/<talaba> = {order?, pass?, history?} — so‘rov, muddat va to‘lov tarixi;
     site/avatarShop            = {on, price, days, how}       — narx, muddat va to'lov yo'riqnomasi;
     site/avatarGone/<talaba>   = {a, at}                      — «avataringiz bo'shatildi» xabari. */

type Claim = { s: string; at: number };
type Pass = { uid: string; name: string; until: number; at: number; by: string };
type ReviewedAvatarPayment = AvatarOrder & {
  status: 'approved' | 'rejected';
  decidedAt: number;
};
type AvatarPurchase = {
  order?: AvatarOrder;
  pass?: Pass | false;
  history?: Record<string, ReviewedAvatarPayment>;
};
type StoredPurchase = AvatarPurchase | AvatarOrder;
function purchase(raw?: StoredPurchase | null): AvatarPurchase {
  return raw && 'uid' in raw ? { order: raw } : raw || {};
}
type Gone = { a: string; at: number };
export type AvatarStore = {
  own: Record<string, Claim>;
  allow: Record<string, number>;
  /** talaba id → obuna tugash vaqti (faqat amaldagilar) */
  premium?: Record<string, number>;
  /** talaba id → sotib olingan muddat tugash vaqti */
  pass?: Record<string, number>;
  gone?: Record<string, Gone>;
  /** oxirgi yo'qotilgan avatar tanlovi (muddatsiz) — huquqi qaytsa, shu rasm qaytariladi (12) */
  kept?: Record<string, Gone>;
  orders?: Record<string, AvatarOrder>;
  shop?: AvatarShop;
  /** 💎 obunachilar tanlagan profil bezagi: foydalanuvchi kaliti → bezak */
  looks?: Record<string, string>;
};
export type BoardRow = { id: string; name: string; classId: string; academicPoints: number };

const memory = ((globalThis as { __sqAvatars?: AvatarStore }).__sqAvatars ??= {
  own: {},
  allow: {},
});
const STUDENT = /^[A-Za-z0-9_-]{1,120}$/;
const TAKEN = 'Bu avatarni boshqa odam tanlagan. Boshqasini tanlang.';
const DAY = 86400000;
/** «Avataringiz bo'shatildi» xabari shuncha vaqt ko'rinadi (yangi avatar tanlaganda darhol yo'qoladi). */
const GONE_SHOWN = 14 * DAY;
const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const adminAvatarPath = (id: string) => 'adminAvatar/' + keyOf(id);
const purchasePath = (uid: string) => 'avatarOrders/' + keyOf(uid);
const legacyPass = (uid: string) => siteGet<Pass>('avatarPass/' + keyOf(uid));

function normalizeShop(raw: Partial<AvatarShop> | null): AvatarShop {
  const d = Math.round(Number(raw?.days));
  return {
    on: raw?.on !== false,
    price: typeof raw?.price === 'string' ? raw.price.trim().slice(0, 80) : '',
    days: Number.isFinite(d) && d >= 1 && d <= 365 ? d : AVATAR_SHOP_DEFAULT.days,
    how: typeof raw?.how === 'string' ? raw.how.trim().slice(0, 600) : '',
  };
}

/* 🐘 Mustaqil rejim: egalik va ruxsatlar PostgreSQL'da. */
type OwnStore = Partial<Pick<AvatarStore, 'own' | 'allow'>>;
const ownRef = (path = '') => 'avatarStore' + (path && '/' + path);
/** Egalik ro'yxatini tranzaksiyada o'zgartirish (change undefined qaytarsa — yozilmaydi). */
async function changeOwn(
  change: (own: Record<string, Claim>) => Record<string, Claim> | undefined,
): Promise<boolean> {
  if (standalone()) {
    let ok = true;
    await siteTransaction<Record<string, Claim>>(ownRef('own'), (cur) => {
      const next = change(cur || {});
      if (next === undefined) ok = false;
      return next as Record<string, Claim>;
    });
    return ok;
  }
  const r = await legacyDb()
    .ref('meta/avatars/own')
    .transaction((cur: Record<string, Claim> | null) => change(cur || {}));
  return r.committed;
}

export async function readAvatars(now = Date.now()): Promise<AvatarStore> {
  const [base, premium, passes, gone, purchases, shop, looks] = await Promise.all([
    demo()
      ? Promise.resolve({ own: { ...memory.own }, allow: { ...memory.allow } })
      : standalone()
        ? siteGet<OwnStore>(ownRef()).then((v) => v || {})
        : legacyDb()
            .ref('meta/avatars')
            .get()
            .then((s) => (s.val() || {}) as OwnStore),
    activePremium(now).catch(() => ({})),
    siteGet<Record<string, Pass>>('avatarPass').catch(() => null),
    siteGet<Record<string, Gone>>('avatarGone').catch(() => null),
    siteGet<Record<string, StoredPurchase>>('avatarOrders').catch(() => null),
    siteGet<Partial<AvatarShop>>('avatarShop').catch(() => null),
    premiumLooks().catch(() => ({})),
  ]);
  const pass: Record<string, number> = {};
  for (const p of Object.values(passes || {}))
    if (p?.uid && Number(p.until) > 0) pass[p.uid] = +p.until;
  const orders: Record<string, AvatarOrder> = {};
  for (const [key, raw] of Object.entries(purchases || {})) {
    const record = purchase(raw);
    if (record.order?.uid) orders[record.order.uid] = record.order;
    if (record.pass !== undefined) {
      const previous = passes?.[key];
      if (previous?.uid) delete pass[previous.uid];
      if (record.pass) pass[record.pass.uid] = record.pass.until;
    }
  }
  return {
    own: base.own || {},
    allow: base.allow || {},
    premium,
    pass,
    gone: Object.fromEntries(
      Object.entries(gone || {}).filter(([, g]) => g?.a && now - Number(g.at) < GONE_SHOWN),
    ),
    kept: gone || {},
    orders,
    // to'lov moduli yopiq bo'lsa — sotib olish ham yopiq
    shop: { ...normalizeShop(shop), ...(moduleOff('payments') ? { on: false } : {}) },
    looks,
  };
}

function rules(board: BoardRow[], store: AvatarStore, catalog: AvatarItem[], now = Date.now()) {
  const top = new Set(board.slice(0, AVATAR_TOP).map((r) => r.id));
  const premium = (id: string) => (store.premium?.[id] || 0) > now;
  const pass = (id: string) => (store.pass?.[id] || 0) > now;
  const eligible = (id: string) => top.has(id) || !!store.allow[id] || premium(id) || pass(id);
  // Faqat hozir huquqi bor egalar hisobga olinadi. Yashirilgan avatar hech kimda ko'rinmaydi.
  const owners: Record<string, string> = {};
  for (const { id, off } of catalog) {
    if (off) continue;
    const c = store.own[id];
    if (c?.s && eligible(c.s)) owners[id] = c.s;
  }
  return { top, eligible, owners, premium, pass };
}

/** ↩️ 12: obuna yoki guruh almashganda rasm tanlovi yo'qolmasin — huquqi qaytgan odamga o'zi tanlagan avatar
    qaytariladi (u hali bo'sh, kutubxonada bor va odam boshqasini tanlamagan bo'lsa). */
async function giveBack(
  board: BoardRow[],
  store: AvatarStore,
  catalog: AvatarItem[],
  now: number,
): Promise<AvatarStore> {
  if (!moduleOpened('my-cabinet') || !Object.keys(store.kept || {}).length) return store;
  const { eligible } = rules(board, store, catalog, now);
  const holders = (own: Record<string, Claim>) => new Set(Object.values(own).map((c) => c?.s));
  const usable = new Set(catalog.filter((x) => !x.off).map((x) => x.id));
  const has = holders(store.own);
  const back = Object.entries(store.kept!)
    .filter(([s, g]) => g?.a && usable.has(g.a) && !store.own[g.a]?.s && !has.has(s) && eligible(s))
    // bitta avatarni ikki kishi yo'qotgan bo'lsa — oxirgi egasiga
    .sort(([, x], [, y]) => y.at - x.at);
  if (!back.length) return store;
  const given: [string, string][] = [];
  const apply = (cur: Record<string, Claim>) => {
    given.length = 0;
    const next = { ...cur },
      busy = holders(cur);
    for (const [s, g] of back) {
      if (next[g.a]?.s || busy.has(s)) continue;
      next[g.a] = { s, at: now };
      busy.add(s);
      given.push([s, g.a]);
    }
    return given.length ? next : undefined;
  };
  if (demo()) memory.own = apply(memory.own) || memory.own;
  else if (!(await changeOwn(apply))) return store;
  await siteUpdate(Object.fromEntries(given.map(([s]) => ['avatarGone/' + s, null])));
  const own = { ...store.own },
    gone = { ...store.gone },
    kept = { ...store.kept };
  for (const [s, a] of given) {
    own[a] = { s, at: now };
    delete gone[s];
    delete kept[s];
  }
  return { ...store, own, gone, kept };
}

/** 🔄 Huquqi tugaganlarning avatarini bo'shatadi (egalik yozuvi o'chadi, talabaga xabar qoladi). Reyting bo'sh
    kelsa (baza javob bermadi) — hech narsa o'chirilmaydi. Yangilangan holatni qaytaradi. */
export async function releaseStale(
  board: BoardRow[],
  store: AvatarStore,
  catalog: AvatarItem[],
  now = Date.now(),
): Promise<AvatarStore> {
  if (!board.length) return store;
  const { eligible } = rules(board, store, catalog, now);
  const stale = Object.entries(store.own).filter(([, c]) => c?.s && !eligible(c.s));
  if (!stale.length) return giveBack(board, store, catalog, now);
  const same = (cur: Record<string, Claim>, [a, c]: [string, Claim]) =>
    cur[a]?.s === c.s && cur[a]?.at === c.at;
  if (demo()) {
    for (const s of stale) if (same(memory.own, s)) delete memory.own[s[0]];
  } else
    await changeOwn((cur) => {
      for (const s of stale) if (same(cur, s)) delete cur[s[0]];
      return cur;
    });
  const gone: Record<string, Gone> = {};
  for (const [a, c] of stale) gone['avatarGone/' + keyOf(c.s)] = { a, at: now };
  await siteUpdate(gone).catch(() => {});
  const own = { ...store.own };
  for (const [a] of stale) delete own[a];
  const notes = { ...store.gone };
  for (const [a, c] of stale) notes[c.s] = { a, at: now };
  const kept = {
    ...store.kept,
    ...Object.fromEntries(stale.map(([a, c]) => [c.s, { a, at: now }])),
  };
  return giveBack(board, { ...store, own, gone: notes, kept }, catalog, now);
}

/** Reyting qatorlariga amaldagi avatarni qo'shadi va talabaning o'z holatini qaytaradi. */
export function avatarView(
  board: BoardRow[],
  store: AvatarStore,
  me: string | undefined,
  catalog: AvatarItem[],
  now = Date.now(),
) {
  const { top, eligible, owners, premium, pass } = rules(board, store, catalog, now);
  const byOwner = Object.fromEntries(Object.entries(owners).map(([a, s]) => [s, a]));
  const shop = store.shop || AVATAR_SHOP_DEFAULT;
  const place = me ? board.findIndex((r) => r.id === me) + 1 : 0;
  return {
    // 💎 obunachi qatori ajralib turadi (tanlagan bezagi bilan)
    leaderboard: board.map((r) => {
      const look = store.looks?.[keyOf(r.id)];
      return {
        ...r,
        ...(byOwner[r.id] ? { avatar: byOwner[r.id] } : {}),
        ...(premium(r.id) ? { pm: isLook(look) ? look : DEFAULT_LOOK } : {}),
      };
    }),
    avatars: {
      owners,
      catalog: catalog.filter((a) => !a.off),
      shop,
      me: me
        ? {
            place,
            top: top.has(me),
            allowed: !!store.allow[me],
            premium: premium(me),
            pass: pass(me) ? store.pass![me] : null,
            can: eligible(me),
            via: top.has(me)
              ? ('top' as const)
              : store.allow[me]
                ? ('allow' as const)
                : premium(me)
                  ? ('premium' as const)
                  : pass(me)
                    ? ('pass' as const)
                    : null,
            avatar: (byOwner[me] as string | undefined) || null,
            lost: (!byOwner[me] && store.gone?.[me]) || null,
            order: store.orders?.[me]?.at || null,
            // sotib olish faqat reytingdagi (tasdiqlangan) talabaga
            canBuy: shop.on && place > 0,
          }
        : null,
    },
  };
}

/** 🙈 Mustaqil rejim: javobda faqat ko'rishga ruxsat berilgan qatorlar qoladi. Boshqa guruhdagi odam tanlagan avatar
    «band» ko'rinadi, kim tanlagani aytilmaydi. */
export function limitBoard<V extends object>(
  view: V,
  seen: (r: { classId: string }) => boolean,
  me: string,
): V {
  const v = view as V & { leaderboard?: BoardRow[]; avatars?: { owners?: Record<string, string> } };
  if (!v.leaderboard || !v.avatars?.owners) return view;
  const leaderboard = v.leaderboard.filter(seen);
  const known = new Set([me, ...leaderboard.map((r) => r.id)]);
  return {
    ...v,
    leaderboard,
    avatars: {
      ...v.avatars,
      owners: Object.fromEntries(
        Object.entries(v.avatars.owners).map(([a, s]) => [a, known.has(s) ? s : 'band']),
      ),
    },
  };
}

/** Administrator o'z avatarini tanlaydi, talabalar uchun ajratilgan avatarlar band bo'lmaydi. */
export async function accountAvatarView(
  a: Actor,
  board: BoardRow[],
  store: AvatarStore,
  catalog: AvatarItem[],
  now = Date.now(),
) {
  const view = avatarView(board, store, a.role === 'teacher' ? undefined : a.id, catalog, now);
  const me = view.avatars.me;
  if (a.role !== 'admin' || !me) return view;
  const selected = await siteGet<string>(adminAvatarPath(a.id));
  return {
    ...view,
    avatars: {
      ...view.avatars,
      me: {
        ...me,
        can: true,
        premium: false,
        via: 'admin' as const,
        avatar: view.avatars.catalog.some(({ id }) => id === selected) ? selected : null,
        lost: null,
        canBuy: false,
      },
    },
  };
}

const pickInput = z.object({ avatar: z.string().regex(AVATAR_ID).nullable() }).strict();

/** Avatar tanlash yoki olib tashlash. Talabalar avatarni tranzaksiya bilan band qiladi. */
export async function pickAvatar(
  a: Actor,
  board: BoardRow[],
  raw: unknown,
  catalog: AvatarItem[],
  now = Date.now(),
) {
  check(
    a.role === 'student' || a.role === 'admin',
    403,
    'Avatarni foydalanuvchi yoki administrator tanlay oladi.',
  );
  const { avatar } = pickInput.parse(raw);
  check(
    !avatar || catalog.some((x) => x.id === avatar && !x.off),
    404,
    'Bu avatar kutubxonada yo‘q.',
  );
  if (a.role === 'admin') {
    await siteUpdate({ [adminAvatarPath(a.id)]: avatar });
    return accountAvatarView(a, board, await readAvatars(now), catalog, now);
  }
  const store = await releaseStale(board, await readAvatars(now), catalog, now);
  const { eligible } = rules(board, store, catalog, now);
  check(
    eligible(a.id),
    403,
    'Avatar umumiy reytingda 1–10-o‘rinlardagi foydalanuvchilarga, obunachilarga va avatarni sotib olganlarga beriladi.',
  );
  const apply = (own: Record<string, Claim>) => {
    const next = { ...own };
    const c = avatar ? next[avatar] : null;
    if (c?.s && c.s !== a.id && eligible(c.s)) throw new ApiError(409, TAKEN);
    for (const id of Object.keys(next)) if (next[id]?.s === a.id) delete next[id];
    if (avatar) next[avatar] = { s: a.id, at: now };
    return next;
  };
  if (demo()) memory.own = apply(memory.own);
  else {
    const done = await changeOwn((current) => {
      try {
        return apply(current);
      } catch {
        return undefined;
      }
    });
    check(done, 409, TAKEN);
  }
  // yangi avatar tanlandi — «bo'shatildi» xabari endi kerak emas
  // (o'zi olib tashlagan bo'lsa ham — keyin o'zi qaytib qolmasin)
  if (store.kept?.[a.id] && (avatar || moduleOpened('my-cabinet')))
    await siteUpdate({ ['avatarGone/' + keyOf(a.id)]: null });
  return avatarView(board, await readAvatars(now), a.id, catalog, now);
}

/* ---------- 💳 avatarni sotib olish ---------- */

/** Sotib olingan muddat (mavjud muddatning ustiga qo'shiladi). Administrator ham, to'lov tizimi (Click) ham chaqiradi. */
export async function grantAvatarPass(
  uid: string,
  name: string,
  days: number,
  by: string,
  now = Date.now(),
) {
  check(STUDENT.test(uid), 400, 'Foydalanuvchi noto‘g‘ri');
  const legacy = await legacyPass(uid);
  const result = await siteTransaction<StoredPurchase>(purchasePath(uid), (raw) => {
    const { order: _, ...record } = purchase(raw);
    return { ...record, pass: extendPass(passOf(record, legacy), uid, name, days, by, now) };
  });
  return purchase(result).pass as Pass;
}

function passOf(record: AvatarPurchase, legacy: Pass | null): Pass | undefined {
  return (record.pass === undefined ? legacy : record.pass) || undefined;
}

function extendPass(
  cur: Pass | undefined,
  uid: string,
  name: string,
  days: number,
  by: string,
  now: number,
): Pass {
  return {
    uid,
    name: name.slice(0, 120),
    until: Math.max(now, Number(cur?.until) || 0) + days * DAY,
    at: now,
    by: by.slice(0, 60),
  };
}

export async function listAvatarPayments(a: Actor) {
  administrator(a);
  const [records, shop] = await Promise.all([
    siteGet<Record<string, StoredPurchase>>('avatarOrders'),
    siteGet<Partial<AvatarShop>>('avatarShop'),
  ]);
  const days = normalizeShop(shop).days;
  return Object.values(records || {}).flatMap((raw) => {
    const { order, history } = purchase(raw);
    const pending =
      order?.uid && typeof order.at === 'number'
        ? [{ ...order, status: 'pending' as const, days: order.days || days }]
        : [];
    return [...pending, ...Object.values(history || {})];
  });
}

export async function reviewAvatarOrder(
  a: Actor,
  p: { op: 'approve' | 'reject'; student: string; orderId: string; days?: number },
  now = Date.now(),
) {
  administrator(a);
  check(STUDENT.test(p.student), 400, 'Foydalanuvchi noto‘g‘ri');
  const [legacy, shop] =
    p.op === 'approve'
      ? await Promise.all([legacyPass(p.student), siteGet<Partial<AvatarShop>>('avatarShop')])
      : [null, null];
  let decided = false;
  await siteTransaction<StoredPurchase>(purchasePath(p.student), (raw) => {
    const { order, ...record } = purchase(raw);
    decided = !!order && order.uid === p.student && avatarOrderId(order) === p.orderId;
    if (!order || !decided) return raw;
    const days = p.days ?? order.days ?? normalizeShop(shop).days;
    if (p.op === 'approve')
      record.pass = extendPass(
        passOf(record, legacy),
        order.uid,
        order.name,
        days,
        a.name || a.id,
        now,
      );
    record.history = {
      ...record.history,
      [p.orderId]: {
        ...order,
        ...(p.op === 'approve' ? { days } : {}),
        status: p.op === 'approve' ? 'approved' : 'rejected',
        decidedAt: now,
      },
    };
    return record;
  });
  check(decided, 409, 'Avatar so‘rovi yangilangan yoki ko‘rib chiqilgan.');
}

const orderInput = z.discriminatedUnion('op', [
  z.object({ op: z.literal('order'), note: z.string().trim().max(300).optional() }).strict(),
  z.object({ op: z.literal('cancel') }).strict(),
]);
/** Talaba: «To'lov qildim — avatarni oching» so'rovi (yoki bekor qilish). Administrator to'lovni tekshirib tasdiqlaydi. */
export async function orderAvatar(
  a: Actor,
  board: BoardRow[],
  raw: unknown,
  catalog: AvatarItem[],
  now = Date.now(),
) {
  check(a.role === 'student', 403, 'Avatarni faqat foydalanuvchilar oladi.');
  const v = orderInput.parse(raw);
  const path = purchasePath(a.id);
  if (v.op === 'cancel') {
    await siteTransaction<StoredPurchase>(path, (raw) => {
      const { order: _, ...record } = purchase(raw);
      return record.pass !== undefined || record.history ? record : null;
    });
  } else {
    const store = await readAvatars(now);
    check(store.shop?.on !== false, 409, 'Avatar sotuvi hozircha yopiq.');
    const row = board.find((r) => r.id === a.id);
    check(row, 403, 'Avatar umumiy reytingdagi (tasdiqlangan) foydalanuvchilar uchun.');
    if (!rules(board, store, catalog, now).eligible(a.id)) {
      const order: AvatarOrder = {
        id: randomUUID().replace(/-/g, ''),
        uid: a.id,
        name: row!.name.slice(0, 120),
        group: (row!.classId || '').slice(0, 40),
        at: now,
        price: store.shop?.price || '',
        days: store.shop?.days || AVATAR_SHOP_DEFAULT.days,
        ...(v.note ? { note: v.note } : {}),
      };
      await siteTransaction<StoredPurchase>(path, (raw) => {
        const current = purchase(raw);
        return current.order || (current.pass && current.pass.until > now)
          ? current
          : { ...current, order };
      });
    }
  }
  return avatarView(board, await readAvatars(now), a.id, catalog, now);
}

/* ---------- 🛠 administrator ---------- */

const adminInput = z.discriminatedUnion('op', [
  z
    .object({ op: z.literal('allow'), student: z.string().regex(STUDENT), allow: z.boolean() })
    .strict(),
  z.object({ op: z.literal('release'), avatar: z.string().regex(AVATAR_ID) }).strict(),
  z
    .object({
      op: z.literal('grantPass'),
      student: z.string().regex(STUDENT),
      days: z.number().int().min(1).max(365),
      orderId: z
        .string()
        .regex(/^[a-z0-9]{1,32}$/)
        .optional(),
    })
    .strict(),
  z.object({ op: z.literal('revokePass'), student: z.string().regex(STUDENT) }).strict(),
  z
    .object({
      op: z.literal('rejectOrder'),
      student: z.string().regex(STUDENT),
      orderId: z
        .string()
        .regex(/^[a-z0-9]{1,32}$/)
        .optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('shop'),
      on: z.boolean(),
      price: z.string().trim().max(80),
      days: z.number().int().min(1).max(365),
      how: z.string().trim().max(600),
    })
    .strict(),
]);

/** Administrator: ruxsat, bo'shatish, sotib olingan muddat (berish/olish), so'rovni rad etish, narx sozlamasi. */
export async function manageAvatars(
  a: Actor,
  board: BoardRow[],
  raw: unknown,
  catalog: AvatarItem[],
  now = Date.now(),
) {
  administrator(a);
  const v = adminInput.parse(raw);
  const by = (a.name || a.id).slice(0, 60);
  if (v.op === 'grantPass') {
    const { order } = purchase(await siteGet<StoredPurchase>(purchasePath(v.student)));
    const orderId = v.orderId || (order && avatarOrderId(order));
    if (orderId) {
      await reviewAvatarOrder(a, { op: 'approve', student: v.student, orderId, days: v.days }, now);
    } else {
      const name = board.find((r) => r.id === v.student)?.name || v.student.replace(/^legacy_/, '');
      await grantAvatarPass(v.student, name, v.days, by, now);
    }
  } else if (v.op === 'revokePass') {
    await siteTransaction<StoredPurchase>(purchasePath(v.student), (raw) => ({
      ...purchase(raw),
      pass: false,
    }));
    await siteUpdate({ ['avatarPass/' + keyOf(v.student)]: null });
  } else if (v.op === 'rejectOrder') {
    const { order } = purchase(await siteGet<StoredPurchase>(purchasePath(v.student)));
    const orderId = v.orderId || (order && avatarOrderId(order));
    if (orderId) await reviewAvatarOrder(a, { op: 'reject', student: v.student, orderId }, now);
  } else if (v.op === 'shop')
    await siteUpdate({
      avatarShop: normalizeShop({ on: v.on, price: v.price, days: v.days, how: v.how }),
    });
  else if (demo()) {
    if (v.op === 'allow') {
      if (v.allow) memory.allow[v.student] = now;
      else delete memory.allow[v.student];
    } else delete memory.own[v.avatar];
  } else if (standalone())
    await siteUpdate(
      v.op === 'allow'
        ? { [ownRef('allow/' + v.student)]: v.allow ? now : null }
        : { [ownRef('own/' + v.avatar)]: null },
    );
  else if (v.op === 'allow')
    await legacyDb()
      .ref('meta/avatars/allow/' + v.student)
      .set(v.allow ? now : null);
  else
    await legacyDb()
      .ref('meta/avatars/own/' + v.avatar)
      .remove();
  const store = await releaseStale(board, await readAvatars(now), catalog, now);
  return avatarAdminView(board, store, catalog, now);
}

/** Administrator ko'rinishi: har avatar egasi, ruxsat/obuna/sotib olganlar, so'rovlar, narx va reytingdagi talabalar. */
export function avatarAdminView(
  board: BoardRow[],
  store: AvatarStore,
  catalog: AvatarItem[],
  now = Date.now(),
) {
  const { top, eligible, premium, pass } = rules(board, store, catalog, now);
  const who = (id: string) => {
    const i = board.findIndex((r) => r.id === id);
    return {
      id,
      name: i >= 0 ? board[i].name : id.replace(/^legacy_/, ''),
      classId: i >= 0 ? board[i].classId : '',
      place: i + 1,
    };
  };
  const via = (id: string) =>
    top.has(id)
      ? 'top'
      : store.allow[id]
        ? 'allow'
        : premium(id)
          ? 'premium'
          : pass(id)
            ? 'pass'
            : null;
  return {
    catalog,
    avatars: catalog
      .filter((x) => !x.off)
      .map(({ id }) => {
        const c = store.own[id];
        return {
          id,
          owner: c?.s ? { ...who(c.s), active: eligible(c.s), via: via(c.s), at: c.at } : null,
        };
      }),
    allowed: Object.keys(store.allow)
      .filter((id) => store.allow[id])
      .map((id) => ({ ...who(id), top: top.has(id) })),
    passes: Object.entries(store.pass || {})
      .map(([id, until]) => ({ ...who(id), until, active: until > now }))
      .sort((x, y) => y.until - x.until),
    orders: Object.values(store.orders || {})
      .map((o) => ({ ...o, place: who(o.uid).place }))
      .sort((x, y) => x.at - y.at),
    shop: store.shop || AVATAR_SHOP_DEFAULT,
    students: board.map((r, i) => ({
      id: r.id,
      name: r.name,
      classId: r.classId,
      place: i + 1,
      allowed: !!store.allow[r.id],
    })),
    now,
  };
}
export type AvatarAdminView = ReturnType<typeof avatarAdminView>;
