import 'server-only';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import type { CabinetOrder } from '../cabinet';
import {
  ACTIVE_MAX,
  DEFAULT_PRICE,
  DIR_IDS,
  PRICE_MODES,
  SERVICE_ARTS,
  SERVICE_GROUPS,
  cardOf,
  priceText,
  BUDGET_MAX,
  FILE_CHUNK,
  FILE_MAX,
  FILES_PER_ORDER,
  FILE_TYPES,
  KEEP_DAYS,
  PAY_MIN,
  RECEIPT_EXT,
  PRODUCTS,
  SERVICE_KINDS,
  TRIAL_PRICE,
  hasTrialDebt,
  fileExt,
  formatSum,
  isActive,
  isProduct,
  serviceKind,
  type ProductId,
  type AdminOrder,
  type CaseBrief,
  type FileExt,
  type FixMark,
  type OrderFile,
  type OrderMsg,
  type ReadyOrder,
  type OrderStage,
  type ServiceCard,
  type ServiceDir,
  type ServiceGroup,
  type ServicePrice,
  type ServiceTerms,
  type WorkOrder,
  type WorkView,
  type ServiceOrder,
  type ServiceBan,
  type ServiceSetting,
  type ServiceStatus,
  type ServicesAdminView,
  type ServicesView,
} from '../services';
import {
  TARIFF_MAX,
  UNIT_IDS,
  readyDay,
  WORKDAYS,
  tashkentDay,
  type Deal,
  type ExtraCost,
  type Move,
  type Offer,
  type Tariff,
  type UnitId,
} from '../service-tariff';
import {
  agree,
  answerExtra,
  answerMove,
  askExtra,
  askFix,
  askMove,
  dealOf,
  dueAlert,
  pending,
  propose,
  serverQuote,
} from './service-deal';
import {
  forgetMaker,
  makers,
  makersAdmin,
  ratePath,
  sampleForOwner,
  sampleOwner,
} from './service-makers';
import { ApiError, administrator, check } from './auth';
import { demo, legacyDb, repository } from './repository';
import { siteGet, siteTransaction, siteUpdate } from './site-content';
import { sendPush } from './push';
import { later } from './background';
import { notifyTexts } from './cms/notify';
import { supportAct } from './support';
import { grantPremium, premiumInfo, premiumKey } from './premium';
import { grantExamAccess } from './exam';
import { assignee, personSections, hasDuty, requireDuty, staffPeople } from './admin/duties';
import { journal } from './admin/journal';
import { editRecord, plain, staleMessage } from './admin/records';
import { editPaidOrder, type Bill } from './commerce/orders';
import { orderClosing } from './commerce/purchases';
import { financeOn } from './commerce/on';
import {
  canDownload,
  careOn,
  delivered,
  dropPages,
  fileOpen,
  freshCount,
  inWork,
  makeSample,
  openFiles,
  prepareWork,
  sampleFor,
  seenWork,
  showWork,
  worksFor,
  type SampleRow,
  type WorkRow,
} from './commerce/works';
import { caseBriefs } from './commerce/cases';
import { mfaReady } from './unistay/access';
import { standalone } from './unistay/mode';
import { course } from '../seed';

/* 💼 Pullik xizmatlar. Sayt daraxtida (site/…; mustaqil rejimda PostgreSQL) — brauzerlar tegolmaydi, faqat server:
     serviceInfo                        = {how, open, shown} — to'lov yo'riqnomasi; bo'lim ishga tushganmi;
                                           bo'lim menyuda ko'rinadimi (yo'q bo'lsa — vaqtincha yopiq)
     serviceCatalog/<xizmat>            = sozlama (lib/services.ts ServiceSetting): nom, tavsif, natija, narx, muddat,
                                           ijrochi, holat, versiya; own — administrator qo'shgan xizmat
     serviceOrders/<buyurtmachi>/<id>   = buyurtma: matn, shartlar nusxasi (terms), bosqich, to'lov, yozishma, fayllar
     serviceFiles/<buyurtmachi>/<fayl>/<n> = faylning n-bo'lagi (base64, ≤ 2,5 MB)
     serviceStats/<yo'nalish>/<foydalanuvchi>    — shu xizmatga buyurtma bergan (kartadagi «N kishi foydalandi»)
     serviceInterest/<yo'nalish>/<foydalanuvchi> — «tez orada» paytida kutayotganini bildirgan («N kishi kutmoqda»)
   Buyurtma yo'li (stage): new → seen → accepted → work → check → review (Tayyor) → done; istalgan paytda cancel.
   status — umumiy holat: new…check bosqichlarida «work» (to'lov va fayl qoidalari shunga bog'langan).
   Narx: buyurtma paytidagi shart (terms) buyurtmada qoladi, katalog o'zgarsa ham o'zgarmaydi. Kelishilgan narx — total;
   uni administrator aytadi, buyurtmachi tasdiqlaydi (agreedAt), shundan keyin ish boshlanadi.
   To'lov: natija yuborilgach buyurtmachi summani yozib (budget) chekni yuklaydi (paidAt), administrator tasdiqlaydi
   (payOk). Yangi to'lov tizimi yo'q; 14-bosqichdagi Click/Payme shu total va payOk'ga ulanadi.
   Ijrochi (exec): faqat o'ziga biriktirilgan buyurtmani, to'lov va aloqa ma'lumotisiz ko'radi (workView, workServices).
   Ichki izohlar (notes) buyurtmachiga qaytarilmaydi.
   🧮 14: tarif (serviceCatalog/<xizmat>/tariff) — hisoblagich; kelishilgan shartlar nusxasi buyurtmaning deal
   maydonida (service-deal.ts). Ijrochi sahifalari, namunalar va baholar — service-makers.ts.
   🛍 Mahsulot (yakuniy test, Premium): «To‘lov qildim» bosilgach, to‘lov tekshiruvga tushadi. Administrator
   to‘lovni tasdiqlagach (payOk), mahsulot ochiladi (granted) va buyurtma yakunlanadi.
   To‘lov topilmasa, administrator buyurtmani rad etishi yoki bloklashi (ban) mumkin. Blokda buyurtma bekor qilinadi,
   serviceBans/<foydalanuvchi> yoziladi (pullik xizmatlar yopiladi), xohlasa saytga kirish ham bloklanadi.
   Mahsulot sotib olish bo'lim yopiq bo'lsa ham ishlaydi.
   Fayllar bekor qilinganda darhol, yakunlangandan KEEP_DAYS kun keyin o'chiriladi. */

const WORK_STAGES = ['new', 'seen', 'accepted', 'work', 'check'] as const;
type WorkStage = (typeof WORK_STAGES)[number];
type StoredFile = {
  side: 'in' | 'out' | 'pay';
  name: string;
  ext: FileExt;
  size: number;
  chunks: number;
  at: number;
  by?: string;
  ready?: boolean;
  discarded?: true;
  got?: Record<string, number>;
  /** nechanchi tuzatish davrida biriktirilgan (yo'q — buyurtma berilganda) */
  round?: number;
  /** 📦 16.1: oldingi versiyaniki — dalil sifatida turadi, keyingi versiyaga kirmaydi */
  old?: true;
};
export type Stored = {
  uid: string;
  name: string;
  group?: string;
  email?: string;
  role?: string;
  kind: string;
  title: string;
  text: string;
  budget?: number;
  trial?: true;
  trialChargedAt?: number;
  due?: string;
  contact?: string;
  /** eski yozuvlarda: new/quoted (jamoa narx aytgan davr), open/assigned/paid (ijrochilar bozori davri) */
  status: ServiceStatus | 'new' | 'quoted' | 'open' | 'assigned' | 'paid';
  /** umumiy holat «work» ichidagi bosqich; yo'q bo'lsa (10 dan oldingi buyurtma) — «Bajarilmoqda» */
  stage?: WorkStage;
  terms?: ServiceTerms;
  total?: number;
  agreedAt?: number;
  /** takroriy bosishda ikkinchi buyurtma ochilmasin: brauzer bergan kalit */
  rid?: string;
  /** 🤝 14: kelishuv nusxasi, amaldagi muddat, tuzatishlar va javob kutayotgan so'rovlar (service-deal.ts) */
  deal?: Deal;
  ready?: string;
  fixes?: number;
  fixUsed?: number;
  offer?: Offer;
  extra?: ExtraCost;
  fixAsk?: { text: string; at: number };
  move?: Move;
  moves?: { from?: string; to: string; by: 'user' | 'team'; at: number }[];
  /** muddat xabari yuborilgan muddat (har muddat uchun bir marta) */
  told?: { near?: string; late?: string };
  exec?: { id: string; name: string };
  notes?: Record<string, { by: string; text: string; at: number }>;
  at: number;
  upd: number;
  paidAt?: number;
  paidNote?: string;
  payOk?: number;
  approving?: { at: number; by: string; days: number };
  rejectedPayments?: { at: number; amount: number; note?: string; reason?: string }[];
  granted?: number;
  /** 💎 Premium qancha kunga ochilgan */
  days?: number;
  /** 📥 natija fayllarini yuklab olish: administrator ochgan/yopgan (yo'q bo'lsa — to'lov qabul qilinganda ochiq) */
  dlOpen?: boolean;
  /** 💳 15: shu buyurtmaning xaridi — qisqa nusxa, faqat commerce/orders.ts pul yozuvi bilan birga yangilaydi */
  bill?: Bill;
  /** qo'shimcha haq chiqquncha to'liq to'langan fayllar: shu vaqtgacha topshirilganlari ochiq qoladi */
  openTill?: number;
  deliveredAt?: number;
  doneAt?: number;
  reason?: string;
  link?: string;
  expired?: boolean;
  rating?: number;
  review?: string;
  /** 📦 16.1 («order-care»): topshirilgan versiyalar, yuborilmagan namuna va tuzatish so'ralgan joylar (works.ts) */
  works?: WorkRow[];
  pre?: SampleRow;
  marks?: FixMark[];
  files?: Record<string, StoredFile>;
  msgs?: Record<string, { from: 'user' | 'worker' | 'team'; text: string; at: number }>;
};
type All = Record<string, Record<string, Stored>>;
const DAY = 86400000;
const STALE_MS = DAY;
const ID = /^[a-z0-9]{6,40}$/;
const UK = /^[A-Za-z0-9_-]{1,120}$/;
/** administrator qo'shgan xizmat id si */
const OWN_ID = /^x[a-z0-9]{6,30}$/;
const ORDERS_MAX = 50;
const MSGS_MAX = 150;
const NOTES_MAX = 50;
export { statusOf as orderStatus };
export const keyOf = (id: string) => id.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
const newId = (now: number) => now.toString(36) + randomUUID().replace(/-/g, '').slice(0, 8);
const orderPath = (uk: string, id: string) => 'serviceOrders/' + uk + '/' + id;
const dataPath = (uk: string, fid: string) => 'serviceFiles/' + uk + '/' + fid;
/** Eski yozuvlar (new/quoted/open/assigned/paid) ham «tayyorlanmoqda» bo'lib ko'rinadi. */
const statusOf = (s: Stored): ServiceStatus =>
  s.status === 'review' || s.status === 'done' || s.status === 'cancel' ? s.status : 'work';
/** Aniq bosqich: buyurtmachi va xodimlar ko'radigan holat. */
const stageOf = (s: Stored): OrderStage => {
  const st = statusOf(s);
  if (st !== 'work') return st;
  return !isProduct(s.kind) && s.stage && WORK_STAGES.includes(s.stage) ? s.stage : 'work';
};
/** 💳 15: buyurtma umumiy hisob orqali to'lanadi («finance» moduli). Chekli eski yo'l faqat mahsulot, sinov tarifi va
    modul yoqilishidan oldin to'langan buyurtmalarda qoladi. */
const billed = (s: Stored) =>
  !!s.bill || (financeOn() && !isProduct(s.kind) && !s.trial && !s.paidAt && !s.payOk);
const PAY_WINDOW = 'Bu buyurtma «To‘lash» oynasi orqali to‘lanadi. Sahifani yangilang.';

/* ---------- 📖 o'qish ---------- */
type Marks = Record<string, Record<string, number>>;
/** Har bir xizmat bo'yicha nechta odam (va jami nechta turli odam). */
function tally(raw: Marks | null) {
  const per: Record<string, number> = {};
  const all = new Set<string>();
  for (const [id, list] of Object.entries(raw || {})) {
    const who = Object.keys(list || {}).filter((u) => UK.test(u));
    per[id] = who.length;
    who.forEach((u) => all.add(u));
  }
  return { per, total: all.size };
}
/** all — administratorga: arxivlangan, ijrochi va versiya bilan. Talabaga arxivlangani va xodim nomi berilmaydi. */
async function readCatalog(all: boolean) {
  const [set, used, wants] = await Promise.all([
    siteGet<Record<string, ServiceSetting>>('serviceCatalog').then((v) => v || {}),
    siteGet<Marks>('serviceStats').then(tally),
    siteGet<Marks>('serviceInterest').then(tally),
  ]);
  const known = new Set(SERVICE_KINDS.map((k) => k.id));
  const own = Object.keys(set)
    .filter((id) => !known.has(id) && OWN_ID.test(id) && set[id]?.own)
    .sort((x, y) => (set[x].at || 0) - (set[y].at || 0));
  const catalog = [...SERVICE_KINDS.map((k) => k.id), ...own].flatMap((id) => {
    const card = cardOf(
      id,
      SERVICE_KINDS.find((k) => k.id === id),
      set[id] || {},
      used.per[id] || 0,
      wants.per[id] || 0,
    );
    if (!card || (!all && card.state === 'archived')) return [];
    if (all) return [card];
    // tasdiqlanmagan tarif foydalanuvchiga umuman yuborilmaydi
    const { exec: _, v: __, tariff, ...open } = card;
    return [{ ...open, ...(tariff?.ok ? { tariff } : {}) } as ServiceCard];
  });
  return { catalog, people: used.total, fans: wants.total };
}
const FIX_DAYS = 3;
async function readInfo() {
  const v = await siteGet<{
    how?: string;
    open?: boolean;
    shown?: boolean;
    trial?: boolean;
    workdays?: number[];
    fixDays?: number;
  }>('serviceInfo');
  return {
    how: v?.how || '',
    workdays: v?.workdays?.length ? Object.values(v.workdays) : WORKDAYS,
    // 🔁 16.1: bepul tuzatishga beriladigan ish kuni
    fixDays: v?.fixDays || FIX_DAYS,
    open: v?.open === true,
    // Eski ochiq sozlama sinovda boshlaydi. To‘liq rejim aniq tanlanadi.
    trial: v?.open === true && v.trial !== false,
    // 🔒 administrator «Bo'limni ochish» bosmaguncha bo'lim vaqtincha yopiq (menyuda yo'q, foydalanuvchi amallari qabul qilinmaydi)
    shown: v?.shown === true,
  };
}
export async function readAll() {
  return ((await siteGet<All>('serviceOrders')) || {}) as All;
}
async function fulfil(s: Stored, id: string, approval: NonNullable<Stored['approving']>) {
  const product = PRODUCTS[s.kind as ProductId];
  if (product.premium)
    await grantPremium(
      s.uid,
      s.name,
      s.group || '',
      approval.days,
      approval.by,
      approval.at,
      Number(s.budget) || 0,
      id,
    );
  else await grantExamAccess(s.uid, s.name, approval.by, 'order:' + id, approval.at);
}
/** 💎 Premium muddati: eski tarif — o'z muddati, yangisi — administrator tanlagani (bo'lmasa 1 oy). */
const premiumDays = (kind: string, days?: number) =>
  (isProduct(kind) && PRODUCTS[kind].days) || days || 30;
