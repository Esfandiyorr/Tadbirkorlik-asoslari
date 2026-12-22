import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../../types';
import { check } from '../auth';
import { journal } from '../admin/journal';
import { siteGet } from '../site-content';
import { readMedia } from '../media-files';
import { groupLimitKey } from '../../student-limits';
import { skinOf, type SkinDef } from '../../skins';
import {
  MEDIA_ID,
  PLAN_ID,
  THEME_ID,
  itemId,
  type CmsItem,
  type CmsPerm,
  type CmsPlan,
  type CmsTheme,
  type ImageValue,
  type ThemeAccess,
  type ThemeStatus,
} from '../../cms/types';
import {
  BASES,
  BASE_SPEC,
  COLOR_TITLE,
  SPEC_VERSION,
  cleanSpec,
  contrastIssues,
  specProblems,
  type ThemeBase,
  type ThemeSpec,
} from '../../cms/theme';
import { cleanText, defaultText, textDef, textProblem } from '../../cms/registry';
import { slotOf } from '../../cms/slots';
import { MEDIA_KEY } from '../../illustrations';
import { cmsStore, shortId, type CmsTables } from './store';
import { permMessage, requirePerm } from './access';
import { actorName, imageInput, nextSeq, stale, work, type Work } from './service';
import { placeImage, uploadMedia, versionNow } from './media';

/* 🎨 10.3: dizaynlar kutubxonasi, mavsumiy rejalar, eksport va import.
   - tayyor dizaynlar (Standart, Daftar) kodda va o'zgarmaydi: ulardan nusxa olinadi;
   - tahrir qoralamada (spec), saytga oxirgi nashr qilingan versiya (versions) chiqadi;
   - o'qib bo'lmaydigan ranglar (WCAG AA dan past) nashr qilinmaydi;
   - import faqat ro'yxatdagi maydonlarni qabul qiladi va har doim qoralama bo'lib ochiladi. */
const MAX_THEMES = 60;
const KEEP_VERSIONS = 20;

const name = z.string().trim().min(2, 'Dizaynga nom bering.').max(60).transform(cleanText);
const desc = z.string().trim().max(240).transform(cleanText);
const accessInput = z
  .object({
    mode: z.enum(['all', 'premium', 'admin', 'pilot', 'period']),
    groups: z.array(z.string().max(60)).max(30).optional(),
    from: z.number().int().min(0).optional(),
    to: z.number().int().min(0).optional(),
  })
  .strict();
function cleanAccess(x: z.infer<typeof accessInput>): ThemeAccess {
  if (x.mode === 'pilot') {
    const groups = Array.from(new Set((x.groups || []).map(groupLimitKey).filter(Boolean)));
    check(groups.length, 400, 'Sinov uchun kamida bitta guruh tanlang.');
    return { mode: 'pilot', groups };
  }
  if (x.mode === 'period') {
    check(x.from && x.to && x.to > x.from, 400, 'Boshlanish va tugash vaqtini to‘g‘ri kiriting.');
    return { mode: 'period', from: x.from, to: x.to };
  }
  return { mode: x.mode };
}
const id = z.string().regex(THEME_ID);
const v = z.number().int().min(0);
const input = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('theme.create'),
    from: z.string().max(40),
    name,
    desc: desc.default(''),
  }),
  z.object({
    op: z.literal('theme.save'),
    id,
    v,
    name: name.optional(),
    desc: desc.optional(),
    cover: imageInput.nullable().optional(),
    access: accessInput.optional(),
    spec: z.unknown().optional(),
  }),
  z.object({ op: z.literal('theme.publish'), id, v }),
  z.object({
    op: z.literal('theme.status'),
    id,
    v,
    status: z.enum(['published', 'off', 'archived']),
  }),
  z.object({ op: z.literal('theme.restore'), id, v, n: z.number().int().min(1) }),
  z.object({ op: z.literal('theme.import'), pack: z.unknown() }),
  z.object({
    op: z.literal('plan.save'),
    id: z.string().regex(PLAN_ID).optional(),
    v,
    title: z.string().trim().min(2, 'Nomini yozing.').max(80).transform(cleanText),
    design: z.string().max(40),
    start: z.number().int().min(1),
    end: z.number().int().min(1),
    audience: z.enum(['all', 'students', 'independent', 'teachers', 'premium', 'guests']),
    mode: z.enum(['offer', 'default']),
    banner: z.partialRecord(
      z.enum(['uz', 'en', 'ru']),
      z.string().trim().max(160).transform(cleanText),
    ),
    art: imageInput.nullable(),
    on: z.boolean(),
    /** vaqti boshqa reja bilan to'qnashishini ko'rib, tasdiqlagan */
    overlapOk: z.boolean().default(false),
  }),
  z.object({ op: z.literal('plan.delete'), id: z.string().regex(PLAN_ID), v }),
]);

