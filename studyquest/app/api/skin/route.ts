import { NextRequest, NextResponse } from 'next/server';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { designPreview, setHomeArt, setSkin, setSkinConfig, skinView } from '@/lib/server/skins';
import { z } from 'zod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🎨 Dizayn tanlovi (lib/server/skins.ts). GET — o'z holati; PUT {skin, hero?} — talaba saqlaydi;
   PATCH {hero?, hint?, season?} — bosh sahifa rasmi, «suring» ko'rsatmasi va mavsumiy ko'rinish (dizayn tanlovi
   o'zgarmaydi);
   POST {mode, groups} — administrator modulni yopadi yoki ochadi. Javoblar shaxsiy: umumiy keshga tushmaydi. */
const noStore = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };

export async function GET(req: NextRequest) {
  try {
    const a = await actor(req, true);
    // ?design=<id> — yaratilgan dizaynni tanlashdan oldin ko'rib chiqish (ruxsati serverda tekshiriladi)
    const design = req.nextUrl.searchParams.get('design');
    return NextResponse.json(design ? await designPreview(a, design) : await skinView(a), {
      headers: noStore,
    });
  } catch (e) {
    return failure(e, req);
  }
}

export async function PUT(req: NextRequest) {
  try {
    sameOrigin(req);
    const a = await actor(req, false, { own: true });
    const body = await jsonBody(req, z.unknown(), 2_000);
    return NextResponse.json(await setSkin(a, body), { headers: noStore });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const a = await actor(req);
    const body = await jsonBody(req, z.unknown(), 4_000);
    return NextResponse.json(await setSkinConfig(a, body), { headers: noStore });
  } catch (e) {
    return failure(e, req);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    sameOrigin(req);
    const a = await actor(req, false, { own: true });
    const body = await jsonBody(req, z.unknown(), 1_000);
    return NextResponse.json(await setHomeArt(a, body), { headers: noStore });
  } catch (e) {
    return failure(e, req);
  }
}
