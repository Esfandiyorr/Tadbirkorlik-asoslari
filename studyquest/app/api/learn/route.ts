import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import { learnConfig, learnKilled, setLearnConfig } from '@/lib/server/learn-config';
import { askFeed } from '@/lib/server/lesson-questions';
import { resumeFeed, savePlace } from '@/lib/server/resume';
import { mistakesFeed } from '@/lib/server/mistakes';
import { homeMine } from '@/lib/server/home-facts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📚 08: dars bo'limlari uchun «Bugun» ma'lumoti va administrator sozlamasi (lib/server/learn-config.ts).
   GET   — {ask, resume, mistakes, mine}: javob kelgan savollar yoki javob kutayotganlar soni; oxirgi o'qilgan joy;
           «Xatolarim daftari» bo'yicha bugungi mashq taklifi; bosh sahifadagi ko'rsatkichlar (lib/home-facts.ts).
           Administratorga — {config} ham
   POST  — {op: 'place', lesson, slide}: dars ochiq turganda joriy slayd (lib/server/resume.ts);
           administrator: {part, mode, groups} — bo'limni yopadi, sinov guruhlariga yoki hammaga ochadi
   Bitta bo'lim xatosi boshqasini to'xtatmaydi: xato bo'lsa o'sha qism bo'sh qaytadi. */
const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };

export async function GET(req: NextRequest) {
  try {
    const a = await actor(req, true);
    // 12: «bo'lim yopiq» (null) va «o'qib bo'lmadi» farqlanadi — bosh sahifa va kabinet «Ma'lumot olinmadi» deydi
    const lost: string[] = [];
    const part = <T>(name: string, job: Promise<T>) =>
      job.catch(() => {
        lost.push(name);
        return null;
      });
    const [ask, resume, mistakes, mine, config] = await Promise.all([
      part('ask', askFeed(a)),
      part('resume', resumeFeed(a)),
      part('mistakes', mistakesFeed(a)),
      homeMine(a).catch(() => null),
      a.role === 'admin' ? learnConfig().catch(() => null) : Promise.resolve(null),
    ]);
    return NextResponse.json(
      {
        ask,
        resume,
        mistakes,
        mine,
        reports: !learnKilled('ask'),
        ...(lost.length ? { lost } : {}),
        ...(config ? { config } : {}),
      },
      { headers },
    );
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const body = await jsonBody(req, z.unknown(), 4_000);
    // joriy slayd tez-tez yuboriladi — tejamkor seans (faqat o'z yozuvi, rol kerak emas)
    if ((body as { op?: unknown } | null)?.op === 'place')
      return NextResponse.json(await savePlace(await actor(req, true), body), { headers });
    const a = await actor(req);
    return NextResponse.json({ config: await setLearnConfig(a, body) }, { headers });
  } catch (e) {
    return failure(e, req);
  }
}
