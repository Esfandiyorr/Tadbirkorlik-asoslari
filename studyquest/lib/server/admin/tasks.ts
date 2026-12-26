import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../../types';
import { ApiError, check } from '../auth';
import { repository } from '../repository';
import { siteGet, siteUpdate } from '../site-content';
import { AccountHelp } from '../account-help';
import { appAdmin } from '../app-store';
import { courseAccessAdmin, courseCatalog } from '../course-access';
import { askAct, askInbox, unanswered } from '../lesson-questions';
import { libraryWork } from '../library';
import { paymentReview } from '../payment-review';
import { sendPush } from '../push';
import { adminServices, servicesAdmin, workView } from '../services';
import { supportList } from '../support';
import { topicAccessList } from '../topic-access';
import { STAGE_LABEL, isActive, isProduct, type WorkOrder } from '../../services';
import { LIBRARY_FLAGS } from '../../library';
import { REPORT_LABEL } from '../../lesson-questions';
import { SECTIONS, roleTitle, type Duty, type Section } from '../../admin/duties';
import {
  LATE_MS,
  dateDue,
  dayEnd,
  dayStart,
  type Task,
  type TasksView,
  type TaskPerson,
} from '../../admin/tasks';
import { STATE_TITLE } from '../../admin/system';
import { personSections, staffPeople, staffScope } from './duties';
import { moduleOff } from './gate';
import { financeOn, referralOn } from '../commerce/on';
import { financeWork } from '../commerce/work';
import { caseWork } from '../commerce/cases';
import { referralWork } from '../commerce/referral';
import { careOn } from '../commerce/works';
import { earningsOn, payoutWork } from '../commerce/earnings';
import { madeOn } from '../unistay/course-made';
import { courseWork } from '../unistay/teacher-courses';
import { applyOn, applyWork } from '../teacher-apply';
import { grantWork, grantsOn } from '../grants';
import { passportOn, passportWork } from '../passport';
import { systemWork } from './system';
import { journal } from './journal';
import { editRecord } from './records';

/* ✅ 10: «Bugungi ishlar». Ishlar alohida nusxalanmaydi — har safar asl bo'limdan (savol, buyurtma, to'lov, so'rov…)
   o'qiladi, shuning uchun ro'yxat doim haqiqiy holatni ko'rsatadi va bitta hodisa bitta ish bo'ladi (kalit bo'yicha).
   Xodim qo'shgani (biriktirish, keyinga rejalashtirish, «Bajarildi») va qo'lda yaratilgan ishlar —
   site/adminTasks/<kalit xeshi>. «Bajarildi» hodisa vaqti bilan yoziladi: yangi xabar kelsa ish qayta ochiladi.
   Har bir xodim faqat o'z bo'limlarini oladi (lib/admin/duties.ts); bitta manba yiqilsa qolganlari ko'rinadi. */
type Row = {
  /** ish kaliti */
  k: string;
  sec: Section;
  who?: string;
  whoName?: string;
  snooze?: number;
  due?: number;
  doneAt?: number;
  doneBy?: string;
  /** «Bajarildi» bosilganda hodisa vaqti */
  stamp?: number;
  /** bajarilgan avtomatik ishning nomi (manbada yo'qolgach ham ro'yxatda tursin) */
  t?: string;
  man?: { t: string; x?: string; href?: string; urgent?: boolean; by: string; at: number };
  upd: number;
  v: number;
};
const ROOT = 'adminTasks';
const KEPT = 30 * 86400_000;
const RECENT = 7 * 86400_000;
const rowId = (key: string) =>
  key.startsWith('m:') ? key.slice(2) : createHash('sha256').update(key).digest('hex').slice(0, 24);
const pathOf = (key: string) => ROOT + '/' + rowId(key);

type Draft = Omit<Task, 'v'>;
type Ctx = { a: Actor; duties: Duty[]; sections: Section[]; now: number };
const late = (at: number, now: number) =>
  now - at > LATE_MS
    ? `${Math.floor((now - at) / 86400_000)} kundan beri javob kutmoqda`
    : undefined;
const who = (name?: string, group?: string) =>
  [name, group && `(${group})`].filter(Boolean).join(' ').slice(0, 120);

