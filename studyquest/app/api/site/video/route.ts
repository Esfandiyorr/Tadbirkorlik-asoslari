import { NextRequest, NextResponse } from 'next/server';
import { topicVideos, videoTopics } from '@/lib/server/videos';
import { actor, staff } from '@/lib/server/auth';
import {
  MAIN_COURSE,
  coursePaid,
  gatedCourse,
  requireCourse,
  requirePaidCourse,
} from '@/lib/server/course-access';
import { failure } from '@/lib/server/http';
import { standalone } from '@/lib/server/unistay/mode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 📺 Dars videosi: ochiq kurs uchun qisqa kesh; pullik/yopiq kurs uchun ruxsat va private, no-store. */
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get('t') || '';
  const topic = videoTopics().find((x) => x.id === t);
  const main = topic?.courseId === MAIN_COURSE;
  let paid = !!topic?.paid;
  try {
    // kurs pullik yoki bepulligini administrator o'zgartirgan bo'lishi mumkin
    if (topic) paid = await coursePaid(topic.courseId);
    // mustaqil rejimda bepul kurs videosi ham kurs ichidagi tanlovdan keyin
    const gated = !!topic && (await gatedCourse(topic.courseId));
    if (topic && (main || gated || topic.closed)) {
      const a = await actor(req, true);
      if (main) await requireCourse(a);
      if (topic.closed) staff(a);
      if (gated && !main) await requirePaidCourse(a, topic.courseId);
    }
    const videos = await topicVideos(t).catch(() => []);
    return NextResponse.json(
      { videos },
      {
        headers: {
          'Cache-Control':
            main || paid || topic?.closed || standalone()
              ? 'private, no-store'
              : 'public, max-age=0, s-maxage=30, stale-while-revalidate=300',
        },
      },
    );
  } catch (e) {
    const response = failure(e, req);
    response.headers.set('Cache-Control', 'private, no-store');
    return response;
  }
}
