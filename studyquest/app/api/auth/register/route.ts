import { NextRequest } from 'next/server';
import { z } from 'zod';
import { PASSWORD_MAX } from '@/lib/server/unistay/password';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { clientIp, deviceLabel, setSessionCookie } from '@/lib/server/unistay/sessions';
import { register } from '@/lib/server/unistay/signup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🙋 Mustaqil rejimda o'zi ro'yxatdan o'tish (modul «signup»). Firebase rejimida yo'q (404).
   POST { firstName, lastName, login, password } → faol hisob va shu zahoti HttpOnly seans cookie.
   Faqat shu saytdan yuborilgan so'rov qabul qilinadi. */

const input = z.object({
  firstName: z.string().max(80),
  lastName: z.string().max(80),
  login: z.string().trim().min(3).max(120),
  password: z.string().min(1).max(PASSWORD_MAX),
});

export const POST = route(async (req: NextRequest) => {
  const p = await jsonBody(req, input, 4_000);
  const s = await register(p, clientIp(req), deviceLabel(req.headers.get('user-agent')));
  const res = ok({ ok: true, mfa: s.mfa });
  setSessionCookie(res, s.token, s.expires);
  return res;
});
