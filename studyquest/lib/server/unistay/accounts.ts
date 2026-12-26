import 'server-only';
import crypto from 'node:crypto';
import type { Actor } from '../../types';
import { ROLES, isStaffRole } from '../../unistay/permissions';
import { ApiError, check } from '../auth';
import { notFound, permit, reachableLearners, requireUser, staffGroups } from './access';
import { createLink } from './account-links';
import { audit } from './audit';
import { groupAssigned } from './course-groups';
import { query, transaction } from './db';
import { fileStore } from './files';
import { mailEnabled } from './mail';
import { mfaStatus } from './mfa';
import { revokeUserSessions } from './sessions';
import { conflict } from './mode';
import { requireChief } from '../admin/duties';
import { forgetGrantUser } from '../grants';
import { forgetPassportUser } from '../passport';

/* 👤 Hisoblar: foydalanuvchining o'z hisobi (ko'rinish, e-pochta, o'chirish so'rovi) va xodim amallari
   (talaba yaratish, kirish havolasi, guruh, rol, holat, baho tuzatish, o'chirish so'rovini hal qilish).
   Har tuzatish corrections jadvaliga sabab va mas'ul bilan yoziladi (o'zgartirib bo'lmaydi). Qamrov — access.ts. */

const DELETED_NAME = 'O‘chirilgan foydalanuvchi';

/* ---------- o'z hisobi ---------- */

export async function myAccount(a: Actor) {
  const [u] = await query<{
    display_name: string;
    login: string | null;
    role: string;
    group_id: string | null;
    email: string | null;
    email_verified_at: Date | null;
    visible: boolean;
  }>(
    `select display_name, login, role, group_id, email, email_verified_at,
            coalesce((data->>'leaderboardVisible')::boolean, true) as visible
       from users where id = $1`,
    [a.id],
  );
  check(u, 404, 'Topilmadi.');
  const [deletion] = await query<{ requested_at: Date }>(
    `select requested_at from deletion_requests where user_id = $1 and status = 'open'`,
    [a.id],
  );
  return {
    name: u!.display_name,
    login: u!.login,
    role: u!.role,
    group: u!.group_id,
    email: u!.email,
    emailVerified: !!u!.email_verified_at,
    rankingVisible: u!.visible,
    deletionRequestedAt: deletion ? new Date(deletion.requested_at).getTime() : null,
    mfa: await mfaStatus(a.id),
    mfaRequired: isStaffRole(a.role),
    mailEnabled: mailEnabled(),
  };
}

export async function setRankingVisible(a: Actor, visible: boolean) {
  await query(
    `update users set data = jsonb_set(data, '{leaderboardVisible}', to_jsonb($2::boolean)), updated_at = now()
      where id = $1`,
    [a.id, visible],
  );
  await audit('account.ranking_visibility', a.id, null, { visible });
}

/** Yangi e-pochta: tasdiqlash havolasi yuboriladi; manzil faqat tasdiqlangach hisobga yoziladi. */
export async function emailLink(a: Actor, email: string) {
  const clean = email.trim().toLowerCase();
  check(
    /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean) && clean.length <= 200,
    400,
    'E-pochta noto‘g‘ri.',
  );
  const taken = await query('select 1 from users where email = $1 and id <> $2', [clean, a.id]);
  check(!taken.length, 409, 'Bu e-pochta boshqa hisobga biriktirilgan.');
  return { email: clean, link: await createLink('email', a.id, { email: clean }) };
}

export async function removeEmail(a: Actor) {
  await query(
    'update users set email = null, email_verified_at = null, updated_at = now() where id = $1',
    [a.id],
  );
  await audit('account.email_removed', a.id);
}

export async function requestDeletion(a: Actor) {
  permit(a, 'deletion', 'create');
  await query(
    `insert into deletion_requests (user_id) values ($1)
       on conflict (user_id) where status = 'open' do nothing`,
    [a.id],
  );
  await audit('account.deletion_requested', a.id);
}

export async function cancelDeletion(a: Actor) {
  permit(a, 'deletion', 'delete');
  await query(
    `update deletion_requests set status = 'cancelled', decided_at = now(), decided_by = $1
      where user_id = $1 and status = 'open'`,
    [a.id],
  );
  await audit('account.deletion_cancelled', a.id);
}

/* ---------- xodim amallari ---------- */