/** Ro'yxatdagi versiyani aniqlash va eskirganini rad etish. */
function themeAt(w: Work, id: string, v: number) {
  const t = w.t.themes[id];
  check(t, 404, 'Dizayn topilmadi.');
  if (t.v !== v) throw stale();
  return t;
}
function touch(w: Work, t: CmsTheme, a: Actor) {
  t.v = nextSeq(w);
  t.at = w.now;
  t.by = a.id;
  t.n = actorName(a);
}
const summary = (t: CmsTheme) => ({
  name: t.name,
  status: t.status,
  access: t.access.mode,
  n: t.versions.at(-1)?.n || 0,
});
export function checkReadable(spec: ThemeSpec) {
  const bad = contrastIssues(spec).filter((x) => x.block);
  check(
    !bad.length,
    400,
    'Ranglar o‘qilmaydi: ' +
      bad
        .slice(0, 3)
        .map(
          (x) =>
            `${COLOR_TITLE[x.fg]} / ${COLOR_TITLE[x.bg]} (${x.mode === 'dark' ? 'qorong‘i' : 'yorug‘'} rejim) — ${x.ratio}, kerak ${x.need}`,
        )
        .join('; ') +
      '. Ranglarni to‘g‘rilab, qayta nashr qiling.',
  );
}
function readSpec(raw: unknown) {
  const bad = specProblems(raw);
  check(!bad.length, 400, 'Dizayn sozlamasi qabul qilinmadi: ' + bad.slice(0, 5).join(', '));
  return cleanSpec(raw);
}
const builtinSpec = (key: string): ThemeSpec => structuredClone(BASE_SPEC[key as ThemeBase]);

