/* 🏅 Taqdimotli dars bali — sof hisob (server va sinovlar uchun). Qoida asl dvigatel bilan AYNAN bir xil
   (_reyting-manba/engine_js.txt, markOf): har mavzu 100 ball —
     30 — ko'rilgan slaydlar ulushi · 20 — faol vaqt (1 soat = to'liq) · 50 — to'g'ri javoblar ulushi;
     o'qituvchi baholaydigan topshirig'i bor mavzuda (8-mavzu) test (50 − topshiriq) ball beradi.
   Har slayd va savol bir marta sanaladi. Brauzer yuborgan umumiy ballga ishonilmaydi — u shu yerda hisoblanadi. */

export const LESSON_ID = /^m(?:[1-9]|1[0-5])$/;
export const ACTIVE_SECONDS = 3600;
/** 3 soatdan keyin vaqt sanalmaydi (dvigatelda ham shunday). */
export const MAX_SECONDS = ACTIVE_SECONDS * 3;
/** Vaqt hisobida tarmoq kechikishi uchun ruxsat etilgan farq, soniya. */
const TIME_SLACK = 45;
const MAX_DEVICES = 40;

export type TopicMeta = { slides: number; quiz?: number; task?: number };
export type TopicData = {
  sl?: Record<string, number>;
  ac?: Record<string, number>;
  nw?: Record<string, number>;
  tm?: Record<string, number>;
  /** ball beriladigan test urinishlari */
  qa?: number;
  /** o'qituvchi qayta ochgan urinishlar va muddati */
  qx?: number;
  fx?: number;
  /** mavzu birinchi ochilgan vaqt */
  f?: number;
};

const ACT = /^(?:test\d{1,2}|xw\d{1,2}|xwAll|task[A-Za-z0-9_-]{1,12})$/;
const DEVICE = /^[a-z0-9]{2,24}$/;
const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const seconds = (tm?: Record<string, number>) =>
  Object.values(tm || {}).reduce((s, v) => s + num(v), 0);

export function topicScore(meta: TopicMeta, d: TopicData, taskMark = 0) {
  const slides = Object.keys(d.sl || {}).length;
  const correct = Object.keys(d.ac || {}).filter((k) => k !== 'xwAll').length;
  const time = seconds(d.tm);
  const task = Math.max(0, Math.min(50, num(meta.task)));
  const z =
    0.3 * Math.min(1, slides / Math.max(1, meta.slides)) +
    0.2 * Math.min(1, time / ACTIVE_SECONDS) +
    ((50 - task) / 100) * Math.min(1, correct / Math.max(1, meta.quiz || 15)) +
    (task ? Math.min(task, num(taskMark)) : 0) / 100;
  return { points: Math.round(z * 1000) / 10, slides, correct, seconds: Math.round(time) };
}

/**
 * Brauzer yuborgan yozuvni saqlangani bilan birlashtirish. Hech narsa kamaymaydi: slayd va javoblar qo'shiladi,
 * vaqt qurilma bo'yicha eng kattasi olinadi. Notanish kalitlar tashlanadi; vaqt esa haqiqiy o'tgan vaqtdan
 * (elapsed, soniya) tez o'smaydi. O'qituvchi maydonlari (qx, fx) brauzerdan qabul qilinmaydi.
 */
export function mergeTopic(
  meta: TopicMeta,
  stored: TopicData,
  sent: TopicData,
  elapsed: number,
): TopicData {
  const out: TopicData = structuredClone(stored);
  const slideOk = (k: string) => {
    const m = /^slide(\d{1,3})$/.exec(k);
    return !!m && Number(m[1]) < meta.slides;
  };
  const add = (
    field: 'sl' | 'ac' | 'nw',
    ok: (k: string) => boolean,
    value: (v: unknown) => number,
  ) => {
    for (const [k, v] of Object.entries(sent[field] || {})) {
      if (!ok(k) || (out[field] && k in out[field]!)) continue;
      (out[field] ||= {})[k] = value(v);
    }
  };
  add('sl', slideOk, () => 1);
  // to'g'ri javob — faqat test boshlangan bo'lsa; krossvord va masalada urinish sanalmaydi
  const attempts = Math.max(num(stored.qa), Math.min(1000, Math.floor(num(sent.qa))));
  add(
    'ac',
    (k) => ACT.test(k) && (!k.startsWith('test') || attempts > 0),
    (v) => Math.min(20, Math.max(1, Math.round(num(v)))),
  );
  add(
    'nw',
    (k) => (slideOk(k) && !!out.sl?.[k]) || (ACT.test(k) && !!out.ac?.[k]),
    () => 1,
  );
  if (attempts) out.qa = attempts;
  const first = Math.floor(num(sent.f));
  if (first) out.f = out.f ? Math.min(out.f, first) : first;
  let room = Math.min(
    Math.max(0, elapsed) + TIME_SLACK,
    Math.max(0, MAX_SECONDS - seconds(out.tm)),
  );
  for (const [k, v] of Object.entries(sent.tm || {})) {
    if (!DEVICE.test(k)) continue;
    const before = num(out.tm?.[k]);
    if (!before && Object.keys(out.tm || {}).length >= MAX_DEVICES) continue;
    const grow = Math.min(room, Math.round(num(v)) - before);
    if (grow <= 0) continue;
    (out.tm ||= {})[k] = Math.round(before + grow);
    room -= grow;
  }
  return out;
}

/** Toshkent vaqti (UTC+5) bo'yicha kun va shu haftaning dushanbasi — «YYYY-MM-DD». */
export const pointsDay = (now: number) => new Date(now + 18_000_000).toISOString().slice(0, 10);
