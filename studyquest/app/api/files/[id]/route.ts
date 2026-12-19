import { NextRequest, NextResponse } from 'next/server';
import { openSigned } from '@/lib/server/unistay/private-files';
import { route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📄 Faylni ochish: faqat GET /api/files?link=ID bergan 5 daqiqalik imzolangan havola bilan va faqat shu havolani
   olgan foydalanuvchining seansida. Brauzer faylni sahifa sifatida bajara olmaydi (sandbox, nosniff). */

const EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const id = decodeURIComponent(req.nextUrl.pathname.split('/').pop() || '').slice(0, 80);
  const q = req.nextUrl.searchParams;
  const f = await openSigned(a, id, q.get('exp') || '', q.get('sig') || '');
  const inline = f.meta.contentType in EXT;
  const ext = EXT[f.meta.contentType] || 'bin';
  return new NextResponse(new Uint8Array(f.body), {
    headers: {
      'Content-Type': f.meta.contentType,
      'Content-Length': String(f.body.length),
      'Content-Disposition':
        (inline ? 'inline' : 'attachment') + `; filename="unistay-${id}.${ext}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
});
