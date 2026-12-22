import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { arenaAct, arenaHome, arenaReport, arenaSet, arenaView } from '@/lib/server/arena/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🏟 09: Arena «Jonli test» (lib/server/arena/engine.ts).
   GET               — Arena bosh sahifasi: faol xonalar, oxirgi natijalar, takrorlash mavzulari, Arena bali
   GET ?room=<id>&v= — xona holati (o'qituvchi, o'yinchi yoki administrator uchun). v — mijozdagi versiya: o'zgarmagan
                       bo'lsa qisqa javob {same} (40 kishi har 1,5 soniyada so'raganda trafik va o'qish kam)
   GET ?report=<id>  — o'qituvchi hisoboti (faqat xona egasi yoki administrator)
   GET ?set=<id>     — o'z savollar to'plami
   POST JSON         — {op: create | join | start | close | next | finish | cancel | answer | saveSet | dropSet}
   Hammasi shaxsiy: umumiy keshga tushmaydi. Ruxsat va ball faqat serverda. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };
const ipOf = (req: NextRequest) =>
  req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64) || '';

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams;
    const room = q.get('room'),
      report = q.get('report'),
      set = q.get('set');
    // xona holati tez-tez so'raladi — tejamkor seans (o'qish)
    const a = await actor(req, true);
    if (room) return NextResponse.json(await arenaView(a, room, q.get('v') || ''), { headers });
    if (report) return NextResponse.json(await arenaReport(a, report), { headers });
    if (set) return NextResponse.json(await arenaSet(a, set), { headers });
    return NextResponse.json(await arenaHome(a), { headers });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const body = await jsonBody(req, z.unknown(), 64_000);
    const op = (body as { op?: unknown } | null)?.op;
    // javob — tejamkor seans (faqat o'z javobi); xona ochish va boshqarish — to'liq tekshiruv bilan
    const a = await actor(req, op === 'answer');
    return NextResponse.json(await arenaAct(a, body, ipOf(req)), { headers });
  } catch (e) {
    return failure(e, req);
  }
}
