import { NextRequest, NextResponse, after } from 'next/server';
import { actor, check, sameOrigin, staffActor } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { noStore } from '@/lib/server/unistay/route';
import { requireModule } from '@/lib/server/admin/gate';
import { MAX_IMAGE } from '@/lib/server/site-content';
import {
  announceAdmin,
  announcePeople,
  announcePreview,
  announceTick,
  manageAnnouncements,
  myAnnouncements,
} from '@/lib/server/announce';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📢 E'lonlar (lib/server/announce.ts).
   GET               — kirgan foydalanuvchiga atalgan, hozir ko'rinadigan e'lonlar
   GET ?view=admin   — administrator: barcha e'lonlar holati bilan, kurs va guruhlar
   GET ?view=people  — administrator: odam qidirish (&q=)
   POST multipart    — administrator: input — amal (add | edit | state | push | remove | preview), file — rasm */
export async function GET(req: NextRequest) {
  try {
    requireModule('announcements');
    const q = req.nextUrl.searchParams;
    if (q.get('view') === 'admin')
      return NextResponse.json(await announceAdmin(await staffActor(req)), { headers: noStore });
    if (q.get('view') === 'people')
      return NextResponse.json(
        { people: await announcePeople(await staffActor(req), q.get('q') || '') },
        { headers: noStore },
      );
    return NextResponse.json(
      { news: await myAnnouncements(await actor(req, true)) },
      { headers: noStore },
    );
  } catch (e) {
    return failure(e, req);
  }
}
export async function POST(req: NextRequest) {
  try {
    requireModule('announcements');
    sameOrigin(req);
    check(
      Number(req.headers.get('content-length') || 0) <= MAX_IMAGE + 64_000,
      413,
      'Rasm 3 MB dan oshmasin.',
    );
    const a = await staffActor(req);
    const form = await req.formData();
    const file = form.get('file');
    let input: Record<string, unknown>;
    try {
      input = JSON.parse(String(form.get('input') || '{}'));
    } catch {
      input = {};
    }
    if (input.op === 'preview')
      return NextResponse.json(await announcePreview(a, { aud: input.aud }), { headers: noStore });
    check(!(file instanceof File) || file.size <= MAX_IMAGE, 413, 'Rasm 3 MB dan oshmasin.');
    const view = await manageAnnouncements(
      a,
      input,
      file instanceof File && file.size ? Buffer.from(await file.arrayBuffer()) : undefined,
    );
    // 🔔 bildirishnoma — javobdan keyin (administrator kutib qolmaydi)
    after(() => announceTick().catch(() => {}));
    return NextResponse.json(view, { headers: noStore });
  } catch (e) {
    return failure(e, req);
  }
}
