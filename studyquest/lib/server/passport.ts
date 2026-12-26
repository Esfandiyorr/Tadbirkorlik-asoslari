import 'server-only';
import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { achievementsOf } from '../achievements';
import type { Task } from '../admin/tasks';
import {
  CV_LANGS,
  CV_TITLE,
  EMPTY_ITEM,
  EMPTY_PASSPORT,
  fillOf,
  fitPick,
  goodLink,
  goodMonth,
  hasField,
  inOrder,
  ITEM_KINDS,
  LANG_LEVELS,
  LIMITS,
  portfolioOf,
  PROOF_TYPES,
  PURPOSES,
  SECTION_KEYS,
  SHARE_DAYS,
  SHARE_TOKEN,
  SKILL_LEVELS,
  type CvDraft,
  type CvSetup,
  type ItemData,
  type ItemKind,
  type ItemState,
  type PassportCase,
  type PassportItem,
  type PassportLearning,
  type PassportProfile,
  type PassportSources,
  type PassportView,
  type Pick,
  type Portfolio,
  type SectionKey,
  type ShareState,
} from '../passport';
import { courseTotals } from '../points';
import type { Actor, Data } from '../types';
import { dutiesOf } from './admin/duties';
import { moduleOff } from './admin/gate';
import { staleMessage } from './admin/records';
import { ApiError, check } from './auth';
import { notifyTexts } from './cms/notify';
import { decide, newKey, rowsOf, type Db } from './commerce/core';
import { notice, pushLater } from './commerce/notices';
import { commerceOn } from './commerce/on';
import { renderCv, type CvPdf } from './cv-pdf';
import { cvDocument } from './cv-document';
import { myCerts } from './exam';
import { repository } from './repository';
import { studyOf } from './search-sources';
import { closedFor } from './student-limits';
import { mfaReady, mfaRequiredMessage } from './unistay/access';
import { audit } from './unistay/audit';
import { query, transaction } from './unistay/db';
import { FileRejected, antivirusScan, inspectFile } from './unistay/file-check';
import { fileStore } from './unistay/files';
import { ownPoints } from './unistay/lesson-points';
import { open, seal } from './unistay/secret-box';

/* 🪪 19 (modul «passport»): yutuqlar pasporti, CV va ulashish havolasi.
   - Ball, sertifikat, yakunlangan kurs va yutuq o'z manbasidan o'qiladi (exam.ts, lesson-points.ts, search-sources.ts,
     lib/achievements.ts) — bu yerda nusxasi ham, yangi sertifikat ham yaratilmaydi. Ball, foiz va guruh faqat egasiga.
   - O'zi kiritgan yozuv «UniStay tasdiqlagan» bo'lmaydi: buning uchun egasi hujjat bilan yuboradi, vakolatli xodim
     (2FA bilan) hujjatni ochib solishtiradi. O'z yozuvini hech kim tasdiqlamaydi. Tahrir tasdiqni bekor qiladi.
   - CV PDF har safar shu yerda yasaladi va saqlanmaydi. CV qoralamasi faqat egasiniki (user_id har so'rovda).
   - Havola: boshida yo'q. Ro'yxatga kirmagan yozuv chiqmaydi, egasi avval ommaviy nusxani ko'radi (sign — serverda
     tekshiriladi). Kalit 256 bitli, bazada xeshi va shifrlangani; yopilgach shu zahoti hech narsa ochilmaydi.
   - Sertifikat QR'i boshqa narsa (exam.ts examCert): u portfolioni ochmaydi, havola yopilsa ham ishlayveradi. */
export const passportOn = () => commerceOn('passport');
export const PROOF_FILE = 'passport';
export type Upload = { name: string; body: Buffer };
const DAY = 86400_000;
const ms = (d: Date | null) => (d ? d.getTime() : null);
const stale = () => new ApiError(409, staleMessage, 'STALE');
const gone = (what = 'Yozuv topilmadi.') => new ApiError(404, what);

type StoredProof = { id: string; name: string; type: string; size: number };
type ItemRow = {
  id: string;
  user_id: string;
  kind: ItemKind;
  data: ItemData;
  file: StoredProof | null;
  state: ItemState;
  note: string;
  sent_at: Date | null;
  checked_at: Date | null;
  v: number;
};
const itemOf = (r: ItemRow): PassportItem => ({
  id: r.id,
  kind: r.kind,
  data: { ...EMPTY_ITEM, ...r.data },
  state: r.state,
  note: r.note,
  checkedAt: ms(r.checked_at),
  file: r.file && { id: r.file.id, name: r.file.name, size: r.file.size },
  v: r.v,
});

