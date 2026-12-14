import { NextRequest, NextResponse } from 'next/server';
import { actor, check, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { cronAllowed, freshBackup, runBackup, storedBackup } from '@/lib/server/backup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/* 💾 Zaxira (lib/server/backup.ts).
   GET  — Vercel Cron har kuni chaqiradi (Authorization: Bearer <CRON_SECRET>).
   POST — administrator: { op: 'download' } hozirgi holat yoki { op: 'download', url } saqlangan zaxira.
   Javob oqim (stream) bilan bo'laklab yuboriladi: Vercel oddiy javobni 4,5 MB bilan cheklaydi, oqimni esa
   cheklamaydi — asl baza ochilganda rasmlar va PDF'lar bilan zaxira o'nlab MB bo'ladi. */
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

export async function GET(req: NextRequest) {
  try {
    check(cronAllowed(req.headers.get('authorization')), 401, 'Ruxsat yo‘q');
    return NextResponse.json(await runBackup(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const body = (await req.json().catch(() => ({}))) as { op?: string; url?: unknown };
    check(body.op === 'download', 400, 'So‘rov noto‘g‘ri.');
    const a = await actor(req, true);
    const file =
      typeof body.url === 'string' && body.url
        ? await storedBackup(a, body.url)
        : await freshBackup(a);
    return new NextResponse(streamOf(file.body), {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${file.name}"`,
        'Cache-Control': 'private, no-store',
        'X-Backup-Size': String(file.body.length),
        ...('rtdbMissing' in file && file.rtdbMissing ? { 'X-Backup-Partial': 'rtdb' } : {}),
        ...('accounts' in file && file.accounts !== null
          ? { 'X-Backup-Accounts': String(file.accounts) }
          : {}),
      },
    });
  } catch (e) {
    return failure(e);
  }
}
