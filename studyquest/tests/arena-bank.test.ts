import sharp from 'sharp';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import type { ArenaRoomView } from '../lib/arena/types';
import type { BankDraft, BankList, BankSet } from '../lib/arena/bank';
import { BANK, BANK_CATS } from '../lib/arena/bank';
import { ARENA_SECTIONS } from '../lib/arena/games';
import { badgesOf, levelAt, levelOf } from '../lib/arena/level';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteUpdate } from '../lib/server/site-content';
import { setLearnConfig } from '../lib/server/learn-config';
import {
  arenaAct,
  arenaHome,
  arenaReport,
  arenaView,
  resetArenaMemory,
  roomForReport,
} from '../lib/server/arena/engine';
import { bankDraft, bankList, bankSet } from '../lib/server/arena/bank';
import { putArenaImage, readArenaImage } from '../lib/server/arena/images';
import { STARTER } from '../lib/server/arena/starter';
import { existsSync } from 'node:fs';

/* 📚 «Savollar blankasi»: kim nimani ko'radi, kutubxona, rasmlar, bir kishilik o'yin va tashkilotchi o'zi ham
   o'ynaydigan xona. Hammasi sun'iy ma'lumot, xotirada. */
const NOW = Date.UTC(2026, 11, 26, 9);
const SEC = 1000;
const who = (id: string, role = 'student', classId = 'SN-101') =>
  ({
    id,
    uid: id,
    role,
    name: 'Sinov Ishtirokchi',
    classId,
    learnerType: 'university',
  }) as unknown as Actor;
const admin = who('sinov_admin', 'admin', '');
const teacher = who('sinov_oqituvchi', 'teacher', '');
const ali = who('sinov_a'),
  bek = who('sinov_b', 'student', 'SN-102');
const q = (n: number, extra = {}) => ({
  q: `Sinov savoli ${n}`,
  a: [`To‘g‘ri ${n}`, `Xato ${n}`, `Yana xato ${n}`],
  c: 0,
  ...extra,
});
const body = (extra = {}) => ({
  op: 'saveSet',
  title: 'Ingliz tili bo‘yicha savollar',
  cat: 'lang',
  shared: true,
  by: 'Lochin',
  qs: [q(1), q(2), q(3)],
  ...extra,
});
const act = <T>(a: Actor, b: Record<string, unknown>, now = NOW) =>
  arenaAct(a, b, '', now) as unknown as Promise<T>;
const save = async (a: Actor, extra = {}, now = NOW) =>
  (await act<{ set: string }>(a, body(extra), now)).set;
const list = (a: Actor, raw: Record<string, string | null> = {}): Promise<BankList> =>
  bankList(a, { who: 'all', ...raw });
const code = (p: Promise<unknown>): Promise<string | number | undefined> =>
  p.then(
    () => 'ok',
    (e: { status?: number; code?: string; name?: string }) => e.status || e.code || e.name,
  );
let png: Buffer;

beforeAll(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  png = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#2563eb' } })
    .png()
    .toBuffer();
});
beforeEach(async () => {
  resetSiteMemory();
  resetArenaMemory();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(
    new MemoryRepository(),
  );
  await setLearnConfig(admin, { part: 'arena', mode: 'all' }, NOW);
});
afterEach(() => {
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});

