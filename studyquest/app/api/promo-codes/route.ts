import { NextRequest } from 'next/server';
import { z } from 'zod';
import { promoOn } from '@/lib/server/commerce/on';
import {
  checkPromo,
  promoCheckInput,
  promoDesk,
  promoLiveInput,
  promoSaveInput,
  savePromo,
  setPromoLive,
} from '@/lib/server/commerce/promo';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🏷 16.1-4: promokodlar (modul «promo-codes», «finance» bilan birga).
     GET                    — ro'yxat (moliyaviy administrator)
     POST {op: 'check'}     — «Qo'llash»: narx, chegirma, to'lanadigan summa yoki aniq sabab (hech narsa band qilinmaydi)
     POST {op: save | live} — yaratish, tahrirlash, to'xtatish (moliyaviy administrator)
   Joyni band qilish — to'lovga o'tilganda: POST /api/pay {op: 'open', code}. */
const who = (req: NextRequest) => {
  if (!promoOn()) throw new ModuleDisabled('promo-codes');
  return sessionActor(req);
};
const input = z.discriminatedUnion('op', [promoCheckInput, promoSaveInput, promoLiveInput]);

export const GET = route(async (req: NextRequest) => ok(await promoDesk(await who(req))));
export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const v = await jsonBody(req, input, 60_000);
  if (v.op === 'check') return ok(await checkPromo(a, v.kind, v.product, v.code));
  if (v.op === 'save') await savePromo(a, v);
  else await setPromoLive(a, v);
  return ok();
});
