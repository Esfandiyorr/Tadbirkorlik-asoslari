import { SECTION_TITLE, type Section } from './duties';

/* ✅ 10: «Bugungi ishlar» — server ham, brauzer ham ishlatadigan sof qoidalar.
   Bitta ish aynan bitta toifada. Kartadagi son va bosilganda ochiladigan ro'yxat bitta funksiyadan (matches) chiqadi,
   shuning uchun ular hech qachon farq qilmaydi. Kun chegarasi — Asia/Tashkent (UTC+5, yozgi vaqt yo'q).
   Muddati yo'q ish hech qachon «muddati o'tgan» bo'lmaydi. */
export const BUCKETS = ['urgent', 'overdue', 'today', 'planned', 'done'] as const;
export type Bucket = (typeof BUCKETS)[number];
export const BUCKET_TITLE: Record<Bucket, string> = {
  urgent: 'Shoshilinch',
  overdue: 'Muddati o‘tgan',
  today: 'Bugun bajarilishi kerak',
  planned: 'Rejalashtirilgan',
  done: 'Bajarilgan',
};

/** Keyingi amal — tugma matni. */
export const NEXT_LABEL = {
  reply: 'Javob berish',
  check: 'Tekshirish',
  approve: 'Tasdiqlash',
  assign: 'Biriktirish',
  open: 'Ochish',
  done: 'Bajarildi',
} as const;
export type NextAct = keyof typeof NEXT_LABEL;

/** Ko'rsatkich kartalari uchun belgi: ish nima haqida. */
export type TaskTag = 'unanswered' | 'order-new' | 'review' | 'file' | 'error';

export type Task = {
  /** hodisa kaliti: bitta hodisa — bitta ish (q:<savol>, o:<buyurtma>, c:<kurs>:<talaba>, …) */
  key: string;
  section: Section;
  title: string;
  /** kim yoki nima haqida */
  detail?: string;
  /** hodisa vaqti (oxirgi xabar, so'rov kelgan payt) */
  at: number;
  due?: number;
  /** mas'ul: id va ism; bo'sh — hali biriktirilmagan */
  who?: string;
  whoName?: string;
  /** qisqa holat matni («Javob kutmoqda», «Yangi») */
  status: string;
  next: NextAct;
  /** ish bajariladigan joy (#…) */
  href?: string;
  tag?: TaskTag;
  /** shoshilinchlik sababi */
  urgent?: string;
  /** shu vaqtgacha rejalashtirilgan */
  snooze?: number;
  doneAt?: number;
  doneBy?: string;
  /** «Bajarildi» shu yerda bosiladi; aks holda ish o'z bo'limida hal bo'lganda yopiladi */
  closable?: boolean;
  assignable?: boolean;
  manual?: { text?: string; by: string; mine?: boolean };
  /** xodimlar qo'shgan ma'lumot (biriktirish, reja) versiyasi */
  v: number;
};

const DAY = 86400_000;
const TASHKENT = 5 * 3600_000;
/** Toshkent bo'yicha kun raqami. */
export const dayOf = (t: number) => Math.floor((t + TASHKENT) / DAY);
/** Shu kunning boshi (Toshkent) — millisekundda. */
export const dayStart = (t: number) => dayOf(t) * DAY - TASHKENT;
export const dayEnd = (t: number) => dayStart(t) + DAY - 1;
/** «YYYY-MM-DD» → shu kunning oxiri (Toshkent). */
export function dateDue(v?: string) {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const t = Date.parse(v + 'T00:00:00Z');
  return Number.isFinite(t) ? t - TASHKENT + DAY - 1 : undefined;
}
/** Javob shuncha kutsa — shoshilinch. */
export const LATE_MS = 48 * 3600_000;

export function bucketOf(t: Task, now: number): Bucket {
  if (t.doneAt) return 'done';
  if (t.snooze && t.snooze > now) return 'planned';
  if (t.due && t.due < now) return 'overdue';
  if (t.urgent) return 'urgent';
  if (t.due && dayOf(t.due) > dayOf(now)) return 'planned';
  return 'today';
}

/* ---------- ko'rsatkichlar ---------- */
export const TILES = [
  'today',
  'overdue',
  'unanswered',
  'orders',
  'submissions',
  'review',
  'files',
  'errors',
] as const;
export type Tile = (typeof TILES)[number];
export const TILE_INFO: Record<Tile, { title: string; sections: Section[] | 'all' }> = {
  today: { title: 'Bugungi vazifalar', sections: 'all' },
  overdue: { title: 'Muddati o‘tgan', sections: 'all' },
  unanswered: {
    title: 'Javobsiz murojaatlar',
    sections: ['questions', 'messages', 'reports', 'accounts'],
  },
  orders: { title: 'Yangi buyurtmalar', sections: ['orders'] },
  submissions: { title: 'Tekshirilmagan topshiriqlar', sections: [] },
  review: { title: 'Tasdiq kutayotgan materiallar', sections: ['library', 'courses'] },
  files: { title: 'Muammoli fayllar', sections: ['files'] },
  errors: { title: 'Tizimdagi muhim xatolar', sections: ['system'] },
};
const TILE_TAG: Partial<Record<Tile, TaskTag>> = {
  unanswered: 'unanswered',
  orders: 'order-new',
  review: 'review',
  files: 'file',
  errors: 'error',
};
/** Ro'yxat turi: ko'rsatkich kartasi yoki toifa. */
export type ListId = Bucket | Tile | 'open';

