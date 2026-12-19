import { after, NextRequest } from 'next/server';
import { z } from 'zod';
import { ApiError } from '@/lib/server/auth';
import { createLink, LINK_TTL } from '@/lib/server/unistay/account-links';
import { query } from '@/lib/server/unistay/db';
import {
  mailDisabledMessage,
  mailEnabled,
  resetMail,
  resetSentMessage,
  sendMail,
} from '@/lib/server/unistay/mail';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import {
  clientIp,
  hit,
  limited,
  normalizeLogin,
  requireNotLimited,
} from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ✉️ «Parolni unutdim»: login yoki tasdiqlangan e-pochta → shu e-pochtaga 30 daqiqalik bir martalik havola.
   Javob har doim bir xil — hisob bor-yo'qligi oshkor qilinmaydi. Xat javobdan keyin yuboriladi (vaqt farqi
   bilan ham bilib bo'lmasin). Pochta yoqilmagan bo'lsa — 503 MAIL_DISABLED (bu ham hisob haqida hech narsa
   aytmaydi). Bir login uchun soatiga 3 ta, bir IP uchun 20 ta so'rov. */

const input = z.object({ login: z.string().trim().min(3).max(200) });

export const POST = route(async (req: NextRequest) => {
  if (!mailEnabled()) throw new ApiError(503, mailDisabledMessage, 'MAIL_DISABLED');
  const ip = clientIp(req);
  requireNotLimited(['forgotIp', ip]);
  hit('forgotIp', ip);
  const { login } = await jsonBody(req, input, 1_000);
  const name = normalizeLogin(login);
  if (!limited('forgot', name)) {
    hit('forgot', name);
    const [user] = await query<{ id: string; email: string }>(
      `select id, email from users
        where (login = $1 or email = $1) and email is not null and email_verified_at is not null
          and status = 'active'
        limit 1`,
      [name],
    );
    if (user) {
      const link = await createLink('reset', user.id, { ttlMs: LINK_TTL.resetByEmail });
      after(() =>
        sendMail(resetMail(user.email, link.path)).catch((e) =>
          console.error('Unistay reset mail failed:', e instanceof Error ? e.message : 'unknown'),
        ),
      );
    }
  }
  return ok({ ok: true, message: resetSentMessage });
});
