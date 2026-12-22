import { NextRequest, NextResponse } from 'next/server';
import { staffActor, check, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { cronAllowed, freshBackup, runBackup, storedBackup } from '@/lib/server/backup';
import { standalone } from '@/lib/server/unistay/mode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/* 💾 Zaxira (lib/server/backup.ts).
   GET  — Vercel Cron har kuni chaqiradi (Authorization: Bearer <CRON_SECRET>).
   POST — administrator: { op: 'download' } hozirgi holat yoki { op: 'download', url } saqlangan zaxira.
   Javob oqim (stream) bilan bo'laklab yuboriladi: Vercel oddiy javobni 4,5 MB bilan cheklaydi, oqimni esa
   cheklamaydi — asl baza ochilganda rasmlar va PDF'lar bilan zaxira o'nlab MB bo'ladi.
   Mustaqil (UZCLOUD) rejimda bu yo'l yo'q (404): u yerda zaxira — /api/backups (lib/server/unistay/backups.ts). */
const PIECE = 1 << 20;
function streamOf(body: Buffer) {
  let at = 0;
  return new ReadableStream<Uint8Array>({
    pull(c) {
      if (at >= body.length) return c.close();
      c.enqueue(new Uint8Array(body.subarray(at, (at += PIECE))));
    },
  });
}

const notFound = () => NextResponse.json({ error: 'Not found' }, { status: 404 });

export async function GET(req: NextRequest) {
  if (standalone()) return notFound();
  try {
    check(cronAllowed(req.headers.get('authorization')), 401, 'Ruxsat yo‘q');
    return NextResponse.json(await runBackup(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  if (standalone()) return notFound();
  try {
    sameOrigin(req);
    const body = (await req.json().catch(() => ({}))) as { op?: string; url?: unknown };
    check(body.op === 'download', 400, 'So‘rov noto‘g‘ri.');
    const a = await staffActor(req);
    const stored = typeof body.url === 'string' && body.url;
    const fresh = stored ? null : await freshBackup(a);
    const file = fresh || (await storedBackup(a, body.url as string));
    // qisman nusxa: qaysi manbalar o'qilmagani (rtdb, firestore, auth, files)
    const partial =
      fresh && !fresh.complete
        ? Object.entries(fresh.sources)
            .filter(([, v]) => v.status !== 'ok')
            .map(([k]) => k)
            .join(',')
        : '';
    return new NextResponse(streamOf(file.body), {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${file.name}"`,
        'Cache-Control': 'private, no-store',
        'X-Backup-Size': String(file.body.length),
        ...(partial ? { 'X-Backup-Partial': partial } : {}),
        ...(fresh && fresh.accounts !== null
          ? { 'X-Backup-Accounts': String(fresh.accounts) }
          : {}),
      },
    });
  } catch (e) {
    return failure(e, req);
  }
}
