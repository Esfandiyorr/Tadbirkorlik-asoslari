import { z } from 'zod';
import { isCountry } from './countries';

/* 🌍 17: grantlar katalogi — brauzer va server uchun umumiy turlar va qoidalar.
   Uchta narsa shu yerda bitta joyda: (1) yozuvda nima bo'lishi shartligi, (2) muddatning aniq payti va vaqt mintaqasi,
   (3) moslik — bandma-band: «mos», «talab bajarilmagan», «ma'lumot yetishmaydi». Moslik hech qachon yutish ehtimoli
   emas; shkalasi har xil baholar va har xil til testlari bir-biriga aylantirilmaydi — rasmiy jadvalsiz bu taxmin
   bo'lardi. Manbada yozilmagan narsa «unknown» bo'lib saqlanadi. */

export const GRANT_KINDS = ['grant', 'summer', 'exchange', 'internship'] as const;
export type GrantKind = (typeof GRANT_KINDS)[number];
/** Kim topshira oladi — odamning hozirgi bosqichi. */
export const LEVELS = [
  'school',
  'college',
  'bachelor',
  'bachelor-done',
  'master',
  'master-done',
  'phd',
  'work',
] as const;
export type Level = (typeof LEVELS)[number];
export const STUDY_FIELDS = [
  'business',
  'it',
  'engineering',
  'science',
  'medicine',
  'social',
  'humanities',
  'education',
  'arts',
  'law',
  'agro',
  'tourism',
] as const;
export type StudyField = (typeof STUDY_FIELDS)[number];
export const ANY = 'any';
export const SCALES = ['4', '4.3', '4.5', '5', '7', '10', '20', '100'] as const;
export type Scale = (typeof SCALES)[number];
export const LANGS = ['en', 'de', 'fr', 'ru', 'ko', 'ja', 'zh', 'tr', 'ar', 'es', 'it'] as const;
export type LangCode = (typeof LANGS)[number];
export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Cefr = (typeof CEFR)[number];
/** Til testlari: natija chegarasi va qadami. down — kichik raqam yuqori daraja (JLPT N1 > N5). */
export const TESTS = {
  ielts: { name: 'IELTS', lang: 'en', min: 0, max: 9, step: 0.5 },
  toefl: { name: 'TOEFL iBT', lang: 'en', min: 0, max: 120, step: 1 },
  duolingo: { name: 'Duolingo English Test', lang: 'en', min: 10, max: 160, step: 5 },
  testdaf: { name: 'TestDaF', lang: 'de', min: 3, max: 5, step: 1 },
  topik: { name: 'TOPIK', lang: 'ko', min: 1, max: 6, step: 1 },
  hsk: { name: 'HSK', lang: 'zh', min: 1, max: 9, step: 1 },
  jlpt: { name: 'JLPT', lang: 'ja', min: 1, max: 5, step: 1, down: true },
} as const;
export type TestId = keyof typeof TESTS;
export const TEST_IDS = Object.keys(TESTS) as [TestId, ...TestId[]];
export const COVERS = [
  'tuition',
  'living',
  'travel',
  'housing',
  'insurance',
  'visa',
  'materials',
] as const;
export type Cover = (typeof COVERS)[number];
export const FUNDS = ['full', 'part', 'none', 'unknown'] as const;
export type Fund = (typeof FUNDS)[number];
export const DOC_KINDS = [
  'passport',
  'cv',
  'letter',
  'transcript',
  'diploma',
  'recommendation',
  'language',
  'photo',
  'plan',
  'portfolio',
  'medical',
  'form',
  'invitation',
  'other',
] as const;
export type DocKind = (typeof DOC_KINDS)[number];
/** Talab holati: yo'q, bor yoki manbada yozilmagan. */
export const NEEDS = ['none', 'set', 'unknown'] as const;
export type Need = (typeof NEEDS)[number];
export const ZONES = [
  'Asia/Tashkent',
  'Etc/GMT+12',
  'UTC',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Europe/Rome',
  'Europe/Budapest',
  'Europe/Warsaw',
  'Europe/Helsinki',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Asia/Dubai',
  'Asia/Riyadh',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Kuala_Lumpur',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Seoul',
  'Asia/Tokyo',
  'Australia/Sydney',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
] as const;
export type Zone = (typeof ZONES)[number];

