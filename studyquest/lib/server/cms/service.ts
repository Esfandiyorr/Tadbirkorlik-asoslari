import 'server-only';
import { z } from 'zod';
import type { Actor, Lang } from '../../types';
import { ApiError, check } from '../auth';
import { staleMessage } from '../admin/records';
import { journal } from '../admin/journal';
import { dutyKey, requireChief, staffPeople } from '../admin/duties';
import { siteGet, normText, type TextEntry } from '../site-content';
import {
  ADMIN_PERMS,
  ANY,
  CMS_PERMS,
  LAYOUT_KEY,
  PERM_TITLE,
  THEME_ID,
  itemId,
  type CmsDraft,
  type CmsItem,
  type CmsPerm,
  type HistoryAction,
  type HistoryRow,
  type ImageValue,
  type ItemRef,
  type ItemValue,
  type LayoutValue,
} from '../../cms/types';
import { TEXTS, cleanText, defaultText, textDef, textProblem } from '../../cms/registry';
import { slotOf } from '../../cms/slots';
import { BASES, cleanLayout, specProblems } from '../../cms/theme';
import { cmsStore, historyId, type CmsTables } from './store';
import { cmsAccess, permMessage, requirePerm } from './access';
import { compile, rememberLive } from './live';
import { placeImage } from './media';

/* 🧩 10.1: kontent xizmati — qoralama, nashr, tiklash, standartga qaytarish, vakolat va holat.
   Qoidalar:
   - har element o'z kaliti bilan saqlanadi (lib/cms/registry.ts, lib/cms/slots.ts); ro'yxatda yo'q kalit rad etiladi;
   - qoralama bitta element uchun bitta (hamma administrator ko'radi). Boshqa odam shu orada o'zgartirgan bo'lsa,
     ustiga yozilmaydi — «to'qnashuv» qaytadi va ikkala matn ko'rsatiladi;
   - nashr — bitta tranzaksiya: element, tarix va saytga beriladigan nusxa birga yoziladi. Xato bo'lsa — hech narsa
     o'zgarmaydi, oldingi nashr ishlayveradi;
   - tiklash ham yangi nashr: tarix o'zgartirilmaydi va o'chirilmaydi;
   - matn faqat matn: HTML bajarilmaydi, o'zgaruvchilar ({name}) yo'qolmaydi. */

export const actorName = (a: Pick<Actor, 'id' | 'name'>) => (a.name || 'Xodim').slice(0, 80);
export const stale = () => new ApiError(409, staleMessage, 'STALE');

/* ---------- yordamchilar ---------- */
type Log = Omit<HistoryRow, 'id' | 'at' | 'by' | 'n' | 'rev'>;
/** Tranzaksiya ichidagi ish muhiti: nashr raqami, tarix qatorlari. */
export type Work = {
  t: CmsTables;
  now: number;
  /** shu tranzaksiyaning nashr raqami (birinchi so'ralganda oshadi) */
  rev: () => number;
  log: (row: Log) => void;
};
/** Hamma o'zgarish shu yerdan: bitta tranzaksiya, tarix va tayyor nashr birga. fn qayta chaqirilishi mumkin. */
export async function work<T>(a: Actor, fn: (w: Work) => T, now = Date.now()): Promise<T> {
  const r = await cmsStore().tx((t) => {
    const rows: Log[] = [];
    let rev = 0;
    const w: Work = {
      t,
      now,
      rev: () => {
        if (!rev) {
          rev = t.cfg.rev = (t.cfg.rev || 0) + 1;
          t.cfg.at = now;
        }
        return rev;
      },
      log: (row) => void rows.push(row),
    };
    const out = fn(w);
    t.live = compile(t, now);
    return {
      out: { out, live: t.live },
      log: rows.map((row) => ({
        ...row,
        id: historyId(t.cfg),
        at: now,
        by: a.id,
        n: actorName(a),
        rev: rev || t.cfg.rev,
      })),
    };
  });
  rememberLive(r.live);
  return r.out;
}
export const nextSeq = (w: Work) => (w.t.cfg.seq = (w.t.cfg.seq || 0) + 1);

