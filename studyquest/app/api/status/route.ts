import { NextRequest, NextResponse } from 'next/server';
import { demo, legacyDatabaseUrl } from '@/lib/server/repository';
import { dbStatus, forceDbStatus, type DbStatus } from '@/lib/server/db-health';
import { standalone } from '@/lib/server/unistay/mode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🩺 Saytning holati: asl baza ishlayaptimi. Brauzer tepada «texnik ishlar» xabarini shunga qarab ko'rsatadi.
   Javob 20 soniya CDN'da saqlanadi — har bir tashrif bazani tekshirmaydi. */
export async function GET() {
  if (standalone()) {
    // 🐘 mustaqil rejim: PostgreSQL holati (CDN yo'q — har so'rov qisqa «select»)
    const { health } = await import('@/lib/server/unistay/health');
    const h = await health();
    return NextResponse.json({ db: h.db }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const value: DbStatus = demo()
    ? await dbStatus(undefined).then((s) => (s === 'unknown' ? 'ok' : s))
    : await dbStatus(legacyDatabaseUrl());
  return NextResponse.json(
    { db: value },
    { headers: { 'Cache-Control': 'public, s-maxage=20, stale-while-revalidate=40' } },
  );
}

/** Faqat demo va sinovlar: holatni qo'lda belgilash ({ db: 'down' } yoki { db: null }). */
export async function POST(req: NextRequest) {
  if (!demo()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as { db?: DbStatus | null };
  forceDbStatus(body.db === 'down' || body.db === 'ok' ? body.db : null);
  return NextResponse.json({ ok: true });
}