/** ⛔ To'lov topilmadi: ochilgan mahsulot yopiladi (yakuniy test — shu buyurtma ochgan bo'lsa; Premium — butunlay). */
async function revoke(s: Stored, id: string) {
  if (!isProduct(s.kind)) return;
  if (PRODUCTS[s.kind].premium) await siteUpdate({ ['premium/' + premiumKey(s.uid)]: null });
  else {
    const access = await siteGet<{ via?: string }>('examAccess/' + keyOf(s.uid));
    if (access?.via === 'order:' + id) await siteUpdate({ ['examAccess/' + keyOf(s.uid)]: null });
  }
}
/** 🔒 Saytga kirishni bloklash yoki ochish: TerDU talabasi — asl yozuvidagi holat, boshqalar — hisob belgisi. */
async function blockAccount(uid: string, blocked: boolean) {
  if (uid.startsWith('legacy_')) {
    if (demo()) return; // demo muhit jonli talabalar bazasiga tegmaydi
    await legacyDb()
      .ref('students/' + uid.slice(7) + '/status')
      .transaction((v: string | null) =>
        v === null ? v : blocked ? 'blocked' : v === 'blocked' ? 'ok' : v,
      );
    return;
  }
  const repo = await repository();
  await repo.transaction(async (tx) => {
    const u = await tx.get('users', uid);
    if (u) tx.set('users', uid, { ...u, blocked });
  });
}
async function readBans() {
  return (await siteGet<Record<string, Omit<ServiceBan, 'uk'>>>('serviceBans')) || {};
}

function files(s: Stored): OrderFile[] {
  return Object.entries(s.files || {})
    .filter(([fid, f]) => ID.test(fid) && f?.ready && !f.discarded && !f.old && f.ext in FILE_TYPES)
    .sort(([, a], [, b]) => (a.at || 0) - (b.at || 0))
    .map(([fid, f]) => ({
      id: fid,
      side: f.side === 'out' ? 'out' : f.side === 'pay' ? 'pay' : 'in',
      name: f.name,
      ext: f.ext,
      size: f.size,
      chunks: f.chunks,
      at: f.at,
    }));
}
function msgs(s: Stored): OrderMsg[] {
  return Object.entries(s.msgs || {})
    .filter(([, m]) => m && typeof m.text === 'string')
    .sort(([, a], [, b]) => (a.at || 0) - (b.at || 0))
    .map(([mid, m]) => ({
      id: mid,
      // eski (ijrochilar davridagi) ijrochi xabarlari ham «jamoa» tomonida ko'rinadi
      from: m.from === 'user' ? 'user' : 'team',
      text: m.text,
      at: m.at,
    }));
}
/** Buyurtma (buyurtmachi yoki administrator uchun). */
function toOrder(uk: string, id: string, s: Stored): ServiceOrder {
  return {
    id,
    uk,
    kind: s.kind,
    title: s.title,
    text: s.text,
    budget: Number(s.budget) || 0,
    ...(s.trial ? { trial: s.trial } : {}),
    ...(s.trialChargedAt ? { trialChargedAt: s.trialChargedAt } : {}),
    status: statusOf(s),
    stage: stageOf(s),
    ...(s.terms ? { terms: s.terms } : {}),
    ...(s.total ? { total: s.total } : {}),
    ...(s.agreedAt ? { agreedAt: s.agreedAt } : {}),
    ...(s.deal ? { deal: s.deal } : {}),
    ...(s.ready ? { ready: s.ready } : {}),
    ...(s.fixes !== undefined ? { fixes: s.fixes } : {}),
    ...(s.fixUsed ? { fixUsed: s.fixUsed } : {}),
    ...(s.offer ? { offer: s.offer } : {}),
    ...(s.extra ? { extra: s.extra } : {}),
    ...(s.move ? { move: s.move } : {}),
    ...(s.fixAsk ? { fixAsk: s.fixAsk } : {}),
    ...(s.exec ? { hasExec: true as const } : {}),
    at: s.at,
    upd: s.upd || s.at,
    ...(s.due ? { due: s.due } : {}),
    ...(s.contact ? { contact: s.contact } : {}),
    ...(s.paidAt ? { paidAt: s.paidAt } : {}),
    ...(s.paidNote ? { paidNote: s.paidNote } : {}),
    ...(s.payOk ? { payOk: s.payOk } : {}),
    ...(s.granted ? { granted: s.granted } : {}),
    ...(s.days ? { days: s.days } : {}),
    ...(canDownload(s) ? { dl: true } : {}),
    ...(s.openTill ? { openTill: s.openTill } : {}),
    ...(s.bill ? { bill: s.bill } : {}),
    ...(s.deliveredAt ? { deliveredAt: s.deliveredAt } : {}),
    ...(s.doneAt ? { doneAt: s.doneAt } : {}),
    ...(s.reason ? { reason: s.reason } : {}),
    ...(s.link ? { link: s.link } : {}),
    ...(s.expired ? { expired: true } : {}),
    ...(s.rating ? { rating: s.rating } : {}),
    ...(s.review ? { review: s.review } : {}),
    files: files(s),
    msgs: msgs(s),
  };
}
export const flatten = (all: All) =>
  Object.entries(all).flatMap(([uk, list]) =>
    UK.test(uk) && list
      ? Object.entries(list)
          .filter(([id, s]) => ID.test(id) && s?.kind)
          .map(([id, s]) => ({ uk, id, s }))
      : [],
  );

/** Eskirgan fayllarni tozalash: bekor qilingan vazifa fayllari, yakunlanganiga KEEP_DAYS kun bo'lgan natijalar va
    bir kundan beri tugallanmagan yuklashlar. Bazaga yozadigan o'zgarishlarni qaytaradi (va yozuvni yangilaydi). */
function sweep(all: All, now: number) {
  const patch: Record<string, unknown> = {};
  const pages: { id: string }[] = [];
  for (const [uk, orders] of Object.entries(all)) {
    if (!UK.test(uk) || !orders) continue;
    for (const [id, s] of Object.entries(orders)) {
      if (!s?.files && !s?.works && !s?.pre) continue;
      const st = statusOf(s);
      const old =
        st === 'cancel' || (st === 'done' && (s.doneAt || s.upd || 0) + KEEP_DAYS * DAY < now);
      if (old && pagesOf(s).length) {
        pages.push(...pagesOf(s));
        s.works = s.works?.map((w) => ({ ...w, pages: [] }));
        delete s.pre;
        patch[orderPath(uk, id) + '/works'] = s.works || null;
        patch[orderPath(uk, id) + '/pre'] = null;
      }
      s.files ||= {};
      for (const [fid, f] of Object.entries(s.files))
        if (old || f?.discarded || (!f?.ready && now - (f?.at || 0) > STALE_MS)) {
          patch[orderPath(uk, id) + '/files/' + fid] = null;
          patch[dataPath(uk, fid)] = null;
          delete s.files[fid];
        }
      if (old && st === 'done' && !s.expired) {
        patch[orderPath(uk, id) + '/expired'] = true;
        s.expired = true;
      }
    }
  }
  if (pages.length) later(() => dropPages(pages));
  return patch;
}
/** Namuna rasmlari (yopiq omborda): yozuvdan chiqqanda ular ham o'chiriladi. */
const pagesOf = (s: Stored) => [
  ...(s.works || []).flatMap((w) => w.pages || []),
  ...(s.pre?.pages || []),
];

/** 🎉 Shu foydalanuvchining tayyor ishlari: natija yuborilgan («Tayyor — tekshiring»), hali yakunlanmagan va
    o'chirilmagan buyurtmalar. Asosiy sahifa ma'lumoti bilan keladi — faqat o'z buyurtmalari o'qiladi. */
export async function servicesReady(a: Actor): Promise<ReadyOrder[]> {
  const mine = (await siteGet<Record<string, Stored>>('serviceOrders/' + keyOf(a.id))) || {};
  return Object.entries(mine)
    .filter(
      ([id, s]) =>
        ID.test(id) &&
        !!s?.kind &&
        s.uid === a.id &&
        !isProduct(s.kind) &&
        statusOf(s) === 'review',
    )
    .map(([id, s]) => ({
      id,
      title: String(s.title || '').slice(0, 160),
      kind: s.kind,
      at: s.deliveredAt || s.upd || s.at,
      ...(s.payOk ? { paid: true as const } : {}),
    }))
    .sort((x, y) => y.at - x.at);
}

/** 🗂 12: shaxsiy kabinet va «Bugun» uchun o'z buyurtmalari — bitta o'qish, narx, matn va fayllarsiz.
    need — buyurtmachidan kutilayotgan ish: tayyor natijani ko'rish, narxni tasdiqlash yoki xabarga javob.
    Bo'lim yopiq bo'lsa — null. */
export async function myOrders(a: Actor): Promise<CabinetOrder[] | null> {
  if (!(await servicesShown())) return null;
  const mine = (await siteGet<Record<string, Stored>>('serviceOrders/' + keyOf(a.id))) || {};
  return Object.entries(mine)
    .filter(([id, s]) => ID.test(id) && !!s?.kind && s.uid === a.id && !isProduct(s.kind))
    .map(([id, s]) => {
      const stage = stageOf(s),
        active = isActive(statusOf(s));
      const last = Object.values(s.msgs || {}).sort((x, y) => y.at - x.at)[0];
      const need =
        active && s.extra
          ? ('extra' as const)
          : active && s.move?.by === 'team'
            ? ('move' as const)
            : stage === 'review'
              ? ('ready' as const)
              : active && pending(s)
                ? ('price' as const)
                : active && last && last.from !== 'user'
                  ? ('message' as const)
                  : undefined;
      return {
        id,
        title: String(s.title || '').slice(0, 160),
        stage,
        active,
        at:
          need === 'ready'
            ? s.deliveredAt || s.upd || s.at
            : need === 'message'
              ? last.at
              : s.upd || s.at,
        // kelishilgan kun bo'lsa — o'sha, bo'lmasa buyurtmachi xohlagan kun
        ...(s.ready || s.due ? { due: s.ready || s.due } : {}),
        ...(need ? { need } : {}),
      };
    })
    .sort((x, y) => Number(y.active) - Number(x.active) || y.at - x.at);
}

/** 📊 Bosh sahifadagi ko'rsatkichlar uchun (lib/server/home-facts.ts): tugamagan o'z buyurtmalari soni va eng muhimi —
    avval tayyori, keyin muddati yaqini, keyin yangisi. Bo'lim yopiq yoki buyurtma yo'q bo'lsa — null. */
export async function openOrder(a: Actor) {
  if (!(await servicesShown())) return null;
  const mine = (await siteGet<Record<string, Stored>>('serviceOrders/' + keyOf(a.id))) || {};
  const open = Object.entries(mine)
    .filter(
      ([id, s]) =>
        ID.test(id) && !!s?.kind && s.uid === a.id && !isProduct(s.kind) && isActive(statusOf(s)),
    )
    .map(([, s]) => ({
      title: String(s.title || '').slice(0, 160),
      stage: stageOf(s),
      due: s.ready || s.due || '',
      upd: s.upd || s.at,
    }))
    .sort(
      (x, y) =>
        Number(y.stage === 'review') - Number(x.stage === 'review') ||
        (x.due || '9').localeCompare(y.due || '9') ||
        y.upd - x.upd,
    );
  if (!open.length) return null;
  const { title, stage, due } = open[0];
  return { n: open.length, title, stage, ...(due ? { due } : {}) };
}
/** Hozir buyurtma berish mumkin bo'lgan xizmatlar soni (bo'lim yopiq bo'lsa — null). */
export async function openServices() {
  const info = await readInfo();
  if (!info.shown || !info.open) return null;
  const { catalog } = await readCatalog(false);
  return catalog.filter((x) => !x.state).length || null;
}

/** Foydalanuvchi (yoki mehmon): katalog, ko'rsatkichlar va o'z buyurtmalari. */
export async function servicesView(a: Actor | null, now = Date.now()): Promise<ServicesView> {
  const [{ catalog, people, fans }, info, all] = await Promise.all([
    readCatalog(false),
    readInfo(),
    readAll(),
  ]);
  const patch = sweep(all, now);
  if (Object.keys(patch).length) await siteUpdate(patch);
  const flat = flatten(all);
  const head = {
    open: info.open,
    trial: info.trial,
    shown: info.shown,
    workdays: info.workdays,
    catalog,
    people,
    fans,
    done: flat.filter((x) => statusOf(x.s) === 'done' && !isProduct(x.s.kind)).length,
  };
  if (!a) return { ...head, signedIn: false };
  const me = keyOf(a.id);
  const care = careOn();
  const [pages, helps] = await Promise.all([makers(), care ? caseBriefs(a) : undefined]);
  const orders = flat
    .filter((x) => x.uk === me && x.s.uid === a.id)
    .map((x): ServiceOrder => {
      const o = care
        ? careOrder(toOrder(x.uk, x.id, x.s), x.s, info, helps, now)
        : toOrder(x.uk, x.id, x.s);
      const maker = x.s.exec && pages.list.find((m) => m.id === keyOf(x.s.exec!.id));
      const sample = sampleForOwner(pages.rows, x.uk + '/' + x.id);
      return {
        ...o,
        ...(maker ? { maker: { id: maker.id, name: maker.name } } : {}),
        ...(sample ? { sample } : {}),
      };
    })
    .sort((x, y) => y.at - x.at);
  const banned = !!(await siteGet<{ at?: number }>('serviceBans/' + me))?.at;
  // to'lov yo'riqnomasi (karta): «Pullik xizmatlar» bo'limidagi, bo'lmasa — oldingi «Obuna» bo'limidagi matn
  const how = info.how || (await premiumInfo().catch(() => ({ how: '' }))).how;
  return {
    ...head,
    signedIn: true,
    // 🧪 sinov tarifi qarzi (manfiy) — natija yuborilgan, to'lovi tasdiqlanmagan sinov buyurtmalari
    balance: -trialDebt(all[me], a.id) || 0,
    how,
    orders,
    makers: pages.list,
    ...(banned ? { banned } : {}),
  };
}

