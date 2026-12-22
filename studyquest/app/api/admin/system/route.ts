import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, staffActor } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody, noStore } from '@/lib/server/unistay/route';
import { requireModule } from '@/lib/server/admin/gate';
import { systemAct, systemCheck, systemView } from '@/lib/server/admin/system';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🩺 «Tizim holati» (lib/server/admin/system.ts) — faqat administrator.
   GET         — hamma tekshiruvlar va oxirgi xatolar
   GET ?id=    — bitta tekshiruv qaytadan
   POST JSON   — {op: 'restore', ok} — o'tkazilgan tiklash sinovi natijasini qayd etish */
export async function GET(req: NextRequest) {
  try {
    requireModule('system-status');
    const a = await staffActor(req);
    const id = req.nextUrl.searchParams.get('id');
    return NextResponse.json(id ? await systemCheck(a, id) : await systemView(a), {
      headers: noStore,
    });
  } catch (e) {
    return failure(e, req);
  }
}
export async function POST(req: NextRequest) {
  try {
    requireModule('system-status');
    sameOrigin(req);
    const a = await staffActor(req);
    return NextResponse.json(await systemAct(a, await jsonBody(req, z.unknown(), 1000)), {
      headers: noStore,
    });
  } catch (e) {
    return failure(e, req);
  }
}
