import { NextRequest, NextResponse } from 'next/server';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { demo } from '@/lib/server/repository';
import { rtToken } from '@/lib/server/rt-token';
import type { Actor } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔐 Arena bazasi uchun 1 soatlik kirish kaliti (lib/server/rt-token.ts).
   POST JSON {guest?: '<24 belgili kalit>'} — kirgan foydalanuvchiga o'z kaliti, aks holda mehmon kaliti. */
const headers = { 'Cache-Control': 'private, no-store' };

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const text = await req.text();
    let body: { guest?: unknown } = {};
    try {
      body = JSON.parse(text || '{}');
    } catch {}
    let a: Actor | null = null;
    if (req.headers.has('authorization') || (demo() && req.cookies.has('sq-demo')))
      a = await actor(req).catch(() => null); // seansi tugagan yoki tasdiqlanmagan — mehmon kaliti
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const guest = typeof body.guest === 'string' ? body.guest : undefined;
    return NextResponse.json(await rtToken(a, guest, ip), { headers });
  } catch (e) {
    return failure(e, req);
  }
}