export async function manageThemes(a: Actor, raw: unknown, now = Date.now()) {
  const p = input.parse(raw);
  const access = await requirePerm(a, 'view');
  const need = (x: CmsPerm) => check(access.perms.includes(x), 403, permMessage(x));
  const saved = async (t: CmsTheme, action: string) => {
    await journal(a, 'cms', action, t.id);
    return { theme: await themeView(t) };
  };

  if (p.op === 'theme.create') {
    need('design');
    const t = await work(
      a,
      (w) => {
        check(
          Object.keys(w.t.themes).length < MAX_THEMES,
          409,
          'Dizaynlar juda ko‘p — keraksizini arxivlang.',
        );
        const src = w.t.themes[p.from],
          base = (BASES as readonly string[]).includes(p.from);
        check(src || base, 404, 'Nusxa olinadigan dizayn topilmadi.');
        const id = shortId('d');
        const spec = src ? structuredClone(src.spec) : builtinSpec(p.from);
        const own =
          w.t.items[itemId({ kind: 'layout', key: 'home.blocks', lang: '*', design: p.from })];
        if (!src && own?.value) spec.layout = structuredClone(own.value) as ThemeSpec['layout'];
        const t: CmsTheme = {
          id,
          name: p.name,
          desc: p.desc,
          // tayyor dizayndan nusxada muqova yo'q: namuna yangi dizaynning o'z ranglaridan chiziladi
          cover: src ? src.cover : null,
          access: { mode: 'admin' },
          status: 'draft',
          spec,
          versions: [],
          dirty: true,
          from: p.from,
          createdAt: now,
          by: a.id,
          n: actorName(a),
          at: now,
          v: 0,
        };
        touch(w, t, a);
        w.t.themes[id] = t;
        // shu dizayn uchun alohida qo'yilgan matn va rasmlar ham ko'chadi; asl dizaynga tegilmaydi
        for (const x of Object.values(w.t.items))
          if (x.design === p.from && x.kind !== 'layout') {
            const copy: CmsItem = { ...structuredClone(x), design: id, v: w.rev(), at: now };
            w.t.items[itemId(copy)] = copy;
          }
        w.log({ action: 'theme', kind: 'theme', key: id, old: { none: true }, new: summary(t) });
        return structuredClone(t);
      },
      now,
    );
    return saved(t, 'theme-create');
  }

  if (p.op === 'theme.save') {
    need('edit');
    const spec = p.spec === undefined ? undefined : readSpec(p.spec);
    const cover = p.cover ? await placeImage(a, p.cover) : p.cover;
    const rights = p.access && cleanAccess(p.access);
    // kimga ochilishi — saytdagi holatni o'zgartiradi, shuning uchun nashr huquqi kerak
    const t = await work(
      a,
      (w) => {
        const t = themeAt(w, p.id, p.v),
          old = summary(t);
        check(t.status !== 'archived', 409, 'Arxivdagi dizaynni avval arxivdan chiqaring.');
        if (rights && JSON.stringify(rights) !== JSON.stringify(t.access)) {
          if (t.status === 'published') need('publish');
          t.access = rights;
          w.rev();
        }
        if (p.name !== undefined) t.name = p.name;
        if (p.desc !== undefined) t.desc = p.desc;
        if (cover !== undefined) t.cover = cover;
        if (spec) {
          t.spec = spec;
          const live = t.versions.at(-1);
          t.dirty = !live || JSON.stringify(live.spec) !== JSON.stringify(spec);
        }
        touch(w, t, a);
        if (JSON.stringify(old) !== JSON.stringify(summary(t)))
          w.log({ action: 'theme', kind: 'theme', key: t.id, old, new: summary(t) });
        return structuredClone(t);
      },
      now,
    );
    return saved(t, 'theme-save');
  }

  if (p.op === 'theme.publish' || p.op === 'theme.restore') {
    need(p.op === 'theme.publish' ? 'publish' : 'restore');
    const t = await work(
      a,
      (w) => {
        const t = themeAt(w, p.id, p.v),
          old = summary(t);
        check(t.status !== 'archived', 409, 'Arxivdagi dizaynni avval arxivdan chiqaring.');
        if (p.op === 'theme.restore') {
          const from = t.versions.find((x) => x.n === p.n);
          check(from, 404, 'Bunday versiya yo‘q.');
          t.spec = structuredClone(from!.spec);
        }
        checkReadable(t.spec);
        const n = (t.versions.at(-1)?.n || 0) + 1;
        t.versions = [
          ...t.versions,
          { n, at: now, by: a.id, n2: actorName(a), spec: structuredClone(t.spec) },
        ].slice(-KEEP_VERSIONS);
        t.status = 'published';
        t.dirty = false;
        touch(w, t, a);
        w.rev();
        w.log({
          action: p.op === 'theme.restore' ? 'restore' : 'theme',
          kind: 'theme',
          key: t.id,
          old,
          new: summary(t),
          ...(p.op === 'theme.restore' ? { note: `${p.n}-versiyadan tiklandi` } : {}),
        });
        return structuredClone(t);
      },
      now,
    );
    return saved(t, p.op === 'theme.publish' ? 'theme-publish' : 'theme-restore');
  }

  if (p.op === 'theme.status') {
    need(p.status === 'archived' ? 'archive' : 'publish');
    const t = await work(
      a,
      (w) => {
        const t = themeAt(w, p.id, p.v),
          old = summary(t);
        if (t.status === 'archived') need('archive');
        let status: ThemeStatus = p.status;
        if (status !== 'archived' && !t.versions.length) status = 'draft';
        if (status === 'archived')
          check(
            !Object.values(w.t.plans).some((x) => x.design === t.id && x.on && x.end > now),
            409,
            'Bu dizayn rejalashtirilgan. Avval rejani o‘chiring.',
          );
        t.status = status;
        touch(w, t, a);
        w.rev();
        w.log({ action: 'theme', kind: 'theme', key: t.id, old, new: summary(t) });
        return structuredClone(t);
      },
      now,
    );
    return saved(t, 'theme-' + p.status);
  }

  if (p.op === 'theme.import') {
    need('design');
    return importTheme(a, p.pack, now);
  }

  need('publish');
  if (p.op === 'plan.delete') {
    await work(
      a,
      (w) => {
        const x = w.t.plans[p.id];
        check(x, 404, 'Reja topilmadi.');
        if (x.v !== p.v) throw stale();
        delete w.t.plans[p.id];
        w.rev();
        w.log({
          action: 'plan',
          kind: 'plan',
          key: p.id,
          old: planSummary(x),
          new: { none: true },
        });
      },
      now,
    );
    await journal(a, 'cms', 'plan-delete', p.id);
    return {};
  }

  check(p.end > p.start, 400, 'Tugash vaqti boshlanishidan keyin bo‘lsin.');
  check(p.end - p.start <= 400 * 86_400_000, 400, 'Reja ko‘pi bilan 400 kunga tuziladi.');
  const art = p.art ? await placeImage(a, p.art) : null;
  const out = await work(
    a,
    (w) => {
      const cur = p.id ? w.t.plans[p.id] : undefined;
      check(!p.id || cur, 404, 'Reja topilmadi.');
      if (cur && cur.v !== p.v) throw stale();
      if (!(BASES as readonly string[]).includes(p.design)) {
        const t = w.t.themes[p.design];
        check(t && t.status !== 'archived', 400, 'Dizaynni tanlang.');
        check(
          !p.on || t.status === 'published',
          409,
          'Avval dizaynni nashr qiling, keyin rejalashtiring.',
        );
      }
      const next: CmsPlan = {
        id: cur?.id || shortId('p'),
        title: p.title,
        design: p.design,
        start: p.start,
        end: p.end,
        audience: p.audience,
        mode: p.mode,
        banner: Object.fromEntries(Object.entries(p.banner).filter(([, s]) => s)),
        art,
        on: p.on,
        v: nextSeq(w),
        at: now,
        by: a.id,
        n: actorName(a),
      };
      const overlaps = next.on ? overlapping(next, Object.values(w.t.plans)) : [];
      // to'qnashuv saqlashdan oldin aytiladi; administrator bilib turib tasdiqlasa — saqlanadi
      if (overlaps.length && !p.overlapOk)
        return {
          overlaps: overlaps.map((x) => ({ id: x.id, title: x.title, start: x.start, end: x.end })),
        };
      w.t.plans[next.id] = next;
      w.rev();
      w.log({
        action: 'plan',
        kind: 'plan',
        key: next.id,
        design: next.design,
        old: cur ? planSummary(cur) : { none: true },
        new: planSummary(next),
      });
      return { plan: next };
    },
    now,
  );
  if ('plan' in out) await journal(a, 'cms', 'plan-save', out.plan!.id);
  return out;
}
const planSummary = (x: CmsPlan) => ({
  title: x.title,
  design: x.design,
  start: x.start,
  end: x.end,
  audience: x.audience,
  mode: x.mode,
  on: x.on,
});
const meets = (x: CmsPlan['audience'], y: CmsPlan['audience']) =>
  x === y ||
  x === 'all' ||
  y === 'all' ||
  (x === 'premium' && y !== 'guests') ||
  (y === 'premium' && x !== 'guests');