/* ---------- manbalar ---------- */
async function questions({ a, now }: Ctx): Promise<Draft[]> {
  return (await askInbox(a)).flatMap((i): Draft[] => {
    const open = unanswered(i);
    if (!open && now - i.upd > RECENT) return [];
    const section: Section = i.kind ? 'reports' : 'questions';
    return [
      {
        key: 'q:' + i.ref,
        section,
        title: i.kind
          ? [...new Set([REPORT_LABEL[i.kind], i.lessonTitle])].join(': ')
          : `${i.topic}-mavzu bo‘yicha savol`,
        detail: [who(i.name, i.group), i.kind ? '' : i.lessonTitle].filter(Boolean).join(' · '),
        at: i.upd,
        ...(i.to ? { who: i.to, whoName: i.toName } : {}),
        status: open
          ? i.reopened
            ? 'Qayta ochilgan'
            : 'Javob kutmoqda'
          : i.status === 'closed'
            ? 'Yopilgan'
            : 'Javob berilgan',
        next: 'reply',
        href: '#savollar/' + i.ref,
        assignable: true,
        ...(open ? { tag: 'unanswered' as const, urgent: late(i.upd, now) } : { doneAt: i.upd }),
      },
    ];
  });
}
async function messages({ a, now }: Ctx): Promise<Draft[]> {
  return ((await supportList(a, true, undefined, now)).threads || [])
    .filter((t) => t.waiting)
    .map((t) => ({
      key: 's:' + t.uid,
      section: 'messages',
      title: 'Adminga xabar',
      detail: who(t.name, t.group),
      at: t.last.at,
      status: 'Javob kutmoqda',
      next: 'reply',
      href: '#ishlar/xabarlar/' + t.uid,
      tag: 'unanswered',
      urgent: late(t.last.at, now),
      closable: true,
      assignable: true,
    }));
}
async function accounts({ a, now }: Ctx): Promise<Draft[]> {
  const [help, app] = await Promise.all([
    new AccountHelp(await repository()).list(a),
    a.role === 'admin' ? appAdmin(a) : null,
  ]);
  return [
    ...help
      .filter((r) => r.status !== 'resolved' || now - r.updatedAt < RECENT)
      .map((r): Draft => ({
        key: 'h:' + r.id,
        section: 'accounts',
        title: 'Hisobga kirishda yordam',
        detail: who(r.name, r.group),
        at: r.at,
        status:
          r.status === 'new' ? 'Yangi' : r.status === 'reviewing' ? 'Ko‘rilmoqda' : 'Hal bo‘ldi',
        next: 'reply',
        href: '#ishlar/yordam',
        assignable: true,
        ...(r.status === 'resolved'
          ? { doneAt: r.updatedAt }
          : { tag: 'unanswered' as const, urgent: late(r.at, now) }),
      })),
    ...(app?.requests || []).map((r): Draft => ({
      key: 'd:' + r.uid,
      section: 'accounts',
      title: 'Hisobni o‘chirish so‘rovi',
      detail: r.name?.slice(0, 120),
      at: r.at,
      status: 'Tasdiq kutmoqda',
      next: 'check',
      href: '#admin/app',
      assignable: true,
      urgent: late(r.at, now),
    })),
  ];
}
/** To'lovlar va kursga ruxsat so'rovlari bitta manbadan: bitta talabaning bitta kursi — bitta ish. */
async function payments({ a, now }: Ctx): Promise<Draft[]> {
  const pay = (await paymentReview(a)).payments.filter((p) => p.status === 'pending' && p.target);
  return pay.map((p) => {
    const t = p.target!;
    const key =
      t.source === 'service'
        ? `o:${t.uk}/${t.id}`
        : t.source === 'course'
          ? `c:${t.course}:${t.uid}`
          : `p:${t.source}:${t.uid}:${t.id}`;
    return {
      key,
      section: 'payments' as const,
      title:
        p.type === 'course'
          ? `Kurs to‘lovi: ${p.title || ''}`.trim()
          : p.type === 'service'
            ? `Xizmat to‘lovi: ${p.title || ''}`.trim()
            : p.type === 'avatar'
              ? 'Avatar to‘lovi'
              : 'Premium to‘lovi',
      detail: who(p.name, p.group),
      at: p.at,
      status: 'To‘lov tasdig‘ini kutmoqda',
      next: 'approve' as const,
      href: '#admin/payments',
      assignable: true,
      urgent: late(p.at, now),
    };
  });
}
async function access({ a, now }: Ctx): Promise<Draft[]> {
  const courses = await courseCatalog();
  const all = await Promise.all(courses.map((c) => courseAccessAdmin(a, c.id)));
  return all.flatMap((v) =>
    v.requests.map((r): Draft => ({
      key: `c:${v.course}:${r.uid}`,
      section: 'access',
      title: `Kursga kirish so‘rovi: ${courses.find((c) => c.id === v.course)?.title || v.course}`,
      detail: who(r.name, r.group),
      at: r.at,
      status: r.payment ? 'To‘lov tasdig‘ini kutmoqda' : 'Ruxsat kutmoqda',
      next: 'approve',
      href: '#admin/courseAccess',
      assignable: true,
      urgent: late(r.at, now),
    })),
  );
}
/** Administrator — hamma buyurtma; ijrochi — faqat o'ziga biriktirilgani. */
async function orders({ a, now }: Ctx): Promise<Draft[]> {
  const admin = a.role === 'admin';
  const list: WorkOrder[] = (admin ? await servicesAdmin(a, now) : await workView(a, now)).orders;
  return list
    .filter((o) => !isProduct(o.kind))
    .flatMap((o): Draft[] => {
      const open = isActive(o.status);
      if (!open && (o.status !== 'done' || now - o.upd > RECENT)) return [];
      const working = o.status === 'work';
      const asked = working && o.stage !== 'new' && o.msgs.at(-1)?.from === 'user';
      // 📅 buyurtmachi yangi muddat so'radi yoki haqli tuzatish narxini kutyapti — javob kerak
      const move = working && o.move?.by === 'user';
      const fix = !!o.fixAsk && admin;
      return [
        {
          key: `o:${o.uk}/${o.id}`,
          section: 'orders',
          title: `Buyurtma: ${o.title}`.slice(0, 160),
          detail: who(o.name, o.group),
          at: o.upd,
          due: working ? dateDue(o.ready || o.due) : undefined,
          status: move
            ? 'Yangi muddat so‘raldi'
            : fix
              ? 'Tuzatish narxini kutmoqda'
              : asked
                ? 'Buyurtmachi yozdi'
                : STAGE_LABEL[o.stage][0],
          next: move || fix || asked ? 'reply' : 'check',
          href: `#ishlar/buyurtma/${o.uk}/${o.id}`,
          assignable: admin,
          ...(o.exec ? { who: o.exec.id, whoName: o.exec.name } : {}),
          ...(o.stage === 'new' ? { tag: 'order-new' as const, urgent: late(o.at, now) } : {}),
          ...(open ? {} : { doneAt: o.doneAt || o.upd }),
        },
      ];
    });
}

