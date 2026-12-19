import { NextRequest } from 'next/server';
import { z } from 'zod';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import {
  listSessions,
  revokeOtherSessions,
  revokeSession,
  sessionActor,
} from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📱 O'z seanslarim: GET — qaysi qurilmalarda kirilgan; DELETE { id } — bittasidan chiqish,
   DELETE { others: true } — joriydan boshqa hammasidan chiqish. Faqat o'z seanslari. */

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  return ok({ sessions: await listSessions(a.id, a.sessionId) });
});

const input = z.union([z.object({ id: z.string().uuid() }), z.object({ others: z.literal(true) })]);

export const DELETE = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 1_000);
  if ('others' in p) return ok({ ok: true, count: await revokeOtherSessions(a.id, a.sessionId) });
  await revokeSession(a.id, p.id);
  return ok();
});