/** 📦 16.1: buyurtmachiga — to'lovgacha faqat namuna. Asl fayl, uning id si va natija havolasi olib tashlanadi. */
function careOrder(
  o: ServiceOrder,
  s: Stored,
  info: { workdays: number[]; fixDays: number },
  helps: Map<string, CaseBrief> | undefined,
  now: number,
): ServiceOrder {
  const { link, files: list, ...rest } = o;
  const work = seenWork(s);
  const help = helps?.get(o.uk + '/' + o.id);
  const day = readyDay(now, info.fixDays, info.workdays);
  return {
    ...rest,
    care: true,
    files: openFiles(s, list),
    ...(link && work && canDownload(s) ? { link } : {}),
    ...(work ? { work } : {}),
    ...(s.marks?.length ? { marks: s.marks } : {}),
    ...(statusOf(s) === 'review' ? { fixDay: s.ready && s.ready > day ? s.ready : day } : {}),
    ...(help ? { help } : {}),
  };
}
const toAdmin = (uk: string, id: string, s: Stored): AdminOrder => ({
  ...toOrder(uk, id, s),
  ...(careOn()
    ? {
        care: true as const,
        works: worksFor(s),
        ...(s.pre ? { sampleNow: sampleFor(s) } : {}),
        ...(s.marks?.length ? { marks: s.marks } : {}),
      }
    : {}),
  name: s.name,
  ...(s.group ? { group: s.group } : {}),
  ...(s.email ? { email: s.email } : {}),
  ...(s.role ? { role: s.role } : {}),
  ...(s.exec ? { exec: s.exec } : {}),
  notes: Object.entries(s.notes || {})
    .filter(([, n]) => n && typeof n.text === 'string')
    .sort(([, x], [, y]) => x.at - y.at)
    .map(([id, n]) => ({ id, by: n.by, text: n.text, at: n.at })),
});
/** 💎 Premium uchun chek yuborib, administrator qabul qilishini kutayotganlar (eng eskisi birinchi). */
export async function premiumPending(): Promise<AdminOrder[]> {
  return flatten(await readAll())
    .filter(
      ({ s }) =>
        isProduct(s.kind) &&
        !!PRODUCTS[s.kind].premium &&
        statusOf(s) !== 'cancel' &&
        !!s.paidAt &&
        !s.payOk,
    )
    .map(({ uk, id, s }) => toAdmin(uk, id, s))
    .sort((x, y) => (x.paidAt || 0) - (y.paidAt || 0));
}

export async function listServicePayments(a: Actor) {
  administrator(a);
  return flatten(await readAll()).flatMap(({ uk, id, s }) => {
    const { kind, name, group, email, title } = s;
    const days = s.days || s.approving?.days;
    const base = { uk, id, kind, name, group, email, title, days };
    const history = (Array.isArray(s.rejectedPayments) ? s.rejectedPayments : []).map((p) => ({
      ...base,
      ...p,
      status: 'rejected' as const,
      approving: false,
      receipts: [] as OrderFile[],
    }));
    const at = s.paidAt || s.payOk || s.approving?.at;
    if (!at) return history;
    const status: 'approved' | 'rejected' | 'pending' = s.payOk
      ? 'approved'
      : statusOf(s) === 'cancel'
        ? 'rejected'
        : 'pending';
    return [
      {
        ...base,
        at,
        status,
        amount: Number(s.budget) || 0,
        note: s.paidNote,
        approving: !!s.approving,
        reason: status === 'rejected' ? s.reason : undefined,
        receipts: files(s).filter((f) => f.side === 'pay'),
      },
      ...history,
    ];
  });
}

/** Administrator: hamma buyurtmalar (buyurtmachi ma'lumotlari bilan, oxirgi o'zgarish bo'yicha) va sozlamalar. */
export async function servicesAdmin(a: Actor, now = Date.now()): Promise<ServicesAdminView> {
  administrator(a);
  const [all, { catalog, people, fans }, { how, open, shown, trial, workdays, fixDays }] =
    await Promise.all([readAll(), readCatalog(true), readInfo()]);
  const patch = sweep(all, now);
  if (Object.keys(patch).length) await siteUpdate(patch);
  let used = 0;
  const orders: AdminOrder[] = flatten(all).map(({ uk, id, s }) => {
    used += Object.values(s.files || {}).reduce((n, f) => n + (f?.size || 0), 0);
    return toAdmin(uk, id, s);
  });
  orders.sort((x, y) => y.upd - x.upd);
  const bans: ServiceBan[] = Object.entries(await readBans())
    .filter(([uk, b]) => UK.test(uk) && b?.uid)
    .map(([uk, b]) => ({ uk, ...b }))
    .sort((x, y) => y.at - x.at);
  const execs = await staffPeople()
    .then((list) =>
      list
        .filter((p) => personSections(p).includes('orders'))
        .map((p) => ({ id: p.id, name: p.name })),
    )
    .catch(() => []);
  return {
    open,
    shown,
    trial,
    workdays,
    ...(careOn() ? { fixDays } : {}),
    catalog,
    people,
    fans,
    how,
    orders,
    bans,
    used,
    execs,
    makers: await makersAdmin(a),
  };
}

/* ---------- 🧑‍🔧 ijrochi ---------- */
/** Ijrochiga: buyurtmachining aloqasi, e-pochtasi, to'lovi va cheklari berilmaydi. */
function toWork(uk: string, id: string, s: Stored): WorkOrder {
  const {
    email: _email,
    contact: _contact,
    budget: _budget,
    paidAt: _paidAt,
    paidNote: _paidNote,
    payOk: _payOk,
    bill: _bill,
    openTill: _openTill,
    trial: _trial,
    trialChargedAt: _charged,
    total: _total,
    agreedAt: _agreed,
    deal: _deal,
    offer: _offer,
    extra: _extra,
    rating: _rating,
    review: _review,
    ...rest
  } = toAdmin(uk, id, s);
  const terms = rest.terms && { ...rest.terms, price: DEFAULT_PRICE };
  return {
    ...rest,
    ...(terms ? { terms } : {}),
    files: rest.files.filter((f) => f.side !== 'pay'),
  };
}
/** Faqat o'ziga biriktirilgan buyurtmalar (yakunlangani 30 kun ko'rinadi). */
export async function workView(a: Actor, now = Date.now()): Promise<WorkView> {
  await requireDuty(a, 'executor');
  return {
    orders: flatten(await readAll())
      .filter(
        ({ s }) =>
          s.exec?.id === a.id &&
          !isProduct(s.kind) &&
          statusOf(s) !== 'cancel' &&
          (statusOf(s) !== 'done' || now - (s.doneAt || s.upd) < 30 * DAY),
      )
      .map(({ uk, id, s }) => toWork(uk, id, s))
      .sort((x, y) => y.upd - x.upd),
  };
}

/* ---------- 🔔 bildirishnomalar (xatosi amalni to'xtatmaydi) ---------- */
async function notify(uids: string[], t: string, b: string, u = '/#services/mine') {
  const set = new Set(uids.filter(Boolean));
  if (!set.size) return;
  try {
    await sendPush({ t, b, u, g: 'services' }, (s) => set.has(s.uid));
  } catch {}
}
async function notifyTeam(t: string, b: string) {
  try {
    await sendPush({ t, b, u: '/#admin', g: 'services-admin' }, (s) => s.role === 'admin');
  } catch {}
}

/** Ijrochiga bildirishnoma (biriktirilgan bo'lsa). */
const notifyExec = (s: Stored, t: string, b: string) =>
  notify(s.exec ? [s.exec.id] : [], t, b, '/#ishlar/buyurtma');
/** Buyurtma bajarishga vakolati bor xodim (vakolati olingan bo'lsa — xato). */
async function execOf(id: string) {
  const p = await assignee(id);
  check(personSections(p).includes('orders'), 409, 'Bu xodimga buyurtma vakolati berilmagan.');
  return { id: p.id, name: p.name };
}

/* ---------- ✍️ o'zgartirish ---------- */
async function load(uk: string, id: string) {
  check(UK.test(uk) && ID.test(id), 400, 'Buyurtma topilmadi.');
  const s = await siteGet<Stored>(orderPath(uk, id));
  check(s?.kind, 404, 'Buyurtma topilmadi.');
  return s!;
}
const msgId = (now: number) => 'm' + now.toString(36) + Math.random().toString(36).slice(2, 6);
function addMsg(
  patch: Record<string, unknown>,
  uk: string,
  id: string,
  s: Stored,
  from: 'user' | 'team',
  text: string,
  now: number,
) {
  check(Object.keys(s.msgs || {}).length < MSGS_MAX, 429, 'Yozishma juda uzun bo‘lib ketdi.');
  patch[orderPath(uk, id) + '/msgs/' + msgId(now)] = { from, text, at: now };
}
/** Buyurtmaning hamma fayllarini (bo'laklari bilan) o'chirish. */
/** Bo'lim hali ishga tushmagan bo'lsa buyurtmani faqat administrator (sinab ko'rish uchun) bera oladi. */
async function isAdminActor(a: Actor) {
  if (a.role === 'admin') return true;
  // tejamkor (readOnly) so'rovda Firestore'dagi administrator roli ko'rinmaydi — bir marta tekshiriladi
  const stored = await repository()
    .then((r) => r.get('users', a.id))
    .catch(() => null);
  return stored?.role === 'admin';
}
/** 🔒 Bo'lim menyuda ko'rinadimi (asosiy sahifa ma'lumoti uchun). */
/** 🔎 13: qidiruv uchun hozir buyurtma berish mumkin bo'lgan xizmatlar, bazadagi narxi bilan (bo'lim yopiq — null). */
export async function listedServices(): Promise<ServiceCard[] | null> {
  if (!(await readInfo()).shown) return null;
  return (await readCatalog(false)).catalog.filter((x) => !x.state);
}
export async function servicesShown() {
  return (await readInfo()).shown;
}
/** Bo'lim vaqtincha yopiq bo'lsa — foydalanuvchi amallari qabul qilinmaydi (administrator boshqaraveradi). */
async function notClosed(a: Actor) {
  if ((await readInfo()).shown || (await isAdminActor(a))) return;
  throw new ApiError(403, 'Pullik xizmatlar bo‘limi vaqtincha yopiq.');
}
function trialDebt(orders: Record<string, Stored> | null | undefined, uid: string) {
  return Object.values(orders || {}).reduce(
    (sum, order) => sum + (order?.uid === uid && hasTrialDebt(order) ? TRIAL_PRICE : 0),
    0,
  );
}

/** Buyurtmaning hamma fayllarini (bo'laklari bilan) o'chirish (soxta chek → blok, mahsulot chekini rad etish). */
function dropFiles(patch: Record<string, unknown>, uk: string, id: string, s: Stored) {
  for (const fid of Object.keys(s.files || {})) patch[dataPath(uk, fid)] = null;
  patch[orderPath(uk, id) + '/files'] = null;
}
async function editOrder(path: string, change: (s: Stored) => Stored | null) {
  let before: Stored | null = null;
  await siteTransaction<Stored>(path, (current) => {
    before = current;
    return current?.kind ? change(current) : null;
  });
  if (!before) throw new ApiError(404, 'Buyurtma topilmadi.');
  return before as Stored;
}

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ukField = z.string().regex(UK);
const fileBegin = { name: text(3, 180), size: z.number().int().positive() };
const stageField = z.enum(['new', 'seen', 'accepted', 'work', 'check', 'review', 'done', 'cancel']);
const totalField = z.number().int().min(PAY_MIN).max(BUDGET_MAX);
const linkField = z.union([z.literal(''), z.string().trim().max(500).url().startsWith('https://')]);
const ridField = z.string().regex(/^[a-z0-9]{6,40}$/);
const pickField = z
  .object({
    qty: z.number().int().min(1).max(TARIFF_MAX.qty),
    extras: z.array(z.string().max(20)).max(TARIFF_MAX.extras),
    rush: z.boolean(),
  })
  .strict();
const moveAsk = { to: day, why: text(3, 300) };
const moveAnswer = { to: day, ok: z.boolean() };
const userInput = z.discriminatedUnion('op', [
  z.object({ op: z.literal('quote'), kind: z.string().max(40), pick: pickField }).strict(),
  z
    .object({
      op: z.literal('idea'),
      kinds: z.array(z.string().max(40)).max(SERVICE_KINDS.length),
      text: z.string().trim().max(1200),
    })
    .strict(),
  z
    .object({
      op: z.literal('order'),
      kind: z.string().max(40),
      title: text(3, 160),
      text: text(10, 3000),
      dir: z.enum(DIR_IDS as [ServiceDir, ...ServiceDir[]]).optional(),
      /** buyurtmachi ko'rgan narx: orada o'zgargan bo'lsa buyurtma olinmaydi, yangi narx ko'rsatiladi */
      price: z
        .object({ mode: z.enum(PRICE_MODES), amount: z.number().int().nonnegative().optional() })
        .strict()
        .optional(),
      /** 🧮 14: hisoblagich tanlovi va buyurtmachi tasdiqlagan jami hamda kun (server hisobi bilan solishtiriladi) */
      rid: ridField.optional(),
      pick: pickField.optional(),
      total: z.number().int().positive().max(BUDGET_MAX).optional(),
      ready: day.optional(),
      // eski ilova versiyalari uchun (endi so'ralmaydi: narx — to'lov paytida, sinov tarifida — TRIAL_PRICE)
      budget: z.number().int().min(0).max(BUDGET_MAX).optional(),
      due: day.optional(),
      contact: z.string().trim().max(80).optional(),
    })
    .strict(),
  z.object({ op: z.literal('buy'), product: z.string().max(40) }).strict(),
  z
    .object({
      op: z.literal('paid'),
      id: z.string(),
      amount: z.number().int().min(PAY_MIN).max(BUDGET_MAX),
      note: z.string().trim().max(200),
    })
    .strict(),
  z.object({ op: z.literal('cancel'), id: z.string() }).strict(),
  // administrator aytgan narxga rozilik (qaysi summaga rozi bo'lgani tekshiriladi)
  z
    .object({
      op: z.literal('agree'),
      id: z.string(),
      total: totalField,
      at: z.number().int().positive().optional(),
    })
    .strict(),
  // ➕ qo'shimcha xarajatga alohida rozilik yoki rad
  z
    .object({ op: z.literal('extra'), id: z.string(), eid: z.string().max(20), ok: z.boolean() })
    .strict(),
  // 📅 yangi muddat: so'rash va jamoa so'roviga javob
  z.object({ op: z.literal('move'), id: z.string(), ...moveAsk }).strict(),
  z.object({ op: z.literal('moveAnswer'), id: z.string(), ...moveAnswer }).strict(),
  // ⭐ administrator yakunlagan buyurtmaga keyin (bir marta) baho
  z
    .object({
      op: z.literal('rate'),
      id: z.string(),
      rating: z.number().int().min(1).max(5),
      review: z.string().trim().max(500).optional(),
    })
    .strict(),
  // 🖼 ijrochi namunasiga ruxsat: berish, rad etish yoki qaytarib olish
  z
    .object({ op: z.literal('sample'), id: z.string(), sid: z.string().max(40), ok: z.boolean() })
    .strict(),
  z.object({ op: z.literal('msg'), id: z.string(), text: text(1, 1000) }).strict(),
  z
    .object({
      op: z.literal('revise'),
      id: z.string(),
      text: text(3, 1000),
      /** 16.1: tuzatiladigan joy — namuna sahifasidagi nuqta (foizda) va so'z bilan */
      mark: z
        .object({
          n: z.number().int().min(0).max(99),
          page: z.number().int().min(0).max(20).optional(),
          x: z.number().min(0).max(100).optional(),
          y: z.number().min(0).max(100).optional(),
          where: z.string().trim().max(160).optional(),
        })
        .strict()
        .optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('accept'),
      id: z.string(),
      rating: z.number().int().min(1).max(5),
      review: z.string().trim().max(500).optional(),
    })
    .strict(),
  z.object({ op: z.literal('remove'), id: z.string() }).strict(),
  z
    .object({
      op: z.literal('begin'),
      id: z.string(),
      ...fileBegin,
      side: z.literal('pay').optional(),
    })
    .strict(),
  z.object({ op: z.literal('finish'), id: z.string(), fid: z.string() }).strict(),
  z.object({ op: z.literal('unfile'), id: z.string(), fid: z.string() }).strict(),
]);

