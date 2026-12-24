import { NextRequest, NextResponse } from 'next/server';
import { actor } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { samplePicture } from '@/lib/server/service-makers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🖼 Ijrochi namunasining rasmi: ?m=<ijrochi>&s=<namuna>. Ochiq namuna — kirgan har kimga; hali ochilmagani —
   ijrochining o'zi, administrator va ish egasiga. Umumiy keshda saqlanmaydi: egasi ruxsatini qaytarib olsa,
   keyingi so'rovdayoq yopiladi. */
export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams;
    const bytes = await samplePicture(await actor(req, true), q.get('m') || '', q.get('s') || '');
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(bytes.length),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (e) {
    return failure(e, req);
  }
}
