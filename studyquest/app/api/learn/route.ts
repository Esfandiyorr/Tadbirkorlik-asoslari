import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { learnConfig, setLearnConfig } from '@/lib/server/learn-config';
import { askFeed } from '@/lib/server/lesson-questions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📚 08: dars bo'limlari uchun «Bugun» ma'lumoti va administrator sozlamasi (lib/server/learn-config.ts).
   GET   — {ask} (javob kelgan savollar yoki javob kutayotganlar soni); administratorga — {config} ham
   POST  — administrator: {part, mode, groups} — bo'limni yopadi, sinov guruhlariga yoki hammaga ochadi
   Bitta bo'lim xatosi boshqasini to'xtatmaydi: xato bo'lsa o'sha qism bo'sh qaytadi. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };

export async function GET(req: NextRequest) {
  try {
    const a = await actor(req, true);
    const [ask, config] = await Promise.all([
      askFeed(a).catch(() => null),
      a.role === 'admin' ? learnConfig().catch(() => null) : Promise.resolve(null),
    ]);
    return NextResponse.json({ ask, ...(config ? { config } : {}) }, { headers });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const a = await actor(req);
    const body = await jsonBody(req, z.unknown(), 4_000);
    return NextResponse.json({ config: await setLearnConfig(a, body) }, { headers });
  } catch (e) {
    return failure(e);
  }
}
