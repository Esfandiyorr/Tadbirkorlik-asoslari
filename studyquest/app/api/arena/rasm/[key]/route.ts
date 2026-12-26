import { NextRequest, NextResponse } from 'next/server';
import { requireArena } from '@/lib/server/arena/engine';
import { readArenaImage } from '@/lib/server/arena/images';
import { actor, ApiError } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🖼 Blanka muqovasi yoki savol rasmi — faqat kirgan va Arena ochiq odamga. Kaliti o'zgarmaydi (yangi rasm — yangi
   kalit), shuning uchun brauzer uni qayta so'ramaydi; umumiy (CDN) keshga tushmaydi. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    await requireArena(await actor(req, true));
    const body = await readArenaImage((await params).key);
    if (!body) throw new ApiError(404, 'Rasm topilmadi.');
    return new NextResponse(new Uint8Array(body), {
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(body.length),
        'Cache-Control': 'private, max-age=31536000, immutable',
        Vary: 'Cookie',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    });
  } catch (e) {
    return failure(e, req);
  }
}
