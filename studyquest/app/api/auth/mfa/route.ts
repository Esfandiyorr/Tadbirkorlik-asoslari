import { NextRequest } from 'next/server';
import { z } from 'zod';
import { beginSetup, disableMfa, enableMfa, mfaStatus } from '@/lib/server/unistay/mfa';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import {
  completeMfa,
  markSessionMfa,
  requireNotLimited,
  sessionActor,
  hit,
} from '@/lib/server/unistay/sessions';
import { query } from '@/lib/server/unistay/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔢 Ikki bosqichli kirish (autentifikator ilova).
     POST   { code }  — kirishning ikkinchi bosqichi («kutilmoqda» seans uchun);
     GET              — holat: yoqilganmi, nechta zaxira kod qoldi;
     PUT              — sozlashni boshlash: ilovaga qo'shish havolasi (QR) va kalit;
     PATCH  { code }  — ilovadagi kod bilan yoqish → 10 ta zaxira kod (bir marta ko'rsatiladi);
     DELETE { code }  — o'chirish (kod talab qilinadi). */

const codeInput = z.object({ code: z.string().trim().min(6).max(20) });

export const POST = route(async (req: NextRequest) => {
  const { code } = await jsonBody(req, codeInput, 1_000);
  await completeMfa(req, code);
  return ok();
});

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  return ok({ ...(await mfaStatus(a.id)), required: a.mfaRequired });
});

export const PUT = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const [u] = await query<{ login: string | null }>('select login from users where id = $1', [
    a.id,
  ]);
  return ok(await beginSetup(a.id, u?.login || a.id));
});

export const PATCH = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  requireNotLimited(['mfa', a.id]);
  const { code } = await jsonBody(req, codeInput, 1_000);
  try {
    const recoveryCodes = await enableMfa(a.id, code);
    await markSessionMfa(a.sessionId);
    return ok({ ok: true, recoveryCodes });
  } catch (e) {
    hit('mfa', a.id);
    throw e;
  }
});

export const DELETE = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  requireNotLimited(['mfa', a.id]);
  const { code } = await jsonBody(req, codeInput, 1_000);
  try {
    await disableMfa(a.id, code);
  } catch (e) {
    hit('mfa', a.id);
    throw e;
  }
  return ok();
});
