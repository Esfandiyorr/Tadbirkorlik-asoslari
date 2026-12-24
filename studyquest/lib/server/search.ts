import 'server-only';
import type { SearchAnswer, SearchHit, SearchKind, SearchQuery, SearchWhy } from '../search';
import { SEARCH_LANGS, SEARCH_PAGE } from '../search';
import { enough, match, parseQuery, sealed, type SearchDoc } from '../search-match';
import type { Feature } from '../student-limits';
import type { Actor, Lang } from '../types';
import { moduleOff, moduleOpened } from './admin/gate';
import { ApiError } from './auth';
import { currentLive, liveFor } from './cms/live';
import { ANY } from '../cms/types';
import { demo } from './repository';
import { SOURCES } from './search-sources';
import { closedFor, readLimits } from './student-limits';
import { standalone } from './unistay/mode';
import { standaloneClosed } from '../unistay/modules';

/* 🔎 13: bitta aqlli qidiruv (modul «smart-search», avval yopiq). Tartib qat'iy:
     1) har manba (search-sources.ts) shu odam ko'ra oladigan yozuvlarnigina beradi: nashr qilinmagan kurs, begona guruh
        e'loni va o'chiq modul bu yerga umuman kelmaydi; yopiq dars yoki kitobdan faqat nomi qoladi (sealed);
     2) shundan keyingina moslik, sonlar, filtrlar va matn parchasi hisoblanadi (lib/search-match.ts).
   Natija saqlanmaydi: ruxsat, narx va nashr holati har so'rovda bazadan qayta olinadi. So'rov matni jurnalga,
   statistikaga va manzilga yozilmaydi (shuning uchun POST). Shaxsiy buyurtma, suhbat, savol va test javobi — manba emas.

   Yangi modul qo'shish: search-sources.ts dagi SOURCES ro'yxatiga bitta yozuv. «Travel» turlari qidiruvga ulanmaydi. */
export const searchOn = () => moduleOpened('smart-search') && (standalone() || demo());

export type SearchContext = {
  a: Actor | null;
  ui: Lang;
  now: number;
  /** Play Market ilovasi: pullik xizmat va narx ko'rsatilmaydi */
  play: boolean;
  /** shu odamga (yoki hammaga) yopilgan bo'limlar */
  shut: (f: Feature) => boolean;
  /** bo'lim nomi: administrator «Dizayn va kontent»da o'zgartirgan bo'lsa — yangisi */
  label: (
    key: string,
    def: readonly [string, string, string],
  ) => { title: string; names: string[] };
  /** bir so'rov ichida takror o'qilmaydigan ma'lumot */
  once: <T>(key: string, load: () => Promise<T>) => Promise<T>;
};
export type SearchSource = {
  /** natija turi — kalit («lesson:m6») shu nomdan boshlanadi */
  kind: SearchKind;
  /** qaysi modulniki: o'chiq bo'lsa manba o'qilmaydi */
  module?: string;
  feature?: Feature;
  /** Shu odam ko'ra oladigan yozuvlar. Ko'ra olsa-yu ocholmasa — state: 'locked' (faqat nomi chiqadi). */
  docs: (c: SearchContext) => Promise<SearchDoc[]>;
};

async function contextOf(a: Actor | null, ui: Lang, play: boolean): Promise<SearchContext> {
  // cheklov o'qilmasa «hammasi ochiq» deb hisoblanmaydi — so'rov xato bilan tugaydi
  if (a?.role === 'student') await readLimits();
  const closed = new Set<Feature>([
    ...(a ? await closedFor(a) : []),
    ...(standalone() ? standaloneClosed() : []),
  ]);
  const live = await currentLive().catch(() => null);
  const own =
    live && liveFor(live, a || { id: '', role: 'student' }) ? live.layers[ANY]?.texts : undefined;
  const memo = new Map<string, Promise<unknown>>();
  return {
    a,
    ui,
    play,
    now: Date.now(),
    shut: (f) => closed.has(f),
    label: (key, def) => {
      const all = SEARCH_LANGS.map((l, i) => own?.[l]?.[key] || def[i]);
      return { title: all[SEARCH_LANGS.indexOf(ui)], names: [...new Set([...all, ...def])] };
    },
    once: <T>(key: string, load: () => Promise<T>) => {
      if (!memo.has(key)) memo.set(key, load());
      return memo.get(key) as Promise<T>;
    },
  };
}
const live = (s: SearchSource, c: SearchContext) =>
  !(s.module && moduleOff(s.module)) && !(s.feature && c.shut(s.feature));

