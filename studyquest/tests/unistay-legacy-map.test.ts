import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  assignmentKey,
  bundleActors,
  combine,
  exportSchema,
  legacyScores,
  matchActor,
  nameTokens,
  parseRegistry,
  sameName,
  stageExport,
  type Bundle,
  type Person,
} from '@/lib/server/unistay/legacy-map';
import { importSettings, sealOriginal } from '@/lib/server/unistay/legacy-import';
import { generateKeys, openStream, privateKeyFrom } from '../scripts/unistay-backup.mjs';
import { sampleExport } from '../scripts/unistay-legacy-sample.mjs';

/* 🧭 05-topshiriq: eski eksportni xaritalash — sof funksiyalar (bazasiz). Ma'lumotlar sun'iy
   (scripts/unistay-legacy-sample.mjs), ismlar o'ylab topilgan. */

const sample = sampleExport({ students: 40, seed: 7 });
const staged = stageExport(exportSchema.parse(sample.file));
const bundles = bundleActors(staged);
const byActor = new Map(bundles.map((b) => [b.actor, b]));
const reg = parseRegistry(sample.registryCsv);
const people: Person[] = reg.rows.map((r) => ({
  studentId: r.studentId,
  userId: null,
  name: r.fullName,
  group: r.group,
}));
const ctx = (over: Partial<Parameters<typeof matchActor>[2]> = {}) => ({
  people,
  identityUser: null,
  emailUsers: new Map<string, string>(),
  taken: new Map<string, string>(),
  userStatus: new Map<string, string>(),
  previous: null,
  ...over,
});
const match = (b: Bundle, over: Partial<Parameters<typeof matchActor>[2]> = {}) =>
  matchActor(b, legacyScores(b).check, ctx(over));

describe('05: ism va reyestr', () => {
  it('ism tokenlari: kirill → lotin, apostrof bir xil, tartib ahamiyatsiz', () => {
    expect(nameTokens('  Sardor   ISMDOSHOV ')).toEqual(['sardor', 'ismdoshov']);
    expect(sameName('Сардор Исмдошов', 'Ismdoshov Sardor')).toBe(true);
    expect(sameName("G'ofur O‘ktamov", 'Oʻktamov Gʻofur Sinovovich')).toBe(true);
    // otasining ismi bo'lsa ham mos; familiya boshqa bo'lsa — yo'q; bitta so'z yetarli emas
    expect(sameName('Sardor Ismdoshov', 'Ismdoshov Sardor Sinovovich')).toBe(true);
    expect(sameName('Sardor Ismdoshov', 'Ismdoshova Sardor')).toBe(false);
    expect(sameName('Sardor', 'Sardor Ismdoshov')).toBe(false);
  });

  it('reyestr CSV: sarlavha, nuqtali vergul, qo‘shtirnoq, BOM, takror va xato qatorlar', () => {
    const r = parseRegistry(
      '\uFEFFTalaba_ID;FIO;Guruh\nST1001;"Sinovov; Anvar";SINOV-1\nst1001;Takror Ism;SINOV-1\n?;Xato;X\nst1002;Namunova Dilnoza;\n',
    );
    expect(r.rows).toEqual([
      { studentId: 'st1001', fullName: 'Sinovov; Anvar', group: 'SINOV-1' },
      { studentId: 'st1002', fullName: 'Namunova Dilnoza', group: null },
    ]);
    expect(r.errors).toHaveLength(2);
    expect(parseRegistry('ism,familiya\nA,B').rows).toHaveLength(0);
    expect(reg.rows).toHaveLength(sample.registryCsv.trim().split('\n').length - 1);
  });
});

