import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import {
  SERVICE_KINDS,
  isProduct,
  type AdminMaker,
  type Maker,
  type MakerPage,
  type MyMaker,
  type ServiceOrder,
} from '../services';
import { administrator, check } from './auth';
import { dutyKey as keyOf, personSections, requireDuty, staffPeople } from './admin/duties';
import { journal } from './admin/journal';
import { editRecord, plain } from './admin/records';
import { makeImage, openImage } from './media-files';
import { siteGet, siteTransaction, siteUpdate } from './site-content';
import type { Stored } from './services';

/* 🧑‍🔧 14: ijrochining ochiq sahifasi — yo'nalishi, tasdiqlangan tajribasi, baholar soni va namunalari.
     serviceMakers/<ijrochi>            = {uid, name, kinds, want, ok, exp, samples, v}
     serviceRatings/<ijrochi>/<buyurtma> = {n, at, kind} — faqat yakunlangan buyurtma egasi, bir marta
     serviceSamples/<ijrochi>/<namuna>  = rasm (WebP, base64)
   Sahifa ijrochi o'zi so'raganda (want) va administrator tasdiqlaganda (ok) ochiladi; ism yoki yo'nalish o'zgarsa
   qayta tasdiqlanadi. Tajriba qatori administrator tekshirgandan keyingina ko'rinadi. Namuna uchta shart bilan ochiq:
   ishning egasi ruxsat bergan (yoki bu ijrochining o'z ishi), administrator «shaxsiy ma'lumotdan tozalangan» deb
   belgilagan va sahifa ochiq. Buyurtma fayli bu yerga HECH QACHON o'zi tushmaydi: namuna alohida rasm qilib yuklanadi
   va qayta yoziladi (EXIF, GPS qolmaydi). Egasi ruxsatini istalgan payt qaytarib oladi — namuna o'sha zahoti yopiladi. */
type Mark = { at: number; by: string };
type SampleRow = {
  title: string;
  kind: string;
  at: number;
  /** «<buyurtmachi>/<buyurtma>»; yo'q — ijrochining o'z ishi */
  order?: string;
  ask?: 'wait' | 'yes' | 'no';
  ready?: true;
  clean?: Mark;
};
type Row = {
  uid: string;
  name: string;
  kinds: string[];
  want?: boolean;
  ok?: Mark;
  exp?: Record<string, { text: string; at: number; ok?: Mark }>;
  samples?: Record<string, SampleRow>;
  v?: number;
};
type Rows = Record<string, Row>;
const ROOT = 'serviceMakers';
const RATINGS = 'serviceRatings';
export const SAMPLES = 'serviceSamples';
const SID = /^[a-z0-9]{6,20}$/;
const EXP_MAX = 10,
  SAMPLES_MAX = 12;
const id8 = () => randomUUID().replace(/-/g, '').slice(0, 10);
export const ratePath = (uid: string, order: string) => `${RATINGS}/${keyOf(uid)}/${order}`;
const readRows = async () => (await siteGet<Rows>(ROOT)) || {};

type Rates = Record<string, { n: number }>;
function score(list: Rates | undefined) {
  const n = Object.values(list || {})
    .map((x) => Number(x?.n))
    .filter((x) => x >= 1 && x <= 5);
  return {
    votes: n.length,
    ...(n.length ? { avg: Math.round((n.reduce((a, b) => a + b, 0) / n.length) * 10) / 10 } : {}),
  };
}
/** Hozir ham buyurtma bajarishga vakolatli xodimlar kaliti: vakolati olingan odamning sahifasi yopiladi. */
async function allowed() {
  return new Set(
    (await staffPeople())
      .filter((p) => personSections(p).includes('orders'))
      .map((p) => keyOf(p.id)),
  );
}
const toMaker = (key: string, r: Row, rates: Rates | undefined): Maker => ({
  id: key,
  name: r.name,
  kinds: r.kinds || [],
  ...score(rates),
});
/** Ochiq sahifalar ro'yxati (va egasiga ko'rsatish uchun hamma qatorlar). */
export async function makers(): Promise<{ list: Maker[]; rows: Rows }> {
  const rows = await readRows();
  const open = Object.entries(rows).filter(([, r]) => r?.want && r.ok);
  if (!open.length) return { list: [], rows };
  const [can, rates] = await Promise.all([
    allowed(),
    siteGet<Record<string, Rates>>(RATINGS).then((v) => v || {}),
  ]);
  return {
    rows,
    list: open
      .filter(([key]) => can.has(key))
      .map(([key, r]) => toMaker(key, r, rates[key]))
      .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name)),
  };
}
const shownSample = (s: SampleRow) => !!s.ready && !!s.clean && (!s.order || s.ask === 'yes');

