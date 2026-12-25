import { NextRequest, NextResponse } from 'next/server';
import { paymeCall } from '@/lib/server/commerce/providers/payme';
import { financeOn } from '@/lib/server/commerce/on';
import { providersReady } from '@/lib/server/commerce/providers';
import { noStore } from '@/lib/server/unistay/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🟩 Payme serveridan keladigan JSON-RPC so'rovi. Modul «pay-payme» va kalitlar bo'lmasa — 404. */
export async function POST(req: NextRequest) {
  if (!financeOn() || !providersReady('payme'))
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore });
  const text = await req.text();
  if (text.length > 8000) return NextResponse.json({ error: 'So‘rov katta' }, { status: 413 });
  return NextResponse.json(await paymeCall(text, req.headers.get('authorization')), {
    headers: noStore,
  });
}
