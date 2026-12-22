import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { actor, sameOrigin, staffActor } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody, noStore } from '@/lib/server/unistay/route';
import { requireModule } from '@/lib/server/admin/gate';
import { tasksAct, tasksView } from '@/lib/server/admin/tasks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* ✅ «Bugungi ishlar» (lib/server/admin/tasks.ts). Har bir xodim faqat o'z bo'limlaridagi ishlarni oladi.
   GET        — ishlar, olinmagan bo'limlar, biriktirish mumkin bo'lgan xodimlar
   POST JSON  — {op: 'add' | 'edit' | 'assign' | 'done' | 'reopen' | 'later' | 'remove', …}; javob — yangi ro'yxat */
export async function GET(req: NextRequest) {
  try {
    requireModule('admin-tasks');
    return NextResponse.json(await tasksView(await staffActor(req)), { headers: noStore });
  } catch (e) {
    return failure(e, req);
  }
}
export async function POST(req: NextRequest) {
  try {
    requireModule('admin-tasks');
    sameOrigin(req);
    const a = await actor(req);
    return NextResponse.json(await tasksAct(a, await jsonBody(req, z.unknown(), 20_000)), {
      headers: noStore,
    });
  } catch (e) {
    return failure(e, req);
  }
}