/* ---------- 📥 manbalar ---------- */
type Gathered = {
  s: PassportSources;
  v: number;
  learning: PassportLearning | null;
  lost: PassportView['lost'];
};
/** need berilsa — faqat o'sha bo'limlarga kerakli manbalar o'qiladi (ommaviy sahifa va PDF uchun). */
async function gather(a: Actor, need?: Set<SectionKey>): Promise<Gathered> {
  const wants = (...k: SectionKey[]) => !need || k.some((x) => need.has(x));
  const lost: PassportView['lost'] = [];
  const safe = async <T>(name: PassportView['lost'][number], load: () => Promise<T>) => {
    try {
      return await load();
    } catch {
      console.error('Passport source failed:', name);
      lost.push(name);
      return null;
    }
  };
  const [[own], rows, certs, learn] = await Promise.all([
    query<{ data: Partial<PassportProfile>; v: number }>(
      'select data, v from passports where user_id = $1',
      [a.id],
    ),
    query<ItemRow>(
      'select * from passport_items where user_id = $1 order by created_at, id limit 200',
      [a.id],
    ),
    wants('cert') && !moduleOff('exam') ? safe('certs', () => myCerts(a)) : [],
    wants('course', 'award') ? safe('learning', () => learned(a)) : null,
  ]);
  return {
    s: {
      name: a.name,
      profile: { ...EMPTY_PASSPORT, ...own?.data },
      items: inOrder(rows.map(itemOf)),
      certs: (certs || []).map(({ id, at, course, off }) => ({
        id,
        at,
        course,
        ...(off ? { off } : {}),
      })),
      courses: learn?.courses || [],
      awards: learn?.awards || [],
    },
    v: own?.v || 0,
    learning: learn?.learning || null,
    lost,
  };
}
/** Yakunlangan kurslar, 15 ta yutuqdan olinganlari va ball — sayt ko'rsatadigan qoidaning o'zi bilan. */
async function learned(a: Actor) {
  const [study, own, repo, closed] = await Promise.all([
    studyOf(a),
    a.role === 'student' ? ownPoints(a) : null,
    repository(),
    closedFor(a),
  ]);
  const earned = await repo.find('userAchievements', 'userId', a.id);
  const d = {
    courses: study.courses.map((x) => x.course),
    lessons: study.lessons.map((x) => x.lesson),
    user: { ...a, ...own },
    earned: earned.map((x) => String(x.badgeId)),
  } as unknown as Data;
  const totals = courseTotals(d);
  const badges = a.role === 'student' && !closed.includes('badges');
  return {
    courses: study.courses.flatMap(({ course }) => {
      // tayyorlanayotgan (hali yo'q) mashg'ulot hisobga kirmaydi
      const all = study.lessons.filter((l) => l.lesson.courseId === course.id && !l.lesson.draft);
      return all.length && all.every((l) => l.done) ? [{ id: course.id, title: course.title }] : [];
    }),
    awards: badges
      ? achievementsOf(d)
          .filter((x) => x.value >= x.goal)
          .map(({ id, name }) => ({ id, name }))
      : [],
    learning:
      own && ((own.academicPoints ?? totals.points) > 0 || totals.started > 0)
        ? {
            points: own.academicPoints ?? totals.points,
            max: totals.max,
            read: totals.read,
            lessons: totals.lessons,
          }
        : null,
  };
}

type CvRow = { id: string; title: string; data: CvSetup; updated_at: Date; v: number };
type LinkRow = {
  id: string;
  user_id: string;
  token_box: string;
  data: Pick;
  expires_at: Date | null;
  created_at: Date;
  v: number;
};
const BOX = 'passport-link';
const hashOf = (token: string) =>
  createHash('sha256')
    .update('portfolio:' + token)
    .digest('hex');
