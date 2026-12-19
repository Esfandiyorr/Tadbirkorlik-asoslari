import { NextRequest } from 'next/server';
import { z } from 'zod';
import { check } from '@/lib/server/auth';
import {
  applyBatch,
  confirmCandidates,
  decide,
  dryRun,
  finishUpload,
  importRegistry,
  importView,
  myLegacy,
  PART_BYTES,
  rollbackBatch,
  uploadPart,
} from '@/lib/server/unistay/legacy-import';
import { PASSWORD_MAX } from '@/lib/server/unistay/password';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🗂 Eski akkauntlar importi (mustaqil rejim; modul `legacy-import`, o'chiq bo'lsa proxy.ts 404 beradi).
     GET ?mine=1                       — talabaning o'z eski tarixi (yangi natijalardan alohida);
     GET [?batch=<id>]                 — administrator: sozlama, reyestr, partiyalar, tanlangan partiya tafsiloti;
     PUT (application/octet-stream)    — eksport faylining bitta bo'lagi (≤ 4 MB); sarlavhalar
                                         X-Upload-Id (uuid) va X-Upload-Part (0, 1, 2 …);
     POST { action: 'finish', uploadId, parts, sha256 }      — yuklash tugadi: tekshirish va oraliq jadvallar;
     POST { action: 'registry', csv }                        — universitet reyestri (student_id, full_name, group);
     POST { action: 'decide', batch, actor, decision, … }    — bitta eski hisob bo'yicha qaror;
     POST { action: 'confirm', batch, group? }               — reyestrdagi yagona nomzodlarni tasdiqlash;
     POST { action: 'plan', batch }                          — yozuvsiz sinov;
     POST { action: 'apply', batch, planSha, password, code }— tasdiq (parol + 2FA) va yozish / davom ettirish;
     POST { action: 'rollback', batch, password, code }      — aynan shu partiyani bekor qilish. */

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const q = req.nextUrl.searchParams;
  if (q.get('mine')) return ok(await myLegacy(a));
  const batch = Number(q.get('batch') || 0);
  return ok(await importView(a, Number.isSafeInteger(batch) && batch > 0 ? batch : undefined));
});

export const PUT = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  check(
    Number(req.headers.get('content-length') || 0) <= PART_BYTES,
    413,
    'Bo‘lak juda katta (ko‘pi bilan 4 MB).',
  );
  const body = Buffer.from(await req.arrayBuffer());
  return ok(
    await uploadPart(
      a,
      String(req.headers.get('x-upload-id') || ''),
      Number(req.headers.get('x-upload-part')),
      body,
    ),
  );
});

const batch = z.number().int().positive();
const reauth = {
  password: z.string().min(1).max(PASSWORD_MAX),
  code: z.string().max(20).default(''),
};
const input = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('finish'),
      uploadId: z.string().max(40),
      parts: z.number().int().min(1).max(10_000),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    })
    .strict(),
  z.object({ action: z.literal('registry'), csv: z.string().min(1).max(2_500_000) }).strict(),
  z
    .object({
      action: z.literal('decide'),
      batch,
      actor: z.string().min(1).max(140),
      decision: z.enum(['link', 'create', 'skip']).nullable(),
      studentId: z.string().max(64).optional(),
      userId: z.string().max(140).optional(),
      login: z.string().max(120).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal('confirm'),
      batch,
      group: z.string().max(140).nullable().default(null),
    })
    .strict(),
  z.object({ action: z.literal('plan'), batch }).strict(),
  z
    .object({
      action: z.literal('apply'),
      batch,
      planSha: z.string().regex(/^[0-9a-f]{64}$/),
      ...reauth,
    })
    .strict(),
  z.object({ action: z.literal('rollback'), batch, ...reauth }).strict(),
]);

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 2_600_000);
  switch (p.action) {
    case 'finish':
      return ok(await finishUpload(a, p));
    case 'registry':
      return ok(await importRegistry(a, p.csv));
    case 'decide':
      return ok(
        await decide(
          a,
          p.batch,
          p.decision === 'link'
            ? { actor: p.actor, decision: 'link', studentId: p.studentId, userId: p.userId }
            : p.decision === 'create'
              ? { actor: p.actor, decision: 'create', login: p.login || '' }
              : { actor: p.actor, decision: p.decision },
        ),
      );
    case 'confirm':
      return ok(await confirmCandidates(a, p.batch, p.group));
    case 'plan':
      return ok(await dryRun(a, p.batch));
    case 'apply':
      return ok(await applyBatch(a, p.batch, p));
    case 'rollback':
      return ok(await rollbackBatch(a, p.batch, p));
  }
});
