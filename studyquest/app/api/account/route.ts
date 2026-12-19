import { after, NextRequest } from 'next/server';
import { z } from 'zod';
import { ApiError } from '@/lib/server/auth';
import {
  cancelDeletion,
  emailLink,
  myAccount,
  removeEmail,
  requestDeletion,
  setRankingVisible,
} from '@/lib/server/unistay/accounts';
import { confirmMail, mailDisabledMessage, mailEnabled, sendMail } from '@/lib/server/unistay/mail';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 👤 O'z hisobim: GET — profil ma'lumoti (faqat o'ziniki); POST { action } — reytingda ko'rinish, e-pochta
   qo'shish/olib tashlash, hisobni o'chirish so'rovi va uni bekor qilish. Maxfiylik pullik obunaga bog'liq emas. */

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  return ok({ ...(await myAccount(a)), sessionId: a.sessionId });
});

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('visibility'), rankingVisible: z.boolean() }),
  z.object({ action: z.literal('email'), email: z.string().trim().min(3).max(200) }),
  z.object({ action: z.literal('removeEmail') }),
  z.object({ action: z.literal('requestDeletion') }),
  z.object({ action: z.literal('cancelDeletion') }),
]);

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 2_000);
  if (p.action === 'visibility') await setRankingVisible(a, p.rankingVisible);
  else if (p.action === 'email') {
    if (!mailEnabled()) throw new ApiError(503, mailDisabledMessage, 'MAIL_DISABLED');
    const { email, link } = await emailLink(a, p.email);
    after(() =>
      sendMail(confirmMail(email, link.path)).catch((e) =>
        console.error('Unistay confirm mail failed:', e instanceof Error ? e.message : 'unknown'),
      ),
    );
  } else if (p.action === 'removeEmail') await removeEmail(a);
  else if (p.action === 'requestDeletion') await requestDeletion(a);
  else await cancelDeletion(a);
  return ok({ ...(await myAccount(a)), sessionId: a.sessionId });
});
