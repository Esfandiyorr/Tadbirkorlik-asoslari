import 'server-only';
import { fill } from '../cms/runtime';
import { ANY } from '../cms/types';
import { toCyrillic } from '../edu/translit';
import {
  dayDot,
  periodText,
  type CvLang,
  type Portfolio,
  type ShownEntry,
  type ShownSection,
} from '../passport';
import { passportWords, type PassportWords, type Say } from '../passport-text';
import type { Lang } from '../types';
import { currentLive } from './cms/live';
import type { CvDoc, CvEntry, CvMark, CvSection } from './cv-pdf';

/* 📄 19: tanlangan nusxa (Portfolio) → CV hujjati. Nomlar va izohlar «Dizayn va kontent»dan, to'rt ko'rinishda:
   o'zbek lotin, o'zbek kirill (lotin matnidan o'giriladi), rus, ingliz. Foydalanuvchining o'z yozgani o'zgartirilmaydi. */
const BASE: Record<CvLang, { lang: Lang; at: 0 | 1 | 2; pdf: string }> = {
  uz: { lang: 'uz', at: 0, pdf: 'uz-Latn' },
  'uz-cyrl': { lang: 'uz', at: 0, pdf: 'uz-Cyrl' },
  ru: { lang: 'ru', at: 2, pdf: 'ru' },
  en: { lang: 'en', at: 1, pdf: 'en' },
};
/** Saytning nomi har yozuvda bir xil qoladi. */
const cyrillic = (s: string) =>
  s
    .split(/(UniStay|CV|PDF|QR)/)
    .map((x, i) => (i % 2 ? x : toCyrillic(x)))
    .join('');
async function sayIn(cv: CvLang): Promise<Say> {
  const { lang, at } = BASE[cv];
  let own: Record<string, string | null> | undefined;
  try {
    const live = await currentLive();
    // yopiq sinovdagi nashr begona odam ko'radigan hujjatga tushmaydi (bildirishnomalardagi kabi)
    if (live.mode === 'all') own = live.layers[ANY]?.texts[lang];
  } catch {
    // baza javob bermasa — standart matn
  }
  return (uz, en, ru, key, vars) => {
    const text = own?.[key] || [uz, en, ru][at];
    // o'zgaruvchi qiymati (raqam, ism) o'girilmaydi
    return fill(cv === 'uz-cyrl' ? keepVars(text) : text, vars);
  };
}
const keepVars = (s: string) =>
  s
    .split(/(\{\w+\})/)
    .map((x, i) => (i % 2 ? x : cyrillic(x)))
    .join('');
const PICTURE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu;
const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

export async function cvDocument(p: Portfolio, cv: CvLang, site: string): Promise<CvDoc> {
  const w = passportWords(await sayIn(cv));
  /** saytning o'z nomlari (kurs, yutuq): rasmchasiz; kirill CV'da kirillda */
  const ours = (t: ShownEntry['title']) => {
    const s = (typeof t === 'string' ? t : t[BASE[cv].at]).replace(PICTURE, '').trim();
    return cv === 'uz-cyrl' ? cyrillic(s) : s;
  };
  const sections = p.sections.map((s) => sectionOf(s, w, ours, site));
  const all = p.sections.flatMap((s) => s.entries || []);
  return {
    title: 'CV — ' + p.name,
    lang: BASE[cv].pdf,
    name: p.name,
    ...(p.headline ? { headline: p.headline } : {}),
    contacts: p.contacts.map(({ kind, text }) => ({
      text: kind === 'link' ? short(text) : text,
      ...(kind === 'phone'
        ? { url: 'tel:' + text.replace(/[^+\d]/g, '') }
        : kind === 'email'
          ? { url: 'mailto:' + text }
          : kind === 'link'
            ? { url: text }
            : {}),
    })),
    sections,
    ...(all.length ? { foot: all.some((e) => e.state === 'ok') ? w.footMixed : w.footOwn } : {}),
  };
}
const markOf = (e: ShownEntry, w: PassportWords): CvMark | undefined =>
  e.state === 'own'
    ? undefined
    : { kind: e.state === 'ok' ? 'ok' : 'wait', text: w.state[e.state] };
function sectionOf(
  s: ShownSection,
  w: PassportWords,
  ours: (t: ShownEntry['title']) => string,
  site: string,
): CvSection {
  const title = w.section[s.key];
  const list = s.entries || [];
  switch (s.key) {
    case 'about':
      return { title, text: s.text };
    case 'skill':
    case 'language':
      // qisqa yozuvlar bitta satrda; tekshirilgani shu yerning o'zida so'z bilan aytiladi
      return {
        title,
        tags: list.map((e) =>
          [
            String(e.title),
            ...(e.level ? [' — ', w.levelText(e.level)] : []),
            ...(e.state === 'own' ? [] : [` (${w.state[e.state]})`]),
          ].join(''),
        ),
      };
    case 'award':
      return { title, tags: list.map((e) => ours(e.title)) };
    case 'course':
      return {
        title,
        entries: list.map((e) => ({ title: ours(e.title), sub: w.courseDone, mark: markOf(e, w) })),
      };
    case 'cert':
      return {
        title,
        entries: list.map((e): CvEntry => {
          const url = `${site}/#sertifikat/${e.cert!.no}`;
          return {
            title: ours(e.title),
            sub: w.certNo(e.cert!.no),
            when: dayDot(e.cert!.at),
            link: { text: short(url), url },
            mark: markOf(e, w),
            qr: url,
          };
        }),
      };
    default:
      return {
        title,
        entries: list.map((e): CvEntry => {
          const when = periodText(e, w.now);
          return {
            title: String(e.title),
            ...(e.org ? { sub: e.org } : {}),
            ...(when ? { when } : {}),
            ...(e.text ? { text: e.text } : {}),
            ...(e.link ? { link: { text: short(e.link), url: e.link } } : {}),
            mark: markOf(e, w),
          };
        }),
      };
  }
}
