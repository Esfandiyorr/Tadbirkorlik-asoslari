import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  copyFiles,
  diskPlace,
  filePlace,
  filesConfig,
  probePlace,
  signV4,
} from '../scripts/unistay-files.mjs';
import { s3Stub } from './s3-stub';

/* 📁 Fayllar joyi: papka va S3-mos ombor bir xil ishlaydi. Tashqi xizmatga ulanilmaydi. */
const EMPTY = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const id = (n: number) => 'fayl-' + String(n).padStart(12, '0');
const dir = mkdtempSync(join(tmpdir(), 'unistay-joy-'));
let stub: Awaited<ReturnType<typeof s3Stub>>;
beforeAll(async () => {
  stub = await s3Stub();
});
beforeEach(() => {
  stub.objects.clear();
  Object.assign(stub.state, { down: false, failNext: 0, refused: 0, page: 1000 });
});
afterAll(async () => {
  await stub.close();
  rmSync(dir, { recursive: true, force: true });
});
const cloud = (extra: Record<string, string> = {}) =>
  filePlace(filesConfig({ ...stub.env, ...extra }));

describe('fayllar joyi', () => {
  it('imzo AWS hujjatidagi namunaga aynan mos (GET, sahifalash)', () => {
    const base = {
      method: 'GET',
      bodyHash: EMPTY,
      keyId: 'AKIAIOSFODNN7EXAMPLE',
      secret: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      region: 'us-east-1',
      amzDate: '20130524T000000Z',
    };
    const host = 'https://examplebucket.s3.amazonaws.com';
    expect(signV4({ ...base, url: host + '/test.txt', headers: { Range: 'bytes=0-9' } })).toContain(
      'Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
    );
    expect(signV4({ ...base, url: host + '/?max-keys=2&prefix=J' })).toContain(
      'Signature=34b48302e7b5fa45bde8084f4b7868a86f0a534bc59db6670ed5711ef69dc6f7',
    );
  });

  it('chala yoki ochiq (http) sozlama jimgina o‘tkazib yuborilmaydi', () => {
    expect(filesConfig({}).kind).toBe('none');
    expect(filesConfig({ UNISTAY_FILES_DIR: '/data/files' })).toEqual({
      kind: 'disk',
      dir: '/data/files',
    });
    const { UNISTAY_FILES_S3_SECRET: _, ...half } = stub.env;
    expect(() => filesConfig({ ...half, UNISTAY_FILES_DIR: dir })).toThrow(/chala/);
    expect(() =>
      filesConfig({ ...stub.env, UNISTAY_FILES_S3_ENDPOINT: 'http://s3.example.uz' }),
    ).toThrow(/https/);
    expect(() => filesConfig({ ...stub.env, UNISTAY_FILES_S3_PREFIX: '../x' })).toThrow();
  });

  it('papka va ombor: yozish, o‘qish, ro‘yxat, o‘chirish bir xil', async () => {
    for (const place of [
      diskPlace(join(dir, 'bir')),
      cloud(),
      cloud({ UNISTAY_FILES_S3_PREFIX: 'unistay/fayl' }),
    ]) {
      expect(await place.empty()).toBe(true);
      expect(await probePlace(place)).toBe(true);
      const body = Buffer.from([0, 1, 2, 255, 254, 10, 13]);
      await place.put(id(1), body);
      expect((await place.get(id(1)))?.equals(body)).toBe(true);
      expect(await place.get(id(2))).toBeNull();
      await expect(place.get('../../etc/passwd')).rejects.toThrow();
      expect(await place.ids()).toEqual([id(1)]);
      expect(await place.empty()).toBe(false);
      await place.remove(id(1));
      await place.remove(id(1)); // ikkinchi marta ham xato emas
      expect(await place.get(id(1))).toBeNull();
      expect(await place.empty()).toBe(true);
    }
    expect(stub.state.refused).toBe(0);
  });

  it('ro‘yxat sahifalab o‘qiladi, begona fayllar olinmaydi; begona fayl bor joy «bo‘sh» emas', async () => {
    stub.state.page = 3;
    const place = cloud({ UNISTAY_FILES_S3_PREFIX: 'a' });
    for (let i = 0; i < 8; i++) await place.put(id(i), Buffer.from('x' + i));
    stub.objects.set('a/begona.txt', Buffer.from('x'));
    stub.objects.set('b/' + id(99).slice(0, 2) + '/' + id(99), Buffer.from('boshqa papka'));
    expect((await place.ids()).sort()).toEqual([...Array(8).keys()].map(id));
    const other = join(dir, 'begona');
    await diskPlace(other).put(id(1), Buffer.from('1'));
    await diskPlace(other).remove(id(1));
    expect(await diskPlace(other).empty()).toBe(true);
    writeFileSync(join(other, 'muhim.txt'), 'x');
    expect(await diskPlace(other).ids()).toEqual([]);
    expect(await diskPlace(other).empty()).toBe(false);
  });

  it('ombor bir zum band bo‘lsa qayta uriniladi; kalit xato yoki ombor yo‘q bo‘lsa — aniq xato', async () => {
    stub.state.failNext = 2;
    await cloud().put(id(1), Buffer.from('a'));
    expect((await cloud().get(id(1)))?.toString()).toBe('a');
    await expect(cloud({ UNISTAY_FILES_S3_SECRET: 'boshqa' }).get(id(1))).rejects.toThrow(/403/);
    await expect(
      cloud({ UNISTAY_FILES_S3_BUCKET: 'yoq' }).put(id(1), Buffer.from('a')),
    ).rejects.toThrow(/topilmadi/);
    stub.state.down = true;
    // tarmoq uzilgan: «fayl yo'q» deb emas, xato deb qaytadi. Xatoda kalit ko'rinmaydi
    const e = await cloud()
      .get(id(1))
      .catch((x: Error) => x);
    expect(e).toBeInstanceOf(Error);
    expect(String(e)).not.toContain(stub.env.UNISTAY_FILES_S3_SECRET);
  });

  it('papkadan omborga ko‘chirish: hammasi yetib boradi, qayta ishga tushsa takrorlanmaydi, farq aniqlanadi', async () => {
    const from = diskPlace(join(dir, 'kochirish'));
    for (let i = 0; i < 5; i++) await from.put(id(i), Buffer.from('mazmun ' + i));
    expect(await copyFiles({ from, to: cloud() })).toEqual({ copied: 5, same: 0, bad: [] });
    expect(await copyFiles({ from, to: cloud() })).toEqual({ copied: 0, same: 5, bad: [] });
    await cloud().put(id(2), Buffer.from('buzilgan'));
    expect((await copyFiles({ from, to: cloud() })).bad).toEqual([id(2)]);
    expect(await from.ids()).toHaveLength(5);
  });
});