export type LangNeed = {
  lang: LangCode;
  /** false — afzal, lekin shart emas */
  must: boolean;
  /** daraja yoki testlardan bittasi yetarli; ikkalasi ham bo'sh — manbada daraja yozilmagan */
  level: Cefr | '';
  tests: { t: TestId; min: number }[];
};
export type Deadline = {
  state: 'date' | 'rolling' | 'unknown';
  day: string;
  /** bo'sh — manbada soati yozilmagan */
  time: string;
  /** bo'sh — manbada vaqt mintaqasi yozilmagan */
  tz: Zone | '';
};
export type GrantData = {
  kind: GrantKind;
  title: string;
  org: string;
  countries: string[];
  /** ['any'] — hamma yo'nalish */
  fields: string[];
  levels: string[];
  about: { uz: string; en: string; ru: string };
  langNeed: Need;
  langs: LangNeed[];
  gpaNeed: Need;
  gpa: { min: number; /** bo'sh — manbada shkala yozilmagan */ scale: Scale | '' } | null;
  fund: Fund;
  cover: Cover[];
  fundNote: string;
  docs: { k: DocKind; n: string }[];
  /** boshqa majburiy shartlar (fuqarolik, yosh …): saytda tekshirib bo'lmaydi, odam o'zi javob beradi */
  rules: string[];
  deadline: Deadline;
  /** tashkilotning rasmiy sahifasi */
  url: string;
};
export const EMPTY_GRANT: GrantData = {
  kind: 'grant',
  title: '',
  org: '',
  countries: [],
  fields: [],
  levels: [],
  about: { uz: '', en: '', ru: '' },
  langNeed: 'unknown',
  langs: [],
  gpaNeed: 'unknown',
  gpa: null,
  fund: 'unknown',
  cover: [],
  fundNote: '',
  docs: [],
  rules: [],
  deadline: { state: 'unknown', day: '', time: '', tz: '' },
  url: '',
};

// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F]/g;
const text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((v) => v.replace(CONTROL, '').trim());
const uniq = <T>(x: T[]) => [...new Set(x)];
/** «any» tanlansa — qolganlari ortiqcha. */
const list = (all: readonly string[], max: number) =>
  z
    .array(z.string())
    .max(max)
    .transform((v) => (v.includes(ANY) ? [ANY] : uniq(v).filter((x) => all.includes(x))));

export const grantData = z
  .object({
    kind: z.enum(GRANT_KINDS),
    title: text(200),
    org: text(160),
    countries: z
      .array(z.string())
      .max(40)
      .transform((v) => uniq(v).filter(isCountry)),
    fields: list(STUDY_FIELDS, STUDY_FIELDS.length + 1),
    levels: list(LEVELS, LEVELS.length + 1),
    about: z.object({ uz: text(1200), en: text(1200), ru: text(1200) }).strict(),
    langNeed: z.enum(NEEDS),
    langs: z
      .array(
        z
          .object({
            lang: z.enum(LANGS),
            must: z.boolean(),
            level: z.enum(['', ...CEFR]),
            tests: z
              .array(z.object({ t: z.enum(TEST_IDS), min: z.number().min(0).max(200) }).strict())
              .max(4),
          })
          .strict(),
      )
      .max(4),
    gpaNeed: z.enum(NEEDS),
    gpa: z
      .object({ min: z.number().min(0).max(100), scale: z.enum(['', ...SCALES]) })
      .strict()
      .nullable(),
    fund: z.enum(FUNDS),
    cover: z.array(z.enum(COVERS)).max(COVERS.length).transform(uniq),
    fundNote: text(300),
    docs: z.array(z.object({ k: z.enum(DOC_KINDS), n: text(160) }).strict()).max(20),
    rules: z
      .array(text(240))
      .max(10)
      .transform((v) => uniq(v.filter(Boolean))),
    deadline: z
      .object({
        state: z.enum(['date', 'rolling', 'unknown']),
        day: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/),
        time: z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d)?$/),
        tz: z.enum(['', ...ZONES]),
      })
      .strict(),
    url: text(500),
  })
  .strict()
  // holatga to'g'ri kelmaydigan qoldiqlar saqlanmaydi: «talab yo'q» yonida eski GPA qolib ketmasin
  .transform((g) => ({
    ...g,
    langs: g.langNeed === 'set' ? g.langs : [],
    gpa: g.gpaNeed === 'set' ? g.gpa : null,
    cover: g.fund === 'none' || g.fund === 'unknown' ? [] : g.cover,
    deadline:
      g.deadline.state === 'date'
        ? g.deadline
        : { state: g.deadline.state, day: '', time: '', tz: '' as const },
  })) satisfies z.ZodType<GrantData, unknown>;

