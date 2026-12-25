import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { ApiError, check } from '../auth';
import { isOwnerIdentity, ownerUids } from '../admin-access';
import { demo, repository } from '../repository';
import { siteGet } from '../site-content';
import { standalone } from '../unistay/mode';
import { isStaffRole } from '../../unistay/permissions';
import { mfaReady, mfaRequiredMessage } from '../unistay/access';
import {
  DUTIES,
  sectionsFor,
  type Duty,
  type StaffPerson,
  type StaffView,
} from '../../admin/duties';
import { editRecord } from './records';
import { journal } from './journal';

/* 🧑‍💼 10: vakolatlar (lib/admin/duties.ts) — site/staffDuties/<kalit> = {uid, name, duties, at, by, v}.
   - Bosh administrator (sayt egasi) vakolat va administrator rolini beradi yoki oladi; oddiy administrator — yo'q.
   - Tekshiruv har so'rovda bazadan: vakolat olinsa, keyingi so'rovdayoq yopiladi (keshda saqlanmaydi).
   - Mustaqil rejimda vakolat faqat xodim roliga beriladi va ikki bosqichli kirish talab qilinadi. */
type DutyRow = { uid: string; name: string; duties: Duty[]; at: number; by: string; v: number };
export const dutyKey = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const clean = (d: unknown): Duty[] =>
  DUTIES.filter((x) => (Array.isArray(d) ? d : Object.values(d || {})).includes(x));

const roleDuty = (role: string): Duty[] =>
  role === 'executor' ? ['executor'] : role === 'moderator' ? ['moderator'] : [];

