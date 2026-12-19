import { NextRequest } from 'next/server';
import { z } from 'zod';
import { PASSWORD_MAX } from '@/lib/server/unistay/password';
import {
  confirmEmailLink,
  linkKind,
  redeemPasswordLink,
  linkExpiredMessage,
} from '@/lib/server/unistay/account-links';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import {
  clientIp,
  createSession,
  deviceLabel,
  hit,
  requireNotLimited,
  setSessionCookie,
} from '@/lib/server/unistay/sessions';
import { ApiError } from '@/lib/server/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔗 Bir martalik havolalar (taklif, tiklash, e-pochta). Kalit brauzerda URL'ning # qismidan olinib, shu yerga
   POST bilan yuboriladi (URL'da serverga ketmaydi).
     { action: 'check', token }              → { kind } — havola ishlaydimi;
     { action: 'password', token, password } → yangi parol, boshqa seanslar bekor, shu brauzerda kirish;
     { action: 'email', token }              → e-pochta tasdiqlandi. */

const token = z.string().min(10).max(100);
const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('check'), token }),
  z.object({ action: z.literal('password'), token, password: z.string().max(PASSWORD_MAX) }),
  z.object({ action: z.literal('email'), token }),
]);

export const POST = route(async (req: NextRequest) => {
  const ip = clientIp(req);
  requireNotLimited(['token', ip]);
  const p = await jsonBody(req, input, 2_000);
  try {
    if (p.action === 'check') {
      const kind = await linkKind(p.token);
      if (!kind) throw new ApiError(400, linkExpiredMessage);
      return ok({ kind });
    }
    if (p.action === 'email') {
      await confirmEmailLink(p.token);
      return ok();
    }
    const userId = await redeemPasswordLink(p.token, p.password);
    const s = await createSession(userId, deviceLabel(req.headers.get('user-agent')));
    const res = ok({ ok: true, mfa: s.mfa });
    setSessionCookie(res, s.token, s.expires);
    return res;
  } catch (e) {
    if (e instanceof ApiError && e.message === linkExpiredMessage) hit('token', ip);
    throw e;
  }
});
