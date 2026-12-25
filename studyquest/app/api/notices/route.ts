import type { NextRequest } from 'next/server';
import { noticesOn } from '@/lib/server/commerce/on';
import { later } from '@/lib/server/background';
import { tidyDiscounts } from '@/lib/server/commerce/discounts';
import { myNotices, readNotices } from '@/lib/server/commerce/notices';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔔 Qo'ng'iroqchadagi xabarlar (15–16.1 bo'limlari yozadi). GET — o'zimniki, POST — ko'rildi. */
const who = (req: NextRequest) => {
  if (!noticesOn()) throw new ModuleDisabled('finance');
  return sessionActor(req);
};
export const GET = route(async (req: NextRequest) => {
  const a = await who(req);
  later(() => tidyDiscounts());
  return ok(await myNotices(a));
});
export const POST = route(async (req: NextRequest) => {
  await readNotices(await who(req));
  return ok();
});
