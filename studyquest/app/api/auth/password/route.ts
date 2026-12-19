import { NextRequest } from 'next/server';
import { z } from 'zod';
import { PASSWORD_MAX } from '@/lib/server/unistay/password';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { changePassword, sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔑 O'z parolini almashtirish: joriy parol shart; boshqa qurilmalardagi seanslar bekor qilinadi. */

const input = z.object({
  current: z.string().min(1).max(PASSWORD_MAX),
  next: z.string().min(1).max(PASSWORD_MAX),
});

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 2_000);
  await changePassword(a, p.current, p.next);
  return ok();
});
