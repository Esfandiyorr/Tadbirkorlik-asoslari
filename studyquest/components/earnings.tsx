'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Banknote,
  CalendarClock,
  CloudOff,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { BackToCabinet } from './cabinet-back';
import { PartyCases, usePartyCases } from './care/party-cases';
import { Reconfirm, sumInput, sumStart, sumValue } from './admin/finance/common';
import { StageBadge, orderKind } from './order-stage';
import { useL } from './courses/parts';
import { bpsText, money, toTiyin } from '@/lib/commerce/money';
import { stamp } from '@/lib/commerce/time';
import { daysLeft } from '@/lib/home-facts';
import { dayText } from '@/lib/points';
import { responseError, type RequestError } from '@/lib/outcome';
import type { EarnRow, EarningsView, PartyCase, PayoutRow } from '@/lib/commerce/types';
import type { WorkOrder, WorkView } from '@/lib/services';

/* 💸 16-6, 16.1-3: ijrochi kabineti va o'qituvchining savdosi — #daromad/<bo'lim>. Faqat o'zining ishlari va ulushi:
   server begona yozuvni bermaydi. Raqamlar tasdiqlangan tushumdan hisoblanadi, sahifa hech narsani qo'shib yubormaydi. */
const TABS = [
  'bugun',
  'yangi',
  'bajarilgan',
  'savdo',
  'daromad',
  'komissiya',
  'yechish',
  'sharhlar',
  'murojaatlar',
] as const;
type Tab = (typeof TABS)[number];

