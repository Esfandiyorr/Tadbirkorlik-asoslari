import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { check, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { standalone } from '@/lib/server/unistay/mode';
import {
  clearSessionCookie,
  clientIp,
  login,
  logout,
  setSessionCookie,
} from '@/lib/server/unistay/sessions';
import { PASSWORD_MAX } from '@/lib/server/unistay/password';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔐 Mustaqil rejimda kirish va chiqish. POST { login, password } → HttpOnly seans cookie; DELETE → seans
   bekor qilinadi. Faqat shu saytdan yuborilgan so'rov qabul qilinadi (sameOrigin). Firebase rejimida yo'q. */

const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 });
const input = z.object({
  login: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(PASSWORD_MAX),
});

export async function POST(req: NextRequest) {
  if (!standalone()) return notFound();
  try {
    sameOrigin(req);
    check(Number(req.headers.get('content-length') || 0) < 4000, 413, 'So‘rov juda katta');
    const text = await req.text();
    check(text.length < 4000, 413, 'So‘rov juda katta');
    const p = input.parse(JSON.parse(text));
    const s = await login(p.login, p.password, clientIp(req));
    const res = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    setSessionCookie(res, s.token, s.expires);
    return res;
  } catch (e) {
    return failure(e);
  }
}

export async function DELETE(req: NextRequest) {
  if (!standalone()) return notFound();
  try {
    sameOrigin(req);
    await logout(req);
    const res = NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    clearSessionCookie(res);
    return res;
  } catch (e) {
    return failure(e);
  }
}