/** Ish shu ro'yxatga kiradimi. Kartadagi son ham, ro'yxat ham faqat shu shart bilan. */
export function matches(t: Task, list: ListId, now: number): boolean {
  const b = bucketOf(t, now);
  if (list === 'open') return b !== 'done';
  if ((BUCKETS as readonly string[]).includes(list)) return b === list;
  // rejalashtirilgan murojaat ham javobsiz — ko'rsatkich uni yashirmaydi
  return b !== 'done' && !!t.tag && t.tag === TILE_TAG[list as Tile];
}
export const countOf = (tasks: Task[], list: ListId, now: number) =>
  tasks.reduce((n, t) => n + (matches(t, list, now) ? 1 : 0), 0);

/** Karta qiymati: son yoki null («Ma'lumot olinmadi»). Manba yiqilgan bo'lsa soxta 0 chiqmaydi. */
export function tileValue(tasks: Task[], tile: Tile, failed: Section[], now: number) {
  const { sections } = TILE_INFO[tile];
  const broken = sections === 'all' ? failed.length > 0 : sections.some((s) => failed.includes(s));
  const n = countOf(tasks, tile, now);
  return { n: broken && !n ? null : n, partial: broken && n > 0 };
}

/* ---------- filtr, qidiruv, saralash, sahifalash ---------- */
export type TaskSort = 'main' | 'due' | 'new' | 'old';
export type TaskFilter = {
  list: ListId;
  section?: Section | '';
  /** 'me' — menga biriktirilgan, 'none' — biriktirilmagan */
  who?: '' | 'me' | 'none';
  q?: string;
  sort?: TaskSort;
};
const plainText = (s: string) => s.toLowerCase().replace(/[‘’ʻʼ'`]/g, '');
const far = Number.MAX_SAFE_INTEGER;
export function sortTasks(list: Task[], sort: TaskSort, now: number) {
  const rank = (t: Task) => BUCKETS.indexOf(bucketOf(t, now));
  const due = (t: Task) => (t.snooze && t.snooze > now ? t.snooze : t.due) || far;
  return [...list].sort((x, y) => {
    if (sort === 'new') return y.at - x.at;
    if (sort === 'old') return x.at - y.at;
    if (sort === 'due') return due(x) - due(y) || x.at - y.at;
    const r = rank(x) - rank(y);
    if (r) return r;
    // bajarilganlar — yangisi oldin; qolganlar — muddati yaqini, keyin eng ko'p kutgani
    if (x.doneAt && y.doneAt) return y.doneAt - x.doneAt;
    return due(x) - due(y) || x.at - y.at;
  });
}
export function pickTasks(tasks: Task[], f: TaskFilter, me: string, now: number) {
  const words = plainText(f.q || '')
    .split(/\s+/)
    .filter(Boolean);
  const out = tasks.filter((t) => {
    if (!matches(t, f.list, now)) return false;
    if (f.section && t.section !== f.section) return false;
    if (f.who === 'me' && t.who !== me) return false;
    if (f.who === 'none' && t.who) return false;
    if (!words.length) return true;
    const text = plainText(
      [t.title, t.detail, t.whoName, t.status, SECTION_TITLE[t.section]].filter(Boolean).join(' '),
    );
    return words.every((w) => text.includes(w));
  });
  return sortTasks(out, f.sort || 'main', now);
}
export const PAGE = 15;
export function pageOf<T>(list: T[], page: number, size = PAGE) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(Math.max(1, page), pages);
  return { page: p, pages, total: list.length, items: list.slice((p - 1) * size, p * size) };
}
/** Eng muhim ish: shoshilinch, keyin muddati o'tgan, keyin bugungi. */
export const topTask = (tasks: Task[], now: number) =>
  sortTasks(
    tasks.filter((t) => ['urgent', 'overdue', 'today'].includes(bucketOf(t, now))),
    'main',
    now,
  )[0];

export type TaskPerson = { id: string; name: string; role: string; sections: Section[] };
export type TasksView = {
  now: number;
  me: { id: string; name: string; admin: boolean };
  sections: Section[];
  tasks: Task[];
  /** ma'lumoti olinmagan bo'limlar */
  failed: Section[];
  people: TaskPerson[];
  /** yaqin 3 ta mavzu muddati (hamma uchun ochiq mavzular); null — olinmadi */
  deadlines: { id: string; title: string; due: number }[] | null;
  /** ommaviy amalda bajarilmagan yozuvlar */
  skipped?: { key: string; error: string }[];
};
