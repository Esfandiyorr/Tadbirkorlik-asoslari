import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory } from '../lib/server/site-content';
import { setLearnConfig } from '../lib/server/learn-config';
import { askAct, askView } from '../lib/server/lesson-questions';
import { resumeFeed, savePlace } from '../lib/server/resume';
import { examAct, examAdminAct } from '../lib/server/exam';
import { COURSE_LOCKED, manageCourseAccess } from '../lib/server/course-access';
import { managePremium } from '../lib/server/premium';
import { setSkin, setSkinConfig } from '../lib/server/skins';

/* ✅ 08 (§9) qabul sinovi — server qatlamida foydalanuvchi turlari bo'yicha:
   - oddiy (Premium emas) talaba: darsdan savol, «Davom etish» va yakuniy imtihon ishlaydi; Premium faqat Daftar
     dizaynini ochadi — asosiy ta'lim Premium'ga bog'lanmagan;
   - mustaqil (guruhsiz) foydalanuvchi: kursga ruxsatsiz dars savoli rad etiladi, imtihon bepul; administrator
     ruxsat bergach savol administratorlarga boradi, joy eslab qolinadi, takroriy topshirish bir marta hisoblanadi.
   Boshqa foydalanuvchining yozishmasi — tests/lesson-questions*.test.ts, takroriy natija — tests/exam*.test.ts. */
const who = (
  id: string,
  role = 'student',
  classId = 'AP-223',
  learnerType: 'university' | 'independent' = 'university',
) => ({ id, uid: id, role, name: 'Sinov Foydalanuvchi', classId, learnerType }) as unknown as Actor;
const admin = who('owner', 'admin', '');
const ordinary = who('legacy_oddiy');
const premium = who('legacy_premium');
const solo = who('sinov_mustaqil', 'student', '', 'independent');
const NOW = Date.UTC(2026, 11, 21, 9, 0);
const MIN = 60000;
let repo: MemoryRepository;

/** n ta savol: to'g'ri javob har doim B. */
const block = (topic: number, n: number) =>
  Array.from(
    { length: n },
    (_, i) =>
      `${i + 1}. ${topic}-mavzu ${i + 1}-savol?\nA) noto‘g‘ri\n*B) to‘g‘ri ${i + 1}\nC) noto‘g‘ri\nD) noto‘g‘ri`,
  ).join('\n\n');
type Run = { run: string; items: { id: string }[] };
type Done = { score: number; passed: boolean; cert?: string; again?: boolean };
const ask = (a: Actor, rid: string) =>
  askAct(
    a,
    { op: 'ask', lesson: 'm2', slide: 4, text: 'Bozor tahlilini qayerdan boshlayman?', rid },
    NOW,
  );

beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(async () => {
  resetSiteMemory();
  repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  for (const part of ['ask', 'resume'] as const)
    await setLearnConfig(admin, { part, mode: 'all' }, NOW);
  for (let t = 1; t <= 15; t++)
    await examAdminAct(admin, { op: 'import', topic: 'm' + t, text: block(t, 3), replace: true });
});
afterEach(() => {
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});

it('an ordinary student learns without Premium; Premium only unlocks the Daftar design', async () => {
  await setSkinConfig(admin, { mode: 'all', access: 'premium' }, NOW);
  await managePremium(
    admin,
    { op: 'grant', uid: premium.id, name: premium.name, group: premium.classId, days: 30 },
    NOW,
  );
  // Daftar — Premium; oddiy talabaga server rad etadi
  await expect(setSkin(ordinary, { skin: 'daftar' }, NOW)).rejects.toMatchObject({ status: 403 });
  expect(await setSkin(premium, { skin: 'daftar' }, NOW)).toMatchObject({ skin: 'daftar' });

  // dars savoli, oxirgi joy va yakuniy imtihon — ikkalasiga bir xil
  for (const [a, rid] of [
    [ordinary, 'oddiy0001'],
    [premium, 'premi0001'],
  ] as const) {
    const q = await ask(a, rid);
    expect(q.item).toMatchObject({ topic: 2, slide: 4, status: 'sent' });
    const saved = await savePlace(a, { op: 'place', lesson: 'm2', slide: 4 }, NOW);
    expect(saved.place).toMatchObject({ lesson: 'm2', topic: 2, slide: 4 });
    expect((await resumeFeed(a))?.by['tad-asoslari']).toMatchObject({ lesson: 'm2', slide: 4 });
    const run = (await examAct(a, { op: 'start', mode: 'final' }, NOW)) as Run;
    expect(run.items).toHaveLength(45);
  }
});

it('an independent learner: questions need course access, the exam is free, a resent result counts once', async () => {
  // kursga ruxsat yo'q — darsdan savol serverda rad etiladi (dars ham ochilmaydi)
  await expect(ask(solo, 'solo00001')).rejects.toMatchObject({
    status: 403,
    message: COURSE_LOCKED,
  });
  expect((await askView(solo)).items).toHaveLength(0);

  // yakuniy imtihonga tayyorgarlik hamma uchun bepul (Premium ham, kurs ruxsati ham shart emas)
  const run = (await examAct(solo, { op: 'start', mode: 'final' }, NOW)) as Run;
  const answers = Object.fromEntries(run.items.map((x, i) => [x.id, i < 30 ? 1 : 0]));
  // ikki varaqdan bir vaqtda topshirildi — natija bitta, sertifikat bitta
  const [x, y] = (await Promise.all([
    examAct(solo, { op: 'finish', run: run.run, answers }, NOW + 10 * MIN),
    examAct(solo, { op: 'finish', run: run.run, answers }, NOW + 10 * MIN),
  ])) as Done[];
  expect([x.again, y.again].filter(Boolean)).toHaveLength(1);
  expect(x).toMatchObject({ score: 30, passed: true });
  expect(y.cert).toBe(x.cert);
  // keyinroq yana yuborilsa ham — o'sha natija
  const z = (await examAct(solo, { op: 'finish', run: run.run, answers }, NOW + 11 * MIN)) as Done;
  expect(z).toMatchObject({ score: 30, passed: true, cert: x.cert, again: true });

  // administrator kursga ruxsat beradi — guruh o'qituvchisi yo'q, savol administratorlarga boradi
  await manageCourseAccess(admin, { op: 'grantUser', uid: solo.id, name: solo.name }, NOW);
  const q = await ask(solo, 'solo00002');
  expect(q.item).toMatchObject({ route: 'admins', topic: 2, slide: 4 });
  // takroriy yuborish (internet uzilgandan keyin) — o'sha murojaat
  expect((await ask(solo, 'solo00002')).item.ref).toBe(q.item.ref);
  expect((await askView(solo)).items).toHaveLength(1);
  expect((await askView(admin)).items.map((i: { ref: string }) => i.ref)).toContain(q.item.ref);
  // oxirgi joy eslab qolinadi
  await savePlace(solo, { op: 'place', lesson: 'm2', slide: 4 }, NOW);
  expect((await resumeFeed(solo))?.last).toMatchObject({ lesson: 'm2', slide: 4 });
});
