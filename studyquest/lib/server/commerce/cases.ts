import 'server-only';
import { z } from 'zod';
import type { Actor } from '../../types';
import { SUM_MAX, toTiyin } from '../../commerce/money';
import {
  HELP_TOPICS,
  type CaseFile,
  type CaseNote,
  type CaseOutcome,
  type CaseRow,
  type CaseState,
  type CaseView,
  type HelpTopic,
  type HelpView,
  type PartyCase,
  type ProductKind,
} from '../../commerce/types';
import { isProduct, type CaseBrief, type WorkVersion } from '../../services';
import { ApiError, check } from '../auth';
import { staleMessage } from '../admin/records';
import { hasDuty } from '../admin/duties';
import { notifyTexts } from '../cms/notify';
import { siteGet } from '../site-content';
import { fixDue, keyOf, orderInfo, orderStatus, type Stored } from '../services';
import { mfaReady, mfaRequiredMessage } from '../unistay/access';
import { query, transaction } from '../unistay/db';
import { antivirusScan, FileRejected, inspectFile } from '../unistay/file-check';
import { fileStore } from '../unistay/files';
import { pgSiteEditOn } from '../unistay/site-store';
import {
  decide,
  financeRight,
  financeSettings,
  lockPurchase,
  netOf,
  newKey,
  purchaseRow,
  requireFinance,
  rowsOf,
  uniqueBroken,
  type Db,
  type Purchase,
} from './core';
import { notice, pushLater } from './notices';
import { orderPathOf, syncOrder } from './orders';
import { chiefIds } from './people';
import { sumText } from './products';
import { approveRefund, freeOf, previewOf } from './refunds';
import { hasCardNumber } from './requisites';
import { careOn, worksFor } from './works';

/* 🛟 16.1-2 (modul «order-care»): «Buyurtma bo'yicha yordam». Bitta buyurtmada bitta ochiq murojaat.
   - Xaridor: administratorga murojaat (sabab, dalil) yoki pul qaytarishni so'rash. So'ralgan summa shu zahoti
     purchases.asked ga band bo'ladi: ijrochining ulushidan faqat shu qismi to'xtaydi, qolgani odatdagidek.
   - Administrator (2FA bilan): izoh so'raydi, tuzatishga yuboradi, qaytarishni ma'qullaydi (moliyaviy vakolat bilan),
     javob beradi yoki sabab bilan rad etadi. Buyurtmaning xaridori yoki ijrochisi bo'lsa — qaror chiqara olmaydi.
   - Ko'rish va har qaror decision_log'da («k:<id>»). Xaridor yozgan matn, dalil va karta u yerga yozilmaydi. */
const ms = (d: Date | string | null) => (d ? new Date(d).getTime() : 0);
const DAY = 86400_000;
export const CASE_FILE = 'case';
export const CASE_FILES = 6;
export const CASE_BYTES = 10 * 1024 * 1024;
const OPEN_TEXT =
  'Bu buyurtma bo‘yicha ochiq murojaatingiz bor. Javobni kuting yoki o‘shanga yozing.';

type Row = {
  id: string;
  purchase_id: string | null;
  kind: ProductKind;
  product: string;
  title: string;
  user_id: string;
  type: 'help' | 'refund';
  topic: HelpTopic;
  body: string;
  amount: string;
  state: CaseState;
  waits: '' | 'buyer' | 'exec';
  outcome: CaseOutcome | null;
  answer: string;
  thread: CaseNote[];
  files: CaseFile[];
  created_at: Date;
  updated_at: Date;
  decided_at: Date | null;
  v: number;
};
type RefundInfo = {
  case_id: string;
  amount: string;
  state: 'approved' | 'done' | 'cancelled';
  approved_at: Date;
  done_at: Date | null;
};
const viewOf = (r: Row, refunds: RefundInfo[]): CaseView => {
  const back = refunds.find((x) => x.case_id === r.id);
  return {
    id: r.id,
    type: r.type,
    topic: r.topic,
    text: r.body,
    amount: Number(r.amount),
    state: r.state,
    waits: r.waits,
    ...(r.outcome ? { outcome: r.outcome } : {}),
    answer: r.answer,
    // ijrochiga berilgan savol va uning javobi — administrator bilan ijrochi orasida
    thread: r.thread.filter((t) => t.by === 'buyer' || (t.by === 'admin' && t.to !== 'exec')),
    files: r.files,
    at: ms(r.created_at),
    ...(r.decided_at ? { decidedAt: ms(r.decided_at) } : {}),
    ...(back
      ? {
          refund: {
            amount: Number(back.amount),
            state: back.state,
            at: ms(back.done_at || back.approved_at),
          },
        }
      : {}),
  };
};
const refundsOf = (ids: string[]) =>
  ids.length
    ? query<RefundInfo>(
        'select case_id, amount, state, approved_at, done_at from refunds where case_id = any($1)',
        [ids],
      )
    : Promise.resolve([]);

