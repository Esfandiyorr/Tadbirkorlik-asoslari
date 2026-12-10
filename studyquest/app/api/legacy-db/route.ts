import { NextRequest, NextResponse } from 'next/server';
import { legacyStudents } from '@/lib/server/legacy-students';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🔐 Eski sahifalar uchun talabalar ro'yxati (lib/server/legacy-students.ts). Bazada `students` endi hammaga ochiq
   o'qilmaydi; bu yerdan faqat ma'lum maydonlar (email, PIN izi va obunalarsiz) beriladi.
   GET ?p=students | students/<id> | students/<id>/<maydon>… [&shallow=1] */
export async function GET(req: NextRequest) {
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    const q = req.nextUrl.searchParams;
    const r = await legacyStudents(q.get('p') || '', q.get('shallow') === '1');
    return NextResponse.json(r.body, { status: r.status, headers });
  } catch {
    // baza ulanmagan (demo yoki to'xtatilgan) — eski sahifa «server ulanmagan» holatiga o'tadi
    return NextResponse.json({ error: 'Database unavailable' }, { status: 503, headers });
  }
}