/* ---------- 🔗 rasmiy havola ---------- */
/** Faqat https, haqiqiy domen; login, parol, IP yoki ichki manzil qabul qilinmaydi. */
export function goodUrl(v: string) {
  try {
    const u = new URL(v);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      !u.port &&
      /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname) &&
      !/\.(local|localhost|internal|test|example|invalid)$/i.test(u.hostname)
    );
  } catch {
    return false;
  }
}
export const siteOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/* ---------- 🕰 muddat ---------- */
const DAY = 86400_000;
const formats = new Map<string, Intl.DateTimeFormat>();
function wall(ms: number, tz: string) {
  let f = formats.get(tz);
  if (!f)
    formats.set(
      tz,
      (f = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })),
    );
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
const naive = (day: string, time: string) => Date.parse(`${day}T${time}:00Z`);
/** Shu mintaqadagi soat → aniq payt (yozgi vaqt hisobga olinadi). Mavjud bo'lmagan sana (31-fevral) — null. */
export function zonedMs(day: string, time: string, tz: string): number | null {
  const t = naive(day, time);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== day) return null;
  const shift = (ms: number) => {
    const w = wall(ms, tz);
    return naive(w.day, w.time) - Math.floor(ms / 60_000) * 60_000;
  };
  return t - shift(t - shift(t));
}
const TASHKENT = 'Asia/Tashkent';
export const wallIn = wall;
export const tashkentOf = (ms: number) => wall(ms, TASHKENT);
/** Qabul yopiladigan payt. Soati yozilmagan bo'lsa — o'sha kunning oxiri; mintaqasi ham yozilmagan bo'lsa — kun
    dunyoning hamma joyida tugagan payt (faqat erta arxivlab qo'ymaslik uchun; ekranda «mintaqa noma'lum» deyiladi). */
export function deadlineAt(d: Deadline): number | null {
  if (d.state !== 'date' || !d.day) return null;
  const start = zonedMs(d.day, d.time || '00:00', d.tz || 'Etc/GMT+12');
  if (start === null) return null;
  return d.time ? start + 59_999 : start + DAY - 1;
}
/** Muddat kunigacha necha kun: bugun — 0. Kunlar Toshkent bo'yicha; soati noma'lum bo'lsa manbadagi sana olinadi. */
export function daysTo(d: Deadline, now: number): number | null {
  const at = deadlineAt(d);
  if (at === null) return null;
  const day = d.time && d.tz ? tashkentOf(at).day : d.day;
  return Math.round((naive(day, '00:00') - naive(tashkentOf(now).day, '00:00')) / DAY);
}

/* ---------- ✍️ yozuv to'liqmi ---------- */
export type GrantGap =
  | 'title'
  | 'org'
  | 'countries'
  | 'fields'
  | 'levels'
  | 'about'
  | 'langs'
  | 'gpa'
  | 'docs'
  | 'deadline'
  | 'url';
/** Tekshiruvga yuborishdan oldin nima yetishmaydi. «Manbada yozilmagan» — to'liq javob, bo'sh joy emas. */
export function grantGaps(g: GrantData, now: number): GrantGap[] {
  const out: GrantGap[] = [];
  if (g.title.length < 5) out.push('title');
  if (g.org.length < 2) out.push('org');
  if (!g.countries.length) out.push('countries');
  if (!g.fields.length) out.push('fields');
  if (!g.levels.length) out.push('levels');
  if (g.about.uz.length < 20) out.push('about');
  if (
    g.langNeed === 'set' &&
    (!g.langs.length ||
      new Set(g.langs.map((l) => l.lang)).size !== g.langs.length ||
      g.langs.some((l) =>
        l.tests.some((t) => !goodScore(t.t, t.min) || TESTS[t.t].lang !== l.lang),
      ))
  )
    out.push('langs');
  if (
    g.gpaNeed === 'set' &&
    !(g.gpa && g.gpa.min > 0 && (!g.gpa.scale || g.gpa.min <= +g.gpa.scale))
  )
    out.push('gpa');
  if (g.docs.some((d) => d.k === 'other' && d.n.length < 3)) out.push('docs');
  if (g.deadline.state === 'date') {
    const at = deadlineAt(g.deadline);
    if (at === null || at <= now || (g.deadline.time && !g.deadline.tz)) out.push('deadline');
  }
  if (!goodUrl(g.url)) out.push('url');
  return out;
}
export const goodScore = (t: TestId, n: number) => {
  const i = TESTS[t];
  return n >= i.min && n <= i.max && Number.isInteger(Math.round((n / i.step) * 1000) / 1000);
};

