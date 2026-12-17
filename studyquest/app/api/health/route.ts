import { NextResponse } from 'next/server';
import { standalone } from '@/lib/server/unistay/mode';
import { health } from '@/lib/server/unistay/health';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🩺 Mustaqil rejim holati: Docker healthcheck, Caddy va tashqi kuzatuv uchun. 200 — baza ishlaydi va barcha
   migratsiyalar qo'llangan; 503 — baza javob bermayapti yoki migratsiya qo'llanmagan. */
export async function GET() {
  if (!standalone()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const h = await health();
  return NextResponse.json(h, {
    status: h.status === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