async function rows() {
  return (await siteGet<Record<string, DutyRow>>('staffDuties')) || {};
}
/** Foydalanuvchining amaldagi vakolatlari. Administratorga kerak emas — unga hammasi ochiq. */
export async function dutiesOf(a: Pick<Actor, 'id' | 'role'>): Promise<Duty[]> {
  if (a.role === 'admin') return [];
  if (standalone() && !isStaffRole(a.role)) return [];
  const row = await siteGet<DutyRow>('staffDuties/' + dutyKey(a.id));
  const own = row?.uid === a.id ? clean(row.duties) : [];
  return DUTIES.filter((d) => own.includes(d) || (standalone() && roleDuty(a.role).includes(d)));
}
export const dutyMessage = 'Bu bo‘limga ruxsat yo‘q.';
/** Administrator yoki sanab o'tilgan vakolatlardan bittasi bor xodim. Mustaqil rejimda ikki bosqichli kirish bilan. */
export async function requireDuty(a: Actor, ...need: Duty[]): Promise<Duty[]> {
  const own = await dutiesOf(a);
  check(a.role === 'admin' || need.some((d) => own.includes(d)), 403, dutyMessage);
  if (standalone() && !mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  return own;
}
export async function hasDuty(a: Actor, ...need: Duty[]) {
  if (standalone() && !mfaReady(a)) return false;
  return a.role === 'admin' || (await dutiesOf(a)).some((d) => need.includes(d));
}
/** «Bugungi ishlar» ochiladigan xodim: administrator, o'qituvchi yoki vakolatli foydalanuvchi. */
export async function staffScope(a: Actor) {
  const duties = await dutiesOf(a);
  const sections = sectionsFor(a.role, duties, standalone());
  check(sections.length, 403, dutyMessage);
  if (standalone() && !mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  return { duties, sections };
}

/* ---------- bosh administrator ---------- */
async function firstAdmin(): Promise<string> {
  const admins = (await (await repository()).find('users', 'role', 'admin')) as {
    id: string;
    createdAt?: number;
    blocked?: boolean;
  }[];
  return (
    admins
      .filter((u) => !u.blocked)
      .sort((x, y) => (x.createdAt || 0) - (y.createdAt || 0) || x.id.localeCompare(y.id))[0]?.id ||
    ''
  );
}
export async function isChief(a: Actor): Promise<boolean> {
  if (a.role !== 'admin') return false;
  if (a.owner) return true;
  if (standalone()) return ownerUids().includes(a.id) || (await firstAdmin()) === a.id;
  return demo() && a.id === 'demo-admin';
}
export const chiefMessage = 'Bu amalni faqat bosh administrator bajaradi.';
export async function requireChief(a: Actor) {
  check(await isChief(a), 403, chiefMessage);
}

/* ---------- xodimlar ro'yxati va vakolat berish ---------- */
const STAFF_BASE = ['admin', 'teacher'];
const STAFF_ALL = [...STAFF_BASE, 'mentor', 'executor', 'moderator'];
type UserRow = {
  id: string;
  uid?: string;
  email?: string;
  name?: string;
  role?: string;
  blocked?: boolean;
};

/** Vazifa biriktirish mumkin bo'lgan xodimlar (ism va vakolat). */
export async function staffPeople(): Promise<StaffPerson[]> {
  const repo = await repository();
  const [duty, ...found] = await Promise.all([
    rows(),
    ...(standalone() ? STAFF_ALL : STAFF_BASE).map((r) => repo.find('users', 'role', r)),
  ]);
  const chief = standalone() ? ownerUids()[0] || (await firstAdmin()) : demo() ? 'demo-admin' : '';
  const out = new Map<string, StaffPerson>();
  for (const u of found.flat() as UserRow[]) {
    if (u.blocked || !u.id) continue;
    const row = duty[dutyKey(u.id)];
    out.set(u.id, {
      id: u.id,
      name: String(u.name || 'Xodim').slice(0, 120),
      role: String(u.role),
      duties: row?.uid === u.id ? clean(row.duties) : [],
      // faqat ro'yxatdagi belgi uchun; huquq tekshiruvi — isChief (tasdiqlangan kirish bo'yicha)
      chief:
        u.id === chief ||
        (!chief &&
          u.role === 'admin' &&
          isOwnerIdentity({ uid: String(u.uid || ''), email: u.email, email_verified: true })),
      v: row?.uid === u.id ? row.v || 0 : 0,
    });
  }
  if (!standalone())
    for (const r of Object.values(duty))
      if (r?.uid && !out.has(r.uid) && clean(r.duties).length)
        out.set(r.uid, {
          id: r.uid,
          name: String(r.name || 'Xodim').slice(0, 120),
          role: 'student',
          duties: clean(r.duties),
          chief: false,
          v: r.v || 0,
        });
  const rank = (p: StaffPerson) =>
    p.chief ? 0 : p.role === 'admin' ? 1 : p.role === 'teacher' ? 2 : 3;
  return [...out.values()].sort((x, y) => rank(x) - rank(y) || x.name.localeCompare(y.name));
}
/** Shu xodim bo'limdagi ishni ola oladimi (biriktirishdan oldin serverda tekshiriladi). */
export async function assignee(id: string): Promise<StaffPerson> {
  const p = (await staffPeople()).find((x) => x.id === id);
  check(p, 404, 'Xodim topilmadi yoki unga vakolat berilmagan.');
  return p!;
}
export const personSections = (p: StaffPerson) =>
  sectionsFor(
    p.role,
    Array.from(new Set([...p.duties, ...(standalone() ? roleDuty(p.role) : [])])),
    standalone(),
  );

export async function staffView(a: Actor, q = ''): Promise<StaffView & { found?: StaffPerson[] }> {
  check(a.role === 'admin', 403, dutyMessage);
  const people = await staffPeople();
  if (a.owner && !people.some((p) => p.chief)) {
    const me = people.find((p) => p.id === a.id);
    if (me) me.chief = true;
    else people.unshift({ id: a.id, name: a.name, role: 'admin', duties: [], chief: true, v: 0 });
  }
  const view = { chief: await isChief(a), people, me: a.id };
  const term = q.trim().toLowerCase();
  if (term.length < 2 || standalone()) return view;
  // qidiruv — faqat bosh administrator bosganda: vakolatni oddiy hisobga ham berish mumkin
  await requireChief(a);
  const known = new Set(people.map((p) => p.id));
  const found = ((await (await repository()).list('users')) as UserRow[])
    .filter((u) => u.id && !u.blocked && !known.has(u.id))
    .filter((u) => (u.name || '').toLowerCase().includes(term) || u.id.toLowerCase() === term)
    .slice(0, 20)
    .map((u) => ({
      id: u.id,
      name: String(u.name || 'Foydalanuvchi').slice(0, 120),
      role: u.role || 'student',
      duties: [],
      chief: false,
      v: 0,
    }));
  return { ...view, found };
}

const input = z
  .object({
    op: z.literal('duties'),
    uid: z.string().min(1).max(160),
    duties: z.array(z.enum(DUTIES)).max(DUTIES.length),
    v: z.number().int().min(0),
  })
  .strict();
export async function staffAct(a: Actor, raw: unknown, now = Date.now()) {
  check(a.role === 'admin', 403, dutyMessage);
  await requireChief(a);
  const p = input.parse(raw);
  const u = (await (await repository()).get('users', p.uid)) as UserRow | null;
  check(u && !u.blocked, 404, 'Hisob topilmadi.');
  check(
    u!.role !== 'admin',
    409,
    'Administratorga hamma bo‘lim ochiq — alohida vakolat kerak emas.',
  );
  check(
    !standalone() || isStaffRole(String(u!.role)),
    409,
    'Avval hisobga xodim rolini bering: vakolat faqat ikki bosqichli kirish yoqilgan xodimga beriladi.',
  );
  const duties = clean(p.duties);
  const before = clean((await siteGet<DutyRow>('staffDuties/' + dutyKey(p.uid)))?.duties);
  await editRecord<DutyRow>('staffDuties/' + dutyKey(p.uid), p.v, (cur) => ({
    uid: p.uid,
    name: String(u!.name || cur?.name || 'Xodim').slice(0, 120),
    duties,
    at: now,
    by: a.id,
    v: 0,
  }));
  await journal(a, 'roles', 'duties', p.uid, [
    ...duties.filter((d) => !before.includes(d)).map((d) => '+' + d),
    ...before.filter((d) => !duties.includes(d)).map((d) => '-' + d),
  ]);
  return staffView(a);
}
/** 🎓 Ijrochi yoki moderator o'qituvchi bo'lganda (ariza tasdig'i): roldan kelgan vakolati alohida vakolat bo'lib
    qoladi. Bor bo'lsa hech narsa o'zgarmaydi. Kim qila olishini chaqiruvchi tekshiradi. */
export async function grantDuty(a: Actor, uid: string, duty: Duty, now = Date.now()) {
  const u = (await (await repository()).get('users', uid)) as UserRow | null;
  let added = false;
  await editRecord<DutyRow>('staffDuties/' + dutyKey(uid), undefined, (cur) => {
    const own = cur?.uid === uid ? clean(cur.duties) : [];
    added = !own.includes(duty);
    return {
      uid,
      name: String(u?.name || cur?.name || 'Xodim').slice(0, 120),
      duties: DUTIES.filter((d) => d === duty || own.includes(d)),
      at: now,
      by: a.id,
      v: 0,
    };
  });
  if (added) await journal(a, 'roles', 'duties', uid, ['+' + duty]);
}
/** Hisob o'chirilganda vakolat ham o'chadi. */
export const forgetDuties = (key: string) => ({ ['staffDuties/' + key]: null });
