import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { check, sameOrigin, staffActor } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { cmsHistory, cmsState, manageContent } from '@/lib/server/cms/service';
import { MAX_UPLOAD } from '@/lib/server/media-files';
import { manageMedia, mediaList, uploadMedia } from '@/lib/server/cms/media';
import { exportTheme, manageThemes, themesState } from '@/lib/server/cms/themes';
import { currentLive, publicLive } from '@/lib/server/cms/live';
import { requirePerm } from '@/lib/server/cms/access';
import { EMPTY_PUBLIC } from '@/lib/cms/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🧩 UniStay Design Studio (10.1–10.3) — faqat vakolatli xodim. Vakolat har so'rovda serverda tekshiriladi
   (lib/server/cms/access.ts). Javoblar shaxsiy: umumiy keshga tushmaydi.
   GET ?view= state | themes | media | history | live | export; POST {op, …}; PUT (multipart) — rasm yuklash. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };
const json = (x: unknown) => NextResponse.json(x, { headers });

export async function GET(req: NextRequest) {
  try {
    const a = await staffActor(req);
    const q = Object.fromEntries(req.nextUrl.searchParams);
    if (q.view === 'media') return json(await mediaList(a, q));
    if (q.view === 'history') return json(await cmsHistory(a, q));
    if (q.view === 'themes') return json(await themesState(a));
    if (q.view === 'export') return json(await exportTheme(a, String(q.id || '')));
    if (q.view === 'live') {
      // yopiq sinov: nashr qilinganini faqat vakolatli xodim ko'radi
      await requirePerm(a, 'view');
      const live = await currentLive();
      return json(live.mode === 'off' ? EMPTY_PUBLIC : publicLive(live, Date.now()));
    }
    return json(await cmsState(a));
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const a = await staffActor(req);
    const body = (await jsonBody(req, z.unknown(), 4_200_000)) as { op?: unknown } | null;
    const op = String(body?.op || '');
    if (op.startsWith('media.')) return json(await manageMedia(a, body));
    if (op.startsWith('theme.') || op.startsWith('plan.')) return json(await manageThemes(a, body));
    return json(await manageContent(a, body));
  } catch (e) {
    return failure(e, req);
  }
}

export async function PUT(req: NextRequest) {
  try {
    sameOrigin(req);
    check(
      Number(req.headers.get('content-length') || 0) <= MAX_UPLOAD + 64_000,
      413,
      'Rasm 4 MB dan oshmasin.',
    );
    const a = await staffActor(req);
    await requirePerm(a, 'image');
    const form = await req.formData();
    const file = form.get('file');
    check(file instanceof File && file.size > 0, 400, 'Rasm tanlang.');
    check((file as File).size <= MAX_UPLOAD, 413, 'Rasm 4 MB dan oshmasin.');
    const s = (k: string) => String(form.get(k) || '');
    return json(
      await uploadMedia(
        a,
        {
          id: s('id'),
          name: s('name'),
          ...(s('cat') ? { cat: s('cat') } : {}),
          again: s('again') === '1',
        },
        Buffer.from(await (file as File).arrayBuffer()),
      ),
    );
  } catch (e) {
    return failure(e, req);
  }
}
