import 'server-only';
import { z } from 'zod';
import {
  APPLY_BYTES,
  APPLY_FILES,
  APPLY_TOTAL,
  EMPTY_APPLY,
  FILE_KINDS,
  applyData,
  applyGaps,
  type Application,
  type ApplyCase,
  type ApplyData,
  type ApplyDesk,
  type ApplyFile,
  type ApplyNote,
  type ApplyRow,
  type ApplyState,
  type ApplyView,
  type FileKind,
} from '../teacher-apply';
import type { Actor } from '../types';
import { grantDuty } from './admin/duties';
import { staleMessage } from './admin/records';
import { ApiError, check } from './auth';
import { notifyTexts } from './cms/notify';
import {
  decide,
  financeRight,
  financeSettings,
  newKey,
  reconfirm,
  requireFinance,
  rowsOf,
  uniqueBroken,
  type Db,
} from './commerce/core';
import { notice, pushLater } from './commerce/notices';
import { commerceOn } from './commerce/on';
import { chiefIds } from './commerce/people';
import { hasCardNumber } from './commerce/requisites';
import { mfaReady, mfaRequiredMessage, permit } from './unistay/access';
import { audit } from './unistay/audit';
import { query, transaction } from './unistay/db';
import { FileRejected, antivirusScan, inspectFile } from './unistay/file-check';
import { fileStore } from './unistay/files';

/* 🎓 16.1-7 (modul «teacher-apply»): «O'qituvchi bo'lish» arizasi.
   - Ro'yxatdan o'tgan har kim: qoralama → tekshirib yuborish → savolga javob → qaror. Kurs, guruh, Premium shart emas.
   - Hujjatlar yopiq omborda: faqat ariza egasi va administrator (2FA bilan) ochadi, har ochilish auditda. Turi, tarkibi
     va hajmi serverda tekshiriladi. Hech biri o'zi e'lon qilinmaydi.
   - Saqlash muddatini administrator belgilaydi (finance_settings.docDays); u yo'q paytda fayl ham, ariza ham
     qabul qilinmaydi. Yuborishda ko'rsatilgan muddat arizaga yoziladi, qarordan keyin shuncha kun o'tib fayllar
     o'chadi (sweepDocs — Docker so'rab turadigan /api/health va shu bo'lim so'rovlari orqali).
   - Tasdiq (parol va 2FA kodi bilan) shu hisobga o'qituvchi rolini bir marta qo'shadi. Guruh, xarid, ball va boshqa
     vakolatlarga tegmaydi; guruhni biriktirish va kursni nashr qilish — alohida qarorlar. */
export const applyOn = () => commerceOn('teacher-apply');
export const APPLY_FILE = 'apply';
export type Upload = { name: string; body: Buffer };
const DAY = 86400_000;
const TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);
const NO_TERM =
  'Hujjatlarni saqlash muddati hali belgilanmagan. Hozircha arizani qoralama qilib saqlang — muddat belgilangach yuborasiz.';

type Row = {
  id: string;
  user_id: string;
  state: ApplyState;
  data: ApplyData;
  files: ApplyFile[];
  thread: ApplyNote[];
  answer: string;
  doc_days: number | null;
  docs_until: Date | null;
  sent_at: Date | null;
  decided_at: Date | null;
  updated_at: Date;
  v: number;
};
const ms = (d: Date | null) => (d ? d.getTime() : null);
const OPEN = `state in ('draft', 'sent', 'question')`;
const live = (r: Pick<Row, 'files' | 'docs_until'>) =>
  r.docs_until && r.docs_until.getTime() <= Date.now() ? [] : r.files;
const appOf = (r: Row): Application => ({
  id: r.id,
  state: r.state,
  data: { ...EMPTY_APPLY, ...r.data },
  files: live(r),
  thread: r.thread,
  answer: r.answer,
  docDays: r.doc_days,
  docsUntil: ms(r.docs_until),
  sentAt: ms(r.sent_at),
  decidedAt: ms(r.decided_at),
  upd: r.updated_at.getTime(),
  v: r.v,
});