/** Ijrochining ochiq sahifasi (faqat kirgan foydalanuvchiga). */
export async function makerPage(key: string): Promise<MakerPage> {
  const { list, rows } = await makers();
  const m = list.find((x) => x.id === key);
  check(m, 404, 'Ijrochi sahifasi topilmadi.');
  const r = rows[key];
  return {
    ...m!,
    exp: Object.values(r.exp || {})
      .filter((x) => x.ok)
      .sort((a, b) => a.at - b.at)
      .map((x) => x.text),
    samples: Object.entries(r.samples || {})
      .filter(([, s]) => shownSample(s))
      .sort(([, a], [, b]) => b.at - a.at)
      .map(([id, s]) => ({ id, title: s.title, kind: s.kind })),
  };
}

/* ---------- 🖼 namunaga ruxsat (ish egasi) ---------- */
/** Shu buyurtma bo'yicha egasidan so'ralgan namuna (rasmi yuklangan bo'lsa). */
export function sampleForOwner(rows: Rows, order: string): ServiceOrder['sample'] {
  for (const [key, r] of Object.entries(rows))
    for (const [id, s] of Object.entries(r?.samples || {}))
      if (s.order === order && s.ready && s.ask)
        return { id, exec: key, title: s.title, state: s.ask };
}
export async function sampleOwner(order: string, sid: string, ok: boolean, now = Date.now()) {
  void now;
  const rows = await readRows();
  const key = Object.keys(rows).find((k) => rows[k].samples?.[sid]?.order === order);
  check(key && SID.test(sid), 404, 'Bu buyurtma bo‘yicha namuna so‘ralmagan.');
  await siteTransaction<Row>(`${ROOT}/${key}`, (r) => {
    const s = r?.samples?.[sid];
    if (!r || s?.order !== order) return r;
    return { ...r, samples: { ...r.samples, [sid]: { ...s, ask: ok ? 'yes' : 'no' } } };
  });
}

