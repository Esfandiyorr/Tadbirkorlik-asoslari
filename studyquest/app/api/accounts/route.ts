import { NextRequest } from 'next/server';
import { z } from 'zod';
import {
  assignStaff,
  changeGroup,
  changeRole,
  changeStatus,
  correctScore,
  createAccount,
  decideDeletion,
  deletionRequests,
  issueLink,
  listStudents,
  studentGrades,
} from '@/lib/server/unistay/accounts';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';
import {
  courseGroupList,
  decideGroupRequest,
  groupRequests,
  setCourseGroup,
} from '@/lib/server/unistay/course-groups';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 👥 Xodim uchun hisoblar. Har amalda ruxsat va qamrov serverda tekshiriladi (lib/unistay/permissions.ts):
   o'qituvchi — faqat o'ziga biriktirilgan guruh talabalari, admin — hammasi. Qamrovdan tashqaridagi talaba —
   404 «Topilmadi» (mavjudligi ham oshkor qilinmaydi). Xodim ikki bosqichli kirishni yoqmaguncha — 403 MFA_REQUIRED.
     GET ?group=        — talabalar ro'yxati;
     GET ?user=ID       — talabaning baholari va tuzatishlar tarixi;
     GET ?view=deletion — o'chirish so'rovlari (admin);
     GET ?view=groupRequests — guruhga qo'shilish so'rovlari (o'qituvchi — o'z guruhlari, admin — hammasi);
     GET ?view=courseGroups  — kursda tanlanadigan guruhlar (admin);
     POST { action }    — create | link | group | role | status | assign | score | deletion |
                          groupRequest (so'rovni tasdiqlash/rad etish) | courseGroup (admin). */

export const GET = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const q = req.nextUrl.searchParams;
  if (q.get('view') === 'deletion') return ok({ requests: await deletionRequests(a) });
  if (q.get('view') === 'groupRequests') return ok({ requests: await groupRequests(a) });
  if (q.get('view') === 'courseGroups') return ok({ groups: await courseGroupList(a) });
  const user = q.get('user');
  if (user) return ok(await studentGrades(a, user.slice(0, 140)));
  return ok(await listStudents(a, (q.get('group') || '').slice(0, 140)));
});

const id = z.string().min(1).max(140);
const reason = z.string().max(500);
const input = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    name: z.string().trim().min(2).max(120),
    login: z.string().trim().min(3).max(120),
    group: z.string().trim().max(140).default(''),
    role: z.string().max(20).default('student'),
  }),
  z.object({ action: z.literal('link'), userId: id }),
  z.object({ action: z.literal('group'), userId: id, group: z.string().max(140), reason }),
  z.object({ action: z.literal('role'), userId: id, role: z.string().max(20), reason }),
  z.object({
    action: z.literal('status'),
    userId: id,
    status: z.enum(['active', 'blocked']),
    reason,
  }),
  z.object({
    action: z.literal('assign'),
    userId: id,
    group: z.string().max(140),
    on: z.boolean(),
  }),
  z.object({
    action: z.literal('score'),
    userId: id,
    attemptId: id,
    score: z.number().int().min(0).max(100),
    reason,
  }),
  z.object({
    action: z.literal('groupRequest'),
    userId: id,
    group: z.string().min(1).max(140),
    approve: z.boolean(),
  }),
  z.object({ action: z.literal('courseGroup'), group: z.string().max(140), on: z.boolean() }),
  z.object({
    action: z.literal('deletion'),
    requestId: z.number().int().positive(),
    approve: z.boolean(),
    note: z.string().max(500).default(''),
  }),
]);

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 4_000);
  switch (p.action) {
    case 'create':
      return ok(await createAccount(a, p));
    case 'link':
      return ok(await issueLink(a, p.userId));
    case 'group':
      await changeGroup(a, p.userId, p.group, p.reason);
      break;
    case 'role':
      await changeRole(a, p.userId, p.role, p.reason);
      break;
    case 'status':
      await changeStatus(a, p.userId, p.status, p.reason);
      break;
    case 'assign':
      await assignStaff(a, p.userId, p.group, p.on);
      break;
    case 'score':
      await correctScore(a, p.userId, p.attemptId, p.score, p.reason);
      break;
    case 'deletion':
      await decideDeletion(a, p.requestId, p.approve, p.note);
      break;
    case 'groupRequest':
      await decideGroupRequest(a, p.userId, p.group, p.approve);
      break;
    case 'courseGroup':
      return ok(await setCourseGroup(a, p.group, p.on));
  }
  return ok();
});
