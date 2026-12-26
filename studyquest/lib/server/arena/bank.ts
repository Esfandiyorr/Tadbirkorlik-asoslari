import 'server-only';
import crypto from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../../types';
import {
  ARENA_IMG,
  BANK,
  BANK_CATS,
  SET_ID,
  type BankDraft,
  type BankList,
  type BankSet,
  type BankWho,
} from '../../arena/bank';
import { cleanNick, shortName } from '../../arena/core';
import type { ArenaSetCard } from '../../arena/types';
import { foldText } from '../../search-match';
import { moduleOff, requireModule } from '../admin/gate';
import { hasDuty, requireDuty } from '../admin/duties';
import { journal } from '../admin/journal';
import { check } from '../auth';
import { dropUnused, picsOf, requireOwnPics } from './images';
import { STARTER } from './starter';
import { arenaStore, type FoundSet, type SetCard } from './store';

/* 📚 Savollar blankasi: kim nimani ko'radi va o'zgartiradi — faqat shu yerda hal bo'ladi.
   • o'z blankasi: to'liq (to'g'ri javoblari bilan) faqat egasiga va uni tekshirayotgan moderatorga;
   • kutubxonadagi blanka: hammaga kartasi va 3 ta savolining matni (javob variantlari va to'g'ri javobsiz);
     u bilan o'ynash va o'yin tashkil etish mumkin — savollar xonaga serverda ko'chiriladi;
   • shaxsiy blanka: boshqalar uchun yo'q (404), nomi ham aytilmaydi;
   • yashirish — administrator yoki moderator, sababi bilan; egasi sababini ko'radi, blankasi o'zida qoladi;
   • «question-bank» moduli o'chiq bo'lsa — faqat o'z blankalari va UniStay tayyorlaganlari. */

const question = z
  .object({
    q: z.string().trim().min(3).max(300),
    a: z.array(z.string().trim().min(1).max(120)).min(2).max(4),
    c: z.number().int().min(0).max(3),
    e: z.string().trim().max(300).optional(),
    img: z.string().regex(ARENA_IMG).optional(),
  })
  .strict()
  .refine((x) => x.c < x.a.length, { message: 'To‘g‘ri javob variantlar orasida bo‘lsin' });
const id = z.string().regex(SET_ID);
export const setInput = z
  .object({
    op: z.literal('saveSet'),
    id: id.optional(),
    title: z
      .string()
      .transform((s) => s.replace(/\s+/g, ' ').trim())
      .pipe(z.string().min(1).max(BANK.titleMax)),
    cat: z.enum(BANK_CATS).default('other'),
    cover: z.string().regex(ARENA_IMG).optional(),
    shared: z.boolean().default(false),
    by: z.string().max(60).default(''),
    qs: z.array(question).min(1).max(BANK.maxQ),
  })
  .strict();
export const dropSetInput = z.object({ op: z.literal('dropSet'), id }).strict();
export const shareSetInput = z.object({ op: z.literal('shareSet'), id, on: z.boolean() }).strict();
export const hideSetInput = z
  .object({ op: z.literal('hideSet'), id, why: z.string().trim().min(3).max(300).nullable() })
  .strict();

const isStaff = (a: Pick<Actor, 'role'>) => a.role === 'teacher' || a.role === 'admin';
export const bankShared = () => !moduleOff('question-bank');
const canHide = (a: Actor) => hasDuty(a, 'moderator');
const few = `Kutubxonaga qo‘yish uchun kamida ${BANK.minShared} ta savol kerak.`;

/** Muallif nomi — odam o'zi yozgan taxallus; bo'sh bo'lsa «Ism F.». Oddiy hisob sayt nomidan yoza olmaydi. */
function authorOf(a: Actor, raw: string) {
  const nick = cleanNick(raw);
  return nick && (isStaff(a) || !/uni ?stay|admin|moderator/i.test(nick))
    ? nick
    : shortName(a.name || '');
}

