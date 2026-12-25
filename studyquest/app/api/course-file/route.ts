import { NextRequest, NextResponse } from 'next/server';
import { openCourseFile } from '@/lib/server/unistay/course-files';
import { route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';
import { SESSION_COOKIE } from '@/lib/server/unistay/session-cookie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📎 16: kurs fayli — GET ?id=…[&dl=1] (lib/server/unistay/course-files.ts). Ruxsat har so'rovda, video bo'lagi
   (Range) uchun ham qaytadan tekshiriladi. Brauzer faylni sahifa sifatida bajara olmaydi. */
const INLINE = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'video/mp4'];

export const GET = route(async (req: NextRequest) => {
  const a = req.cookies.has(SESSION_COOKIE) ? await sessionActor(req).catch(() => null) : null;
  const q = req.nextUrl.searchParams;
  const f = await openCourseFile(a, (q.get('id') || '').slice(0, 80));
  const size = f.body.length,
    type = f.meta.contentType,
    inline = INLINE.includes(type) && !q.get('dl');
  const name = (f.name || 'fayl').replace(/[\u0000-\u001f\u007f"\\/]/g, '_');
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Content-Disposition':
      (inline ? 'inline' : 'attachment') +
      `; filename="fayl"; filename*=UTF-8''${encodeURIComponent(name)}`,
    'Cache-Control': 'private, no-store',
    Vary: 'Cookie',
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'",
  };
  // PDF brauzerning o'z ko'ruvchisida ochiladi: sandbox unga xalal beradi
  if (type === 'application/pdf')
    headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'self'";
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])),
      end = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
    if (start > end || start >= size)
      return new NextResponse(null, {
        status: 416,
        headers: { ...headers, 'Content-Range': 'bytes */' + size },
      });
    return new NextResponse(new Uint8Array(f.body.subarray(start, end + 1)), {
      status: 206,
      headers: {
        ...headers,
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': String(end - start + 1),
      },
    });
  }
  return new NextResponse(new Uint8Array(f.body), {
    headers: { ...headers, 'Content-Length': String(size) },
  });
});
