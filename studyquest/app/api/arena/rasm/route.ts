import { NextRequest, NextResponse } from 'next/server';
import { BANK } from '@/lib/arena/bank';
import { requireModule } from '@/lib/server/admin/gate';
import { requireArena } from '@/lib/server/arena/engine';
import { putArenaImage } from '@/lib/server/arena/images';
import { actor, check, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🖼 POST (tana — rasm baytlari) — blanka muqovasi yoki savol rasmi (modul «question-bank») → {key}.
   Rasmni o'qish — /api/arena/rasm/<key>. */
export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    requireModule('question-bank');
    const a = await actor(req);
    await requireArena(a);
    const big = 'Rasm 4 MB dan oshmasin.';
    check(Number(req.headers.get('content-length') || 0) <= BANK.imageBytes, 413, big);
    const body = Buffer.from(await req.arrayBuffer());
    check(body.length <= BANK.imageBytes, 413, big);
    return NextResponse.json(
      { key: await putArenaImage(a, body) },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (e) {
    return failure(e, req);
  }
}
