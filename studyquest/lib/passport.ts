/* 🪪 19: yutuqlar pasporti, CV va ulashish — brauzer va server uchun umumiy turlar va qoidalar.
   Uch xil yozuv hech qachon aralashmaydi:
     - UniStay tasdiqlagan (ok): sertifikat, yakunlangan kurs, yutuq (o'z manbasidan o'qiladi, nusxasi saqlanmaydi) va
       xodim hujjati bilan solishtirgan yozuv;
     - tekshirilmoqda (sent): egasi hujjat bilan yuborgan, qaror hali yo'q;
     - o'zi kiritgan (own): hech kim tekshirmagan. Qaytarilgan (back) yozuv boshqalarga oddiy «o'zi kiritgan».
   Server: lib/server/passport.ts. */
export const ITEM_KINDS = [
  'study',
  'job',
  'project',
  'volunteer',
  'skill',
  'language',
  'document',
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];
export type ItemState = 'own' | 'sent' | 'ok' | 'back';
/** Boshqalar ko'radigan holat. */
export type ShownState = 'own' | 'sent' | 'ok';
export const shown = (s: ItemState): ShownState => (s === 'back' ? 'own' : s);

export const SKILL_LEVELS = ['basic', 'good', 'strong'] as const;
export const LANG_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'native'] as const;
export type ItemData = {
  title: string;
  /** o'quv yurti, ish joyi, jamoa, hujjatni bergan tashkilot */
  org: string;
  /** 'YYYY' yoki 'YYYY-MM'; bo'sh — yozilmagan */
  from: string;
  to: string;
  /** hozirgacha davom etmoqda */
  now: boolean;
  text: string;
  link: string;
  level: string;
};
export const EMPTY_ITEM: ItemData = {
  title: '',
  org: '',
  from: '',
  to: '',
  now: false,
  text: '',
  link: '',
  level: '',
};
type Field = 'org' | 'dates' | 'date' | 'text' | 'link' | 'level' | 'file';
/** Har turda faqat o'ziga keragi so'raladi. */
export const KIND_FIELDS: Record<ItemKind, readonly Field[]> = {
  study: ['org', 'dates', 'text', 'file'],
  job: ['org', 'dates', 'text', 'link', 'file'],
  project: ['org', 'dates', 'text', 'link', 'file'],
  volunteer: ['org', 'dates', 'text', 'link', 'file'],
  skill: ['level'],
  language: ['level', 'file'],
  document: ['org', 'date', 'text', 'link', 'file'],
};
export const hasField = (k: ItemKind, f: Field) => KIND_FIELDS[k].includes(f);
export const LIMITS = {
  items: 60,
  cvs: 5,
  title: 160,
  org: 160,
  text: 1500,
  link: 300,
  name: 120,
  headline: 160,
  about: 1500,
  file: 5 * 1024 * 1024,
  files: 20,
} as const;
export const PROOF_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

/* ---------- 👤 bosh qism ---------- */
export const CONTACTS = ['phone', 'email', 'place', 'link'] as const;
export type ContactKey = (typeof CONTACTS)[number];
export type PassportProfile = {
  /** CV'dagi ism; bo'sh bo'lsa — hisobdagi ism */
  name: string;
  headline: string;
  about: string;
} & Record<ContactKey, string>;
export const EMPTY_PASSPORT: PassportProfile = {
  name: '',
  headline: '',
  about: '',
  phone: '',
  email: '',
  place: '',
  link: '',
};

/* ---------- 🧩 bo'limlar ---------- */
export const SECTION_KEYS = ['about', ...ITEM_KINDS, 'cert', 'course', 'award'] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
/** Tanlangan bo'lim: tartibi — ro'yxatdagi o'rni; ids — ko'rinadigan yozuvlar (tartibi bilan). Ro'yxatda yo'q yozuv
    hech qayerda chiqmaydi: keyin qo'shilgani ham o'zi ko'rinib qolmaydi. */
