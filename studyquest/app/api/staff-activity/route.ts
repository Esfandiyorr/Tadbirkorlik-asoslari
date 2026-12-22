import { NextRequest, NextResponse } from 'next/server';
import { staffActor } from '@/lib/server/auth';
import { staffActivity } from '@/lib/server/staff-activity';
import { JOURNAL_KEPT } from '@/lib/server/admin/journal';
import { failure } from '@/lib/server/http';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(req: NextRequest) {
  try {
    return NextResponse.json(
      {
        rows: await staffActivity(
          await staffActor(req),
          req.nextUrl.searchParams.get('all') ? JOURNAL_KEPT : 50,
        ),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (e) {
    return failure(e, req);
  }
}
