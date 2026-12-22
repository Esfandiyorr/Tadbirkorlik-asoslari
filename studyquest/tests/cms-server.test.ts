import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory } from '../lib/server/site-content';
import { cmsState, manageContent } from '../lib/server/cms/service';
import { currentLive } from '../lib/server/cms/live';
import { notifyTexts } from '../lib/server/cms/notify';
import { itemId } from '../lib/cms/types';
import {
  chief,
  cmsScenarios,
  draft,
  editor,
  publishAll,
  status,
  student,
  text,
  who,
} from './cms-scenarios';

/* 🧩 10.1–10.3: kontent serveri (demo ombori). PostgreSQL — tests/cms-postgres.test.ts. */
let repo: MemoryRepository;
const helper = who('yordamchi');
beforeEach(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  delete process.env.UNISTAY_MODULES;
  resetSiteMemory();
  delete (globalThis as { __sqCmsLive?: unknown }).__sqCmsLive;
  repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  for (const u of [chief, editor, helper, student])
    await repo.transaction(async (tx) => {
      tx.set('users', u.id, { id: u.id, name: u.name, role: u.role });
    });
});
afterEach(() => {
  delete process.env.UNISTAY_MODULES;
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});

describe('kontent serveri (demo)', () => {
  cmsScenarios();

  it('vakolat alohida beriladi va olinsa darhol yopiladi; xodimga nashr huquqi berilmaydi', async () => {
    const give = (uid: string, perms: string[]) =>
      manageContent(chief, { op: 'perms', uid, perms });
    await give('muharrir', ['view', 'text', 'publish']);
    await draft(editor, text('home.greeting-1.title'), 'x').catch(() => {});
    expect((await cmsState(editor)).perms).toEqual(['view', 'text', 'publish']);
    await give('muharrir', []);
    await expect(cmsState(editor)).rejects.toMatchObject(status(403));
    // vakolatlar ro'yxati faqat bosh administratorga
    expect((await cmsState(chief)).cfg.perms).toHaveLength(1);
  });

  it('modul o‘chirilganda API yopiq, sayt standart ko‘rinishda', async () => {
    process.env.UNISTAY_MODULES = '-cms';
    await expect(cmsState(chief)).rejects.toThrow();
    expect(await currentLive()).toMatchObject({ rev: 0, layers: {} });
  });

  it('bildirishnoma shabloni: yopiq sinovda standart, ochilganda nashr qilingani', async () => {
    await draft(chief, text('notify.topic-open.title'), '🎉 {number}-mavzu tayyor');
    await publishAll(chief);
    expect((await notifyTexts())('topic-open.title', { number: 3 })).toBe('🟢 3-mavzu ochildi');
    await manageContent(chief, { op: 'mode', mode: 'all' });
    const T = await notifyTexts();
    expect(T('topic-open.title', { number: 3 })).toBe('🎉 3-mavzu tayyor');
    expect(T('topic-open.text', { topic: 'Biznes reja' })).toBe('Biznes reja');
  });

  it('qoralama nashr qilinganiga teng bo‘lsa — ortiqcha yozuv qolmaydi', async () => {
    const key = 'notify.video.text';
    await draft(chief, text(key), 'Yangi');
    await publishAll(chief);
    await draft(chief, text(key), 'Boshqa');
    const d = (await cmsState(chief)).drafts[0];
    await draft(chief, text(key), 'Yangi', d.v);
    expect((await cmsState(chief)).drafts).toEqual([]);
    expect((await cmsState(chief)).items.map((x) => itemId(x))).toEqual([itemId(text(key))]);
  });
});
