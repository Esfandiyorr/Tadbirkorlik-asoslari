import { NextRequest, NextResponse } from 'next/server';
import { later } from '@/lib/server/background';
import { ApiError, actor, check, sameOrigin, staffActor } from '@/lib/server/auth';
import { requireFeature } from '@/lib/server/student-limits';
import { failure } from '@/lib/server/http';
import { FILE_CHUNK } from '@/lib/services';
import { makerAct, makerPage, makersAct, myMaker, saveSample } from '@/lib/server/service-makers';
import {
  adminServices,
  manageServices,
  sampleAsked,
  saveServiceChunk,
  serviceTick,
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
   GET ?maker=<id>  — ijrochining ochiq sahifasi (faqat kirgan foydalanuvchiga), ?maker=me — ijrochining o'ziniki
   POST JSON        — {scope: 'me' | 'admin' | 'work' | 'maker' | 'makers', input: {op, …}}
   POST multipart   — scope=sample: ijrochining namuna rasmi (title, kind, order, file ≤ 4 MB)
   POST multipart   — fayl bo'lagi: scope (me | admin | work), o («<buyurtmachi>/<buyurtma>»), fid, n, file (≤ 2,5 MB) */
const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(req: NextRequest) {
  try {
    const maker = req.nextUrl.searchParams.get('maker');
    if (maker === 'me') return NextResponse.json(await myMaker(await staffActor(req)), { headers });
    if (maker) {
      await actor(req, true);
      return NextResponse.json(await makerPage(maker), { headers });
    }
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
    // ⏰ muddat xabarlari: bo'lim ochilganda ham (10 daqiqada ko'pi bilan bir marta)
    later(serviceTick);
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
        Number(req.headers.get('content-length') || 0) <= 4 * 1024 * 1024 + 64000,
        413,
        'Bo‘lak juda katta.',
      );
      const form = await req.formData(),
        file = form.get('file'),
        scope = form.get('scope');
      if (scope === 'sample') {
        check(file instanceof File, 400, 'Rasm tanlang.');
        const r = await saveSample(
          await staffActor(req),
          {
            title: String(form.get('title') || ''),
            kind: String(form.get('kind') || ''),
            order: String(form.get('order') || ''),
          },
          Buffer.from(await (file as File).arrayBuffer()),
        );
        if (r.owner) await sampleAsked(r.owner, r.title);
        return NextResponse.json({ my: r.my }, { headers });
      }
      const who = scope === 'admin' ? 'admin' : scope === 'work' ? 'exec' : 'me';
      check(file instanceof File && file.size <= FILE_CHUNK, 400, 'Bo‘lak topilmadi.');
      const a = await (who === 'exec'
        ? staffActor(req)
        : actor(req, who !== 'admin', { own: who === 'me' }));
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
    if (p.scope === 'makers') {
      const a = await actor(req);
      const { makers } = await makersAct(a, p.input);
      return NextResponse.json({ makers }, { headers });
    }
    if (p.scope === 'maker')
      return NextResponse.json({ my: await makerAct(await staffActor(req), p.input) }, { headers });
    if (p.scope === 'work')
      return NextResponse.json(await workServices(await staffActor(req), p.input), { headers });
    const a = await actor(req, true, { own: true });
    // 🎚 guruh yoki talabaga «Pullik xizmatlar» yopilgan bo'lsa — buyurtma berib bo'lmaydi
    await requireFeature(a, 'services');
    return NextResponse.json(await manageServices(a, p.input), { headers });
  } catch (e) {
    return failure(e, req);
  }
}