/** Tekshiruvchi manbani ochib, shu bandlarni ko'rganini belgilaydi. */
export const CHECKS = ['official', 'deadline', 'needs', 'money'] as const;
export type CheckId = (typeof CHECKS)[number];

/** Nashr qilingan nusxada nima o'zgardi — saqlaganlarga shu bandlar aytiladi. */
export const CHANGES = ['deadline', 'needs', 'money', 'docs', 'url', 'about'] as const;
export type Change = (typeof CHANGES)[number];
/** Kalitlar tartibiga bog'liq emas: baza (jsonb) ularni o'z tartibida qaytaradi. */
const plain = (x: unknown): string =>
  Array.isArray(x)
    ? '[' + x.map(plain).join() + ']'
    : x && typeof x === 'object'
      ? JSON.stringify(
          Object.entries(x)
            .filter(([, v]) => v !== undefined)
            .sort(([m], [n]) => (m < n ? -1 : 1))
            .map(([k, v]) => [k, plain(v)]),
        )
      : JSON.stringify(x);
export function grantChanges(a: GrantData, b: GrantData): Change[] {
  const same = (...keys: (keyof GrantData)[]) => keys.every((k) => plain(a[k]) === plain(b[k]));
  return CHANGES.filter((c) =>
    c === 'deadline'
      ? !same('deadline')
      : c === 'needs'
        ? !same('levels', 'fields', 'langNeed', 'langs', 'gpaNeed', 'gpa', 'rules')
        : c === 'money'
          ? !same('fund', 'cover', 'fundNote')
          : c === 'docs'
            ? !same('docs')
            : c === 'url'
              ? !same('url')
              : !same('kind', 'title', 'org', 'countries', 'about'),
  );
}

/* ---------- 🧭 moslik ---------- */
/** Faqat shu to'rt narsa so'raladi. Bo'sh qoldirilgani «ma'lumot yetishmaydi» bo'lib ko'rinadi. */
export type GrantProfile = {
  level: Level | '';
  fields: string[];
  gpa: { value: number; scale: Scale | '' } | null;
  langs: { lang: LangCode; level: Cefr | ''; test: TestId | ''; score: number | null }[];
};
export const EMPTY_PROFILE: GrantProfile = { level: '', fields: [], gpa: null, langs: [] };
export const grantProfile = z
  .object({
    level: z.enum(['', ...LEVELS]),
    fields: z
      .array(z.enum(STUDY_FIELDS))
      .max(3)
      .transform((v) => uniq(v) as string[]),
    gpa: z
      .object({ value: z.number().positive().max(100), scale: z.enum(['', ...SCALES]) })
      .strict()
      .refine((g) => !g.scale || g.value <= +g.scale, 'GPA shkaladan katta bo‘la olmaydi.')
      .nullable(),
    langs: z
      .array(
        z
          .object({
            lang: z.enum(LANGS),
            level: z.enum(['', ...CEFR]),
            test: z.enum(['', ...TEST_IDS]),
            score: z.number().min(0).max(200).nullable(),
          })
          .strict()
          .refine(
            (l) =>
              l.test
                ? TESTS[l.test].lang === l.lang && l.score !== null && goodScore(l.test, l.score)
                : l.score === null,
            'Til testi natijasini tekshiring.',
          ),
      )
      .max(6)
      .refine((v) => new Set(v.map((l) => l.lang)).size === v.length, 'Til ikki marta yozilgan.'),
  })
  .strict() satisfies z.ZodType<GrantProfile, unknown>;

