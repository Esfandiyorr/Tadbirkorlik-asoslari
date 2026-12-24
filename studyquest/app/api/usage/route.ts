import { NextRequest } from 'next/server';
import { countUsage, usageCounted, usageInput } from '@/lib/server/usage';
import { requireModule } from '@/lib/server/admin/gate';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { hit, requireNotLimited, sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📈 11: brauzerdan jamlangan hisobga qo'shish (modul «usage-stats», faqat mustaqil rejim).
     POST { e: [[yo'l, bosqich, turi], …] } — faqat kirgan foydalanuvchi; kimligi yozilmaydi. */
export const POST = route(async (req: NextRequest) => {
  requireModule('usage-stats');
  const a = await sessionActor(req);
  const { e } = await jsonBody(req, usageInput, 2_000);
  requireNotLimited(['usage', a.id]);
  hit('usage', a.id);
  if (usageCounted(a)) await countUsage(e);
  return ok();
});