/** Foydalanuvchi amallari: buyurtma berish, to'lov haqida xabar, yozishma, natijani qabul qilish yoki tuzatish so'rash. */
export async function manageServices(a: Actor, raw: unknown, now = Date.now()) {
  const v = userInput.parse(raw);
  const me = keyOf(a.id);
  const done = async () => ({ view: await servicesView(a, now) });
  // 🛍 mahsulot (yakuniy test, Premium) bo'lim yopiq yoki ishga tushmagan bo'lsa ham sotib olinadi
  const forProduct =
    v.op === 'buy' ||
    ('id' in v &&
      typeof v.id === 'string' &&
      isProduct((await siteGet<Stored>(orderPath(me, v.id)).catch(() => null))?.kind || ''));
  if (!forProduct) await notClosed(a);
  // ⛔ to'lovi topilmagan foydalanuvchiga pullik xizmatlar yopiq
  check(
    !(await siteGet<{ at?: number }>('serviceBans/' + me))?.at,
    403,
    'Sizga pullik xizmatlar yopilgan: to‘lovingiz topilmadi. Savol bo‘lsa, «Adminga xabar» orqali yozing.',
  );

  if (v.op === 'buy') {
    check(isProduct(v.product) && !PRODUCTS[v.product].legacy, 404, 'Bunday xizmat yo‘q.');
    // 08 dan yakuniy testga tayyorgarlik hamma uchun bepul — sotilmaydi (eski xaridlar tarixda qoladi)
    check(
      v.product !== 'yakuniy-test',
      410,
      'Yakuniy testga tayyorgarlik endi hamma uchun bepul — kurs ichida oching.',
    );
    const product = PRODUCTS[v.product as ProductId];
    const mine = (await siteGet<Record<string, Stored>>('serviceOrders/' + me)) || {};
    const open = Object.entries(mine).find(
      ([id, s]) => ID.test(id) && s?.kind === product.id && statusOf(s) === 'work',
    );
    if (open) return { id: open[0], ...(await done()) };
    check(
      Object.keys(mine).length < ORDERS_MAX,
      429,
      'Buyurtmalar ro‘yxati to‘ldi — eski tugaganlarini o‘chirib qo‘ying.',
    );
    const id = newId(now);
    const order: Stored = {
      uid: a.id,
      name: (a.name || 'Foydalanuvchi').slice(0, 120),
      ...(a.classId ? { group: String(a.classId).slice(0, 40) } : {}),
      ...(a.email ? { email: a.email.slice(0, 120) } : {}),
      role: a.role,
      kind: product.id,
      title: product.name[0],
      text: product.text[0],
      budget: 0,
      status: 'work',
      at: now,
      upd: now,
    };
    await siteUpdate({ [orderPath(me, id)]: order });
    return { id, ...(await done()) };
  }

  if (v.op === 'idea') {
    // 💡 «tez orada» oynasidagi taklif: «Adminga xabar»ga tushadi va kartalardagi «N kishi kutmoqda» ni oshiradi
    const kinds = SERVICE_KINDS.filter((k) => v.kinds.includes(k.id));
    check(
      kinds.length || v.text.length >= 3,
      400,
      'Kerakli xizmatni belgilang yoki taklifingizni yozing.',
    );
    const body =
      '💡 PULLIK XIZMATLAR — TAKLIF' +
      (kinds.length ? '\nKerakli xizmatlar: ' + kinds.map((k) => k.name[0]).join(', ') : '') +
      (v.text ? '\nTaklif: ' + v.text : '');
    await supportAct(a, 'send', { text: body, cat: 'idea' }, now);
    if (kinds.length && a.role !== 'admin')
      await siteUpdate(
        Object.fromEntries(kinds.map((k) => ['serviceInterest/' + k.id + '/' + me, now])),
      );
    return done();
  }

  if (v.op === 'quote') {
    // 🧮 tasdiqdan oldingi yakuniy taklif: faqat server hisobi, hech narsa yozilmaydi
    const [info, kind] = await Promise.all([readInfo(), openKind(v.kind)]);
    check(kind.tariff?.ok, 409, 'Bu xizmatda narx kelishiladi. Taklif so‘rang.');
    return serverQuote(kind.tariff!, v.pick, now, info.workdays);
  }
  if (v.op === 'order') {
    const info = await readInfo();
    check(
      info.open || (await isAdminActor(a)),
      409,
      'Pullik xizmatlar hali ishga tushmagan. Taklifingizni yozib qoldiring — ishga tushganda xabar beramiz.',
    );
    // 🧪 sinov tarifi (administrator yoqqan bo'lsa): talaba buyurtmasi qat'iy TRIAL_PRICE narxda
    const trial = info.trial && a.role === 'student';
    // 🔁 takroriy bosish yoki javobi yetib bormagan so'rov: o'sha buyurtma qaytariladi
    const again =
      v.rid &&
      Object.entries((await siteGet<Record<string, Stored>>('serviceOrders/' + me)) || {}).find(
        ([, s]) => s?.rid === v.rid,
      );
    if (again) return { id: again[0], ...(await done()) };
    const kind = await openKind(v.kind);
    const price: ServicePrice = trial ? { mode: 'fixed', amount: TRIAL_PRICE } : kind!.price;
    if (v.price && !trial && (v.price.mode !== price.mode || v.price.amount !== price.amount))
      throw new ApiError(
        409,
        `Narx hozirgina o‘zgardi: ${priceText(price)}. Rozi bo‘lsangiz, qayta yuboring.`,
        'STALE',
      );
    // 🧮 tasdiqlangan tarif: jami va kunni server hisoblaydi. Buyurtmachi ko'rganidan farq qilsa — olinmaydi
    const tariff = !trial && kind.tariff?.ok ? kind.tariff : undefined;
    const quoted = tariff && v.pick && serverQuote(tariff, v.pick, now, info.workdays);
    const sure = quoted && quoted.quote.total !== null ? quoted : undefined;
    if (sure && (v.total !== sure.quote.total || (v.ready && v.ready !== sure.ready)))
      throw new ApiError(
        409,
        `Hisob yangilandi: ${formatSum(sure.quote.total!)}. Ko‘rib chiqib, qayta tasdiqlang.`,
        'STALE',
      );
    check(
      !(v.pick && !tariff && !trial),
      409,
      'Bu xizmatda narx endi kelishiladi. Sahifani yangilab, taklif so‘rang.',
    );
    const fixed = !trial && !tariff && price.mode === 'fixed' ? price.amount : undefined;
    const total = sure ? sure.quote.total! : fixed;
    if (total)
      check(total >= PAY_MIN && total <= BUDGET_MAX, 400, 'Jami summa chegaradan tashqarida.');
    const dir = kind.help
      ? v.dir && kind.dirs!.includes(v.dir)
        ? v.dir
        : kind.dirs![0]
      : undefined;
    // odatdagi ijrochi hali ham shu ishga vakolatli bo'lsagina biriktiriladi
    const exec = kind.exec && (await execOf(kind.exec.id).catch(() => undefined));
    let id = newId(now);
    const terms = plain({
      name: kind.name,
      price: sure ? { mode: 'fixed' as const, amount: total } : price,
      days: kind.days,
      result: kind.result,
      dir,
      at: now,
    }) as ServiceTerms;
    const order: Stored = {
      uid: a.id,
      name: (a.name || 'Foydalanuvchi').slice(0, 120),
      ...(a.classId ? { group: String(a.classId).slice(0, 40) } : {}),
      ...(a.email ? { email: a.email.slice(0, 120) } : {}),
      role: a.role,
      ...(v.rid ? { rid: v.rid } : {}),
      kind: kind.id,
      title: v.title,
      text: v.text,
      // narx so'ralmaydi: to'lov natija yuborilgandan keyin, istalgan summada (🧪 sinov tarifida — qat'iy narx)
      budget: trial ? TRIAL_PRICE : 0,
      ...(trial ? { trial: true } : {}),
      ...(v.due ? { due: v.due } : {}),
      ...(v.contact ? { contact: v.contact } : {}),
      // shartlar nusxasi: katalogdagi narx yoki muddat keyin o'zgarsa ham bu buyurtmada shu qoladi
      terms,
      // qat'iy narx yoki tasdiqlangan hisob: buyurtmachi uni ko'rib buyurtma berdi — alohida rozilik so'ralmaydi
      ...(total ? { total, agreedAt: now, deal: dealOf(total, terms, now, sure) } : {}),
      ...(sure ? { ready: sure.ready, fixes: sure.quote.fixes } : {}),
      ...(exec ? { exec } : {}),
      status: 'work',
      stage: 'new',
      at: now,
      upd: now,
    };
    let fresh = true;
    await siteTransaction<Record<string, Stored>>('serviceOrders/' + me, (mine) => {
      // ikki marta bosish: ikkinchi so'rov birinchisining buyurtmasini oladi, yangisi ochilmaydi
      const twin = v.rid && Object.entries(mine || {}).find(([, s]) => s?.rid === v.rid);
      fresh = !twin;
      if (twin) {
        id = twin[0];
        return mine;
      }
      const debt = trialDebt(mine, a.id);
      check(
        info.trial || !debt,
        409,
        'Yangi buyurtma uchun avval ' + formatSum(debt) + ' sinov qarzini to‘lang.',
      );
      const list = Object.values(mine || {}).filter((s) => s?.kind);
      check(
        list.filter((s) => isActive(statusOf(s))).length < ACTIVE_MAX,
        429,
        `Bir vaqtda ${ACTIVE_MAX} tagacha buyurtma ochiq turadi. Avvalgisi tugashini kuting.`,
      );
      check(
        list.length < ORDERS_MAX,
        429,
        'Buyurtmalar ro‘yxati to‘ldi — eski tugaganlarini o‘chirib qo‘ying.',
      );
      return { ...mine, [id]: order };
    });
    if (!fresh) return { id, ...(await done()) };
    if (a.role !== 'admin')
      await siteUpdate({ ['serviceStats/' + kind.id + '/' + me]: now }).catch(() => {});
    // buyurtma administratorga keladi: qaysi xizmat va nima yozilgan
    await notifyTeam(
      (total ? 'Yangi buyurtma · ' : 'Taklif so‘raldi · ') + kind.name[0],
      order.name +
        ': ' +
        v.title +
        ' — ' +
        v.text.slice(0, 140) +
        (trial ? ' · 🧪 sinov: ' + formatSum(TRIAL_PRICE) : total ? ' · ' + formatSum(total) : ''),
    );
    return { id, ...(await done()) };
  }

  // ---------- buyurtmachining o'z buyurtmasi ----------
  const s = await load(me, v.id);
  check(s.uid === a.id, 404, 'Buyurtma topilmadi.');
  const st = statusOf(s);
  const path = orderPath(me, v.id);
  const patch: Record<string, unknown> = {};
  if (v.op === 'paid') {
    // 💳 istalgan summa + chek skrinshoti (🧪 sinov tarifida — kamida TRIAL_PRICE); administrator chekni qabul
    // qilishi bilan mahsulot ochiladi. Oddiy xizmatda to'lov natija yuborilgandan keyin.
    await editOrder(path, (current) => {
      const now_st = statusOf(current);
      check(now_st !== 'cancel', 409, 'Buyurtma bekor qilingan.');
      check(!billed(current), 409, PAY_WINDOW);
      check(!current.payOk, 409, 'To‘lov allaqachon tasdiqlangan.');
      check(!current.approving, 409, 'To‘lov tasdiqlanmoqda.');
      check(
        isProduct(current.kind)
          ? now_st === 'work'
          : !!current.deliveredAt ||
              !!current.trialChargedAt ||
              now_st === 'review' ||
              now_st === 'done',
        409,
        'To‘lov ish bajarilgach (natija yuborilgach) ochiladi.',
      );
      check(
        !current.trial || v.amount >= TRIAL_PRICE,
        400,
        'Sinov tarifi: ' + formatSum(TRIAL_PRICE) + ' to‘lang.',
      );
      check(
        current.trial || !current.total || v.amount >= current.total,
        400,
        'Kelishilgan narx: ' + formatSum(current.total || 0) + '.',
      );
      check(
        Object.values(current.files || {}).some(
          (f) => f?.ready && !f.discarded && f.side === 'pay',
        ),
        400,
        'Avval chek skrinshotini yuklang.',
      );
      const { paidNote: _, ...rest } = current;
      return {
        ...rest,
        paidAt: now,
        ...(v.note ? { paidNote: v.note } : {}),
        budget: v.amount,
        upd: now,
      };
    });
    await notifyTeam(
      '🧾 Chek keldi — qabul qiling',
      s.name + ' — ' + s.title + ' · ' + formatSum(v.amount) + (v.note ? ' · ' + v.note : ''),
    );
  } else if (v.op === 'cancel') {
    if (s.bill) await orderClosing(a.id, me + '/' + v.id);
    await editOrder(path, (current) => {
      check(
        statusOf(current) === 'work' &&
          !current.paidAt &&
          !current.payOk &&
          !current.approving &&
          !current.deliveredAt &&
          !current.trialChargedAt,
        409,
        'To‘lovdan yoki natija yuborilgandan keyin buyurtmani administrator orqali bekor qilish mumkin — yozishmada yozing.',
      );
      return { ...current, status: 'cancel', reason: 'Buyurtmachi bekor qildi', upd: now };
    });
    await notifyTeam('✖ Buyurtma bekor qilindi', s.name + ' — ' + s.title);
    await notifyExec(s, 'Buyurtma bekor qilindi', s.title);
  } else if (v.op === 'agree') {
    await editDeal(a, me, v.id, (current) => {
      check(statusOf(current) === 'work' && current.total, 409, 'Tasdiqlanadigan narx yo‘q.');
      return agree(current, v, now);
    });
    await notifyTeam('Narx tasdiqlandi', s.name + ' — ' + s.title + ' · ' + formatSum(v.total));
  } else if (v.op === 'msg') {
    check(st !== 'cancel', 409, 'Buyurtma bekor qilingan.');
    addMsg(patch, me, v.id, s, 'user', v.text, now);
    patch[path + '/upd'] = now;
    await siteUpdate(patch);
    await notifyTeam('💬 ' + s.name, s.title + ': ' + v.text);
    await notifyExec(s, '💬 ' + s.name, s.title + ': ' + v.text);
  } else if (v.op === 'revise') {
    // 🔁 bepul tuzatish qolgan bo'lsa ish qayta ochiladi; tugagan bo'lsa avval narxi kelishiladi
    let free = true;
    const care = careOn();
    const info = await readInfo();
    const m = care ? v.mark : undefined;
    const where = m
      ? [m.page !== undefined ? `${m.page + 1}-sahifa` : '', m.where || '']
          .filter(Boolean)
          .join(', ')
      : '';
    await editOrder(path, (current) => {
      if (m && seenWork(current)?.n !== m.n)
        throw new ApiError(409, 'Yangi versiya keldi. Avval uni ko‘ring.', 'STALE');
      const r = askFix(current, v.text, now);
      free = r.free;
      let next = r.next;
      if (care) {
        next = {
          ...next,
          marks: [...(next.marks || []), { ...(m || { n: 0 }), text: v.text, at: now }].slice(-30),
        };
        if (free) next = fixDue(next, info, now);
      }
      return withMsg(
        next,
        'user',
        (free ? '🔁 Tuzatish: ' : '➕ Qo‘shimcha tuzatish: ') +
          (where ? `(${where}) ` : '') +
          v.text,
        now,
      );
    });
    const head = free ? '🔁 Tuzatish so‘raldi' : '➕ Qo‘shimcha tuzatish: narxini ayting';
    await notifyTeam(head, s.name + ' — ' + s.title + ': ' + v.text);
    if (free) await notifyExec(s, head, s.title + ': ' + v.text);
  } else if (v.op === 'extra') {
    await editDeal(a, me, v.id, (current) => answerExtra(current, v, now));
    await notifyTeam(
      v.ok ? '✅ Qo‘shimcha xarajatga rozi' : '✖ Qo‘shimcha xarajat rad etildi',
      s.name + ' — ' + s.title + (s.extra ? ' · ' + formatSum(s.extra.sum) : ''),
    );
    if (v.ok && s.fixAsk)
      await notifyExec(s, '🔁 Tuzatish so‘raldi', s.title + ': ' + s.fixAsk.text);
  } else if (v.op === 'move') {
    await editOrder(path, (current) => askMove(current, v, 'user', now));
    await notifyTeam('📅 Yangi muddat so‘raldi', `${s.name} — ${s.title}: ${v.to}. ${v.why}`);
    await notifyExec(s, '📅 Yangi muddat so‘raldi', `${s.title}: ${v.to}`);
  } else if (v.op === 'moveAnswer') {
    await editOrder(path, (current) => answerMove(current, v, 'user', now));
    const head = v.ok ? '✅ Yangi muddat qabul qilindi' : '✖ Yangi muddat rad etildi';
    await notifyTeam(head, `${s.name} — ${s.title}: ${v.to}`);
    await notifyExec(s, head, `${s.title}: ${v.to}`);
  } else if (v.op === 'accept' || v.op === 'rate') {
    // ⭐ faqat yakunlangan buyurtma egasi va faqat bir marta: tekshiruv yozuv bilan bitta tranzaksiyada
    const before = await editOrder(path, (current) => {
      if (v.op === 'accept')
        check(statusOf(current) === 'review', 409, 'Natija hali yuborilmagan.');
      else check(statusOf(current) === 'done', 409, 'Baho faqat yakunlangan buyurtmaga qo‘yiladi.');
      check(!isProduct(current.kind) && !current.rating, 409, 'Siz bu buyurtmani baholagansiz.');
      const { extra: _, fixAsk: __, move: ___, ...rest } = current;
      return plain({
        ...rest,
        status: 'done' as const,
        doneAt: current.doneAt || now,
        rating: v.rating,
        review: v.review || undefined,
        upd: now,
      });
    });
    if (before.exec)
      await siteUpdate({
        [ratePath(before.exec.id, v.id)]: { n: v.rating, at: now, kind: before.kind },
      });
    await notifyTeam(
      (v.op === 'accept' ? '✅ Qabul qilindi · ⭐ ' : '⭐ Baho qo‘yildi: ') + v.rating,
      s.name + ' — ' + s.title,
    );
  } else if (v.op === 'sample') {
    await sampleOwner(me + '/' + v.id, v.sid, v.ok, now);
    await notifyTeam(v.ok ? '🖼 Namunaga ruxsat berildi' : '🖼 Namunaga ruxsat berilmadi', s.title);
  } else if (v.op === 'remove') {
    await removeOrder(a, me, v.id, false);
  } else {
    const r = await fileOp(a, 'me', me, v.id, s, v, now);
    return 'fid' in r ? r : done();
  }
  return done();
}