const card = (s: SetCard, mod = false): ArenaSetCard => ({
  id: s.id,
  title: s.title,
  cat: s.cat,
  n: s.n,
  at: s.at,
  by: s.by,
  shared: s.shared,
  ...(s.cover ? { cover: s.cover } : {}),
  ...(s.staff ? { staff: true } : {}),
  ...(s.mine ? { mine: true } : {}),
  ...(s.hidden && (s.mine || mod) ? { hidden: s.hidden } : {}),
  ...(s.uses ? { uses: s.uses } : {}),
});
const cardOf = (s: FoundSet, mod = false) => card({ ...s, n: s.qs.length }, mod);
const readyCard = (s: (typeof STARTER)[number]): ArenaSetCard => ({
  id: s.id,
  title: s.title,
  cat: s.cat,
  n: s.qs.length,
  at: 0,
  by: 'UniStay',
  shared: true,
  ready: true,
});
const ready = (setId: string) => STARTER.find((s) => s.id === setId);

/** O'z blankalarim kartasi (Arena bosh sahifasi uchun ham). */
export async function mySets(a: Actor) {
  return (await (await arenaStore()).sets(a.id)).map((s) => cardOf({ ...s, mine: true }));
}
/** Hammaga ochiq kartalar: kutubxona (yangilari oldin), oxirida UniStay tayyorlaganlari. */
export async function openSets(a: Actor): Promise<ArenaSetCard[]> {
  const list = bankShared() ? await (await arenaStore()).library(a.id) : [];
  return [...list.filter((s) => !s.hidden).map((s) => card(s)), ...STARTER.map(readyCard)];
}

const listInput = z.object({
  who: z.enum(['all', 'mine', 'hidden']).catch('all'),
  cat: z.enum(BANK_CATS).optional().catch(undefined),
  q: z.string().trim().max(80).catch(''),
  from: z.coerce.number().int().min(0).max(10_000).catch(0),
});
export async function bankList(a: Actor, raw: Record<string, string | null>): Promise<BankList> {
  const v = listInput.parse({ ...raw, cat: raw.cat || undefined, q: raw.q || '' });
  const mod = await canHide(a);
  const who: BankWho = v.who === 'hidden' && !mod ? 'all' : v.who;
  const mine = await mySets(a);
  let list =
    who === 'mine'
      ? mine
      : who === 'hidden'
        ? (await (await arenaStore()).library(a.id))
            .filter((s) => s.hidden)
            .map((s) => card(s, true))
        : await openSets(a);
  if (v.cat) list = list.filter((s) => s.cat === v.cat);
  const words = foldText(v.q).split(' ').filter(Boolean);
  if (words.length)
    list = list.filter((s) => {
      const text = foldText(s.title + ' ' + s.by);
      return words.every((w) => text.includes(' ' + w) || (w.length > 3 && text.includes(w)));
    });
  return {
    items: list.slice(v.from, v.from + BANK.page),
    total: list.length,
    more: list.length > v.from + BANK.page,
    share: bankShared(),
    mod,
    mine: mine.length,
  };
}

const gone = 'Blanka topilmadi yoki kutubxonadan olingan.';
/** Shu odam ko'ra oladigan blanka: o'ziniki, kutubxonadagi, moderatorga — yashirilgani ham. */
async function visible(a: Actor, setId: string, mod: boolean): Promise<FoundSet> {
  check(SET_ID.test(setId), 404, gone);
  const s = await (await arenaStore()).set(setId, a.id);
  check(s && (s.mine || (s.shared && bankShared() && (!s.hidden || mod))), 404, gone);
  return s!;
}

/** Blanka sahifasi: karta va savollardan namuna — javob variantlarisiz. */
export async function bankSet(a: Actor, setId: string): Promise<BankSet> {
  const r = ready(setId);
  const mod = await canHide(a);
  const s = r ? null : await visible(a, setId, mod);
  return {
    set: r ? readyCard(r) : cardOf(s!, mod),
    sample: (r || s!).qs.slice(0, 3).map((q) => q.q),
    share: bankShared(),
    mod: mod && !r,
  };
}