/** Tasdiq kutayotgan materiallar (mas'ul va moderator) va e'tibor kerak bo'lganlari: chala fayl, huquqi ko'rsatilmagan
    — «Muammoli fayllar»; muddati kelgan yoki uzoq tekshirilmagan — «Kutubxona». */
async function library({ a, duties, now }: Ctx): Promise<Draft[]> {
  const edit = a.role === 'admin' || duties.includes('library');
  return (await libraryWork(a, now)).flatMap((x): Draft[] => {
    const base = {
      at: x.upd,
      next: 'check' as const,
      href: '#ishlar/kutubxona/' + x.id,
      assignable: true,
    };
    if (x.state === 'review')
      return [
        {
          ...base,
          key: 'l:' + x.id,
          section: 'library',
          title: `Material: ${x.h}`,
          status: 'Tasdiq kutmoqda',
          next: 'approve',
          tag: 'review',
          urgent: late(x.upd, now),
        },
      ];
    if (!edit) return [];
    const bad = x.flags.find((f) => f === 'upload' || f === 'rights');
    if (bad)
      return [
        {
          ...base,
          key: 'f:' + x.id,
          section: 'files',
          title: `Material: ${x.h}`,
          status: LIBRARY_FLAGS[bad],
          tag: 'file',
        },
      ];
    return [
      {
        ...base,
        key: 'l:' + x.id,
        section: 'library',
        title: `Material: ${x.h}`,
        status: LIBRARY_FLAGS[x.flags[0]],
        ...(x.flags[0] === 'due' ? { due: dateDue(x.reviewBy) } : {}),
      },
    ];
  });
}

/** Tizim holatidagi muammolar (faqat administrator). Xatolar «Bajarildi» qilinadi — yangisi chiqsa qayta ochiladi;
    qolganlari sababi bartaraf bo'lganda o'zi yo'qoladi. */
