import 'server-only';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, check } from './auth';
import { siteGet, siteImageRemoval, siteTransaction, siteUpdate } from './site-content';
import {
  builtinCat,
  builtinItem,
  EDU_IMAGE,
  TONES,
  type CatRecord,
  type EduData,
  type ItemRecord,
} from '../edu/catalog';

/* 🎮 «O'yin maydoni» katalogi: administrator o'zgarishlari site/edu da (brauzerlar bazaga tegmaydi).
   site/edu/cats/<id>  — kod ichidagi bo'limga o'zgartirish yoki yangi bo'lim (custom);
   site/edu/items/<id> — kod ichidagi vositaga/saytga o'zgartirish yoki yangi havola (custom).
   Rasmlar — saytning umumiy rasm tizimida (/visuals/edu/<id>, «Matnlar va rasmlar» bilan bir xil). */

const ID = /^[a-z0-9][a-z0-9-]{1,40}$/;
const MAX_ITEMS = 400;
const MAX_CATS = 40;

export function cleanEdu(raw: unknown): EduData {
  const d = (raw || {}) as EduData;
  const cats: Record<string, CatRecord> = {},
    items: Record<string, ItemRecord> = {};
  for (const [id, r] of Object.entries(d.cats || {})) if (ID.test(id) && r) cats[id] = r;
  for (const [id, r] of Object.entries(d.items || {})) if (ID.test(id) && r) items[id] = r;
  return { cats, items, rev: +(d.rev || 0) || 0 };
}
export async function readEdu() {
  return cleanEdu(await siteGet<EduData>('edu'));
}

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const url = z
  .string()
  .trim()
  .max(500)
  .refine((s) => {
    if (/^#[A-Za-z0-9/_~.-]*$/.test(s) || /^\/[A-Za-z0-9/_~.-]*$/.test(s)) return true;
    try {
      const u = new URL(s);
      return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Havola https:// bilan boshlansin (masalan, https://lex.uz).');
const icon = z.string().trim().min(1).max(16).optional();
const tone = z.enum(TONES).optional();
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('cat'),
      id: z.string().regex(ID).optional(),
      t: text(2, 60),
      d: text(0, 200).optional(),
      icon,
      tone,
      hidden: z.boolean().optional(),
    })
    .strict(),
  z.object({ op: z.literal('catDel'), id: z.string().regex(ID) }).strict(),
  z
    .object({
      op: z.literal('item'),
      id: z.string().regex(ID).optional(),
      t: text(2, 80),
      d: text(0, 300).optional(),
      url: url.optional(),
      cat: z.string().regex(ID),
      icon,
      tone,
      badge: z.enum(['new', 'popular', '']).optional(),
      hidden: z.boolean().optional(),
    })
    .strict(),
  z.object({ op: z.literal('itemDel'), id: z.string().regex(ID) }).strict(),
  z
    .object({
      op: z.literal('hide'),
      kind: z.enum(['cat', 'item']),
      id: z.string().regex(ID),
      hidden: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal('order'),
      kind: z.enum(['cat', 'item']),
      ids: z.array(z.string().regex(ID)).min(1).max(MAX_ITEMS),
    })
    .strict(),
]);

const newId = (prefix: string) =>
  prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/** Administrator: bo'lim va havolalarni qo'shish, o'zgartirish, yashirish, tartiblash va o'chirish. */
export async function manageEdu(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const p = input.parse(raw);
  const removeImages: string[] = [];
  await siteTransaction<EduData>('edu', (cur) => {
    const d = cleanEdu(cur);
    const cats = d.cats!,
      items = d.items!;
    const catExists = (id: string) => !!builtinCat(id) || !!(cats[id]?.custom && cats[id]?.t);
    if (p.op === 'cat') {
      const id = p.id || newId('c-');
      const builtin = !!builtinCat(id);
      check(builtin || !p.id || cats[id]?.custom, 404, 'Bo‘lim topilmadi.');
      if (!builtin && !cats[id])
        check(Object.keys(cats).length < MAX_CATS, 400, 'Bo‘limlar juda ko‘p.');
      cats[id] = {
        ...(cats[id] || {}),
        t: p.t,
        d: p.d || '',
        ...(p.icon ? { icon: p.icon } : {}),
        ...(p.tone ? { tone: p.tone } : {}),
        ...(p.hidden !== undefined ? { hidden: p.hidden } : {}),
        ...(builtin ? {} : { custom: true }),
        ...(builtin || cats[id]?.o !== undefined ? {} : { o: 50 + Object.keys(cats).length }),
        at: now,
      };
    } else if (p.op === 'catDel') {
      if (builtinCat(p.id)) delete cats[p.id];
      else {
        check(cats[p.id]?.custom, 404, 'Bo‘lim topilmadi.');
        const used = Object.values(items).filter((x) => x.custom && x.cat === p.id).length;
        check(
          !used,
          400,
          'Bo‘limda ' +
            used +
            ' ta havola bor — avval ularni o‘chiring yoki boshqa bo‘limga o‘tkazing.',
        );
        delete cats[p.id];
        removeImages.push('cat-' + p.id);
      }
    } else if (p.op === 'item') {
      const id = p.id || newId('x-');
      const b = builtinItem(id);
      check(b || !p.id || items[id]?.custom, 404, 'Yozuv topilmadi.');
      check(catExists(p.cat), 400, 'Bo‘limni tanlang.');
      if (!b) {
        check(p.url, 400, 'Havolani yozing (https://…).');
        if (!items[id]) check(Object.keys(items).length < MAX_ITEMS, 400, 'Havolalar juda ko‘p.');
      }
      items[id] = {
        ...(items[id] || {}),
        t: p.t,
        d: p.d || '',
        ...(p.url && (!b || b.tags.includes('link')) ? { url: p.url } : {}),
        cat: p.cat,
        ...(p.icon ? { icon: p.icon } : {}),
        ...(p.tone ? { tone: p.tone } : {}),
        ...(p.badge !== undefined ? { badge: p.badge } : {}),
        ...(p.hidden !== undefined ? { hidden: p.hidden } : {}),
        ...(b ? {} : { custom: true }),
        at: now,
      };
      // kod ichidagi vositaning bo'limi o'zgarmagan bo'lsa — saqlanmaydi (bir nechta bo'limda turaveradi)
      if (b && b.cats.includes(p.cat)) delete items[id].cat;
    } else if (p.op === 'itemDel') {
      if (builtinItem(p.id)) delete items[p.id];
      else {
        check(items[p.id]?.custom, 404, 'Yozuv topilmadi.');
        delete items[p.id];
        removeImages.push(p.id);
      }
    } else if (p.op === 'hide') {
      const box = p.kind === 'cat' ? cats : items;
      const known = p.kind === 'cat' ? builtinCat(p.id) : builtinItem(p.id);
      check(known || box[p.id]?.custom, 404, 'Topilmadi.');
      box[p.id] = { ...(box[p.id] || {}), hidden: p.hidden, at: now };
    } else if (p.op === 'order') {
      const box = p.kind === 'cat' ? cats : items;
      p.ids.forEach((id, i) => {
        const known = p.kind === 'cat' ? builtinCat(id) : builtinItem(id);
        if (known || box[id]?.custom) box[id] = { ...(box[id] || {}), o: i + 1 };
      });
    }
    return { cats, items, rev: now };
  });
  if (removeImages.length)
    await siteUpdate(
      Object.assign({}, ...removeImages.map((id) => siteImageRemoval(EDU_IMAGE(id)))),
    );
  return readEdu();
}