export const overlapping = (p: CmsPlan, all: CmsPlan[]) =>
  all.filter(
    (x) =>
      x.id !== p.id && x.on && x.start < p.end && p.start < x.end && meets(x.audience, p.audience),
  );

const coverOf = (key: string): ImageValue | null => {
  const src = skinOf(key)?.preview;
  return src ? { media: src, src } : null;
};

/* ---------- ko'rinish ---------- */
/** Har dizaynni nechta foydalanuvchi tanlagan. */
export async function skinUsers(): Promise<Record<string, number>> {
  const all = (await siteGet<Record<string, { skin?: string } | null>>('skinChoice')) || {};
  const out: Record<string, number> = {};
  for (const x of Object.values(all)) if (x?.skin) out[x.skin] = (out[x.skin] || 0) + 1;
  return out;
}
async function themeView(t: CmsTheme) {
  return view(t, await skinUsers());
}
const view = (t: CmsTheme, users: Record<string, number>) => ({
  ...t,
  users: users[t.id] || 0,
  versions: t.versions.map((x) => ({ n: x.n, at: x.at, by: x.n2 })).reverse(),
});
export type ThemeView = ReturnType<typeof view>;
const builtinView = (s: SkinDef, users: Record<string, number>) => ({
  id: s.key,
  name: s.key === 'asl' ? 'Standart' : s.name[0],
  desc: s.note[0],
  cover: s.preview,
  access: s.access === 'free' ? ('all' as const) : ('premium' as const),
  spec: builtinSpec(s.key),
  users: users[s.key] || 0,
});
export async function themesState(a: Actor) {
  await requirePerm(a, 'view');
  const [t, users] = await Promise.all([cmsStore().read(), skinUsers()]);
  return {
    builtins: BASES.map((k) => builtinView(skinOf(k)!, users)),
    themes: Object.values(t.themes)
      .sort((x, y) => y.at - x.at)
      .map((x) => view(x, users)),
    plans: Object.values(t.plans).sort((x, y) => y.start - x.start),
  };
}
export type ThemesState = Awaited<ReturnType<typeof themesState>>;