function shareOf(r: LinkRow, g: Gathered, now: number): ShareState {
  let token = '';
  try {
    token = open(BOX, r.token_box);
  } catch {
    // server kaliti almashgan: eski havola ishlayveradi, lekin qayta ko'rsatib bo'lmaydi — «Yangilash» yetadi
  }
  return {
    id: r.id,
    token,
    pick: g.lost.length ? r.data : fitPick(g.s, r.data),
    at: r.created_at.getTime(),
    until: ms(r.expires_at),
    over: !!r.expires_at && r.expires_at.getTime() <= now,
    v: r.v,
  };
}
export async function passportView(a: Actor, now = Date.now()): Promise<PassportView> {
  const [g, cvs, [link]] = await Promise.all([
    gather(a),
    query<CvRow>('select * from passport_cvs where user_id = $1 order by created_at', [a.id]),
    query<LinkRow>('select * from passport_links where user_id = $1 and closed_at is null', [a.id]),
  ]);
  return {
    ...g.s,
    v: g.v,
    learning: g.learning,
    lost: g.lost,
    cvs: cvs.map((r): CvDraft => ({
      id: r.id,
      title: r.title,
      // o'qib bo'lmagan manba tanlovni buzmasin: u paytda saqlangan ro'yxat o'z holicha qoladi
      setup: g.lost.length ? r.data : fitPick(g.s, r.data),
      at: r.updated_at.getTime(),
      v: r.v,
    })),
    share: link ? shareOf(link, g, now) : null,
  };
}
/** Bosh sahifa: necha foiz to'ldirilgan. Hech narsa yo'q bo'lsa — null. */
export async function passportFill(a: Actor) {
  const { s, lost } = await gather(a);
  return lost.length ? null : fillOf(s).percent;
}
/** Shaxsiy kabinet: foiz, tekshiruvdagi va qaytarilgan yozuvlar, havola holati. */
export async function passportMine(a: Actor, now = Date.now()) {
  const [{ s, lost }, [link]] = await Promise.all([
    gather(a),
    query<Omit<LinkRow, 'data'>>(
      'select id, expires_at from passport_links where user_id = $1 and closed_at is null',
      [a.id],
    ),
  ]);
  if (lost.length) throw new Error('passport');
  const n = (k: ItemState) => s.items.filter((i) => i.state === k).length;
  return {
    percent: fillOf(s).percent,
    waiting: n('sent'),
    back: n('back'),
    ...(link
      ? {
          link:
            link.expires_at && link.expires_at.getTime() <= now
              ? { over: true as const }
              : { until: ms(link.expires_at) },
        }
      : {}),
  };
}

/* ---------- ✍️ egasi ---------- */
const clean = (max: number) =>
  z
    .string()
    .max(max, `Matn juda uzun (ko‘pi bilan ${max} belgi).`)
    .transform((v) =>
      v
        .normalize('NFC')
        .replace(/\r\n?/g, '\n')
        // ko'rinmas boshqaruv va yo'nalish belgilari: ism va matnni boshqacha ko'rsatib qo'yishi mumkin
        .replace(
          /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,
          ' ',
        )
        .trim(),
    );
const oneLine = (max: number) => clean(max).transform((v) => v.replace(/\s+/g, ' '));
const link = oneLine(LIMITS.link).transform((v, ctx) => {
  const good = goodLink(v);
  if (v && !good) {
    ctx.addIssue({
      code: 'custom',
      message: 'Havolani tekshiring: https:// bilan boshlanadigan manzil bo‘lsin.',
    });
    return z.NEVER;
  }
  return good;
});
const month = z
  .string()
  .max(7)
  .refine((v) => !v || goodMonth(v), 'Sanani tekshiring: yil to‘rt xonali bo‘lsin.');
const profileData = z
  .object({
    name: oneLine(LIMITS.name),
    headline: oneLine(LIMITS.headline),
    about: clean(LIMITS.about),
    phone: oneLine(40).refine(
      (v) => !v || /^[+\d][\d ()+-]{4,}$/.test(v),
      'Telefon raqamini tekshiring.',
    ),
    email: oneLine(120).refine(
      (v) => !v || /^\S+@\S+\.\S+$/.test(v),
      'E-pochta manzilini tekshiring.',
    ),
    place: oneLine(120),
    link,
  })
  .strict();
const itemData = z
  .object({
    title: oneLine(LIMITS.title).pipe(z.string().min(2, 'Nomini yozing.')),
    org: oneLine(LIMITS.org),
    from: month,
    to: month,
    now: z.boolean(),
    text: clean(LIMITS.text),
    link,
    level: z.string().max(20),
  })
  .strict();
/** Turga kerak bo'lmagan maydon saqlanmaydi, sanalar tartibi tekshiriladi. */
function fitItem(kind: ItemKind, d: ItemData): ItemData {
  const dates = hasField(kind, 'dates'),
    day = hasField(kind, 'date');
  const levels: readonly string[] =
    kind === 'skill' ? SKILL_LEVELS : kind === 'language' ? LANG_LEVELS : [];
  const out: ItemData = {
    title: d.title,
    org: hasField(kind, 'org') ? d.org : '',
    from: dates || day ? d.from : '',
    to: dates && !d.now ? d.to : '',
    now: dates && d.now,
    text: hasField(kind, 'text') ? d.text : '',
    link: hasField(kind, 'link') ? d.link : '',
    level: levels.includes(d.level) ? d.level : '',
  };
  check(!(out.to || out.now) || out.from, 400, 'Boshlangan sanani ham yozing.');
  // «2024» va «2024-09» solishtirilganda faqat umumiy qismi taqqoslanadi
  const n = Math.min(out.from.length, out.to.length);
  check(
    !out.to || out.from.slice(0, n) <= out.to.slice(0, n),
    400,
    'Tugagan sana boshlanganidan oldin.',
  );
  return out;
}
const ID = (p: string) =>
  z.string().regex(new RegExp(`^${p}_[A-Za-z0-9_-]{12,40}$`), 'Yozuv topilmadi.');