/** 🔁 Bepul tuzatish uchun yangi muddat: hozirgisi uzoqroq bo'lsa — o'zgarmaydi. */
export function fixDue(
  s: Stored,
  info: { workdays: number[]; fixDays: number },
  now: number,
): Stored {
  const day = readyDay(now, info.fixDays, info.workdays);
  if (s.ready && s.ready >= day) return s;
  return { ...s, ready: day, ...(s.deal ? { deal: { ...s.deal, ready: day } } : {}) };
}
export const orderInfo = readInfo;
/** Shu xizmatga hozir buyurtma berish mumkinmi (yopiq va to'xtatilgani — xato). */
async function openKind(id: string): Promise<ServiceCard> {
  const kind = (await readCatalog(true)).catalog.find((k) => k.id === id);
  check(kind && kind.state !== 'archived', 400, 'Bu xizmat hozir yopiq. Boshqasini tanlang.');
  check(
    kind!.state !== 'paused',
    409,
    'Bu xizmat vaqtincha to‘xtatilgan. Keyinroq urinib ko‘ring.',
  );
  return kind!;
}
/** Yozishmaga xabar qo'shish — buyurtma o'zgarishi bilan bitta yozuvda. */
function withMsg(s: Stored, from: 'user' | 'team', body: string, now: number): Stored {
  check(Object.keys(s.msgs || {}).length < MSGS_MAX, 429, 'Yozishma juda uzun bo‘lib ketdi.');
  return { ...s, msgs: { ...s.msgs, [msgId(now)]: { from, text: body, at: now } } };
}

/** Narx yoki ijrochi o'zgaradigan amal: xaridi bor buyurtmada hisob ham shu tranzaksiyada moslanadi. */
const editDeal = (a: Actor, uk: string, id: string, change: (s: Stored) => Stored) =>
  financeOn() ? editPaidOrder(a, uk + '/' + id, change) : editOrder(orderPath(uk, id), change);

async function removeOrder(a: Actor, uk: string, id: string, admin: boolean) {
  const cur = await load(uk, id);
  check(
    !cur.bill || !isActive(statusOf(cur)) || cur.bill.received <= cur.bill.returned,
    409,
    'Bu buyurtma bo‘yicha pul olingan. Avval ishni yakunlang yoki pulni qaytaring.',
  );
  // to'lanmagan xaridi ham yopiladi; to'langan xarid va uning hisobi o'chmaydi
  if (cur.bill?.state === 'open') await orderClosing(a.id, uk + '/' + id);
  const removed = await editOrder(orderPath(uk, id), (s) => {
    check(!s.approving, 409, 'To‘lov tasdiqlanmoqda.');
    check(
      (admin && !s.trial) || !isActive(statusOf(s)),
      409,
      'Ochiq buyurtmani o‘chirib bo‘lmaydi — avval bekor qiling.',
    );
    check(!hasTrialDebt(s), 409, 'Avval sinov buyurtmasi qarzini to‘lang.');
    return null;
  });
  if (pagesOf(removed).length) later(() => dropPages(pagesOf(removed)));
  if (removed.files && Object.keys(removed.files).length)
    await siteUpdate(
      Object.fromEntries(Object.keys(removed.files).map((fid) => [dataPath(uk, fid), null])),
    );
}

const reviewedOrder = {
  uk: ukField,
  id: z.string(),
  expectedPaidAt: z.number().int().positive().optional(),
};
const confirmPaymentInput = z
  .object({
    op: z.literal('confirm'),
    ...reviewedOrder,
    days: z.number().int().min(1).max(730).optional(),
  })
  .strict();
const rejectPaymentInput = z
  .object({
    op: z.literal('reject'),
    ...reviewedOrder,
    reason: z.string().trim().max(300).optional(),
  })
  .strict();
type ReviewInput = z.infer<typeof confirmPaymentInput> | z.infer<typeof rejectPaymentInput>;

const threeField = z.tuple([text(2, 80), z.string().trim().max(80), z.string().trim().max(80)]);
const tariffField = z
  .object({
    unit: z.enum(UNIT_IDS as [UnitId, ...UnitId[]]),
    base: z.number().int().min(100).max(BUDGET_MAX),
    min: z.number().int().min(1).max(TARIFF_MAX.qty),
    max: z.number().int().min(1).max(TARIFF_MAX.qty),
    extras: z
      .array(
        z
          .object({
            id: z.string().regex(/^[a-z0-9]{3,20}$/),
            name: threeField,
            price: z.number().int().min(100).max(BUDGET_MAX).optional(),
            unit: z.literal(true).optional(),
            days: z.number().int().min(0).max(TARIFF_MAX.days).optional(),
          })
          .strict(),
      )
      .max(TARIFF_MAX.extras)
      .optional(),
    rush: z
      .object({
        pct: z.number().int().min(1).max(TARIFF_MAX.pct),
        cut: z.number().int().min(0).max(TARIFF_MAX.days),
      })
      .strict()
      .optional(),
    days: z.number().int().min(1).max(TARIFF_MAX.days),
    per: z.number().int().min(0).max(TARIFF_MAX.qty),
    fixes: z.number().int().min(0).max(TARIFF_MAX.fixes),
    /** administrator «Tarifni tasdiqlayman» belgisini qo'ydi */
    approve: z.boolean(),
  })
  .strict()
  .refine((t) => t.min <= t.max, 'Eng kam hajm eng ko‘pidan katta bo‘lmasin.')
  .refine((t) => t.base * t.min <= BUDGET_MAX, 'Narx chegaradan katta.');
const adminInput = z.discriminatedUnion('op', [
  confirmPaymentInput,
  z.object({ op: z.literal('ban'), uk: ukField, id: z.string(), account: z.boolean() }).strict(),
  rejectPaymentInput,
  z.object({ op: z.literal('unban'), uk: ukField }).strict(),
  z
    .object({
      op: z.literal('status'),
      uk: ukField,
      id: z.string(),
      status: z.enum(['work', 'review', 'done']),
      was: stageField.optional(),
    })
    .strict(),
  // bosqich: was — brauzer ko'rgan bosqich (boshqa xodim o'zgartirgan bo'lsa — 409)
  z
    .object({
      op: z.literal('stage'),
      uk: ukField,
      id: z.string(),
      to: z.enum(['seen', 'accepted', 'work', 'check']),
      was: stageField,
      total: totalField.optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('total'),
      uk: ukField,
      id: z.string(),
      total: totalField.nullable(),
      was: z.number().int().nullable(),
      // 🤝 to'liq taklif: tayyor bo'ladigan kun, bepul tuzatishlar va natija
      ready: day.optional(),
      fixes: z.number().int().min(0).max(TARIFF_MAX.fixes).optional(),
      result: text(3, 240).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('extra'),
      uk: ukField,
      id: z.string(),
      sum: totalField,
      why: text(3, 300),
      ready: day.optional(),
    })
    .strict(),
  z.object({ op: z.literal('extraOff'), uk: ukField, id: z.string() }).strict(),
  z.object({ op: z.literal('move'), uk: ukField, id: z.string(), ...moveAsk }).strict(),
  z.object({ op: z.literal('moveAnswer'), uk: ukField, id: z.string(), ...moveAnswer }).strict(),
  z
    .object({
      op: z.literal('assign'),
      uk: ukField,
      id: z.string(),
      to: z.string().max(200),
      was: z.string().max(200),
    })
    .strict(),
  z.object({ op: z.literal('note'), uk: ukField, id: z.string(), text: text(1, 500) }).strict(),
  z.object({ op: z.literal('link'), uk: ukField, id: z.string(), link: linkField }).strict(),
  // 📥 natija fayllarini yuklab olishni ochish yoki yopish
  z.object({ op: z.literal('download'), uk: ukField, id: z.string(), open: z.boolean() }).strict(),
  z.object({ op: z.literal('cancel'), uk: ukField, id: z.string(), reason: text(3, 300) }).strict(),
  z.object({ op: z.literal('msg'), uk: ukField, id: z.string(), text: text(1, 1000) }).strict(),
  z.object({ op: z.literal('remove'), uk: ukField, id: z.string() }).strict(),
  z.object({ op: z.literal('begin'), uk: ukField, id: z.string(), ...fileBegin }).strict(),
  z.object({ op: z.literal('finish'), uk: ukField, id: z.string(), fid: z.string() }).strict(),
  z.object({ op: z.literal('unfile'), uk: ukField, id: z.string(), fid: z.string() }).strict(),
  // katalog: yangi (id yo'q) yoki mavjud xizmat; v — brauzer ochgan versiya
  z
    .object({
      op: z.literal('service'),
      id: z.string().max(40).optional(),
      rid: z
        .string()
        .regex(/^[a-z0-9]{6,30}$/)
        .optional(),
      v: z.number().int().nonnegative(),
      name: text(3, 80),
      text: text(5, 240),
      result: text(3, 240),
      price: z
        .object({
          mode: z.enum(PRICE_MODES),
          amount: z.number().int().min(PAY_MIN).max(BUDGET_MAX).optional(),
        })
        .strict(),
      days: z.string().trim().max(40),
      exec: z.string().max(200),
      dirs: z.array(z.enum(DIR_IDS as [ServiceDir, ...ServiceDir[]])).max(DIR_IDS.length),
      // 🧮 yo'q — tarif o'zgarmaydi, null — olib tashlanadi
      tariff: tariffField.nullable().optional(),
      group: z.enum(Object.keys(SERVICE_GROUPS) as [ServiceGroup, ...ServiceGroup[]]).optional(),
      art: z.enum(SERVICE_ARTS).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('serviceState'),
      id: z.string().max(40),
      v: z.number().int().nonnegative(),
      state: z.enum(['on', 'paused', 'archived']),
    })
    .strict(),
  z.object({ op: z.literal('info'), how: z.string().trim().max(1500) }).strict(),
  z
    .object({
      op: z.literal('workdays'),
      days: z.array(z.number().int().min(1).max(7)).min(1).max(7),
      fix: z.number().int().min(1).max(30).optional(),
    })
    .strict(),
  z.object({ op: z.literal('launch'), open: z.boolean(), trial: z.boolean().optional() }).strict(),
  z.object({ op: z.literal('show'), shown: z.boolean() }).strict(),
]);

function finishPayment(s: Stored, paid: number, now: number): Stored {
  return {
    ...s,
    payOk: paid,
    paidAt: s.paidAt || paid,
    upd: now,
    ...(!isProduct(s.kind) ? { dlOpen: true } : {}),
  };
}