async function system({ a, now }: Ctx): Promise<Draft[]> {
  return (await systemWork(a, now)).map((x) => {
    const last = x.facts?.find((f) => 'at' in f) as { at: number } | undefined;
    return {
      key: 'y:' + x.id,
      section: 'system',
      title: x.title,
      detail: x.text,
      at: x.id === 'errors' && last ? last.at : dayStart(now),
      status: x.label || STATE_TITLE[x.state],
      next: 'check',
      href: '#ishlar/tizim',
      tag: 'error',
      assignable: true,
      ...(x.state === 'down' ? { urgent: 'Xizmat ishlamayapti' } : {}),
      ...(x.id === 'errors' ? { closable: true } : {}),
    };
  });
}

/** 📚 16: ko'rik kutayotgan va nashrga tayyor o'qituvchi kurslari (faqat administrator). */
async function courses({ a, now }: Ctx): Promise<Draft[]> {
  return (await courseWork(a)).map((w) => ({
    key: 'k:' + w.id,
    section: 'courses',
    title: `Kurs: ${w.title}`.slice(0, 160),
    detail: who(w.owner || ''),
    at: w.at.getTime(),
    status: w.state === 'review' ? 'Ko‘rib chiqish kutmoqda' : 'Tasdiqlangan — nashr qilish kerak',
    next: w.state === 'review' ? 'check' : 'approve',
    href: '#muharrir/' + w.id,
    tag: 'review',
    assignable: true,
    urgent: late(w.at.getTime(), now),
  }));
}

/** Manba → u to'ldiradigan bo'limlar. Yiqilgan manba bo'limi «Ma'lumot olinmadi» bo'ladi. */
export const SOURCES: {
  sections: Section[];
  /** shu modul o'chirilgan bo'lsa bo'lim ko'rsatilmaydi (yiqilgan deb ham hisoblanmaydi) */
  module: string;
  load: (c: Ctx) => Promise<Draft[]>;
  /** modul holatining o'z qoidasi (15–16.1: faqat mustaqil rejimda) */
  on?: () => boolean;
}[] = [
  { sections: ['questions', 'reports'], module: 'lesson-questions', load: questions },
  { sections: ['messages'], module: 'support', load: messages },
  { sections: ['accounts'], module: 'support', load: accounts },
  { sections: ['payments'], module: 'payments', load: payments },
  {
    sections: ['payments'],
    module: 'finance',
    on: financeOn,
    load: ({ a, now }) => financeWork(a, now),
  },
  {
    sections: ['payments'],
    module: 'referral',
    on: referralOn,
    load: ({ a }) => referralWork(a),
  },
  {
    sections: ['disputes'],
    module: 'order-care',
    on: careOn,
    load: ({ a, now }) => caseWork(a, now),
  },
  {
    sections: ['payouts'],
    module: 'earnings',
    on: earningsOn,
    load: ({ a, now }) => payoutWork(a, now),
  },
  { sections: ['access'], module: 'courses', load: access },
  { sections: ['orders'], module: 'services', load: orders },
  { sections: ['library', 'files'], module: 'library', load: library },
  { sections: ['courses'], module: 'teacher-courses', on: madeOn, load: courses },
  {
    sections: ['applications'],
    module: 'teacher-apply',
    on: applyOn,
    load: ({ a, now }) => applyWork(a, now),
  },
  {
    sections: ['grants'],
    module: 'grant-ai',
    on: grantsOn,
    load: ({ a, now }) => grantWork(a, now),
  },
  { sections: ['passport'], module: 'passport', on: passportOn, load: ({ a }) => passportWork(a) },
  { sections: ['system'], module: 'system-status', load: system },
];

/* ---------- yig'ish ---------- */
async function rows(): Promise<Record<string, Row>> {
  return (await siteGet<Record<string, Row>>(ROOT)) || {};
}
function manualTask(a: Actor, r: Row): Task {
  const m = r.man!;
  return {
    key: r.k,
    section: r.sec,
    title: m.t,
    at: m.at,
    ...(r.due ? { due: r.due } : {}),
    ...(r.who ? { who: r.who, whoName: r.whoName } : {}),
    ...(r.snooze ? { snooze: r.snooze } : {}),
    ...(r.doneAt ? { doneAt: r.doneAt, doneBy: r.doneBy } : {}),
    ...(m.urgent ? { urgent: 'Shoshilinch deb belgilangan' } : {}),
    status: r.doneAt ? 'Bajarildi' : 'Ochiq',
    next: 'done',
    ...(m.href ? { href: m.href } : {}),
    closable: true,
    assignable: true,
    manual: { ...(m.x ? { text: m.x } : {}), by: m.by, ...(m.by === a.id ? { mine: true } : {}) },
    v: r.v || 0,
  };
}
/** Qo'lda qo'shilgan ishni kim ko'radi: administrator, qo'shgan va biriktirilgan xodim. */
const seesManual = (a: Actor, r: Row) => a.role === 'admin' || r.who === a.id || r.man!.by === a.id;

