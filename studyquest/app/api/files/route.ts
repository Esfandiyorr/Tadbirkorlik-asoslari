import { NextRequest } from 'next/server';
import { z } from 'zod';
import { check } from '@/lib/server/auth';
import { UPLOAD_MAX_BYTES } from '@/lib/server/unistay/file-check';
import {
  deleteFile,
  fileLink,
  myFiles,
  PURPOSES,
  uploadFile,
} from '@/lib/server/unistay/private-files';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📁 Shaxsiy fayllar (modul «files», odatda o'chiq — lib/unistay/modules.ts).
     GET            — o'z fayllarim;
     GET ?link=ID   — 5 daqiqalik imzolangan havola (egasi, o'z guruhi o'qituvchisi, admin);
     POST           — fayl yuklash: tana — faylning o'zi, ?purpose=document|homework;
     DELETE { id }  — o'z faylini o'chirish. */

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const link = req.nextUrl.searchParams.get('link');
  if (link) return ok(await fileLink(a, link.slice(0, 80)));
  return ok({ files: await myFiles(a) });
});

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const purpose = z.enum(PURPOSES).parse(req.nextUrl.searchParams.get('purpose') || 'document');
  const length = Number(req.headers.get('content-length') || 0);
  check(length > 0, 411, 'Fayl hajmi noma’lum.');
  check(length <= UPLOAD_MAX_BYTES, 413, 'Fayl 10 MB dan katta.');
  const body = Buffer.from(await req.arrayBuffer());
  check(body.length <= UPLOAD_MAX_BYTES, 413, 'Fayl 10 MB dan katta.');
  return ok(await uploadFile(a, body, purpose));
});

export const DELETE = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const { id } = await jsonBody(req, z.object({ id: z.string().min(8).max(80) }), 500);
  await deleteFile(a, id);
  return ok();
});
