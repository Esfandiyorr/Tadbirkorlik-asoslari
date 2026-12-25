import { NextRequest } from 'next/server';
import { z } from 'zod';
import { check } from '@/lib/server/auth';
import { LIMITS } from '@/lib/courses/draft';
import { courseJournal, journalCourses } from '@/lib/server/unistay/course-journal';
import { requireMade } from '@/lib/server/unistay/course-made';
import { myReview, reviewInput, saveReview } from '@/lib/server/unistay/course-reviews';
import {
  archiveWork,
  courseStats,
  createWork,
  decideWork,
  draftInput,
  myWorks,
  openVersion,
  openWork,
  publishWork,
  removeWork,
  saveWork,
  submitWork,
  uploadCourseFile,
  uploadInput,
  withdrawWork,
} from '@/lib/server/unistay/teacher-courses';
import { ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📚 16: o'qituvchi kurslari (modul «teacher-courses»; lib/server/unistay/teacher-courses.ts).
     GET                       — mening kurslarim (administratorga — hammasi, avval ko'rik kutayotganlari)
     GET ?id=                  — bitta kurs: qoralama va nusxalar tarixi
     GET ?id=&version=         — ko'rikka yuborilgan aynan shu nusxa
     GET ?id=&stats=1          — o'quvchilar soni, natijalar va sharhlar (ismsiz)
     GET ?journal=<kurs>       — jurnal: faqat o'ziga biriktirilgan guruhlar (?journal= bo'sh — kurslar ro'yxati)
     GET ?review=<kurs>        — o'zim yozgan baho
     POST JSON {op: create | save | submit | withdraw | remove | decide | publish | archive | review}
     POST multipart {input, file} — fayl yuklash */
const id = z.string().regex(/^[a-z0-9][a-z0-9-]{2,39}$/, 'Kurs topilmadi.');
const rev = z.number().int().min(1);
const version = z.number().int().min(1);
const input = z.discriminatedUnion('op', [
  z.object({ op: z.literal('create'), title: z.string().trim().min(3).max(LIMITS.title) }).strict(),
  z.object({ op: z.literal('save'), id, rev, draft: draftInput }).strict(),
  z.object({ op: z.literal('submit'), id, rev }).strict(),
  z.object({ op: z.literal('withdraw'), id }).strict(),
  z.object({ op: z.literal('remove'), id }).strict(),
  z
    .object({
      op: z.literal('decide'),
      id,
      version,
      approve: z.boolean(),
      note: z.string().max(1000),
    })
    .strict(),
  z
    .object({
      op: z.literal('publish'),
      id,
      version,
      trial: z.record(z.string().max(40), z.array(z.string().max(60)).max(20)).optional(),
    })
    .strict(),
  z.object({ op: z.literal('archive'), id, on: z.boolean() }).strict(),
  reviewInput,
]);
const MAX_JSON = 2_000_000;

export const GET = route(async (req: NextRequest) => {
  requireMade();
  const a = await sessionActor(req);
  const q = req.nextUrl.searchParams;
  const journal = q.get('journal');
  if (journal !== null)
    return ok(
      journal ? await courseJournal(a, id.parse(journal)) : { courses: await journalCourses(a) },
    );
  const review = q.get('review');
  if (review) return ok(await myReview(a, id.parse(review)));
  const own = q.get('id');
  if (!own) return ok({ works: await myWorks(a) });
  const v = q.get('version');
  if (v) return ok(await openVersion(a, id.parse(own), version.parse(Number(v))));
  if (q.get('stats')) return ok(await courseStats(a, id.parse(own)));
  return ok(await openWork(a, id.parse(own)));
});

export const POST = route(async (req: NextRequest) => {
  requireMade();
  const a = await sessionActor(req);
  const length = Number(req.headers.get('content-length') || 0);
  if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
    check(length > 0, 411, 'Fayl hajmi noma’lum.');
    check(length <= LIMITS.bytes + 16_000, 413, 'Fayl 20 MB dan oshmasin.');
    const form = await req.formData();
    const v = uploadInput.parse(JSON.parse(String(form.get('input') || '{}')));
    const file = form.get('file');
    check(file instanceof File && file.size, 400, 'Fayl tanlanmagan.');
    check((file as File).size <= LIMITS.bytes, 413, 'Fayl 20 MB dan oshmasin.');
    return ok(await uploadCourseFile(a, v, Buffer.from(await (file as File).arrayBuffer())));
  }
  check(length <= MAX_JSON, 413, 'Kurs matni juda katta. Uni bir nechta kursga bo‘ling.');
  const text = await req.text();
  check(text.length <= MAX_JSON, 413, 'Kurs matni juda katta. Uni bir nechta kursga bo‘ling.');
  const v = input.parse(JSON.parse(text || '{}'));
  switch (v.op) {
    case 'create':
      return ok(await createWork(a, v.title));
    case 'save':
      return ok(await saveWork(a, v.id, v.rev, v.draft));
    case 'submit':
      await submitWork(a, v.id, v.rev);
      break;
    case 'withdraw':
      await withdrawWork(a, v.id);
      break;
    case 'remove':
      await removeWork(a, v.id);
      return ok();
    case 'decide':
      await decideWork(a, v);
      break;
    case 'publish':
      await publishWork(a, v.id, v.version, v.trial);
      break;
    case 'archive':
      await archiveWork(a, v.id, v.on);
      break;
    case 'review':
      return ok(await saveReview(a, v));
  }
  return ok(await openWork(a, v.id));
});