async function gather(a: Actor, now: number) {
  const { duties, sections: all } = await staffScope(a);
  const live = SOURCES.filter((s) => (s.on ? s.on() : !moduleOff(s.module)));
  const opened = new Set(live.flatMap((s) => s.sections));
  const closed = new Set(SOURCES.flatMap((s) => s.sections).filter((s) => !opened.has(s)));
  const sections = all.filter((s) => !closed.has(s));
  const ctx: Ctx = { a, duties, sections, now };
  const own = live.filter((s) => s.sections.some((x) => sections.includes(x)));
  const [saved, ...found] = await Promise.allSettled([rows(), ...own.map((s) => s.load(ctx))]);
  const failed = new Set<Section>();
  const drafts = new Map<string, Draft>();
  found.forEach((r, i) => {
    if (r.status === 'rejected') {
      // xato matnida shaxsiy ma'lumot bo'lishi mumkin — faqat bo'lim nomi yoziladi
      console.error('Task source failed:', own[i].sections.join(','));
      own[i].sections.filter((s) => sections.includes(s)).forEach((s) => failed.add(s));
      return;
    }
    for (const d of r.value) {
      if (!sections.includes(d.section)) continue;
      const old = drafts.get(d.key);
      if (!old) drafts.set(d.key, d);
      // bitta hodisa ikki bo'limda (buyurtma + to'lov, so'rov + to'lov) — bitta ish: to'lov amali ustun turadi
      else if (old.section === 'payments' || d.section === 'payments') {
        const pay = old.section === 'payments' ? old : d;
        const base = pay === old ? d : old;
        drafts.set(d.key, {
          ...base,
          // buyurtma qatorida to'lov kutayotgani va summasi ham ko'rinib turadi
          ...(base.section === 'orders'
            ? { detail: pay.detail, status: 'To‘lov: ' + pay.status.toLowerCase() }
            : { title: pay.title, status: pay.status }),
          next: pay.next,
          href: pay.href,
          urgent: pay.urgent || base.urgent,
          doneAt: undefined,
        });
      }
    }
  });
  if (saved.status === 'rejected') {
    console.error('Task source failed: adminTasks');
    failed.add('manual');
  }
  const byKey = new Map<string, Row>();
  const tasks: Task[] = [];
  for (const r of Object.values(saved.status === 'fulfilled' ? saved.value : {})) {
    if (!r?.k || !SECTIONS.includes(r.sec)) continue;
    byKey.set(r.k, r);
    if (r.man) {
      if (seesManual(a, r)) tasks.push(manualTask(a, r));
    } else if (
      r.doneAt &&
      r.t &&
      !drafts.has(r.k) &&
      sections.includes(r.sec) &&
      a.role === 'admin'
    )
      tasks.push({
        key: r.k,
        section: r.sec,
        title: r.t,
        at: r.stamp || r.doneAt,
        doneAt: r.doneAt,
        doneBy: r.doneBy,
        ...(r.who ? { who: r.who, whoName: r.whoName } : {}),
        status: 'Bajarildi',
        next: 'open',
        v: r.v || 0,
      });
  }
  for (const d of drafts.values()) {
    const r = byKey.get(d.key);
    // hodisadan keyin yangi xabar kelgan bo'lsa «Bajarildi» o'z kuchini yo'qotadi
    const closed = !d.doneAt && !!r?.doneAt && (r.stamp || 0) >= d.at;
    tasks.push({
      ...d,
      ...(r?.who && !d.who ? { who: r.who, whoName: r.whoName } : {}),
      ...(r?.snooze && !d.doneAt ? { snooze: r.snooze } : {}),
      ...(closed ? { doneAt: r!.doneAt, doneBy: r!.doneBy, status: 'Bajarildi' } : {}),
      v: r?.v || 0,
    });
  }
  return { tasks, failed: [...failed], sections };
}

