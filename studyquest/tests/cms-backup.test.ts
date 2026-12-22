import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gunzipSync, gzipSync } from 'node:zlib';
import { collectBackup } from '../lib/server/backup';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteUpdate } from '../lib/server/site-content';
import { chief, student, T0 } from './cms-scenarios';
import { contentPicture, expectFull, fillContent, worksAfterRestore } from './cms-backup-scenario';

/* ♻️ 10.x: hozirgi sayt zaxirasidan (bitta JSON fayl, Google'dan tashqarida) kontentni haqiqatan tiklash.
   Baza butunlay o'chirilgandan keyin fayldan qaytariladi va har bir narsa solishtiriladi. Ma'lumot sun'iy. */
const fresh = async () => {
  resetSiteMemory();
  delete (globalThis as { __sqCmsLive?: unknown }).__sqCmsLive;
  const repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  for (const u of [chief, student])
    await repo.transaction(async (tx) => {
      tx.set('users', u.id, { id: u.id, name: u.name, role: u.role });
    });
};
beforeEach(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  await fresh();
});
afterEach(() => {
  resetSiteMemory();
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});

describe('kontent zaxirasi (JSON)', () => {
  it('baza yo‘qolgandan keyin matn, rasm, dizayn, qoralama, tarix, reja va tanlov fayldan qaytadi', async () => {
    await fillContent();
    const before = await contentPicture();
    expectFull(before);
    const file = gzipSync(JSON.stringify(await collectBackup(T0)));

    await fresh();
    expect((await contentPicture()).media).toEqual([]);

    const backup = JSON.parse(gunzipSync(file).toString()) as {
      complete: boolean;
      rtdb: { site: Record<string, unknown> };
    };
    expect(backup.complete).toBe(true);
    await siteUpdate(backup.rtdb.site); // tiklash skripti ham shu daraxtni yangi bazaga yozadi
    const after = await contentPicture();
    expect(after).toEqual(before);
    await worksAfterRestore();
  });
});
