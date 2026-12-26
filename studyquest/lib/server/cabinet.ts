import 'server-only';
import type {
  CabinetAsk,
  CabinetChat,
  CabinetFeed,
  CabinetOrder,
  CabinetPay,
  Part,
} from '../cabinet';
import type { Actor } from '../types';
import type { Feature } from '../student-limits';
import { moduleOff, moduleOpened } from './admin/gate';
import { aboutMe } from './cabinet-me';
import { financeOn } from './commerce/on';
import { myPurchases } from './commerce/purchases';
import { myCerts } from './exam';
import { myAsks, unanswered } from './lesson-questions';
import { myBooks } from './library';
import { grantsMine, grantsOn } from './grants';
import { passportMine, passportOn } from './passport';
import { myOrders } from './services';
import { siteGet, siteUpdate } from './site-content';
import { closedFor } from './student-limits';
import { mySupport } from './support';
import { applyOn, myApplyState } from './teacher-apply';
import { standalone } from './unistay/mode';

/* 🗂 12: shaxsiy kabinet va «Bugun» uchun bitta yig'indi. Bu yerda yangi ma'lumot saqlanmaydi: buyurtma, savol,
   suhbat, kitob va sertifikat o'z joyidan o'qiladi (kurs, guruh va muddatlar /api/platform va /api/learn dan keladi).
   Yagona yozuv — «Adminga xabar» va buyurtma yozishmasi oxirgi marta qachon ochilgani (site/cabinetSeen/<uk>/chat va
   /orders): ularning o'zida «o'qildi» belgisi yo'q, o'qilgan javob esa «Bugun»da turib qolmasligi kerak.

   Har manba alohida: bo'lim moduli o'chiq yoki shu odamga yopilgan bo'lsa — o'qilmaydi va maydoni umuman kelmaydi;
   o'qib bo'lmasa — {ok: false} (brauzer «Ma'lumot olinmadi» va «Qayta urinish»ni ko'rsatadi), qolganlari keladi.
   Faqat so'ragan odamning o'z yozuvlari: boshqa odam kaliti so'rovda qabul qilinmaydi. */
export const cabinetOn = () => moduleOpened('my-cabinet');

const uk = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const seenPath = (key: string) => 'cabinetSeen/' + key;
export const SEEN = ['chat', 'orders'] as const;
type Seen = Partial<Record<(typeof SEEN)[number], number>>;
const seenOf = async (a: Actor) => (await siteGet<Seen>(seenPath(uk(a.id)))) || {};

async function orders(a: Actor): Promise<CabinetOrder[] | null> {
  const list = await myOrders(a);
  if (!list?.some((o) => o.need === 'message')) return list;
  const seen = (await seenOf(a)).orders || 0;
  return list.map(({ need, ...o }) =>
    need && (need !== 'message' || o.at > seen) ? { ...o, need } : o,
  );
}

async function asks(a: Actor): Promise<CabinetAsk[] | null> {
  // xodimga kelgan savollar — «Bugungi ishlar»da (10), kabinetda faqat o'z savollari
  if (a.role === 'teacher' || a.role === 'admin') return null;
  const list = await myAsks(a);
  return (
    list &&
    list.slice(0, 50).map((x) => ({
      ref: x.ref,
      title: x.lessonTitle || x.courseTitle,
      status: x.status,
      at: x.upd,
      ...(x.unread > 0 ? { reply: true as const } : {}),
      ...(x.unread === 0 && unanswered(x) ? { wait: true as const } : {}),
      ...(x.kind ? { report: true as const } : {}),
    }))
  );
}
async function chat(a: Actor, now: number): Promise<CabinetChat | null> {
  const last = await mySupport(a, now);
  if (!last) return null;
  if (!last.staff) return { at: last.at, wait: true };
  const seen = (await seenOf(a)).chat || 0;
  return { at: last.at, ...(last.at > seen ? { reply: true as const } : {}) };
}

/** 💳 15: xaridlar — holati va odamning o'zidan kutilayotgan ish (savolga javob, rad etilganini tuzatish). */
async function pays(a: Actor): Promise<CabinetPay[]> {
  return (await myPurchases(a)).map((p) => {
    const c = p.state === 'open' ? p.claim?.state : undefined;
    return {
      id: p.id,
      ...(p.kind === 'service' ? { order: p.product.split('/')[1] } : {}),
      title: p.title,
      at: p.claim?.at || p.paidAt || p.at,
      amount: p.amount,
      state:
        p.state === 'paid' || p.state === 'refunded'
          ? p.state
          : c === 'checking'
            ? ('checking' as const)
            : ('open' as const),
      ...(c === 'question' || c === 'rejected' ? { need: c } : {}),
    };
  });
}

export async function cabinetFeed(a: Actor, now = Date.now()): Promise<CabinetFeed> {
  const shut = new Set<Feature>(await closedFor(a));
  const out: CabinetFeed = {};
  const add = async <K extends keyof CabinetFeed>(
    key: K,
    module: string | null,
    feature: Feature | null,
    load: () => Promise<unknown>,
  ) => {
    if ((module && moduleOff(module)) || (feature && shut.has(feature))) return;
    let part: Part<unknown> = { ok: false };
    try {
      const v = await load();
      // null — bo'lim administrator tomonidan yopilgan (suhbat uchun esa — hali yozilmagan)
      if (v === null && key !== 'chat' && key !== 'teach') return;
      if (v === undefined) return;
      part = { ok: true, v };
    } catch {
      console.error('Cabinet source failed:', key);
    }
    out[key] = part as CabinetFeed[K];
  };
  await Promise.all([
    add('orders', 'services', 'services', () => orders(a)),
    add('asks', 'lesson-questions', null, () => asks(a)),
    // administrator o'ziga yozmaydi: unga kelgan xabarlar — «Bugungi ishlar»da
    ...(a.role === 'admin' ? [] : [add('chat', 'support', 'chat', () => chat(a, now))]),
    add('books', 'library', 'library', () => myBooks(a)),
    add('certs', 'exam', null, () => myCerts(a)),
    ...(financeOn() ? [add('pays', null, null, () => pays(a))] : []),
    ...(applyOn() ? [add('teach', null, null, () => myApplyState(a, now))] : []),
    ...(grantsOn() ? [add('grants', null, null, () => grantsMine(a, now))] : []),
    ...(passportOn() ? [add('passport', null, null, () => passportMine(a, now))] : []),
    ...(standalone() ? [add('me', null, null, () => aboutMe(a))] : []),
  ]);
  return out;
}

/** «Adminga xabar» suhbati yoki «Buyurtmalarim» ochildi: undagi javoblar o'qildi (faqat o'z yozuvi). */
export const markSeen = (a: Actor, what: (typeof SEEN)[number], now = Date.now()) =>
  siteUpdate({ [seenPath(uk(a.id)) + '/' + what]: now });

/** Hisob o'chirilganda. */
export const forgetCabinet = (key: string) => ({ [seenPath(key)]: null });
