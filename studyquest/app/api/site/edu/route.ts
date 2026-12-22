import { NextRequest, NextResponse } from 'next/server';
import { staffActor, check, sameOrigin } from '@/lib/server/auth';
import { manageEdu, readEdu } from '@/lib/server/edu-catalog';
import { failure } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🎮 «O'yin maydoni» katalogi. GET — hamma uchun (CDN 30 soniya saqlaydi; ?fresh=1 — keshsiz, administrator uchun);
   POST — administrator: bo'lim va havolalarni qo'shish, o'zgartirish, yashirish, tartiblash, o'chirish. */
export async function GET(req: NextRequest) {
  try {
    const fresh = req.nextUrl.searchParams.get('fresh') === '1';
    return NextResponse.json(await readEdu(), {
      headers: {
        'Cache-Control': fresh
          ? 'private, no-store'
          : 'public, max-age=20, s-maxage=30, stale-while-revalidate=600',
      },
    });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const text = await req.text();
    check(text.length < 20000, 413, 'So‘rov juda katta.');
    const a = await staffActor(req);
    return NextResponse.json(await manageEdu(a, JSON.parse(text)));
  } catch (e) {
    return failure(e, req);
  }
}
