import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { bankDraft, bankList, bankSet } from '@/lib/server/arena/bank';
import {
  arenaAct,
  arenaHome,
  arenaReport,
  arenaView,
  requireArena,
} from '@/lib/server/arena/engine';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🏟 09: Arena «Jonli test» (lib/server/arena/engine.ts).
   GET               — Arena bosh sahifasi: faol xonalar, oxirgi natijalar, takrorlash mavzulari, Arena bali
   GET ?room=<id>&v= — xona holati (o'qituvchi, o'yinchi yoki administrator uchun). v — mijozdagi versiya: o'zgarmagan
                       bo'lsa qisqa javob {same} (40 kishi har 1,5 soniyada so'raganda trafik va o'qish kam)
   GET ?report=<id>  — o'qituvchi hisoboti (faqat xona egasi yoki administrator)
   GET ?bank=all|mine|hidden&q=&cat=&from= — «Savollar blankasi» ro'yxati (to'g'ri javoblarsiz)
   GET ?blanka=<id>  — bitta blanka: kartasi va savollaridan namuna (javobsiz)
   GET ?set=<id>     — to'liq blanka, tahrirlash uchun (faqat egasi yoki moderator)
   POST JSON         — {op: create | join | start | close | next | finish | cancel | answer |
                            saveSet | shareSet | hideSet | dropSet}
   Hammasi shaxsiy: umumiy keshga tushmaydi. Ruxsat va ball faqat serverda. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };
const ipOf = (req: NextRequest) =>
  req.headers.get('x-forwarded-for')?.split(',')[0]?.trim().slice(0, 64) || '';

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams;
    const room = q.get('room'),
      report = q.get('report'),
      set = q.get('set'),
      bank = q.get('bank'),
      sheet = q.get('blanka');
    // xona holati tez-tez so'raladi — tejamkor seans (o'qish)
    const a = await actor(req, true);
    if (room) return NextResponse.json(await arenaView(a, room, q.get('v') || ''), { headers });
    if (report) return NextResponse.json(await arenaReport(a, report), { headers });
    if (set || sheet || bank !== null) await requireArena(a);
    if (set) return NextResponse.json(await bankDraft(a, set), { headers });
    if (sheet) return NextResponse.json(await bankSet(a, sheet), { headers });
    if (bank !== null)
      return NextResponse.json(
        await bankList(a, { who: bank, q: q.get('q'), cat: q.get('cat'), from: q.get('from') }),
        { headers },
      );
    return NextResponse.json(await arenaHome(a), { headers });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    // eng kattasi — 50 savolli blanka
    const body = await jsonBody(req, z.unknown(), 200_000);
    const op = (body as { op?: unknown } | null)?.op;
    // javob — tejamkor seans (faqat o'z javobi); xona ochish va boshqarish — to'liq tekshiruv bilan
    const a = await actor(req, op === 'answer');
    return NextResponse.json(await arenaAct(a, body, ipOf(req)), { headers });
  } catch (e) {
    return failure(e, req);
  }
}
