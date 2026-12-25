import { NextRequest } from 'next/server';
import { z } from 'zod';
import { referralOn } from '@/lib/server/commerce/on';
import {
  bonusDecideInput,
  decideBonus,
  joinInput,
  joinReferral,
  myReferral,
  referralDesk,
} from '@/lib/server/commerce/referral';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🎁 16.1-6: do'stni taklif qilish (modul «referral», «finance» bilan birga).
     GET                    — o'z havolam va mukofotlarim (do'stlarning ismi va xaridi berilmaydi)
     GET ?view=desk         — tekshiruvdagi mukofotlar (moliyaviy administrator)
     POST {op: 'join'}      — yangi hisobni taklifga bir marta bog'lash
     POST {op: 'decide'}    — administrator qarori */
const who = (req: NextRequest) => {
  if (!referralOn()) throw new ModuleDisabled('referral');
  return sessionActor(req);
};
const input = z.discriminatedUnion('op', [joinInput, bonusDecideInput]);

export const GET = route(async (req: NextRequest) => {
  const a = await who(req);
  return ok(
    req.nextUrl.searchParams.get('view') === 'desk' ? await referralDesk(a) : await myReferral(a),
  );
});
export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const v = await jsonBody(req, input, 2_000);
  if (v.op === 'join') return ok(await joinReferral(a, v.code));
  await decideBonus(a, v);
  return ok();
});
