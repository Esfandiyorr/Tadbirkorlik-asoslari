import { NextRequest, NextResponse } from 'next/server';
import { ICON_SIZES, brandIcon } from '@/lib/server/cms/brand';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🏷 Nashr qilingan belgi (favicon yoki ilova belgisi) PNG ko'rinishida: ?k=<rasm kaliti>&s=32|180|192|512[&m=1].
   Kalit almashsa manzil ham almashadi — javob bir yil keshlanadi. */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const size = Number(q.get('s'));
  const png = (ICON_SIZES as readonly number[]).includes(size)
    ? await brandIcon(q.get('k') || '', size, q.get('m') === '1').catch(() => null)
    : null;
  if (!png)
    return new NextResponse('Topilmadi', {
      status: 404,
      headers: { 'Cache-Control': 'public, max-age=60' },
    });
  return new NextResponse(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
