import { NextRequest } from 'next/server';
import { z } from 'zod';
import { PASSWORD_MAX } from '@/lib/server/unistay/password';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import {
  clearSessionCookie,
  clientIp,
  deviceLabel,
  login,
  logout,
  setSessionCookie,
} from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔐 Mustaqil rejimda kirish va chiqish. POST { login, password } → HttpOnly seans cookie. Ikki bosqichli kirish
   yoqilgan bo'lsa javob { mfa: true }: brauzer kod so'raydi (POST /api/auth/mfa). DELETE → seans bekor.
   Faqat shu saytdan yuborilgan so'rov qabul qilinadi. Firebase rejimida yo'q (404). */

const input = z.object({
  login: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(PASSWORD_MAX),
});

export const POST = route(async (req: NextRequest) => {
  const p = await jsonBody(req, input, 4_000);
  const s = await login(
    p.login,
    p.password,
    clientIp(req),
    deviceLabel(req.headers.get('user-agent')),
  );
  const res = ok({ ok: true, mfa: s.mfa });
  setSessionCookie(res, s.token, s.expires);
  return res;
});

export const DELETE = route(async (req: NextRequest) => {
  await logout(req);
  const res = ok();
  clearSessionCookie(res);
  return res;
});
