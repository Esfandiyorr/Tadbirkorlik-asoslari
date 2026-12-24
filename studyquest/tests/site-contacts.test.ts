import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { cleanTravel, travelHref } from '../lib/travel-link';
import { SOCIALS, initials, socialUrl, teamText, telHref } from '../lib/site-contacts';
import {
  TEAM_MAX,
  contactsAdmin,
  forgetContacts,
  manageContacts,
  siteContacts,
  socialLinks,
  teamPhoto,
  travelLook,
} from '../lib/server/site-contacts';
import { readImage, resetSiteMemory } from '../lib/server/site-content';
import { ABOUT, BRAND, CONTACT, PARTNERS, TEAM, termsDoc } from '../lib/info-pages';
import { aboutCourses } from '../lib/about-courses';
import { privacyDoc } from '../lib/legal';

/* 🔗 Aloqa, ijtimoiy tarmoqlar va «Bizning jamoa»: havola tekshiruvi, ruxsat, tartib, rasm; ochiq sahifalar matni.
   Hamma ism va aloqa o'ylab topilgan. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => {
  resetSiteMemory();
  forgetContacts();
});
const who = (id: string, role: string) => ({ id, uid: 'auth-' + id, role, name: id }) as Actor;
const admin = who('owner', 'admin');
const none = { op: 'contacts', links: {}, email: '', phone: '', address: '', hours: '' };
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const add = (name: string, more: object = {}) =>
  manageContacts(admin, { op: 'member', name, role: { uz: 'Sinovchi' }, ...more });

it('accepts only real addresses of each network and turns a name into a link', () => {
  expect(socialUrl('telegram', '@namuna_kanal')).toBe('https://t.me/namuna_kanal');
  expect(socialUrl('telegram', 't.me/namuna')).toBe('https://t.me/namuna');
  expect(socialUrl('instagram', 'http://www.instagram.com/namuna/?hl=uz#x')).toBe(
    'https://www.instagram.com/namuna',
  );
  expect(socialUrl('youtube', 'namuna')).toBe('https://www.youtube.com/@namuna');
  expect(socialUrl('x', 'https://twitter.com/namuna')).toBe('https://twitter.com/namuna');
  expect(socialUrl('facebook', '')).toBe('');
  for (const bad of [
    'javascript:alert(1)',
    'https://t.me.example.com/a',
    'https://example.com/t.me',
    'https://t.me@example.com/a',
    'https://t.me:8443/a',
    'https://t.me/',
    't.me',
    'data:text/html,x',
  ])
    expect(socialUrl('telegram', bad), bad).toBeNull();
  expect(socialUrl('instagram', 'https://t.me/namuna')).toBeNull();
  expect(telHref('+998 (90) 123-45-67')).toBe('tel:+998901234567');
  expect(initials('  Namuna   Birinchi Uchinchi')).toBe('NB');
});

it('only the administrator edits contacts and the team; visitors see just what was entered', async () => {
  for (const a of [who('s1', 'student'), who('t1', 'teacher')]) {
    await expect(manageContacts(a, none)).rejects.toMatchObject({ status: 403 });
    await expect(contactsAdmin(a)).rejects.toMatchObject({ status: 403 });
    await expect(teamPhoto(a, 'ab', png)).rejects.toMatchObject({ status: 403 });
  }
  expect(await siteContacts()).toEqual({
    contacts: { links: {}, email: '', phone: '', address: '', hours: '' },
    team: [],
    travel: { on: false, style: 'sunset' },
  });
  await manageContacts(admin, {
    ...none,
    links: { telegram: '@namuna' },
    email: 'aloqa@example.com',
    phone: '+998 00 000 00 00',
  });
  expect(await socialLinks()).toEqual({ telegram: 'https://t.me/namuna' });
  for (const [bad, text] of [
    [{ links: { x: 'https://example.com/a' } }, /X havolasi/],
    [{ email: 'aloqa' }, /Email/],
    [{ phone: 'qo‘ng‘iroq qiling' }, /Telefon/],
    [{ links: { tiktok: 'a' } }, /tiktok/],
  ] as const)
    await expect(manageContacts(admin, { ...none, ...bad })).rejects.toThrow(text);
  // xato so'rov hech narsani o'zgartirmagan
  expect((await contactsAdmin(admin)).contacts.email).toBe('aloqa@example.com');
});

it('keeps the «Travel» button off until the administrator turns it on, and takes only ready looks', async () => {
  expect(await travelLook()).toBeUndefined();
  for (const a of [who('s1', 'student'), who('t1', 'teacher')])
    await expect(manageContacts(a, { op: 'travel', on: true, style: 'sky' })).rejects.toMatchObject(
      { status: 403 },
    );
  for (const bad of [
    { on: true, style: 'red; background:url(//example.com)' },
    { on: 'ha', style: 'sky' },
    { on: true, style: 'sky', url: 'https://example.com' },
  ])
    await expect(manageContacts(admin, { op: 'travel', ...bad })).rejects.toThrow();
  expect(await travelLook()).toBeUndefined();
  await add('Namuna Birinchi');
  const saved = await manageContacts(admin, { op: 'travel', on: true, style: 'sky' });
  expect(saved).toMatchObject({ travel: { on: true, style: 'sky' }, team: [{}] });
  expect(await travelLook()).toBe('sky');
  // aloqa saqlansa ham tugma holati o'zgarmaydi; o'chirilsa tanlangan ko'rinish esda qoladi
  await manageContacts(admin, none);
  await manageContacts(admin, { op: 'travel', on: false, style: 'sky' });
  expect(await travelLook()).toBeUndefined();
  expect((await contactsAdmin(admin)).travel).toEqual({ on: false, style: 'sky' });
  expect(cleanTravel({ on: 1, style: 'yo‘q' })).toEqual({ on: false, style: 'sunset' });
  expect([travelHref('uz'), travelHref('en')]).toEqual([
    'https://travel.unistay.uz/',
    'https://travel.unistay.uz/?lang=en',
  ]);
});

it('adds, edits, orders and removes team members with their pictures', async () => {
  const one = (await add('Namuna Birinchi', {
    role: { uz: 'Dizayner', ru: 'Дизайнер', en: '' },
    text: { uz: 'Muqova chizadi.' },
  })) as { id: string };
  await add('Namuna Ikkinchi');
  await add('Namuna Uchinchi');
  const names = async () => (await siteContacts()).team.map((m) => m.name.split(' ')[1]);
  expect(await names()).toEqual(['Birinchi', 'Ikkinchi', 'Uchinchi']);
  const m = (await siteContacts()).team[0];
  expect([teamText(m.role, 'ru'), teamText(m.role, 'en'), teamText(m.text, 'ru')]).toEqual([
    'Дизайнер',
    'Dizayner',
    'Muqova chizadi.',
  ]);
  await manageContacts(admin, { op: 'move', id: one.id, dir: 'down' });
  expect(await names()).toEqual(['Ikkinchi', 'Birinchi', 'Uchinchi']);
  await manageContacts(admin, { op: 'move', id: one.id, dir: 'down' });
  await manageContacts(admin, { op: 'move', id: one.id, dir: 'down' });
  expect(await names()).toEqual(['Ikkinchi', 'Uchinchi', 'Birinchi']);
  // rasm: turi baytidan tekshiriladi; tahrirlash uni yo'qotmaydi
  await expect(teamPhoto(admin, one.id, Buffer.from('<svg onload=alert(1)>'))).rejects.toThrow(
    /PNG/,
  );
  await expect(teamPhoto(admin, 'yo-q', png)).rejects.toMatchObject({ status: 404 });
  await teamPhoto(admin, one.id, png);
  await manageContacts(admin, {
    op: 'member',
    id: one.id,
    name: 'Namuna Yangi',
    role: { uz: 'Rassom' },
  });
  const last = (await siteContacts()).team[2];
  expect(last).toMatchObject({ name: 'Namuna Yangi', role: { uz: 'Rassom' } });
  expect(last.img).toMatch(new RegExp('^/api/site/img/tm-' + one.id));
  expect((await readImage('tm-' + one.id))?.type).toBe('image/png');
  await manageContacts(admin, { op: 'photoRemove', id: one.id });
  expect((await siteContacts()).team[2].img).toBeUndefined();
  await teamPhoto(admin, one.id, png);
  await manageContacts(admin, { op: 'remove', id: one.id });
  expect(await names()).toEqual(['Ikkinchi', 'Uchinchi']);
  expect(await readImage('tm-' + one.id)).toBeNull();
  await expect(manageContacts(admin, { op: 'remove', id: one.id })).rejects.toMatchObject({
    status: 404,
  });
  await expect(add('A')).rejects.toThrow();
  await expect(add('Namuna', { role: { uz: '' } })).rejects.toThrow(/Lavozim/);
});

it('limits the team size', async () => {
  for (let i = 0; i < TEAM_MAX; i++) await add('Namuna ' + i);
  await expect(add('Ortiqcha')).rejects.toMatchObject({ status: 409 });
});

it('keeps every information page complete in three languages and free of invented facts', () => {
  const langs = ['uz', 'ru', 'en'] as const;
  for (const pages of [ABOUT, TEAM, CONTACT, BRAND, PARTNERS]) {
    const shape = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(shape)
        : v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]))
          : typeof v;
    for (const l of langs) expect(shape(pages[l]), l).toEqual(shape(pages.uz));
  }
  const terms = langs.map((l) => termsDoc(l, ''));
  for (const d of terms) {
    expect(d.sections.map((s) => [s.p?.length, s.ul?.length, s.note?.length])).toEqual(
      terms[0].sections.map((s) => [s.p?.length, s.ul?.length, s.note?.length]),
    );
    expect(d.sections).toHaveLength(9);
  }
  expect(JSON.stringify(termsDoc('uz', 'Sinov Operatori'))).toContain('Sinov Operatori');
  // o'z serverimizda ma'lumot Firebase va Vercel'ga bormaydi
  for (const l of langs) {
    const own = JSON.stringify(privacyDoc(l, { operator: '', email: '', own: true }));
    expect(own).toContain('UZCLOUD');
    expect(own).not.toMatch(/Firebase|Vercel/);
    expect(JSON.stringify(privacyDoc(l, { operator: '', email: '' }))).toMatch(/Firebase/);
  }
  const courses = aboutCourses();
  expect(courses.find((c) => c.id === 'tad-asoslari')?.topics).toBe(15);
  expect(courses.every((c) => c.topics > 0)).toBe(true);
  expect(SOCIALS).toContain('telegram');
});