/* ---------- ijrochining o'zi ---------- */
const orderDone = (s: Stored | null | undefined) => s?.status === 'done' && !isProduct(s.kind);
export async function myMaker(a: Actor): Promise<MyMaker> {
  await requireDuty(a, 'executor');
  const key = keyOf(a.id);
  const [r, rates, all] = await Promise.all([
    siteGet<Row>(`${ROOT}/${key}`),
    siteGet<Rates>(`${RATINGS}/${key}`),
    siteGet<Record<string, Record<string, Stored>>>('serviceOrders'),
  ]);
  const used = new Set(Object.values(r?.samples || {}).map((s) => s.order));
  return {
    id: key,
    name: r?.name || a.name || '',
    kinds: r?.kinds || [],
    want: !!r?.want,
    open: !!r?.ok && !!r.want,
    v: r?.v || 0,
    ...score(rates || undefined),
    exp: Object.entries(r?.exp || {})
      .sort(([, x], [, y]) => x.at - y.at)
      .map(([id, x]) => ({ id, text: x.text, ok: !!x.ok })),
    samples: Object.entries(r?.samples || {})
      .filter(([, s]) => s.ready)
      .sort(([, x], [, y]) => y.at - x.at)
      .map(([id, s]) => ({
        id,
        title: s.title,
        kind: s.kind,
        own: !s.order,
        ...(s.ask ? { ask: s.ask } : {}),
        clean: !!s.clean,
        shown: shownSample(s) && !!r?.ok && !!r.want,
      })),
    // namuna uchun: o'zi bajargan va yakunlangan buyurtmalar
    orders: Object.entries(all || {}).flatMap(([uk, list]) =>
      Object.entries(list || {})
        .filter(([id, s]) => s?.exec?.id === a.id && orderDone(s) && !used.has(uk + '/' + id))
        .map(([id, s]) => ({ ref: uk + '/' + id, title: String(s.title).slice(0, 120) })),
    ),
  };
}
const kindOk = async (ids: string[]) => {
  const own = (await siteGet<Record<string, { own?: boolean }>>('serviceCatalog')) || {};
  return ids.every((id) => SERVICE_KINDS.some((k) => k.id === id) || own[id]?.own);
};
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const myInput = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('page'),
      v: z.number().int().min(0),
      name: text(2, 80),
      kinds: z.array(z.string().max(40)).min(1).max(20),
      want: z.boolean(),
    })
    .strict(),
  z.object({ op: z.literal('expAdd'), text: text(5, 200) }).strict(),
  z.object({ op: z.literal('expDrop'), id: z.string().regex(SID) }).strict(),
  z.object({ op: z.literal('sampleDrop'), id: z.string().regex(SID) }).strict(),
]);
const blank = (a: Actor): Row => ({
  uid: a.id,
  name: (a.name || 'Ijrochi').slice(0, 80),
  kinds: [],
});
export async function makerAct(a: Actor, raw: unknown, now = Date.now()): Promise<MyMaker> {
  await requireDuty(a, 'executor');
  const v = myInput.parse(raw);
  const path = `${ROOT}/${keyOf(a.id)}`;
  if (v.op === 'page') {
    check(await kindOk(v.kinds), 400, 'Yo‘nalish topilmadi. Ro‘yxatni yangilang.');
    await editRecord<Row>(path, v.v, (r) => {
      const kinds = [...new Set(v.kinds)].sort();
      const same = r?.name === v.name && (r.kinds || []).slice().sort().join() === kinds.join();
      const { ok, ...rest } = r || blank(a);
      // ism yoki yo'nalish o'zgardi — administrator qayta ko'radi
      return { ...rest, name: v.name, kinds, want: v.want, ...(same && ok ? { ok } : {}) };
    });
  } else
    await editRecord<Row>(path, undefined, (r) => {
      const row = r || blank(a);
      if (v.op === 'expAdd') {
        check(
          Object.keys(row.exp || {}).length < EXP_MAX,
          409,
          `Tajriba ${EXP_MAX} qatordan oshmasin.`,
        );
        return { ...row, exp: { ...row.exp, [id8()]: { text: v.text, at: now } } };
      }
      if (v.op === 'expDrop') {
        const { [v.id]: _, ...exp } = row.exp || {};
        return { ...row, exp };
      }
      const { [v.id]: _, ...samples } = row.samples || {};
      return { ...row, samples };
    });
  if (v.op === 'sampleDrop') await siteUpdate({ [`${SAMPLES}/${keyOf(a.id)}/${v.id}`]: null });
  return myMaker(a);
}
/** Namuna rasmi: alohida yuklanadi (buyurtma fayli olinmaydi). order bo'lsa — egasidan ruxsat so'raladi. */
export async function saveSample(
  a: Actor,
  v: { title: string; kind: string; order: string },
  bytes: Buffer,
  now = Date.now(),
): Promise<{ my: MyMaker; owner?: string; title: string }> {
  await requireDuty(a, 'executor');
  const title = v.title.trim();
  check(title.length >= 3 && title.length <= 100, 400, 'Namuna nomini yozing (3–100 belgi).');
  check(await kindOk([v.kind]), 400, 'Yo‘nalishni tanlang.');
  let owner = '';
  if (v.order) {
    check(/^[A-Za-z0-9_-]{1,120}\/[a-z0-9]{6,40}$/.test(v.order), 400, 'Buyurtma topilmadi.');
    const s = await siteGet<Stored>('serviceOrders/' + v.order);
    check(
      s?.exec?.id === a.id && orderDone(s),
      404,
      'Faqat o‘zingiz bajargan va yakunlangan buyurtmadan namuna so‘raladi.',
    );
    owner = s!.uid;
  }
  const img = await makeImage(await openImage(bytes, { min: 200 }), { main: 1400, small: 640 });
  const key = keyOf(a.id),
    sid = id8();
  await editRecord<Row>(`${ROOT}/${key}`, undefined, (r) => {
    const row = r || blank(a);
    const list = Object.values(row.samples || {});
    check(list.length < SAMPLES_MAX, 409, `Namunalar ${SAMPLES_MAX} tadan oshmasin.`);
    check(!v.order || !list.some((s) => s.order === v.order), 409, 'Bu buyurtma uchun namuna bor.');
    return plain({
      ...row,
      samples: {
        ...row.samples,
        [sid]: {
          title,
          kind: v.kind,
          at: now,
          ready: true as const,
          ...(v.order ? { order: v.order, ask: 'wait' as const } : {}),
        },
      },
    });
  });
  await siteUpdate({ [`${SAMPLES}/${key}/${sid}`]: img.main.toString('base64') });
  return { my: await myMaker(a), title, ...(owner ? { owner } : {}) };
}
/** Rasmning o'zi: ochiq namuna — kirgan har kimga; hali ochilmagani — ijrochi, administrator va ish egasiga. */
export async function samplePicture(a: Actor, key: string, sid: string): Promise<Buffer> {
  check(/^[A-Za-z0-9_-]{1,120}$/.test(key) && SID.test(sid), 404, 'Namuna topilmadi.');
  const { list, rows } = await makers();
  const s = rows[key]?.samples?.[sid];
  check(
    s?.ready &&
      ((shownSample(s) && list.some((m) => m.id === key)) ||
        rows[key].uid === a.id ||
        a.role === 'admin' ||
        s.order?.split('/')[0] === keyOf(a.id)),
    404,
    'Namuna topilmadi.',
  );
  const data = await siteGet<string>(`${SAMPLES}/${key}/${sid}`);
  check(typeof data === 'string', 404, 'Namuna topilmadi.');
  return Buffer.from(data!, 'base64');
}

