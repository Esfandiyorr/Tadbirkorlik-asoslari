import fs from 'node:fs';
import net from 'node:net';
import crypto from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  allows,
  isStaffRole,
  matrixRows,
  PERMISSIONS,
  ROLE_TITLES,
  RESOURCE_TITLES,
  ROLES,
} from '@/lib/unistay/permissions';
import { MODULES, standaloneApiAllowed, standaloneModules } from '@/lib/unistay/modules';
import {
  base32Decode,
  base32Encode,
  hotp,
  newRecoveryCodes,
  otpauthUri,
  recoveryHash,
  verifyTotp,
} from '@/lib/server/unistay/totp';
import { antivirusScan, FileRejected, inspectFile } from '@/lib/server/unistay/file-check';
import { redactSecrets } from '@/lib/server/unistay/redact';
import { deviceLabel } from '@/lib/server/unistay/sessions';
import { open, seal, sign, verifySignature } from '@/lib/server/unistay/secret-box';
import { proxy } from '../proxy';

/* 🛡 03-topshiriq: ruxsat jadvali, ikki bosqichli kirish kodi, fayl tekshiruvi, maxfiy maydonlar filtri, CSRF va
   modulni sinov uchun yoqish/ortga qaytarish. Baza bilan ishlaydigan qismi — tests/unistay-accounts-postgres.test.ts. */

describe('ruxsat jadvali', () => {
  it('faqat aniq yozilgan amal ochiq; notanish rol — mehmon', () => {
    expect(allows('guest', 'catalog', 'read')).toBe('public');
    for (const r of ['grades', 'files', 'students', 'profile'] as const)
      expect(allows('guest', r, 'read')).toBeNull();
    expect(allows('hacker', 'grades', 'read')).toBeNull();
    expect(allows('hacker', 'catalog', 'read')).toBe('public');
    // talaba — faqat o'ziniki, boshqalar ro'yxati va rollar yopiq
    expect(allows('student', 'grades', 'read')).toBe('own');
    expect(allows('student', 'grades', 'update')).toBeNull();
    expect(allows('student', 'students', 'read')).toBeNull();
    expect(allows('student', 'roles', 'update')).toBeNull();
    // o'qituvchi — o'z guruhi, rol va o'chirish so'rovlarini hal qilish yo'q
    expect(allows('teacher', 'grades', 'read')).toBe('group');
    expect(allows('teacher', 'roles', 'update')).toBeNull();
    expect(allows('teacher', 'deletion', 'update')).toBeNull();
    // ijrochi — faqat o'ziga biriktirilgan buyurtma
    expect(allows('executor', 'orders', 'read')).toBe('assigned');
    expect(allows('executor', 'grades', 'read')).toBe('own');
    // hech bir roldan boshqa hech kim audit jurnalini o'qimaydi
    expect(ROLES.filter((r) => allows(r, 'audit', 'read'))).toEqual(['admin']);
    expect(ROLES.filter((r) => allows(r, 'roles', 'update'))).toEqual(['admin']);
  });

  it('9 rol, xodim rollari, ro‘yxatdagi rollar bilan bir xil', () => {
    expect(ROLES).toHaveLength(9);
    expect(Object.keys(PERMISSIONS).sort()).toEqual([...ROLES].sort());
    expect(ROLES.filter(isStaffRole)).toEqual([
      'teacher',
      'mentor',
      'executor',
      'moderator',
      'admin',
    ]);
    const used = new Set(MODULES.flatMap((m) => m.roles));
    for (const r of used) expect(ROLES).toContain(r);
    const sql = fs.readFileSync('db/migrations/0001_core.sql', 'utf8');
    for (const r of ROLES) expect(sql).toContain(`('${r}',`);
  });

  it('docs/unistay/ROLES.md jadvali koddagi jadval bilan bir xil', () => {
    const doc = fs.readFileSync('../docs/unistay/ROLES.md', 'utf8');
    const header = '| Resurs | ' + ROLES.map((r) => ROLE_TITLES[r]).join(' | ') + ' |';
    expect(doc).toContain(header);
    for (const row of matrixRows())
      expect(doc).toContain(
        '| ' +
          RESOURCE_TITLES[row.resource] +
          ' | ' +
          row.cells.map((c) => (c ? '`' + c + '`' : '—')).join(' | ') +
          ' |',
      );
  });
});

