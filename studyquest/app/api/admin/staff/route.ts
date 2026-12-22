import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { sameOrigin, staffActor } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody, noStore } from '@/lib/server/unistay/route';
import { requireModule } from '@/lib/server/admin/gate';
import { staffAct, staffView } from '@/lib/server/admin/duties';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🧑‍💼 «Xodimlar va vakolatlar» (lib/server/admin/duties.ts).
   GET        — xodimlar ro'yxati (administrator); GET ?q= — hisob qidirish (bosh administrator)
   POST JSON  — {op: 'duties', uid, duties, v} (bosh administrator; v — ochilgan yozuv versiyasi) */
export async function GET(req: NextRequest) {
  try {
    requireModule('staff-duties');
    return NextResponse.json(
      await staffView(
        await staffActor(req),
        (req.nextUrl.searchParams.get('q') || '').slice(0, 80),
      ),
      { headers: noStore },
    );
  } catch (e) {
    return failure(e, req);
  }
}
export async function POST(req: NextRequest) {
  try {
    requireModule('staff-duties');
    sameOrigin(req);
    const a = await staffActor(req);
    return NextResponse.json(await staffAct(a, await jsonBody(req, z.unknown(), 4_000)), {
      headers: noStore,
    });
  } catch (e) {
    return failure(e, req);
  }
}