const LANG = z.enum(['uz', 'en', 'ru']);
export const refInput = z.object({
  kind: z.enum(['text', 'image', 'layout']),
  key: z
    .string()
    .max(160)
    .regex(/^[a-z][A-Za-z0-9._-]*$/),
  lang: z.union([LANG, z.literal('*')]),
  design: z.string().max(40),
});
export const imageInput = z
  .object({
    media: z.string().max(240),
    crop: z
      .object({
        x: z.number().min(0).max(1),
        y: z.number().min(0).max(1),
        w: z.number().min(0.02).max(1),
        h: z.number().min(0.02).max(1),
      })
      .strict()
      .optional(),
    turn: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).optional(),
    focus: z
      .object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
      .strict()
      .optional(),
    alt: z.partialRecord(LANG, z.string().trim().max(200).transform(cleanText)).optional(),
  })
  // server o'zi to'ldiradigan maydonlar (src, small, w, h) brauzerdan qabul qilinmaydi
  .strip();

export function checkDesign(t: CmsTables, design: string) {
  if (design === ANY || (BASES as readonly string[]).includes(design)) return;
  check(THEME_ID.test(design) && t.themes[design], 400, 'Bunday dizayn yo‘q.');
}
/** Kalit va qiymatni tekshirish. Rasm qiymati alohida (placeImage) tayyorlanadi. */
function checkRef(r: ItemRef) {
  if (r.kind === 'text') {
    const d = textDef(r.key);
    check(d, 400, 'Bunday matn ro‘yxatda yo‘q.');
    check(
      r.lang !== '*' && defaultText(d!, r.lang as Lang),
      400,
      'Bu matn shu tilda ishlatilmaydi.',
    );
  } else {
    check(r.lang === '*', 400, 'Rasm va joylashuv tilga bog‘liq emas.');
    if (r.kind === 'image') check(slotOf(r.key), 400, 'Bunday rasm joyi yo‘q.');
    else
      check(
        r.key === LAYOUT_KEY && r.design !== ANY,
        400,
        'Bo‘limlar tartibi dizayn bo‘yicha saqlanadi.',
      );
  }
}
/** Element saytning hozirgi kodida bormi (yangi versiyada yozuv olib tashlangan bo'lishi mumkin). */
const known = (r: ItemRef) =>
  r.kind === 'text' ? !!textDef(r.key) : r.kind === 'image' ? !!slotOf(r.key) : true;
async function readValue(a: Actor, r: ItemRef, raw: unknown): Promise<ItemValue> {
  if (raw === null) return null;
  if (r.kind === 'text') {
    check(typeof raw === 'string' && raw.length <= 4000, 400, 'Matnni yozing.');
    const text = cleanText(raw as string),
      problem = textProblem(textDef(r.key)!, r.lang as Lang, text);
    check(!problem, 400, problem);
    return text;
  }
  if (r.kind === 'image') return placeImage(a, imageInput.parse(raw));
  const clean = cleanLayout(raw);
  check(
    JSON.stringify(clean) === JSON.stringify(raw),
    400,
    'Bo‘limlar tartibi noto‘g‘ri: majburiy bo‘limlar yashirilmaydi.',
  );
  return clean;
}
const same = (x: unknown, y: unknown) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);

const permOf = (kind: ItemRef['kind']): CmsPerm =>
  kind === 'text' ? 'text' : kind === 'image' ? 'image' : 'edit';
const pageOf = (r: ItemRef) =>
  r.kind === 'text' ? textDef(r.key)?.p : r.kind === 'image' ? slotOf(r.key)?.p : 'home';
