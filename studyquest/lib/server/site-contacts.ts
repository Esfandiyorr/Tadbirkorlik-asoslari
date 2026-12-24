import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import {
  NO_CONTACTS,
  SOCIAL,
  SOCIALS,
  socialUrl,
  type SiteContacts,
  type SocialLinks,
  type TeamMember,
  type TeamText,
} from '../site-contacts';
import { cleanTravel, TRAVEL_STYLES, type TravelLinkState, type TravelStyle } from '../travel-link';
import { administrator, check } from './auth';
import { imageUrl, siteGet, siteUpdate, storeBlob } from './site-content';

/* 🔗 Aloqa ma'lumotlari va «Bizning jamoa». Faqat administrator «Sayt boshqaruvi → Aloqa va jamoa»da kiritadi.
     site/contacts   = {links: {telegram: 'https://…'}, email, phone, address, hours}
     site/travel     = {on, style} — menyudagi «Travel» tugmasi (lib/travel-link.ts)
     site/team/<id>  = {name, role: {uz, en?, ru?}, text?, order, img?: versiya, at}; rasm baytlari — site/blob/tm-<id>
   Bu ma'lumotlar ochiq: pastki qism, «Biz bilan aloqa» va «Bizning jamoa» sahifalarida hammaga ko'rinadi.
   Saqlash joyi — sayt sozlamalari ombori (site-content.ts): mustaqil rejimda PostgreSQL. */

type StoredMember = {
  name: string;
  role: TeamText;
  text?: TeamText;
  order: number;
  img?: string;
  at: number;
};
const ID = /^[a-z0-9-]{2,40}$/;
export const TEAM_MAX = 40;
const TTL = 60000;

type Public = { contacts: SiteContacts; team: TeamMember[]; travel: TravelLinkState };
/* Kesh globalThis da: sahifa va API alohida modul nusxalarida ishlasa ham bitta kesh bo'ladi. */
const mem = ((
  globalThis as { __sqContacts?: { c: { v: Public; at: number } | null } }
).__sqContacts ??= { c: null });
/** Sinovlar uchun: keshni unutish. */
export function forgetContacts() {
  mem.c = null;
}

function cleanContacts(raw: Partial<SiteContacts> | null): SiteContacts {
  const s = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const links: SocialLinks = {};
  for (const id of SOCIALS) {
    const url = socialUrl(id, s(raw?.links?.[id], 200));
    if (url) links[id] = url;
  }
  return {
    links,
    email: s(raw?.email, 120),
    phone: s(raw?.phone, 40),
    address: s(raw?.address, 200),
    hours: s(raw?.hours, 120),
  };
}
async function readTeam(): Promise<TeamMember[]> {
  const raw = (await siteGet<Record<string, StoredMember>>('team')) || {};
  return Object.entries(raw)
    .filter(([id, v]) => ID.test(id) && v && typeof v.name === 'string' && v.role?.uz)
    .sort(([, a], [, b]) => (a.order || 0) - (b.order || 0) || (a.at || 0) - (b.at || 0))
    .slice(0, TEAM_MAX)
    .map(([id, v]) => ({
      id,
      name: v.name,
      role: v.role,
      ...(v.text ? { text: v.text } : {}),
      ...(v.img ? { img: imageUrl('tm-' + id, v.img) } : {}),
    }));
}
/** Ochiq ma'lumot (bir daqiqa xotirada). Ombor javob bermasa — xato yuqoriga chiqadi: bo'sh ro'yxat deb ko'rsatilmaydi. */
export async function siteContacts(): Promise<Public> {
  const cache = mem.c;
  if (cache && Date.now() - cache.at < TTL) return cache.v;
  const [contacts, team, travel] = await Promise.all([
    siteGet<Partial<SiteContacts>>('contacts'),
    readTeam(),
    siteGet<unknown>('travel'),
  ]);
  const v = { contacts: cleanContacts(contacts), team, travel: cleanTravel(travel) };
  mem.c = { v, at: Date.now() };
  return v;
}
/** Pastki qism uchun faqat ijtimoiy tarmoq havolalari (asosiy javobga qo'shiladi; xato bo'lsa — belgilarsiz). */
export const socialLinks = () =>
  siteContacts().then(
    (v) => v.contacts.links,
    () => NO_CONTACTS.links,
  );

/** «Travel» tugmasi ko'rinishi; o'chiq bo'lsa yoki ombor javob bermasa — tugma chiqmaydi. */
export const travelLook = (): Promise<TravelStyle | undefined> =>
  siteContacts().then(
    ({ travel }) => (travel.on ? travel.style : undefined),
    () => undefined,
  );

export async function contactsAdmin(a: Actor) {
  administrator(a);
  forgetContacts();
  return siteContacts();
}
export type ContactsAdminView = Public;