/** Ikkala boshqaruv bo‘limida bir xil qaror ishlatiladi. */
export async function reviewServicePayment(a: Actor, v: ReviewInput, now = Date.now()) {
  administrator(a);
  check(UK.test(v.uk) && ID.test(v.id), 400, 'Buyurtma topilmadi.');
  const path = orderPath(v.uk, v.id);
  const approvalFor = (s: Stored) =>
    s.approving || {
      at: now,
      by: (a.name || a.id).slice(0, 60),
      days: premiumDays(s.kind, v.op === 'confirm' ? v.days : undefined),
    };
  const why =
    v.op === 'reject' && v.reason ? 'Chek qabul qilinmadi: ' + v.reason : 'Chek qabul qilinmadi';
  const before = await editOrder(path, (s) => {
    check(statusOf(s) !== 'cancel', 409, 'Buyurtma bekor qilingan.');
    check(!s.payOk, 409, 'To‘lov allaqachon tasdiqlangan.');
    check(
      !billed(s),
      409,
      'Bu buyurtmaning to‘lovi «Moliya → To‘lovlarni tekshirish»da tasdiqlanadi.',
    );
    if (v.expectedPaidAt !== undefined)
      check(
        (s.paidAt || s.approving?.at) === v.expectedPaidAt,
        409,
        'Chek yangilangan. Ro‘yxatni yangilang.',
      );
    if (v.op === 'confirm') {
      if (s.trial) check(hasTrialDebt(s), 409, 'Bu buyurtmada tasdiqlanadigan sinov qarzi yo‘q.');
      if (isProduct(s.kind) && !s.granted) {
        return { ...s, approving: approvalFor(s) };
      }
      return finishPayment(s, now, now);
    }
    check(!s.approving, 409, 'Boshlangan tasdiqlashni yakunlang.');
    check(s.paidAt, 409, 'Chek hali yuborilmagan.');
    const product = isProduct(s.kind);
    const marked = { ...s.files };
    for (const [id, f] of Object.entries(marked))
      if (f && (product || f.side === 'pay')) marked[id] = { ...f, discarded: true };
    if (product) return { ...s, files: marked, status: 'cancel', reason: why, upd: now };
    const { paidAt, paidNote, ...rest } = s;
    const recent = Array.isArray(s.rejectedPayments) ? s.rejectedPayments : [];
    const rejected = {
      at: paidAt!,
      amount: Number(s.budget) || 0,
      ...(paidNote ? { note: paidNote } : {}),
      ...(v.reason ? { reason: v.reason } : {}),
    };
    const msgs = { ...s.msgs };
    if (Object.keys(msgs).length < MSGS_MAX)
      msgs[msgId(now)] = { from: 'team', text: '✖ ' + why, at: now };
    return {
      ...rest,
      budget: s.trial ? TRIAL_PRICE : 0,
      files: marked,
      msgs,
      rejectedPayments: [...recent, rejected].slice(-30),
      upd: now,
    };
  });

  const product = isProduct(before.kind) ? PRODUCTS[before.kind] : null;
  const url = before.kind === 'yakuniy-test' ? '/#course/' + course.id + '/exam' : undefined;
  if (v.op === 'reject') {
    // Metama’lumot avval yopiladi. Agar fayl ombori vaqtincha ishlamasa, sweep fayllarni keyin ham o‘chiradi.
    const patch: Record<string, unknown> = {};
    for (const [fid, f] of Object.entries(before.files || {})) {
      if (!product && f?.side !== 'pay') continue;
      patch[path + '/files/' + fid] = null;
      patch[dataPath(v.uk, fid)] = null;
    }
    if (Object.keys(patch).length) await siteUpdate(patch).catch(() => {});
    await notify(
      [before.uid],
      '✖ Chek qabul qilinmadi',
      before.title +
        (v.reason ? ': ' + v.reason : '') +
        ' — to‘lovni tekshirib, chekni qayta yuboring yoki administratorga yozing.',
      url,
    );
    return;
  }
  if (product && !before.granted) {
    // Qayta urinish birinchi qarordagi muddatdan foydalanadi. Obunani bir buyurtma faqat bir marta uzaytiradi.
    const approval = approvalFor(before);
    await fulfil(before, v.id, approval);
    await editOrder(path, (s) => {
      check(!s.payOk, 409, 'To‘lov allaqachon tasdiqlangan.');
      const { approving: _, ...order } = s;
      return {
        ...finishPayment(order, approval.at, now),
        granted: approval.at,
        status: 'done',
        doneAt: now,
        ...(product.premium ? { days: approval.days } : {}),
      };
    });
  }
  await notify(
    [before.uid],
    before.trial
      ? '✅ Sinov qarzi to‘landi'
      : product && !before.granted
        ? '✅ ' + product.name[0] + ' — ochildi'
        : '✅ To‘lov tasdiqlandi',
    before.title +
      (before.trial || before.budget
        ? ' · ' + formatSum(before.trial ? TRIAL_PRICE : before.budget!)
        : '') +
      (product ? '' : ' — natijani yuklab olish ochildi.'),
    url,
  );
}

/** Boshqa xodim ulgurib o'zgartirgan bo'lsa — 409, hech narsa ustiga yozilmaydi. */
function same<T>(now: T, was: T) {
  if (now !== was) throw new ApiError(409, staleMessage, 'STALE');
}
/** Aytilgan narxni buyurtmachi tasdiqlamaguncha ish boshlanmaydi. */
const agreed = (s: Stored) =>
  check(!s.total || s.agreedAt, 409, 'Buyurtmachi narxni hali tasdiqlamagan.');
function notePatch(path: string, s: Stored, a: Actor, body: string, now: number) {
  check(Object.keys(s.notes || {}).length < NOTES_MAX, 429, 'Ichki izohlar juda ko‘payib ketdi.');
  return {
    [path + '/notes/' + msgId(now)]: { by: (a.name || 'Xodim').slice(0, 80), text: body, at: now },
  };
}
/** Tarif: raqami o'zgarsa yangi tasdiq kerak; o'zgarmagan bo'lsa avvalgi tasdiq vaqti va ismi qoladi. */
function tariffOf(
  v: z.infer<typeof tariffField> | null,
  old: Tariff | undefined,
  a: Actor,
  now: number,
): Tariff | undefined {
  if (!v) return undefined;
  const { approve, ...t } = v;
  // tarjimasi yozilmagan bo'lsa o'zbekcha nomi ko'rinadi
  const next = plain({
    ...t,
    extras: t.extras?.length
      ? t.extras.map((x) => ({
          ...x,
          name: [x.name[0], x.name[1] || x.name[0], x.name[2] || x.name[0]] as [
            string,
            string,
            string,
          ],
        }))
      : undefined,
  }) as Tariff;
  if (!approve) return next;
  const { ok, ...was } = old || ({} as Tariff);
  const kept = ok && canon(was) === canon(next);
  return { ...next, ok: kept ? ok : { at: now, by: (a.name || a.id).slice(0, 80) } };
}
/** Maydonlar tartibiga bog'liq bo'lmagan solishtirish (PostgreSQL jsonb kalitlarni qayta tartiblaydi). */
const canon = (x: unknown): string =>
  Array.isArray(x)
    ? '[' + x.map(canon).join() + ']'
    : x && typeof x === 'object'
      ? '{' +
        Object.entries(x)
          .filter(([, v]) => v !== undefined)
          .sort(([p], [q]) => (p < q ? -1 : 1))
          .map(([k, v]) => k + ':' + canon(v))
          .join() +
        '}'
      : JSON.stringify(x);
type ServiceInput = Extract<z.infer<typeof adminInput>, { op: 'service' }>;
/** Katalogdagi xizmatni saqlash yoki yangisini qo'shish. Eski buyurtmalar o'z shartlari (terms) bilan qoladi. */
async function saveService(a: Actor, v: ServiceInput, now: number) {
  const base = v.id ? SERVICE_KINDS.find((k) => k.id === v.id) : undefined;
  check(!v.id || base || OWN_ID.test(v.id), 404, 'Xizmat topilmadi.');
  check(v.price.mode === 'agree' || v.price.amount, 400, 'Narx summasini yozing.');
  const id = v.id || 'x' + (v.rid || newId(now));
  const exec = v.exec ? await execOf(v.exec) : undefined;
  await editRecord<ServiceSetting>('serviceCatalog/' + id, v.id ? v.v : undefined, (cur) => {
    if (!v.id && cur) return cur; // qayta yuborilgan so'rov ikkinchi xizmat yaratmaydi
    check(cur || base || !v.id, 404, 'Xizmat topilmadi.');
    const group = base?.group || v.group || cur?.group || 'business';
    // 🎓 ilmiy xizmat: faqat ruxsat etilgan yo'nalishlar — talaba o'rniga ish bajarish turi yo'q
    check(
      group !== 'study' || v.dirs.length,
      400,
      'Ilmiy xizmat uchun kamida bitta yo‘nalish tanlang: maslahat, tahrirlash, formatlash, tekshirish, tushuntirish yoki yo‘l-yo‘riq.',
    );
    const { off, ...rest } = cur || {};
    // asosiy matn o'zgarmagan bo'lsa saqlanmaydi: uch tildagi tarjimasi joyida qoladi
    const own = (value: string, key: 'name' | 'text' | 'result') =>
      base && base[key]?.[0] === value ? undefined : value;
    return plain({
      ...rest,
      ...(off ? { state: 'archived' as const } : {}),
      name: own(v.name, 'name'),
      text: own(v.text, 'text'),
      result: own(v.result, 'result'),
      price: {
        mode: v.price.mode,
        ...(v.price.mode === 'agree' ? {} : { amount: v.price.amount }),
      },
      days: v.days || undefined,
      exec,
      dirs: group === 'study' ? v.dirs : undefined,
      ...(v.tariff === undefined ? {} : { tariff: tariffOf(v.tariff, cur?.tariff, a, now) }),
      ...(base ? {} : { own: true as const, group, art: v.art || cur?.art || '🚀' }),
      at: cur?.at || now,
      by: a.id,
    }) as ServiceSetting;
  });
  await journal(
    a,
    'services',
    v.id ? 'service:edit' : 'service:add',
    id,
    v.id ? ['price', 'days', 'exec', ...(v.tariff === undefined ? [] : ['tariff'])] : [],
    now,
  );
}

const workInput = z.discriminatedUnion('op', [
  z.object({ op: z.literal('start'), uk: ukField, id: z.string() }).strict(),
  z
    .object({
      op: z.literal('submit'),
      uk: ukField,
      id: z.string(),
      // 📦 16.1: versiya izohi (nima o'zgardi)
      note: z.string().trim().max(300).optional(),
    })
    .strict(),
  // 🖼 16.1: namunani oldindan tayyorlab ko'rish (PDF'dan tanlangan sahifalar)
  z
    .object({
      op: z.literal('sample'),
      uk: ukField,
      id: z.string(),
      pages: z.array(z.number().int().min(1).max(999)).max(5),
    })
    .strict(),
  z.object({ op: z.literal('link'), uk: ukField, id: z.string(), link: linkField }).strict(),
  z.object({ op: z.literal('msg'), uk: ukField, id: z.string(), text: text(1, 1000) }).strict(),
  z.object({ op: z.literal('note'), uk: ukField, id: z.string(), text: text(1, 500) }).strict(),
  z.object({ op: z.literal('move'), uk: ukField, id: z.string(), ...moveAsk }).strict(),
  z.object({ op: z.literal('moveAnswer'), uk: ukField, id: z.string(), ...moveAnswer }).strict(),
  z.object({ op: z.literal('begin'), uk: ukField, id: z.string(), ...fileBegin }).strict(),
  z.object({ op: z.literal('finish'), uk: ukField, id: z.string(), fid: z.string() }).strict(),
  z.object({ op: z.literal('unfile'), uk: ukField, id: z.string(), fid: z.string() }).strict(),
]);
/** Shu buyurtma aynan shu ijrochigami. Begona buyurtma — «topilmadi» (mavjudligi ham aytilmaydi). */
async function loadMine(a: Actor, uk: string, id: string) {
  await requireDuty(a, 'executor');
  const s = await load(uk, id);
  check(s.exec?.id === a.id && !isProduct(s.kind), 404, 'Buyurtma topilmadi.');
  return s;
}
/** Ijrochi amallari: ishni boshlash, yozishma, natija va tekshirishga yuborish. To'lov, bekor qilish va mijozga
    topshirish — faqat administratorda. */
export async function workServices(a: Actor, raw: unknown, now = Date.now()) {
  const v = workInput.parse(raw);
  const s = await loadMine(a, v.uk, v.id);
  const path = orderPath(v.uk, v.id);
  const done = async () => ({ work: await workView(a, now) });
  const mine = (current: Stored) =>
    check(current.exec?.id === a.id, 409, 'Buyurtma boshqa ijrochiga berilgan.');
  const product = v.uk + '/' + v.id;
  if (v.op === 'sample') {
    check(careOn(), 404, 'Topilmadi.');
    check(['accepted', 'work'].includes(stageOf(s)), 409, 'Buyurtma hozir ishda emas.');
    const pre = await makeSample(product, s, { pages: v.pages }, now);
    await keepSample(path, pre, mine);
    return done();
  }
  if (v.op === 'start' || v.op === 'submit') {
    // 📦 yangi versiya va uning namunasi: yasalmasa hech narsa yuborilmaydi (asl fayl ham)
    const ready = v.op === 'submit' && careOn() && ['accepted', 'work'].includes(stageOf(s));
    const work = ready ? await prepareWork(a, product, s, v.note || '', now) : null;
    check(
      !ready || work || !s.works?.length,
      409,
      'Yangi fayl yuklang: bu versiya avval yuborilgan.',
    );
    await editOrder(path, (current) => {
      mine(current);
      const stage = stageOf(current);
      if (v.op === 'start')
        check(stage === 'accepted' || stage === 'work', 409, 'Buyurtma hali qabul qilinmagan.');
      else {
        check(stage === 'accepted' || stage === 'work', 409, 'Buyurtma hozir ishda emas.');
        check(
          current.link || files(current).some((f) => f.side === 'out'),
          400,
          'Avval tayyor ish faylini yuklang yoki havola qo‘ying.',
        );
      }
      agreed(current);
      const next = work ? work.apply(current) : current;
      return { ...next, stage: v.op === 'start' ? 'work' : 'check', upd: now };
    }).catch(async (e) => {
      await work?.undo();
      throw e;
    });
    await journal(a, 'services', v.op === 'start' ? 'order:work' : 'order:check', v.id, [], now);
    if (v.op === 'submit')
      await notifyTeam('Ish tekshirishga yuborildi', (a.name || 'Ijrochi') + ' — ' + s.title);
    return done();
  }
  if (v.op === 'note') {
    await siteUpdate(notePatch(path, s, a, v.text, now));
    return done();
  }
  check(isActive(statusOf(s)), 409, 'Buyurtma yakunlangan yoki bekor qilingan.');
  if (v.op === 'move' || v.op === 'moveAnswer') {
    await moveByTeam(a, v, path, s, now, mine);
    return done();
  }
  if (v.op === 'msg') {
    const patch: Record<string, unknown> = { [path + '/upd']: now };
    addMsg(patch, v.uk, v.id, s, 'team', v.text, now);
    await siteUpdate(patch);
    await notify([s.uid], '💬 Buyurtma bo‘yicha xabar', s.title + ': ' + v.text);
    return done();
  }
  check(
    ['accepted', 'work'].includes(stageOf(s)),
    409,
    'Natijani ish qabul qilingandan keyin va tekshirishga yuborilguncha o‘zgartirish mumkin.',
  );
  if (v.op === 'link') {
    await siteUpdate({ [path + '/link']: v.link || null, [path + '/upd']: now });
    return done();
  }
  const r = await fileOp(a, 'exec', v.uk, v.id, s, v, now);
  return 'fid' in r ? r : done();
}

