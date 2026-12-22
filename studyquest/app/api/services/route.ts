import { NextRequest, NextResponse } from 'next/server';
import { ApiError, actor, check, sameOrigin, staffActor } from '@/lib/server/auth';
import { requireFeature } from '@/lib/server/student-limits';
import { failure } from '@/lib/server/http';
import { FILE_CHUNK } from '@/lib/services';
import {
  adminServices,
  manageServices,
  saveServiceChunk,
  servicesAdmin,
  servicesView,
  workServices,
  workView,
} from '@/lib/server/services';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 💼 Pullik xizmatlar (lib/server/services.ts).
   GET              — katalog, to'lov yo'riqnomasi va o'z buyurtmalari (kirmagan mehmonga — faqat katalog)
   GET ?admin=1     — administrator: hamma buyurtmalar va sozlamalar
   GET ?work=1      — ijrochi: faqat o'ziga biriktirilgan buyurtmalar (to'lov va aloqa ma'lumotisiz)
   POST JSON        — {scope: 'me' | 'admin' | 'work', input: {op, …}}
   POST multipart   — fayl bo'lagi: scope (me | admin | work), o («<buyurtmachi>/<buyurtma>»), fid, n, file (≤ 2,5 MB) */
const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(req: NextRequest) {
  try {
    if (req.nextUrl.searchParams.get('admin'))
      return NextResponse.json(await servicesAdmin(await actor(req)), { headers });
    if (req.nextUrl.searchParams.get('work'))
      return NextResponse.json(await workView(await staffActor(req)), { headers });
    let a = null;
    try {
      a = await actor(req, true);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 401) throw e;
    }
    return NextResponse.json(await servicesView(a), { headers });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const type = req.headers.get('content-type') || '';
    if (type.startsWith('multipart/form-data')) {
      check(
        Number(req.headers.get('content-length') || 0) <= FILE_CHUNK + 64000,
        413,
        'Bo‘lak juda katta.',
      );
      const form = await req.formData(),
        file = form.get('file'),
        scope = form.get('scope'),
        who = scope === 'admin' ? 'admin' : scope === 'work' ? 'exec' : 'me';
      check(file instanceof File && file.size <= FILE_CHUNK, 400, 'Bo‘lak topilmadi.');
      const a = await (who === 'exec' ? staffActor(req) : actor(req, who !== 'admin'));
      return NextResponse.json(
        await saveServiceChunk(
          a,
          who,
          String(form.get('o') || ''),
          String(form.get('fid') || ''),
          Number(form.get('n')),
          Buffer.from(await (file as File).arrayBuffer()),
        ),
        { headers },
      );
    }
    const body = await req.text();
    check(body.length < 8000, 413, 'So‘rov juda katta.');
    const p = JSON.parse(body || '{}') as { scope?: string; input?: unknown };
    if (p.scope === 'admin')
      return NextResponse.json(await adminServices(await actor(req), p.input), { headers });
    if (p.scope === 'work')
      return NextResponse.json(await workServices(await staffActor(req), p.input), { headers });
    const a = await actor(req, true);
    // 🎚 guruh yoki talabaga «Pullik xizmatlar» yopilgan bo'lsa — buyurtma berib bo'lmaydi
    await requireFeature(a, 'services');
    return NextResponse.json(await manageServices(a, p.input), { headers });
  } catch (e) {
    return failure(e, req);
  }
}