export type MatchState = 'ok' | 'no' | 'missing';
export type MatchItem =
  | {
      on: 'level' | 'field';
      state: MatchState;
      must: true;
      why: 'fits' | 'other' | 'empty';
      need: string[];
      have: string[];
    }
  | {
      on: 'gpa';
      state: MatchState;
      must: true;
      /** source — manbada talab yozilmagan; scale-source, scale-me — shkala noma'lum; scales — shkalalar har xil */
      why: 'fits' | 'low' | 'empty' | 'source' | 'scale-source' | 'scale-me' | 'scales';
      need: { min: number; scale: string } | null;
      have: { value: number; scale: string } | null;
    }
  | {
      on: 'lang';
      state: MatchState;
      must: boolean;
      /** test — boshqa test natijasi kerak; source — manbada daraja (yoki umuman til talabi) yozilmagan */
      why: 'fits' | 'low' | 'empty' | 'test' | 'source';
      need: LangNeed | null;
      have: GrantProfile['langs'][number] | null;
    }
  | { on: 'rule'; state: MatchState; must: true; why: 'self'; id: string; text: string };
export type Match = {
  state: MatchState;
  items: MatchItem[];
  /** ochiq hisob: nechta majburiy talab bor va nechtasi mos. Foiz emas va yutish ehtimoli emas. */
  must: number;
  ok: number;
};

/** Shartning matnidan kaliti: matn o'zgarsa eski javob o'z kuchini yo'qotadi. */
export function ruleId(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return 'r' + (h >>> 0).toString(36);
}
export const docId = (d: { k: DocKind; n: string }) => (d.n ? d.k + '-' + ruleId(d.n) : d.k);

function gpaItem(g: GrantData, p: GrantProfile): MatchItem | null {
  if (g.gpaNeed === 'none') return null;
  const have = p.gpa,
    need = g.gpaNeed === 'set' ? g.gpa : null;
  const item = (state: MatchState, why: Extract<MatchItem, { on: 'gpa' }>['why']): MatchItem => ({
    on: 'gpa',
    state,
    must: true,
    why,
    need,
    have,
  });
  if (!need) return item('missing', 'source');
  if (!have) return item('missing', 'empty');
  if (!need.scale) return item('missing', 'scale-source');
  if (!have.scale) return item('missing', 'scale-me');
  if (need.scale !== have.scale) return item('missing', 'scales');
  return have.value >= need.min ? item('ok', 'fits') : item('no', 'low');
}
function langItem(need: LangNeed, p: GrantProfile): MatchItem {
  const have = p.langs.find((l) => l.lang === need.lang) || null;
  const item = (state: MatchState, why: Extract<MatchItem, { on: 'lang' }>['why']): MatchItem => ({
    on: 'lang',
    state,
    must: need.must,
    why,
    need,
    have,
  });
  if (!need.level && !need.tests.length) return item('missing', 'source');
  if (!have || (!have.level && !have.test)) return item('missing', 'empty');
  let low = false;
  if (need.level && have.level) {
    if (CEFR.indexOf(have.level) >= CEFR.indexOf(need.level)) return item('ok', 'fits');
    low = true;
  }
  const same = need.tests.find((t) => t.t === have.test);
  if (same && have.score !== null) {
    const info = TESTS[same.t];
    if ('down' in info ? have.score <= same.min : have.score >= same.min) return item('ok', 'fits');
    low = true;
  }
  // daraja ham, test ham solishtirib bo'lmasa: natija boshqa turda — o'zimiz aylantirmaymiz
  return low ? item('no', 'low') : item('missing', 'test');
}

export function matchGrant(
  g: GrantData,
  p: GrantProfile,
  answers: Record<string, boolean> = {},
): Match {
  const items: MatchItem[] = [];
  const oneOf = (on: 'level' | 'field', need: string[], have: string[]) => {
    if (need.includes(ANY)) return;
    const base = { on, must: true as const, need, have };
    if (!have.length) items.push({ ...base, state: 'missing', why: 'empty' });
    else if (have.some((x) => need.includes(x))) items.push({ ...base, state: 'ok', why: 'fits' });
    else items.push({ ...base, state: 'no', why: 'other' });
  };
  oneOf('level', g.levels, p.level ? [p.level] : []);
  oneOf('field', g.fields, p.fields);
  const gpa = gpaItem(g, p);
  if (gpa) items.push(gpa);
  if (g.langNeed === 'unknown')
    items.push({ on: 'lang', state: 'missing', must: true, why: 'source', need: null, have: null });
  for (const l of g.langs) items.push(langItem(l, p));
  for (const text of g.rules) {
    const id = ruleId(text);
    const a = answers[id];
    items.push({
      on: 'rule',
      state: a === undefined ? 'missing' : a ? 'ok' : 'no',
      must: true,
      why: 'self',
      id,
      text,
    });
  }
  const must = items.filter((x) => x.must);
  return {
    state: must.some((x) => x.state === 'no')
      ? 'no'
      : must.some((x) => x.state === 'missing')
        ? 'missing'
        : 'ok',
    items,
    must: must.length,
    ok: must.filter((x) => x.state === 'ok').length,
  };
}