function useLoad<T>(url: string, on: boolean) {
  const { request } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const load = useCallback(async () => {
    if (!on) return;
    try {
      const r = await request(url);
      if (!r.ok) throw await responseError(r);
      setData((await r.json()) as T);
      setError(null);
    } catch (e) {
      setError(e as RequestError);
    }
  }, [request, url, on]);
  useEffect(() => void load(), [load]);
  return { data, setData, error, load };
}
export function EarningsPage({ tab: raw = '' }: { tab?: string }) {
  const { data } = useApp();
  const L = useL();
  const executor = !!data?.user?.duties?.includes('executor');
  const orders = executor && !!data?.enabledModules?.includes('services');
  const care = !!data?.enabledModules?.includes('order-care');
  const money = useLoad<EarningsView>('/api/earnings', true);
  const work = useLoad<WorkView>('/api/services?work=1', orders);
  const v = money.data;
  const teacher = v?.roles.includes('teacher');
  const names: Record<Tab, string> = {
    bugun: L('Bugungi vazifalar', 'Today’s tasks', 'Задачи на сегодня', 'income.todays-tasks.text'),
    yangi: L('Yangi buyurtmalar', 'New orders', 'Новые заказы', 'income.new-orders.text'),
    bajarilgan: L(
      'Bajarilgan ishlar',
      'Finished work',
      'Выполненные работы',
      'income.finished-work.text',
    ),
    savdo: L('Savdo', 'Sales', 'Продажи', 'income.sales.text'),
    daromad: L('Daromadim', 'My income', 'Мой доход', 'income.my-income.text'),
    komissiya: L('Komissiyalar', 'Commissions', 'Комиссии', 'income.commissions.text'),
    yechish: L('Pul yechish', 'Withdraw', 'Вывод денег', 'income.withdraw.text'),
    sharhlar: L('Sharhlar', 'Reviews', 'Отзывы', 'income.reviews.text'),
    murojaatlar: L('Murojaatlar', 'Requests', 'Обращения', 'income.requests.text'),
  };
  const shown = TABS.filter((t) =>
    t === 'bugun' || t === 'yangi' || t === 'bajarilgan'
      ? orders
      : t === 'savdo' || t === 'sharhlar'
        ? teacher
        : t === 'murojaatlar'
          ? care
          : true,
  );
  const tab: Tab = shown.includes(raw as Tab)
    ? (raw as Tab)
    : orders
      ? 'bugun'
      : teacher
        ? 'savdo'
        : 'daromad';
  const order = tab === 'bugun' || tab === 'yangi' || tab === 'bajarilgan';
  const src = order ? work : money;
  return (
    <div className="er">
      {data?.cabinet && <BackToCabinet />}
      <h1>
        {orders
          ? L('Ish va daromad', 'Work and income', 'Работа и доход', 'income.work-income.title')
          : L(
              'Savdo va daromad',
              'Sales and income',
              'Продажи и доход',
              'income.sales-income.title',
            )}
      </h1>
      <nav
        className="er-tabs"
        aria-label={L('Bo‘limlar', 'Sections', 'Разделы', 'income.sections.aria')}
      >
        {shown.map((t) => (
          <a
            key={t}
            href={'#daromad/' + t}
            className={t === tab ? 'on' : ''}
            aria-current={t === tab ? 'page' : undefined}
          >
            {names[t]}
          </a>
        ))}
      </nav>
      {tab === 'murojaatlar' ? (
        <Cases />
      ) : !src.data ? (
        src.error ? (
          <Trouble error={src.error} retry={() => void src.load()} />
        ) : (
          <p className="muted">
            {L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'income.loading.text')}
          </p>
        )
      ) : order ? (
        <Orders
          list={work.data!.orders}
          tab={tab as 'bugun' | 'yangi' | 'bajarilgan'}
          care={care}
        />
      ) : tab === 'savdo' ? (
        <Sales v={v!} />
      ) : tab === 'sharhlar' ? (
        <Reviews v={v!} />
      ) : tab === 'komissiya' ? (
        <Commissions rows={v!.rows} />
      ) : tab === 'yechish' ? (
        <Withdraw v={v!} onView={money.setData} />
      ) : (
        <Income v={v!} />
      )}
    </div>
  );
}
function Trouble({ error, retry }: { error: RequestError; retry: () => void }) {
  const L = useL();
  const mfa = error.code === 'MFA_REQUIRED';
  return (
    <div className="ad-fail" role="alert">
      <CloudOff size={20} aria-hidden="true" />
      <span>
        <b>
          {mfa
            ? L(
                'Avval ikki bosqichli kirishni yoqing',
                'Turn on two-step sign-in first',
                'Сначала включите двухэтапный вход',
                'income.turn-on-two-step.text',
              )
            : L(
                'Ma’lumot olinmadi',
                'Could not load',
                'Не удалось загрузить',
                'income.could-not-load.text',
              )}
        </b>
        <small>
          {mfa
            ? L(
                'Pul bilan bog‘liq bo‘lim faqat qo‘shimcha himoya bilan ochiladi.',
                'The money section opens only with extra protection.',
                'Раздел с деньгами открывается только с дополнительной защитой.',
                'income.money-section-opens-only.text',
              )
            : error.message}
        </small>
      </span>
      {mfa ? (
        <Button asChild size="sm">
          <a href="#profile/sozlamalar">
            {L(
              'Sozlamalarni ochish',
              'Open settings',
              'Открыть настройки',
              'income.open-settings.label',
            )}
          </a>
        </Button>
      ) : (
        <Button size="sm" variant="outline" onClick={retry}>
          <RotateCcw size={15} aria-hidden="true" />
          {L('Qayta urinish', 'Try again', 'Повторить', 'income.try-again.button')}
        </Button>
      )}
    </div>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return <p className="er-empty">{children}</p>;
}

/* ---------- 🧑‍🔧 buyurtmalar ---------- */
const dueOf = (o: WorkOrder) => o.ready || o.due || '';
/** Eng yaqin muddat birinchi; muddati yo'qlari oxirida, ular ichida yangisi oldin. */
const byDue = (a: WorkOrder, b: WorkOrder) =>
  (dueOf(a) || '9999').localeCompare(dueOf(b) || '9999') || b.upd - a.upd;

function Orders({
  list,
  tab,
  care,
}: {
  list: WorkOrder[];
  tab: 'bugun' | 'yangi' | 'bajarilgan';
  care: boolean;
}) {
  const L = useL();
  const { lang } = useApp();
  const { cases } = usePartyCases();
  const asked = new Set(
    (care && cases ? cases : []).filter((c) => c.waits === 'exec').map((c) => c.product),
  );
  const at = (o: WorkOrder): typeof tab =>
    asked.has(o.uk + '/' + o.id) || o.stage === 'work'
      ? 'bugun'
      : ['new', 'seen', 'accepted'].includes(o.stage)
        ? 'yangi'
        : 'bajarilgan';
  const rows = list.filter((o) => at(o) === tab);
  if (tab === 'bajarilgan') rows.sort((a, b) => b.upd - a.upd);
  else
    rows.sort(
      (a, b) =>
        Number(asked.has(b.uk + '/' + b.id)) - Number(asked.has(a.uk + '/' + a.id)) || byDue(a, b),
    );
  /** Keyingi bitta amal. */
  const next = (o: WorkOrder) => {
    const last = o.msgs.at(-1);
    if (asked.has(o.uk + '/' + o.id))
      return L(
        'Administrator savoliga javob bering',
        'Answer the administrator’s question',
        'Ответьте на вопрос администратора',
        'income.answer-administrators-question.text',
      );
    if (o.move?.by === 'user')
      return L(
        'Yangi muddatga javob bering',
        'Reply about the new deadline',
        'Ответьте о новом сроке',
        'income.reply-about-new-deadline.text',
      );
    if (o.stage === 'new' || o.stage === 'seen')
      return L(
        'Administrator qabul qilgach boshlaysiz',
        'You start once the administrator accepts it',
        'Начнёте после подтверждения администратора',
        'income.start-once-administrator-accepts.text',
      );
    if (o.stage === 'accepted')
      return L('Ishni boshlang', 'Start the work', 'Начните работу', 'income.start-work.text');
    if (o.stage === 'check')
      return L(
        'Administrator tekshiryapti',
        'Being checked',
        'Проверяет администратор',
        'income.being-checked.text',
      );
    if (o.stage === 'review')
      return L(
        'Mijoz ko‘rib chiqyapti',
        'The client is reviewing it',
        'Клиент смотрит работу',
        'income.client-reviewing-it.text',
      );
    if (o.stage === 'done')
      return L('Yakunlangan', 'Completed', 'Завершено', 'income.completed.text');
    if (last?.from === 'user')
      return L(
        'Mijozga javob yozing',
        'Reply to the client',
        'Ответьте клиенту',
        'income.reply-client.text',
      );
    if (o.works?.length)
      return L(
        'Tuzatib, yangi versiyani yuboring',
        'Make the changes and send a new version',
        'Внесите правки и отправьте новую версию',
        'income.make-changes-send-new.text',
      );
    return L(
      'Ishni tugatib, ko‘rib chiqishga yuboring',
      'Finish the work and send it for review',
      'Закончите работу и отправьте на проверку',
      'income.finish-work-send-it.text',
    );
  };
  const due = (o: WorkOrder) => {
    const d = dueOf(o);
    if (!d)
      return L('Muddat belgilanmagan', 'No deadline', 'Срок не указан', 'income.no-deadline.text');
    const n = daysLeft(d, Date.now());
    const day = dayText(d, lang);
    if (n === undefined || tab === 'bajarilgan') return day;
    return (
      day +
      ' · ' +
      (n < 0
        ? L('{n} kun kechikdi', '{n} days late', 'опоздание {n} дн.', 'income.days-late.text', {
            n: -n,
          })
        : n === 0
          ? L('bugun', 'today', 'сегодня', 'income.today.text')
          : L('{n} kun qoldi', '{n} days left', 'осталось {n} дн.', 'income.days-left.text', { n }))
    );
  };
  if (!rows.length)
    return (
      <Empty>
        {tab === 'bugun'
          ? L(
              'Bajarilayotgan ish yo‘q. Yangi buyurtma biriktirilsa, bildirishnoma keladi.',
              'No work in progress. You will be notified about new orders.',
              'Нет работ в процессе. О новом заказе придёт уведомление.',
              'income.no-work-in-progress.text',
            )
          : tab === 'yangi'
            ? L(
                'Yangi buyurtma yo‘q.',
                'No new orders.',
                'Новых заказов нет.',
                'income.no-new-orders.text',
              )
            : L(
                'Oxirgi 30 kunda bajarilgan ish yo‘q.',
                'No finished work in the last 30 days.',
                'За последние 30 дней выполненных работ нет.',
                'income.no-finished-work-in.text',
              )}
      </Empty>
    );
  return (
    <ul className="er-jobs">
      {rows.map((o, i) => {
        const first = i === 0 && tab !== 'bajarilgan';
        const n = daysLeft(dueOf(o), Date.now());
        return (
          <li key={o.uk + o.id} className={'panel' + (first ? ' is-first' : '')}>
            <header>
              <span>
                <small>
                  {orderKind(lang, o)} · {o.name}
                </small>
                <b>{o.title}</b>
              </span>
              <StageBadge stage={o.stage} />
            </header>
            {!!(dueOf(o) || tab !== 'bajarilgan') && !['check', 'review'].includes(o.stage) && (
              <p
                className={
                  'er-due' + (n !== undefined && n < 0 && tab !== 'bajarilgan' ? ' is-late' : '')
                }
              >
                <CalendarClock size={16} aria-hidden="true" /> {due(o)}
              </p>
            )}
            <p className="er-next">
              <ArrowRight size={16} aria-hidden="true" /> {next(o)}
            </p>
            <div className="ad-actions">
              {asked.has(o.uk + '/' + o.id) && (
                <Button asChild variant={first ? 'default' : 'outline'}>
                  <a href="#daromad/murojaatlar">
                    {L('Javob berish', 'Answer', 'Ответить', 'income.answer.label')}
                  </a>
                </Button>
              )}
              <Button
                asChild
                variant={first && !asked.has(o.uk + '/' + o.id) ? 'default' : 'outline'}
              >
                <a href={'#ishlar/buyurtma/' + o.uk + '/' + o.id}>
                  <MessageCircle size={16} aria-hidden="true" />
                  {L(
                    'Buyurtma va suhbat',
                    'Order and chat',
                    'Заказ и переписка',
                    'income.order-chat.label',
                  )}
                </a>
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
function Cases() {
  const L = useL();
  const { cases, setCases, error, load } = usePartyCases();
  if (!cases)
    return error ? (
      <Trouble error={new Error(error) as RequestError} retry={() => void load()} />
    ) : (
      <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'income.loading-2.text')}</p>
    );
  return cases.length ? (
    <PartyCases cases={cases as PartyCase[]} onCases={setCases} link />
  ) : (
    <Empty>
      {L(
        'Ishlaringiz bo‘yicha murojaat yo‘q.',
        'There are no requests about your work.',
        'По вашим работам обращений нет.',
        'income.there-no-requests-about.text',
      )}
    </Empty>
  );
}

/* ---------- 💰 daromad ---------- */
function Sums({ v }: { v: EarningsView }) {
  const { lang } = useApp();
  const L = useL();
  const s = v.sums;
  const list: [string, number, string][] = [
    [
      L('Kutilayotgan', 'Pending', 'Ожидается', 'income.pending.text'),
      s.pending,
      L(
        'ish yoki kutish kuni tugagach',
        'after the work or waiting time ends',
        'после завершения работы или срока ожидания',
        'income.after-work-waiting-time.text',
      ),
    ],
    [
      L('Nizoda', 'In dispute', 'В споре', 'income.in-dispute.text'),
      s.dispute,
      L(
        'qarorgacha ushlab turiladi',
        'held until a decision',
        'удерживается до решения',
        'income.held-until-decision.text',
      ),
    ],
    [
      L('Yechish mumkin', 'Available', 'Можно вывести', 'income.available.text'),
      s.free,
      L(
        'hozir so‘rasangiz bo‘ladi',
        'you can ask for it now',
        'можно запросить сейчас',
        'income.can-ask-for-it.text',
      ),
    ],
    [
      L('Band qilingan', 'Reserved', 'В обработке', 'income.reserved.text'),
      s.asked,
      L(
        'yechish so‘rovi ko‘rib chiqilmoqda',
        'withdrawal under review',
        'запрос на вывод рассматривается',
        'income.withdrawal-under-review.text',
      ),
    ],
    [
      L('To‘langan', 'Paid out', 'Выплачено', 'income.paid-out.text'),
      s.paid,
      L('sizga o‘tkazilgan', 'sent to you', 'переведено вам', 'income.sent.text'),
    ],
  ];
  return (
    <>
      <dl className="er-sums">
        {list.map(([name, n, hint], i) => (
          <div key={name} className={i === 2 ? 'is-main' : ''}>
            <dt>{name}</dt>
            <dd>{money(n, lang)}</dd>
            <small>{hint}</small>
          </div>
        ))}
      </dl>
      {s.over > 0 && (
        <p className="pw-warn" role="status">
          {L(
            'Ulush yechilgandan keyin {sum} qaytarilgan. U keyingi ulushingizdan hisobga olinadi — pul so‘ralmaydi.',
            '{sum} was refunded after you withdrew your share. It will be offset against your next share; you do not need to pay.',
            'После вывода доли возвращено {sum}. Сумма будет учтена в следующей доле — платить не нужно.',
            'income.was-refunded-after-withdrew.text',
            { sum: money(s.over, lang) },
          )}
        </p>
      )}
    </>
  );
}
function useWhy() {
  const L = useL();
  return (r: EarnRow) =>
    r.dispute > 0
      ? L(
          'Nizoda ushlab turilgan qismi bor',
          'Part is held in a dispute',
          'Часть удержана из-за спора',
          'income.part-held-in-dispute.text',
        )
      : r.refunding > 0
        ? L(
            'Bir qismi qaytarilmoqda',
            'Part is being refunded',
            'Часть возвращается',
            'income.part-being-refunded.text',
          )
        : r.state === 'refunded'
          ? L('Pul qaytarilgan', 'Refunded', 'Деньги возвращены', 'income.refunded.text')
          : r.ready
            ? L('Yechish mumkin', 'Available', 'Можно вывести', 'income.available-2.text')
            : r.why === 'work'
              ? L(
                  'Ish yakunlangach hisoblanadi',
                  'Counts when the work is completed',
                  'Учтётся после завершения работы',
                  'income.counts-when-work-completed.text',
                )
              : r.why === 'wait' && r.from
                ? L(
                    '{date} dan yechish mumkin',
                    'Available from {date}',
                    'Можно вывести с {date}',
                    'income.available-from.text',
                    {
                      date: stamp(r.from),
                    },
                  )
                : r.received
                  ? L(
                      'Kutish muddati hali belgilanmagan',
                      'The waiting period is not set yet',
                      'Срок ожидания ещё не задан',
                      'income.waiting-period-not-set.text',
                    )
                  : L(
                      'To‘lov kutilmoqda',
                      'Awaiting payment',
                      'Ожидает оплаты',
                      'income.awaiting-payment.text',
                    );
}
function Income({ v }: { v: EarningsView }) {
  const { lang } = useApp();
  const L = useL();
  const why = useWhy();
  const rows = v.rows.filter((r) => r.received > 0);
  return (
    <>
      <Sums v={v} />
      {!!v.sums.free && (
        <div className="ad-actions">
          <Button asChild>
            <a href="#daromad/yechish">
              <Banknote size={17} aria-hidden="true" />
              {L('Pul yechish', 'Withdraw', 'Вывести деньги', 'income.withdraw.label')}
            </a>
          </Button>
        </div>
      )}
      <h2>{L('Ishlar bo‘yicha', 'By job', 'По работам', 'income.by-job.title')}</h2>
      {rows.length ? (
        <ul className="fn-rows">
          {rows.map((r) => (
            <li key={r.no}>
              <div className="er-row">
                <span className="fn-row-main">
                  <b>{r.title}</b>
                  <small>
                    {r.no} · {stamp(r.paidAt || r.at)}
                  </small>
                </span>
                <span className="fn-row-side">
                  <b>{money(r.share, lang)}</b>
                  <small>{why(r)}</small>
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>
          {L(
            'Tasdiqlangan to‘lov bo‘lgach, ulushingiz shu yerda chiqadi.',
            'Your share appears here once a payment is confirmed.',
            'Ваша доля появится здесь после подтверждения оплаты.',
            'income.share-appears-here-once.text',
          )}
        </Empty>
      )}
    </>
  );
}
/** Har ish yoki sotuv bo'yicha kelishuv: summa, chegirma va uni kim qoplagani, foiz, komissiya, qaytarish, ulush. */
function Commissions({ rows }: { rows: EarnRow[] }) {
  const { lang } = useApp();
  const L = useL();
  const by = (r: EarnRow) =>
    r.discountBy === 'platform'
      ? L(
          'UniStay qoplagan',
          'covered by UniStay',
          'за счёт UniStay',
          'income.covered-by-unistay.text',
        )
      : r.discountBy === 'payee'
        ? L('siz qoplagansiz', 'covered by you', 'за ваш счёт', 'income.covered-by.text')
        : L(
            'ikkala tomon o‘z foiziga qarab',
            'shared by percentage',
            'обе стороны по своим процентам',
            'income.shared-by-percentage.text',
          );
  if (!rows.length)
    return (
      <Empty>
        {L(
          'Hali kelishilgan ish yo‘q.',
          'No agreed jobs yet.',
          'Согласованных работ пока нет.',
          'income.no-agreed-jobs-yet.text',
        )}
      </Empty>
    );
  return (
    <>
      <p className="pw-note">
        {L(
          'Foiz har bir ishda kelishilgan paytdagidek qoladi: keyin qoida o‘zgarsa ham eski ishga ta’sir qilmaydi.',
          'The percentage stays as it was agreed for each job, even if the rule changes later.',
          'Процент остаётся таким, каким был согласован для каждой работы, даже если правило позже изменится.',
          'income.percentage-stays-as-it.text',
        )}
      </p>
      <ul className="er-deals">
        {rows.map((r) => (
          <li key={r.no} className="panel">
            <header>
              <small>
                {r.no} · {stamp(r.at)}
              </small>
              <b>{r.title}</b>
            </header>
            <dl className="pw-facts">
              <div>
                <dt>
                  {L(
                    'Kelishilgan summa',
                    'Agreed amount',
                    'Согласованная сумма',
                    'income.agreed-amount.label',
                  )}
                </dt>
                <dd>{money(r.list, lang)}</dd>
              </div>
              {r.discount > 0 && (
                <div>
                  <dt>
                    {L('Chegirma', 'Discount', 'Скидка', 'income.discount.label')} · {by(r)}
                  </dt>
                  <dd>−{money(r.discount, lang)}</dd>
                </div>
              )}
              <div>
                <dt>
                  {L(
                    'Mijoz to‘laydi',
                    'The client pays',
                    'Клиент платит',
                    'income.client-pays.label',
                  )}
                </dt>
                <dd>{money(r.amount, lang)}</dd>
              </div>
              <div>
                <dt>
                  {L(
                    'Kelishuv: siz / UniStay',
                    'Agreement: you / UniStay',
                    'Соглашение: вы / UniStay',
                    'income.agreement-unistay.label',
                  )}
                </dt>
                <dd>
                  {bpsText(r.bps)} / {bpsText(10000 - r.bps)}
                </dd>
              </div>
              {r.returned > 0 && (
                <div>
                  <dt>{L('Qaytarilgan', 'Refunded', 'Возвращено', 'income.refunded.label')}</dt>
                  <dd>{money(r.returned, lang)}</dd>
                </div>
              )}
              <div>
                <dt>
                  {L(
                    'UniStay komissiyasi',
                    'UniStay commission',
                    'Комиссия UniStay',
                    'income.unistay-commission.label',
                  )}
                </dt>
                <dd>{money(r.fee, lang)}</dd>
              </div>
              <div className="is-sum">
                <dt>{L('Sizning ulushingiz', 'Your share', 'Ваша доля', 'income.share.label')}</dt>
                <dd>{money(r.share, lang)}</dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ---------- 📚 o'qituvchi savdosi ---------- */
function Sales({ v }: { v: EarningsView }) {
  const { lang } = useApp();
  const L = useL();
  const list = v.courses || [];
  if (!list.length)
    return (
      <Empty>
        {L(
          'Hali kursingiz yo‘q. Kurs muharririda birinchi kursingizni yozing.',
          'You have no courses yet. Write your first one in the course editor.',
          'У вас пока нет курсов. Создайте первый в редакторе курсов.',
          'income.have-no-courses-yet.text',
        )}{' '}
        <a className="sm-link" href="#muharrir">
          {L(
            'Muharrirni ochish',
            'Open the editor',
            'Открыть редактор',
            'income.open-editor.label',
          )}
        </a>
      </Empty>
    );
  return (
    <ul className="er-deals">
      {list.map((c) => (
        <li key={c.id} className="panel">
          <header>
            <b>{c.title}</b>
            <small>
              {c.reviews
                ? L(
                    '{stars} / 5 · {n} ta sharh',
                    '{stars} / 5 · {n} reviews',
                    '{stars} / 5 · отзывов: {n}',
                    'income.5-reviews.text',
                    {
                      stars: (c.stars || 0).toFixed(1).replace('.', ','),
                      n: c.reviews,
                    },
                  )
                : L(
                    'Hali sharh yo‘q',
                    'No reviews yet',
                    'Отзывов пока нет',
                    'income.no-reviews-yet.text',
                  )}
            </small>
          </header>
          <dl className="pw-facts">
            <div>
              <dt>{L('Sotuvlar', 'Sales', 'Продажи', 'income.sales.label')}</dt>
              <dd>{c.sales}</dd>
            </div>
            <div>
              <dt>
                {L(
                  'Tasdiqlangan tushum',
                  'Confirmed income',
                  'Подтверждённые поступления',
                  'income.confirmed-income.label',
                )}
              </dt>
              <dd>{money(c.income, lang)}</dd>
            </div>
            {c.returned > 0 && (
              <div>
                <dt>{L('Qaytarilgan', 'Refunded', 'Возвращено', 'income.refunded-2.label')}</dt>
                <dd>{money(c.returned, lang)}</dd>
              </div>
            )}
            <div className="is-sum">
              <dt>{L('Sizning ulushingiz', 'Your share', 'Ваша доля', 'income.share-2.label')}</dt>
              <dd>{money(c.share, lang)}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}
function Reviews({ v }: { v: EarningsView }) {
  const L = useL();
  const list = v.reviews || [];
  if (!list.length)
    return (
      <Empty>
        {L(
          'Hali sharh yo‘q.',
          'No reviews yet.',
          'Отзывов пока нет.',
          'income.no-reviews-yet-2.text',
        )}
      </Empty>
    );
  return (
    <ul className="er-reviews">
      {list.map((r, i) => (
        <li key={i} className="panel">
          <b aria-label={r.stars + ' / 5'}>{'★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)}</b>
          <small>
            {r.course} · {stamp(r.at)}
          </small>
          {r.text && <p>{r.text}</p>}
        </li>
      ))}
    </ul>
  );
}

/* ---------- 🏦 pul yechish ---------- */
function Withdraw({ v, onView }: { v: EarningsView; onView: (v: EarningsView) => void }) {
  const { lang, request, toast } = useApp();
  const L = useL();
  const [sum, setSum] = useState(sumStart(v.sums.free));
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function act(body: Record<string, unknown>, done: string) {
    setBusy(true);
    setError('');
    try {
      const r = await request('/api/earnings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw await responseError(r);
      const next = (await r.json()) as EarningsView;
      onView(next);
      setSum(sumStart(next.sums.free));
      toast(done);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const value = sumValue(sum);
  const open = v.payouts.find((p) => p.state === 'asked');
  const over = toTiyin(value) > v.sums.free;
  const low = v.min !== null && value < v.min;
  const form = !v.stop;
  const needAccount = !v.account || editing;
  return (
    <>
      <Sums v={v} />
      {v.stop === 'terms' && (
        <p className="pw-warn" role="status">
          {L(
            'Pul yechish shartlari (eng kam summa va kutish kuni) hali tasdiqlanmagan. Administrator belgilagach shu yerda ochiladi.',
            'Withdrawal terms (minimum amount and waiting days) are not approved yet. This opens once the administrator sets them.',
            'Условия вывода (минимальная сумма и срок ожидания) ещё не утверждены. Раздел откроется, когда администратор их задаст.',
            'income.withdrawal-terms-minimum-amount.text',
          )}
        </p>
      )}
      {open && (
        <div className="pw-state" role="status">
          <span>
            <b>
              {L('{sum} so‘ralgan', '{sum} requested', 'Запрошено {sum}', 'income.requested.text', {
                sum: money(open.amount, lang),
              })}
            </b>
            <small>
              {L(
                'Administrator bankda o‘tkazgach bildirishnoma keladi. Summa band qilingan.',
                'You will be notified once the administrator sends it. The amount is reserved.',
                'Сообщим, когда администратор переведёт деньги. Сумма зарезервирована.',
                'income.will-be-notified-once.text',
              )}
            </small>
            <small>
              {open.hint} · {stamp(open.at)}
            </small>
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() =>
              void act(
                { op: 'off', id: open.id },
                L(
                  'So‘rov qaytarib olindi.',
                  'Request withdrawn.',
                  'Запрос отозван.',
                  'income.request-withdrawn.text',
                ),
              )
            }
          >
            {L(
              'Qaytarib olish',
              'Withdraw the request',
              'Отозвать',
              'income.withdraw-request.button',
            )}
          </Button>
        </div>
      )}
      {v.stop === 'small' && v.min !== null && (
        <p className="pw-note" role="status">
          {L(
            'Eng kam summa — {sum}. Ulushingiz shunga yetganda so‘rov ochiladi.',
            'The minimum is {sum}. You can ask once your share reaches it.',
            'Минимальная сумма — {sum}. Запрос откроется, когда доля её достигнет.',
            'income.minimum-can-ask-once.text',
            { sum: money(toTiyin(v.min), lang) },
          )}
        </p>
      )}
      {v.stop === 'none' && (
        <p className="pw-note" role="status">
          {L(
            'Hozir yechish mumkin bo‘lgan summa yo‘q.',
            'There is nothing to withdraw right now.',
            'Сейчас нет суммы для вывода.',
            'income.there-nothing-withdraw-right.text',
          )}
        </p>
      )}
      <section className="panel er-account">
        <header>
          <b>
            {L(
              'Pul o‘tkaziladigan hisob',
              'Where to send the money',
              'Куда переводить',
              'income.where-send-money.text',
            )}
          </b>
          {v.account && !editing && (
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              {L('O‘zgartirish', 'Change', 'Изменить', 'income.change.button')}
            </Button>
          )}
        </header>
        {v.account && !editing ? (
          <p>
            {v.account.hint}
            <small>{stamp(v.account.at)}</small>
          </p>
        ) : (
          <AccountForm
            busy={busy}
            cancel={v.account ? () => setEditing(false) : undefined}
            onSave={async (b) => {
              if (
                await act(
                  b,
                  L(
                    'Hisob saqlandi.',
                    'Account saved.',
                    'Счёт сохранён.',
                    'income.account-saved.text',
                  ),
                )
              )
                setEditing(false);
            }}
          />
        )}
      </section>
      {form && !needAccount && (
        <form
          className="fn-form panel er-ask"
          onSubmit={(e) => {
            e.preventDefault();
            void act(
              { op: 'ask', sum: value },
              L(
                'So‘rov yuborildi.',
                'Request sent.',
                'Запрос отправлен.',
                'income.request-sent.text',
              ),
            );
          }}
        >
          <label className="ad-field">
            {L(
              'Qancha yechasiz? (so‘m)',
              'How much? (so‘m)',
              'Сколько вывести? (сум)',
              'income.how-much-som.label',
            )}
            <input
              className="input"
              inputMode="decimal"
              value={sum}
              aria-invalid={over || low || undefined}
              onChange={(e) => setSum(sumInput(e.target.value))}
            />
            <small>
              {L(
                '{min} dan {max} gacha.',
                'From {min} to {max}.',
                'От {min} до {max}.',
                'income.from.text',
                {
                  min: money(toTiyin(v.min || 0), lang),
                  max: money(v.sums.free, lang),
                },
              )}
            </small>
          </label>
          <div className="ad-actions">
            <Button type="submit" disabled={busy || over || low || value <= 0}>
              <Banknote size={17} aria-hidden="true" />
              {L(
                'Yechishni so‘rash',
                'Ask to withdraw',
                'Запросить вывод',
                'income.ask-withdraw.button',
              )}
            </Button>
          </div>
        </form>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <h2>{L('Tarix', 'History', 'История', 'income.history.title')}</h2>
      <History rows={v.payouts} />
    </>
  );
}
function AccountForm({
  busy,
  cancel,
  onSave,
}: {
  busy: boolean;
  cancel?: () => void;
  onSave: (b: Record<string, unknown>) => Promise<void>;
}) {
  const L = useL();
  const [f, setF] = useState({ holder: '', bank: '', account: '' });
  const [secret, setSecret] = useState({ password: '', code: '' });
  const digits = f.account.replace(/\D/g, '');
  return (
    <form
      className="fn-form"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({
          op: 'account',
          holder: f.holder.trim(),
          bank: f.bank.trim(),
          account: digits,
          password: secret.password,
          code: secret.code.trim(),
        });
      }}
    >
      <label className="ad-field">
        {L('Hisob egasi', 'Account holder', 'Владелец счёта', 'income.account-holder.label')}
        <input
          className="input"
          required
          minLength={3}
          maxLength={120}
          autoComplete="name"
          value={f.holder}
          onChange={(e) => setF({ ...f, holder: e.target.value })}
        />
      </label>
      <label className="ad-field">
        {L('Bank', 'Bank', 'Банк', 'income.bank.label')}
        <input
          className="input"
          required
          minLength={2}
          maxLength={120}
          value={f.bank}
          onChange={(e) => setF({ ...f, bank: e.target.value })}
        />
      </label>
      <label className="ad-field">
        {L(
          'Hisob yoki karta raqami',
          'Account or card number',
          'Номер счёта или карты',
          'income.account-card-number.label',
        )}
        <input
          className="input"
          required
          inputMode="numeric"
          autoComplete="off"
          maxLength={26}
          value={f.account}
          onChange={(e) => setF({ ...f, account: e.target.value.replace(/[^\d\s]/g, '') })}
        />
        <small>
          {L(
            'Shifrlab saqlanadi. Amal muddati, PIN, CVV va SMS kod so‘ralmaydi.',
            'Stored encrypted. We never ask for the expiry date, PIN, CVV or SMS code.',
            'Хранится в зашифрованном виде. Срок действия, PIN, CVV и код из SMS не запрашиваем.',
            'income.stored-encrypted-we-never.text',
          )}
        </small>
      </label>
      <Reconfirm
        value={secret}
        onChange={setSecret}
        words={[
          L(
            'Bu siz ekaningizni tasdiqlang',
            'Confirm it is you',
            'Подтвердите, что это вы',
            'income.confirm-it.text',
          ),
          L('Parolingiz', 'Your password', 'Ваш пароль', 'income.password.text'),
          L(
            'Ilovadagi 6 xonali kod',
            '6-digit code from the app',
            '6-значный код из приложения',
            'income.6-digit-code-from.text',
          ),
        ]}
      />
      <div className="ad-actions">
        <Button
          type="submit"
          disabled={
            busy ||
            f.holder.trim().length < 3 ||
            f.bank.trim().length < 2 ||
            digits.length < 16 ||
            digits.length > 20 ||
            !secret.password ||
            !secret.code
          }
        >
          {L('Hisobni saqlash', 'Save the account', 'Сохранить счёт', 'income.save-account.button')}
        </Button>
        {cancel && (
          <Button type="button" variant="ghost" disabled={busy} onClick={cancel}>
            {L('Bekor qilish', 'Cancel', 'Отмена', 'income.cancel.button')}
          </Button>
        )}
      </div>
    </form>
  );
}
function History({ rows }: { rows: PayoutRow[] }) {
  const { lang } = useApp();
  const L = useL();
  const state = {
    asked: L('Ko‘rib chiqilmoqda', 'Under review', 'На рассмотрении', 'income.under-review.text'),
    paid: L('O‘tkazildi', 'Sent', 'Переведено', 'income.sent-2.text'),
    rejected: L('Rad etildi', 'Declined', 'Отклонено', 'income.declined.text'),
    cancelled: L('Qaytarib olingan', 'Withdrawn by you', 'Отозвано', 'income.withdrawn-by.text'),
  };
  const tone = { asked: 'checking', paid: 'paid', rejected: 'rejected', cancelled: 'open' };
  if (!rows.length)
    return (
      <Empty>
        {L(
          'Hali so‘rov yuborilmagan.',
          'No requests yet.',
          'Запросов пока не было.',
          'income.no-requests-yet.text',
        )}
      </Empty>
    );
  return (
    <ul className="fn-rows">
      {rows.map((p) => (
        <li key={p.id}>
          <div className="er-row">
            <span className="fn-row-main">
              <b>{money(p.amount, lang)}</b>
              <small>
                {p.hint} · {stamp(p.decidedAt || p.at)}
                {p.op && ' · № ' + p.op}
              </small>
              {p.reason && (
                <span>
                  {L('Sababi', 'Reason', 'Причина', 'income.reason.text')}: {p.reason}
                </span>
              )}
            </span>
            <span className="fn-row-side">
              <em className={'px-badge is-' + tone[p.state]}>{state[p.state]}</em>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
