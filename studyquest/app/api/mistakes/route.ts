import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { mistakesAct, mistakesView } from '@/lib/server/mistakes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📕 «Xatolarim daftari» (lib/server/mistakes.ts).
   GET        — xatolar mavzular bo'yicha va ochiq (yoki oxirgi) mashq
   POST JSON  — {op: 'answer'} mavzu testidagi javob | {op: 'start'} mashq | {op: 'pick'} mashqdagi javob
   Javoblar shaxsiy: umumiy keshga tushmaydi. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };

export async function GET(req: NextRequest) {
  try {
    return NextResponse.json(await mistakesView(await actor(req)), { headers });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const body = await jsonBody(req, z.unknown(), 2_000);
    // testdagi har javob — tejamkor seans (faqat o'z daftariga yoziladi); mashq — to'liq tekshiruv bilan
    const quick = (body as { op?: unknown } | null)?.op === 'answer';
    return NextResponse.json(await mistakesAct(await actor(req, quick), body), { headers });
  } catch (e) {
    return failure(e, req);
  }
}