export async function listStudents(a: Actor, group = '') {
  const rows = await reachableLearners(a, group);
  const extra = rows.length
    ? await query<{ id: string; has_password: boolean; email_ok: boolean }>(
        `select id, password_hash is not null as has_password, email_verified_at is not null as email_ok
           from users where id = any($1::text[])`,
        [rows.map((r) => r.id)],
      )
    : [];
  const flags = new Map(extra.map((x) => [x.id, x]));
  const groups =
    permit(a, 'groups', 'read') === 'all'
      ? (await query<{ id: string }>('select id from groups order by id')).map((g) => g.id)
      : await staffGroups(a.id);
  return {
    groups,
    students: rows.map((r) => ({
      id: r.id,
      name: r.display_name,
      login: r.login,
      group: r.group_id,
      status: r.status,
      hasPassword: !!flags.get(r.id)?.has_password,
      emailVerified: !!flags.get(r.id)?.email_ok,
    })),
  };
}

/** Talabaning baholari: faqat qamrovdagi xodimga; har ko'rish auditga yoziladi. */
export async function studentGrades(a: Actor, userId: string) {
  const u = await requireUser(a, userId, 'grades', 'read');
  const [attempts, progress, points, corrections] = await Promise.all([
    query<{
      id: string;
      quiz_id: string;
      score: number | null;
      passed: boolean | null;
      submitted_at: Date | null;
    }>(
      `select id, quiz_id, score, passed, submitted_at from attempts
        where user_id = $1 and submitted_at is not null order by submitted_at desc limit 200`,
      [userId],
    ),
    query<{ lesson_id: string; completed: boolean; updated_at: Date }>(
      'select lesson_id, completed, updated_at from progress where user_id = $1 order by updated_at desc limit 500',
      [userId],
    ),
    query<{ total: string | null }>(
      'select sum(points) as total from point_events where user_id = $1',
      [userId],
    ),
    query<{
      field: string;
      target: string;
      old_value: unknown;
      new_value: unknown;
      reason: string;
      at: Date;
    }>(
      `select field, target, old_value, new_value, reason, at from corrections
        where user_id = $1 order by at desc limit 100`,
      [userId],
    ),
  ]);
  await audit('grades.read', a.id, userId);
  return {
    student: { id: u.id, name: u.display_name, group: u.group_id },
    attempts: attempts.map((x) => ({
      id: x.id,
      quizId: x.quiz_id,
      score: x.score,
      passed: x.passed,
      submittedAt: x.submitted_at ? new Date(x.submitted_at).getTime() : null,
    })),
    progress: progress.map((x) => ({
      lessonId: x.lesson_id,
      completed: x.completed,
      updatedAt: new Date(x.updated_at).getTime(),
    })),
    points: Number(points[0]?.total || 0),
    corrections: corrections.map((x) => ({
      field: x.field,
      target: x.target,
      old: x.old_value,
      new: x.new_value,
      reason: x.reason,
      at: new Date(x.at).getTime(),
    })),
  };
}

export function userRecord(input: {
  id: string;
  name: string;
  role: string;
  group: string;
  now?: number;
}) {
  const learnerType = input.role === 'student' && input.group ? 'university' : 'independent';
  return {
    id: input.id,
    name: input.name,
    role: input.role,
    classId: learnerType === 'university' ? input.group : '',
    learnerType,
    xp: 0,
    streak: 0,
    leaderboardVisible: true,
    createdAt: input.now ?? Date.now(),
  };
}

