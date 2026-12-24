import { NextResponse } from 'next/server';
import { later } from '@/lib/server/background';
import { standalone } from '@/lib/server/unistay/mode';
import { health } from '@/lib/server/unistay/health';
import { enabledModules } from '@/lib/unistay/modules';
import { serviceTick } from '@/lib/server/services';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🩺 Mustaqil rejim holati: Docker healthcheck, Caddy va tashqi kuzatuv uchun. 200 — baza ishlaydi va barcha
   migratsiyalar qo'llangan; 503 — baza javob bermayapti yoki migratsiya qo'llanmagan. */
export async function GET() {
  if (!standalone()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const h = await health();
  // ⏰ Docker har 30 soniyada so'raydi: muddat xabarlari sayt bo'sh turganda ham kechikmaydi (10 daqiqada bir)
  if (h.status === 'ok' && enabledModules().some((m) => m.code === 'services')) later(serviceTick);
  return NextResponse.json(h, {
    status: h.status === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