async function allowed(c: SearchContext, sources: SearchSource[]) {
  const failed = new Set<SearchKind>();
  const lists = await Promise.all(
    sources
      .filter((s) => live(s, c))
      .map((s) =>
        s.docs(c).catch((e: unknown) => {
          // qidirilgan so'z emas, faqat qaysi manba va xato turi
          console.error('Search source failed:', s.kind, (e as Error)?.name || 'Error');
          failed.add(s.kind);
          return [] as SearchDoc[];
        }),
      ),
  );
  return { docs: lists.flat().map(sealed), failed: [...failed] };
}

const inState = (d: SearchDoc, state?: SearchQuery['state']) =>
  !state || d.state === state || (state === 'open' && d.state !== 'locked');
const inLang = (d: SearchDoc, lang?: Lang) => !lang || !d.langs || d.langs.includes(lang);

export async function search(
  a: Actor | null,
  p: SearchQuery & { play?: boolean },
  sources: SearchSource[] = SOURCES,
): Promise<SearchAnswer> {
  const q = parseQuery(p.q);
  const out: SearchAnswer = { hits: [], total: 0, more: false, kinds: {}, langs: {}, states: {} };
  if (!enough(q)) return out;
  const c = await contextOf(a, p.ui, !!p.play);
  const { docs, failed } = await allowed(c, sources);
  const found = match(docs, q);
  // filtr yonidagi son: shu filtrdan boshqa hamma filtr hisobga olingan
  for (const { doc } of found) {
    const kind = !p.kind || doc.kind === p.kind,
      lang = inLang(doc, p.lang),
      state = inState(doc, p.state);
    if (lang && state) out.kinds[doc.kind] = (out.kinds[doc.kind] || 0) + 1;
    if (kind && state)
      for (const l of doc.langs || SEARCH_LANGS) out.langs[l] = (out.langs[l] || 0) + 1;
    if (kind && lang)
      for (const s of new Set([doc.state, ...(doc.state === 'locked' ? [] : ['open' as const])]))
        out.states[s] = (out.states[s] || 0) + 1;
  }
  const rows = found.filter(
    ({ doc }) => (!p.kind || doc.kind === p.kind) && inLang(doc, p.lang) && inState(doc, p.state),
  );
  const from = p.from || 0;
  out.total = rows.length;
  out.hits = await Promise.all(rows.slice(from, from + SEARCH_PAGE).map((r) => r.hit()));
  out.more = rows.length > from + SEARCH_PAGE;
  if (failed.length) out.failed = failed;
  return out;
}

/** Eski ro'yxatdagi natija bosildi: hozir ham ko'rinadimi va qayerga olib boradi (null — endi yo'q). */
export async function recheck(
  a: Actor | null,
  p: { id: string; ui: Lang; play?: boolean },
  sources: SearchSource[] = SOURCES,
): Promise<SearchHit | null> {
  const kind = p.id.split(':')[0];
  const { docs, failed } = await allowed(
    await contextOf(a, p.ui, !!p.play),
    sources.filter((s) => s.kind === kind),
  );
  const doc = docs.find((d) => d.id === p.id);
  if (!doc && failed.length)
    throw new ApiError(503, 'Ma’lumot olinmadi. Birozdan keyin qayta urinib ko‘ring.');
  if (!doc) return null;
  const { names, words, parts, langs, order, ...hit } = doc;
  void names;
  void words;
  void parts;
  void langs;
  void order;
  return hit;
}

/* So'rovlar chegarasi: yozib turganda har to'xtashda bitta so'rov ketadi. Bitta tashqi manzildan butun sinf kirishi
   mumkin, shuning uchun mehmonlar chegarasi kengroq. Faqat son saqlanadi (so'z ham, kim ekani ham yozilmaydi). */
const hits = new Map<string, { n: number; at: number }>();
export function searchAllowed(key: string, max: number, now = Date.now()) {
  const h = hits.get(key);
  if (!h || now - h.at > 60_000) {
    if (hits.size > 5000) hits.clear();
    hits.set(key, { n: 1, at: now });
    return true;
  }
  return ++h.n <= max;
}
export type { SearchDoc, SearchWhy };