const V = z.number().int().min(0);
const pickShape = {
  headline: z.boolean(),
  contact: z
    .object({ phone: z.boolean(), email: z.boolean(), place: z.boolean(), link: z.boolean() })
    .strict(),
  sections: z
    .array(
      z
        .object({
          key: z.enum(SECTION_KEYS),
          on: z.boolean(),
          ids: z.array(z.string().max(60)).max(200),
        })
        .strict(),
    )
    .max(SECTION_KEYS.length),
};
const pick = z.object(pickShape).strict();
const setup = z
  .object({ ...pickShape, purpose: z.enum(PURPOSES), lang: z.enum(CV_LANGS) })
  .strict();
const days = z.number().refine((n) => (SHARE_DAYS as readonly number[]).includes(n));
export const mineInput = z.discriminatedUnion('op', [
  z.object({ op: z.literal('profile'), v: V, data: profileData }).strict(),
  z
    .object({
      op: z.literal('item'),
      /** null — yangi yozuv */
      id: ID('pi').nullable(),
      v: V,
      kind: z.enum(ITEM_KINDS),
      data: itemData,
    })
    .strict(),
  z.object({ op: z.literal('drop'), id: ID('pi') }).strict(),
  z.object({ op: z.literal('unfile'), id: ID('pi') }).strict(),
  z.object({ op: z.literal('send'), id: ID('pi'), v: V }).strict(),
  z.object({ op: z.literal('unsend'), id: ID('pi') }).strict(),
  z
    .object({
      op: z.literal('cv'),
      id: ID('cv').nullable(),
      v: V,
      title: oneLine(CV_TITLE).pipe(z.string().min(1, 'CV nomini yozing.')),
      setup,
    })
    .strict(),
  z.object({ op: z.literal('cv-drop'), id: ID('cv') }).strict(),
  /** ommaviy nusxani ko'rish: hech narsa ochilmaydi va saqlanmaydi */
  z.object({ op: z.literal('preview'), pick }).strict(),
  /** v — null: yangi havola; aks holda ochiq havolada ko'rinadigan yozuvlarni almashtirish */
  z
    .object({ op: z.literal('share'), v: V.nullable(), pick, days, sign: z.string().max(64) })
    .strict(),
  z.object({ op: z.literal('renew'), v: V, days }).strict(),
  z.object({ op: z.literal('close') }).strict(),
]);
const lockItem = async (c: Db, a: Actor, id: string) => {
  const [r] = await rowsOf<ItemRow>(
    c,
    'select * from passport_items where id = $1 and user_id = $2 for update',
    [id, a.id],
  );
  // begona yozuv borligi ham aytilmaydi
  if (!r) throw gone();
  return r;
};
const turn = (c: Db, a: Actor) =>
  c.query('select pg_advisory_xact_lock(hashtext($1))', ['passport:' + a.id]);
const CLEAR = `state = 'own', note = '', sent_at = null, checked_by = null, checked_at = null`;
const removeProof = (f: StoredProof | null) =>
  f
    ? fileStore()
        .remove(f.id)
        .catch(() => console.error('Passport file was not removed'))
    : undefined;
const same = (x: ItemData, y: ItemData) =>
  (Object.keys(EMPTY_ITEM) as (keyof ItemData)[]).every((k) => x[k] === y[k]);