/** Elementning amaldagi qiymati (shu dizayn uchun yozilgani); yaratilgan dizayn tartibi — dizayn ichida. */
function publishedOf(t: CmsTables, r: ItemRef): { value: ItemValue | undefined; v: number } {
  if (r.kind === 'layout' && THEME_ID.test(r.design)) {
    const th = t.themes[r.design],
      ver = th?.versions[th.versions.length - 1];
    return { value: ver?.spec.layout ?? th?.spec.layout ?? undefined, v: th?.v || 0 };
  }
  const x = t.items[itemId(r)];
  return { value: x?.value, v: x?.v || 0 };
}
/** Qiymatni nashrga yozish va tarixga qo'shish. */
function put(
  w: Work,
  a: Actor,
  r: ItemRef,
  value: ItemValue | undefined,
  action: HistoryAction,
  note = '',
) {
  const id = itemId(r),
    old = publishedOf(w.t, r).value,
    rev = w.rev();
  if (r.kind === 'layout' && THEME_ID.test(r.design)) {
    // yaratilgan dizaynda tartib dizaynning o'zida saqlanadi (bitta manba)
    const th = w.t.themes[r.design];
    check(th, 404, 'Dizayn topilmadi.');
    const layout = (value ?? null) as LayoutValue | null;
    th.spec = { ...th.spec, layout };
    const ver = th.versions[th.versions.length - 1];
    if (ver)
      th.versions = [
        ...th.versions,
        { n: ver.n + 1, at: w.now, by: a.id, n2: actorName(a), spec: { ...ver.spec, layout } },
      ].slice(-20);
    th.v = nextSeq(w);
    th.at = w.now;
  } else if (value === undefined) delete w.t.items[id];
  else
    w.t.items[id] = { ...ref(r), value, v: rev, at: w.now, by: a.id, n: actorName(a) } as CmsItem;
  const page = pageOf(r);
  w.log({
    action,
    kind: r.kind,
    key: r.key,
    ...(page ? { page } : {}),
    lang: r.lang,
    design: r.design,
    old: old === undefined ? { none: true } : old,
    new: value === undefined ? { none: true } : value,
    ...(note ? { note } : {}),
  });
}
const ref = (r: ItemRef): ItemRef => ({ kind: r.kind, key: r.key, lang: r.lang, design: r.design });
const isNone = (v: unknown) =>
  !!v && typeof v === 'object' && (v as { none?: boolean }).none === true;

/* ---------- eski tahrirlar (kalitlardan oldingi) ---------- */
export async function legacyTexts() {
  const all = (await siteGet<Record<string, TextEntry>>('texts')) || {};
  const byText = new Map<string, { key: string; lang: Lang }[]>();
  for (const d of TEXTS)
    for (const lang of ['uz', 'en', 'ru'] as const) {
      const s = defaultText(d, lang);
      if (!s) continue;
      const k = normText(s);
      const list = byText.get(k) || [];
      list.push({ key: d.key, lang });
      byText.set(k, list);
    }
  return Object.values(all)
    .filter((x) => x?.o && x.n)
    .map((x) => ({
      o: x.o,
      n: x.n,
      at: x.at,
      by: x.by || '',
      places: byText.get(normText(x.o)) || [],
    }))
    .sort((x, y) => (y.at || 0) - (x.at || 0));
}

/* ---------- amallar ---------- */
export const pick = z.object({ id: z.string().max(300), v: z.number().int().min(0) });
const input = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('draft'),
    items: z
      .array(
        refInput.extend({
          value: z.unknown(),
          /** oxirgi ko'rilgan qoralama versiyasi (0 — yo'q edi) */
          expect: z.number().int().min(0),
        }),
      )
      .min(1)
      .max(200),
  }),
  z.object({ op: z.literal('drop'), ids: z.array(pick).min(1).max(500) }),
  z.object({
    op: z.literal('publish'),
    ids: z
      .array(pick.extend({ base: z.number().int().min(0) }))
      .min(1)
      .max(500),
    note: z.string().trim().max(160).default(''),
  }),
  z.object({
    op: z.literal('restore'),
    h: z.string().max(80),
    side: z.enum(['old', 'new']),
    base: z.number().int().min(0),
  }),
  z.object({ op: z.literal('rollback'), rev: z.number().int().min(1) }),
  z.object({
    op: z.literal('reset'),
    items: z
      .array(refInput.extend({ base: z.number() }))
      .min(1)
      .max(200),
  }),
  z.object({ op: z.literal('mode'), mode: z.enum(['test', 'all', 'off']) }),
  z.object({
    op: z.literal('perms'),
    uid: z.string().min(1).max(160),
    perms: z.array(z.enum(CMS_PERMS)).max(CMS_PERMS.length),
  }),
  z.object({ op: z.literal('legacy') }),
]);