/* ---------- eksport va import ---------- */
export const PACK_KIND = 'unistay-dizayn';
export const PACK_VERSION = 1;
/** Paket hajmi so'rov chegarasidan (4 MB) oshmasin: rasmlar base64 da uchdan biriga kattalashadi. */
const PACK_IMAGES = 2_600_000;
export async function exportTheme(a: Actor, themeId: string) {
  await requirePerm(a, 'view');
  const t = await cmsStore().read();
  const x = t.themes[themeId];
  check(x || (BASES as readonly string[]).includes(themeId), 404, 'Dizayn topilmadi.');
  const spec = x ? x.spec : builtinSpec(themeId);
  const files: Record<string, { name: string; data: string }> = {};
  let size = 0,
    skipped = 0;
  const pack = async (v: ImageValue | null) => {
    if (!v) return null;
    if (!MEDIA_ID.test(v.media)) return { media: v.media, ...(v.focus ? { focus: v.focus } : {}) };
    const m = t.media[v.media],
      key = (v.src || '').split('/').pop() || '';
    const f = MEDIA_KEY.test(key) ? await readMedia(key) : null;
    if (!m || !f) return null;
    const file = createHash('sha256').update(f.bytes).digest('hex').slice(0, 24);
    if (!files[file]) {
      if (size + f.bytes.length > PACK_IMAGES) {
        skipped++;
        return null;
      }
      size += f.bytes.length;
      files[file] = { name: m.name, data: f.bytes.toString('base64') };
    }
    return { file, ...(v.focus ? { focus: v.focus } : {}), ...(v.alt ? { alt: v.alt } : {}) };
  };
  const texts: { key: string; lang: string; value: string }[] = [],
    images: { key: string; value: unknown }[] = [];
  for (const i of Object.values(t.items)) {
    if (i.design !== themeId) continue;
    if (i.kind === 'text' && typeof i.value === 'string')
      texts.push({ key: i.key, lang: i.lang, value: i.value });
    if (i.kind === 'image' && i.value) {
      const value = await pack(i.value as ImageValue);
      if (value) images.push({ key: i.key, value });
    }
  }
  const s = skinOf(themeId);
  return {
    kind: PACK_KIND,
    version: PACK_VERSION,
    compat: { spec: SPEC_VERSION, base: spec.base },
    design: {
      id: themeId,
      name: x ? x.name : s!.name[0],
      desc: x ? x.desc : s!.note[0],
      version: x?.versions.at(-1)?.n || 0,
      cover: await pack(x ? x.cover : coverOf(themeId)),
    },
    spec,
    texts,
    images,
    files,
    ...(skipped ? { skipped } : {}),
  };
}
const packImage = z
  .object({
    media: z.string().max(240).optional(),
    file: z
      .string()
      .regex(/^[0-9a-f]{24}$/)
      .optional(),
    focus: z.object({ x: z.number(), y: z.number() }).strict().optional(),
    alt: z.partialRecord(z.enum(['uz', 'en', 'ru']), z.string().max(200)).optional(),
  })
  .strict();
const packInput = z
  .object({
    kind: z.literal(PACK_KIND, 'Bu fayl UniStay dizayn paketi emas.'),
    version: z.number().int().min(1),
    compat: z.object({ spec: z.number().int(), base: z.enum(BASES) }).strict(),
    design: z
      .object({
        id: z.string().max(40),
        name,
        desc,
        version: z.number().int().min(0),
        cover: packImage.nullable(),
      })
      .strict(),
    spec: z.unknown(),
    texts: z
      .array(
        z
          .object({
            key: z.string().max(160),
            lang: z.enum(['uz', 'en', 'ru']),
            value: z.string().max(4000),
          })
          .strict(),
      )
      .max(3000),
    images: z.array(z.object({ key: z.string().max(160), value: packImage }).strict()).max(300),
    files: z.record(
      z.string().regex(/^[0-9a-f]{24}$/),
      z.object({ name: z.string().max(80), data: z.string().max(5_600_000) }).strict(),
    ),
    skipped: z.number().optional(),
  })
  .strict();
