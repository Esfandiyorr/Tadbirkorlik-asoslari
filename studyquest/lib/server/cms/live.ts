import 'server-only';
import type { Actor, Lang } from '../../types';
import {
  ANY,
  EMPTY_LIVE,
  type CmsLive,
  type ImageValue,
  type LayoutValue,
  type LiveImage,
  type LiveLayer,
  type LivePlan,
  type PublicCms,
  type Season,
} from '../../cms/types';
import { moduleOff } from '../admin/gate';
import { dutyKey } from '../admin/duties';
import { cmsStore, type CmsTables } from './store';

/* 🌐 Nashr. compile() — jadvallardan tayyor nashrni yig'adi (nashr tranzaksiyasi ichida, tashqi amalsiz).
   currentLive() — o'qish: baza javob bermasa, shu jarayon xotirasidagi oxirgi yaxshi nashr ishlatiladi. */
export const liveImage = (v: ImageValue | null | undefined): LiveImage | null =>
  v?.src
    ? {
        src: v.src,
        ...(v.small ? { small: v.small, smallW: v.smallW } : {}),
        ...(v.w && v.h ? { w: v.w, h: v.h } : {}),
        ...(v.focus ? { focus: `${v.focus.x}% ${v.focus.y}%` } : {}),
        ...(v.alt && Object.keys(v.alt).length ? { alt: v.alt } : {}),
      }
    : null;

export function compile(t: CmsTables, now: number): CmsLive {
  const layers: Record<string, LiveLayer> = {};
  const layer = (d: string) => (layers[d] ??= { texts: {}, images: {} });
  for (const x of Object.values(t.items)) {
    // arxivdagi yoki hali nashr qilinmagan dizayn qatlami saytga chiqmaydi
    if (x.design.startsWith('d-') && t.themes[x.design]?.status !== 'published') continue;
    const l = layer(x.design);
    if (x.kind === 'text') (l.texts[x.lang as Lang] ??= {})[x.key] = x.value as string | null;
    else if (x.kind === 'image') {
      const img = liveImage(x.value as ImageValue | null);
      if (img) l.images[x.key] = img;
    } else if (x.value) l.layout = x.value as LayoutValue;
  }
  const themes: CmsLive['themes'] = {};
  for (const x of Object.values(t.themes)) {
    const ver = x.versions[x.versions.length - 1];
    if (x.status !== 'published' || !ver) continue;
    themes[x.id] = {
      id: x.id,
      name: x.name,
      desc: x.desc,
      cover: liveImage(x.cover),
      access: x.access,
      spec: ver.spec,
      n: ver.n,
      at: ver.at,
    };
  }
  const plans: LivePlan[] = Object.values(t.plans)
    .filter((p) => p.on && p.end > now)
    .sort((a, b) => a.start - b.start)
    .map((p) => ({
      id: p.id,
      title: p.title,
      design: p.design,
      start: p.start,
      end: p.end,
      audience: p.audience,
      mode: p.mode,
      banner: p.banner,
      art: liveImage(p.art),
    }));
  const rows = Object.entries(t.cfg.perms);
  return {
    rev: t.cfg.rev,
    mode: t.cfg.mode,
    layers,
    themes,
    plans,
    testers: rows.filter(([, x]) => x.perms.includes('view')).map(([k]) => k),
    closed: rows.filter(([, x]) => !x.perms.includes('view')).map(([k]) => k),
  };
}

/** Yopiq sinovni ko'ra oladigan xodim (administrator — vakolati olinmagan bo'lsa). */
export function isTester(live: CmsLive, a: Pick<Actor, 'id' | 'role'>) {
  const k = dutyKey(a.id);
  if (live.testers?.includes(k)) return true;
  return a.role === 'admin' && !live.closed?.includes(k);
}
/** Nashr qilingan ko'rinish shu foydalanuvchiga ochiqmi. */
export const liveFor = (live: CmsLive, a: Pick<Actor, 'id' | 'role'>) =>
  live.mode === 'all' || (live.mode === 'test' && isTester(live, a));

const memo = globalThis as { __sqCmsLive?: CmsLive };
export function rememberLive(l: CmsLive) {
  memo.__sqCmsLive = l;
}
export async function currentLive(): Promise<CmsLive> {
  if (moduleOff('cms')) return EMPTY_LIVE;
  try {
    const l = { ...EMPTY_LIVE, ...((await cmsStore().live()) || {}) };
    rememberLive(l);
    return l;
  } catch (e) {
    if (memo.__sqCmsLive) return memo.__sqCmsLive;
    throw e;
  }
}

/** Hozir amaldagi reja (bir nechta bo'lsa — keyin boshlangani). Vaqt — server soati, UTC ms; Toshkent faqat kiritishda. */
export function seasonFor(
  live: CmsLive,
  now: number,
  match: (p: LivePlan) => boolean,
): Season | null {
  const p = live.plans.filter((x) => x.start <= now && now < x.end && match(x)).pop();
  if (!p) return null;
  const theme = live.themes[p.design] || null;
  // dizayni keyin o'chirilgan reja ko'rinishni o'zgartirmaydi
  if (p.design.startsWith('d-') && !theme) return null;
  return {
    id: p.id,
    title: p.title,
    design: p.design,
    start: p.start,
    end: p.end,
    mode: p.mode,
    banner: p.banner,
    art: p.art,
    theme,
  };
}
/** Ochiq javob: tayyor dizaynlar qatlami. Yaratilgan dizaynlar /api/skin orqali, faqat ruxsati borga beriladi. */
export function publicLive(live: CmsLive, now: number): PublicCms {
  const layers: Record<string, LiveLayer> = {};
  for (const [d, l] of Object.entries(live.layers))
    if (d === ANY || !d.startsWith('d-')) layers[d] = l;
  const season = seasonFor(live, now, (p) => p.audience === 'all' || p.audience === 'guests');
  if (season?.theme) season.layer = live.layers[season.design] || null;
  return { rev: live.rev, layers, ...(season ? { season } : {}) };
}
