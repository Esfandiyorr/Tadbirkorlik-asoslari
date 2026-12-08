import { beforeEach, afterEach, expect, it, vi } from 'vitest';

/* 🔐 Arena bazasi kaliti (lib/server/rt-token.ts): kirgan foydalanuvchi — sq:'u', mehmon — sq:'g' (manzil bo'yicha
   cheklangan), uid foydalanuvchi id'sini ochiq ko'rsatmaydi, Google javobi bo'lmasa — 503. */
const mocks = vi.hoisted(() => ({ custom: vi.fn(), demo: false }));
vi.mock('server-only', () => ({}));
vi.mock('../lib/server/repository', () => ({
  demo: () => mocks.demo,
  authAdmin: () => ({ createCustomToken: mocks.custom }),
}));
import { GUEST_PER_HOUR, guestAllowed, rtToken, rtUid } from '../lib/server/rt-token';
import type { Actor } from '../lib/types';

const ok = (idToken = 'id-token') =>
  vi.fn(async () => new Response(JSON.stringify({ idToken, expiresIn: '3600' }), { status: 200 }));
const student = { id: 'legacy_ali', role: 'student' } as Actor;
beforeEach(() => {
  mocks.demo = false;
  mocks.custom.mockReset().mockResolvedValue('custom-token');
  vi.stubEnv('NEXT_PUBLIC_FIREBASE_API_KEY', 'web-key');
});
afterEach(() => vi.unstubAllEnvs());

it('a signed-in user gets a user token whose uid does not reveal the account id', async () => {
  const fetcher = ok();
  const t = await rtToken(student, undefined, '1.1.1.1', fetcher as unknown as typeof fetch);
  expect(t).toMatchObject({ token: 'id-token', kind: 'u' });
  expect(t.exp).toBeGreaterThan(Date.now() + 3000000);
  const [uid, claims] = mocks.custom.mock.calls[0];
  expect(uid).toMatch(/^sq-[a-f0-9]{32}$/);
  expect(uid).not.toContain('ali');
  expect(claims).toEqual({ sq: 'u' });
  const [url, init] = (fetcher.mock.calls as unknown as [string, RequestInit][])[0];
  expect(url).toContain('accounts:signInWithCustomToken?key=web-key');
  expect(JSON.parse(String(init.body))).toEqual({ token: 'custom-token', returnSecureToken: true });
  expect(rtUid(student)).toBe(uid);
});

it('a guest gets a guest token only with a valid browser key and a limited number per address', async () => {
  const g = 'a'.repeat(24);
  const t = await rtToken(null, g, '2.2.2.2', ok() as unknown as typeof fetch);
  expect(t.kind).toBe('g');
  expect(mocks.custom).toHaveBeenCalledWith('sqg-' + g, { sq: 'g' });
  await expect(
    rtToken(null, 'bad', '2.2.2.3', ok() as unknown as typeof fetch),
  ).rejects.toMatchObject({
    status: 400,
  });
  const now = Date.now();
  for (let i = 0; i < GUEST_PER_HOUR; i++) expect(guestAllowed('3.3.3.3', now)).toBe(true);
  expect(guestAllowed('3.3.3.3', now)).toBe(false);
  expect(guestAllowed('3.3.3.3', now + 3600001)).toBe(true);
});

it('fails clearly when Google does not exchange the token, and is skipped in demo mode', async () => {
  const bad = vi.fn(async () => new Response('{}', { status: 400 }));
  await expect(
    rtToken(student, undefined, '4.4.4.4', bad as unknown as typeof fetch),
  ).rejects.toMatchObject({
    status: 503,
  });
  mocks.demo = true;
  expect(await rtToken(null, undefined, '4.4.4.4')).toMatchObject({ token: '', kind: 'demo' });
  expect(mocks.custom).toHaveBeenCalledTimes(1);
});