export type SectionPick = { key: SectionKey; on: boolean; ids: string[] };
export type Pick = {
  contact: Record<ContactKey, boolean>;
  headline: boolean;
  sections: SectionPick[];
};
export const NO_CONTACT: Record<ContactKey, boolean> = {
  phone: false,
  email: false,
  place: false,
  link: false,
};
export const PURPOSES = ['job', 'grant', 'portfolio'] as const;
export type Purpose = (typeof PURPOSES)[number];
/** Maqsadga qarab bo'limlar tartibi; ikkinchi ro'yxat boshida o'chiq turadi. */
const ORDER: Record<Purpose, [SectionKey[], SectionKey[]]> = {
  job: [
    ['about', 'job', 'project', 'skill', 'language', 'study', 'cert', 'course', 'document'],
    ['volunteer', 'award'],
  ],
  grant: [
    [
      'about',
      'study',
      'project',
      'volunteer',
      'job',
      'language',
      'skill',
      'document',
      'cert',
      'course',
    ],
    ['award'],
  ],
  portfolio: [
    ['about', 'project', 'job', 'volunteer', 'skill', 'cert', 'course', 'document', 'award'],
    ['language', 'study'],
  ],
};
export const CV_LANGS = ['uz', 'uz-cyrl', 'ru', 'en'] as const;
export type CvLang = (typeof CV_LANGS)[number];
export type CvSetup = Pick & { purpose: Purpose; lang: CvLang };
export const CV_TITLE = 80;

/* ---------- 📥 o'z ma'lumotim ---------- */
export type PassportItem = {
  id: string;
  kind: ItemKind;
  data: ItemData;
  state: ItemState;
  /** tekshiruvchi izohi (qaytarilganda — sababi) */
  note: string;
  checkedAt: number | null;
  file: { id: string; name: string; size: number } | null;
  v: number;
};
export type PassportCert = {
  /** sertifikat raqami */
  id: string;
  course: string;
  at: number;
  /** bekor qilingan sana (sababi sertifikat sahifasida) */
  off?: number;
};
export type PassportAward = { id: string; name: [string, string, string] };
export type PassportCourse = { id: string; title: string };
/** Shaxsiy: faqat egasi ko'radi, CV va havolaga tushmaydi. */
export type PassportLearning = { points: number; max: number; read: number; lessons: number };
export type PassportSources = {
  name: string;
  profile: PassportProfile;
  items: PassportItem[];
  certs: PassportCert[];
  courses: PassportCourse[];
  awards: PassportAward[];
};
export type CvDraft = { id: string; title: string; setup: CvSetup; at: number; v: number };
export type ShareState = {
  id: string;
  token: string;
  pick: Pick;
  at: number;
  until: number | null;
  over: boolean;
  v: number;
};
export type PassportView = PassportSources & {
  v: number;
  learning: PassportLearning | null;
  /** o'qib bo'lmagan manbalar: «0» o'rniga «Ma'lumot olinmadi» chiqadi */
  lost: ('certs' | 'learning')[];
  cvs: CvDraft[];
  share: ShareState | null;
};
/** Manbadagi yozuvlar: bo'lim → tanlash mumkin bo'lgan belgilar. Bekor qilingan sertifikat tanlanmaydi. */
export function idsOf(s: PassportSources, key: SectionKey): string[] {
  if (key === 'about') return [];
  if (key === 'cert') return s.certs.filter((c) => !c.off).map((c) => c.id);
  if (key === 'course') return s.courses.map((c) => c.id);
  if (key === 'award') return s.awards.map((c) => c.id);
  return s.items.filter((i) => i.kind === key).map((i) => i.id);
}
export const hasSection = (s: PassportSources, key: SectionKey) =>
  key === 'about' ? !!s.profile.about : idsOf(s, key).length > 0;
export const usedContacts = (p: PassportProfile) => CONTACTS.filter((k) => p[k]);