describe('05: oraliq yozuvlar (stageExport)', () => {
  it('har manba alohida; parol izlari, keraksiz kolleksiya va kitob fayllari olinmaydi', () => {
    const students = staged.rtdb.filter((r) => r.section === 'students');
    expect(students).toHaveLength(sample.truth.students);
    for (const s of students) {
      expect(s.record).not.toHaveProperty('pwSalt');
      expect(s.record).not.toHaveProperty('authVersion');
      expect(s.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(students.every((s) => s.email?.endsWith('@sinov.invalid'))).toBe(true);
    expect(staged.skipped.collections).toEqual(['lessons']);
    expect(staged.docs.some((d) => d.collection === 'lessons')).toBe(false);
    expect(staged.files).toHaveLength(sample.truth.receipts);
    expect(
      staged.files.every((f) => f.section !== 'libfile' && f.contentType === 'image/png'),
    ).toBe(true);
    for (const f of staged.files)
      expect(crypto.createHash('sha256').update(f.data).digest('hex')).toBe(f.sha256);
    expect(staged.rtdb.filter((r) => r.section === 'examCerts')).toHaveLength(3);
    expect(staged.auth.map((a) => a.uid).sort()).toEqual(
      [sample.truth.googleOnly.actor, ...Object.keys(sample.file.firestore.authLinks)].sort(),
    );
  });

  it('ichma-ich yashirin maydonlar (pin, token, parol) ham tozalanadi', () => {
    const file = structuredClone(sample.file);
    const actor = sample.truth.regular[0].actor;
    file.firestore.users[actor].pin = '1234';
    file.firestore.users[actor].nested = { refreshToken: 'x', ok: 1 };
    file.auth.push({
      uid: 'u-sinov-1',
      email: 'A@Sinov.Invalid',
      passwordHash: 'x',
      emailVerified: true,
    });
    const s = stageExport(exportSchema.parse(file));
    const doc = s.docs.find((d) => d.collection === 'users' && d.docId === actor)!;
    expect(doc.record.pin).toBeUndefined();
    expect(doc.record.nested).toEqual({ ok: 1 });
    const acc = s.auth.find((a) => a.uid === 'u-sinov-1')!;
    expect(acc.record).toEqual({
      uid: 'u-sinov-1',
      email: 'a@sinov.invalid',
      emailVerified: true,
      providers: [],
    });
  });
});

describe('05: ballarni ajratish (legacyScores)', () => {
  it('oddiy talaba: umumiy ball tarkibiy ballarga teng, lekin ular bilan qo‘shilmaydi', () => {
    for (const r of sample.truth.regular) {
      const b = byActor.get(r.actor)!;
      const sc = legacyScores(b);
      expect(sc.check).toBe('match');
      expect(sc.total).toBe(b.student!.total);
      const kinds = new Set(sc.rows.map((x) => x.kind));
      expect(kinds.has('academic')).toBe(true);
      expect(kinds.has('xp')).toBe(true);
      // topshiriq bali mavzu bali ichida — tarkibiy ballga ikkinchi marta qo'shilmaydi
      for (const t of sc.rows.filter((x) => x.rule === 'task-points'))
        expect(t.data.partOf).toBe('academic:' + t.topic);
    }
  });

  it('umumiy ball yo‘q — null (nol emas); mos kelmasa — mismatch; mustaqilda solishtirilmaydi', () => {
    const empty = legacyScores(byActor.get(sample.truth.emptyTotal[0].actor)!);
    expect(empty.total).toBeNull();
    expect(empty.check).toBe('missing');
    expect(empty.components).toBeGreaterThan(0);
    const odd = legacyScores(byActor.get(sample.truth.mismatch[0].actor)!);
    expect(odd.check).toBe('mismatch');
    expect(odd.total! - odd.components).toBeCloseTo(37.5, 1);
    expect(legacyScores(byActor.get(sample.truth.independent.actor)!).check).toBe('none');
    const only = legacyScores(byActor.get(sample.truth.googleOnly.actor)!);
    expect(only.total).toBeNull();
    expect(only.rows.map((r) => r.rule).sort()).toEqual(['xp:lesson', 'xp:quiz']);
  });

  it('mashq, yakuniy sinov va sertifikat alohida turlar; urinish raqami bilan', () => {
    const r = sample.truth.regular[0];
    const sc = legacyScores(byActor.get(r.actor)!);
    expect(sc.rows.filter((x) => x.rule === 'quiz-percent').map((x) => x.attempt)).toEqual([1]);
    expect(sc.rows.filter((x) => x.rule === 'exam-final')).toHaveLength(1);
    expect(sc.rows.filter((x) => x.kind === 'certificate')).toHaveLength(1);
    const keys = sc.rows.map((x) =>
      [x.kind, x.course, x.topic, x.attempt, x.source, x.sourceId, x.rule].join('|'),
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('05: eski va yangi ballni birlashtirish (combine)', () => {
  const k = (topic: string, rule = 'xp:lesson', attempt = 0) =>
    assignmentKey({ course: 'tad-asoslari', topic, attempt, rule });

  it('850 + 120 = 970 — faqat alohida, bir xil qoidali va tasdiqlangan bo‘lsa', () => {
    const old = [{ key: k('m1'), value: 850 }];
    const fresh = [{ key: k('m2'), value: 120 }];
    expect(combine(old, fresh, true)).toEqual({
      old: 850,
      new: 120,
      final: 970,
      overlap: 0,
      reason: 'ok',
    });
    // bog'lanish tasdiqlanmagan — qo'shilmaydi
    expect(combine(old, fresh, false)).toMatchObject({ final: null, reason: 'unconfirmed' });
  });

  it('bir xil topshiriq bir marta sanaladi; qiymati farq qilsa — nizo', () => {
    expect(
      combine([{ key: k('m1'), value: 850 }], [{ key: k('m1'), value: 850 }], true),
    ).toMatchObject({ final: 850, overlap: 1, reason: 'ok' });
    expect(
      combine([{ key: k('m1'), value: 850 }], [{ key: k('m1'), value: 900 }], true),
    ).toMatchObject({ final: null, overlap: 1, reason: 'differs' });
    // boshqa urinish yoki boshqa qoida — boshqa topshiriq
    expect(
      combine(
        [{ key: k('q1', 'quiz-percent', 1) }].map((x) => ({ ...x, value: 60 })),
        [{ key: k('q1', 'quiz-percent', 2), value: 80 }],
        true,
      ).final,
    ).toBe(140);
    // eski qiymat yo'q (null) — nol deb qo'shilmaydi, lekin yangisi saqlanadi
    expect(combine([{ key: k('m3'), value: null }], [{ key: k('m4'), value: 5 }], true).final).toBe(
      5,
    );
  });
});

describe('05: moslash (matchActor)', () => {
  it('bir guruhdagi ismdoshlar — nizo (ikki nomzod); boshqa guruhdagi ismdosh aralashmaydi', () => {
    for (const t of sample.truth.namesakes) {
      const m = match(byActor.get(t.actor)!);
      expect(m.outcome).toBe('conflict');
      expect(m.reasons).toContain('namesake');
      expect(m.candidates.map((c) => c.studentId).sort()).toEqual(
        sample.truth.namesakes.map((x: { studentId: string }) => x.studentId).sort(),
      );
      expect(m.targetUser).toBeNull();
    }
    const c = match(byActor.get(sample.truth.otherGroupNamesake.actor)!);
    expect(c.outcome).toBe('candidate');
    expect(c.targetStudentId).toBe(sample.truth.otherGroupNamesake.studentId);
  });

  it('bloklangan, tasdiqlanmagan, umumiy ball yo‘q yoki mos emas — admin ko‘rib chiqadi', () => {
    expect(match(byActor.get(sample.truth.blocked[0].actor)!).reasons).toContain('blocked');
    expect(match(byActor.get(sample.truth.pending[0].actor)!).reasons).toContain('unconfirmed');
    expect(match(byActor.get(sample.truth.emptyTotal[0].actor)!).reasons).toContain(
      'missing_total',
    );
    expect(match(byActor.get(sample.truth.mismatch[0].actor)!).reasons).toContain('total_mismatch');
    const ghost = match(byActor.get(sample.truth.notInRegistry[0].actor)!);
    expect(ghost).toMatchObject({ outcome: 'new', reasons: ['not_in_registry'] });
    expect(match(byActor.get(sample.truth.independent.actor)!)).toMatchObject({
      outcome: 'new',
      reasons: ['independent'],
    });
  });

  it('tasdiqlangan eski ID va pochta bog‘laydi; ism yolg‘iz yetarli emas', () => {
    const g = byActor.get(sample.truth.google.actor)!;
    expect(g.verifiedEmails).toEqual([sample.truth.google.email]);
    // pochta egasi reyestrdagi o'sha talaba bo'lsa — bog'langan
    const person = people.find((p) => p.studentId === sample.truth.google.studentId)!;
    const linked = matchActor(g, 'match', {
      ...ctx(),
      people: people.map((p) => (p === person ? { ...p, userId: 'u_gulnora' } : p)),
      emailUsers: new Map([[sample.truth.google.email, 'u_gulnora']]),
    });
    expect(linked).toMatchObject({ outcome: 'linked', evidence: 'email', targetUser: 'u_gulnora' });
    // pochta boshqa odamniki — nizo
    const other = match(g, { emailUsers: new Map([[sample.truth.google.email, 'u_boshqa']]) });
    expect(other.outcome).toBe('conflict');
    expect(other.reasons).toContain('mismatch');
    // faqat ism + guruh: nomzod (avtomatik yozilmaydi)
    expect(match(g).outcome).toBe('candidate');
    const r = byActor.get(sample.truth.regular[0].actor)!;
    expect(match(r, { identityUser: 'u_eski' })).toMatchObject({
      outcome: 'conflict',
      reasons: ['mismatch'],
    });
    // boshqa eski hisobga bog'langan foydalanuvchi; bloklangan foydalanuvchi
    const regular = people.find((p) => p.studentId === sample.truth.regular[0].studentId)!;
    const withUser = people.map((p) => (p === regular ? { ...p, userId: 'u_r0' } : p));
    expect(
      match(r, { people: withUser, taken: new Map([['u_r0', 'legacy_boshqa']]) }).reasons,
    ).toContain('target_taken');
    expect(
      match(r, { people: withUser, userStatus: new Map([['u_r0', 'blocked']]) }).reasons,
    ).toContain('target_blocked');
  });

  it('avval import qilingan: o‘zgarmagan — takroriy, o‘zgargan — nizo', () => {
    const b = byActor.get(sample.truth.regular[1].actor)!;
    expect(match(b, { previous: { sha: b.sourceSha } }).outcome).toBe('duplicate');
    expect(match(b, { previous: { sha: '0'.repeat(64) } })).toMatchObject({
      outcome: 'conflict',
      reasons: ['changed_since_import'],
    });
  });
});

describe('05: asl eksportni shifrlash', () => {
  it('zaxira bilan bir xil USB2 format: faqat egasining yopiq kaliti ochadi', async () => {
    const keys = generateKeys();
    const settings = importSettings({ UNISTAY_BACKUP_PUBLIC_KEY: keys.publicKey });
    expect(settings.key?.id).toBe(keys.keyId);
    expect(importSettings({ UNISTAY_BACKUP_PUBLIC_KEY: 'yaroqsiz' }).key).toBeNull();
    expect(importSettings({ UNISTAY_IMPORT_MAX_MB: '5' }).maxBytes).toBe(5 * 1024 * 1024);
    for (const size of [0, 1, 1024 * 1024, 1024 * 1024 + 7, 2_500_000]) {
      const body = crypto.randomBytes(size);
      const sealed = sealOriginal(body, settings.key!, { kind: 'legacy-import', size });
      expect(sealed.includes(body.subarray(0, Math.min(64, size))) && size > 32).toBe(false);
      const chunks: Buffer[] = [];
      const out = Readable.from([sealed]).pipe(openStream(privateKeyFrom(keys.privateKey)));
      for await (const c of out) chunks.push(c as Buffer);
      expect(Buffer.concat(chunks).equals(body)).toBe(true);
      const header = JSON.parse(sealed.subarray(8, 8 + sealed.readUInt32BE(4)).toString());
      expect(header).toMatchObject({ kind: 'legacy-import', size, keyId: keys.keyId });
    }
    const other = generateKeys();
    const sealed = sealOriginal(Buffer.from('maxfiy'), settings.key!, {});
    await expect(
      (async () => {
        for await (const _ of Readable.from([sealed]).pipe(
          openStream(privateKeyFrom(other.privateKey)),
        ))
          void _;
      })(),
    ).rejects.toThrow(/boshqa kalit/);
  });
});
