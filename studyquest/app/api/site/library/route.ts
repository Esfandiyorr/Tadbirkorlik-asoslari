import { NextRequest, NextResponse } from 'next/server';
import { actor, administrator, check, sameOrigin } from '@/lib/server/auth';
import { MAX_IMAGE } from '@/lib/server/site-content';
import { bookChunk, bookUrl, manageLibraryItems, saveBookChunk } from '@/lib/server/library';
import { premiumState } from '@/lib/server/premium';
import { requireFeature } from '@/lib/server/student-limits';
import { failure } from '@/lib/server/http';
import { BOOK_CHUNK } from '@/lib/library';

export const runtime = 'nodejs';

/* 📚 Kutubxona fayllari.
   GET ?book=<id>&url=1 — ☁️ R2 dagi kitob uchun imzolangan o'qish havolasi (ruxsat xuddi shunday).
   GET ?book=<id>&n=<bo'lak>&v=<versiya> — 📖 kitobning bir bo'lagi (kirgan foydalanuvchiga; 💎 — obunachiga).
     Bo'lak o'zgarmaydi (versiya manzilda) — brauzer uni uzoq saqlaydi, kitob qayta ochilganda yuklanmaydi.
   POST (administrator, multipart):
     input — manba (file — ixtiyoriy muqova rasmi), yoki
     book + n + chunk — PDF kitobning bitta bo'lagi (2,5 MB gacha). */
export async function GET(req: NextRequest) {
  try {
    const a = await actor(req, true);
    await requireFeature(a, 'library');
    const id = req.nextUrl.searchParams.get('book') || '';
    const premium = async (x: typeof a) => (await premiumState(x)).active;
    // ☁️ R2 dagi kitob: o'qish uchun imzolangan havola (brauzer kitobni R2 dan to'g'ridan-to'g'ri oladi)
    if (req.nextUrl.searchParams.get('url') === '1')
      return NextResponse.json(await bookUrl(a, id, premium), {
        headers: { 'Cache-Control': 'private, no-store' },
      });
    const n = Number(req.nextUrl.searchParams.get('n'));
    const { bytes, v } = await bookChunk(a, id, n, premium);
    const versioned = req.nextUrl.searchParams.get('v') === v;
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': versioned ? 'private, max-age=31536000, immutable' : 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    check(
      Number(req.headers.get('content-length') || 0) <= Math.max(MAX_IMAGE, BOOK_CHUNK) + 64000,
      413,
      'Fayl bo‘lagi juda katta.',
    );
    const a = await actor(req, true);
    administrator(a);
    const form = await req.formData(),
      file = form.get('file'),
      chunk = form.get('chunk');
    if (chunk instanceof File) {
      check(chunk.size <= BOOK_CHUNK, 413, 'Bo‘lak juda katta.');
      return NextResponse.json(
        await saveBookChunk(
          a,
          String(form.get('book') || ''),
          Number(form.get('n')),
          Buffer.from(await chunk.arrayBuffer()),
        ),
      );
    }
    let input: unknown = {};
    try {
      input = JSON.parse(String(form.get('input') || '{}'));
    } catch {}
    let cover: Buffer | undefined;
    if (file instanceof File && file.size > 0) {
      check(file.size <= MAX_IMAGE, 400, '3 MB gacha rasm tanlang.');
      cover = Buffer.from(await file.arrayBuffer());
    }
    return NextResponse.json(await manageLibraryItems(a, input, cover));
  } catch (e) {
    return failure(e);
  }
}