/* ---------- 🔎 mahsulot egasi va ijrochisi ---------- */
type Target = {
  kind: ProductKind;
  product: string;
  title: string;
  order?: Stored;
  purchase: Purchase | null;
  /** ijrochi yoki o'qituvchi */
  exec: string | null;
};
async function purchaseOf(kind: ProductKind, product: string, user: string) {
  const [r] = await query<Record<string, unknown>>(
    `select * from purchases where user_id = $1 and kind = $2 and product = $3 and state <> 'cancelled'
      order by (state in ('open', 'paid')) desc, created_at desc limit 1`,
    [user, kind, product],
  );
  return r ? purchaseRow(r) : null;
}
/** Faqat o'zining buyurtmasi yoki xaridi. */
async function myTarget(a: Actor, kind: ProductKind, product: string): Promise<Target> {
  const gone = new ApiError(404, 'Buyurtma topilmadi.');
  if (kind === 'service') {
    if (!product.startsWith(keyOf(a.id) + '/')) throw gone;
    const order = await siteGet<Stored>(orderPathOf(product));
    if (!order?.kind || order.uid !== a.id || isProduct(order.kind)) throw gone;
    const purchase = await purchaseOf(kind, product, a.id);
    return {
      kind,
      product,
      title: String(order.title || 'Buyurtma').slice(0, 200),
      order,
      purchase,
      exec: order.exec?.id || purchase?.payee_id || null,
    };
  }
  const purchase = await purchaseOf(kind, product, a.id);
  if (!purchase) throw gone;
  return { kind, product, title: purchase.title, purchase, exec: purchase.payee_id };
}
/** Qaytarish so'rash mumkinmi va qachongacha. Muddat — to'langan yoki ish topshirilgan kundan (kechrog'idan). */
async function refundStop(t: Target): Promise<Pick<HelpView, 'stop' | 'until'>> {
  const p = t.purchase;
  if (!p || netOf(p) <= 0) return { stop: 'unpaid' };
  const { refundDays } = await financeSettings();
  const from = Math.max(ms(p.paid_at), t.order?.deliveredAt || 0);
  const until = refundDays && from ? from + refundDays * DAY : undefined;
  const at = until ? { until } : {};
  if (until && until < Date.now()) return { stop: 'late', ...at };
  if (freeOf(p) <= 0) return { stop: 'none', ...at };
  return at;
}

/* ---------- 🙋 xaridor ---------- */
export async function helpView(a: Actor, kind: ProductKind, product: string): Promise<HelpView> {
  const t = await myTarget(a, kind, product);
  const rows = await query<Row>(
    `select * from order_cases where user_id = $1 and kind = $2 and product = $3
      order by (state <> 'closed') desc, created_at desc limit 20`,
    [a.id, kind, product],
  );
  const refunds = await refundsOf(rows.map((r) => r.id));
  const p = t.purchase;
  const open = rows.find((r) => r.state !== 'closed');
  return {
    kind,
    product,
    title: t.title,
    ...(p && p.received > 0
      ? {
          money: {
            no: p.no,
            received: p.received,
            returned: p.returned,
            held: p.held,
            asked: p.asked,
            free: Math.max(0, freeOf(p)),
          },
        }
      : {}),
    ...(await refundStop(t)),
    ...(open ? { open: viewOf(open, refunds) } : {}),
    past: rows.filter((r) => r.state === 'closed').map((r) => viewOf(r, refunds)),
  };
}
/** Buyurtma kartalaridagi qisqa belgi: har buyurtmaning oxirgi murojaati. */
export async function caseBriefs(a: Actor): Promise<Map<string, CaseBrief>> {
  const rows = await query<Row>(
    `select distinct on (product) * from order_cases where user_id = $1 and kind = 'service'
      order by product, (state <> 'closed') desc, created_at desc`,
    [a.id],
  );
  return new Map(
    rows.map((r) => [
      r.product,
      {
        id: r.id,
        type: r.type,
        state: r.state,
        waits: r.waits,
        ...(r.outcome ? { outcome: r.outcome } : {}),
        amount: Number(r.amount),
        at: ms(r.decided_at || r.updated_at),
      },
    ]),
  );
}