/* ---------- 🙋 ariza egasi ---------- */
const STAFF = ['teacher', 'admin'];
export async function myApplication(a: Actor): Promise<ApplyView> {
  const [settings, [r]] = await Promise.all([
    financeSettings(),
    query<Row>(
      `select * from teacher_applications where user_id = $1 order by (${OPEN}) desc, created_at desc limit 1`,
      [a.id],
    ),
  ]);
  const already = STAFF.includes(a.role);
  const view: ApplyView = {
    docDays: settings.docDays,
    already,
    mfa: already && mfaReady(a),
    app: r ? appOf(r) : null,
  };
  if (r?.state !== 'approved') return view;
  const [k] = await query<{ grp: string | null; points: string; purchases: string }>(
    `select u.group_id as grp,
            (select coalesce(sum(points), 0) from lesson_points where user_id = u.id) as points,
            (select count(*) from purchases where user_id = u.id and paid_at is not null) as purchases
       from users u where u.id = $1`,
    [a.id],
  );
  return {
    ...view,
    kept: {
      group: k?.grp || '',
      points: Math.round(Number(k?.points || 0) * 10) / 10,
      purchases: Number(k?.purchases || 0),
    },
  };
}
/** Kabinet uchun: holati. undefined — bo'lim kerak emas (o'qituvchi yoki administrator; yangi o'qituvchiga
    tasdiqdan keyin 30 kun keyingi qadamlar ko'rinib turadi). */
export async function myApplyState(a: Actor, now = Date.now()) {
  const [r] = await query<Pick<Row, 'state' | 'updated_at' | 'decided_at'>>(
    `select state, updated_at, decided_at from teacher_applications
      where user_id = $1 and state <> 'withdrawn' order by (${OPEN}) desc, created_at desc limit 1`,
    [a.id],
  );
  if (STAFF.includes(a.role))
    return a.role === 'teacher' && r?.state === 'approved' && now - ms(r.decided_at)! < 30 * DAY
      ? { state: r.state, at: ms(r.decided_at)! }
      : undefined;
  return r ? { state: r.state, at: r.updated_at.getTime() } : null;
}
const canApply = (a: Actor) =>
  check(!STAFF.includes(a.role), 409, 'Sizda o‘qituvchi vakolati bor — ariza kerak emas.');

/** Ochiq ariza (qulf bilan). */
async function openApp(c: Db, a: Actor): Promise<Row | null> {
  const [r] = await rowsOf<Row>(
    c,
    `select * from teacher_applications where user_id = $1 and ${OPEN} for update`,
    [a.id],
  );
  return r || null;
}
const noCard = (d: ApplyData | { text: string }) =>
  check(
    !Object.values(d).some((x) => typeof x === 'string' && hasCardNumber(x)),
    400,
    'Karta raqamini yozmang — u kerak emas.',
  );

export const saveInput = z
  .object({ op: z.literal('save'), v: z.number().int().min(0).nullable(), data: applyData })
  .strict();
/** Qoralamani saqlash. Birinchi saqlash arizani ochadi; ikki oynada yozilsa — ustiga yozilmaydi (409 STALE). */
export async function saveApplication(a: Actor, v: z.infer<typeof saveInput>) {
  canApply(a);
  noCard(v.data);
  try {
    await transaction(async (c) => {
      const r = await openApp(c, a);
      if (!r) {
        check(v.v === null, 409, 'Ariza topilmadi. Sahifani yangilang.');
        await c.query('insert into teacher_applications (id, user_id, data) values ($1, $2, $3)', [
          newKey('t_'),
          a.id,
          JSON.stringify(v.data),
        ]);
        return;
      }
      check(r.state !== 'sent', 409, 'Ariza tekshiruvda. Tuzatish uchun avval uni qaytarib oling.');
      if (v.v !== r.v) throw new ApiError(409, staleMessage, 'STALE');
      await c.query(
        'update teacher_applications set data = $2, updated_at = now(), v = v + 1 where id = $1',
        [r.id, JSON.stringify(v.data)],
      );
    });
  } catch (e) {
    if (uniqueBroken(e, 'applications_open_key')) throw new ApiError(409, staleMessage, 'STALE');
    throw e;
  }
  return myApplication(a);
}

