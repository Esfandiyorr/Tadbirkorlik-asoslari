import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { askAct, askPeople, askThread, askView } from '@/lib/server/lesson-questions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 💬 «Savol berish» — dars ichidan o'qituvchiga murojaat (lib/server/lesson-questions.ts).
   GET              — o'z murojaatlari (talaba) yoki kelgan savollar (o'qituvchi, administrator)
   GET ?ref=<ref>   — bitta murojaat va yozishma (faqat egasi yoki yo'naltirilgan xodim)
   GET ?people=1    — murojaat biriktirish mumkin bo'lgan xodimlar (faqat xodimga)
   GET ?box=mine    — vakolatli xodimning (roli talaba) o'z murojaatlari
   POST JSON        — {op: 'ask' | 'report' | 'reply' | 'seen' | 'close' | 'reopen' | 'assign' | 'note', …}
   Javoblar shaxsiy: umumiy keshga tushmaydi. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };

export async function GET(req: NextRequest) {
  try {
    const a = await actor(req);
    if (req.nextUrl.searchParams.get('people'))
      return NextResponse.json({ people: await askPeople(a) }, { headers });
    const r = req.nextUrl.searchParams.get('ref');
    const box = req.nextUrl.searchParams.get('box') === 'mine' ? 'mine' : '';
    return NextResponse.json(r ? await askThread(a, r) : await askView(a, box), { headers });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const a = await actor(req);
    const body = await jsonBody(req, z.unknown(), 12_000);
    return NextResponse.json(await askAct(a, body), { headers });
  } catch (e) {
    return failure(e, req);
  }
}