const words = (max: number) =>
  z
    .string()
    .trim()
    .min(3, 'Izohni yozing.')
    .max(max)
    .refine((v) => !hasCardNumber(v), 'To‘liq karta raqamini yozmang.');
export const openCaseInput = z
  .object({
    op: z.literal('open'),
    kind: z.enum(['course', 'service']),
    product: z.string().min(1).max(200),
    type: z.enum(['help', 'refund']),
    topic: z.enum(HELP_TOPICS),
    text: words(1500),
    /** bahsli summa (so'm): qaytarish so'rovida majburiy */
    sum: z.number().positive().max(SUM_MAX).optional(),
  })
  .strict();
export const replyCaseInput = z
  .object({ op: z.literal('reply'), id: z.string().max(60), text: words(1000) })
  .strict();
export const dropCaseInput = z.object({ op: z.literal('drop'), id: z.string().max(60) }).strict();
export type Upload = { name: string; body: Buffer };

/** 📎 Dalil: tur fayl baytlaridan aniqlanadi; yopiq omborga yoziladi. */
async function storeEvidence(a: Actor, list: Upload[]): Promise<CaseFile[]> {
  const out: CaseFile[] = [];
  try {
    for (const f of list) {
      const type = (() => {
        try {
          return inspectFile(f.body, CASE_BYTES).type;
        } catch (e) {
          if (e instanceof FileRejected) throw new ApiError(415, e.message, 'FILE_REJECTED');
          throw e;
        }
      })();
      if ((await antivirusScan(f.body)) === 'infected')
        throw new ApiError(415, 'Faylda zararli kod topildi.', 'FILE_REJECTED');
      const s = await fileStore().put({
        body: f.body,
        contentType: type,
        purpose: CASE_FILE,
        ownerId: a.id,
      });
      const name = f.name.replace(/[\u0000-\u001f\u007f"\\/]/g, '_').slice(-120) || 'fayl';
      out.push({ id: s.id, name, type, size: s.size });
    }
    return out;
  } catch (e) {
    await dropFiles(out);
    throw e;
  }
}
const dropFiles = (list: CaseFile[]) =>
  Promise.all(
    list.map((f) =>
      fileStore()
        .remove(f.id)
        .catch(() => {}),
    ),
  );
async function tellTeam(c: Db, id: string, type: 'help' | 'refund', title: string, mark: string) {
  const T = await notifyTexts();
  for (const to of await chiefIds(c))
    await notice(c, {
      key: `case:${id}:${mark}:${to}`,
      to,
      title: T(type === 'refund' ? 'case-team-refund.title' : 'case-team.title'),
      body: title,
      url: '/#ishlar/murojaat/' + id,
    });
}

/** Murojaat ochish. So'ralgan summa xarid qatorida band bo'ladi: ikki parallel so'rov ham to'langan puldan oshmaydi. */
export async function openCase(a: Actor, v: z.infer<typeof openCaseInput>, files: Upload[]) {
  check(files.length <= CASE_FILES, 400, `Ko‘pi bilan ${CASE_FILES} ta fayl.`);
  const t = await myTarget(a, v.kind, v.product);
  if (v.type === 'refund') {
    check(v.sum, 400, 'Qaytariladigan summani kiriting.');
    const { stop } = await refundStop(t);
    check(
      stop !== 'unpaid',
      409,
      'Bu buyurtma bo‘yicha pul olinmagan. Uni bekor qilishingiz yoki tuzatish so‘rashingiz mumkin.',
    );
    check(
      stop !== 'late',
      409,
      'Qaytarish so‘rash muddati tugagan. Administratorga murojaat qiling.',
    );
  }
  const id = newKey('k_');
  const saved = await storeEvidence(a, files);
  try {
    await transaction(async (c) => {
      const p = t.purchase ? await lockPurchase(c, t.purchase.id) : null;
      const amount = v.sum ? toTiyin(v.sum) : 0;
      const [busy] = await rowsOf(
        c,
        `select 1 from order_cases where user_id = $1 and kind = $2 and product = $3 and state <> 'closed'`,
        [a.id, v.kind, v.product],
      );
      check(!busy, 409, OPEN_TEXT);
      const free = p ? Math.max(0, freeOf(p)) : 0;
      check(
        amount <= free,
        409,
        free ? `Ko‘pi bilan ${sumText(free)} so‘rash mumkin.` : 'Qaytariladigan qoldiq yo‘q.',
      );
      await c.query(
        `insert into order_cases (id, purchase_id, kind, product, title, user_id, type, topic, body, amount, files)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          id,
          p?.id || null,
          v.kind,
          v.product,
          t.title,
          a.id,
          v.type,
          v.topic,
          v.text,
          amount,
          JSON.stringify(saved),
        ],
      );
      if (amount) await freeze(c, p!.id, amount);
      await decide(c, {
        by: a.id,
        action: 'case.opened',
        target: 'k:' + id,
        data: { type: v.type, amount },
      });
      await tellTeam(c, id, v.type, t.title, 'new');
    });
  } catch (e) {
    await dropFiles(saved);
    if (uniqueBroken(e, 'order_cases_open_key')) throw new ApiError(409, OPEN_TEXT);
    throw e;
  }
  pushLater();
  return helpView(a, v.kind, v.product);
}
/** Bahsli summa: + band qilish, − bo'shatish. */
const freeze = (c: Db, purchase: string, amount: number) =>
  c.query('update purchases set asked = asked + $2, updated_at = now(), v = v + 1 where id = $1', [
    purchase,
    amount,
  ]);

/** Xaridni, keyin murojaatni qulflash (hamma joyda bitta tartib). */
async function lockCase(c: Db, id: string): Promise<{ r: Row; p: Purchase | null }> {
  const [ref] = await rowsOf<{ purchase_id: string | null }>(
    c,
    'select purchase_id from order_cases where id = $1',
    [id],
  );
  if (!ref) throw new ApiError(404, 'Murojaat topilmadi.');
  const p = ref.purchase_id ? await lockPurchase(c, ref.purchase_id) : null;
  const [r] = await rowsOf<Row>(c, 'select * from order_cases where id = $1 for update', [id]);
  return { r, p };
}
const execOf = async (r: Pick<Row, 'kind' | 'product'>, p: Purchase | null) =>
  (r.kind === 'service' ? (await siteGet<Stored>(orderPathOf(r.product)))?.exec?.id : undefined) ||
  p?.payee_id ||
  null;
const say = (thread: CaseNote[], n: CaseNote) => JSON.stringify([...thread, n].slice(-60));

/** Savolga javob (xaridor yoki ijrochi) yoki xaridorning qo'shimchasi. */
export async function replyCase(a: Actor, v: z.infer<typeof replyCaseInput>, files: Upload[]) {
  const [head] = await query<Row>('select * from order_cases where id = $1', [v.id]);
  if (!head) throw new ApiError(404, 'Murojaat topilmadi.');
  const buyer = head.user_id === a.id;
  if (!buyer) await requireParty(a, head);
  check(!files.length || buyer, 400, 'Faylni buyurtma sahifasidan yuklang.');
  check(head.files.length + files.length <= CASE_FILES, 409, `Ko‘pi bilan ${CASE_FILES} ta fayl.`);
  const saved = await storeEvidence(a, files);
  try {
    await transaction(async (c) => {
      const { r } = await lockCase(c, v.id);
      check(r.state !== 'closed', 409, 'Bu murojaat yopilgan. Kerak bo‘lsa yangisini oching.');
      const side = buyer ? 'buyer' : 'exec';
      check(buyer || r.waits === 'exec', 409, 'Bu murojaatda sizdan javob kutilmayapti.');
      check(r.files.length + saved.length <= CASE_FILES, 409, `Ko‘pi bilan ${CASE_FILES} ta fayl.`);
      const answered = r.waits === side;
      await c.query(
        `update order_cases set thread = $2, files = $3, state = $4, waits = $5, updated_at = now(), v = v + 1
          where id = $1`,
        [
          r.id,
          say(r.thread, { by: side, text: v.text, at: Date.now() }),
          JSON.stringify([...r.files, ...saved]),
          answered ? 'open' : r.state,
          answered ? '' : r.waits,
        ],
      );
      await tellTeam(c, r.id, r.type, r.title, 'r' + (r.v + 1));
    });
  } catch (e) {
    await dropFiles(saved);
    throw e;
  }
  pushLater();
  return buyer ? helpView(a, head.kind, head.product) : { cases: await partyCases(a) };
}
/** Xaridor murojaatini qaytarib oldi: bahsli summa bo'shaydi. */
export async function dropCase(a: Actor, id: string) {
  const r = await transaction(async (c) => {
    const x = await lockCase(c, id);
    check(x.r.user_id === a.id, 404, 'Murojaat topilmadi.');
    check(x.r.state !== 'closed', 409, 'Bu murojaat yopilgan.');
    await close(c, x.r, x.p, a.id, 'withdrawn', '');
    await decide(c, { by: a.id, action: 'case.withdrawn', target: 'k:' + id });
    return x.r;
  });
  return helpView(a, r.kind, r.product);
}
async function close(
  c: Db,
  r: Row,
  p: Purchase | null,
  by: string,
  outcome: CaseOutcome,
  answer: string,
) {
  await c.query(
    `update order_cases set state = 'closed', waits = '', outcome = $2, answer = $3, decided_at = now(),
            decided_by = $4, updated_at = now(), v = v + 1 where id = $1`,
    [r.id, outcome, answer, by],
  );
  if (p && Number(r.amount)) await freeze(c, p.id, -Number(r.amount));
}

/* ---------- 🧑‍🔧 ijrochi yoki o'qituvchi ---------- */
async function requireParty(a: Actor, r: Row) {
  const gone = new ApiError(404, 'Murojaat topilmadi.');
  const p = r.purchase_id
    ? await query<{ payee_id: string | null }>('select payee_id from purchases where id = $1', [
        r.purchase_id,
      ])
    : [];
  const exec = await execOf(r, (p[0] as unknown as Purchase) || null);
  if (exec !== a.id) throw gone;
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  check(a.role === 'teacher' || (await hasDuty(a, 'executor')), 403, 'Bu bo‘limga ruxsat yo‘q.');
}
/** O'z ishlariga oid murojaatlar: savol, qaror va keyingi qadam. Xaridorning ismi, matni va dalillari yo'q. */
export async function partyCases(a: Actor): Promise<PartyCase[]> {
  if (!careOn() || !mfaReady(a)) return [];
  const rows = await query<Row & { payee: string | null }>(
    `select k.*, coalesce(
              (select d.data #>> array['serviceOrders', split_part(k.product, '/', 1),
                                       split_part(k.product, '/', 2), 'exec', 'id']
                 from documents d where d.collection = 'site' and d.id = 'root' and k.kind = 'service'),
              p.payee_id) payee
       from order_cases k left join purchases p on p.id = k.purchase_id
      where k.state <> 'closed' or k.decided_at > now() - interval '60 days'
      order by (k.waits = 'exec') desc, k.updated_at desc limit 500`,
  );
  return rows
    .filter((r) => r.payee === a.id && r.outcome !== 'withdrawn')
    .slice(0, 50)
    .map((r) => ({
      id: r.id,
      kind: r.kind,
      product: r.product,
      title: r.title,
      type: r.type,
      topic: r.topic,
      state: r.state,
      waits: r.waits,
      ...(r.outcome ? { outcome: r.outcome } : {}),
      answer: r.answer,
      amount: Number(r.amount),
      thread: r.thread.filter((t) => t.by === 'exec' || t.to === 'exec'),
      at: ms(r.created_at),
      ...(r.decided_at ? { decidedAt: ms(r.decided_at) } : {}),
    }));
}

/* ---------- 🛡 administrator ---------- */
function requireReviewer(a: Actor) {
  check(a.role === 'admin', 403, 'Bu bo‘limga ruxsat yo‘q.');
  if (!mfaReady(a)) throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
}
type AdminRow = Row & { buyer: string; payee: string | null };
const rowOf = (r: AdminRow): CaseRow => ({
  id: r.id,
  v: r.v,
  kind: r.kind,
  product: r.product,
  title: r.title,
  buyer: r.buyer,
  payee: r.payee || '',
  type: r.type,
  topic: r.topic,
  amount: Number(r.amount),
  state: r.state,
  waits: r.waits,
  ...(r.outcome ? { outcome: r.outcome } : {}),
  at: ms(r.created_at),
  upd: ms(r.updated_at),
});
const SELECT = `select k.*, u.display_name buyer, t.display_name payee from order_cases k
  join users u on u.id = k.user_id left join purchases p on p.id = k.purchase_id
  left join users t on t.id = p.payee_id`;
/** Navbat: ochiqlari (eskisi yuqorida) yoki oxirgi qarorlar. */
export async function casesDesk(a: Actor, closed = false): Promise<CaseRow[]> {
  requireReviewer(a);
  return (
    await query<AdminRow>(
      closed
        ? `${SELECT} where k.state = 'closed' order by k.decided_at desc limit 100`
        : `${SELECT} where k.state <> 'closed' order by (k.state = 'open') desc, k.updated_at limit 300`,
    )
  ).map(rowOf);
}
export type CaseDetail = CaseRow & {
  text: string;
  thread: CaseNote[];
  files: CaseFile[];
  answer: string;
  /** shu buyurtmaning shartlari, versiyalari va yozishmasi (faqat xizmatda) */
  order?: {
    stage: string;
    text: string;
    total?: number;
    agreedAt?: number;
    ready?: string;
    fixes?: number;
    fixUsed?: number;
    deliveredAt?: number;
    exec?: string;
    works: WorkVersion[];
    msgs: { from: string; text: string; at: number }[];
  };
  money?: {
    no: string;
    amount: number;
    received: number;
    returned: number;
    held: number;
    /** shu murojaat bo'yicha qaytarish mumkin bo'lgan eng katta summa */
    max: number;
    state: Purchase['state'];
    access: boolean;
  };
  /** qaytarishni ma'qullash moliyaviy vakolat talab qiladi */
  finance: boolean;
  /** o'z ishi: qaror chiqara olmaydi */
  own: boolean;
  history: { at: number; by: string; action: string; reason: string }[];
  /** shu buyurtma bo'yicha oldingi murojaatlar */
  before: { id: string; type: string; outcome: string; at: number }[];
};
/** Bitta murojaat: faqat shu buyurtma ma'lumoti. Kim qachon ko'rgani tarixga yoziladi (soatiga bir marta). */
export async function caseOne(a: Actor, id: string): Promise<CaseDetail> {
  requireReviewer(a);
  const [r] = await query<AdminRow>(`${SELECT} where k.id = $1`, [id]);
  if (!r) throw new ApiError(404, 'Murojaat topilmadi.');
  await query(
    `insert into decision_log (actor_id, action, target)
     select $1, 'case.viewed', $2 where not exists (select 1 from decision_log
       where target = $2 and actor_id = $1 and action = 'case.viewed' and at > now() - interval '1 hour')`,
    [a.id, 'k:' + id],
  );
  const [order, money, history, before, finance] = await Promise.all([
    r.kind === 'service' ? siteGet<Stored>(orderPathOf(r.product)) : null,
    r.purchase_id
      ? query<Record<string, unknown>>('select * from purchases where id = $1', [r.purchase_id])
      : Promise.resolve([]),
    query<{ at: Date; by_name: string | null; action: string; reason: string }>(
      `select d.at, u.display_name by_name, d.action, d.reason from decision_log d
         left join users u on u.id = d.actor_id where d.target = $1 order by d.id desc limit 60`,
      ['k:' + id],
    ),
    query<{ id: string; type: string; outcome: string; decided_at: Date }>(
      `select id, type, outcome, decided_at from order_cases
        where kind = $1 and product = $2 and user_id = $3 and id <> $4 and state = 'closed'
        order by decided_at desc limit 10`,
      [r.kind, r.product, r.user_id, id],
    ),
    financeRight(a),
  ]);
  const p = money[0] ? purchaseRow(money[0]) : null;
  const exec = order?.exec?.id || p?.payee_id || null;
  return {
    ...rowOf(r),
    ...(order?.exec ? { payee: order.exec.name } : {}),
    text: r.body,
    thread: r.thread,
    files: r.files,
    answer: r.answer,
    ...(order?.kind
      ? {
          order: {
            stage: orderStatus(order) === 'review' ? 'review' : order.stage || order.status,
            text: String(order.text || '').slice(0, 2000),
            ...(order.total ? { total: toTiyin(order.total) } : {}),
            ...(order.agreedAt ? { agreedAt: order.agreedAt } : {}),
            ...(order.ready ? { ready: order.ready } : {}),
            ...(order.fixes !== undefined ? { fixes: order.fixes } : {}),
            ...(order.fixUsed ? { fixUsed: order.fixUsed } : {}),
            ...(order.deliveredAt ? { deliveredAt: order.deliveredAt } : {}),
            ...(order.exec ? { exec: order.exec.name } : {}),
            works: worksFor(order),
            msgs: Object.values(order.msgs || {})
              .sort((x, y) => x.at - y.at)
              .slice(-60)
              .map((m) => ({ from: m.from, text: m.text, at: m.at })),
          },
        }
      : {}),
    ...(p && p.received > 0
      ? {
          money: {
            no: p.no,
            amount: p.amount,
            received: p.received,
            returned: p.returned,
            held: p.held,
            max: freeOf(p) + (r.state === 'closed' ? 0 : Number(r.amount)),
            state: p.state,
            access: p.access,
          },
        }
      : {}),
    finance,
    own: r.user_id === a.id || exec === a.id,
    history: history.map((h) => ({
      at: ms(h.at),
      by: h.by_name || '',
      action: h.action,
      reason: h.reason,
    })),
    before: before.map((b) => ({
      id: b.id,
      type: b.type,
      outcome: b.outcome,
      at: ms(b.decided_at),
    })),
  };
}
/** Qarordan oldin: shuncha qaytarilsa kimning ulushidan qancha ayriladi va kirish huquqiga nima bo'ladi. */
export async function casePreview(a: Actor, id: string, sum: number) {
  requireReviewer(a);
  const [r] = await query<Row>('select * from order_cases where id = $1', [id]);
  const [x] = r?.purchase_id
    ? await query<Record<string, unknown>>('select * from purchases where id = $1', [r.purchase_id])
    : [];
  if (!x) throw new ApiError(404, 'Bu buyurtma bo‘yicha pul olinmagan.');
  const p = purchaseRow(x);
  const own = r.state === 'closed' ? 0 : Number(r.amount);
  return previewOf({ ...p, asked: p.asked - own }, toTiyin(sum));
}
const head = { id: z.string().max(60), v: z.number().int().min(0) };
export const decideInput = z.discriminatedUnion('act', [
  z
    .object({
      op: z.literal('decide'),
      act: z.literal('ask'),
      ...head,
      to: z.enum(['buyer', 'exec']),
      text: words(500),
    })
    .strict(),
  z
    .object({ op: z.literal('decide'), act: z.literal('revise'), ...head, text: words(500) })
    .strict(),
  z
    .object({
      op: z.literal('decide'),
      act: z.literal('refund'),
      ...head,
      sum: z.number().positive().max(SUM_MAX),
      /** to'liq qaytarilsa ham kirish huquqi qolsinmi */
      keep: z.boolean(),
      text: words(300),
    })
    .strict(),
  z
    .object({ op: z.literal('decide'), act: z.literal('answer'), ...head, text: words(500) })
    .strict(),
  z
    .object({ op: z.literal('decide'), act: z.literal('reject'), ...head, text: words(500) })
    .strict(),
]);
type Decide = z.infer<typeof decideInput>;
const OUTCOME = {
  revise: 'revise',
  refund: 'refund',
  answer: 'answer',
  reject: 'rejected',
} as const;

export async function decideCase(a: Actor, v: Decide): Promise<CaseDetail> {
  requireReviewer(a);
  if (v.act === 'refund') await requireFinance(a);
  const info = v.act === 'revise' ? await orderInfo() : undefined;
  const now = Date.now();
  await transaction(async (c) => {
    const { r, p } = await lockCase(c, v.id);
    check(r.state !== 'closed', 409, 'Bu murojaat bo‘yicha qaror chiqarilgan.');
    if (r.v !== v.v) throw new ApiError(409, staleMessage, 'STALE');
    const exec = await execOf(r, p);
    check(
      r.user_id !== a.id && exec !== a.id,
      403,
      'Bu murojaat o‘z ishingizga tegishli. Qarorni boshqa administrator chiqaradi.',
    );
    const T = await notifyTexts();
    const buyerUrl =
      r.kind === 'service'
        ? '/#services/mine/' + r.product.split('/')[1]
        : '/#xaridlar/' + r.purchase_id;
    const execUrl =
      r.kind === 'service' ? '/#ishlar/buyurtma/' + r.product : '/#daromad/murojaatlar';
    if (v.act === 'ask') {
      check(v.to === 'buyer' || exec, 409, 'Bu buyurtmaga ijrochi biriktirilmagan.');
      await c.query(
        `update order_cases set state = 'question', waits = $2, thread = $3, updated_at = now(), v = v + 1
          where id = $1`,
        [r.id, v.to, say(r.thread, { by: 'admin', to: v.to, text: v.text, at: now })],
      );
      await decide(c, { by: a.id, action: 'case.asked', target: 'k:' + r.id, data: { to: v.to } });
      await notice(c, {
        key: `case:${r.id}:q${r.v}`,
        to: v.to === 'buyer' ? r.user_id : exec!,
        title: T(v.to === 'buyer' ? 'case-ask.title' : 'case-ask-exec.title'),
        body: T('case-ask.text', { title: r.title }),
        url: v.to === 'buyer' ? buyerUrl : execUrl,
      });
      return;
    }
    await close(c, r, p, a.id, OUTCOME[v.act], v.text);
    let refund = '';
    if (v.act === 'revise') await reopen(c, r, p, v.text, info!, now);
    if (v.act === 'refund') {
      check(p, 409, 'Bu buyurtma bo‘yicha pul olinmagan.');
      refund = await approveRefund(c, a.id, await lockPurchase(c, p!.id), {
        amount: toTiyin(v.sum),
        reason: v.text,
        keep: v.keep,
        caseId: r.id,
        quiet: true,
      });
    }
    await decide(c, {
      by: a.id,
      action: 'case.' + OUTCOME[v.act],
      target: 'k:' + r.id,
      reason: v.text,
      data: { ...(refund ? { refund, amount: toTiyin((v as { sum: number }).sum) } : {}) },
    });
    // ikkala tomon ham qaror va keyingi qadamni ko'radi
    const sides: [string, string][] = [[r.user_id, buyerUrl]];
    if (exec) sides.push([exec, execUrl]);
    for (const [to, url] of sides)
      await notice(c, {
        key: `case:${r.id}:done:${to}`,
        to,
        title: T(`case-${OUTCOME[v.act]}.title`),
        body: T('case-done.text', { title: r.title }),
        url,
      });
  });
  pushLater();
  return caseOne(a, v.id);
}
/** 🔁 Tuzatishga yuborish: buyurtma ishga qaytadi, yangi muddat qo'yiladi; bepul tuzatish hisobidan ketmaydi. */
async function reopen(
  c: Db,
  r: Row,
  p: Purchase | null,
  text: string,
  info: { workdays: number[]; fixDays: number },
  now: number,
) {
  check(r.kind === 'service', 409, 'Kursni tuzatishga yuborib bo‘lmaydi. Javob yozing.');
  await pgSiteEditOn<Stored>(c as never, orderPathOf(r.product), (s) => {
    check(s?.kind, 404, 'Buyurtma topilmadi.');
    check(
      ['review', 'done', 'work'].includes(orderStatus(s!)),
      409,
      'Buyurtma bekor qilingan — tuzatishga yuborib bo‘lmaydi.',
    );
    check(s!.exec || s!.deliveredAt, 409, 'Ish hali topshirilmagan.');
    const { doneAt: _, fixAsk: __, ...rest } = s!;
    const id = 'm' + now.toString(36) + r.id.slice(-6);
    return fixDue(
      {
        ...rest,
        status: 'work',
        stage: 'work',
        marks: [...(s!.marks || []), { n: 0, text, at: now }].slice(-30),
        msgs: { ...s!.msgs, [id]: { from: 'team', text: '🔁 Tuzatish kerak: ' + text, at: now } },
        upd: now,
      },
      info,
      now,
    );
  });
  if (p) await syncOrder(c, await lockPurchase(c, p.id));
}

/* ---------- 📎 dalil fayli ---------- */
export async function openEvidence(a: Actor, id: string, file: string) {
  const gone = new ApiError(404, 'Fayl topilmadi.');
  const [r] = await query<Row>('select * from order_cases where id = $1', [id]);
  const f = r?.files.find((x) => x.id === file);
  if (!f || (r.user_id !== a.id && a.role !== 'admin')) throw gone;
  if (r.user_id !== a.id) requireReviewer(a);
  const s = await fileStore().get(file);
  if (!s || s.meta.purpose !== CASE_FILE) throw gone;
  return { body: s.body, name: f.name, type: f.type };
}

/* ---------- ✅ «Bugungi ishlar» ---------- */
export async function caseWork(a: Actor, now: number) {
  if (a.role !== 'admin' || !mfaReady(a)) return [];
  return (await casesDesk(a)).map((k) => ({
    key: 'k:' + k.id,
    section: 'disputes' as const,
    title: `${k.type === 'refund' ? 'Pul qaytarish so‘rovi' : 'Murojaat'}: ${k.title}`.slice(
      0,
      160,
    ),
    detail: `${k.buyer}${k.amount ? ' · ' + sumText(k.amount) : ''}`,
    at: k.upd,
    status:
      k.waits === 'buyer'
        ? 'Xaridor javobini kutmoqda'
        : k.waits === 'exec'
          ? 'Ijrochi javobini kutmoqda'
          : 'Qaror kutmoqda',
    next: k.state === 'open' ? ('reply' as const) : ('check' as const),
    href: '#ishlar/murojaat/' + k.id,
    assignable: true,
    ...(k.state === 'open' && now - k.upd > DAY
      ? { urgent: `${Math.floor((now - k.upd) / DAY)} kundan beri javob kutmoqda` }
      : {}),
  }));
}