/** Tayyorlangan namunani buyurtmaga yozish; oldingisining rasmlari o'chiriladi. */
async function keepSample(path: string, pre: SampleRow, guard: (s: Stored) => void = () => {}) {
  let old: { id: string }[] = [];
  await editOrder(path, (current) => {
    guard(current);
    check(isActive(statusOf(current)), 409, 'Buyurtma yakunlangan yoki bekor qilingan.');
    old = current.pre?.pages || [];
    return { ...current, pre };
  }).catch(async (e) => {
    await dropPages(pre.pages);
    throw e;
  });
  await dropPages(old);
}
/** 🖼 16.1: fayl formati mos kelmasa — alohida namuna (PDF yoki rasm). Undan ham faqat belgili rasmlar saqlanadi. */
export async function ownSample(
  a: Actor,
  who: 'admin' | 'exec',
  o: string,
  file: { name: string; bytes: Buffer },
  now = Date.now(),
) {
  check(careOn(), 404, 'Topilmadi.');
  if (who === 'admin') administrator(a);
  const [uk, id] = o.split('/');
  const s = who === 'exec' ? await loadMine(a, uk || '', id || '') : await load(uk || '', id || '');
  const ext = fileExt(file.name);
  check(
    ext && ['pdf', 'png', 'jpg', 'jpeg', 'webp'].includes(ext) && magicOk(ext, file.bytes),
    400,
    'Namuna uchun PDF yoki rasm (JPG, PNG, WEBP) tanlang.',
  );
  check(isActive(statusOf(s)), 409, 'Buyurtma yakunlangan yoki bekor qilingan.');
  const pre = await makeSample(uk + '/' + id, s, { own: [{ ...file, ext: ext! }] }, now);
  await keepSample(orderPath(uk!, id!), pre, (cur) =>
    check(who === 'admin' || cur.exec?.id === a.id, 409, 'Buyurtma boshqa ijrochiga berilgan.'),
  );
  return who === 'admin'
    ? { admin: await servicesAdmin(a, now) }
    : { work: await workView(a, now) };
}

/** 📅 Muddatni jamoa tomonidan (administrator yoki biriktirilgan ijrochi) so'rash yoki buyurtmachi so'roviga javob. */
async function moveByTeam(
  a: Actor,
  v: { id: string; to: string } & ({ op: 'move'; why: string } | { op: 'moveAnswer'; ok: boolean }),
  path: string,
  s: Stored,
  now: number,
  guard: (s: Stored) => void = () => {},
) {
  await editOrder(path, (current) => {
    guard(current);
    return v.op === 'move' ? askMove(current, v, 'team', now) : answerMove(current, v, 'team', now);
  });
  await journal(
    a,
    'services',
    v.op === 'move' ? 'order:move' : 'order:move-answer',
    v.id,
    ['ready'],
    now,
  );
  const T = await notifyTexts();
  if (v.op === 'move')
    await notify(
      [s.uid],
      T('order-move.title'),
      T('order-move.text', { order: s.title, date: v.to }),
    );
  else
    await notify(
      [s.uid],
      T(v.ok ? 'order-move-yes.title' : 'order-move-no.title'),
      T(v.ok ? 'order-move-yes.text' : 'order-move-no.text', { order: s.title, date: v.to }),
    );
}

/** Administrator amallari: yozishma, natijani yuklash va yuborish, to'lovni tasdiqlash, bekor qilish, sozlamalar. */
export async function adminServices(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const v = adminInput.parse(raw);
  const T = await notifyTexts();
  const done = async () => ({ admin: await servicesAdmin(a, now) });
  if (v.op === 'service') {
    await saveService(a, v, now);
    return done();
  }
  if (v.op === 'serviceState') {
    check(SERVICE_KINDS.some((k) => k.id === v.id) || OWN_ID.test(v.id), 404, 'Xizmat topilmadi.');
    await editRecord<ServiceSetting>('serviceCatalog/' + v.id, v.v, (cur) => {
      check(cur || !OWN_ID.test(v.id), 404, 'Xizmat topilmadi.');
      const { state: _, off: __, ...rest } = cur || {};
      return {
        ...rest,
        ...(v.state === 'on' ? {} : { state: v.state }),
        at: rest.at || now,
        by: a.id,
      };
    });
    await journal(a, 'services', 'service:' + v.state, v.id, [], now);
    return done();
  }
  if (v.op === 'launch') {
    await siteUpdate({
      'serviceInfo/open': v.open || null,
      'serviceInfo/trial': v.open && v.trial === true,
      ...(v.open && v.trial ? { 'serviceInfo/shown': true } : {}),
    });
    return done();
  }
  if (v.op === 'show') {
    await siteUpdate({ 'serviceInfo/shown': v.shown || null });
    return done();
  }
  if (v.op === 'info') {
    await siteUpdate({ 'serviceInfo/how': v.how || null });
    return done();
  }
  if (v.op === 'workdays') {
    await siteUpdate({
      'serviceInfo/workdays': [...new Set(v.days)].sort(),
      ...(v.fix ? { 'serviceInfo/fixDays': v.fix } : {}),
    });
    await journal(a, 'services', 'service:workdays', '', ['workdays'], now);
    return done();
  }
  if (v.op === 'unban') {
    const ban = (await readBans())[v.uk];
    check(ban, 404, 'Bunday blok yo‘q.');
    await siteUpdate({ ['serviceBans/' + v.uk]: null });
    if (ban!.account) await blockAccount(ban!.uid, false);
    await notify([ban!.uid], '✅ Blok olib tashlandi', 'Pullik xizmatlar sizga yana ochiq.');
    return done();
  }
  if (v.op === 'confirm' || v.op === 'reject') {
    await reviewServicePayment(a, v, now);
    return done();
  }
  const s = await load(v.uk, v.id);
  const path = orderPath(v.uk, v.id);
  const patch: Record<string, unknown> = {};
  if (v.op === 'ban') {
    // ⛔ «To'lov qildim» dedi, lekin to'lov topilmadi: ochilgan narsa yopiladi, buyurtma bekor, foydalanuvchi bloklanadi
    const before = await editOrder(path, (current) => {
      check(!current.payOk && !current.approving, 409, 'To‘lov tasdiqlangan yoki tasdiqlanmoqda.');
      check(!billed(current), 409, 'To‘lov so‘rovini «Moliya» bo‘limida rad eting.');
      return { ...current, status: 'cancel', reason: 'To‘lov topilmadi', upd: now };
    });
    await revoke(before, v.id);
    dropFiles(patch, v.uk, v.id, before);
    Object.assign(patch, {
      [path + '/status']: 'cancel',
      [path + '/reason']: 'To‘lov topilmadi',
      [path + '/granted']: null,
      [path + '/upd']: now,
      ['serviceBans/' + v.uk]: {
        uid: s.uid,
        name: s.name,
        at: now,
        by: (a.name || a.id).slice(0, 60),
        title: s.title.slice(0, 120),
        ...(v.account ? { account: true } : {}),
      },
    });
    await siteUpdate(patch);
    if (v.account) await blockAccount(s.uid, true);
    await notify(
      [s.uid],
      '⛔ To‘lov topilmadi',
      s.title + ' — yopildi. Pullik xizmatlar sizga yopiq; savol bo‘lsa, administratorga yozing.',
    );
    return done();
  }
  if (v.op === 'stage' || v.op === 'total') {
    check(!isProduct(s.kind), 400, 'Bu buyurtmada bosqich yo‘q.');
    const total = v.total;
    const before = await editOrder(path, (current) => {
      check(statusOf(current) === 'work', 409, 'Buyurtma allaqachon topshirilgan yoki yopilgan.');
      if (v.op === 'stage') same(stageOf(current), v.was);
      else same(current.total || null, v.was);
      let next: Stored = { ...current, upd: now };
      if (v.op === 'total') next = propose(next, v, now);
      else if (total !== undefined && total !== (current.total || null))
        next = propose(next, { total }, now);
      if (v.op === 'stage') {
        if (v.to === 'work' || v.to === 'check') agreed(next);
        next = { ...next, stage: v.to };
      }
      return next;
    });
    await journal(
      a,
      'services',
      v.op === 'stage' ? 'order:' + v.to : 'order:total',
      v.id,
      total !== undefined ? ['total'] : [],
      now,
    );
    if (total && (v.op === 'total' || total !== before.total))
      await notify(
        [s.uid],
        T('order-price.title', { sum: formatSum(total) }),
        T('order-price.text', { order: s.title }),
      );
    else if (v.op === 'stage' && v.to === 'accepted')
      await notify([s.uid], T('order-accepted.title'), s.title);
  } else if (v.op === 'extra' || v.op === 'extraOff') {
    await editOrder(path, (current) => {
      if (v.op === 'extra') return askExtra(current, v, now);
      const { extra: _, ...rest } = current;
      return { ...rest, upd: now };
    });
    await journal(a, 'services', 'order:' + v.op, v.id, ['extra'], now);
    if (v.op === 'extra')
      await notify(
        [s.uid],
        T('order-extra.title', { sum: formatSum(v.sum) }),
        T('order-extra.text', { order: s.title }),
      );
  } else if (v.op === 'move' || v.op === 'moveAnswer') {
    await moveByTeam(a, v, path, s, now);
    if (v.op === 'moveAnswer' && v.ok)
      await notifyExec(s, '📅 Muddat o‘zgardi', s.title + ': ' + v.to);
  } else if (v.op === 'assign') {
    check(!isProduct(s.kind), 400, 'Bu buyurtmaga ijrochi kerak emas.');
    const to = v.to ? await execOf(v.to) : null;
    await editDeal(a, v.uk, v.id, (current) => {
      check(isActive(statusOf(current)), 409, 'Buyurtma yakunlangan yoki bekor qilingan.');
      same(current.exec?.id || '', v.was);
      const { exec: _, ...rest } = current;
      return { ...rest, ...(to ? { exec: to } : {}), upd: now };
    });
    await journal(a, 'services', 'order:assign', v.id, ['exec'], now);
    if (to && to.id !== a.id)
      await notify([to.id], 'Sizga buyurtma biriktirildi', s.title, '/#ishlar/buyurtma');
  } else if (v.op === 'note') {
    await siteUpdate(notePatch(path, s, a, v.text, now));
  } else if (v.op === 'status') {
    // 📦 16.1: mijozga topshirish = oxirgi versiya va uning namunasi; asl fayl to'lovgacha yopiq
    const care = careOn() && !isProduct(s.kind);
    const deliver = care && (v.status === 'review' || (v.status === 'done' && !s.deliveredAt));
    if (deliver)
      check(
        canDownload(s) || s.trial || (s.total && s.agreedAt),
        409,
        'Narx hali kelishilmagan. Avval narxni kelishing yoki «Kelishuv bo‘yicha bepul» deb belgilang.',
      );
    const work = deliver ? await prepareWork(a, v.uk + '/' + v.id, s, '', now) : null;
    let dropped: { id: string }[] = [];
    await editOrder(path, (base) => {
      let current = work ? work.apply(base) : base;
      if (deliver) {
        const shown = showWork(current, now);
        current = shown.next;
        dropped = shown.dropped;
      }
      check(statusOf(current) !== 'cancel', 409, 'Buyurtma bekor qilingan.');
      if (v.was) same(stageOf(current), v.was);
      if (!isProduct(current.kind) && statusOf(current) === 'work') agreed(current);
      if (v.status !== 'work')
        check(
          Object.values(current.files || {}).some((f) => f?.ready && f.side === 'out') ||
            current.link,
          400,
          'Avval tayyor ish faylini yuklang yoki havola qo‘ying.',
        );
      const { expired, ...kept } = current;
      // topshirilgach muddat so'rovi, yakunlangach esa hamma ochiq so'rov ahamiyatini yo'qotadi
      const { move, extra, fixAsk, ...bare } = kept;
      const rest =
        v.status === 'done' ? bare : v.status === 'review' ? { ...kept, move: undefined } : kept;
      void [move, extra, fixAsk];
      return plain({
        ...rest,
        status: v.status,
        stage: 'work' as const,
        upd: now,
        ...(v.status === 'review' ? { deliveredAt: now } : {}),
        ...(v.status === 'done' ? { doneAt: now } : expired ? { expired } : {}),
        ...(current.trial && v.status !== 'work'
          ? { trialChargedAt: current.trialChargedAt || now }
          : {}),
      });
    }).catch(async (e) => {
      await work?.undo();
      throw e;
    });
    if (dropped.length) await dropPages(dropped);
    if (v.status === 'review')
      await notify(
        [s.uid],
        T('order-ready.title'),
        canDownload(s)
          ? T('order-ready.text', { order: s.title })
          : T(care ? 'order-ready-sample.text' : 'order-ready-link.text', { order: s.title }),
        '/#services/mine/' + v.id,
      );
    if (v.status === 'done') await notify([s.uid], T('order-done.title'), s.title);
    if (v.status === 'work') await notifyExec(s, 'Buyurtma ishga qaytarildi', s.title);
    await journal(a, 'services', 'order:' + v.status, v.id, [], now);
  } else if (v.op === 'link') {
    Object.assign(patch, { [path + '/link']: v.link || null, [path + '/upd']: now });
    await siteUpdate(patch);
  } else if (v.op === 'download') {
    check(!isProduct(s.kind), 400, 'Bu buyurtmada yuklanadigan natija yo‘q.');
    Object.assign(patch, { [path + '/dlOpen']: v.open, [path + '/upd']: now });
    await siteUpdate(patch);
    if (careOn())
      await journal(a, 'services', v.open ? 'order:free' : 'order:lock', v.id, ['dlOpen'], now);
    if (v.open)
      await notify(
        [s.uid],
        T('order-download.title'),
        T('order-download.text', { order: s.title }),
      );
  } else if (v.op === 'cancel') {
    if (s.bill) await orderClosing(a.id, v.uk + '/' + v.id);
    await editOrder(path, (current) => {
      check(statusOf(current) !== 'cancel', 409, 'Buyurtma allaqachon bekor qilingan.');
      check(!current.approving, 409, 'To‘lov tasdiqlanmoqda.');
      check(
        !current.trialChargedAt,
        409,
        'Natijasi topshirilgan sinov buyurtmasini bekor qilib bo‘lmaydi.',
      );
      return { ...current, status: 'cancel', reason: v.reason, upd: now };
    });
    await journal(a, 'services', 'order:cancel', v.id, [], now);
    await notify([s.uid], T('order-cancelled.title'), s.title + ': ' + v.reason);
    await notifyExec(s, 'Buyurtma bekor qilindi', s.title);
  } else if (v.op === 'msg') {
    addMsg(patch, v.uk, v.id, s, 'team', v.text, now);
    patch[path + '/upd'] = now;
    await siteUpdate(patch);
    await notify([s.uid], T('order-message.title'), s.title + ': ' + v.text);
  } else if (v.op === 'remove') {
    await removeOrder(a, v.uk, v.id, true);
  } else {
    const r = await fileOp(a, 'admin', v.uk, v.id, s, v, now);
    // 📎 natija yuborilgandan keyin qo'shilgan/almashtirilgan fayl — mijoz bilsin
    const added = v.op === 'finish' ? s.files?.[v.fid] : undefined;
    if (added?.side === 'out' && !careOn() && (s.deliveredAt || statusOf(s) !== 'work')) {
      const patch: Record<string, unknown> = { [path + '/upd']: now };
      addMsg(patch, v.uk, v.id, s, 'team', '📎 Yangi fayl qo‘shildi: ' + added.name, now);
      await siteUpdate(patch);
      await notify([s.uid], T('order-file.title'), s.title + ': ' + added.name);
    }
    return 'fid' in r ? r : done();
  }
  return done();
}