export async function passportAct(a: Actor, x: z.infer<typeof mineInput>, now = Date.now()) {
  switch (x.op) {
    case 'preview': {
      const view = await publicCopy(a, x.pick);
      return { view, sign: signOf(view) };
    }
    case 'share':
      await share(a, x, now);
      break;
    case 'renew':
      await renew(a, x, now);
      break;
    case 'close':
      await closeLinks(a.id);
      break;
    case 'profile': {
      const { rowCount } = await transaction((c) =>
        c.query(
          x.v
            ? `update passports set data = $2, updated_at = now(), v = v + 1 where user_id = $1 and v = $3`
            : `insert into passports (user_id, data, v) values ($1, $2, $3 + 1) on conflict do nothing`,
          [a.id, JSON.stringify(x.data), x.v],
        ),
      );
      if (!rowCount) throw stale();
      break;
    }
    case 'item':
      await saveItem(a, x);
      break;
    case 'drop': {
      const file = await transaction(async (c) => {
        const r = await lockItem(c, a, x.id);
        await c.query('delete from passport_items where id = $1', [x.id]);
        return r.file;
      });
      await removeProof(file);
      break;
    }
    case 'unfile': {
      const file = await transaction(async (c) => {
        const r = await lockItem(c, a, x.id);
        check(r.state !== 'sent', 409, SENT);
        await c.query(
          'update passport_items set file = null, updated_at = now(), v = v + 1 where id = $1',
          [x.id],
        );
        return r.file;
      });
      await removeProof(file);
      break;
    }
    case 'send':
      await transaction(async (c) => {
        await turn(c, a);
        const r = await lockItem(c, a, x.id);
        if (r.v !== x.v) throw stale();
        check(r.state !== 'sent', 409, 'Bu yozuv allaqachon tekshiruvda.');
        check(r.state !== 'ok', 409, 'Bu yozuv tasdiqlangan.');
        check(r.file, 409, 'Avval tasdiqlovchi hujjatni qo‘shing: PDF yoki rasm.');
        const [n] = await rowsOf<{ n: string }>(
          c,
          `select count(*) as n from passport_items where user_id = $1 and state = 'sent'`,
          [a.id],
        );
        check(Number(n.n) < 10, 409, 'Bir vaqtda ko‘pi bilan 10 ta yozuv tekshiruvda turadi.');
        await c.query(
          `update passport_items set state = 'sent', note = '', sent_at = now(), checked_by = null, checked_at = null,
                  updated_at = now(), v = v + 1 where id = $1`,
          [x.id],
        );
      });
      break;
    case 'unsend':
      await transaction(async (c) => {
        const r = await lockItem(c, a, x.id);
        check(r.state === 'sent', 409, 'Bu yozuv tekshiruvda emas.');
        await c.query(
          `update passport_items set ${CLEAR}, updated_at = now(), v = v + 1 where id = $1`,
          [x.id],
        );
      });
      break;
    case 'cv':
      await saveCv(a, x);
      break;
    case 'cv-drop': {
      const r = await query<{ id: string }>(
        'delete from passport_cvs where id = $1 and user_id = $2 returning id',
        [x.id, a.id],
      );
      if (!r.length) throw gone('CV topilmadi.');
      break;
    }
  }
  return passportView(a, now);
}
const SENT = 'Yozuv tekshiruvda. O‘zgartirish uchun avval uni qaytarib oling.';
async function saveItem(a: Actor, x: Extract<z.infer<typeof mineInput>, { op: 'item' }>) {
  const data = fitItem(x.kind, x.data);
  await transaction(async (c) => {
    await turn(c, a);
    if (x.id === null) {
      const [n] = await rowsOf<{ n: string }>(
        c,
        'select count(*) as n from passport_items where user_id = $1',
        [a.id],
      );
      check(Number(n.n) < LIMITS.items, 409, `Ko‘pi bilan ${LIMITS.items} ta yozuv qo‘shiladi.`);
      await c.query(
        'insert into passport_items (id, user_id, kind, data) values ($1, $2, $3, $4)',
        [newKey('pi_'), a.id, x.kind, JSON.stringify(data)],
      );
      return;
    }
    const r = await lockItem(c, a, x.id);
    if (r.v !== x.v) throw stale();
    check(r.kind === x.kind, 409, 'Yozuv turi o‘zgarmaydi: yangisini qo‘shing.');
    check(r.state !== 'sent', 409, SENT);
    if (same({ ...EMPTY_ITEM, ...r.data }, data)) return;
    // tasdiq aynan o'sha matnga berilgan edi: o'zgargan yozuv yana «o'zi kiritgan» bo'ladi
    await c.query(
      `update passport_items set data = $2, ${CLEAR}, updated_at = now(), v = v + 1 where id = $1`,
      [x.id, JSON.stringify(data)],
    );
  });
}
async function saveCv(a: Actor, x: Extract<z.infer<typeof mineInput>, { op: 'cv' }>) {
  // faqat o'z yozuvlarining belgilari saqlanadi
  const { s, lost } = await gather(a);
  const data = JSON.stringify(lost.length ? x.setup : fitPick(s, x.setup));
  await transaction(async (c) => {
    await turn(c, a);
    if (x.id === null) {
      const [n] = await rowsOf<{ n: string }>(
        c,
        'select count(*) as n from passport_cvs where user_id = $1',
        [a.id],
      );
      check(Number(n.n) < LIMITS.cvs, 409, `Ko‘pi bilan ${LIMITS.cvs} ta CV saqlanadi.`);
      await c.query('insert into passport_cvs (id, user_id, title, data) values ($1, $2, $3, $4)', [
        newKey('cv_'),
        a.id,
        x.title,
        data,
      ]);
      return;
    }
    const [r] = await rowsOf<{ v: number }>(
      c,
      'select v from passport_cvs where id = $1 and user_id = $2 for update',
      [x.id, a.id],
    );
    if (!r) throw gone('CV topilmadi.');
    if (r.v !== x.v) throw stale();
    await c.query(
      'update passport_cvs set title = $2, data = $3, updated_at = now(), v = v + 1 where id = $1',
      [x.id, x.title, data],
    );
  });
}

