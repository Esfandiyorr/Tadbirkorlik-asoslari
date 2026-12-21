import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import type { ArenaRoomView } from '../lib/arena/types';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteGet } from '../lib/server/site-content';
import { setLearnConfig } from '../lib/server/learn-config';
import { mistakesView } from '../lib/server/mistakes';
import {
  arenaAct,
  arenaHome,
  arenaReport,
  arenaView,
  resetArenaMemory,
} from '../lib/server/arena/engine';
import {
  ARENA,
  answerPoints,
  cleanNick,
  places,
  raceStandings,
  roundPct,
  shortName,
  splitEven,
} from '../lib/arena/core';

/* 🏟 09: Arena «Jonli test» — sintetik ma'lumot bilan (haqiqiy odamlar yo'q). Server qatlami: ikki parallel xona,
   40 ishtirokchi, takroriy javob, bitta hisob ikki qurilmada, boshqa guruh, uzilib qaytish, muddati o'tgan kod,
   takroriy yakunlash, jamoa formulasi, talaba xonasi ballsiz, ball faqat serverda. */
const who = (id: string, role = 'student', classId = 'AP-223') =>
  ({
    id,
    uid: id,
    role,
    name: 'Sinov Ishtirokchi ' + id.slice(-2),
    classId,
    learnerType: 'university',
  }) as unknown as Actor;
const admin = who('sinov_admin', 'admin', '');
const teacher = who('sinov_oqituvchi', 'teacher', '');
const teacher2 = who('sinov_oqituvchi2', 'teacher', '');
const students = Array.from({ length: 40 }, (_, i) =>
  who('sinov_t' + String(i + 1).padStart(2, '0')),
);
const NOW = Date.UTC(2026, 11, 21, 9, 0);
const SEC = 1000;
type Created = { room: string; code: string };
type Joined = { room: string; host: boolean; nick?: string; again?: boolean };
type Answered = { accepted: boolean; qi: number; choice: number; again: boolean };

const make = (a: Actor, extra: Record<string, unknown> = {}, now = NOW) =>
  arenaAct(
    a,
    {
      op: 'create',
      mode: 'classic',
      source: 'topics',
      topics: ['m1', 'm2'],
      count: 5,
      perQ: 20,
      show: 'each',
      ...extra,
    },
    '',
    now,
  ) as Promise<Created>;
const join = (a: Actor, code: string, now = NOW, ip = '') =>
  arenaAct(a, { op: 'join', code }, ip, now) as Promise<Joined>;
const act = (a: Actor, op: string, room: string, now: number) =>
  arenaAct(a, { op, room }, '', now) as Promise<ArenaRoomView>;
const answer = (a: Actor, room: string, qi: number, choice: number, now: number) =>
  arenaAct(a, { op: 'answer', room, qi, choice }, '', now) as Promise<Answered>;
const view = (a: Actor, room: string, now: number, v = '') =>
  arenaView(a, room, v, now) as Promise<ArenaRoomView>;

beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(async () => {
  resetSiteMemory();
  resetArenaMemory();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(
    new MemoryRepository(),
  );
  await setLearnConfig(admin, { part: 'arena', mode: 'all' }, NOW);
  await setLearnConfig(admin, { part: 'mistakes', mode: 'all' }, NOW);
});
afterEach(() => {
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});