/** Tahrirlash (yoki moderator tekshiruvi) uchun to'liq blanka — to'g'ri javoblari bilan. */
export async function bankDraft(a: Actor, setId: string): Promise<BankDraft> {
  const mod = !ready(setId) && (await canHide(a));
  const s = await visible(a, setId, mod);
  check(s.mine || mod, 404, gone);
  return {
    id: s.id,
    title: s.title,
    cat: s.cat,
    ...(s.cover ? { cover: s.cover } : {}),
    shared: s.shared,
    by: s.by,
    ...(s.hidden ? { hidden: s.hidden } : {}),
    qs: s.qs,
    mine: s.mine,
  };
}

export async function saveSet(a: Actor, p: z.infer<typeof setInput>, now: number) {
  const store = await arenaStore();
  const list = await store.sets(a.id);
  const old = p.id ? list.find((s) => s.id === p.id) : undefined;
  check(!p.id || old, 404, gone);
  check(old || list.length < BANK.maxSets, 409, `Blankalar soni chegarasi — ${BANK.maxSets} ta.`);
  const before = old ? picsOf(old) : [],
    after = picsOf(p);
  // rasm va ulashish — «question-bank» moduli bilan; o'chirilganda eski blankani oddiy tahrirlash ochiq qoladi
  const fresh = after.filter((k) => !before.includes(k));
  if (fresh.length || (p.shared && !old?.shared)) requireModule('question-bank');
  await requireOwnPics(a, fresh);
  check(!p.shared || p.qs.length >= BANK.minShared, 400, few);
  const setId = old?.id || 's' + crypto.randomBytes(6).toString('hex');
  await store.saveSet(a.id, {
    id: setId,
    title: p.title,
    qs: p.qs.map(({ e, ...q }) => ({ ...q, ...(e ? { e } : {}) })),
    at: now,
    cat: p.cat,
    ...(p.cover ? { cover: p.cover } : {}),
    shared: p.shared,
    by: authorOf(a, p.by),
    ...(isStaff(a) ? { staff: true } : {}),
  });
  await dropUnused(
    a,
    before.filter((k) => !after.includes(k)),
  );
  return { set: setId };
}

export async function shareSet(a: Actor, p: z.infer<typeof shareSetInput>, now: number) {
  if (p.on) requireModule('question-bank');
  const store = await arenaStore();
  const s = (await store.sets(a.id)).find((x) => x.id === p.id);
  check(s, 404, gone);
  check(!p.on || s!.qs.length >= BANK.minShared, 400, few);
  const { uses: _uses, hidden: _hidden, ...rest } = s!;
  await store.saveSet(a.id, {
    ...rest,
    at: p.on ? now : rest.at,
    shared: p.on,
    by: authorOf(a, rest.by),
    ...(isStaff(a) ? { staff: true } : {}),
  });
  return bankSet(a, p.id);
}

export async function dropSet(a: Actor, p: z.infer<typeof dropSetInput>) {
  const store = await arenaStore();
  const s = (await store.sets(a.id)).find((x) => x.id === p.id);
  if (s) {
    await store.dropSet(a.id, p.id);
    await dropUnused(a, picsOf(s));
  }
  return { ok: true };
}

/** Kutubxonadan yashirish yoki qaytarish — administrator yoki moderator. */
export async function hideSet(a: Actor, p: z.infer<typeof hideSetInput>, now: number) {
  requireModule('question-bank');
  await requireDuty(a, 'moderator');
  const s = await visible(a, p.id, true);
  check(s.shared, 409, 'Bu blanka kutubxonada emas.');
  await (await arenaStore()).hideSet(p.id, p.why);
  await journal(
    a,
    'arena',
    p.why ? 'arena:hide-set' : 'arena:show-set',
    'arena-set:' + p.id,
    [],
    now,
  );
  return bankSet(a, p.id);
}

/** Xona uchun savollar: o'z blankasi, kutubxonadagi yoki tayyor blanka. */
export async function setForRoom(a: Actor, setId: string) {
  const r = ready(setId);
  if (r) return { title: r.title, qs: r.qs };
  const s = await visible(a, setId, false);
  return { title: s.title, qs: s.qs };
}
/** 🐞 «Shikoyat» uchun: blanka nomi (faqat ko'ra oladigan odamga). */
export async function setForReport(a: Actor, setId: string) {
  const r = ready(setId);
  return { title: r ? r.title : (await visible(a, setId, false)).title };
}