/** Yangi hisob + bir martalik taklif havolasi. O'qituvchi — faqat o'z guruhiga talaba. */
export async function createAccount(
  a: Actor,
  p: { name: string; login: string; group: string; role: string },
) {
  const scope = permit(a, 'students', 'create');
  const role = scope === 'all' ? p.role : 'student';
  check(ROLES.includes(role as (typeof ROLES)[number]) && role !== 'guest', 400, 'Rol noto‘g‘ri.');
  const group = p.group.trim();
  if (scope !== 'all') check(group && (await staffGroups(a.id)).includes(group), 404, 'Topilmadi.');
  const login = p.login.trim().toLowerCase();
  check(
    /^[a-z0-9._@-]{3,120}$/.test(login),
    400,
    'Login: 3–120 belgi (lotin harf, raqam, . _ - @).',
  );
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const rec = userRecord({ id, name: p.name.trim(), role, group });
  await transaction(async (c) => {
    if (group)
      await c.query(
        `insert into groups (id, title, data) values ($1, $1, jsonb_build_object('id', $1::text, 'title', $1::text))
           on conflict (id) do nothing`,
        [group],
      );
    await c.query(
      `insert into users (id, login, display_name, role, group_id, learner_type, data)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [id, login, rec.name, role, rec.classId || null, rec.learnerType, JSON.stringify(rec)],
    );
    if (rec.classId) await groupAssigned(c, id, rec.classId);
  }).catch((e) => {
    if (conflict(e)) throw new ApiError(409, 'Bu login band. Boshqasini tanlang.');
    throw e;
  });
  await audit('account.created', a.id, id, { role });
  const link = await createLink('invite', id, { by: a.id });
  return { id, link };
}

/** Kirish havolasi: paroli yo'q hisobga — taklif, bor bo'lsa — tiklash (24 soat). */
export async function issueLink(a: Actor, userId: string) {
  await requireUser(a, userId, 'invites', 'create');
  const [u] = await query<{ has: boolean }>(
    'select password_hash is not null as has from users where id = $1',
    [userId],
  );
  return createLink(u?.has ? 'reset' : 'invite', userId, { by: a.id });
}

async function correction(
  c: { query: (q: string, v: unknown[]) => Promise<unknown> },
  x: {
    userId: string;
    field: string;
    target?: string;
    old: unknown;
    next: unknown;
    reason: string;
    actor: string;
  },
) {
  await c.query(
    `insert into corrections (user_id, field, target, old_value, new_value, reason, actor_id)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [
      x.userId,
      x.field,
      x.target || '',
      JSON.stringify(x.old ?? null),
      JSON.stringify(x.next ?? null),
      x.reason.trim(),
      x.actor,
    ],
  );
}
const checkReason = (reason: string) =>
  check(reason.trim().length >= 5, 400, 'Sababni yozing (kamida 5 belgi).');

export async function changeGroup(a: Actor, userId: string, group: string, reason: string) {
  checkReason(reason);
  const u = await requireUser(a, userId, 'students', 'update');
  const next = group.trim() || null;
  await transaction(async (c) => {
    if (next)
      await c.query(
        `insert into groups (id, title, data) values ($1, $1, jsonb_build_object('id', $1::text, 'title', $1::text))
           on conflict (id) do nothing`,
        [next],
      );
    await c.query(
      `update users set group_id = $2, learner_type = $3,
              data = data || jsonb_build_object('classId', coalesce($2, ''), 'learnerType', $3::text),
              updated_at = now()
        where id = $1`,
      [userId, next, next && u.role === 'student' ? 'university' : 'independent'],
    );
    // guruhdan chiqarilgan o'quvchi kurslarida o'z natijasi bilan guruhsiz davom etadi (course-groups.ts)
    if (u.role === 'student') await groupAssigned(c, userId, next, !!u.group_id);
    await correction(c, { userId, field: 'group', old: u.group_id, next, reason, actor: a.id });
  });
  await audit('account.group_changed', a.id, userId);
}

export async function changeRole(a: Actor, userId: string, role: string, reason: string) {
  checkReason(reason);
  permit(a, 'roles', 'update');
  check(userId !== a.id, 400, 'O‘z rolingizni o‘zgartirib bo‘lmaydi.');
  check(ROLES.includes(role as (typeof ROLES)[number]) && role !== 'guest', 400, 'Rol noto‘g‘ri.');
  const [u] = await query<{ role: string }>(
    `select role from users where id = $1 and status <> 'deleted'`,
    [userId],
  );
  if (!u) throw notFound();
  // administratorni tayinlash yoki tushirish — faqat bosh administrator
  if (role === 'admin' || u.role === 'admin') await requireChief(a);
  await transaction(async (c) => {
    await c.query(
      `update users set role = $2, data = data || jsonb_build_object('role', $2::text), updated_at = now()
        where id = $1`,
      [userId, role],
    );
    if (!isStaffRole(role)) await c.query('delete from group_staff where user_id = $1', [userId]);
    await correction(c, { userId, field: 'role', old: u.role, next: role, reason, actor: a.id });
  });
  await audit('account.role_changed', a.id, userId, { role });
}

export async function changeStatus(
  a: Actor,
  userId: string,
  status: 'active' | 'blocked',
  reason: string,
) {
  checkReason(reason);
  const u = await requireUser(a, userId, 'students', 'update');
  check(userId !== a.id, 400, 'O‘z hisobingizni bloklab bo‘lmaydi.');
  await transaction(async (c) => {
    await c.query(
      `update users set status = $2, data = data || jsonb_build_object('blocked', $3::boolean), updated_at = now()
        where id = $1`,
      [userId, status, status === 'blocked'],
    );
    await correction(c, {
      userId,
      field: 'status',
      old: u.status,
      next: status,
      reason,
      actor: a.id,
    });
  });
  if (status === 'blocked') await revokeUserSessions(userId, a.id);
  await audit('account.status_changed', a.id, userId, { status });
}

/** Xodimni guruhga biriktirish yoki olib tashlash (faqat admin). Ruxsat keyingi so'rovdan kuchga kiradi. */
export async function assignStaff(a: Actor, staffId: string, group: string, on: boolean) {
  permit(a, 'groups', 'update');
  const [u] = await query<{ role: string }>(
    `select role from users where id = $1 and status = 'active'`,
    [staffId],
  );
  if (!u) throw notFound();
  check(isStaffRole(u.role), 400, 'Guruhga faqat xodim biriktiriladi.');
  const g = group.trim();
  check(g.length >= 1 && g.length <= 140, 400, 'Guruh noto‘g‘ri.');
  if (on)
    await query(
      `insert into group_staff (group_id, user_id, created_by) values ($1, $2, $3)
         on conflict do nothing`,
      [g, staffId, a.id],
    );
  else await query('delete from group_staff where group_id = $1 and user_id = $2', [g, staffId]);
  await audit(on ? 'groups.staff_assigned' : 'groups.staff_removed', a.id, staffId);
}

/** Test natijasini tuzatish: faqat qamrovdagi talaba, sabab bilan; «o'tdi» belgisi test chegarasidan hisoblanadi. */
export async function correctScore(
  a: Actor,
  userId: string,
  attemptId: string,
  score: number,
  reason: string,
) {
  checkReason(reason);
  check(Number.isInteger(score) && score >= 0 && score <= 100, 400, 'Ball 0–100 bo‘lsin.');
  await requireUser(a, userId, 'grades', 'update');
  await transaction(async (c) => {
    const { rows } = await c.query<{
      quiz_id: string;
      score: number | null;
      passed: boolean | null;
    }>(
      `select quiz_id, score, passed from attempts
        where id = $1 and user_id = $2 and submitted_at is not null for update`,
      [attemptId, userId],
    );
    if (!rows.length) throw notFound();
    const quiz = await c.query<{ pass: string | null }>(
      `select data->>'passScore' as pass from documents where collection = 'quizzes' and id = $1`,
      [rows[0].quiz_id],
    );
    const passed = score >= Number(quiz.rows[0]?.pass ?? 60);
    await c.query(
      `update attempts set score = $2, passed = $3,
              data = data || jsonb_build_object('score', $2::int, 'passed', $3::boolean, 'corrected', true)
        where id = $1`,
      [attemptId, score, passed],
    );
    await correction(c, {
      userId,
      field: 'score',
      target: attemptId,
      old: { score: rows[0].score, passed: rows[0].passed },
      next: { score, passed },
      reason,
      actor: a.id,
    });
  });
  await audit('grades.corrected', a.id, userId);
}

/* ---------- hisobni o'chirish ---------- */

export async function deletionRequests(a: Actor) {
  permit(a, 'deletion', 'update');
  const rows = await query<{
    id: string;
    user_id: string;
    display_name: string;
    requested_at: Date;
  }>(
    `select d.id, d.user_id, u.display_name, d.requested_at
       from deletion_requests d join users u on u.id = d.user_id
      where d.status = 'open' order by d.requested_at limit 200`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    userId: r.user_id,
    name: r.display_name,
    requestedAt: new Date(r.requested_at).getTime(),
  }));
}