export const fileInput = z.object({ op: z.literal('file'), kind: z.enum(FILE_KINDS) }).strict();
export async function addFile(a: Actor, kind: FileKind, f: Upload) {
  canApply(a);
  check((await financeSettings()).docDays, 409, NO_TERM);
  check(f.body.length <= APPLY_BYTES, 413, 'Bitta fayl 10 MB dan oshmasin.');
  const type = (() => {
    try {
      return inspectFile(f.body, APPLY_BYTES).type;
    } catch (e) {
      if (e instanceof FileRejected) throw new ApiError(415, e.message, 'FILE_REJECTED');
      throw e;
    }
  })();
  if (!TYPES.has(type))
    throw new ApiError(415, 'PDF, rasm, Word yoki PowerPoint fayl yuklang.', 'FILE_REJECTED');
  if ((await antivirusScan(f.body)) === 'infected')
    throw new ApiError(415, 'Faylda zararli kod topildi.', 'FILE_REJECTED');
  // arizasiz fayl ombori to'ldirilmasin: joy avval tekshiriladi, keyin qulf ichida yana bir marta
  const room = (r: Row | null) => {
    check(r, 409, 'Avval qoralamani saqlang.');
    check(r!.state !== 'sent', 409, 'Ariza tekshiruvda. Tuzatish uchun avval uni qaytarib oling.');
    check(r!.files.length < APPLY_FILES, 409, `Ko‘pi bilan ${APPLY_FILES} ta fayl.`);
    check(
      r!.files.reduce((n, x) => n + x.size, 0) + f.body.length <= APPLY_TOTAL,
      413,
      'Fayllar jami 30 MB dan oshmasin.',
    );
  };
  const [now] = await query<Row>(
    `select * from teacher_applications where user_id = $1 and ${OPEN}`,
    [a.id],
  );
  room(now || null);
  const s = await fileStore().put({
    body: f.body,
    contentType: type,
    purpose: APPLY_FILE,
    ownerId: a.id,
  });
  const name = f.name.replace(/[\u0000-\u001f\u007f"\\/]/g, '_').slice(-120) || 'hujjat';
  try {
    await transaction(async (c) => {
      const r = await openApp(c, a);
      room(r);
      const next: ApplyFile[] = [...r!.files, { id: s.id, kind, name, type, size: s.size }];
      await c.query(
        'update teacher_applications set files = $2, updated_at = now(), v = v + 1 where id = $1',
        [r!.id, JSON.stringify(next)],
      );
    });
  } catch (e) {
    await fileStore()
      .remove(s.id)
      .catch(() => {});
    throw e;
  }
  return myApplication(a);
}
export const unfileInput = z.object({ op: z.literal('unfile'), file: z.string().max(80) }).strict();
export async function dropFile(a: Actor, file: string) {
  await transaction(async (c) => {
    const r = await openApp(c, a);
    check(
      r?.files.some((x) => x.id === file),
      404,
      'Fayl topilmadi.',
    );
    check(r!.state !== 'sent', 409, 'Ariza tekshiruvda. Tuzatish uchun avval uni qaytarib oling.');
    await c.query(
      'update teacher_applications set files = $2, updated_at = now(), v = v + 1 where id = $1',
      [r!.id, JSON.stringify(r!.files.filter((x) => x.id !== file))],
    );
  });
  await fileStore().remove(file);
  return myApplication(a);
}

export const sendInput = z
  .object({
    op: z.literal('send'),
    v: z.number().int().min(0),
    /** ekranda ko'rsatilgan saqlash muddati — server hozirgisi bilan solishtiradi */
    docDays: z.number().int().min(1),
    agree: z.literal(true),
    /** savolga javob (administrator so'raganida) */
    text: z.string().trim().max(1500).default(''),
  })
  .strict();
/** Yuborish yoki savolga javob. Ko'rsatilgan muddat o'zgargan bo'lsa — yangisi bilan qayta rozilik so'raladi. */
export async function sendApplication(a: Actor, v: z.infer<typeof sendInput>) {
  canApply(a);
  noCard({ text: v.text });
  const T = await notifyTexts();
  await transaction(async (c) => {
    const { docDays } = await financeSettings(c);
    if (!docDays) throw new ApiError(409, NO_TERM, 'NO_TERM');
    const r = await openApp(c, a);
    check(r, 409, 'Avval qoralamani saqlang.');
    check(r!.state !== 'sent', 409, 'Ariza yuborilgan. Javobni kuting.');
    if (v.v !== r!.v) throw new ApiError(409, staleMessage, 'STALE');
    // javobni kutayotgan arizaga birinchi yuborishda kelishilgan muddat saqlanadi
    const term = r!.doc_days ?? docDays;
    if (v.docDays !== term)
      throw new ApiError(
        409,
        `Hujjatlarni saqlash muddati o‘zgardi: endi ${term} kun. Tekshirib, qayta yuboring.`,
        'TERM',
      );
    const gaps = applyGaps({ ...EMPTY_APPLY, ...r!.data }, r!.files);
    check(!gaps.length, 400, 'Ariza to‘liq emas: belgilangan joylarni to‘ldiring.');
    const answering = r!.state === 'question';
    check(!answering || v.text.length >= 2, 400, 'Savolga javob yozing.');
    const thread = v.text ? [...r!.thread, { by: 'me', text: v.text, at: Date.now() }] : r!.thread;
    await c.query(
      `update teacher_applications
          set state = 'sent', thread = $2, doc_days = $3, sent_at = coalesce(sent_at, now()), updated_at = now(),
              v = v + 1 where id = $1`,
      [r!.id, JSON.stringify(thread), term],
    );
    await decide(c, {
      by: a.id,
      action: answering ? 'apply.answered' : 'apply.sent',
      target: 'a:' + r!.id,
      data: { files: r!.files.length, days: term },
    });
    for (const to of await chiefIds(c))
      await notice(c, {
        key: `apply:${r!.id}:${r!.v}:${to}`,
        to,
        title: T(answering ? 'apply-answer.title' : 'apply-team.title'),
        // yo'nalish — ommaviy matn; ism va hujjat xabarda yozilmaydi
        body: r!.data.direction,
        url: '/#ishlar/ariza/' + r!.id,
      });
  });
  pushLater();
  return myApplication(a);
}

/** Arizani qaytarib olish: qoralamaga (tuzatish uchun) yoki butunlay (hujjatlar shu zahoti o'chadi). */
export const backInput = z
  .object({ op: z.enum(['edit', 'withdraw']), v: z.number().int().min(0) })
  .strict();
export async function takeBack(a: Actor, v: z.infer<typeof backInput>) {
  const files = await transaction(async (c) => {
    const r = await openApp(c, a);
    check(r, 404, 'Ariza topilmadi.');
    if (v.v !== r!.v) throw new ApiError(409, staleMessage, 'STALE');
    if (v.op === 'edit') {
      check(r!.state === 'sent', 409, 'Ariza yuborilmagan.');
      // yozishma bo'lsa savol holatiga, bo'lmasa qoralamaga qaytadi
      const next = r!.thread.length ? 'question' : 'draft';
      await c.query(
        'update teacher_applications set state = $2, updated_at = now(), v = v + 1 where id = $1',
        [r!.id, next],
      );
      return [];
    }
    await c.query(
      `update teacher_applications set state = 'withdrawn', data = '{}'::jsonb, files = '[]'::jsonb,
              thread = '[]'::jsonb, updated_at = now(), v = v + 1 where id = $1`,
      [r!.id],
    );
    if (r!.sent_at) await decide(c, { by: a.id, action: 'apply.withdrawn', target: 'a:' + r!.id });
    return r!.files;
  });
  await removeAll(files);
  return myApplication(a);
}
const removeAll = async (files: Pick<ApplyFile, 'id'>[]) => {
  for (const f of files)
    await fileStore()
      .remove(f.id)
      .catch(() => console.error('Apply file cleanup failed'));
};

/* ---------- 📎 hujjatni ochish ---------- */
export async function openDocument(a: Actor, file: string) {
  const gone = new ApiError(404, 'Fayl topilmadi.');
  const [r] = await query<Row>(
    `select * from teacher_applications where files @> jsonb_build_array(jsonb_build_object('id', $1::text))`,
    [file],
  );
  const f = r && live(r).find((x) => x.id === file);
  // begona odamga fayl borligi ham aytilmaydi; qoralamadagi hujjatni administrator ham ko'rmaydi
  if (!f || (r.user_id !== a.id && (a.role !== 'admin' || r.state === 'draft'))) throw gone;
  if (r.user_id !== a.id) {
    requireReviewer(a);
    await audit('application.file', a.id, r.id);
  }
  const s = await fileStore().get(file);
  if (!s || s.meta.purpose !== APPLY_FILE) throw gone;
  return { body: s.body, name: f.name, type: f.type };
}

/* ---------- 🧹 saqlash muddati ---------- */
let swept = 0;
/** Muddati o'tgan hujjatlar o'chiriladi: qaror chiqqanlari — docs_until bo'yicha, tashlab ketilgan qoralama — oxirgi
    tahrirdan keyin o'sha muddatcha turib. Soatiga ko'pi bilan bir marta (force — sinov va qo'lda). */
export async function sweepDocs(force = false, now = Date.now()): Promise<number> {
  if (!force && now - swept < 3600_000) return 0;
  swept = now;
  const { docDays } = await financeSettings();
  const rows = await query<{ id: string }>(
    `select id from teacher_applications where files <> '[]'::jsonb and (
        docs_until <= to_timestamp($1 / 1000.0)
        or (state = 'draft' and $2::int is not null
            and updated_at < to_timestamp($1 / 1000.0) - make_interval(days => $2::int)))
      limit 200`,
    [now, docDays],
  );
  let n = 0;
  for (const { id } of rows) {
    // avval ro'yxatdan chiqadi, keyin ombordan o'chadi: yarim yo'lda qolsa ham hujjat ochilmaydi
    const files = await transaction(async (c) => {
      const [r] = await rowsOf<Row>(
        c,
        'select * from teacher_applications where id = $1 for update',
        [id],
      );
      await c.query(
        `update teacher_applications set files = '[]'::jsonb, v = v + 1 where id = $1`,
        [id],
      );
      await decide(c, {
        by: null,
        action: 'apply.docs_removed',
        target: 'a:' + id,
        data: { files: r.files.length },
      });
      return r.files;
    });
    await removeAll(files);
    n += files.length;
  }
  return n;
}

/* ---------- 👮 administrator ---------- */
function requireReviewer(a: Actor) {
  check(a.role === 'admin', 403, 'Bu bo‘limga ruxsat yo‘q.');
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
}
type DeskRow = Row & { name: string };
const lineOf = (r: DeskRow): ApplyRow => ({
  id: r.id,
  name: r.name,
  state: r.state,
  specialty: r.data.specialty || '',
  direction: r.data.direction || '',
  files: live(r).length,
  sentAt: ms(r.sent_at) || 0,
  upd: r.updated_at.getTime(),
});
const deskRows = (closed: boolean) =>
  query<DeskRow>(
    `select t.*, u.display_name as name from teacher_applications t join users u on u.id = t.user_id
      where t.state = any($1::text[]) order by t.updated_at ${closed ? 'desc' : ''} limit 200`,
    [closed ? ['approved', 'rejected'] : ['sent', 'question']],
  );
export async function applicationsDesk(a: Actor, closed = false): Promise<ApplyDesk> {
  requireReviewer(a);
  const [rows, settings, setTerm] = await Promise.all([
    deskRows(closed),
    financeSettings(),
    financeRight(a),
  ]);
  return { list: rows.map(lineOf), docDays: settings.docDays, setTerm };
}
export async function applicationCase(a: Actor, id: string): Promise<ApplyCase> {
  requireReviewer(a);
  const [r] = await query<
    DeskRow & { login: string | null; role: string; group_id: string | null; since: Date }
  >(
    `select t.*, u.display_name as name, u.login, u.role, u.group_id, u.created_at as since
       from teacher_applications t join users u on u.id = t.user_id
      where t.id = $1 and t.state not in ('draft', 'withdrawn')`,
    [id],
  );
  if (!r) throw new ApiError(404, 'Ariza topilmadi yoki qaytarib olingan.');
  const [before, log, [n]] = await Promise.all([
    query<{ state: ApplyState; at: Date; answer: string }>(
      `select state, coalesce(decided_at, updated_at) as at, answer from teacher_applications
        where user_id = $1 and id <> $2 and state in ('approved', 'rejected') order by created_at desc limit 5`,
      [r.user_id, id],
    ),
    query<{ action: string; name: string | null; at: Date; reason: string }>(
      `select d.action, u.display_name as name, d.at, d.reason from decision_log d
         left join users u on u.id = d.actor_id where d.target = $1 order by d.id desc limit 30`,
      ['a:' + id],
    ),
    query<{ n: string }>(
      'select count(*) as n from purchases where user_id = $1 and paid_at is not null',
      [r.user_id],
    ),
  ]);
  return {
    app: appOf(r),
    person: {
      id: r.user_id,
      name: r.name,
      login: r.login || '',
      role: r.role,
      group: r.group_id || '',
      since: r.since.getTime(),
      purchases: Number(n?.n || 0),
      before: before.map((x) => ({ state: x.state, at: x.at.getTime(), answer: x.answer })),
    },
    own: r.user_id === a.id,
    log: log.map((x) => ({
      action: x.action,
      by: x.name || 'Tizim',
      at: x.at.getTime(),
      reason: x.reason,
    })),
  };
}

const id = z.string().regex(/^t_[A-Za-z0-9_-]{12,40}$/, 'Ariza topilmadi.');
const v = z.number().int().min(0);
export const judgeInput = z.discriminatedUnion('op', [
  z.object({ op: z.literal('ask'), id, v, text: z.string().trim().min(5).max(1000) }).strict(),
  z.object({ op: z.literal('reject'), id, v, text: z.string().trim().min(5).max(1000) }).strict(),
  z
    .object({
      op: z.literal('approve'),
      id,
      v,
      text: z.string().trim().max(1000).default(''),
      password: z.string().min(1).max(200),
      code: z.string().min(1).max(40),
    })
    .strict(),
]);
/** Qaror. Ikki administrator bir vaqtda bossa — biri o'tadi, ikkinchisi yangi holatni ko'radi. */
export async function judge(a: Actor, x: z.infer<typeof judgeInput>) {
  requireReviewer(a);
  if (x.op === 'approve') {
    permit(a, 'roles', 'update');
    await reconfirm(a, x);
  }
  const [who] = await query<{ user_id: string; role: string; state: ApplyState }>(
    'select t.user_id, u.role, t.state from teacher_applications t join users u on u.id = t.user_id where t.id = $1',
    [x.id],
  );
  if (!who) throw new ApiError(404, 'Ariza topilmadi.');
  check(who.user_id !== a.id, 403, 'O‘z arizangiz bo‘yicha qaror chiqara olmaysiz.');
  // rol almashganda ijrochi va moderatorning oldingi vakolati yo'qolmasin: u alohida vakolat bo'lib qoladi
  if (x.op === 'approve' && ['sent', 'question'].includes(who.state))
    if (who.role === 'executor' || who.role === 'moderator')
      await grantDuty(a, who.user_id, who.role);
  const T = await notifyTexts();
  await transaction(async (c) => {
    const [r] = await rowsOf<Row>(
      c,
      'select * from teacher_applications where id = $1 for update',
      [x.id],
    );
    check(
      r.state === 'sent' || r.state === 'question',
      409,
      r.state === 'approved'
        ? 'Bu ariza allaqachon tasdiqlangan.'
        : r.state === 'rejected'
          ? 'Bu ariza allaqachon rad etilgan.'
          : 'Ariza egasi uni qaytarib olgan.',
    );
    if (x.v !== r.v) throw new ApiError(409, staleMessage, 'STALE');
    const tell = (key: string, title: string, body: string, url: string) =>
      notice(c, { key: `apply:${r.id}:${key}`, to: r.user_id, title, body, url });
    if (x.op === 'ask') {
      const thread: ApplyNote[] = [...r.thread, { by: 'admin', text: x.text, at: Date.now() }];
      await c.query(
        `update teacher_applications set state = 'question', thread = $2, updated_at = now(), v = v + 1
          where id = $1`,
        [r.id, JSON.stringify(thread)],
      );
      await decide(c, { by: a.id, action: 'apply.asked', target: 'a:' + r.id });
      return tell('ask' + r.v, T('apply-ask.title'), T('apply-ask.text'), '/#ariza');
    }
    if (x.op === 'approve') {
      const [u] = await rowsOf<{ role: string; status: string }>(
        c,
        'select role, status from users where id = $1 for update',
        [r.user_id],
      );
      check(u?.status === 'active', 409, 'Bu hisob bloklangan yoki o‘chirilgan.');
      // vakolat bir marta qo'shiladi: administrator yoki o'qituvchi bo'lib qolgan odamning roli o'zgarmaydi
      if (!STAFF.includes(u.role)) {
        await c.query(
          `update users set role = 'teacher', data = data || '{"role":"teacher"}'::jsonb, updated_at = now()
            where id = $1`,
          [r.user_id],
        );
        await c.query(
          `insert into corrections (user_id, field, target, old_value, new_value, reason, actor_id)
           values ($1, 'role', '', $2, $3, $4, $5)`,
          [
            r.user_id,
            JSON.stringify(u.role),
            JSON.stringify('teacher'),
            'O‘qituvchilik arizasi tasdiqlandi',
            a.id,
          ],
        );
      }
      await decide(c, {
        by: a.id,
        action: 'apply.approved',
        target: 'a:' + r.id,
        reason: x.text,
        data: { from: u.role },
      });
      await tell('ok', T('apply-ok.title'), T('apply-ok.text'), '/#ariza');
    } else {
      await decide(c, {
        by: a.id,
        action: 'apply.rejected',
        target: 'a:' + r.id,
        reason: x.text,
      });
      await tell('no', T('apply-no.title'), T('apply-no.text'), '/#ariza');
    }
    await c.query(
      `update teacher_applications
          set state = $2, answer = $3, decided_at = now(), decided_by = $4, updated_at = now(), v = v + 1,
              docs_until = now() + make_interval(days => doc_days) where id = $1`,
      [r.id, x.op === 'approve' ? 'approved' : 'rejected', x.text, a.id],
    );
  });
  if (x.op === 'approve')
    await audit('account.role_changed', a.id, who.user_id, { role: 'teacher' });
  pushLater();
  return applicationCase(a, x.id);
}

/** Hujjatlarni saqlash muddati: moliya bo'limi yopiq bo'lsa ham shu yerdan belgilanadi (o'sha bitta sozlama). */
export const termInput = z
  .object({
    op: z.literal('term'),
    days: z.number().int().min(1).max(3650),
    password: z.string().min(1).max(200),
    code: z.string().min(1).max(40),
  })
  .strict();
export async function saveTerm(a: Actor, x: z.infer<typeof termInput>) {
  await requireFinance(a);
  await reconfirm(a, x);
  await transaction(async (c) => {
    await c.query(
      `update finance_settings set data = data || jsonb_build_object('docDays', $1::int), v = v + 1,
              updated_at = now(), updated_by = $2`,
      [x.days, a.id],
    );
    await decide(c, { by: a.id, action: 'settings.changed', data: { docDays: x.days } });
  });
  return applicationsDesk(a);
}

/* ---------- ✅ «Bugungi ishlar» ---------- */
export async function applyWork(a: Actor, now: number) {
  if (a.role !== 'admin' || !mfaReady(a)) return [];
  const [rows, { docDays }] = await Promise.all([deskRows(false), financeSettings()]);
  // muddat belgilanmaguncha hech kim ariza yubora olmaydi — bu ham administratorning ishi
  const setup =
    !docDays && (await financeRight(a))
      ? [
          {
            key: 'a:muddat',
            section: 'applications' as const,
            title: 'O‘qituvchilik arizasi hali ochilmagan',
            detail: 'Hujjatlarni saqlash muddatini belgilang',
            at: now,
            status: 'Sozlash kerak',
            next: 'check' as const,
            href: '#ishlar/ariza',
          },
        ]
      : [];
  return [
    ...setup,
    ...rows.map((r) => ({
      key: 'a:' + r.id,
      section: 'applications' as const,
      title: `O‘qituvchilik arizasi: ${r.data.direction || r.data.specialty}`.slice(0, 160),
      detail: r.name,
      at: r.updated_at.getTime(),
      status: r.state === 'question' ? 'Ariza egasi javobini kutmoqda' : 'Tekshirish kutmoqda',
      next: r.state === 'question' ? ('check' as const) : ('approve' as const),
      href: '#ishlar/ariza/' + r.id,
      assignable: true,
      ...(r.state === 'sent' && now - r.updated_at.getTime() > DAY
        ? {
            urgent: `${Math.floor((now - r.updated_at.getTime()) / DAY)} kundan beri javob kutmoqda`,
          }
        : {}),
    })),
  ];
}