describe('core rules', () => {
  it('gives at most a 20 % speed bonus and none in the race', () => {
    expect(answerPoints(false, 0, 20000, 'classic')).toBe(0);
    expect(answerPoints(true, 0, 20000, 'classic')).toBe(120);
    expect(answerPoints(true, 10000, 20000, 'classic')).toBe(110);
    expect(answerPoints(true, 20000, 20000, 'classic')).toBe(100);
    expect(answerPoints(true, 99999, 20000, 'brand')).toBe(100);
    expect(answerPoints(true, 0, 20000, 'race')).toBe(100);
    expect(answerPoints(true, 19000, 20000, 'race')).toBe(100);
  });

  it('uses correct answerers / members at round start × 100, averages rounds, shares tied places', () => {
    expect(roundPct(['a', 'b', 'c', 'd'], new Set(['a', 'b', 'c']))).toBe(75);
    // kichik (2 kishi) va katta (6 kishi) jamoa teng sharoitda: ikkalasida yarmi topdi — 50 %
    const rounds = [
      {
        roster: { a: ['a1', 'a2'], b: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'], c: ['c1', 'c2', 'c3'] },
        correct: ['a1', 'b1', 'b2', 'b3', 'c1', 'c2', 'c3'],
      },
      {
        // b4 raund o'rtasida chiqib ketdi: raund boshidagi soni (6) o'zgarmaydi; kech kelgan x javobi hisoblanmaydi
        roster: { a: ['a1', 'a2'], b: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'], c: ['c1', 'c2', 'c3'] },
        correct: ['a1', 'a2', 'b1', 'b2', 'b3', 'b5', 'b6', 'x9', 'c1'],
      },
    ];
    const st = raceStandings(['a', 'b', 'c'], rounds);
    expect(st.map((s) => s.rounds)).toEqual([
      [50, 100],
      [50, (5 * 100) / 6],
      [100, 100 / 3],
    ]);
    expect(st.map((s) => s.avg)).toEqual([75, 66.7, 66.7]);
    // teng natija — bir xil o'rin, keyingisi o'tkazib yuboriladi
    expect(st.map((s) => s.place)).toEqual([1, 2, 2]);
    expect(places([90, 90, 70, 70, 10])).toEqual([1, 1, 3, 3, 5]);
  });

  it('splits teams evenly and keeps personal data off the big screen', () => {
    const ids = Array.from({ length: 10 }, (_, i) => 'p' + i);
    const { assign, teams } = splitEven(ids, 3);
    const sizes = teams.map((t) => Object.values(assign).filter((x) => x === t).length);
    expect(sizes.sort()).toEqual([3, 3, 4]);
    expect(shortName('Madina Ergasheva')).toBe('Madina E.');
    expect(shortName('')).toBe('Ishtirokchi');
    expect(cleanNick('+998 90 123 45 67')).toBe('');
    expect(cleanNick('ali@example.com')).toBe('aliexample.com');
    expect(cleanNick('  Lochin  ')).toBe('Lochin');
  });
});

describe('live test rooms', () => {
  it('runs one room with 40 participants: server scoring, single answer per question, no early leak', async () => {
    const { room, code } = await make(teacher, { count: 4 });
    expect(code).toMatch(/^[1-9]\d{5}$/);
    for (const s of students) expect((await join(s, code)).room).toBe(room);
    // qayta kirish — yangi ishtirokchi emas
    expect(await join(students[0], code)).toMatchObject({ room, again: true });
    let v = await view(teacher, room, NOW);
    expect(v).toMatchObject({ role: 'host', status: 'lobby', players: 40 });
    // katta ekranda faqat taxallus: ism-familiya to'liq emas, id yo'q
    expect(v.nicks).toContain('Sinov I.');
    expect(JSON.stringify(v)).not.toContain('sinov_t01');

    const t0 = NOW + 10 * SEC;
    await act(teacher, 'start', room, t0);
    const pv = await view(students[0], room, t0 + 1000);
    expect(pv).toMatchObject({ status: 'question', qi: 0, open: true, review: null });
    expect(pv.endsIn).toBe(19000);
    // to'g'ri javob va izoh savol yopilmaguncha yuborilmaydi
    expect(JSON.stringify(pv)).not.toMatch(/"c":|"e":/);
    const host = await view(teacher, room, t0 + 1000);
    expect(host.review).toBeNull();

    // to'g'ri javobni bilish uchun: savollar xonada (faqat serverda)
    const stored = (await siteGet<{ qs: { c: number }[] }>('arenaLive/rooms/' + room))!;
    const right = stored.qs[0].c;
    const wrong = (right + 1) % 4;
    // 30 kishi to'g'ri (turli tezlikda), 10 kishi noto'g'ri
    for (let i = 0; i < 40; i++) {
      const r = await answer(students[i], room, 0, i < 30 ? right : wrong, t0 + 2000 + i * 100);
      expect(r).toEqual({ accepted: true, qi: 0, choice: i < 30 ? right : wrong, again: false });
    }
    // bitta hisob ikki qurilmada: ikkinchi javob yozilmaydi, birinchisi qaytadi
    expect(await answer(students[0], room, 0, wrong, t0 + 6000)).toEqual({
      accepted: true,
      qi: 0,
      choice: right,
      again: true,
    });
    // mijoz ballni yubora olmaydi
    await expect(
      arenaAct(students[1], { op: 'answer', room, qi: 0, choice: right, pts: 9999 }, '', t0 + 6000),
    ).rejects.toThrow();
    expect((await view(teacher, room, t0 + 6000)).answeredNow).toBe(40);

    // vaqt tugadi: javob qabul qilinmaydi
    await expect(answer(who('sinov_kech'), room, 0, right, t0 + 21000)).rejects.toMatchObject({
      status: 409,
    });
    await expect(answer(students[2], room, 0, right, t0 + 20000)).rejects.toMatchObject({
      status: 409,
    });
    const closed = await view(students[0], room, t0 + 20000);
    expect(closed.review).toMatchObject({ c: right, pct: 75, answered: 40, common: wrong });
    expect(closed.me).toMatchObject({ answer: { choice: right, ok: true } });
    expect(closed.me!.points).toBeGreaterThan(100);
    expect(closed.me!.points).toBeLessThanOrEqual(120);
    expect(closed.top![0].points).toBeLessThanOrEqual(120);

    // qolgan savollar: o'qituvchi erta yopadi va keyingisiga o'tadi
    let t = t0 + 21000;
    for (let qi = 1; qi < 4; qi++) {
      await act(teacher, 'next', room, t);
      const c = (await siteGet<{ qs: { c: number }[] }>('arenaLive/rooms/' + room))!.qs[qi].c;
      for (let i = 0; i < 40; i += 2) await answer(students[i], room, qi, c, t + 1000);
      await act(teacher, 'close', room, t + 2000);
      t += 3000;
    }
    // takroriy yakunlash (ikki marta bir vaqtda): ball bir marta yoziladi
    await Promise.all([act(teacher, 'finish', room, t), act(teacher, 'finish', room, t + 1)]);
    v = await view(students[0], room, t + 5000);
    expect(v.status).toBe('done');
    expect(v.result).toMatchObject({ correct: 4, total: 4, counted: true });
    const home = await arenaHome(students[0], t + 6000);
    expect(home.points).toBe(v.result!.points);
    expect(home.recent[0]).toMatchObject({ id: room, mine: { correct: 4, total: 4 } });
    const pts = await siteGet<Record<string, unknown>>(
      'arenaLive/points/' + Object.keys((await siteGet('arenaLive/points'))!)[0],
    );
    expect(Object.keys(pts!)).toEqual([room]);
    // keyin yana yakunlash bosilsa ham ball o'zgarmaydi
    await act(teacher, 'finish', room, t + 7000);
    expect((await arenaHome(students[0], t + 8000)).points).toBe(home.points);
    // kod bo'shadi
    await expect(join(students[5], code, t + 9000)).rejects.toMatchObject({ status: 404 });

    // noto'g'ri javob — «Xatolarim daftari»ga (mavzu testidagi savol)
    const book = await mistakesView(students[35], t + 9000);
    expect(book.feed.total).toBe(1);

    // o'qituvchi hisoboti: savollar bo'yicha natija, eng qiyin savol, qayta tushuntirish
    const rep = await arenaReport(teacher, room, t + 9000);
    expect(rep).toMatchObject({ participants: 40, status: 'done' });
    expect(rep.questions[0]).toMatchObject({ answered: 40, pct: 75 });
    expect(rep.questions[1]).toMatchObject({ answered: 20, pct: 100 });
    expect(rep.rows).toHaveLength(40);
    expect(JSON.stringify(rep)).not.toContain('sinov_t');
    // boshqa o'qituvchi hisobotni ko'ra olmaydi, administrator ko'radi
    await expect(arenaReport(teacher2, room, t)).rejects.toMatchObject({ status: 403 });
    expect((await arenaReport(admin, room, t)).participants).toBe(40);
  });

  it('keeps two parallel rooms apart and lets only the owner control a room', async () => {
    const A = await make(teacher, { count: 3 });
    const B = await make(teacher2, { count: 3, mode: 'brand', source: 'brand', topics: [] });
    expect(A.code).not.toBe(B.code);
    for (const s of students.slice(0, 20)) await join(s, A.code);
    for (const s of students.slice(20)) await join(s, B.code);
    await expect(act(teacher2, 'start', A.room, NOW + SEC)).rejects.toMatchObject({ status: 403 });
    await expect(act(students[0], 'finish', A.room, NOW + SEC)).rejects.toMatchObject({
      status: 403,
    });
    await act(teacher, 'start', A.room, NOW + SEC);
    await act(teacher2, 'start', B.room, NOW + SEC);
    // A xonasidagi talaba B xonasiga javob yubora olmaydi
    await expect(answer(students[0], B.room, 0, 0, NOW + 2 * SEC)).rejects.toMatchObject({
      status: 403,
    });
    await answer(students[0], A.room, 0, 0, NOW + 2 * SEC);
    await answer(students[25], B.room, 0, 1, NOW + 2 * SEC);
    expect((await view(teacher, A.room, NOW + 3 * SEC)).answeredNow).toBe(1);
    expect((await view(teacher2, B.room, NOW + 3 * SEC)).answeredNow).toBe(1);
    expect((await view(teacher, A.room, NOW + 3 * SEC)).players).toBe(20);
    const bq = await view(students[25], B.room, NOW + 3 * SEC);
    expect(bq.question?.logo?.d).toBeTruthy();
    expect(bq.question?.a).toHaveLength(4);
  });

  it('rejects other groups, limits code guessing and expires codes', async () => {
    const { room, code } = await make(teacher, { groups: ['AP-223'] });
    await expect(join(who('sinov_begona', 'student', 'BX-101'), code)).rejects.toMatchObject({
      status: 403,
    });
    expect(await join(students[0], code)).toMatchObject({ room });
    const log = await siteGet<Record<string, { a: string }>>('arenaLive/log/' + room);
    expect(Object.values(log!).map((x) => x.a)).toContain('join-denied');

    const guesser = who('sinov_taxmin');
    for (let i = 0; i < ARENA.codeTries; i++)
      await expect(join(guesser, String(100000 + i), NOW + i)).rejects.toMatchObject({
        status: 404,
      });
    // to'g'ri kod ham endi 5 daqiqa qabul qilinmaydi
    await expect(join(guesser, code, NOW + 100)).rejects.toMatchObject({ status: 429 });
    expect(await join(guesser, code, NOW + ARENA.codeWindowMs + 200)).toMatchObject({ room });

    // boshlanmagan xona muddati o'tdi — kod ishlamaydi
    const later = NOW + ARENA.lobbyMs + SEC;
    await expect(join(students[1], code, later)).rejects.toMatchObject({ status: 404 });
    expect((await view(teacher, room, later)).status).toBe('closed');
  });

  it('restores state after going offline without a new participant or a restarted timer', async () => {
    const { room, code } = await make(teacher, { show: 'end' });
    await join(students[0], code);
    await join(students[1], code);
    await act(teacher, 'start', room, NOW);
    const first = await view(students[0], room, NOW + 3 * SEC);
    expect(first.endsIn).toBe(17 * SEC);
    // «end» rejimi: savol davomida ball ko'rinmaydi
    expect(first.me).toMatchObject({ points: null, answer: null });
    await answer(students[0], room, 0, 2, NOW + 4 * SEC);
    // internet uzildi, 8 soniyadan keyin qaytdi: o'sha savol, qolgan vaqt kamaygan, javobi saqlangan
    const back = await view(students[0], room, NOW + 12 * SEC, first.ver);
    expect(back).toMatchObject({ same: true, endsIn: 8 * SEC });
    const full = await view(students[0], room, NOW + 12 * SEC);
    expect(full).toMatchObject({ qi: 0, endsIn: 8 * SEC, me: { answer: { choice: 2 } } });
    expect(full.me!.answer).not.toHaveProperty('ok');
    expect(await join(students[0], code, NOW + 13 * SEC)).toMatchObject({ again: true });
    expect((await view(teacher, room, NOW + 13 * SEC)).players).toBe(2);
    // o'qituvchi sahifasi yopilib qaytdi — holat serverda
    expect(await view(teacher, room, NOW + 14 * SEC)).toMatchObject({ status: 'question', qi: 0 });
    // savol yopildi: «end» rejimida o'yinchiga to'g'ri javob ko'rsatilmaydi
    const after = await view(students[0], room, NOW + 21 * SEC);
    expect(after.review).toBeNull();
    expect(after.me!.answer).not.toHaveProperty('ok');
  });

  it('runs the team race with equal teams and the round formula', async () => {
    const { room, code } = await make(teacher, { mode: 'race', teams: 3, count: 3 });
    const nine = students.slice(0, 9);
    for (const s of nine) await join(s, code);
    await act(teacher, 'start', room, NOW);
    const r1 = (await siteGet<{
      qs: { c: number }[];
      assign: Record<string, string>;
      rounds: Record<string, Record<string, string[]>>;
    }>('arenaLive/rooms/' + room))!;
    const sizes = Object.values(r1.rounds['0']).map((x) => x.length);
    expect(sizes).toEqual([3, 3, 3]);
    // 1-raund: a jamoada 3 tadan 3, b da 2, c da 1 to'g'ri; tezlik farq qilmaydi
    const teamOf = (s: Actor) => r1.assign[s.id];
    const okBy: Record<string, number> = { a: 3, b: 2, c: 1 };
    const used: Record<string, number> = { a: 0, b: 0, c: 0 };
    for (const [i, s] of nine.entries()) {
      const t = teamOf(s);
      const ok = used[t]++ < okBy[t];
      await answer(s, room, 0, ok ? r1.qs[0].c : (r1.qs[0].c + 1) % 4, NOW + (i + 1) * SEC);
    }
    // kech kelgan o'yinchi — eng kichik jamoaga, bu raundda hisoblanmaydi
    const late = students[20];
    await join(late, code, NOW + 15 * SEC);
    await answer(late, room, 0, r1.qs[0].c, NOW + 16 * SEC);
    await act(teacher, 'close', room, NOW + 17 * SEC);
    const v = await view(nine[0], room, NOW + 17 * SEC);
    const byKey = Object.fromEntries(v.teams!.map((t) => [t.key, t]));
    expect(byKey.a).toMatchObject({ last: 100, avg: 100, place: 1 });
    expect(byKey.b.last).toBeCloseTo(66.7, 0);
    expect(byKey.c.last).toBeCloseTo(33.3, 0);
    // poygada shaxsiy ball tezlikka bog'liq emas
    const rep = await arenaReport(teacher, room, NOW + 17 * SEC);
    expect(new Set(rep.rows.filter((x) => x.correct).map((x) => x.points))).toEqual(new Set([100]));

    // 2-raund: hamma jamoada hamma to'g'ri — kechki o'yinchi endi a'zo
    await act(teacher, 'next', room, NOW + 18 * SEC);
    const r2 = (await siteGet<{
      qs: { c: number }[];
      rounds: Record<string, Record<string, string[]>>;
    }>('arenaLive/rooms/' + room))!;
    expect(Object.values(r2.rounds['1']).flat()).toContain(late.id);
    for (const s of [...nine, late]) await answer(s, room, 1, r2.qs[1].c, NOW + 19 * SEC);
    await act(teacher, 'close', room, NOW + 20 * SEC);
    const v2 = await view(teacher, room, NOW + 20 * SEC);
    const k2 = Object.fromEntries(v2.teams!.map((t) => [t.key, t]));
    expect(k2.a.avg).toBe(100);
    expect(k2.b.avg).toBeCloseTo(83.3, 1);
    expect(k2.c.avg).toBeCloseTo(66.7, 1);
  });

  it('refuses a race start that would leave a team empty', async () => {
    const { room, code } = await make(teacher, { mode: 'race', teams: 4 });
    for (const s of students.slice(0, 3)) await join(s, code);
    await expect(act(teacher, 'start', room, NOW)).rejects.toMatchObject({ status: 409 });
  });

  it('lets a student open a room without Arena points', async () => {
    const host = students[39];
    const { room, code } = await make(host, {
      source: 'custom',
      topics: [],
      count: 3,
      custom: [
        { q: 'Biznes reja nima?', a: ['Reja', 'Hisob', 'Soliq'], c: 0 },
        { q: 'SWOT nechta qismdan iborat?', a: ['2', '4'], c: 1 },
        {
          q: 'Marketingning 4P modeli?',
          a: ['Mahsulot, narx, joy, targ‘ibot', 'Faqat narx'],
          c: 0,
        },
      ],
    });
    // talabada bir vaqtda bitta ochiq xona
    await expect(make(host)).rejects.toMatchObject({ status: 409 });
    await join(students[0], code);
    await act(host, 'start', room, NOW);
    const c = (await siteGet<{ qs: { c: number }[] }>('arenaLive/rooms/' + room))!.qs;
    for (let qi = 0; qi < 3; qi++) {
      if (qi) await act(host, 'next', room, NOW + qi * 30 * SEC);
      await answer(students[0], room, qi, c[qi].c, NOW + qi * 30 * SEC + SEC);
      await act(host, 'close', room, NOW + qi * 30 * SEC + 2 * SEC);
    }
    await act(host, 'finish', room, NOW + 100 * SEC);
    const v = await view(students[0], room, NOW + 101 * SEC);
    expect(v).toMatchObject({ official: false, result: { correct: 3, counted: false } });
    expect((await arenaHome(students[0], NOW + 102 * SEC)).points).toBe(0);
    // talaba boshqa guruh uchun yopiq xona ocha olmaydi
    await expect(make(students[38], { groups: ['BX-101'] })).rejects.toMatchObject({
      status: 403,
    });
  });

  it('is closed by default: API, view and home', async () => {
    const { room } = await make(teacher);
    await setLearnConfig(admin, { part: 'arena', mode: 'off' }, NOW);
    resetArenaMemory();
    await expect(make(teacher)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
    await expect(view(teacher, room, NOW)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
    expect(await arenaHome(students[0], NOW)).toMatchObject({ open: false, active: [] });
    // sinov: faqat tanlangan guruh (va xodim)
    await setLearnConfig(admin, { part: 'arena', mode: 'pilot', groups: ['AP-223'] }, NOW);
    resetArenaMemory();
    expect((await arenaHome(students[0], NOW)).open).toBe(true);
    expect((await arenaHome(who('sinov_boshqa', 'student', 'BX-101'), NOW)).open).toBe(false);
    expect((await arenaHome(teacher, NOW)).canHost).toBe(true);
  });
});
