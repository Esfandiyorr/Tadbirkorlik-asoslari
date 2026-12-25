import { NextRequest, NextResponse } from 'next/server';
import { clickCall } from '@/lib/server/commerce/providers/click';
import { financeOn } from '@/lib/server/commerce/on';
import { providersReady } from '@/lib/server/commerce/providers';
import { noStore } from '@/lib/server/unistay/route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🟦 Click serveridan keladigan xabar (Prepare va Complete). Modul «pay-click» va kalitlar bo'lmasa — 404.
   Ishonch faqat imzoga: seans ham, brauzer ham qatnashmaydi. */
export async function POST(req: NextRequest) {
  if (!financeOn() || !providersReady('click'))
    return NextResponse.json({ error: 'Not found' }, { status: 404, headers: noStore });
  const text = await req.text();
  if (text.length > 4000) return NextResponse.json({ error: -8 }, { status: 413 });
  try {
    return NextResponse.json(await clickCall(Object.fromEntries(new URLSearchParams(text))), {
      headers: noStore,
    });
  } catch (e) {
    console.error('click', (e as Error)?.name || 'xato');
    return NextResponse.json(
      { error: -7, error_note: 'Failed to update user' },
      { status: 200, headers: noStore },
    );
  }
}
