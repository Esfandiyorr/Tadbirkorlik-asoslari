import { NextRequest, NextResponse } from 'next/server';
import { check } from '@/lib/server/auth';
import { cabinetOn } from '@/lib/server/cabinet';
import { MAX_UPLOAD } from '@/lib/server/media-files';
import { dropPortrait, readPortrait, savePortrait } from '@/lib/server/portrait';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🖼 Kabinetdagi profil rasmi (modul «my-cabinet», faqat mustaqil rejim — lib/server/portrait.ts).
     GET    — o'z rasmim; POST — yangi rasm (tana — faylning o'zi); DELETE — o'chirish.
   Kimning rasmi ekani faqat seansdan olinadi: so'rovda boshqa odam ko'rsatib bo'lmaydi. */
const who = (req: NextRequest) => {
  if (!cabinetOn()) throw new ModuleDisabled('my-cabinet');
  return sessionActor(req);
};

export const GET = route(async (req: NextRequest) => {
  const f = await readPortrait(await who(req));
  const tag = '"' + f.id + '"';
  // har safar seans tekshiriladi (umumiy kompyuter), o'zgarmagan rasm esa qayta yuklanmaydi
  const headers = {
    ETag: tag,
    'Cache-Control': 'private, no-cache',
    Vary: 'Cookie',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "sandbox; default-src 'none'",
  };
  if (req.headers.get('if-none-match') === tag)
    return new NextResponse(null, { status: 304, headers });
  return new NextResponse(new Uint8Array(f.bytes), {
    headers: { ...headers, 'Content-Type': f.type, 'Content-Length': String(f.bytes.length) },
  });
});

export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const length = Number(req.headers.get('content-length') || 0);
  check(length > 0, 411, 'Fayl hajmi noma’lum.');
  check(length <= MAX_UPLOAD, 413, 'Rasm 4 MB dan oshmasin.');
  return ok({ photo: await savePortrait(a, Buffer.from(await req.arrayBuffer())) });
});

export const DELETE = route(async (req: NextRequest) => {
  await dropPortrait(await who(req));
  return ok();
});