/** Yangi CV: maqsadga mos tartib, bor yozuvlarning hammasi. Aloqa ma'lumoti boshida yashirin. */
export function newSetup(s: PassportSources, purpose: Purpose, lang: CvLang): CvSetup {
  const [on, off] = ORDER[purpose];
  return {
    purpose,
    lang,
    contact: { ...NO_CONTACT },
    headline: true,
    sections: [...on, ...off].map((key) => ({ key, on: on.includes(key), ids: idsOf(s, key) })),
  };
}
/** Havola boshida butunlay yopiq: hech bir bo'lim tanlanmagan. */
export const newPick = (s: PassportSources): Pick => ({
  contact: { ...NO_CONTACT },
  headline: false,
  sections: [...ORDER.portfolio[0], ...ORDER.portfolio[1]].map((key) => ({
    key,
    on: false,
    ids: idsOf(s, key),
  })),
});
/** Saqlangan tanlov: yo'qolgan yozuvlar tushib qoladi, yetishmagan bo'limlar oxiriga o'chiq holda qo'shiladi. */
export function fitPick<T extends Pick>(s: PassportSources, p: T): T {
  const seen = new Set<SectionKey>();
  const sections = p.sections.flatMap((x) => {
    if (!SECTION_KEYS.includes(x.key) || seen.has(x.key)) return [];
    seen.add(x.key);
    const real = idsOf(s, x.key);
    return [{ ...x, ids: [...new Set(x.ids)].filter((id) => real.includes(id)) }];
  });
  for (const key of SECTION_KEYS) if (!seen.has(key)) sections.push({ key, on: false, ids: [] });
  return { ...p, sections };
}

/* ---------- 👀 boshqalar ko'radigan nusxa ---------- */
/** Ichki belgi, login, guruh, ball, foiz va fayl bu turlarda umuman yo'q — tasodifan ham chiqib keta olmaydi. */
export type ShownEntry = {
  title: string | [string, string, string];
  org?: string;
  from?: string;
  to?: string;
  now?: true;
  text?: string;
  link?: string;
  level?: string;
  state: ShownState;
  /** sertifikat raqami va sanasi: tekshiruv sahifasi alohida */
  cert?: { no: string; at: number };
};
export type ShownSection = { key: SectionKey; text?: string; entries?: ShownEntry[] };
export type Portfolio = {
  name: string;
  headline?: string;
  contacts: { kind: ContactKey; text: string }[];
  sections: ShownSection[];
};
export function portfolioOf(s: PassportSources, p: Pick): Portfolio {
  const entry = (i: PassportItem): ShownEntry => {
    const d = i.data;
    return {
      title: d.title,
      ...(d.org ? { org: d.org } : {}),
      ...(d.from ? { from: d.from } : {}),
      ...(d.to && !d.now ? { to: d.to } : {}),
      ...(d.now ? { now: true as const } : {}),
      ...(d.text ? { text: d.text } : {}),
      ...(d.link ? { link: d.link } : {}),
      ...(d.level ? { level: d.level } : {}),
      state: shown(i.state),
    };
  };
  const pick = (key: SectionKey, id: string): ShownEntry[] => {
    if (key === 'cert') {
      const c = s.certs.find((x) => x.id === id && !x.off);
      return c ? [{ title: c.course, state: 'ok', cert: { no: c.id, at: c.at } }] : [];
    }
    if (key === 'course') {
      const c = s.courses.find((x) => x.id === id);
      return c ? [{ title: c.title, state: 'ok' }] : [];
    }
    if (key === 'award') {
      const c = s.awards.find((x) => x.id === id);
      return c ? [{ title: c.name, state: 'ok' }] : [];
    }
    const i = s.items.find((x) => x.id === id && x.kind === key);
    return i ? [entry(i)] : [];
  };
  return {
    name: s.profile.name || s.name,
    ...(p.headline && s.profile.headline ? { headline: s.profile.headline } : {}),
    contacts: CONTACTS.filter((k) => p.contact[k] && s.profile[k]).map((kind) => ({
      kind,
      text: s.profile[kind],
    })),
    sections: fitPick(s, p).sections.flatMap((x): ShownSection[] => {
      if (!x.on) return [];
      if (x.key === 'about')
        return s.profile.about ? [{ key: 'about', text: s.profile.about }] : [];
      const entries = x.ids.flatMap((id) => pick(x.key, id));
      return entries.length ? [{ key: x.key, entries }] : [];
    }),
  };
}

