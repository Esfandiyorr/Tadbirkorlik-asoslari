'use client';
import {
  visitAfter,
  visitKey,
  type UsageEvent,
  type UsagePath,
  type UsageStep,
  type Visit,
} from '@/lib/usage';

/* 📈 11: brauzerdagi hisoblagich. Tashrif holati faqat shu oynaning sessionStorage'ida: qaysi bosqichlar sanalgani va
   yuborilmaganlari — ism, id yoki belgi yo'q; oyna yopilsa o'chadi. Yuborilmasa (internet yo'q) keyinroq qayta
   uriniladi; sayt ishiga hech qachon xalaqit bermaydi. */
const KEY = 'sq-usage';
const DELAY = 1500;
type Saved = { v: Visit | null; q: UsageEvent[] };

/** null — hali ma'lum emas (hisob yuklanmagan): hodisalar shu yerda kutadi */
let on: boolean | null = null;
let who = '';
let early: UsageEvent[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let sending = false;
/** sahifa yopilyapti yoki yangilanyapti: brauzer uzgan so'rovlar — texnik xato emas */
let leaving = false;

const read = (): Saved => {
  try {
    const x = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (x && Array.isArray(x.q)) return x;
  } catch {}
  return { v: null, q: [] };
};
const write = (x: Saved) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(x));
  } catch {}
};
const later = () => {
  timer ??= setTimeout(() => {
    timer = null;
    void flush();
  }, DELAY);
};

/** Yuborishdan OLDIN navbatdan olinadi: javob kelguncha sahifa yopilsa, yangi sahifa uni ikkinchi marta sanamaydi. */
async function flush() {
  const { v, q } = read();
  if (!on || sending || !q.length) return;
  sending = true;
  const part = q.slice(0, 20);
  write({ v, q: q.slice(20) });
  const back = () => {
    const now = read();
    if (on && !leaving) write({ ...now, q: [...part, ...now.q].slice(-40) });
  };
  try {
    const r = await fetch('/api/usage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ e: part }),
      keepalive: true,
    });
    // server vaqtincha ishlamayapti — navbatga qaytadi; rad etilgan (4xx) qayta yuborilmaydi
    if (r.status >= 500) back();
    else if (read().q.length) later();
  } catch {
    back(); // tarmoq yo'q — «online» bo'lganda yoki keyingi hodisada qayta yuboriladi
  } finally {
    sending = false;
  }
}

function add(e: UsageEvent) {
  if (on === false || (leaving && e[2] === 'error')) return;
  if (on === null) {
    if (early.length < 20) early.push(e);
    return;
  }
  const saved = read();
  const { visit, send } = visitAfter(saved.v, e, Date.now());
  write({ v: visit, q: [...saved.q, ...send].slice(-40) });
  if (send.length) later();
}

/** Bosqichga yetdi. */
export const reached = (path: UsagePath, step: UsageStep) => add([path, step, 'step']);
/** Shu bosqichda texnik xato chiqdi (ruxsat yo'qligi yoki noto'g'ri to'ldirish — xato emas). */
export const broke = (path: UsagePath, step: UsageStep) => add([path, step, 'error']);
/** Server yoki tarmoq xatosimi (rad javobi — 4xx — emas). */
export const technical = (e: unknown) => {
  const status = Number((e as { status?: number } | null)?.status);
  return e instanceof TypeError || status === 0 || status >= 500;
};
/** Bo'lim yuklanmadi yoki ishlayotganda yiqildi: qaysi yo'l ekani manzildan (id va nomlar olinmaydi). */
export function sectionBroke(block?: boolean) {
  // sahifaning bitta bloki (yangiliklar, eslatma …) — hech bir yo'lga tegishli emas
  if (block) return add(['site', 'part', 'error']);
  const page = location.hash.slice(1).split('/')[0];
  if (page === 'services') broke('service', 'look');
  else if (page === 'library') broke('book', 'look');
  else if (page === 'courses' || page === 'course') broke('lesson', 'look');
  else if (page === 'lesson') broke('lesson', 'open');
  else add(['site', 'part', 'error']);
}

/** Hisob ma'lum bo'ldi: sanaladimi. Boshqa odam kirsa yoki chiqilsa — tashrif noldan. */
export function setUsage(active: boolean, user: string) {
  if (!active || (who && who !== user)) {
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
  }
  who = active ? user : '';
  on = active;
  const waiting = early;
  early = [];
  if (active) {
    waiting.forEach(add);
    later();
  }
}
if (typeof window !== 'undefined') {
  const away = () => {
    leaving = true;
    // yuklab olish havolasi kabi holatda sahifa joyida qoladi
    setTimeout(() => (leaving = false), 10_000);
  };
  window.addEventListener('beforeunload', away);
  window.addEventListener('pagehide', away);
  window.addEventListener('pageshow', () => (leaving = false));
  window.addEventListener('online', () => void flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}