async function importTheme(a: Actor, raw: unknown, now: number) {
  check(raw && typeof raw === 'object', 400, 'Fayl o‘qilmadi — UniStay dizayn paketini tanlang.');
  const p = packInput.parse(raw);
  check(
    p.version <= PACK_VERSION && p.compat.spec <= SPEC_VERSION,
    409,
    'Paket yangiroq versiyada yaratilgan — bu saytga mos emas.',
  );
  const spec = readSpec(p.spec);
  check(spec.base === p.compat.base, 400, 'Paketdagi asos dizayn mos emas.');
  for (const x of p.texts) {
    const d = textDef(x.key);
    check(d && defaultText(d, x.lang), 400, `Paketda noma’lum matn bor: ${x.key}`);
    const problem = textProblem(d!, x.lang, cleanText(x.value));
    check(!problem, 400, `«${x.key}»: ${problem}`);
  }
  for (const x of p.images) check(slotOf(x.key), 400, `Paketda noma’lum rasm joyi bor: ${x.key}`);
  const used = new Set(
    [p.design.cover, ...p.images.map((x) => x.value)].map((x) => x?.file).filter(Boolean),
  );
  for (const f of Object.keys(p.files)) check(used.has(f), 400, 'Paketda ishlatilmagan fayl bor.');
  for (const f of used) check(p.files[f!], 400, 'Paketda rasm fayli yetishmaydi.');
  // rasmlar oddiy yuklashdagi tekshiruvdan o'tadi (turi, o'lchami, qayta kodlash)
  const media: Record<string, string> = {};
  for (const [file, x] of Object.entries(p.files)) {
    check(/^[A-Za-z0-9+/]+=*$/.test(x.data), 400, 'Paketdagi rasm buzilgan.');
    const r = await uploadMedia(
      a,
      { name: x.name || p.design.name, cat: 'premium' },
      Buffer.from(x.data, 'base64'),
      now,
    );
    media[file] = r.item.id;
  }
  const place = async (x: z.infer<typeof packImage>) => {
    const value = imageInput.parse({
      media: x.file ? media[x.file] : x.media || '',
      ...(x.focus ? { focus: x.focus } : {}),
      ...(x.alt ? { alt: x.alt } : {}),
    });
    return placeImage(a, value);
  };
  const cover = p.design.cover ? await place(p.design.cover) : null;
  const images: { key: string; value: ImageValue }[] = [];
  for (const x of p.images) images.push({ key: x.key, value: await place(x.value) });
  const t = await work(
    a,
    (w) => {
      check(
        Object.keys(w.t.themes).length < MAX_THEMES,
        409,
        'Dizaynlar juda ko‘p — keraksizini arxivlang.',
      );
      const taken = new Set(Object.values(w.t.themes).map((x) => x.name));
      let title = p.design.name;
      for (let i = 2; taken.has(title); i++) title = `${p.design.name} (${i})`;
      const t: CmsTheme = {
        id: shortId('d'),
        name: title,
        desc: p.design.desc,
        cover,
        access: { mode: 'admin' },
        status: 'draft',
        spec,
        versions: [],
        dirty: true,
        from: 'import:' + p.design.id.slice(0, 40),
        createdAt: now,
        by: a.id,
        n: actorName(a),
        at: now,
        v: 0,
      };
      touch(w, t, a);
      w.t.themes[t.id] = t;
      const add = (x: Omit<CmsItem, 'design' | 'v' | 'at' | 'by' | 'n'>) => {
        const item = {
          ...x,
          design: t.id,
          v: w.rev(),
          at: now,
          by: a.id,
          n: actorName(a),
        } as CmsItem;
        w.t.items[itemId(item)] = item;
      };
      for (const x of p.texts)
        add({ kind: 'text', key: x.key, lang: x.lang, value: cleanText(x.value) });
      for (const x of images) add({ kind: 'image', key: x.key, lang: '*', value: x.value });
      w.log({ action: 'import', kind: 'theme', key: t.id, old: { none: true }, new: summary(t) });
      return structuredClone(t);
    },
    now,
  );
  await journal(a, 'cms', 'theme-import', t.id);
  return { theme: await themeView(t) };
}
export { versionNow, type CmsTables };
