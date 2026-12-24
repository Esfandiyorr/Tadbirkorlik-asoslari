import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, ApiError, check, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { recheck, search, searchAllowed, searchOn } from '@/lib/server/search';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { jsonBody } from '@/lib/server/unistay/route';
import { clientIp } from '@/lib/server/unistay/sessions';
import { SEARCH_KINDS, SEARCH_LANGS, SEARCH_MAX, SEARCH_STATES } from '@/lib/search';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔎 13: bitta aqlli qidiruv (modul «smart-search», avval yopiq — lib/server/search.ts).
     POST {q, ui, kind?, lang?, state?, from?} — natijalar (8 tadan) va filtrlar yonidagi sonlar
     POST {open, ui}                           — ro'yxatdagi natija hozir ham ochiqmi va qayerga olib boradi
   POST — qidirilgan so'z manzilga, server jurnaliga va brauzer tarixiga tushmasligi uchun; hech narsa yozilmaydi.
   Mehmon ham qidiradi (faqat hammaga ochiq ma'lumot). Kim so'rayotgani seansdan olinadi, so'rovdan emas. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };
const ui = z.enum(SEARCH_LANGS);
const input = z.union([
  z
    .object({
      q: z.string().max(SEARCH_MAX),
      ui,
      kind: z.enum(SEARCH_KINDS).optional(),
      lang: z.enum(SEARCH_LANGS).optional(),
      state: z.enum(SEARCH_STATES).optional(),
      from: z.number().int().min(0).max(2000).optional(),
      play: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      open: z.string().regex(/^[a-z]+:[A-Za-z0-9_-]{1,140}$/),
      ui,
      play: z.boolean().optional(),
    })
    .strict(),
]);

export async function POST(req: NextRequest) {
  try {
    if (!searchOn()) throw new ModuleDisabled('smart-search');
    sameOrigin(req);
    const p = await jsonBody(req, input, 1000);
    const a = await actor(req, true).catch((e: unknown) => {
      // kirmagan (yoki seansi tugagan) odam — mehmon; boshqa xato yashirilmaydi
      if (e instanceof ApiError && e.status === 401) return null;
      throw e;
    });
    check(
      searchAllowed(a ? 'u:' + a.id : 'g:' + clientIp(req), a ? 120 : 900),
      429,
      'Juda tez-tez qidirilyapti. Bir daqiqadan keyin qayta urinib ko‘ring.',
    );
    return NextResponse.json(
      'open' in p ? { hit: await recheck(a, { ...p, id: p.open }) } : await search(a, p),
      { headers },
    );
  } catch (e) {
    return failure(e, req);
  }
}