/** Biriktirish mumkin bo'lgan xodimlar va ularning bo'limlari. */
const peopleOf = async (): Promise<TaskPerson[]> =>
  (await staffPeople()).map((p) => ({
    id: p.id,
    name: p.name,
    role: roleTitle(p),
    sections: personSections(p),
  }));

export async function tasksView(a: Actor, now = Date.now()): Promise<TasksView> {
  const [{ tasks, failed, sections }, people, deadlines] = await Promise.all([
    gather(a, now),
    peopleOf().catch(() => []),
    topicAccessList(now)
      .then(({ topics }) =>
        topics
          .filter((t) => t.due && t.due > now)
          .sort((x, y) => x.due! - y.due!)
          .slice(0, 3)
          .map(({ id, title, due }) => ({ id, title, due: due! })),
      )
      .catch(() => null),
  ]);
  return {
    now,
    me: { id: a.id, name: a.name, admin: a.role === 'admin' },
    sections,
    tasks,
    failed,
    people,
    deadlines: a.role === 'admin' || a.role === 'teacher' ? deadlines : [],
  };
}

/* ---------- amallar ---------- */
const KEY = z.string().regex(/^[a-z]:[A-Za-z0-9_~:/.-]{1,200}$/, 'Vazifa topilmadi.');
const item = z
  .object({ key: KEY, v: z.number().int().min(0), was: z.string().max(160).optional() })
  .strict();
const items = z.array(item).min(1).max(50);
const when = z.number().int().positive();
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    // eslint-disable-next-line no-control-regex
    .transform((v) => v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ''));
const manualFields = {
  title: text(160).pipe(z.string().min(3, 'Vazifa nomini yozing.')),
  text: text(1000).optional(),
  section: z.enum(SECTIONS),
  due: when.nullable(),
  urgent: z.boolean(),
  who: z.string().max(160),
  /** sayt ichidagi sahifa (#…) */
  href: z
    .string()
    .regex(/^#[A-Za-z0-9/_~.-]{0,200}$/)
    .optional(),
};
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('add'),
      rid: z.string().regex(/^[a-z0-9]{8,40}$/, 'So‘rov kaliti noto‘g‘ri.'),
      ...manualFields,
    })
    .strict(),
  z
    .object({ op: z.literal('edit'), key: KEY, v: z.number().int().min(0), ...manualFields })
    .strict(),
  z.object({ op: z.literal('assign'), items, to: z.string().max(160) }).strict(),
  z.object({ op: z.literal('done'), items }).strict(),
  z.object({ op: z.literal('reopen'), items }).strict(),
  z.object({ op: z.literal('later'), items, until: when.nullable() }).strict(),
  z.object({ op: z.literal('remove'), key: KEY, v: z.number().int().min(0) }).strict(),
]);

async function person(a: Actor, id: string, section: Section, manual: boolean) {
  if (!id) return null;
  const p = (await staffPeople()).find((x) => x.id === id);
  check(p, 404, 'Xodim topilmadi yoki unga vakolat berilmagan.');
  // qo'lda yaratilgan ish istalgan xodimga; avtomatik ish — faqat shu bo'limga vakolati borga
  check(
    manual || personSections(p!).includes(section),
    409,
    'Bu xodimda shu bo‘limga vakolat yo‘q.',
  );
  return p!;
}
async function tell(a: Actor, to: string, title: string, href?: string) {
  if (!to || to === a.id) return;
  try {
    await sendPush(
      {
        t: 'Sizga vazifa biriktirildi',
        b: title.slice(0, 120),
        u: '/' + (href || '#ishlar'),
        g: 'staff-tasks',
      },
      (s) => s.uid === to,
    );
  } catch {}
}
const base = (t: Pick<Task, 'key' | 'section'>, cur: Row | null, now: number): Row => ({
  ...(cur || { k: t.key, sec: t.section, v: 0 }),
  upd: now,
});