const line = (n: number) => z.string().trim().max(n);
const text = (n: number) =>
  z
    .object({ uz: line(n), en: line(n).optional(), ru: line(n).optional() })
    .strict()
    .transform((v) => ({
      uz: v.uz,
      ...(v.en ? { en: v.en } : {}),
      ...(v.ru ? { ru: v.ru } : {}),
    }));
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('contacts'),
      links: z
        .object(
          Object.fromEntries(SOCIALS.map((id) => [id, line(200).optional()])) as Record<
            (typeof SOCIALS)[number],
            z.ZodOptional<z.ZodString>
          >,
        )
        .strict(),
      email: line(120).refine(
        (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
        'Email manzil noto‘g‘ri.',
      ),
      phone: line(40).refine(
        (v) => !v || (/^\+?[\d\s()-]+$/.test(v) && v.replace(/\D/g, '').length >= 7),
        'Telefon raqami noto‘g‘ri (masalan: +998 90 123 45 67).',
      ),
      address: line(200),
      hours: line(120),
    })
    .strict(),
  z
    .object({
      op: z.literal('member'),
      /** bo'lmasa — yangi odam */
      id: z.string().regex(ID).optional(),
      name: line(80).min(2, 'Ismni yozing.'),
      role: text(80).refine((v) => v.uz.length > 1, 'Lavozimini yozing.'),
      text: text(600).optional(),
    })
    .strict(),
  z
    .object({ op: z.literal('move'), id: z.string().regex(ID), dir: z.enum(['up', 'down']) })
    .strict(),
  z.object({ op: z.literal('photoRemove'), id: z.string().regex(ID) }).strict(),
  z.object({ op: z.literal('remove'), id: z.string().regex(ID) }).strict(),
  z.object({ op: z.literal('travel'), on: z.boolean(), style: z.enum(TRAVEL_STYLES) }).strict(),
]);
/** Administrator: aloqa ma'lumotlari; «Travel» tugmasi; jamoa a'zosini qo'shish, tahrirlash, joyini almashtirish, o'chirish. */
export async function manageContacts(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const p = input.parse(raw);
  if (p.op === 'contacts') {
    const links: SocialLinks = {};
    for (const id of SOCIALS) {
      const url = socialUrl(id, p.links[id] || '');
      check(
        url !== null,
        400,
        `${SOCIAL[id].name} havolasi noto‘g‘ri: ${SOCIAL[id].hosts[0]} manzilini yoki @nomni yozing.`,
      );
      if (url) links[id] = url;
    }
    await siteUpdate({
      contacts: {
        links,
        email: p.email,
        phone: p.phone,
        address: p.address,
        hours: p.hours,
        at: now,
      },
    });
    return contactsAdmin(a);
  }
  if (p.op === 'travel') {
    await siteUpdate({ travel: { on: p.on, style: p.style, at: now } });
    return contactsAdmin(a);
  }
  const team = (await siteGet<Record<string, StoredMember>>('team')) || {};
  if (p.op === 'member') {
    const old = p.id ? team[p.id] : undefined;
    if (p.id) check(old, 404, 'Jamoa a’zosi topilmadi.');
    else
      check(
        Object.keys(team).length < TEAM_MAX,
        409,
        `Ko‘pi bilan ${TEAM_MAX} kishi qo‘shish mumkin.`,
      );
    const id = p.id || now.toString(36) + '-' + randomUUID().slice(0, 8);
    const last = Math.max(0, ...Object.values(team).map((x) => x?.order || 0));
    const member: StoredMember = {
      name: p.name,
      role: p.role,
      ...(p.text?.uz ? { text: p.text } : {}),
      order: old?.order || last + 1,
      ...(old?.img ? { img: old.img } : {}),
      at: old?.at || now,
    };
    await siteUpdate({ ['team/' + id]: member });
    return { ...(await contactsAdmin(a)), id };
  }
  check(team[p.id], 404, 'Jamoa a’zosi topilmadi.');
  if (p.op === 'remove') await siteUpdate({ ['team/' + p.id]: null, ['blob/tm-' + p.id]: null });
  else if (p.op === 'photoRemove')
    await siteUpdate({ ['team/' + p.id + '/img']: null, ['blob/tm-' + p.id]: null });
  else {
    // hamma o'rinlar qaytadan 1, 2, 3… — eski yozuvlarda bir xil raqam bo'lsa ham almashadi
    const ids = Object.entries(team)
      .filter(([, v]) => v)
      .sort(([, x], [, y]) => (x.order || 0) - (y.order || 0) || (x.at || 0) - (y.at || 0))
      .map(([id]) => id);
    const i = ids.indexOf(p.id),
      j = i + (p.dir === 'up' ? -1 : 1);
    if (j >= 0 && j < ids.length) {
      [ids[i], ids[j]] = [ids[j], ids[i]];
      await siteUpdate(Object.fromEntries(ids.map((id, n) => ['team/' + id + '/order', n + 1])));
    }
  }
  return contactsAdmin(a);
}
/** Administrator: jamoa a'zosining rasmi (baytlar turi serverda tekshiriladi, 3 MB gacha). */
export async function teamPhoto(a: Actor, id: string, bytes: Buffer, now = Date.now()) {
  administrator(a);
  check(ID.test(id) && (await siteGet<StoredMember>('team/' + id)), 404, 'Jamoa a’zosi topilmadi.');
  const saved = await storeBlob('tm-' + id, bytes, now);
  await siteUpdate({ ['team/' + id + '/img']: saved.v });
  return contactsAdmin(a);
}