describe('ikki bosqichli kirish kodi (TOTP)', () => {
  const rfc = Buffer.from('12345678901234567890');
  it('RFC 4226 va RFC 6238 namunalari', () => {
    expect([0, 1, 2, 3, 4].map((c) => hotp(rfc, c))).toEqual([
      '755224',
      '287082',
      '359152',
      '969429',
      '338314',
    ]);
    const at = (seconds: number) => hotp(rfc, Math.floor(seconds / 30), 8);
    expect(at(59)).toBe('94287082');
    expect(at(1111111109)).toBe('07081804');
    expect(at(1234567890)).toBe('89005924');
    expect(at(2000000000)).toBe('69279037');
  });
  it('±30 soniya qabul qilinadi, eski yoki ishlatilgan qadam — yo‘q', () => {
    const t = 1_900_000_000_000,
      step = Math.floor(t / 30_000);
    expect(verifyTotp(rfc, hotp(rfc, step), t)).toBe(step);
    expect(verifyTotp(rfc, hotp(rfc, step - 1), t)).toBe(step - 1);
    expect(verifyTotp(rfc, hotp(rfc, step - 2), t)).toBeNull();
    expect(verifyTotp(rfc, hotp(rfc, step), t, step)).toBeNull(); // takror
    expect(verifyTotp(rfc, '12345', t)).toBeNull();
    expect(verifyTotp(rfc, 'abcdef', t)).toBeNull();
  });
  it('base32, ilova havolasi va zaxira kodlar', () => {
    const raw = crypto.randomBytes(20);
    expect(base32Decode(base32Encode(raw)).equals(raw)).toBe(true);
    expect(base32Encode(Buffer.from('foobar'))).toBe('MZXW6YTBOI');
    const uri = otpauthUri('MZXW6YTBOI', 'sinov.ustoz');
    expect(uri).toBe(
      'otpauth://totp/UniStay:sinov.ustoz?secret=MZXW6YTBOI&issuer=UniStay&algorithm=SHA1&digits=6&period=30',
    );
    const codes = newRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{5}-[a-z2-9]{5}$/);
    expect(recoveryHash(codes[0].toUpperCase())).toBe(recoveryHash(codes[0].replace('-', ' ')));
  });
});

describe('shifrlash va imzo', () => {
  afterEach(() => vi.unstubAllEnvs());
  it('kalit muhitdan; boshqa maqsad yoki buzilgan matn ochilmaydi', () => {
    vi.stubEnv('PLATFORM_ACCESS_SECRET', 'a'.repeat(40));
    const box = seal('mfa-secret', 'JBSWY3DPEHPK3PXP');
    expect(box.startsWith('v1.')).toBe(true);
    expect(box).not.toContain('JBSWY3DP');
    expect(open('mfa-secret', box)).toBe('JBSWY3DPEHPK3PXP');
    expect(() => open('boshqa', box)).toThrow();
    // bitta bayt o'zgartiriladi: «oxirini AA qilish» ~1000 tadan birida shifrni o'zgartirmay qolardi
    const raw = Buffer.from(box.slice(3), 'base64url');
    raw[raw.length - 1] ^= 1;
    expect(() => open('mfa-secret', 'v1.' + raw.toString('base64url'))).toThrow();
    const s = sign('file', 'id.1.u');
    expect(verifySignature('file', 'id.1.u', s)).toBe(true);
    expect(verifySignature('file', 'id.1.v', s)).toBe(false);
    vi.stubEnv('PLATFORM_ACCESS_SECRET', 'qisqa');
    expect(() => seal('mfa-secret', 'x')).toThrow(/32/);
  });
});

/** Sinov uchun oddiy ZIP (siqilmagan) — Office hujjati shu formatda. */
function zip(entries: Record<string, string>) {
  const locals: Buffer[] = [],
    centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(entries)) {
    const data = Buffer.from(text),
      n = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(n.length, 26);
    locals.push(local, n, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

describe('fayl tekshiruvi', () => {
  const rejected = (b: Buffer) => {
    try {
      inspectFile(b);
      return false;
    } catch (e) {
      return e instanceof FileRejected;
    }
  };
  it('tur baytlardan aniqlanadi: PDF, rasm, Office', () => {
    expect(inspectFile(Buffer.from('%PDF-1.7\n1 0 obj << /Type /Catalog >>\n%%EOF')).ext).toBe(
      'pdf',
    );
    expect(inspectFile(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0])).type).toBe(
      'image/png',
    );
    expect(inspectFile(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0])).ext).toBe('jpg');
    expect(inspectFile(Buffer.from('RIFF\0\0\0\0WEBPVP8 ')).ext).toBe('webp');
    const docx = zip({ '[Content_Types].xml': '<Types/>', 'word/document.xml': '<w:document/>' });
    expect(inspectFile(docx).ext).toBe('docx');
    expect(
      inspectFile(zip({ '[Content_Types].xml': '<Types/>', 'xl/workbook.xml': '<x/>' })).ext,
    ).toBe('xlsx');
  });
  it('xavfli fayllar rad etiladi', () => {
    expect(rejected(Buffer.from('MZ\x90\0'))).toBe(true); // Windows dasturi
    expect(rejected(Buffer.from('\x7fELF'))).toBe(true);
    expect(rejected(Buffer.from('#!/bin/sh\nrm -rf /'))).toBe(true);
    expect(rejected(Buffer.from('<html><script>alert(1)</script>'))).toBe(true);
    expect(rejected(Buffer.from('<svg onload="alert(1)"/>'))).toBe(true);
    expect(
      rejected(Buffer.from('%PDF-1.7 /OpenAction << /S /JavaScript /JS (app.alert(1)) >>')),
    ).toBe(true);
    expect(rejected(Buffer.from('%PDF-1.7 << /S /Launch /F (cmd.exe) >>'))).toBe(true);
    expect(rejected(zip({ 'virus.exe': 'MZ' }))).toBe(true); // oddiy arxiv
    expect(
      rejected(
        zip({
          '[Content_Types].xml': '<Types/>',
          'word/document.xml': '<w/>',
          'word/vbaProject.bin': 'x',
        }),
      ),
    ).toBe(true);
    expect(
      rejected(
        zip({
          '[Content_Types].xml':
            '<Override ContentType="application/vnd.ms-word.document.macroEnabled.main+xml"/>',
          'word/document.xml': '<w/>',
        }),
      ),
    ).toBe(true);
    expect(rejected(Buffer.alloc(0))).toBe(true);
    expect(rejected(Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(10 * 1024 * 1024)]))).toBe(
      true,
    );
  });
  it('antivirus (clamd) javobi: toza va zararli', async () => {
    const reply = { text: 'stream: OK\0' };
    const server = net.createServer((s) => {
      let got = Buffer.alloc(0);
      s.on('data', (d) => {
        got = Buffer.concat([got, d]);
        if (got.subarray(-4).equals(Buffer.alloc(4))) s.end(reply.text);
      });
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    const target = '127.0.0.1:' + (server.address() as AddressInfo).port;
    expect(await antivirusScan(Buffer.from('salom'), target)).toBe('clean');
    reply.text = 'stream: Eicar-Test-Signature FOUND\0';
    expect(await antivirusScan(Buffer.from('X5O!P%@AP'), target)).toBe('infected');
    expect(await antivirusScan(Buffer.from('x'), '')).toBeNull();
    server.close();
  });
});

