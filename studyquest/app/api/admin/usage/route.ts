import { NextRequest } from 'next/server';
import { staffActor } from '@/lib/server/auth';
import { requireModule } from '@/lib/server/admin/gate';
import { ok, route } from '@/lib/server/unistay/route';
import { usageView } from '@/lib/server/usage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📈 11: «Foydalanish statistikasi» — faqat administrator. GET ?days=7|30|90 — jamlangan sonlar. */
export const GET = route(async (req: NextRequest) => {
  requireModule('usage-stats');
  const a = await staffActor(req);
  return ok(await usageView(a, Number(req.nextUrl.searchParams.get('days') || 30)));
});