export async function tasksAct(a: Actor, raw: unknown, now = Date.now()): Promise<TasksView> {
  const p = input.parse(raw);
  if (p.op === 'add') {
    await staffScope(a);
    // o'qituvchi va vakolatli xodim o'ziga ish yozadi; boshqaga biriktirish — administrator
    check(
      a.role === 'admin' || !p.who || p.who === a.id,
      403,
      'Boshqaga faqat administrator biriktiradi.',
    );
    const id =
      'm' +
      createHash('sha256')
        .update(a.id + '|' + p.rid)
        .digest('hex')
        .slice(0, 23);
    const key = 'm:' + id;
    const to = await person(a, p.who, p.section, true);
    const old = await siteGet<Row>(pathOf(key));
    if (!old?.man) {
      await editRecord<Row>(pathOf(key), undefined, (cur) =>
        cur?.man
          ? cur
          : {
              k: key,
              sec: p.section,
              ...(to ? { who: to.id, whoName: to.name } : {}),
              ...(p.due ? { due: p.due } : {}),
              man: {
                t: p.title,
                ...(p.text ? { x: p.text } : {}),
                ...(p.href ? { href: p.href } : {}),
                ...(p.urgent ? { urgent: true } : {}),
                by: a.id,
                at: now,
              },
              upd: now,
              v: 0,
            },
      );
      await journal(a, 'tasks', 'task:add', id, [], now);
      if (to) await tell(a, to.id, p.title);
      await sweep(now);
    }
    return tasksView(a, now);
  }
  if (p.op === 'edit' || p.op === 'remove') {
    const r = await siteGet<Row>(pathOf(p.key));
    check(r?.man && r.k === p.key && seesManual(a, r), 404, 'Vazifa topilmadi.');
    check(
      a.role === 'admin' || r!.man!.by === a.id,
      403,
      'Bu vazifani uni qo‘shgan xodim yoki administrator o‘zgartiradi.',
    );
    if (p.op === 'remove') {
      await editRecord<Row>(pathOf(p.key), p.v, () => null);
      await journal(a, 'tasks', 'task:remove', rowId(p.key), [], now);
      return tasksView(a, now);
    }
    check(
      a.role === 'admin' || !p.who || p.who === a.id || p.who === r!.who,
      403,
      'Boshqaga faqat administrator biriktiradi.',
    );
    const to = await person(a, p.who, p.section, true);
    const fields: string[] = [];
    await editRecord<Row>(pathOf(p.key), p.v, (cur) => {
      if (!cur?.man) throw new ApiError(404, 'Vazifa topilmadi.');
      fields.length = 0;
      const next: Row = {
        ...cur,
        sec: p.section,
        who: to?.id,
        whoName: to?.name,
        due: p.due || undefined,
        man: {
          ...cur.man,
          t: p.title,
          x: p.text || undefined,
          href: p.href,
          urgent: p.urgent || undefined,
        },
        upd: now,
      };
      for (const f of ['sec', 'who', 'due'] as const) if (next[f] !== cur[f]) fields.push(f);
      for (const f of ['t', 'x', 'urgent'] as const)
        if (next.man![f] !== cur.man[f]) fields.push(f === 't' ? 'title' : f === 'x' ? 'text' : f);
      return next;
    });
    await journal(a, 'tasks', 'task:edit', rowId(p.key), fields, now);
    if (to && to.id !== r!.who) await tell(a, to.id, p.title);
    return tasksView(a, now);
  }

  // qolgan amallar: ish shu xodimga ko'rinadigan ro'yxatdan olinadi (ruxsat va hodisa vaqti — serverdan)
  const { tasks } = await gather(a, now);
  const skipped: { key: string; error: string }[] = [];
  let changed = 0;
  for (const it of p.items) {
    const t = tasks.find((x) => x.key === it.key);
    try {
      check(t, 404, 'Vazifa topilmadi yoki allaqachon hal bo‘lgan.');
      await one(a, p, t!, it, now);
      changed++;
    } catch (e) {
      // bitta yozuv xatosi qolganini to'xtatmaydi; bittagina yozuv bo'lsa — xato o'zi qaytadi
      if (p.items.length === 1) throw e;
      if (!(e instanceof ApiError)) throw e;
      skipped.push({ key: it.key, error: e.message });
    }
  }
  if (changed) await sweep(now);
  return { ...(await tasksView(a, now)), ...(skipped.length ? { skipped } : {}) };
}

