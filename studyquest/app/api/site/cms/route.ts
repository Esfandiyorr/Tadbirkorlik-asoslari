import { NextResponse } from 'next/server';
import { currentLive, publicLive } from '@/lib/server/cms/live';
import { EMPTY_PUBLIC } from '@/lib/cms/types';
import { failure } from '@/lib/server/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🧩 Nashr qilingan matn, rasm va tartib — ochiq ma'lumot, qisqa keshlanadi. Yopiq sinov rejimida (yoki xavfsiz
   ko'rinishda) bo'sh javob: sayt standart ko'rinishda ishlaydi. Qoralama va yopiq dizaynlar bu yerga chiqmaydi.
   Nashr hammaga ko'pi bilan bir daqiqa ichida yetadi. Baza javob bermasa — xotiradagi oxirgi nashr; u ham bo'lmasa CDN eski nusxani beradi (stale-if-error). */
export async function GET() {
  try {
    const live = await currentLive();
    return NextResponse.json(live.mode === 'all' ? publicLive(live, Date.now()) : EMPTY_PUBLIC, {
      headers: {
        'Cache-Control':
          'public, max-age=0, s-maxage=15, stale-while-revalidate=30, stale-if-error=86400',
      },
    });
  } catch (e) {
    return failure(e);
  }
}