/* ---------- 📎 tasdiqlovchi hujjat ---------- */
export const fileInput = z.object({ op: z.literal('file'), id: ID('pi') }).strict();
export async function addProof(a: Actor, id: string, f: Upload) {
  check(f.body.length <= LIMITS.file, 413, 'Fayl 5 MB dan oshmasin.');
  const type = (() => {
    try {
      return inspectFile(f.body, LIMITS.file).type;
    } catch (e) {
      if (e instanceof FileRejected) throw new ApiError(415, e.message, 'FILE_REJECTED');
      throw e;
    }
  })();
  if (!(PROOF_TYPES as readonly string[]).includes(type))
    throw new ApiError(415, 'PDF yoki rasm (JPG, PNG, WEBP) yuklang.', 'FILE_REJECTED');
  if ((await antivirusScan(f.body)) === 'infected')
    throw new ApiError(415, 'Faylda zararli kod topildi.', 'FILE_REJECTED');
  const room = async (c: Db) => {
    const r = await lockItem(c, a, id);
    check(hasField(r.kind, 'file'), 409, 'Bu turdagi yozuvga hujjat kerak emas.');
    check(r.state !== 'sent', 409, SENT);
    const [n] = await rowsOf<{ n: string }>(
      c,
      'select count(*) as n from passport_items where user_id = $1 and file is not null and id <> $2',
      [a.id, id],
    );
    check(Number(n.n) < LIMITS.files, 409, `Ko‘pi bilan ${LIMITS.files} ta hujjat yuklanadi.`);
    return r;
  };
  // joy avval tekshiriladi (ombor bekorga to'lmasin), keyin qulf ichida yana bir marta
  await transaction(room);
  const s = await fileStore().put({
    body: f.body,
    contentType: type,
    purpose: PROOF_FILE,
    ownerId: a.id,
  });
  const name = f.name.replace(/[\u0000-\u001f\u007f"\\/]/g, '_').slice(-120) || 'hujjat';
  let old: StoredProof | null;
  try {
    old = await transaction(async (c) => {
      await turn(c, a);
      const r = await room(c);
      // yangi hujjat hali solishtirilmagan
      await c.query(
        `update passport_items set file = $2, ${CLEAR}, updated_at = now(), v = v + 1 where id = $1`,
        [id, JSON.stringify({ id: s.id, name, type, size: s.size } satisfies StoredProof)],
      );
      return r.file;
    });
  } catch (e) {
    await fileStore()
      .remove(s.id)
      .catch(() => {});
    throw e;
  }
  await removeProof(old);
  return passportView(a);
}
/** Egasi — istalgan payt; tekshiruvchi — faqat tekshiruvda turganda (har ochilish auditda). */
export async function openProof(a: Actor, file: string) {
  const none = gone('Fayl topilmadi.');
  const [r] = await query<ItemRow>(`select * from passport_items where file->>'id' = $1`, [file]);
  if (!r?.file) throw none;
  if (r.user_id !== a.id) {
    if (r.state !== 'sent' || !(await isChecker(a))) throw none;
    requireMfa(a);
    await audit('passport.file', a.id, r.id);
  }
  const s = await fileStore().get(file);
  if (!s || s.meta.purpose !== PROOF_FILE) throw none;
  return { body: s.body, name: r.file.name, type: r.file.type };
}

/* ---------- 📄 PDF ---------- */
const recent = new Map<string, number[]>();
/** PDF yasash protsessorni band qiladi: bir odam daqiqasiga 20 martadan ko'p so'ray olmaydi. */
function paced(id: string, now: number) {
  if (recent.size > 2000) recent.clear();
  const list = (recent.get(id) || []).filter((t) => now - t < 60_000);
  check(list.length < 20, 429, 'Juda tez-tez so‘raldi. Bir daqiqadan keyin qayta urinib ko‘ring.');
  recent.set(id, [...list, now]);
}
export const pdfInput = z.object({ op: z.literal('pdf'), setup }).strict();
export async function cvPdf(
  a: Actor,
  v: CvSetup,
  origin: string,
  now = Date.now(),
): Promise<CvPdf & { name: string }> {
  paced(a.id, now);
  const view = await copyOf(a, v);
  const pdf = await renderCv(await cvDocument(view, v.lang, origin)).catch((e: Error) => {
    if (e.message === 'cv-too-long')
      throw new ApiError(409, 'CV juda uzun chiqdi. Ba’zi yozuvlarni olib tashlang.');
    throw e;
  });
  return { ...pdf, name: view.name };
}
/** Tanlangan nusxa. Manbani o'qib bo'lmasa — chala hujjat berilmaydi. */
async function copyOf(a: Actor, p: Pick): Promise<Portfolio> {
  const need = new Set(p.sections.filter((x) => x.on).map((x) => x.key));
  const { s, lost } = await gather(a, need);
  if (lost.length)
    throw new ApiError(
      503,
      'Ma’lumotlarning bir qismi olinmadi. Birozdan keyin qayta urinib ko‘ring.',
    );
  return portfolioOf(s, p);
}

/* ---------- 🔗 havola ---------- */
const signOf = (view: Portfolio) =>
  createHash('sha256').update(JSON.stringify(view)).digest('base64url');
async function publicCopy(a: Actor, p: Pick) {
  const view = await copyOf(a, p);
  check(view.sections.length, 400, 'Kamida bitta bo‘limni tanlang.');
  return view;
}
const untilOf = (n: number, now: number) => (n ? new Date(now + n * DAY) : null);
async function closeLinks(uid: string, c?: Db) {
  const sql = `update passport_links set closed_at = now(), token_box = null, updated_at = now(), v = v + 1
                where user_id = $1 and closed_at is null`;
  await (c ? c.query(sql, [uid]) : query(sql, [uid]));
}
async function openLink(c: Db, a: Actor, data: Pick, until: Date | null) {
  const token = randomBytes(32).toString('base64url');
  await c.query(
    `insert into passport_links (id, user_id, token_hash, token_box, data, expires_at)
     values ($1, $2, $3, $4, $5, $6)`,
    [newKey('pl_'), a.id, hashOf(token), seal(BOX, token), JSON.stringify(data), until],
  );
}
const lockLink = async (c: Db, a: Actor) =>
  (
    await rowsOf<LinkRow>(
      c,
      'select * from passport_links where user_id = $1 and closed_at is null for update',
      [a.id],
    )
  )[0];
async function share(
  a: Actor,
  x: Extract<z.infer<typeof mineInput>, { op: 'share' }>,
  now: number,
) {
  // egasi aynan shu nusxani ko'rgan bo'lishi kerak: ko'rgandan keyin yozuv o'zgargan bo'lsa — qayta ko'radi
  const view = await publicCopy(a, x.pick);
  if (signOf(view) !== x.sign)
    throw new ApiError(
      409,
      'Ommaviy nusxa o‘zgardi. Uni yana bir marta ko‘rib chiqing.',
      'PREVIEW',
    );
  await transaction(async (c) => {
    await turn(c, a);
    const r = await lockLink(c, a);
    if ((r?.v ?? null) !== x.v) throw stale();
    if (r)
      await c.query(
        'update passport_links set data = $2, expires_at = $3, updated_at = now(), v = v + 1 where id = $1',
        [r.id, JSON.stringify(x.pick), untilOf(x.days, now)],
      );
    else await openLink(c, a, x.pick, untilOf(x.days, now));
  });
}
/** Yangi manzil: eskisi shu zahoti yopiladi, ko'rinadigan yozuvlar ro'yxati o'zgarmaydi. */
async function renew(
  a: Actor,
  x: Extract<z.infer<typeof mineInput>, { op: 'renew' }>,
  now: number,
) {
  await transaction(async (c) => {
    await turn(c, a);
    const r = await lockLink(c, a);
    if (!r) throw gone('Havola topilmadi.');
    if (r.v !== x.v) throw stale();
    await closeLinks(a.id, c);
    await openLink(c, a, r.data, untilOf(x.days, now));
  });
}
export const LINK_CLOSED = 'Bu havola yopilgan yoki muddati tugagan.';
/** Mehmon uchun: kalit to'g'ri, havola ochiq, muddati bor va egasining hisobi ishlayotgan bo'lsa. Sababi aytilmaydi. */
export async function publicPortfolio(token: string, now = Date.now()): Promise<Portfolio> {
  const none = gone(LINK_CLOSED);
  if (!SHARE_TOKEN.test(token)) throw none;
  const [r] = await query<{
    data: Pick;
    id: string;
    role: Actor['role'];
    name: string;
    group_id: string | null;
    learner_type: Actor['learnerType'] | null;
  }>(
    `select l.data, u.id, u.role, u.display_name as name, u.group_id, u.learner_type
       from passport_links l join users u on u.id = l.user_id
      where l.token_hash = $1 and l.closed_at is null and u.status = 'active'
        and (l.expires_at is null or l.expires_at > to_timestamp($2 / 1000.0))`,
    [hashOf(token), now],
  );
  if (!r) throw none;
  return copyOf(
    {
      id: r.id,
      uid: r.id,
      role: r.role,
      name: r.name,
      classId: r.group_id || '',
      learnerType: r.learner_type || 'independent',
    },
    r.data,
  );
}

/* ---------- 👩‍💼 hujjatlarni tekshirish ---------- */
const isChecker = async (a: Actor) =>
  a.role === 'admin' || (await dutiesOf(a)).includes('passport-checker');
function requireMfa(a: Actor) {
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
}
async function checker(a: Actor) {
  check(await isChecker(a), 403, 'Bu bo‘limga ruxsat yo‘q.');
  requireMfa(a);
}
const QUEUE = `select i.*, u.display_name as name from passport_items i join users u on u.id = i.user_id
  where i.state = 'sent' and i.user_id <> $1 and u.status = 'active'`;
export async function passportDesk(a: Actor): Promise<{ list: PassportCase[] }> {
  await checker(a);
  const rows = await query<ItemRow & { name: string }>(QUEUE + ' order by i.sent_at limit 200', [
    a.id,
  ]);
  return {
    list: rows.map((r) => {
      const { id, kind, data, file, v } = itemOf(r);
      return { id, kind, data, file, v, name: r.name, at: ms(r.sent_at) || 0 };
    }),
  };
}
export const judgeInput = z.discriminatedUnion('op', [
  z.object({ op: z.literal('approve'), id: ID('pi'), v: V }).strict(),
  z
    .object({
      op: z.literal('return'),
      id: ID('pi'),
      v: V,
      text: clean(500).pipe(z.string().min(5, 'Sababini yozing — egasi uni ko‘radi.')),
    })
    .strict(),
]);
export async function passportJudge(a: Actor, x: z.infer<typeof judgeInput>) {
  await checker(a);
  const N = await notifyTexts();
  await transaction(async (c) => {
    const [r] = await rowsOf<ItemRow>(c, 'select * from passport_items where id = $1 for update', [
      x.id,
    ]);
    if (!r || r.state !== 'sent')
      throw new ApiError(409, 'Bu yozuv endi tekshiruvda emas.', 'STALE');
    check(r.user_id !== a.id, 403, 'O‘z yozuvingizni tasdiqlay olmaysiz.');
    if (r.v !== x.v) throw stale();
    const ok = x.op === 'approve';
    await c.query(
      `update passport_items set state = $2, note = $3, checked_by = $4, checked_at = now(), updated_at = now(),
              v = v + 1 where id = $1`,
      [x.id, ok ? 'ok' : 'back', ok ? '' : x.text, a.id],
    );
    await decide(c, {
      by: a.id,
      action: ok ? 'passport.approved' : 'passport.returned',
      target: 'pi:' + x.id,
      // sababda shaxsiy gap bo'lishi mumkin — tarixga matni emas, borligi yoziladi
      data: { kind: r.kind },
    });
    await notice(c, {
      key: `passport:${x.id}:${r.v}`,
      to: r.user_id,
      title: N(ok ? 'passport-ok.title' : 'passport-back.title'),
      body: N(ok ? 'passport-ok.text' : 'passport-back.text', {
        name: (r.data.title || '').slice(0, 90),
      }),
      url: '/#pasport',
    });
  });
  pushLater();
  return passportDesk(a);
}
/** «Bugungi ishlar»: tekshiruv kutayotgan yozuvlar. */
export async function passportWork(a: Actor): Promise<Omit<Task, 'v'>[]> {
  if (!mfaReady(a) || !(await isChecker(a))) return [];
  const rows = await query<ItemRow & { name: string }>(QUEUE + ' order by i.sent_at limit 100', [
    a.id,
  ]);
  return rows.map((r) => ({
    key: 'pi:' + r.id,
    section: 'passport' as const,
    title: `Yutuq hujjati: ${r.data.title}`.slice(0, 160),
    detail: r.name,
    at: ms(r.sent_at) || 0,
    href: '#ishlar/pasport/' + r.id,
    assignable: true,
    status: 'Hujjat bilan solishtirish kerak',
    next: 'check' as const,
  }));
}

/** Hisob o'chirilganda (fayllar accounts.ts da egasi bo'yicha o'chadi). */
export async function forgetPassportUser(c: Db, uid: string) {
  for (const t of ['passport_links', 'passport_cvs', 'passport_items', 'passports'])
    await c.query(`delete from ${t} where user_id = $1`, [uid]);
}
