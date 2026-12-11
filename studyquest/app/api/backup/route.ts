import { NextRequest, NextResponse } from 'next/server';
import { actor, check, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { cronAllowed, freshBackup, runBackup, storedBackup } from '@/lib/server/backup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/* 💾 Zaxira (lib/server/backup.ts).
   GET  — Vercel Cron har kuni chaqiradi (Authorization: Bearer <CRON_SECRET>).
   POST — administrator: { op: 'download' } hozirgi holat yoki { op: 'download', url } saqlangan zaxira. */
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
    return new NextResponse(new Uint8Array(file.body), {
      headers: {
        'Content-Type': 'application/gzip',
        'Content-Disposition': `attachment; filename="${file.name}"`,
        'Cache-Control': 'private, no-store',
        ...('rtdbMissing' in file && file.rtdbMissing ? { 'X-Backup-Partial': 'rtdb' } : {}),
      },
    });
  } catch (e) {
    return failure(e);
  }
}