describe('tayyor blankalar va ro‘yxatlar', () => {
  it('har tayyor blanka to‘g‘ri tuzilgan: takror yo‘q, to‘g‘ri javob variantlar orasida', () => {
    expect(new Set(STARTER.map((s) => s.id)).size).toBe(STARTER.length);
    for (const s of STARTER) {
      expect(s.id).toMatch(/^s[a-f0-9]{12}$/);
      expect(BANK_CATS).toContain(s.cat);
      expect(s.qs.length).toBeGreaterThanOrEqual(10);
      expect(new Set(s.qs.map((x) => x.q)).size).toBe(s.qs.length);
      for (const x of s.qs) {
        expect(new Set(x.a).size, x.q).toBe(x.a.length);
        expect(x.a.length).toBeGreaterThanOrEqual(2);
        expect(x.a[x.c], x.q).toBeTruthy();
      }
    }
  });
  it('har o‘yinning muqovasi va uch tildagi nomi bor', () => {
    for (const g of ARENA_SECTIONS.flatMap((s) => s.games)) {
      expect(existsSync('public' + g.cover), g.cover).toBe(true);
      expect(g.to).toMatch(/^arena\//);
      for (const t of [...g.name, ...g.text]) expect(t.trim()).not.toBe('');
    }
  });
});

describe('daraja va nishonlar', () => {
  it('daraja to‘g‘ri javoblar sonidan', () => {
    expect([0, 9, 10, 29, 30, 100].map((n) => levelOf(n).level)).toEqual([1, 1, 2, 2, 3, 5]);
    expect(levelAt(2)).toBe(10);
    expect(levelOf(20)).toMatchObject({ level: 2, left: 10, pct: 50 });
  });
  it('nishon faqat haqiqiy sondan', () => {
    const zero = { games: 0, answered: 0, correct: 0, perfect: 0, hosted: 0, shared: 0 };
    expect(Object.values(badgesOf(zero)).some(Boolean)).toBe(false);
    expect(badgesOf({ ...zero, games: 1, shared: 1 })).toMatchObject({ first: true, author: true });
  });
});

describe('kutubxona va ruxsatlar', () => {
  it('kutubxonadagi blanka hammaga ko‘rinadi, to‘g‘ri javobi va egasining id si chiqmaydi', async () => {
    const id = await save(ali);
    const l = await list(bek);
    expect(l.items[0]).toMatchObject({
      id,
      title: 'Ingliz tili bo‘yicha savollar',
      n: 3,
      by: 'Lochin',
    });
    expect(l.items[0].mine).toBeUndefined();
    const one = await bankSet(bek, id);
    expect(one.sample).toHaveLength(3);
    for (const x of [l, one]) {
      const text = JSON.stringify(x);
      expect(text).not.toContain('To‘g‘ri 1');
      expect(text).not.toContain('Xato 1');
      expect(text).not.toContain('sinov_a');
    }
    // javobli to'liq ko'rinish — faqat egasiga
    expect(await code(bankDraft(bek, id))).toBe(404);
    expect((await bankDraft(ali, id)).qs[0]).toMatchObject({ c: 0 });
  });
  it('shaxsiy blanka boshqalar uchun yo‘q: ro‘yxatda, havolada, o‘yin ochishda ham', async () => {
    const id = await save(ali, { shared: false });
    expect((await list(bek)).items.some((s) => s.id === id)).toBe(false);
    expect((await list(admin)).items.some((s) => s.id === id)).toBe(false);
    for (const a of [bek, teacher, admin]) {
      expect(await code(bankSet(a, id))).toBe(404);
      expect(await code(bankDraft(a, id))).toBe(404);
      expect(
        await code(
          act(a, { op: 'create', mode: 'classic', source: 'set', set: id, count: 3, perQ: 20 }),
        ),
      ).toBe(404);
    }
    expect((await list(ali, { who: 'mine' })).items[0]).toMatchObject({
      id,
      mine: true,
      shared: false,
    });
  });
  it('birovning blankasini o‘zgartirib, o‘chirib yoki ulashib bo‘lmaydi', async () => {
    const id = await save(ali);
    expect(await code(act(bek, body({ id, title: 'Boshqa nom' })))).toBe(404);
    expect(await code(act(bek, { op: 'shareSet', id, on: false }))).toBe(404);
    await act(bek, { op: 'dropSet', id });
    expect((await bankSet(bek, id)).set.title).toBe('Ingliz tili bo‘yicha savollar');
  });
  it('nom, qidiruv va yo‘nalish; oddiy hisob sayt nomidan yoza olmaydi', async () => {
    await save(ali);
    await save(bek, { title: 'Mantiqiy savollar 2', cat: 'logic', by: 'UniStay rasmiy' }, NOW + 1);
    expect((await list(ali, { q: 'ingliz tili' })).items.map((s) => s.title)).toEqual([
      'Ingliz tili bo‘yicha savollar',
      'Ingliz tili: boshlang‘ich daraja',
    ]);
    const logic = await list(ali, { cat: 'logic' });
    expect(logic.items.map((s) => s.cat)).toEqual(['logic', 'logic']);
    expect(logic.items[0].by).not.toMatch(/unistay/i);
    expect((await list(ali, { q: 'bunday narsa yo‘q' })).total).toBe(0);
    expect(await code(act(ali, body({ title: '   ' })))).not.toBe('ok');
  });
  it('ulashish: kamida 3 savol; kutubxonadan olingach boshqalar ko‘rmaydi', async () => {
    expect(await code(act(ali, body({ qs: [q(1)] })))).toBe(400);
    const id = await save(ali, { qs: [q(1)], shared: false });
    expect(await code(act(ali, { op: 'shareSet', id, on: true }))).toBe(400);
    const two = await save(ali);
    await act(ali, { op: 'shareSet', id: two, on: false });
    expect(await code(bankSet(bek, two))).toBe(404);
    expect((await act<BankSet>(ali, { op: 'shareSet', id: two, on: true })).set.shared).toBe(true);
    expect(await code(bankSet(bek, two))).toBe('ok');
  });
  it('yashirish — faqat administrator yoki moderator, sababi egasiga ko‘rinadi', async () => {
    const id = await save(ali);
    for (const a of [bek, teacher])
      expect(await code(act(a, { op: 'hideSet', id, why: 'Sinov sababi' }))).toBe(403);
    await act(admin, { op: 'hideSet', id, why: 'Savolda xato bor' });
    expect(await code(bankSet(bek, id))).toBe(404);
    expect((await list(bek)).items.some((s) => s.id === id)).toBe(false);
    expect((await list(bek, { who: 'hidden' })).items.every((s) => !s.hidden)).toBe(true);
    expect((await bankSet(ali, id)).set.hidden).toBe('Savolda xato bor');
    expect((await list(admin, { who: 'hidden' })).items.map((s) => s.id)).toEqual([id]);
    expect(((await bankDraft(admin, id)) as BankDraft).mine).toBe(false);
    // egasi qayta saqlasa ham yashirilganicha qoladi
    await save(ali, { id });
    expect(await code(bankSet(bek, id))).toBe(404);
    await act(admin, { op: 'hideSet', id, why: null });
    expect(await code(bankSet(bek, id))).toBe('ok');
  });
  it('blankalar soni chegaralangan; shikoyat faqat ko‘ra oladigan blankaga', async () => {
    const id = await save(ali, { shared: false });
    expect(await roomForReport(ali, id)).toMatchObject({ teacher: null });
    expect(await code(roomForReport(bek, id))).toBe(404);
    for (let i = 1; i < BANK.maxSets; i++) await save(ali, { shared: false }, NOW + i);
    expect(await code(act(ali, body()))).toBe(409);
  });
});

describe('rasmlar', () => {
  it('rasm WebP ga qayta yoziladi; rasm bo‘lmagan fayl rad etiladi', async () => {
    const key = await putArenaImage(ali, png, NOW);
    const out = (await readArenaImage(key))!;
    const m = await sharp(out).metadata();
    expect([m.format, m.width]).toEqual(['webp', 900]);
    expect(m.exif).toBeUndefined();
    for (const bad of ['<svg xmlns="http://www.w3.org/2000/svg"/>', '<html></html>', 'MZ'])
      expect(await code(putArenaImage(ali, Buffer.from(bad), NOW))).not.toBe('ok');
    expect(await readArenaImage('../../etc/passwd')).toBeNull();
  });
  it('faqat o‘z rasmi qo‘yiladi; olib tashlangan rasm o‘chadi, xonada ishlatilgani qoladi', async () => {
    const [cover, pic, extra] = await Promise.all(
      [1, 2, 3].map(() => putArenaImage(ali, png, NOW)),
    );
    expect(await code(act(bek, body({ cover })))).toBe(400);
    const id = await save(ali, { cover, qs: [q(1, { img: pic }), q(2, { img: extra }), q(3)] });
    expect((await bankSet(bek, id)).set.cover).toBe(cover);
    const r = await act<{ room: string }>(teacher, {
      op: 'create',
      mode: 'classic',
      source: 'set',
      set: id,
      count: 3,
      perQ: 20,
    });
    expect(r.room).toBeTruthy();
    await save(ali, { id, cover: undefined, qs: [q(1), q(2), q(3)] });
    expect(await readArenaImage(cover)).toBeNull();
    expect(await readArenaImage(pic)).not.toBeNull();
    const own = await putArenaImage(ali, png, NOW);
    const id2 = await save(ali, { cover: own });
    await act(ali, { op: 'dropSet', id: id2 });
    expect(await readArenaImage(own)).toBeNull();
  });
  it('blankaga qo‘yilmagan rasm bir kundan keyin tozalanadi', async () => {
    const lost = await putArenaImage(ali, png, NOW);
    await putArenaImage(ali, png, NOW + 3_600_000);
    expect(await readArenaImage(lost)).not.toBeNull();
    await putArenaImage(ali, png, NOW + 25 * 3_600_000);
    expect(await readArenaImage(lost)).toBeNull();
  });
});

describe('o‘zim ishlayman va men ham o‘ynayman', () => {
  const view = async (a: Actor, room: string, now: number) =>
    (await arenaView(a, room, '', now)) as ArenaRoomView;
  const rightOf = (v: ArenaRoomView) => v.question!.a.findIndex((x) => x.startsWith('To‘g‘ri'));

  it('bir kishilik o‘yin darhol boshlanadi, javobdan keyin yopiladi, kodi yo‘q va ballsiz', async () => {
    const id = await save(ali, { qs: [q(1), q(2), q(3)] });
    const r = await act<{ room: string; code?: string }>(bek, {
      op: 'create',
      mode: 'classic',
      source: 'set',
      set: id,
      count: 3,
      perQ: 30,
      solo: true,
    });
    expect(r.code).toBeUndefined();
    let t = NOW + SEC;
    let v = await view(bek, r.room, t);
    expect(v).toMatchObject({
      role: 'host',
      solo: true,
      status: 'question',
      code: '',
      official: false,
    });
    expect(v.review).toBeNull();
    expect(JSON.stringify(v.question)).not.toMatch(/"c":|"e":/);
    expect(await code(arenaView(ali, r.room, '', t))).toBe(403);
    for (let i = 0; i < 3; i++) {
      await act(bek, { op: 'answer', room: r.room, qi: i, choice: rightOf(v) }, (t += SEC));
      v = await view(bek, r.room, (t += SEC));
      expect(v.open).toBe(false);
      expect(v.review).not.toBeNull();
      v = await act<ArenaRoomView>(
        bek,
        { op: i < 2 ? 'next' : 'finish', room: r.room },
        (t += SEC),
      );
    }
    expect(v.result).toMatchObject({ correct: 3, total: 3, counted: false });
    const h = await arenaHome(bek, t);
    expect(h.points).toBe(0);
    expect(h.stats).toMatchObject({ games: 1, correct: 3, perfect: 1, hosted: 0 });
    expect(h.hosted).toEqual([]);
    expect(h.recent[0]).toMatchObject({ id: r.room });
    expect((await bankSet(ali, id)).set.uses).toBe(1);
  });
  it('yangi bir kishilik o‘yin tashlab ketilganini yopadi; poyga yakka o‘ynalmaydi', async () => {
    const solo = {
      op: 'create',
      mode: 'classic',
      source: 'set',
      set: STARTER[0].id,
      count: 3,
      perQ: 30,
      solo: true,
    };
    const a = await act<{ room: string }>(ali, solo);
    const b = await act<{ room: string }>(ali, solo, NOW + SEC);
    expect((await view(ali, a.room, NOW + 2 * SEC)).status).toBe('closed');
    expect((await view(ali, b.room, NOW + 2 * SEC)).status).toBe('question');
    expect(await code(act(ali, { ...solo, mode: 'race' }))).toBe(400);
  });
  it('tashkilotchi ham o‘ynaydi: o‘qituvchida ham ballsiz, javobigacha to‘g‘risi ko‘rinmaydi', async () => {
    const id = await save(teacher, { shared: false });
    const r = await act<{ room: string; code: string }>(teacher, {
      op: 'create',
      mode: 'classic',
      source: 'set',
      set: id,
      count: 3,
      perQ: 30,
      play: true,
      nick: 'Boshlovchi',
    });
    await act(ali, { op: 'join', code: r.code, nick: 'Lochin' }, NOW + SEC);
    let v = await act<ArenaRoomView>(teacher, { op: 'start', room: r.room }, NOW + 2 * SEC);
    expect(v).toMatchObject({ role: 'host', play: true, official: false, players: 2 });
    expect(v.me?.nick).toBe('Boshlovchi');
    expect(v.review).toBeNull();
    await act(teacher, { op: 'answer', room: r.room, qi: 0, choice: rightOf(v) }, NOW + 3 * SEC);
    v = await view(teacher, r.room, NOW + 4 * SEC);
    expect(v.open).toBe(true); // Lochin hali javob bermagan
    expect(v.review).toBeNull();
    await act(ali, { op: 'answer', room: r.room, qi: 0, choice: 0 }, NOW + 5 * SEC);
    v = await view(ali, r.room, NOW + 6 * SEC);
    expect(v.open).toBe(false);
    expect(v.review).not.toBeNull();
    await act(teacher, { op: 'finish', room: r.room }, NOW + 7 * SEC);
    expect((await arenaHome(ali, NOW + 8 * SEC)).points).toBe(0);
    const rep = await arenaReport(teacher, r.room, NOW + 8 * SEC);
    expect(rep.participants).toBe(2);
    expect((await arenaHome(teacher, NOW + 8 * SEC)).stats).toMatchObject({ hosted: 1, games: 1 });
  });
  it('administrator kod bilan kirsa — ishtirokchi (oldindan javob ko‘rmaydi), kirmasa — kuzatuvchi', async () => {
    const id = await save(ali);
    const r = await act<{ room: string; code: string }>(ali, {
      op: 'create',
      mode: 'classic',
      source: 'set',
      set: id,
      count: 3,
      perQ: 30,
    });
    expect((await view(admin, r.room, NOW + SEC)).role).toBe('viewer');
    await act(admin, { op: 'join', code: r.code, nick: 'Burgut' }, NOW + 2 * SEC);
    await act(ali, { op: 'start', room: r.room }, NOW + 3 * SEC);
    const v = await view(admin, r.room, NOW + 4 * SEC);
    expect(v).toMatchObject({ role: 'player', status: 'question', review: null });
    expect(v.me?.nick).toBe('Burgut');
    expect(v.answeredNow).toBeUndefined();
  });
  it('0015 dan oldin saqlangan eski blanka ham ochiladi', async () => {
    const id = await save(ali, { shared: false });
    const { keyOf } = await import('../lib/server/arena/store');
    await siteUpdate({
      ['arenaLive/sets/' + keyOf(ali.id) + '/' + id]: {
        id,
        title: 'Eski to‘plam',
        qs: [q(1), q(2), q(3)],
        at: NOW,
      },
    });
    expect((await bankSet(ali, id)).set).toMatchObject({
      title: 'Eski to‘plam',
      cat: 'other',
      shared: false,
    });
  });
});
