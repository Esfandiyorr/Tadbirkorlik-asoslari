import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin } from '@/lib/server/auth';
import { cabinetFeed, cabinetOn, markSeen, SEEN } from '@/lib/server/cabinet';
import { failure } from '@/lib/server/http';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { jsonBody } from '@/lib/server/unistay/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🗂 12: shaxsiy kabinet va «Bugun» (modul «my-cabinet», avval yopiq — lib/server/cabinet.ts).
     GET  — o'z buyurtmalari, savollari, suhbati, kitoblari va sertifikatlari; har manba holati bilan
     POST {seen: 'chat' | 'orders'} — «Adminga xabar» yoki «Buyurtmalarim» ochildi (undagi javoblar o'qildi)
   Kimning ma'lumoti ekani faqat seansdan olinadi; so'rovda boshqa odam ko'rsatib bo'lmaydi. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };
const input = z.object({ seen: z.enum(SEEN) }).strict();
const open = () => {
  if (!cabinetOn()) throw new ModuleDisabled('my-cabinet');
};

export async function GET(req: NextRequest) {
  try {
    open();
    return NextResponse.json(await cabinetFeed(await actor(req, true)), { headers });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    open();
    sameOrigin(req);
    const a = await actor(req, true, { own: true });
    await markSeen(a, (await jsonBody(req, input, 200)).seen);
    return NextResponse.json({ ok: true }, { headers });
  } catch (e) {
    return failure(e, req);
  }
}