/** Kerakli vakolat so'rov ichidagi hamma element uchun bir marta tekshiriladi. */
export async function manageContent(a: Actor, raw: unknown, now = Date.now()) {
  const p = input.parse(raw);
  const access = await requirePerm(a, 'view');
  const need = (x: CmsPerm) => check(access.perms.includes(x), 403, permMessage(x));

  if (p.op === 'draft') {
    for (const x of p.items) need(permOf(x.kind));
    const legacy = new Set((await legacyTexts()).map((x) => x.o));
    const ready: (ItemRef & { value: ItemValue; expect: number })[] = [];
    for (const x of p.items) {
      checkRef(x);
      ready.push({ ...x, value: await readValue(a, x, x.value) });
    }
    return work(
      a,
      (w) => {
        const conflicts: { id: string; draft: CmsDraft | null }[] = [],
          saved: string[] = [];
        for (const x of ready) {
          checkDesign(w.t, x.design);
          const id = itemId(x),
            cur = w.t.drafts[id],
            pub = publishedOf(w.t, x);
          if ((cur?.v || 0) !== x.expect) {
            // bir xil qiymat yozilgan bo'lsa — to'qnashuv emas
            if (!cur || !same(cur.value, x.value)) conflicts.push({ id, draft: cur || null });
            continue;
          }
          // hozirgi holat bilan bir xil bo'lsa — qoralama kerak emas
          const d = x.kind === 'text' ? defaultText(textDef(x.key)!, x.lang as Lang) : undefined;
          const plain =
            pub.value === undefined &&
            (x.value === null || (x.kind === 'text' && x.value === d)) &&
            !(x.design === ANY && d && legacy.has(normText(d)));
          if (plain || (pub.value !== undefined && same(pub.value, x.value))) {
            delete w.t.drafts[id];
            saved.push(id);
            continue;
          }
          w.t.drafts[id] = {
            ...ref(x),
            // standart matnning o'zi yozilsa ham — «standart» deb saqlanadi
            value: x.kind === 'text' && x.value === d ? null : x.value,
            v: nextSeq(w),
            base: pub.v,
            at: now,
            by: a.id,
            n: actorName(a),
          } as CmsDraft;
          saved.push(id);
        }
        return { saved, conflicts };
      },
      now,
    );
  }

  if (p.op === 'drop')
    return work(
      a,
      (w) => {
        for (const x of p.ids) {
          const cur = w.t.drafts[x.id];
          if (!cur) continue;
          need(permOf(cur.kind));
          if (cur.v !== x.v) throw stale();
          delete w.t.drafts[x.id];
        }
        return {};
      },
      now,
    );

  if (p.op === 'publish') {
    need('publish');
    const r = await work(
      a,
      (w) => {
        const done: string[] = [];
        for (const x of p.ids) {
          const cur = w.t.drafts[x.id];
          // qoralama o'zgargan, o'chirilgan yoki element shu orada boshqa nashr olgan — hech narsa nashr qilinmaydi
          if (!cur || cur.v !== x.v || publishedOf(w.t, cur).v !== x.base) throw stale();
          check(
            known(cur),
            409,
            'Tanlanganlar ichida saytning yangi versiyasida olib tashlangan yozuv bor. «Qoralamalar»da uni o‘chiring.',
          );
          checkRef(cur);
          checkDesign(w.t, cur.design);
          put(
            w,
            a,
            cur,
            resetTo(w.t, cur, cur.value),
            cur.value === null ? 'reset' : 'publish',
            p.note,
          );
          delete w.t.drafts[x.id];
          done.push(cur.kind + ':' + cur.key);
        }
        return { rev: w.rev(), count: done.length, done };
      },
      now,
    );
    await journal(a, 'cms', 'publish', 'rev-' + r.rev, r.done);
    return { rev: r.rev, count: r.count };
  }

  if (p.op === 'restore') {
    need('restore');
    const row = await cmsStore().entry(p.h);
    check(row && ['text', 'image', 'layout'].includes(row.kind), 404, 'Tarixdagi yozuv topilmadi.');
    const r = refInput.parse(row) as ItemRef,
      value = p.side === 'old' ? row!.old : row!.new;
    checkRef(r);
    const out = await work(
      a,
      (w) => {
        checkDesign(w.t, r.design);
        if (publishedOf(w.t, r).v !== p.base) throw stale();
        put(w, a, r, isNone(value) ? undefined : (value as ItemValue), 'restore', row!.id);
        return { rev: w.rev() };
      },
      now,
    );
    await journal(a, 'cms', 'restore', r.key);
    return out;
  }

  if (p.op === 'rollback') {
    need('restore');
    const rows: HistoryRow[] = [];
    for (let before = ''; ;) {
      const page = await cmsStore().history({ rev: p.rev, before, limit: 200 });
      rows.push(...page.rows);
      if (!page.next || rows.length >= 1000) break;
      before = page.next;
    }
    const list = rows.filter((x) => ['text', 'image', 'layout'].includes(x.kind));
    check(list.length, 404, 'Bu nashrda ortga qaytariladigan matn yoki rasm yo‘q.');
    const out = await work(
      a,
      (w) => {
        let back = 0,
          skipped = 0;
        for (const row of list) {
          const r = refInput.parse(row) as ItemRef;
          const now = w.t.items[itemId(r)];
          // keyin yana o'zgargan element tegilmaydi — yangiroq ish yo'qolmaydi
          const untouched = now ? now.v === p.rev : isNone(row.new);
          if (!untouched || (r.kind === 'layout' && THEME_ID.test(r.design))) {
            skipped++;
            continue;
          }
          put(w, a, r, isNone(row.old) ? undefined : (row.old as ItemValue), 'restore', row.id);
          back++;
        }
        check(
          back,
          409,
          'Bu nashrdagi hamma element keyin yana o‘zgargan — ularni tarixdan alohida tiklang.',
        );
        return { rev: w.rev(), back, skipped };
      },
      now,
    );
    await journal(a, 'cms', 'rollback', 'rev-' + p.rev);
    return out;
  }

  if (p.op === 'reset') {
    need('restore');
    // koddan olib tashlangan elementning yozuvini ham tozalash mumkin
    p.items.filter(known).forEach(checkRef);
    const legacy = new Set((await legacyTexts()).map((x) => x.o));
    const out = await work(
      a,
      (w) => {
        for (const x of p.items) {
          if (publishedOf(w.t, x).v !== x.base) throw stale();
          put(w, a, x, resetTo(w.t, x, null, legacy), 'reset');
        }
        return { rev: w.rev() };
      },
      now,
    );
    await journal(a, 'cms', 'reset', p.items[0].key);
    return out;
  }

  if (p.op === 'mode') {
    await requireChief(a);
    await work(
      a,
      (w) => {
        const old = w.t.cfg.mode;
        if (old === p.mode) return;
        w.t.cfg.mode = p.mode;
        w.rev();
        w.log({ action: 'mode', kind: 'config', key: 'mode', old, new: p.mode });
      },
      now,
    );
    await journal(a, 'cms', 'mode', p.mode);
    return {};
  }

  if (p.op === 'perms') {
    await requireChief(a);
    const person = (await staffPeople()).find((x) => x.id === p.uid);
    check(person && !person.chief, 404, 'Xodim topilmadi.');
    const perms = CMS_PERMS.filter(
      (x) => p.perms.includes(x) && (person!.role === 'admin' || !ADMIN_PERMS.includes(x)),
    );
    check(
      !perms.length || perms.includes('view'),
      400,
      `Avval «${PERM_TITLE.view}» vakolatini bering.`,
    );
    await work(
      a,
      (w) => {
        const key = dutyKey(p.uid),
          old = w.t.cfg.perms[key]?.perms || [];
        // administratorda bo'sh ro'yxat — «kontentga ruxsat yo'q» degani, shuning uchun yozuv qoladi
        if (perms.length || person!.role === 'admin')
          w.t.cfg.perms[key] = { uid: p.uid, name: person!.name, perms, at: now };
        else delete w.t.cfg.perms[key];
        w.log({
          action: 'perms',
          kind: 'config',
          key: 'perms',
          old,
          new: perms,
          note: person!.name,
        });
      },
      now,
    );
    await journal(a, 'cms', 'perms', p.uid, perms);
    return {};
  }

  // eski tahrirlarni kalitlarga o'tkazish: qoralama bo'lib tushadi, eski yozuv o'chirilmaydi
  need('text');
  const old = (await legacyTexts()).filter((x) => x.places.length);
  const out = await work(
    a,
    (w) => {
      let added = 0;
      for (const x of old)
        for (const place of x.places) {
          const r: ItemRef = { kind: 'text', key: place.key, lang: place.lang, design: ANY },
            id = itemId(r);
          if (w.t.items[id] || w.t.drafts[id]) continue;
          const text = cleanText(x.n);
          if (textProblem(textDef(place.key)!, place.lang, text)) continue;
          w.t.drafts[id] = {
            ...r,
            value: text,
            v: nextSeq(w),
            base: 0,
            at: now,
            by: a.id,
            n: actorName(a),
          };
          added++;
        }
      return { added };
    },
    now,
  );
  await journal(a, 'cms', 'legacy', String(out.added));
  return out;
}
/** «Standartga qaytarish»: umumiy qatlamda eski tahrir bo'lsa — null belgisi qoladi (u ham qo'llanmasin); aks holda
    yozuv olib tashlanadi. Dizaynning o'z qiymati olib tashlansa — umumiy qiymat ko'rinadi. */