type ItemOp = Extract<z.infer<typeof input>, { items: unknown }>;
async function one(
  a: Actor,
  p: ItemOp,
  t: Task,
  it: { key: string; v: number; was?: string },
  now: number,
) {
  if (p.op === 'assign') {
    check(t.assignable, 409, 'Bu ish biriktirilmaydi.');
    // savol va muammo xabari — yozishmaning o'zida biriktiriladi: mas'ul bitta joyda saqlanadi
    if (t.section === 'questions' || t.section === 'reports') {
      if (!t.manual) {
        await askAct(
          a,
          { op: 'assign', ref: t.key.slice(2), to: p.to, was: it.was ?? t.who ?? '' },
          now,
        );
        return;
      }
    }
    check(a.role === 'admin' || p.to === a.id, 403, 'Boshqaga faqat administrator biriktiradi.');
    // buyurtma — ijrochi buyurtmaning o'zida saqlanadi: fayl va yozishma huquqi ham shunga bog'liq
    if (t.section === 'orders' && !t.manual) {
      const [uk, id] = t.key.slice(2).split('/');
      await adminServices(a, { op: 'assign', uk, id, to: p.to, was: it.was ?? t.who ?? '' }, now);
      return;
    }
    const to = await person(a, p.to, t.section, !!t.manual);
    await editRecord<Row>(pathOf(t.key), it.v, (cur) => ({
      ...base(t, cur, now),
      who: to?.id,
      whoName: to?.name,
    }));
    await journal(a, 'tasks', 'task:assign', rowId(t.key), to ? ['→ ' + to.id] : [], now);
    if (to) await tell(a, to.id, t.title, t.href);
    return;
  }
  if (p.op === 'later') {
    check(!t.doneAt, 409, 'Bajarilgan ish rejalashtirilmaydi.');
    check(
      !p.until || (dayStart(p.until) > now && p.until - now < 366 * 86400_000),
      400,
      'Ertangi yoki undan keyingi kunni tanlang.',
    );
    await editRecord<Row>(pathOf(t.key), it.v, (cur) => {
      const next = base(t, cur, now);
      next.snooze = p.until ? dayStart(p.until) : undefined;
      // qo'lda belgilangan muddat ham yangi kunga ko'chadi, aks holda ertaga «muddati o'tgan» bo'lib qoladi
      if (p.until && next.man && next.due && next.due < dayEnd(p.until)) next.due = dayEnd(p.until);
      return next;
    });
    await journal(a, 'tasks', 'task:later', rowId(t.key), [], now);
    return;
  }
  check(t.closable || (p.op === 'reopen' && t.doneAt && t.v), 409, closeHint);
  if (p.op === 'done') {
    if (t.doneAt) return;
    await editRecord<Row>(pathOf(t.key), it.v, (cur) => ({
      ...base(t, cur, now),
      doneAt: now,
      doneBy: (a.name || 'Xodim').slice(0, 80),
      stamp: t.at,
      ...(t.manual ? {} : { t: [t.title, t.detail].filter(Boolean).join(' — ').slice(0, 200) }),
      snooze: undefined,
    }));
    await journal(a, 'tasks', 'task:done', rowId(t.key), [], now);
    return;
  }
  await editRecord<Row>(pathOf(t.key), it.v, (cur) => ({
    ...base(t, cur, now),
    doneAt: undefined,
    doneBy: undefined,
    stamp: undefined,
    t: undefined,
  }));
  await journal(a, 'tasks', 'task:reopen', rowId(t.key), [], now);
}
const closeHint =
  'Bu ish o‘z bo‘limida hal bo‘lganda o‘zi yopiladi: javob bering, tasdiqlang yoki rad eting.';

/** Eski yozuvlar: 30 kundan oldin bajarilgan va uzoq tegilmagan biriktirishlar o'chadi. */
async function sweep(now: number) {
  try {
    const patch: Record<string, null> = {};
    for (const [id, r] of Object.entries(await rows()))
      if (
        (r?.doneAt && now - r.doneAt > KEPT) ||
        (!r?.man && now - (r?.upd || 0) > 3 * KEPT && !(r?.snooze && r.snooze > now))
      )
        patch[ROOT + '/' + id] = null;
    if (Object.keys(patch).length) await siteUpdate(patch);
  } catch {}
}
/** Hisob o'chirilganda: shu odam nomi yozilgan bajarilgan ishlar yozuvi ham o'chadi. */
export async function forgetTasks(uid: string, key: string) {
  const patch: Record<string, null> = {};
  for (const [id, r] of Object.entries(await rows()))
    if (r?.k && !r.man && (r.k.includes(uid) || r.k.includes(key))) patch[ROOT + '/' + id] = null;
  return patch;
}
