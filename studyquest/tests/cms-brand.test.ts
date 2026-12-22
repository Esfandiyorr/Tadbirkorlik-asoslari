import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import base from '../lib/cms/manifest.json';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory } from '../lib/server/site-content';
import { brandIcon, brandNow } from '../lib/server/cms/brand';
import { GET as manifest } from '../app/api/site/manifest/route';

/* 🏷 10.1: brend elementlari — nashr bo'lmasa saytning o'z manifesti, belgi faqat nashr qilingan rasmdan. */
beforeEach(() => {
  process.env.STUDYQUEST_DEMO = 'true';
  resetSiteMemory();
  (globalThis as any).__sqCmsLive = undefined;
  (globalThis as any).studyquestRepository = Promise.resolve(new MemoryRepository());
});
describe('brend', () => {
  it('manifest nusxasi public/manifest.webmanifest bilan bir xil', () => {
    expect(base).toEqual(JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')));
  });
  it('nashr qilinmagan bo‘lsa standart manifest qaytadi, belgi berilmaydi', async () => {
    expect(await brandNow()).toBeNull();
    const r = await manifest();
    expect(r.headers.get('content-type')).toContain('application/manifest+json');
    expect(await r.json()).toEqual(base);
    expect(await brandIcon('ixtiyoriy-kalit', 192, false)).toBeNull();
    // sharp muhitda ishlaydi (belgi yasash uchun kerak)
    expect(sharp.versions.vips).toBeTruthy();
  });
});
