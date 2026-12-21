import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import type { Actor } from '../lib/types';
import { proxy } from '../proxy';
import {
  closedArenaRoute,
  closedGameApi,
  closedGamePage,
  closedItem,
  oldGamesOpen,
} from '../lib/arena/closed';
import { demoKahoot, liveTopUp, manageLive } from '../lib/server/live-admin';
import { liveGame } from '../lib/server/news';
import { raceAct, raceView } from '../lib/server/race';
import { resetSiteMemory } from '../lib/server/site-content';
import { POST as racePost } from '../app/api/race/route';
import { POST as livePost } from '../app/api/live/route';

/* 🔒 09: eski o'yinlar yopilgan (standart holat). Ortga qaytarish — NEXT_PUBLIC_ARENA_OLD_GAMES=open.
   Eski dvigatelning o'z testlari (race, live-admin, news, push, live-player) shu bayroq bilan ishlaydi. */
const admin = { id: 'ad', uid: 'ad', role: 'admin', name: 'Admin' } as unknown as Actor;
const teacher = { id: 't1', uid: 't1', role: 'teacher', name: 'Ustoz' } as unknown as Actor;

beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => {
  delete process.env.NEXT_PUBLIC_ARENA_OLD_GAMES;
  resetSiteMemory();
  Object.assign(demoKahoot, { cfg: null, bank: {}, idx: {}, games: {}, res: {} });
});
afterEach(() => {
  delete process.env.NEXT_PUBLIC_ARENA_OLD_GAMES;
});

const req = (path: string, method = 'GET', body?: unknown) =>
  new NextRequest('https://example.test' + path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
  });

describe('closed list', () => {
  it('closes the old games and keeps live audience tools and solo practice', () => {
    expect(oldGamesOpen()).toBe(false);
    for (const sub of [
      't/poyga',
      't/brand',
      't/matching~x',
      'c/games',
      'c/more-games',
      'h/quiz',
      'jonli',
      'jonli/xona/ABC',
      'live',
      'play',
      'room/ABCD',
      'puzzle',
      'biznes',
      'brand',
    ])
      expect(closedArenaRoute(sub), sub).toBe(true);
    for (const sub of [
      '',
      'xona/r1',
      'kod/123456',
      'yangi/race',
      'vositalar',
      't/swot',
      't/timer',
      'c/methods',
      'h/poll',
      'h/cloud',
      'j/123456',
      'jonli/mashq/q1',
    ])
      expect(closedArenaRoute(sub), sub).toBe(false);
    expect(closedItem({ id: 'swot', cats: ['methods'] })).toBe(false);
    expect(closedItem({ id: 'admin-game', cats: ['games'] })).toBe(true);
    expect(closedItem({ id: 'wheel', cats: ['tools'] })).toBe(true);
    expect(closedGamePage('/poyga')).toBe('poyga');
    expect(closedGamePage('/legacy/arena.html')).toBe('eski');
    expect(closedGamePage('/')).toBe('');
    expect(closedGameApi('/api/race', 'POST')).toBe(true);
    expect(closedGameApi('/api/live', 'POST')).toBe(true);
    expect(closedGameApi('/api/race', 'GET')).toBe(false);
    expect(closedGameApi('/api/arena', 'POST')).toBe(false);
  });
});

describe('server', () => {
  it('proxy sends old pages to the Arena notice and refuses old game writes; reading stays open', async () => {
    for (const [p, to] of [
      ['/poyga', 'poyga'],
      ['/arena.html', 'eski'],
      ['/legacy/arena.html', 'eski'],
    ]) {
      const r = await proxy(req(p));
      expect(r.status, p).toBe(307);
      expect(r.headers.get('location')).toBe('https://example.test/#arena/yopiq/' + to);
    }
    for (const p of ['/api/race', '/api/live']) {
      const r = await proxy(req(p, 'POST', { op: 'join', name: 'Ali' }));
      expect(r.status, p).toBe(410);
      expect(await r.json()).toMatchObject({ code: 'GAME_CLOSED' });
      expect((await proxy(req(p))).status, p).not.toBe(410);
    }
    // yangi Arena yopilmaydi
    expect((await proxy(req('/api/arena', 'POST', { op: 'join', code: '123456' }))).status).toBe(
      200,
    );
    // ortga qaytarish bayrog'i bilan eski sahifalar yana ochiladi
    process.env.NEXT_PUBLIC_ARENA_OLD_GAMES = 'open';
    expect((await proxy(req('/poyga'))).status).toBe(200);
    expect((await proxy(req('/api/race', 'POST', { op: 'join' }))).status).toBe(200);
  });

  it('the old routes refuse writes too (second layer behind the proxy)', async () => {
    for (const post of [racePost, livePost]) {
      const r = await post(req('/api/x', 'POST', { op: 'join', name: 'Ali' }));
      expect(r.status).toBe(410);
      expect(await r.json()).toMatchObject({ code: 'GAME_CLOSED' });
    }
  });

  it('no daily live quiz is announced, built or topped up while closed', async () => {
    const t = Date.now();
    demoKahoot.idx = {
      '2099-01-01': { open: t + 3600000, start: t + 3900000, end: t + 4800000, nq: 15, sp: 1 },
    } as unknown as typeof demoKahoot.idx;
    expect(await liveGame(t)).toBeNull();
    await expect(manageLive(admin, { op: 'rebuild' }, t)).rejects.toMatchObject({ status: 410 });
    await expect(liveTopUp(t)).resolves.toBeUndefined();
    // rollback: o'sha jadval yana e'lon qilinadi
    process.env.NEXT_PUBLIC_ARENA_OLD_GAMES = 'open';
    expect(await liveGame(t)).toBeTruthy();
  });

  it('keeps an earlier race and its points readable after the closure', async () => {
    const t0 = 1_800_000_000_000;
    process.env.NEXT_PUBLIC_ARENA_OLD_GAMES = 'open';
    const pids: string[] = [];
    for (let i = 0; i < 4; i++)
      pids.push((await raceAct(null, { op: 'join', name: 'Talaba ' + i }, t0 + i)).pid!);
    await raceAct(teacher, { op: 'start' }, t0 + 1000);
    const before = await raceView(pids[0], t0 + 1100);
    delete process.env.NEXT_PUBLIC_ARENA_OLD_GAMES;
    // yopilgandan keyin ham o'qiladi — hech narsa o'chirilmagan
    const after = await raceView(pids[0], t0 + 1100);
    expect(after.status).toBe('run');
    expect(after).toEqual(before);
  });
});