/* ---------- administrator ---------- */
export async function makersAdmin(a: Actor): Promise<AdminMaker[]> {
  administrator(a);
  const [rows, can, rates] = await Promise.all([
    readRows(),
    allowed(),
    siteGet<Record<string, Rates>>(RATINGS).then((v) => v || {}),
  ]);
  return Object.entries(rows)
    .filter(([, r]) => r?.uid)
    .map(([key, r]) => ({
      ...toMaker(key, r, rates[key]),
      want: !!r.want,
      ok: !!r.ok,
      can: can.has(key),
      v: r.v || 0,
      exp: Object.entries(r.exp || {})
        .sort(([, x], [, y]) => x.at - y.at)
        .map(([id, x]) => ({ id, text: x.text, ok: !!x.ok })),
      samples: Object.entries(r.samples || {})
        .filter(([, s]) => s.ready)
        .sort(([, x], [, y]) => y.at - x.at)
        .map(([id, s]) => ({
          id,
          title: s.title,
          kind: s.kind,
          own: !s.order,
          ...(s.ask ? { ask: s.ask } : {}),
          clean: !!s.clean,
          shown: shownSample(s) && !!r.ok && !!r.want,
        })),
    }))
    .sort((x, y) => Number(waits(y)) - Number(waits(x)) || x.name.localeCompare(y.name));
}
/** Administratordan ish kutilyaptimi: sahifa so'ralgan, tekshirilmagan tajriba yoki ruxsat olingan namuna. */
export const waits = (m: AdminMaker) =>
  m.can &&
  m.want &&
  (!m.ok ||
    m.exp.some((x) => !x.ok) ||
    m.samples.some((s) => !s.clean && (s.own || s.ask === 'yes')));
const adminInput = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('open'),
      id: z.string().max(120),
      v: z.number().int(),
      ok: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal('exp'),
      id: z.string().max(120),
      x: z.string().regex(SID),
      ok: z.boolean(),
    })
    .strict(),
  z
    .object({
      op: z.literal('sample'),
      id: z.string().max(120),
      x: z.string().regex(SID),
      ok: z.boolean(),
    })
    .strict(),
]);
export async function makersAct(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const v = adminInput.parse(raw);
  check(/^[A-Za-z0-9_-]{1,120}$/.test(v.id), 404, 'Ijrochi topilmadi.');
  const mark: Mark = { at: now, by: (a.name || a.id).slice(0, 80) };
  let uid = '';
  await editRecord<Row>(`${ROOT}/${v.id}`, v.op === 'open' ? v.v : undefined, (r) => {
    check(r?.uid, 404, 'Ijrochi topilmadi.');
    uid = r!.uid;
    if (v.op === 'open') {
      check(!v.ok || r!.want, 409, 'Ijrochi sahifasini ko‘rsatishni so‘ramagan.');
      const { ok: _, ...rest } = r!;
      return v.ok ? { ...rest, ok: mark } : rest;
    }
    if (v.op === 'exp') {
      const x = r!.exp?.[v.x];
      check(x, 404, 'Tajriba qatori topilmadi.');
      const { ok: _, ...rest } = x!;
      return { ...r!, exp: { ...r!.exp, [v.x]: v.ok ? { ...rest, ok: mark } : rest } };
    }
    const s = r!.samples?.[v.x];
    check(s, 404, 'Namuna topilmadi.');
    check(!v.ok || !s!.order || s!.ask === 'yes', 409, 'Ish egasi hali ruxsat bermagan.');
    const { clean: _, ...rest } = s!;
    return { ...r!, samples: { ...r!.samples, [v.x]: v.ok ? { ...rest, clean: mark } : rest } };
  });
  await journal(a, 'services', `maker:${v.op}${v.ok ? '' : ':off'}`, v.id, [], now);
  return { uid, makers: await makersAdmin(a) };
}

/** Hisob o'chirilganda: ijrochining sahifasi, namunalari va baholari; ish egasi o'chsa — uning ishidan namuna. */
export async function forgetMaker(key: string) {
  const patch: Record<string, unknown> = {
    [`${ROOT}/${key}`]: null,
    [`${RATINGS}/${key}`]: null,
    [`${SAMPLES}/${key}`]: null,
  };
  for (const [k, r] of Object.entries(await readRows()))
    if (k !== key)
      for (const [sid, s] of Object.entries(r?.samples || {}))
        if (s.order?.startsWith(key + '/')) {
          patch[`${ROOT}/${k}/samples/${sid}`] = null;
          patch[`${SAMPLES}/${k}/${sid}`] = null;
        }
  return patch;
}
