/* 📈 11: «Foydalanish statistikasi». Odam emas, TASHRIF sanaladi: bitta brauzer oynasidagi bitta kirish. Har tashrifda har
   bosqich ko'pi bilan bir marta sanaladi; oyna yopilsa yoki 30 daqiqa hech narsa qilinmasa — keyingisi yangi tashrif.
   Serverga faqat «yo'l, bosqich, turi» boradi va kunlik songa qo'shiladi (jadval: usage_counts). Ism, login, IP,
   xabar, qidiruv matni, qurilma izi, xizmat, kitob yoki kurs nomi yuborilmaydi va yozilmaydi.

   look — bo'limni ko'rdi (tanlash shart emas: bu «boshlagan» ham, «muvaffaqiyatsiz» ham emas);
   pick — o'zi tanladi: yo'l shu yerdan boshlanadi; done — oxiriga yetdi. */

export const USAGE_PATHS = {
  service: ['look', 'pick', 'fill', 'done'],
  book: ['look', 'pick', 'read', 'done'],
  lesson: ['look', 'pick', 'open', 'done'],
} as const;
export type UsagePath = keyof typeof USAGE_PATHS;
export type UsageStep = 'look' | 'pick' | 'fill' | 'read' | 'open' | 'done';
export type UsageKind = 'step' | 'error';
/** Yo'lga bog'lanmagan bo'limdagi xato: site + part. */
export type UsageEvent = [path: UsagePath | 'site', step: UsageStep | 'part', kind: UsageKind];

export const VISIT_IDLE = 30 * 60_000;
export const USAGE_DAYS = [7, 30, 90] as const;

export const usageEventOk = (path: unknown, step: unknown, kind: unknown): boolean =>
  path === 'site'
    ? step === 'part' && kind === 'error'
    : typeof path === 'string' &&
      Object.hasOwn(USAGE_PATHS, path) &&
      (USAGE_PATHS[path as UsagePath] as readonly unknown[]).includes(step) &&
      (kind === 'step' || kind === 'error');

/** Shu tashrifda sanab bo'lingan bosqichlar («service.pick», xato — «service.done!»). */
export type Visit = { at: number; seen: string[] };
export const visitKey = ([path, step, kind]: UsageEvent) =>
  path + '.' + step + (kind === 'error' ? '!' : '');

/** Yangi hodisadan keyingi tashrif holati va yuboriladigan hodisalar.
    Kitob va xizmatda oraliq bosqich o'tkazib yuborilgan bo'lsa (masalan, «Davom ettirish» tugmasi) — u ham sanaladi,
    aks holda keyingi bosqich oldingisidan ko'p chiqardi. Darsda esa yo'l faqat kurs sahifasidan boshlanadi: kursni
    allaqachon o'qiyotgan odam darsni bosh sahifadan ochsa, u «kursdan birinchi darsgacha» yo'liga kirmaydi. */
export function visitAfter(
  visit: Visit | null,
  event: UsageEvent,
  now: number,
): { visit: Visit; send: UsageEvent[] } {
  const fresh = !visit || now - visit.at > VISIT_IDLE || now < visit.at;
  const seen = fresh ? [] : [...visit.seen];
  const send: UsageEvent[] = [];
  const add = (e: UsageEvent) => {
    if (seen.includes(visitKey(e))) return;
    seen.push(visitKey(e));
    send.push(e);
  };
  const [path, step, kind] = event;
  if (path === 'site' || kind === 'error' || step === 'look') add(event);
  else {
    const steps = USAGE_PATHS[path] as readonly UsageStep[];
    if (path !== 'lesson' || step === 'pick' || seen.includes('lesson.pick'))
      for (const s of steps.slice(0, steps.indexOf(step as UsageStep) + 1)) add([path, s, 'step']);
  }
  return { visit: { at: now, seen }, send };
}

export type UsageRow = { path: string; step: string; kind: string; n: number };
export type UsagePathView = {
  id: UsagePath;
  /** bo'limni ko'rgan, lekin hech narsa tanlamagan tashriflar (xato emas) */
  browsed: number;
  started: number;
  finished: number;
  /** tanlashdan boshlab har bosqichga yetganlar; left — shu yerda to'xtaganlar */
  steps: { step: UsageStep; n: number; left: number }[];
  errors: { step: UsageStep; n: number }[];
};
export type UsageView = {
  days: number;
  from: string;
  to: string;
  /** birinchi yozuv kuni; null — hali hech narsa sanalmagan */
  since: string | null;
  paths: UsagePathView[];
  /** yo'llarga kirmaydigan bo'limlardagi xatolar */
  site: number;
};

/** Kunlik sonlardan ko'rinish. Yarim tunda o'tgan yoki hali davom etayotgan tashrif farqi manfiy chiqmasin. */
export function usageSummary(rows: UsageRow[]): Pick<UsageView, 'paths' | 'site'> {
  const n = (path: string, step: string, kind: UsageKind) =>
    rows
      .filter((r) => r.path === path && r.step === step && r.kind === kind)
      .reduce((s, r) => s + Number(r.n), 0);
  return {
    paths: (Object.keys(USAGE_PATHS) as UsagePath[]).map((id) => {
      const all = USAGE_PATHS[id] as readonly UsageStep[];
      const chain = all.slice(1);
      const counts = chain.map((s) => n(id, s, 'step'));
      return {
        id,
        browsed: Math.max(0, n(id, 'look', 'step') - counts[0]),
        started: counts[0],
        finished: Math.min(counts[0], counts[counts.length - 1]),
        steps: chain.map((step, i) => ({
          step,
          n: counts[i],
          left: i < chain.length - 1 ? Math.max(0, counts[i] - counts[i + 1]) : 0,
        })),
        errors: all.map((step) => ({ step, n: n(id, step, 'error') })).filter((e) => e.n > 0),
      };
    }),
    site: n('site', 'part', 'error'),
  };
}