describe('maxfiy maydonlar brauzerga ketmaydi', () => {
  it('PIN, xesh, telefon, push obunasi, kalit — har qanday chuqurlikda olib tashlanadi', () => {
    const out = redactSecrets({
      user: {
        name: 'Sinov',
        pin: '1234',
        pinHash: 'x',
        password_hash: 'y',
        phone: '+998',
        pushSubscription: { endpoint: 'z' },
        profile: { tokens: ['t'], secret: 's', leaderboardVisible: false },
      },
      lessons: [{ id: 'm1', title: 'Kirish', salt: 'q' }],
    });
    expect(out).toEqual({
      user: { name: 'Sinov', profile: { leaderboardVisible: false } },
      lessons: [{ id: 'm1', title: 'Kirish' }],
    });
  });
  it('seanslar ro‘yxati uchun qurilma nomi — faqat brauzer va tizim', () => {
    expect(
      deviceLabel(
        'Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
      ),
    ).toBe('Chrome · Android');
    expect(deviceLabel('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1')).toBe(
      'Safari · iOS',
    );
    expect(deviceLabel(null)).toBe('Brauzer');
  });
});

describe('CSRF va modulni yoqish/ortga qaytarish', () => {
  afterEach(() => vi.unstubAllEnvs());
  const post = (path: string, headers: Record<string, string>) =>
    proxy(
      new NextRequest('https://example.test' + path, {
        method: 'POST',
        headers: { host: 'example.test', ...headers },
      }),
    );
  it('boshqa saytdan o‘zgartiruvchi so‘rov — 403, o‘z saytidan — o‘tadi', async () => {
    vi.stubEnv('UNISTAY_BACKEND', 'postgres');
    const evil = await post('/api/account', { origin: 'https://evil.test' });
    expect(evil.status).toBe(403);
    expect(await evil.json()).toMatchObject({ code: 'CSRF' });
    expect((await post('/api/auth/session', { 'sec-fetch-site': 'cross-site' })).status).toBe(403);
    expect((await post('/api/auth/session', { 'sec-fetch-site': 'same-site' })).status).toBe(403);
    expect(
      (
        await post('/api/auth/session', {
          origin: 'https://example.test',
          'sec-fetch-site': 'same-origin',
        })
      ).status,
    ).toBe(200);
    // GET — o'zgartirmaydi, CSRF tekshiruvi yo'q
    const get = await proxy(
      new NextRequest('https://example.test/api/health', {
        headers: { origin: 'https://evil.test' },
      }),
    );
    expect(get.status).toBe(200);
  });
  it('UNISTAY_MODULES: sinov uchun yoqish va darhol ortga qaytarish; asosiy modul o‘chmaydi', () => {
    expect(standaloneApiAllowed('/api/files')).toBe(false);
    vi.stubEnv('UNISTAY_MODULES', '+files');
    expect(standaloneApiAllowed('/api/files')).toBe(true);
    expect(standaloneApiAllowed('/api/files/abc')).toBe(true);
    vi.stubEnv('UNISTAY_MODULES', '-accounts, -auth');
    expect(standaloneApiAllowed('/api/accounts')).toBe(false);
    expect(standaloneApiAllowed('/api/auth/session')).toBe(true);
    expect(standaloneModules()).not.toContain('accounts');
  });
});
