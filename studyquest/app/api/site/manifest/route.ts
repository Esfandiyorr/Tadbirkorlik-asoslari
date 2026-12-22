import { NextResponse } from 'next/server';
import { brandNow } from '@/lib/server/cms/brand';
import base from '@/lib/cms/manifest.json'; // public/manifest.webmanifest bilan bir xil (tests/cms-brand.test.ts)

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📱 Telefon ilovasi (PWA) manifesti: nashr qilingan sayt nomi, tavsifi va belgisi bilan. Nashr bo'lmasa yoki baza
   javob bermasa — saytning o'z manifesti (public/manifest.webmanifest) qaytadi. */
export async function GET() {
  const b = await brandNow().catch(() => null);
  const icon = (s: number, m = false) => ({
    src: `/api/site/icon?k=${b!.app}&s=${s}${m ? '&m=1' : ''}`,
    sizes: `${s}x${s}`,
    type: 'image/png',
    purpose: m ? 'maskable' : 'any',
  });
  return NextResponse.json(
    {
      ...base,
      ...(b
        ? {
            name: b.name,
            short_name: b.name.slice(0, 30),
            description: b.description,
            ...(b.app ? { icons: [icon(192), icon(512), icon(512, true)] } : {}),
          }
        : {}),
    },
    {
      headers: {
        'Content-Type': 'application/manifest+json',
        'Cache-Control': 'public, max-age=0, s-maxage=60, stale-if-error=86400',
      },
    },
  );
}