/* ---------- 📎 fayllar ---------- */
/** Faylning birinchi baytlari kengaytmasiga mosmi (soxta fayl yuklanmasin). */
function magicOk(ext: FileExt, b: Buffer) {
  if (ext === 'pdf') return b.subarray(0, 5).toString('latin1') === '%PDF-';
  if (ext === 'docx' || ext === 'pptx' || ext === 'xlsx' || ext === 'zip')
    return b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
  if (ext === 'png') return b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (ext === 'jpg' || ext === 'jpeg') return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (ext === 'webp')
    return (
      b.subarray(0, 4).toString('latin1') === 'RIFF' &&
      b.subarray(8, 12).toString('latin1') === 'WEBP'
    );
  return b.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
}

type FileOp =
  | { op: 'begin'; name: string; size: number; side?: 'pay' }
  | { op: 'finish'; fid: string }
  | { op: 'unfile'; fid: string };
type Who = 'me' | 'admin' | 'exec';
/** Fayl amallari: begin (joy ochish) → bo'laklar (saveServiceChunk) → finish; unfile — o'chirish.
    Buyurtmachi «in» (talablar, namuna) va «pay» (🧾 to'lov cheki), administrator «out» (tayyor ish) fayl yuklaydi. */
async function fileOp(
  a: Actor,
  who: Who,
  uk: string,
  id: string,
  s: Stored,
  v: FileOp,
  now = Date.now(),
): Promise<{ fid: string; chunk: number; chunks: number } | { ok: true }> {
  const path = orderPath(uk, id);
  const sides: StoredFile['side'][] = who === 'me' ? ['in', 'pay'] : ['out'];
  const st = statusOf(s);
  if (v.op === 'begin') {
    const side: StoredFile['side'] = who === 'me' ? (v.side === 'pay' ? 'pay' : 'in') : 'out';
    check(
      who !== 'me'
        ? st !== 'cancel'
        : side === 'pay'
          ? st !== 'cancel' && !s.payOk && !s.approving && !billed(s)
          : st === 'work' || !!s.fixAsk,
      409,
      side === 'pay'
        ? 'To‘lov tasdiqlangan — chek endi kerak emas.'
        : 'Bu buyurtmaga hozir fayl qo‘shib bo‘lmaydi.',
    );
    const ext = fileExt(v.name);
    check(
      ext,
      400,
      'Bu turdagi fayl qabul qilinmaydi: PDF, Word, PowerPoint, Excel, ZIP yoki rasm.',
    );
    check(
      side !== 'pay' || (RECEIPT_EXT as readonly string[]).includes(ext!),
      400,
      'Chek uchun rasm (PNG, JPG, WEBP) yoki PDF yuklang.',
    );
    check(v.size <= FILE_MAX[side], 413, `Fayl ${FILE_MAX[side] / 1024 / 1024} MB dan oshmasin.`);
    // buyurtmachi har tuzatish uchun yana shuncha fayl biriktira oladi
    const round = side === 'in' ? s.fixUsed || 0 : 0;
    const list = Object.values(s.files || {}).filter(
      (f) =>
        f?.side === side && f.ready && !f.discarded && (side !== 'in' || (f.round || 0) === round),
    );
    check(
      (side === 'out' ? freshCount(s) : list.length) < FILES_PER_ORDER[side],
      409,
      `Bitta buyurtmaga ${FILES_PER_ORDER[side]} tagacha fayl qo‘shiladi.`,
    );
    const fid = newId(now);
    const name = v.name.replace(/[\r\n"\\/]/g, '').slice(0, 180);
    const file: StoredFile = {
      side,
      name,
      ext: ext!,
      size: v.size,
      chunks: Math.ceil(v.size / FILE_CHUNK),
      at: now,
      by: (a.name || a.id).slice(0, 80),
      ready: false,
      ...(round ? { round } : {}),
    };
    await siteUpdate({ [path + '/files/' + fid]: file });
    return { fid, chunk: FILE_CHUNK, chunks: file.chunks };
  }
  check(ID.test(v.fid), 400, 'Fayl topilmadi.');
  const f = s.files?.[v.fid];
  check(f && !f.discarded, 404, 'Fayl topilmadi.');
  if (v.op === 'unfile') {
    check(
      who === 'admin' ||
        (who === 'exec' && f!.side === 'out') ||
        (who === 'me' && f!.side === 'in' && isActive(st)) ||
        (who === 'me' && f!.side === 'pay' && st !== 'cancel' && !s.payOk && !s.approving),
      403,
      'Bu faylni o‘chirib bo‘lmaydi.',
    );
    // 📦 yuborilgan versiyadagi fayl o'chmaydi: nizoda dalil bo'ladi, faqat keyingi versiyaga kirmaydi
    if (inWork(s, v.fid)) await siteUpdate({ [path + '/files/' + v.fid + '/old']: true });
    else await siteUpdate({ [path + '/files/' + v.fid]: null, [dataPath(uk, v.fid)]: null });
  } else {
    check(sides.includes(f!.side), 403, 'Bu faylni yuklab bo‘lmaydi.');
    check(!f!.ready, 409, 'Fayl allaqachon yuklangan.');
    const missing = Array.from({ length: f!.chunks }, (_, n) => n).filter((n) => !f!.got?.[n]);
    check(!missing.length, 400, 'Fayl to‘liq yuklanmadi — qaytadan urinib ko‘ring.');
    await siteUpdate({
      [path + '/files/' + v.fid + '/ready']: true,
      [path + '/files/' + v.fid + '/got']: null,
      [path + '/files/' + v.fid + '/at']: now,
      [path + '/upd']: now,
    });
  }
  return { ok: true };
}

/** Bitta bo'lakni saqlash (n — tartib raqami, 0 dan). o — «<buyurtmachi>/<buyurtma>». */
export async function saveServiceChunk(
  a: Actor,
  who: Who | boolean,
  o: string,
  fid: string,
  n: number,
  bytes: Buffer,
) {
  const role: Who = who === true || who === 'admin' ? 'admin' : who === 'exec' ? 'exec' : 'me';
  if (role === 'admin') administrator(a);
  const [uk, id] = o.split('/');
  const s =
    role === 'exec' ? await loadMine(a, uk || '', id || '') : await load(uk || '', id || '');
  // 🛍 mahsulot chekini bo'lim yopiq bo'lsa ham yuklash mumkin
  if (role === 'me' && !isProduct(s.kind)) await notClosed(a);
  if (role === 'me') check(uk === keyOf(a.id), 403, 'Bu buyurtmaga fayl yuklab bo‘lmaydi.');
  check(ID.test(fid), 400, 'Fayl topilmadi.');
  const f = s.files?.[fid];
  check(
    f && !f.discarded && (role === 'me' ? f.side === 'in' || f.side === 'pay' : f.side === 'out'),
    404,
    'Fayl topilmadi.',
  );
  check(!f!.ready, 409, 'Fayl allaqachon yuklangan.');
  check(Number.isInteger(n) && n >= 0 && n < f!.chunks, 400, 'Bo‘lak raqami noto‘g‘ri.');
  const expected = n < f!.chunks - 1 ? FILE_CHUNK : f!.size - FILE_CHUNK * (f!.chunks - 1);
  check(bytes.length === expected, 400, 'Bo‘lak hajmi noto‘g‘ri — qaytadan urinib ko‘ring.');
  if (n === 0) check(magicOk(f!.ext, bytes), 400, 'Fayl buzilgan yoki turi nomiga mos emas.');
  await siteUpdate({
    [dataPath(uk!, fid) + '/' + n]: bytes.toString('base64'),
    [orderPath(uk!, id!) + '/files/' + fid + '/got/' + n]: bytes.length,
  });
  return { ok: true };
}

/** Faylning bir bo'lagi (yuklab olish uchun): buyurtmachining o'zi, administrator yoki biriktirilgan ijrochi (cheksiz). */
export async function serviceChunk(a: Actor, o: string, fid: string, n: number) {
  const [uk, id] = o.split('/');
  const me = keyOf(a.id);
  const s = await load(uk || '', id || '').catch(() => null);
  // begona fayl uchun administratordan ham ikkinchi bosqich so'raladi (o'z fayliga — yo'q)
  const staff = !!s && uk !== me && (!standalone() || mfaReady(a)) && (await isAdminActor(a));
  const exec = !!s && uk !== me && !staff && s.exec?.id === a.id && (await hasDuty(a, 'executor'));
  if (!s || !(uk === me || staff || exec)) throw new ApiError(404, 'Fayl topilmadi.');
  check(ID.test(fid) && Number.isInteger(n) && n >= 0 && n < 64, 404, 'Fayl topilmadi.');
  const f = s!.files?.[fid];
  check(f?.ready && !f.discarded && n < f.chunks, 404, 'Fayl topilmadi.');
  check(!exec || f!.side !== 'pay', 404, 'Fayl topilmadi.');
  if (careOn() && f!.side === 'out' && uk === me && !delivered(s!, fid, f!))
    throw new ApiError(404, 'Fayl topilmadi.');
  // 🔒 tayyor ish fayli: buyurtmachiga to'lov qabul qilingach (administrator ochgach) beriladi
  if (f!.side === 'out' && !exec && !fileOpen(s!, f!) && !(await isAdminActor(a)))
    throw new ApiError(
      403,
      careOn()
        ? 'Asl fayl to‘lov to‘liq tasdiqlangach ochiladi. Hozircha namunani ko‘ring.'
        : 'Yuklab olish to‘lov qabul qilingach ochiladi. Hozircha ishni havola orqali ko‘ring.',
    );
  const data = await siteGet<string>(dataPath(uk!, fid) + '/' + n);
  check(typeof data === 'string', 404, 'Fayl topilmadi.');
  return { bytes: Buffer.from(data!, 'base64'), mime: FILE_TYPES[f!.ext].mime };
}

/** Hisob o'chirilganda: avvalgi (ijrochilar bozori davridagi) ijrochi profili ham qolmasin. Buyurtmalar, fayllar va
    sanoqlarni app-store.ts o'zi o'chiradi. */
export async function forgetServiceUser(key: string, uid?: string) {
  const patch: Record<string, unknown> = {
    ['serviceWorkers/' + key]: null,
    ...(await forgetMaker(key)),
  };
  // administrator qo'shgan xizmatlardagi sanoq ham (asosiylarini app-store.ts tozalaydi)
  for (const area of ['serviceStats', 'serviceInterest'])
    for (const [kind, list] of Object.entries((await siteGet<Marks>(area)) || {}))
      if (list?.[key]) patch[`${area}/${kind}/${key}`] = null;
  if (!uid) return patch;
  // ijrochi hisobi o'chsa — begona buyurtma va katalogda uning ismi qolmaydi
  for (const { uk, id, s } of flatten(await readAll()))
    if (s.exec?.id === uid && uk !== key) patch[orderPath(uk, id) + '/exec'] = null;
  for (const [id, c] of Object.entries(
    (await siteGet<Record<string, ServiceSetting>>('serviceCatalog')) || {},
  ))
    if (c?.exec?.id === uid) patch[`serviceCatalog/${id}/exec`] = null;
  return patch;
}

/* ---------- ⏰ 14: muddat xabarlari ---------- */
const TICK_MS = 10 * 60_000;
let ticked = 0;
/** Muddati bugun yoki ertaga — biriktirilgan ijrochiga (bo'lmasa administratorga), o'tib ketgan — buyurtmachiga va
    mas'ulga. Har muddat uchun bir martadan: belgi buyurtma yozuvida (told), yuborishdan oldin qo'yiladi. Tunda
    (21:00–09:00, Toshkent) yuborilmaydi. So'rovlar orasida chaqiriladi: Docker sog'liq tekshiruvi (/api/health) va
    xizmatlar sahifasi — 10 daqiqada ko'pi bilan bir marta. */
export async function serviceTick(now = Date.now(), force = false) {
  if (!force && now - ticked < TICK_MS) return { near: 0, late: 0 };
  const hour = new Date(now + 5 * 3600_000).getUTCHours();
  if (hour < 9 || hour >= 21) return { near: 0, late: 0 };
  ticked = now;
  const sent = { near: 0, late: 0 };
  const T = await notifyTexts();
  for (const { uk, id, s } of flatten(await readAll())) {
    if (isProduct(s.kind) || !dueAlert(s, now)) continue;
    let kind: ReturnType<typeof dueAlert>;
    const before = await editOrder(orderPath(uk, id), (cur) => {
      kind = dueAlert(cur, now);
      return kind ? { ...cur, told: { ...cur.told, [kind]: cur.ready } } : cur;
    }).catch(() => null);
    if (!before || !kind) continue;
    sent[kind]++;
    const day = before.ready === tashkentDay(now) ? 'bugun' : 'ertaga';
    const staff =
      kind === 'near'
        ? ['⏰ Muddat yaqin: ' + day, before.title]
        : ['⚠️ Buyurtma muddati o‘tdi', `${before.title} · ${before.ready}`];
    if (before.exec) await notifyExec(before, staff[0], staff[1]);
    if (!before.exec || kind === 'late') await notifyTeam(staff[0], staff[1]);
    if (kind === 'late')
      await notify(
        [before.uid],
        T('order-late.title'),
        T('order-late.text', { order: before.title }),
        '/#services/mine/' + id,
      );
  }
  return sent;
}
/** 🖼 Ijrochi ish egasidan namunaga ruxsat so'radi. */
export async function sampleAsked(owner: string, title: string) {
  const T = await notifyTexts();
  await notify([owner], T('order-sample.title'), T('order-sample.text', { title }));
}