function resetTo(
  t: CmsTables,
  r: ItemRef,
  value: ItemValue,
  legacy?: Set<string>,
): ItemValue | undefined {
  if (value !== null) return value;
  if (r.kind !== 'text' || r.design !== ANY) return undefined;
  if (!legacy) return null;
  const def = textDef(r.key),
    d = def && defaultText(def, r.lang as Lang);
  return d && legacy.has(normText(d)) ? null : undefined;
}

/** Studiya uchun holat: qoralamalar, nashr qilinganlar, dizaynlar ro'yxati, rejalar va vakolatlar. */
export async function cmsState(a: Actor) {
  const access = await requirePerm(a, 'view');
  const t = await cmsStore().read();
  return {
    me: a.id,
    chief: access.chief,
    perms: access.perms,
    cfg: {
      mode: t.cfg.mode,
      rev: t.cfg.rev,
      at: t.cfg.at,
      // kimga qanday vakolat berilgani faqat bosh administratorga
      ...(access.chief ? { perms: Object.values(t.cfg.perms) } : {}),
    },
    items: Object.values(t.items),
    drafts: Object.entries(t.drafts).map(([id, d]) => ({ id, ...d })),
    legacy: (await legacyTexts()).map(({ o, n, at, by, places }) => ({ o, n, at, by, places })),
  };
}
export type CmsState = Awaited<ReturnType<typeof cmsState>>;

const historyInput = z.object({
  before: z.string().max(80).default(''),
  key: z.string().max(160).default(''),
  page: z.string().max(40).default(''),
  kind: z.string().max(20).default(''),
  rev: z.coerce.number().int().min(0).default(0),
});
export async function cmsHistory(a: Actor, raw: unknown) {
  await requirePerm(a, 'view');
  const q = historyInput.parse(raw);
  return cmsStore().history({ ...q, limit: 40 });
}
export { cmsAccess, specProblems, type ImageValue };
