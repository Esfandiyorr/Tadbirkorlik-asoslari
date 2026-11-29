import { beforeAll, beforeEach, expect, it, vi } from 'vitest';
import type { Actor } from '../lib/types';
import {
  forgetGoogleLink,
  googleLinkStatus,
  googleLinkedIds,
  googleSession,
  linkGoogle,
  unlinkGoogle,
} from '../lib/server/google-link';
import { originalPinKey } from '../lib/server/student-password';
import { sharedLogin } from '../lib/server/shared-login';
import { resetSiteMemory, siteUpdate } from '../lib/server/site-content';

/* 🔗 Google hisobini eski talaba profiliga ulash: ism-familiya + parol bilan tasdiqlanadi, keyin Google bilan
   kirganda server shu brauzerni profil egasi qiladi. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => resetSiteMemory());

const db: Record<string, any> = {
  students: {
    gozal: { name: 'Go‘zal', surname: "Jo'rayeva", status: 'ok', group: 'AP-223', authVersion: 1 },
    ali1: { name: 'Ali', surname: 'Valiyev', status: 'ok', group: 'AP-223', authVersion: 1 },
    ali2: { name: 'Ali', surname: 'Valiyev', status: 'ok', group: 'AP-224', authVersion: 1 },
    own: { name: 'Sardor', surname: 'Karimov', status: 'ok', group: 'AP-223', ownPassword: 5 },
    gone: { name: 'Blok', surname: 'Qilingan', status: 'blocked' },
  },
  keys: { own: originalPinKey('Sardor', 'Karimov', '4321') },
};
const read = async (path: string) =>
  path.split('/').reduce((v: any, k) => (v == null ? v : v[k]), db);
const g1 = { uid: 'google-1', email: 'a@example.com' };
const g2 = { uid: 'google-2' };
const now = Date.UTC(2026, 10, 29, 12);

it('a student links the old profile with name and 1111; the apostrophe and name order do not matter', async () => {
  expect(await googleLinkStatus(g1, read)).toEqual({ linked: null });
  const r = await linkGoogle(g1, { name: 'JOʻRAYEVA  Go’zal', password: '1111' }, true, now, read);
  expect(r).toEqual({
    linked: { id: 'gozal', name: 'Go‘zal', surname: "Jo'rayeva", group: 'AP-223' },
  });
  expect((await googleLinkStatus(g1, read)).linked?.id).toBe('gozal');
  expect(await googleLinkedIds()).toEqual(['gozal']);
  // Google bilan kirish: shu brauzer (anonim seans) profil egasi bo'ladi
  const write = vi.fn();
  await googleSession('anon-1', g1, 'gozal', read, write);
  expect(write).toHaveBeenCalledWith({ 'owners/gozal/anon-1': expect.stringMatching(/^google:/) });
  // boshqa profilga — yo'q
  await expect(googleSession('anon-1', g1, 'ali1', read, vi.fn())).rejects.toMatchObject({
    status: 403,
  });
  // server ochgan seans: dvigatelning «seans tekshiruvi» google: belgisini ham qabul qiladi
  expect(
    await sharedLogin(
      'anon-1',
      { id: 'gozal', session: true },
      true,
      async (p) => (p.startsWith('owners/') ? 'google:abc' : db.students.gozal),
      vi.fn(),
    ),
  ).toEqual({ ok: true });
});

it('a personal password is checked; 1111 is refused after an own password; guesses are limited', async () => {
  await expect(
    linkGoogle(g1, { name: 'Sardor Karimov', password: '1111' }, true, now, read),
  ).rejects.toMatchObject({
    status: 403,
    message: expect.stringContaining('1111 endi ishlamaydi'),
  });
  expect(
    (await linkGoogle(g1, { name: 'Karimov Sardor', password: '4321' }, true, now, read)).linked
      ?.id,
  ).toBe('own');
  // noto'g'ri parol 5 marta — 15 daqiqa kutadi
  for (let i = 0; i < 5; i++)
    await expect(
      linkGoogle(g2, { name: 'Sardor Karimov', password: '9999' }, true, now, read),
    ).rejects.toMatchObject({ status: 403 });
  await expect(
    linkGoogle(g2, { name: 'Sardor Karimov', password: '4321' }, true, now, read),
  ).rejects.toMatchObject({ status: 429 });
  expect(
    (
      await linkGoogle(
        g2,
        { name: 'Sardor Karimov', password: '4321' },
        true,
        now + 16 * 60000,
        read,
      )
    ).linked?.id,
  ).toBe('own');
  // bloklangan profil va 1111 o'chirilgan sayt
  await expect(
    linkGoogle(g1, { name: 'Blok Qilingan', password: '1111' }, true, now, read),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    linkGoogle(g1, { name: 'Gozal Jorayeva', password: '1111' }, false, now, read),
  ).rejects.toMatchObject({ status: 403 });
});

it('namesakes choose their group; relinking moves the link; the administrator can unlink', async () => {
  const pick = await linkGoogle(g1, { name: 'Ali Valiyev', password: '1111' }, true, now, read);
  expect(pick).toEqual({
    choose: [
      { id: 'ali1', label: 'AP-223 · ali1' },
      { id: 'ali2', label: 'AP-224 · ali2' },
    ],
  });
  await linkGoogle(g1, { name: 'Ali Valiyev', password: '1111', id: 'ali2' }, true, now, read);
  expect((await googleLinkStatus(g1, read)).linked?.id).toBe('ali2');
  // boshqa Google o'sha profilni ulasa — avvalgisi uziladi
  await linkGoogle(g2, { name: 'Ali Valiyev', password: '1111', id: 'ali2' }, true, now, read);
  expect((await googleLinkStatus(g1, read)).linked).toBeNull();
  expect((await googleLinkStatus(g2, read)).linked?.id).toBe('ali2');
  const student = { id: 's', uid: 's', role: 'student' } as unknown as Actor;
  const admin = { id: 'a', uid: 'a', role: 'admin' } as unknown as Actor;
  await expect(unlinkGoogle(student, { id: 'ali2' })).rejects.toMatchObject({ status: 403 });
  await unlinkGoogle(admin, { id: 'ali2' });
  expect((await googleLinkStatus(g2, read)).linked).toBeNull();
  // hisob o'chirilganda bog'lanish ham o'chadi
  await linkGoogle(g1, { name: 'Gozal Jorayeva', password: '1111' }, true, now, read);
  await siteUpdate(await forgetGoogleLink('gozal'));
  expect((await googleLinkStatus(g1, read)).linked).toBeNull();
  expect(await googleLinkedIds()).toEqual([]);
});