/* ---------- 📊 necha foiz to'ldirilgan ---------- */
export const FILL_STEPS = [
  'about',
  'contact',
  'study',
  'practice',
  'skills',
  'language',
  'proof',
] as const;
export type FillStep = (typeof FILL_STEPS)[number];
export const SKILLS_ENOUGH = 3;
/** Hech narsa kiritilmagan bo'lsa — null (bosh sahifada «0 %» ko'rsatilmaydi). */
export function fillOf(s: PassportSources): { percent: number | null; done: FillStep[] } {
  const n = (...k: ItemKind[]) => s.items.filter((i) => k.includes(i.kind)).length;
  const has: Record<FillStep, boolean> = {
    about: !!s.profile.about && !!s.profile.headline,
    contact: usedContacts(s.profile).length > 0,
    study: n('study') > 0,
    practice: n('job', 'project', 'volunteer') > 0,
    skills: n('skill') >= SKILLS_ENOUGH,
    language: n('language') > 0,
    proof: n('document') > 0 || s.certs.some((c) => !c.off) || s.courses.length > 0,
  };
  const done = FILL_STEPS.filter((k) => has[k]);
  return {
    percent: done.length ? Math.round((done.length / FILL_STEPS.length) * 100) : null,
    done,
  };
}

/* ---------- 📅 sanalar ---------- */
const YM = /^(\d{4})(?:-(\d{2}))?$/;
export function goodMonth(v: string, now = Date.now()) {
  const m = YM.exec(v);
  if (!m) return false;
  const y = +m[1];
  return (
    y >= 1950 && y <= new Date(now).getUTCFullYear() + 8 && (!m[2] || (+m[2] >= 1 && +m[2] <= 12))
  );
}
/** 2024-09 → 09.2024; 2024 → 2024. Hamma tilda bir xil o'qiladi. */
export const monthText = (v: string) => (YM.test(v) ? v.split('-').reverse().join('.') : '');
export function periodText(e: { from?: string; to?: string; now?: boolean }, till: string) {
  const a = monthText(e.from || ''),
    b = e.now ? till : monthText(e.to || '');
  return a && b && a !== b ? `${a} – ${b}` : a || b;
}
/** 24.11.2026 (Toshkent vaqti). */
export const dayDot = (ms: number) =>
  new Date(ms + 5 * 3600_000).toISOString().slice(0, 10).split('-').reverse().join('.');

/** Turlar bo'yicha; sanalisi yangisidan eskisiga (davom etayotgani birinchi), qolgani qo'shilgan tartibida. */
export function inOrder(items: PassportItem[]): PassportItem[] {
  const end = (i: PassportItem) => (i.data.now ? '9999' : i.data.to || i.data.from);
  const later = (x: string, y: string) => (x === y ? 0 : x < y ? 1 : -1);
  return ITEM_KINDS.flatMap((k) => {
    const list = items.filter((i) => i.kind === k);
    return hasField(k, 'dates') || hasField(k, 'date')
      ? list.sort((a, b) => later(end(a), end(b)) || later(a.data.from, b.data.from))
      : list;
  });
}

/* ---------- 🔗 havola ---------- */
export const SHARE_DAYS = [7, 30, 90, 0] as const;
export const SHARE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
/** Ochiladigan manzil: faqat http(s). «example.uz» yozilsa — https qo'shiladi. */
export function goodLink(v: string): string {
  const s = v.trim();
  if (!s) return '';
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !u.hostname.includes('.'))
      return '';
    return u.href;
  } catch {
    return '';
  }
}

/* ---------- 👩‍💼 tekshiruvchi ---------- */
export type PassportCase = {
  id: string;
  name: string;
  kind: ItemKind;
  data: ItemData;
  file: { id: string; name: string; size: number } | null;
  at: number;
  v: number;
};