/* ---------- 📇 ro'yxat ---------- */
/** Saytdagi holati: muddati tugagan yoki manbasi eskirgan yozuv «ochiq» emas. */
export type GrantPlace = 'none' | 'live' | 'recheck' | 'hidden' | 'archive';
export type GrantCard = Pick<
  GrantData,
  'kind' | 'title' | 'org' | 'countries' | 'fields' | 'levels' | 'fund' | 'cover' | 'deadline'
> & {
  id: string;
  langs: LangCode[];
  checkedAt: number;
  saved?: true;
  match?: Pick<Match, 'state' | 'must' | 'ok'>;
};
export type GrantSave = {
  have: string[];
  own: { id: string; title: string; done: boolean }[];
  draft: string;
  answers: Record<string, boolean>;
  remind: number[];
  sentOn: string;
  v: number;
};
export type GrantPage = {
  id: string;
  /** archive — qabul tugagan; recheck — manba qayta tekshirilmoqda; hidden — saytdan olingan */
  place: Exclude<GrantPlace, 'none'>;
  data: GrantData;
  checkedAt: number;
  /** hisobga kirgan odam uchun */
  me?: {
    save: GrantSave | null;
    match: Match | null;
    /** saqlanganidan beri o'zgargan bandlar (yangi nashr) */
    changed: Change[];
  };
};
export type GrantListView = {
  list: GrantCard[];
  /** null — ma'lumot berilmagan (rozilik yo'q) */
  profile?: { data: GrantProfile; at: number; v: number } | null;
  /** «Men haqimda» savollaridagi javoblari: moslik oynasi shu bilan ochiladi (hali saqlanmagan, rozilik so'raladi) */
  hint?: GrantProfile;
  me: boolean;
};
export type SavedGrant = {
  id: string;
  title: string;
  org: string;
  kind: GrantKind;
  place: Exclude<GrantPlace, 'none'>;
  deadline: Deadline;
  docs: { all: number; have: number };
  match: MatchState | null;
  changed: Change[];
  remind: number[];
  sentOn: string;
};
export const REMIND_DAYS = [30, 14, 7, 3, 1] as const;
/** Hali kelmagan eslatma kunlari: o'tib ketganini tanlab bo'lmaydi. */
export const openReminders = (d: Deadline, now: number) =>
  REMIND_DAYS.filter((n) => {
    const at = remindTime(d, n);
    return at !== null && at > now;
  });
/** Eslatma payti: muddat kunidan n kun oldin, Toshkent vaqti bilan 09:00. */
export function remindTime(d: Deadline, n: number): number | null {
  const at = deadlineAt(d);
  if (at === null) return null;
  const day = d.time && d.tz ? tashkentOf(at).day : d.day;
  return naive(day, '09:00') - 5 * 3600_000 - n * DAY;
}

/* ---------- 👩‍💼 xodimlar ---------- */
export type GrantStage = 'draft' | 'review' | 'checked' | 'done';
export type GrantRow = {
  id: string;
  title: string;
  org: string;
  kind: GrantKind;
  stage: GrantStage;
  place: GrantPlace;
  sample: boolean;
  deadline: Deadline;
  note: string;
  /** saytdagi nusxa manbasi qachon tekshirilgan va qachon qayta tekshirilishi kerak */
  checkedAt: number | null;
  recheckBy: number | null;
  upd: number;
};
export type GrantRights = { edit: boolean; check: boolean; publish: boolean; admin: boolean };
export type GrantDesk = {
  list: GrantRow[];
  rights: GrantRights;
  recheckDays: number;
};
export type GrantCase = {
  row: GrantRow;
  data: GrantData;
  pub: GrantData | null;
  /** saytdagi nusxadan farqi */
  changed: Change[];
  editor: string;
  /** oxirgi tahrir meniki — o'zim tekshira olmayman (administrator alohida tasdiqlaydi) */
  own: boolean;
  checker: string;
  selfChecked: boolean;
  saves: number;
  log: { action: string; by: string; at: number; reason: string }[];
  rights: GrantRights;
  v: number;
};
export const RECHECK = {
  min: 7,
  max: 180,
  default: 30,
  /** necha kun oldin ishlarga chiqadi */ warn: 7,
};