/** Tasdiqlansa: ism, login, e-pochta, parol, fayllar, seanslar va kirish usullari o'chadi; baholar ismsiz qoladi. */
export async function decideDeletion(a: Actor, requestId: number, approve: boolean, note = '') {
  permit(a, 'deletion', 'update');
  const [r] = await query<{ user_id: string }>(
    `select user_id from deletion_requests where id = $1 and status = 'open'`,
    [requestId],
  );
  if (!r) throw notFound();
  check(r.user_id !== a.id, 400, 'O‘z so‘rovingizni boshqa administrator hal qiladi.');
  if (!approve) {
    await query(
      `update deletion_requests set status = 'rejected', decided_at = now(), decided_by = $2, note = $3
        where id = $1`,
      [requestId, a.id, note.slice(0, 500) || null],
    );
    await audit('account.deletion_rejected', a.id, r.user_id);
    return;
  }
  await anonymize(r.user_id);
  await query(
    `update deletion_requests set status = 'done', decided_at = now(), decided_by = $2 where id = $1`,
    [requestId, a.id],
  );
  await audit('account.deleted', a.id, r.user_id);
}

export async function anonymize(userId: string) {
  const files = await query<{ id: string }>(
    'select id from files where owner_id = $1 and deleted_at is null',
    [userId],
  );
  for (const f of files) await fileStore().remove(f.id);
  await transaction(async (c) => {
    const { rowCount } = await c.query('select 1 from users where id = $1 for update', [userId]);
    if (!rowCount) throw new ApiError(404, 'Topilmadi.');
    await c.query(
      `update users set display_name = $2, login = null, email = null, email_verified_at = null,
              password_hash = null, password_changed_at = null, status = 'deleted',
              data = jsonb_build_object('id', id, 'name', $2::text, 'role', role, 'classId', coalesce(group_id, ''),
                                        'learnerType', learner_type, 'deleted', true, 'blocked', true,
                                        'leaderboardVisible', false),
              updated_at = now()
        where id = $1`,
      [userId, DELETED_NAME],
    );
    await c.query('delete from sessions where user_id = $1', [userId]);
    await c.query('delete from auth_tokens where user_id = $1', [userId]);
    await c.query('delete from user_mfa where user_id = $1', [userId]);
    await c.query('delete from mfa_recovery_codes where user_id = $1', [userId]);
    await c.query('delete from external_identities where user_id = $1', [userId]);
    await c.query('delete from group_staff where user_id = $1', [userId]);
    await c.query('delete from course_members where user_id = $1', [userId]);
    await c.query('delete from group_requests where user_id = $1', [userId]);
    // 🏟 Arena: o'z blankalari (kutubxonadagisi ham) va o'yinlaridagi ismi; rasmlari yuqorida o'chirildi
    await c.query('delete from arena_sets where owner_id = $1', [userId]);
    await c.query(
      `update arena_rooms set data = jsonb_set(data, '{ownerName}', '""') where owner_id = $1`,
      [userId],
    );
    // 💳 pul yozuvlari hisob uchun qoladi, lekin ichida ism, izoh va operatsiya raqami qolmaydi
    await c.query('delete from finance_admins where user_id = $1', [userId]);
    await c.query('delete from notices where user_id = $1', [userId]);
    // 🌍 grantlar: moslashtirish ma'lumoti, saqlanganlari va ariza qoralamalari
    await forgetGrantUser(c, userId);
    // 🪪 pasport: o'zi yozganlari, CV qoralamalari va havolasi (hujjatlari yuqorida o'chdi)
    await forgetPassportUser(c, userId);
    await c.query(
      `update pay_claims set payer = '', op_no = '', thread = '[]'::jsonb, receipt = null where user_id = $1`,
      [userId],
    );
    // 🛟 ochiq murojaati yopiladi (bahsdagi summa bo'shaydi), matni va dalillari o'chadi
    await c.query(
      `update purchases p set asked = p.asked - k.amount from order_cases k
        where k.purchase_id = p.id and k.user_id = $1 and k.state <> 'closed'`,
      [userId],
    );
    await c.query(
      `update order_cases set body = 'o‘chirilgan', thread = '[]'::jsonb, files = '[]'::jsonb, state = 'closed',
              waits = '', outcome = coalesce(outcome, 'withdrawn'), decided_at = coalesce(decided_at, now()),
              decided_by = coalesce(decided_by, user_id), v = v + 1 where user_id = $1`,
      [userId],
    );
    // 🎓 o'qituvchilik arizasi: matni, yozishmasi va hujjatlar ro'yxati o'chadi (fayllar yuqorida o'chirilgan)
    await c.query(
      `update teacher_applications
          set data = '{}'::jsonb, files = '[]'::jsonb, thread = '[]'::jsonb, docs_until = null, v = v + 1,
              answer = case when state = 'rejected' then 'o‘chirilgan' else '' end,
              state = case when state in ('draft', 'sent', 'question') then 'withdrawn' else state end
        where user_id = $1`,
      [userId],
    );
    // 💸 pul o'tkaziladigan hisob o'chadi, ochiq yechish so'rovi bekor bo'ladi
    await c.query('delete from payee_accounts where user_id = $1', [userId]);
    await c.query(
      `update payouts set hint = '', sealed = '',
              state = case when state = 'asked' then 'cancelled' else state end,
              decided_at = coalesce(decided_at, now()), decided_by = coalesce(decided_by, user_id), v = v + 1
        where user_id = $1`,
      [userId],
    );
  });
}
