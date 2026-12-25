import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  accountInput,
  askPayout,
  askPayoutInput,
  earningsOn,
  earningsView,
  offPayout,
  offPayoutInput,
  paidInput,
  payPayout,
  payoutOne,
  payoutsDesk,
  refuseInput,
  refusePayout,
  saveAccount,
} from '@/lib/server/commerce/earnings';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 💸 16.1-3 (modul «earnings»): ijrochi va o'qituvchi — faqat o'z ulushi; so'rovlar bo'yicha qaror — moliyaviy
   vakolati bor administratorda.
     GET                               — o'z daromadi, komissiyalari va so'rovlari
     GET ?view=desk[&closed=1] | one&id — administrator navbati va bitta so'rov (rekviziti bilan)
     POST {op: account | ask | off}    — o'z hisobi va so'rovi
     POST {op: paid | refuse}          — administrator qarori */
const who = (req: NextRequest) => {
  if (!earningsOn()) throw new ModuleDisabled('earnings');
  return sessionActor(req);
};
const input = z.discriminatedUnion('op', [
  accountInput,
  askPayoutInput,
  offPayoutInput,
  paidInput,
  refuseInput,
]);

export const GET = route(async (req: NextRequest) => {
  const a = await who(req);
  const q = req.nextUrl.searchParams;
  const view = q.get('view');
  if (view === 'desk') return ok({ payouts: await payoutsDesk(a, !!q.get('closed')) });
  if (view === 'one') return ok(await payoutOne(a, (q.get('id') || '').slice(0, 60)));
  return ok(await earningsView(a));
});

export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const v = await jsonBody(req, input);
  switch (v.op) {
    case 'account':
      return ok(await saveAccount(a, v));
    case 'ask':
      return ok(await askPayout(a, v));
    case 'off':
      return ok(await offPayout(a, v.id));
    case 'paid':
      await payPayout(a, v);
      return ok();
    case 'refuse':
      await refusePayout(a, v);
      return ok();
  }
});
