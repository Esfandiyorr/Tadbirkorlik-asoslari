import type { NextRequest } from 'next/server';
import { z } from 'zod';
import type { Actor } from '@/lib/types';
import { ApiError, check } from '@/lib/server/auth';
import { later } from '@/lib/server/background';
import {
  deskInput,
  grantAct,
  grantCase,
  grantDesk,
  grantList,
  grantMine,
  grantPage,
  grantsOn,
  mineInput,
  savedGrants,
  sweepGrants,
} from '@/lib/server/grants';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { ok, route } from '@/lib/server/unistay/route';
import { SESSION_COOKIE } from '@/lib/server/unistay/session-cookie';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🌍 17: grantlar katalogi (modul «grant-ai», faqat mustaqil rejim).
     GET                        — ochiq imkoniyatlar (mehmonga ham); kirgan odamga moslik va saqlangani bilan
     GET ?id=<imkoniyat>        — bittasi
     GET ?view=saved            — saqlaganlarim
     GET ?view=desk             — boshqaruv ro'yxati (grant vakolati yoki administrator, 2FA bilan)
     GET ?view=one&id=          — boshqaruvda bitta yozuv
     POST {op: save | unsave | plan | remind | answer | seen | profile | forget}  — o'z hisobim
     POST {op: write | submit | return | check | recheck | publish | hide | renew | drop | rules} — xodim
   Kimligi faqat seansdan, huquq har so'rovda bazadan. Javoblar keshlanmaydi. */
const open = () => {
  if (!grantsOn()) throw new ModuleDisabled('grant-ai');
};
/** Seans bo'lmasa — mehmon; seans bor, lekin yaroqsiz bo'lsa ham katalog ochiladi. */
async function visitor(req: NextRequest): Promise<Actor | null> {
  if (!req.cookies.get(SESSION_COOKIE)) return null;
  try {
    return await sessionActor(req);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}
export const GET = route(async (req: NextRequest) => {
  open();
  const q = req.nextUrl.searchParams;
  const id = (q.get('id') || '').slice(0, 60);
  switch (q.get('view')) {
    case 'saved':
      return ok(await savedGrants(await sessionActor(req)));
    case 'desk':
      return ok(await grantDesk(await sessionActor(req)));
    case 'one':
      return ok(await grantCase(await sessionActor(req), id));
  }
  later(() => sweepGrants());
  const a = await visitor(req);
  return ok(id ? await grantPage(a, id) : await grantList(a));
});

const TEXT_MAX = 60_000;
const MINE = mineInput.options.map((o) => o.shape.op.value) as string[];
export const POST = route(async (req: NextRequest) => {
  open();
  const a = await sessionActor(req);
  check(Number(req.headers.get('content-length') || 0) <= TEXT_MAX, 413, 'So‘rov juda katta.');
  const text = await req.text();
  check(text.length <= TEXT_MAX, 413, 'So‘rov juda katta.');
  const raw = z.looseObject({ op: z.string().max(20) }).parse(JSON.parse(text || '{}'));
  return ok(
    MINE.includes(raw.op)
      ? await grantMine(a, mineInput.parse(raw))
      : await grantAct(a, deskInput.parse(raw)),
  );
});
