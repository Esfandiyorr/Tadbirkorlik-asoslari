'use client';
import { isClosed } from '@/lib/student-limits';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { artSrc } from '@/lib/emoji-art';
import {
  BriefcaseBusiness,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  Gem,
  Lightbulb,
  LockKeyhole,
  Package,
  Paperclip,
  PencilLine,
  Plus,
  Search,
  Send,
  Settings2,
  ShoppingCart,
  Star,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { useSeen } from './cabinet-feed';
import { broke, reached, technical } from './usage';
import { Button } from './ui/button';
import { navigate } from './nav';
import { openBackOffice } from './backoffice/sections';
import { SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { PremiumOffer } from './parts';
import { ReceiptPick, Receipts, uploadReceipt } from './receipt';
import { ProductBuy } from './product-buy';
import { WorkBox } from './care/work-box';
import { PayPanel } from './pay/panel';
import { usePayOn } from './pay/store';
import { saveOrderFile, sendOrderFile, servicesAct } from './service-files';
import { DealBoxes, MoveAsk } from './service-deal';
import { MakerList, MakerSheet } from './service-maker';
import { QuoteConfirm, QuotePick } from './service-quote';
import { StageBadge, StageNow, StageTrack, Terms, orderKind } from './order-stage';
import { dayText, dueText, tr } from '@/lib/points';
import { quoteOf, type Pick as TariffPick, type Quote } from '@/lib/service-tariff';
import {
  BUDGET_MAX,
  PAY_MIN,
  TRIAL_PRICE,
  hasTrialDebt,
  FILE_ACCEPT,
  FILE_MAX,
  FILES_PER_ORDER,
  FILE_TYPES,
  KEEP_DAYS,
  SERVICE_GROUPS,
  STAGE_LABEL,
  SERVICE_DIRS,
  asksOffer,
  cardPrice,
  PRODUCTS,
  fileSize,
  formatSum,
  isActive,
  isProduct,
  serviceKind,
  type OrderFile,
  type ProductId,
  type ServiceCard,
  type ServiceGroup,
  type ServiceOrder,
  type ServicesView,
  type Tri,
} from '@/lib/services';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 💼 Pullik xizmatlar.
   • 🛒 Buyurtma berish: katalogda narx, muddat va natija ko'rinadi; tanlab, nima kerakligini yozish;
   • 📦 Buyurtmalarim: bosqich, narxni tasdiqlash, to'lov, yozishma, natijani yuklab olish, qabul qilish yoki
     tuzatish so'rash va baho.
   Buyurtma administratorga yozishma bo'lib keladi (Sayt boshqaruvi → Pullik xizmatlar), u natijani shu yerga yuboradi.
   Server — lib/server/services.ts. Administrator bo'limni ishga tushirguncha (view.open = false) foydalanuvchi kirganda
   «🚀 Tez orada ishga tushadi» oynasi chiqadi va u taklif yuboradi. */
const IDEA_KEY = 'sq-svc-idea';
type Tab = 'order' | 'mine';
const TABS: Tab[] = ['order', 'mine'];

/** Katalog guruhlari: tartib va chizilgan rasm (public/art). */
const GROUP_ORDER: ServiceGroup[] = ['study', 'create', 'tech', 'business'];
const GROUP_ART: Record<ServiceGroup, string> = {
  study: 'gradcap',
  create: 'palette',
  tech: 'web',
  business: 'briefcase',
};
const STEPS: [LucideIcon, Tri, Tri][] = [
  [
    PencilLine,
    ['Buyurtma bering', 'Place an order', 'Оформите заказ'],
    [
      'Narx, muddat va natijani ko‘rib tanlaysiz. Nima kerakligini yozasiz, fayl biriktirasiz.',
      'Check the price, time and result, then describe what you need and attach files.',
      'Смотрите цену, срок и результат, описываете задачу и прикладываете файлы.',
    ],
  ],
  [
    Search,
    ['Ko‘rib chiqamiz', 'We review it', 'Мы рассматриваем'],
    [
      'Talabni ko‘ramiz. Narx kelishiladigan bo‘lsa, avval sizga aytamiz — siz tasdiqlagach ish boshlanadi.',
      'We review your request. If the price is by agreement, we tell you first — work starts after you confirm.',
      'Изучаем задачу. Если цена договорная, сначала называем её — работа начинается после вашего согласия.',
    ],
  ],
  [
    FileCheck2,
    ['Natijani oling', 'Get the result', 'Получите результат'],
    [
      'Tayyor ish havolasi keladi — ishni ko‘rib chiqasiz, kerak bo‘lsa tuzatish so‘raysiz.',
      'A link to the finished work arrives — view it and ask for changes if needed.',
      'Придёт ссылка на готовую работу — посмотрите её и при необходимости попросите правки.',
    ],
  ],
  [
    CreditCard,
    ['To‘lov — keyin', 'Pay afterwards', 'Оплата — потом'],
    [
      'Kartaga to‘lab, chek skrinshotini yuklaysiz — administrator qabul qilgach fayllarni yuklab olasiz.',
      'Pay by card and upload a receipt screenshot — once the administrator accepts it, you download the files.',
      'Оплатите на карту и загрузите скриншот чека — после подтверждения администратором скачаете файлы.',
    ],
  ],
  [
    Star,
    ['Qabul va baho', 'Accept and rate', 'Приёмка и оценка'],
    [
      'Natija yoqsa, qabul qilib baho qo‘yasiz.',
      'If you like the result, accept it and rate it.',
      'Если результат устраивает — примите и оцените.',
    ],
  ],
];
const today = () => new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
const daysLeft = (due: string | undefined, lang: Lang) => {
  if (!due) return '';
  const d = Math.ceil((Date.parse(due + 'T23:59:59+05:00') - Date.now()) / 86400000);
  return d < 0
    ? tr(lang, 'muddat o‘tgan', 'overdue', 'срок прошёл', 'services.overdue.text')
    : d === 0
      ? tr(lang, 'bugun', 'today', 'сегодня', 'services.today.text')
      : tr(
          lang,
          '{days} kun qoldi',
          '{days} days left',
          'осталось {days} дн.',
          'services.days-left.text',
          { days: d },
        );
};
const groupDigits = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const toneOf = (id: string) => {
  const k = serviceKind(id);
  return (k ? { '--c1': k.tone[0], '--c2': k.tone[1] } : {}) as CSSProperties;
};
function Stars({ n }: { n: number | null | undefined }) {
  if (!n) return null;
  const r = Math.round(n);
  return (
    <span className="mk-stars" aria-label={n + ' / 5'}>
      {'★'.repeat(r)}
      <i>{'★'.repeat(5 - r)}</i> {n}
    </span>
  );
}

export function Services({ sub = '', order = '' }: { sub?: string; order?: string }) {
  const { data, lang, request, setLogin } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const tab: Tab = (TABS as string[]).includes(sub) ? (sub as Tab) : 'order';
  const [view, setView] = useState<ServicesView | null>(null);
  const [error, setError] = useState('');
  const [pick, setPick] = useState<ServiceCard | null>(null);
  const [maker, setMaker] = useState('');
  // «tez orada» oynasi: null — yopiq, massiv — oldindan belgilangan yo'nalishlar
  const [soon, setSoon] = useState<string[] | null>(null);
  const [sent, setSent] = useState(false);
  const [premiumOffer, setPremiumOffer] = useState(false);
  const [group, setGroup] = useState<ServiceGroup | ''>('');
  const [q, setQ] = useState('');
  const shown = useRef(false);
  const uid = data?.user?.id;
  const load = useCallback(async () => {
    try {
      const r = await request('/api/services'),
        v = await r.json();
      if (!r.ok) throw Object.assign(new Error(v.error), { status: r.status });
      setView(v);
      setError('');
    } catch (e) {
      setError((e as Error).message);
      if (technical(e)) broke('service', 'look');
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load, uid]);
  // 🔎 13: #services/xizmat/<id> — qidiruvdan kelingan xizmat kartasi ko'rinadigan joyga suriladi va ajratiladi
  const card = sub === 'xizmat' && view?.catalog.some((k) => k.id === order) ? order : '';
  useEffect(() => {
    if (!card) return;
    const el = document.getElementById('xizmat-' + card);
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
  }, [card]);
  const admin = data?.user?.role === 'admin';
  const orders = view?.orders || [];
  const openOrders = orders.filter((o) => isActive(o.status)).length;
  // 🗂 12: #services/mine/<id> — aynan shu buyurtma ochiladi; undagi xabarlar o'qilgan hisoblanadi
  const target = tab === 'mine' && orders.some((o) => o.id === order) ? order : '';
  useEffect(() => {
    if (!target) return;
    const el = document.getElementById('buyurtma-' + target);
    el?.scrollIntoView({ block: 'start' });
    el?.focus({ preventScroll: true });
  }, [target]);
  useSeen(
    'orders',
    tab === 'mine'
      ? Math.max(
          0,
          ...orders.flatMap((o) => o.msgs.filter((m) => m.from !== 'user').map((m) => m.at)),
        )
      : 0,
  );
  // bo'lim hali ishga tushmagan: foydalanuvchi buyurtma o'rniga taklif yuboradi (administrator sinab ko'rishi mumkin)
  const soonMode = !!view && !view.open;
  const waiting = soonMode && !admin;
  const trial = !!view?.trial && (!view.signedIn || data?.user?.role === 'student');
  const balance = view?.balance ?? 0;
  const blocked = !!view?.open && !view.trial && balance < 0;
  useEffect(() => {
    if (!waiting || shown.current) return;
    shown.current = true;
    let before = false;
    try {
      before = !!localStorage.getItem(IDEA_KEY);
    } catch {}
    setSent(before);
    // kirganda oyna chiqadi (taklif allaqachon yuborilgan bo'lsa — faqat sahifadagi tugma orqali)
    if (!before) setSoon([]);
  }, [waiting]);
  // 📈 11: bo'lim ko'rildi (hali ochilmagan bo'lsa — sanalmaydi)
  const counted = !!view?.open && tab === 'order';
  useEffect(() => {
    if (counted) reached('service', 'look');
  }, [counted]);
  const go = (t: Tab) => navigate('services' + (t === 'order' ? '' : '/' + t));
  const groups = (Object.keys(SERVICE_GROUPS) as ServiceGroup[]).filter((g) =>
    view?.catalog.some((k) => k.group === g),
  );
  const needle = q.trim().toLowerCase();
  const list = (view?.catalog || [])
    .filter(
      (k) =>
        (!group || k.group === group) &&
        (!needle ||
          (tr(lang, ...k.name) + ' ' + tr(lang, ...k.text)).toLowerCase().includes(needle)),
    )
    // guruhlar tartibida (sarlavhalar ostida), guruh ichida — katalogdagi tartib
    .map((k, i) => ({ k, i }))
    .sort((a, b) => GROUP_ORDER.indexOf(a.k.group) - GROUP_ORDER.indexOf(b.k.group) || a.i - b.i)
    .map(({ k }) => k);
  const tabs: [Tab, LucideIcon, string, number][] = [
    ['order', ShoppingCart, L('Buyurtma berish', 'Order', 'Заказать', 'services.order.text'), 0],
    [
      'mine',
      Package,
      L('Buyurtmalarim', 'My orders', 'Мои заказы', 'services.my-orders.text'),
      openOrders,
    ],
  ];
  return (
    <>
      <header className="page-heading svc-hero">
        <div className="svc-hero-text">
          <span className="eyebrow">
            <BriefcaseBusiness size={14} aria-hidden="true" />{' '}
            {L(
              'PROFESSIONAL YORDAM',
              'PROFESSIONAL HELP',
              'ПРОФЕССИОНАЛЬНАЯ ПОМОЩЬ',
              'services.professional-help.text',
            )}
          </span>
          <h1>
            {L(
              'Pullik xizmatlar',
              'Paid services',
              'Платные услуги',
              'services.paid-services.title',
            )}
          </h1>
          <p>
            {L(
              'Biznes-reja, dizayn, sayt, tarjima va ilmiy ishlar bo‘yicha maslahat. Narx, muddat va natijani oldindan ko‘rasiz.',
              'Business plans, design, websites, translation and academic advice. You see the price, time and result in advance.',
              'Бизнес-планы, дизайн, сайты, переводы и научные консультации. Цена, срок и результат видны заранее.',
              'services.business-plans-design-websites.text',
            )}
          </p>
          <ul
            className="svc-hero-stats"
            aria-label={L('Ko‘rsatkichlar', 'Figures', 'Показатели', 'services.figures.aria')}
          >
            <li>
              <b>{view ? view.catalog.length : '…'}</b>
              <span>{L('xizmat turi', 'services', 'видов услуг', 'services.services.text')}</span>
            </li>
            <li>
              <b>{view ? (view.open ? view.people : view.fans) : '…'}</b>
              <span>
                {soonMode
                  ? L(
                      'kishi kutmoqda',
                      'people waiting',
                      'ждут запуска',
                      'services.people-waiting.text',
                    )
                  : L(
                      'kishi foydalandi',
                      'people used it',
                      'воспользовались',
                      'services.people-used-it.text',
                    )}
              </span>
            </li>
            <li>
              <b>{view ? view.done : '…'}</b>
              <span>
                {L(
                  'bajarilgan buyurtma',
                  'orders done',
                  'выполнено заказов',
                  'services.orders-done.text',
                )}
              </span>
            </li>
          </ul>
          <div className="page-heading-side">
            <Button onClick={() => (waiting ? setSoon([]) : go('order'))}>
              <Plus size={16} aria-hidden="true" />{' '}
              {L(
                'Buyurtma berish',
                'Place an order',
                'Сделать заказ',
                'services.place-order.button',
              )}
            </Button>
            {admin && (
              <Button
                variant="outline"
                className="svc-hero-ghost"
                onClick={() => {
                  openBackOffice('services');
                  navigate('admin');
                }}
              >
                <Settings2 size={16} />{' '}
                {L('Boshqarish', 'Manage', 'Управление', 'services.manage.button')}
              </Button>
            )}
          </div>
        </div>
        <div className="svc-hero-art" aria-hidden="true">
          {['slides', 'palette', 'web', 'briefcase'].map((name) => (
            <span key={name}>
              <img src={artSrc(name)} alt="" />
            </span>
          ))}
        </div>
      </header>
      <ul
        className="svc-trust"
        aria-label={L('Kafolatlar', 'Our promises', 'Гарантии', 'services.our-promises.aria')}
      >
        {(
          [
            [
              'shield',
              L('Maxfiy', 'Private', 'Конфиденциально', 'services.private.text'),
              L(
                'Buyurtma va fayllarni faqat administrator va ijrochi ko‘radi',
                'Only the administrator and the assigned specialist see your order',
                'Заказ и файлы видят только администратор и исполнитель',
                'services.only-administrator-assigned.text',
              ),
            ],
            [
              'card',
              L(
                'To‘lov — keyin',
                'Pay afterwards',
                'Оплата — потом',
                'services.pay-afterwards.text',
              ),
              L(
                'Avval natijani ko‘rasiz, keyin to‘laysiz',
                'See the result first, then pay',
                'Сначала результат, потом оплата',
                'services.see-result-first-then.text',
              ),
            ],
            [
              'repeat',
              L(
                'Tuzatish mumkin',
                'Changes welcome',
                'Можно доработать',
                'services.changes-welcome.text',
              ),
              L(
                'Yoqmasa — tuzatishni so‘raysiz',
                'Not right? Ask for changes',
                'Не подошло — попросите правки',
                'services.not-right-ask-for.text',
              ),
            ],
          ] as const
        ).map(([art, title, text]) => (
          <li key={art}>
            <img src={artSrc(art)} alt="" />
            <span>
              <b>{title}</b>
              <small>{text}</small>
            </span>
          </li>
        ))}
      </ul>

      {trial && (
        <section
          className="svc-soon"
          aria-label={L('Sinov rejimi', 'Trial mode', 'Пробный режим', 'services.trial-mode.aria')}
        >
          <div>
            <b>
              {L(
                'Pullik xizmatlar sinov tariqasida ishga tushyapti',
                'Paid services are launching in trial mode',
                'Платные услуги запускаются в пробном режиме',
                'services.paid-services-launching-in.text',
              )}
            </b>
            <p>
              {L(
                'Oldindan to‘lov shart emas. Har bir tayyor xizmat uchun hisobingizga 2 000 so‘m qarz yoziladi.',
                'Order without paying upfront. Each delivered service adds UZS 2,000 to your balance as debt.',
                'Можно заказать без предоплаты. За каждую готовую услугу начисляется долг в 2 000 сум.',
                'services.order-without-paying-upfront.text',
              )}
            </p>
          </div>
        </section>
      )}
      {view?.signedIn && (trial || balance < 0 || tab === 'mine') && (
        <section
          className="svc-soon"
          aria-label={L(
            'Shaxsiy hisob',
            'Account balance',
            'Личный счёт',
            'services.account-balance.aria',
          )}
        >
          <div>
            <b>
              {L(
                'Shaxsiy hisob',
                'Account balance',
                'Личный счёт',
                'services.account-balance.text',
              )}{' '}
              · {formatSum(balance)}
            </b>
            {blocked && (
              <p>
                {L(
                  'Yangi xizmat buyurtma qilish uchun sinov qarzingizni to‘lang va admin tasdiqlashini kuting.',
                  'Pay your trial balance and wait for admin confirmation to place a new order.',
                  'Оплатите пробные заказы и дождитесь подтверждения администратора, чтобы заказать новую услугу.',
                  'services.pay-trial-balance-wait.text',
                )}
              </p>
            )}
          </div>
          {balance < 0 && tab !== 'mine' && (
            <Button size="sm" variant="outline" onClick={() => go('mine')}>
              {L('Buyurtmalarim', 'My orders', 'Мои заказы', 'services.my-orders.button')}
            </Button>
          )}
        </section>
      )}
      {waiting && (
        <div className="svc-soon" role="status">
          <span className="svc-soon-icon" aria-hidden="true">
            🚀
          </span>
          <div>
            <b>
              {L(
                'Tez orada ishga tushadi!',
                'Launching soon!',
                'Скоро запуск!',
                'services.launching-soon.text',
              )}
            </b>
            <p>
              {sent
                ? L(
                    'Taklifingiz administratorga yetib bordi — rahmat! Bo‘lim ishga tushganda shu yerda buyurtma bera olasiz.',
                    'Your suggestion reached the administrator — thank you! You will be able to order here once the section opens.',
                    'Ваше предложение получено — спасибо! Когда раздел заработает, заказывать можно будет здесь.',
                    'services.suggestion-reached-administrator.text',
                  )
                : L(
                    'Tayyorgarlik ko‘ryapmiz. Sizga qaysi xizmat kerakligini yozib qoldiring.',
                    'We are getting ready. Tell us which services you need.',
                    'Мы готовимся. Напишите, какие услуги вам нужны.',
                    'services.we-getting-ready-tell.text',
                  )}
            </p>
          </div>
          <Button onClick={() => setSoon([])}>
            <Lightbulb size={16} />{' '}
            {L(
              'Taklif yuborish',
              'Send a suggestion',
              'Отправить идею',
              'services.send-suggestion.button',
            )}
          </Button>
        </div>
      )}
      {admin && view && !view.shown && (
        <p className="svc-soon is-admin svc-closed-note" role="status">
          🔒{' '}
          {L(
            'Bo‘lim foydalanuvchilar uchun vaqtincha yopiq: menyuda ko‘rinmaydi, buyurtmalar qabul qilinmaydi. Sahifani faqat siz ko‘ryapsiz. Ochish — «Boshqarish» → «Bo‘limni ochish».',
            'The section is temporarily closed: hidden from the menu, orders are refused. Only you see this page. Reopen via “Manage” → “Open the section”.',
            'Раздел временно закрыт: скрыт из меню, заказы не принимаются. Страницу видите только вы. Открыть — «Управление» → «Открыть раздел».',
            'services.section-temporarily-closed-hidden.text',
          )}
        </p>
      )}
      {admin && soonMode && (
        <p className="svc-soon is-admin">
          ⏸{' '}
          {L(
            'Bo‘lim hali ishga tushmagan: foydalanuvchilar «Tez orada» oynasini ko‘radi va taklif yuboradi. Siz sinab ko‘rish uchun buyurtma bera olasiz. Ishga tushirish — «Boshqarish» tugmasi orqali.',
            'The section is not launched: users see “Launching soon” and send suggestions. You can place test orders. Launch it via “Manage”.',
            'Раздел ещё не запущен: пользователи видят «Скоро запуск» и отправляют идеи. Вы можете сделать тестовый заказ. Запуск — через «Управление».',
            'services.section-not-launched-users.text',
          )}
        </p>
      )}

      {view?.signedIn && !admin && !trial && !isClosed(data?.user, 'premium') && (
        // 💎 Premium haqida qisqa: nimalar ochiladi
        <div className="svc-premium">
          <span aria-hidden="true">
            <Gem size={18} />
          </span>
          <p>
            {L(
              'Premium obuna: profil bezagi, avatar, kutubxonadagi 💎 manbalar va ruxsat berilgan darslar videolarini yuklab olish — istalgan summada.',
              'Premium: a profile style, an avatar, 💎 library items and video downloads — pay any amount.',
              'Подписка: оформление профиля, аватар, 💎 материалы библиотеки и скачивание видео — любая сумма.',
              'services.premium-profile-style-avatar.text',
            )}
          </p>
          <Button size="sm" onClick={() => setPremiumOffer(true)}>
            {L('Batafsil', 'Learn more', 'Подробнее', 'services.learn-more.button')}
          </Button>
        </div>
      )}
      {premiumOffer && <PremiumOffer info={null} onClose={() => setPremiumOffer(false)} />}
      {view?.banned && (
        <p className="svc-soon svc-banned" role="alert">
          ⛔{' '}
          {L(
            'Sizga pullik xizmatlar yopilgan: «To‘lov qildim» degan to‘lovingiz topilmadi. Savol bo‘lsa, «Kurs → Adminga xabar» orqali yozing.',
            'Paid services are closed for you: the payment you reported was not found. If you have questions, write via “Course → Message the admin”.',
            'Платные услуги для вас закрыты: заявленная оплата не найдена. Вопросы — «Курс → Написать админу».',
            'services.paid-services-closed-for.text',
          )}
        </p>
      )}
      <nav
        className="mk-tabs"
        aria-label={L('Bo‘limlar', 'Sections', 'Разделы', 'services.sections.aria')}
      >
        {tabs.map(([id, Icon, name, n]) => (
          <a
            key={id}
            href={'#services' + (id === 'order' ? '' : '/' + id)}
            className={tab === id ? 'on' : ''}
            aria-current={tab === id ? 'page' : undefined}
          >
            <Icon size={16} aria-hidden="true" /> {name}
            {!!n && <em>{n}</em>}
          </a>
        ))}
      </nav>
      {error && <p className="error-state">{error}</p>}
      {!view && !error && <div className="skeleton svc-skeleton" />}

      {view && tab === 'order' && (
        <>
          <section aria-labelledby="svc-cat-h" className="svc-catalog">
            <div className="svc-cat-head">
              <div>
                <h2 id="svc-cat-h" className="svc-h2">
                  {L(
                    'Xizmatlar katalogi',
                    'Service catalog',
                    'Каталог услуг',
                    'services.service-catalog.title',
                  )}
                </h2>
                <p className="muted">
                  {waiting
                    ? L(
                        'Kartani bosing — shu xizmatni kutayotganingizni bildiring.',
                        'Tap a card to say you are waiting for that service.',
                        'Нажмите на карточку, чтобы сообщить, что ждёте эту услугу.',
                        'services.tap-card-say-waiting.text',
                      )
                    : trial
                      ? L(
                          'Xizmatni tanlang va nima kerakligini yozing.',
                          'Choose a service and describe what you need.',
                          'Выберите услугу и опишите задачу.',
                          'services.choose-service-describe-what.text',
                        )
                      : L(
                          'Xizmatni tanlang va nima kerakligini yozing.',
                          'Choose a service and describe what you need.',
                          'Выберите услугу и опишите задачу.',
                          'services.choose-service-describe-what-2.text',
                        )}
                </p>
              </div>
              <label className="lib-search svc-search">
                <Search size={17} aria-hidden="true" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={L(
                    'Xizmatni qidirish',
                    'Search services',
                    'Поиск услуги',
                    'services.search-services.placeholder',
                  )}
                  aria-label={L(
                    'Xizmatlardan qidirish',
                    'Search services',
                    'Поиск по услугам',
                    'services.search-services.aria',
                  )}
                />
              </label>
            </div>
            <div
              className="lib-kinds svc-groups"
              role="group"
              aria-label={L('Guruh', 'Group', 'Группа', 'services.group.aria')}
            >
              <button className={!group ? 'on' : ''} onClick={() => setGroup('')}>
                {L('Hammasi', 'All', 'Все', 'services.all.button')} <em>{view.catalog.length}</em>
              </button>
              {groups.map((g) => (
                <button key={g} className={group === g ? 'on' : ''} onClick={() => setGroup(g)}>
                  <img
                    loading="lazy"
                    decoding="async"
                    className="svc-group-art"
                    src={artSrc(GROUP_ART[g])}
                    alt=""
                  />
                  {tr(lang, ...SERVICE_GROUPS[g])}{' '}
                  <em>{view.catalog.filter((k) => k.group === g).length}</em>
                </button>
              ))}
            </div>
            {!list.length && (
              <p className="muted svc-empty">
                {L(
                  'Hech narsa topilmadi.',
                  'Nothing found.',
                  'Ничего не найдено.',
                  'services.nothing-found.empty',
                )}
              </p>
            )}
            <ul className="svc-grid">
              {!group && !needle && list.some((k) => k.group === 'study') && (
                <li className="svc-grid-head" role="presentation">
                  <h3>
                    <img loading="lazy" decoding="async" src={artSrc(GROUP_ART.study)} alt="" />
                    {tr(lang, ...SERVICE_GROUPS.study)}
                    <small>{list.filter((x) => x.group === 'study').length + 1}</small>
                  </h3>
                </li>
              )}
              {(!group || group === 'study') && !needle && (
                // 🎯 yakuniy testga tayyorgarlik: 08 dan hamma uchun bepul — karta kurs ichidagi bo'limga olib boradi
                <li>
                  <a
                    className="svc-card is-product"
                    href={'#course/' + (data?.courses?.[0]?.id || '') + '/exam'}
                    style={
                      {
                        '--c1': PRODUCTS['yakuniy-test'].tone[0],
                        '--c2': PRODUCTS['yakuniy-test'].tone[1],
                      } as CSSProperties
                    }
                  >
                    <span className="svc-card-top">
                      <SiteVisual
                        className="svc-card-art"
                        imageKey={visualPath('services', 'yakuniy-test')}
                        icon="🎯"
                      />
                      <span className="svc-card-tag">
                        {L('Bepul', 'Free', 'Бесплатно', 'services.free.label')}
                      </span>
                    </span>
                    <b className="svc-card-name">{tr(lang, ...PRODUCTS['yakuniy-test'].name)}</b>
                    <span className="svc-card-text">
                      {L(
                        '15 mavzu bo‘yicha savollar bilan yakuniy testga tayyorlaning',
                        'Prepare for the final test with questions on all 15 topics',
                        'Подготовка к итоговому тесту по вопросам всех 15 тем',
                        'services.prepare-for-final-test.label',
                      )}
                    </span>
                    <span className="svc-card-meta">
                      <em>
                        🆓{' '}
                        {L(
                          'Hamma uchun bepul',
                          'Free for everyone',
                          'Бесплатно для всех',
                          'services.free-for-everyone.label',
                        )}
                      </em>
                    </span>
                    <span className="svc-card-go">
                      {L('Ko‘rish', 'Open', 'Открыть', 'services.open.label')} →
                    </span>
                  </a>
                </li>
              )}
              {list.map((k, i) => [
                !group && !needle && list[i - 1]?.group !== k.group && k.group !== 'study' && (
                  <li key={'h-' + k.group} className="svc-grid-head" role="presentation">
                    <h3>
                      <img
                        loading="lazy"
                        decoding="async"
                        src={artSrc(GROUP_ART[k.group])}
                        alt=""
                      />
                      {tr(lang, ...SERVICE_GROUPS[k.group])}
                      <small>{list.filter((x) => x.group === k.group).length}</small>
                    </h3>
                  </li>
                ),
                <li key={k.id} style={{ animationDelay: Math.min(i, 12) * 45 + 'ms' }}>
                  <button
                    type="button"
                    id={'xizmat-' + k.id}
                    className={
                      'svc-card' + (sub === 'xizmat' && order === k.id ? ' is-target' : '')
                    }
                    disabled={blocked || (k.state === 'paused' && !waiting)}
                    style={{ '--c1': k.tone[0], '--c2': k.tone[1] } as CSSProperties}
                    onClick={() =>
                      waiting ? setSoon([k.id]) : view.signedIn ? setPick(k) : setLogin(true)
                    }
                  >
                    <span className="svc-card-top">
                      <SiteVisual
                        className="svc-card-art"
                        imageKey={visualPath('services', k.id)}
                        icon={k.art}
                      />
                      <span className="svc-card-tag">
                        {k.help
                          ? L('Yordam', 'Assistance', 'Помощь', 'services.assistance.button')
                          : tr(lang, ...SERVICE_GROUPS[k.group])}
                      </span>
                      {k.days && <span className="svc-card-time">⏱ {k.days}</span>}
                    </span>
                    <b className="svc-card-name">{tr(lang, ...k.name)}</b>
                    <span className="svc-card-text">{tr(lang, ...k.text)}</span>
                    {waiting && (
                      <span className="svc-card-users">
                        <UserCount card={k} soon />
                      </span>
                    )}
                    {k.result && (
                      <span className="svc-card-result">
                        {L('Natija', 'You get', 'Результат', 'services.get.button')}:{' '}
                        {tr(lang, ...k.result)}
                      </span>
                    )}
                    <span className="svc-card-meta">
                      <em>{trial ? formatSum(TRIAL_PRICE) : cardPrice(k, lang)}</em>
                    </span>
                    <span className="svc-card-go">
                      {waiting
                        ? '🚀 ' +
                          L('Tez orada', 'Coming soon', 'Скоро', 'services.coming-soon.button')
                        : k.state === 'paused'
                          ? L(
                              'Vaqtincha to‘xtatilgan',
                              'Paused for now',
                              'Временно недоступно',
                              'services.paused-for-now.button',
                            )
                          : (!trial && asksOffer(k)
                              ? L(
                                  'Taklif so‘rash',
                                  'Ask for an offer',
                                  'Запросить предложение',
                                  'services.ask-offer.button',
                                )
                              : L(
                                  'Buyurtma berish',
                                  'Order',
                                  'Заказать',
                                  'services.order.button',
                                )) + ' →'}
                    </span>
                  </button>
                </li>,
              ])}
            </ul>
            {!view.signedIn && !waiting && (
              <p className="svc-signin muted">
                {L(
                  'Buyurtma berish uchun hisobingizga kiring.',
                  'Sign in to place an order.',
                  'Войдите, чтобы сделать заказ.',
                  'services.sign-in-place-order.text',
                )}{' '}
                <Button size="sm" variant="outline" onClick={() => setLogin(true)}>
                  {L('Kirish', 'Sign in', 'Войти', 'services.sign-in.button')}
                </Button>
              </p>
            )}
          </section>
          <MakerList
            makers={view.makers || []}
            catalog={view.catalog}
            onOpen={setMaker}
            title={L(
              'Ijrochilarimiz',
              'Our specialists',
              'Наши исполнители',
              'services.makers.title',
            )}
          />
          <HowItWorks trial={trial} />
        </>
      )}

      {view && tab === 'mine' && (
        <section className="svc-mine" aria-labelledby="svc-mine-h">
          <h2 id="svc-mine-h" className="svc-h2">
            <Package size={20} aria-hidden="true" />{' '}
            {L('Mening buyurtmalarim', 'My orders', 'Мои заказы', 'services.my-orders.title')}
          </h2>
          {!view.signedIn ? (
            <SignInNote />
          ) : !orders.length ? (
            <div className="mk-empty">
              <span aria-hidden="true">
                <ShoppingCart size={30} />
              </span>
              <b>
                {L(
                  'Hali buyurtma bermagansiz',
                  'No orders yet',
                  'Заказов пока нет',
                  'services.no-orders-yet.empty',
                )}
              </b>
              <p className="muted">
                {L(
                  'Katalogdan xizmatni tanlang va nima kerakligini yozing.',
                  'Pick a service and describe what you need.',
                  'Выберите услугу и опишите, что нужно.',
                  'services.pick-service-describe-what.empty',
                )}
              </p>
              <Button onClick={() => (waiting ? setSoon([]) : go('order'))}>
                <Plus size={16} aria-hidden="true" />{' '}
                {L(
                  'Buyurtma berish',
                  'Place an order',
                  'Сделать заказ',
                  'services.place-order-2.button',
                )}
              </Button>
            </div>
          ) : (
            <ul>
              {orders.map((o) => (
                <li
                  key={o.id}
                  id={'buyurtma-' + o.id}
                  tabIndex={-1}
                  className={o.id === target ? 'is-target' : undefined}
                >
                  <OrderCard order={o} how={view.how || ''} onView={setView} onMaker={setMaker} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {soon && view && (
        <SoonModal
          catalog={view.catalog}
          initial={soon}
          signedIn={view.signedIn}
          onClose={() => setSoon(null)}
          onSent={(v) => {
            setView(v);
            setSent(true);
            try {
              localStorage.setItem(IDEA_KEY, String(Date.now()));
            } catch {}
          }}
        />
      )}
      {pick && (
        <OrderForm
          card={pick}
          trial={trial}
          workdays={view?.workdays || []}
          reload={load}
          onClose={() => setPick(null)}
          onDone={(v) => {
            setView(v);
            setPick(null);
            go('mine');
          }}
        />
      )}
      {maker && view && (
        <MakerSheet id={maker} catalog={view.catalog} onClose={() => setMaker('')} />
      )}
    </>
  );
}

/** Kartadagi sanoq: ishga tushgach — nechta odam foydalangani, «tez orada» paytida — nechta odam kutayotgani. */
function UserCount({ card: k, soon }: { card: ServiceCard; soon: boolean }) {
  const { lang } = useApp();
  const n = soon ? k.wants : k.used;
  if (!n)
    return (
      <>
        ✨ {tr(lang, 'Birinchi bo‘ling', 'Be the first', 'Будьте первым', 'services.be-first.text')}
      </>
    );
  return soon ? (
    <>
      🙋{' '}
      {tr(
        lang,
        '{count} kishi kutmoqda',
        '{count} waiting',
        'ждут: {count}',
        'services.waiting.text',
        { count: n },
      )}
    </>
  ) : (
    <>
      👥{' '}
      {tr(
        lang,
        '{count} kishi foydalandi',
        '{count} people used it',
        'воспользовались: {count}',
        'services.people-used-it-2.text',
        { count: n },
      )}
    </>
  );
}

function SignInNote() {
  const { lang, setLogin } = useApp();
  return (
    <div className="mk-empty">
      <span aria-hidden="true">
        <LockKeyhole size={30} />
      </span>
      <b>
        {tr(
          lang,
          'Hisobingizga kiring',
          'Please sign in',
          'Войдите в аккаунт',
          'services.please-sign-in.empty',
        )}
      </b>
      <Button onClick={() => setLogin(true)}>
        {tr(lang, 'Kirish', 'Sign in', 'Войти', 'services.sign-in-2.button')}
      </Button>
    </div>
  );
}

function HowItWorks({ trial }: { trial: boolean }) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  return (
    <section className="svc-how" aria-labelledby="svc-how-h">
      <h2 id="svc-how-h" className="svc-h2">
        {L('Qanday ishlaydi?', 'How it works', 'Как это работает', 'services.how-it-works.title')}
      </h2>
      <ol className="svc-steps">
        {STEPS.map(([Icon, name, text], i) => (
          <li key={i}>
            <span className="svc-step-n" aria-hidden="true">
              <Icon size={22} />
              <em>{i + 1}</em>
            </span>
            <b>{tr(lang, ...name)}</b>
            <small>
              {trial && i === 0
                ? L(
                    'Nima kerakligini yozing va kerakli fayllarni biriktiring.',
                    'Describe what you need and attach any relevant files.',
                    'Опишите задачу и прикрепите нужные файлы.',
                    'services.describe-what-need-attach.text',
                  )
                : trial && i === 3
                  ? L(
                      'Sinov tarifi: {sum} to‘lab, chek skrinshotini yuklaysiz — qabul qilingach fayllarni yuklab olasiz.',
                      'Trial tariff: pay {sum} and upload a receipt screenshot — once accepted, you download the files.',
                      'Пробный тариф: оплатите {sum} и загрузите скриншот чека — после подтверждения скачаете файлы.',
                      'services.trial-tariff-pay-upload.text',
                      { sum: formatSum(TRIAL_PRICE) },
                    )
                  : tr(lang, ...text)}
            </small>
          </li>
        ))}
      </ol>
      <p className="svc-honest">
        <span aria-hidden="true">🛡</span>
        <span>
          {L(
            'Buyurtma va fayllaringizni faqat administrator va biriktirilgan ijrochi ko‘radi. Baholanadigan ishni sizning o‘rningizga bajarmaymiz: maslahat, tahrirlash, formatlash, tekshirish, tushuntirish va yo‘l-yo‘riq beramiz.',
            'Only the administrator and the assigned specialist see your order and files. We do not do graded work for you: we advise, edit, format, review, explain and guide.',
            'Заказ и файлы видят только администратор и назначенный исполнитель. Оцениваемую работу за вас не делаем: консультируем, редактируем, оформляем, проверяем, объясняем и направляем.',
            'services.only-administrator-assigned-2.text',
          )}
        </span>
      </p>
    </section>
  );
}

/** Buyurtma bo'yicha yozishma. lead — birinchi xabar o'rnida buyurtmaning o'zi (administrator oynasida: qaysi xizmat
    va nima yozilgan). */
export function Chat({
  msgs,
  me,
  open,
  send,
  lead,
}: {
  msgs: ServiceOrder['msgs'];
  me: 'user' | 'team';
  open?: boolean;
  send?: (text: string) => Promise<boolean>;
  lead?: { head: string; text: string; at: number; extra?: ReactNode };
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const who = (f: string) =>
    f === me
      ? L('Siz', 'You', 'Вы', 'services.you.text')
      : f === 'team'
        ? L('Administrator', 'Administrator', 'Администратор', 'services.administrator.text')
        : L('Buyurtmachi', 'Client', 'Заказчик', 'services.client.text');
  return (
    <details className="svc-details" open={!!open}>
      <summary>
        💬 {L('Yozishma', 'Conversation', 'Переписка', 'services.conversation.button')}{' '}
        {msgs.length ? `(${msgs.length})` : ''}
      </summary>
      {msgs.length || lead ? (
        <ul className="svc-msgs">
          {lead && (
            <li className="is-team from-user is-lead">
              <small>
                {who('user')} · {dueText(lead.at, lang).date}
              </small>
              <b>{lead.head}</b>
              <p>{lead.text}</p>
              {lead.extra}
            </li>
          )}
          {msgs.map((m) => (
            <li key={m.id} className={(m.from === me ? 'is-me' : 'is-team') + ' from-' + m.from}>
              <small>
                {who(m.from)} · {dueText(m.at, lang).date}
              </small>
              <p>{m.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          {L(
            'Savolingiz bo‘lsa, shu yerda yozing.',
            'Have a question? Write here.',
            'Есть вопрос? Напишите здесь.',
            'services.have-question-write-here.text',
          )}
        </p>
      )}
      {send && (
        <form
          className="svc-msg-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            if (await send(text.trim())) setText('');
            setBusy(false);
          }}
        >
          <input
            className="input"
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={L(
              'Xabar yozing…',
              'Write a message…',
              'Напишите сообщение…',
              'services.write-message.placeholder',
            )}
            aria-label={L('Xabar', 'Message', 'Сообщение', 'services.message.aria')}
          />
          <Button
            type="submit"
            size="sm"
            disabled={busy || !text.trim()}
            aria-label={L('Yuborish', 'Send', 'Отправить', 'services.send.aria')}
          >
            <Send size={15} />
          </Button>
        </form>
      )}
    </details>
  );
}

/* ---------- 🚀 «tez orada» oynasi: taklif yuborish ---------- */
function SoonModal({
  catalog,
  initial,
  signedIn,
  onClose,
  onSent,
}: {
  catalog: ServiceCard[];
  initial: string[];
  signedIn: boolean;
  onClose: () => void;
  onSent: (v: ServicesView) => void;
}) {
  const { lang, request, toast, setLogin } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [kinds, setKinds] = useState<string[]>(initial);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const ready = kinds.length > 0 || text.trim().length >= 3;
  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      // server taklifni «Adminga xabar»ga yozadi va kartalardagi «kutmoqda» sanog'ini oshiradi
      const r = await servicesAct<{ view: ServicesView }>(request, 'me', {
        op: 'idea',
        kinds,
        text: text.trim(),
      });
      toast(
        '💡 ' +
          L(
            'Rahmat! Taklifingiz administratorga yuborildi.',
            'Thank you! Your suggestion was sent to the administrator.',
            'Спасибо! Ваше предложение отправлено администратору.',
            'services.thank-suggestion-was-sent.message',
          ),
      );
      onSent(r.view);
      onClose();
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="panel svc-form svc-soon-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-soon-h"
        onSubmit={(e) => void send(e)}
      >
        <button
          ref={closeRef}
          type="button"
          className="av-close"
          aria-label={L('Yopish', 'Close', 'Закрыть', 'services.close.aria')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <span className="svc-soon-rocket" aria-hidden="true">
          🚀
        </span>
        <h2 id="svc-soon-h">
          {L(
            'Pullik xizmatlar tez orada ishga tushadi',
            'Paid services are launching soon',
            'Платные услуги скоро заработают',
            'services.paid-services-launching-soon.title',
          )}
        </h2>
        <p className="muted">
          {L(
            'Hozir fikringiz kerak: qaysi xizmatlar sizga foydali?',
            'We need your opinion: which services would help you?',
            'Нам важно ваше мнение: какие услуги вам полезны?',
            'services.we-need-opinion-which.text',
          )}
        </p>
        {signedIn ? (
          <>
            <fieldset className="svc-soon-kinds">
              <legend>
                {L(
                  'Qaysi xizmatlar kerak? (bir nechtasini tanlang)',
                  'Which services do you need? (pick any)',
                  'Какие услуги нужны? (можно несколько)',
                  'services.which-services-do-need.label',
                )}
              </legend>
              {catalog.map((k) => {
                const on = kinds.includes(k.id);
                return (
                  <button
                    key={k.id}
                    type="button"
                    aria-pressed={on}
                    className={on ? 'on' : ''}
                    onClick={() =>
                      setKinds(on ? kinds.filter((x) => x !== k.id) : [...kinds, k.id])
                    }
                  >
                    {k.icon} {tr(lang, ...k.name)}
                  </button>
                );
              })}
            </fieldset>
            <label>
              {L(
                'Taklifingiz yoki istagingiz',
                'Your suggestion or wish',
                'Ваше предложение или пожелание',
                'services.suggestion-wish.label',
              )}
              <textarea
                className="input"
                rows={3}
                maxLength={1200}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={L(
                  'Masalan: biznes-rejamni tekshirib, maslahat bersangiz',
                  'E.g. review my business plan and give advice',
                  'Например: проверьте мой бизнес-план и дайте совет',
                  'services.e-g-review-my.placeholder',
                )}
              />
            </label>
            <div className="svc-form-actions">
              <Button type="submit" disabled={busy || !ready}>
                <Send size={16} />{' '}
                {busy
                  ? L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'services.sending.button')
                  : L(
                      'Taklif yuborish',
                      'Send the suggestion',
                      'Отправить предложение',
                      'services.send-suggestion-2.button',
                    )}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                {L('Keyinroq', 'Later', 'Позже', 'services.later.button')}
              </Button>
            </div>
            <small className="muted">
              {L(
                'Taklifingiz «Adminga xabar» orqali administratorga boradi — javobni o‘sha yerda ko‘rasiz.',
                'Your suggestion goes to the administrator through “Message the admin” — you will see the reply there.',
                'Предложение придёт администратору через «Написать админу» — ответ увидите там же.',
                'services.suggestion-goes-administrator.text',
              )}
            </small>
          </>
        ) : (
          <div className="svc-form-actions">
            <Button
              type="button"
              onClick={() => {
                onClose();
                setLogin(true);
              }}
            >
              {L(
                'Kirib taklif yuborish',
                'Sign in to send a suggestion',
                'Войти и отправить идею',
                'services.sign-in-send-suggestion.button',
              )}
            </Button>
            <Button type="button" variant="outline" onClick={onClose}>
              {L('Keyinroq', 'Later', 'Позже', 'services.later-2.button')}
            </Button>
          </div>
        )}
      </form>
    </div>,
    document.body,
  );
}

/* ---------- 📝 buyurtma berish ---------- */
function OrderForm({
  card,
  trial,
  workdays,
  reload,
  onClose,
  onDone,
}: {
  card: ServiceCard;
  trial: boolean;
  workdays: number[];
  /** narx yoki tarif o'zgargan bo'lsa — katalogni yangilash */
  reload: () => Promise<void>;
  onClose: () => void;
  onDone: (v: ServicesView) => void;
}) {
  const { lang, request, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [f, setF] = useState({ title: '', text: '', due: '', contact: '' });
  const [dir, setDir] = useState(card.dirs?.[0]);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  // 🧮 14: hisoblagich faqat tasdiqlangan tarifda; sinov tarifida narx qat'iy
  const tariff = trial ? undefined : card.tariff;
  const [pick, setPick] = useState<TariffPick>(() => ({
    qty: card.tariff?.min || 1,
    extras: [],
    rush: false,
  }));
  const [offer, setOffer] = useState<{ quote: Quote; ready: string } | null>(null);
  // takroriy bosish yoki javobsiz qolgan so'rov ikkinchi buyurtma ochmaydi
  const [rid] = useState(() =>
    Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join(''),
  );
  const known = !!tariff && quoteOf(tariff, pick).total !== null;
  const asks = trial ? false : tariff ? !known : asksOffer(card);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    first.current?.focus();
    reached('service', 'pick');
  }, []);
  const filling = !!(f.title || f.text);
  useEffect(() => {
    if (filling) reached('service', 'fill');
  }, [filling]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose, busy]);
  function addFiles(list: FileList | null) {
    const picked = Array.from(list || []);
    const big = picked.find((x) => x.size > FILE_MAX.in);
    if (big)
      setError(
        L(
          'Fayl 10 MB dan oshmasin: ',
          'Max 10 MB per file: ',
          'Не больше 10 МБ: ',
          'services.max-10-mb-per.error',
        ) + big.name,
      );
    setFiles((cur) =>
      [...cur, ...picked.filter((x) => x.size <= FILE_MAX.in)].slice(0, FILES_PER_ORDER.in),
    );
  }
  /** 🧮 Yakuniy taklif serverdan: shundan keyingina tasdiq oynasi ochiladi. */
  async function quote() {
    setError('');
    setBusy(L('Hisoblanmoqda…', 'Calculating…', 'Считаем…', 'services.calculating.text'));
    try {
      setOffer(
        await servicesAct<{ quote: Quote; ready: string }>(request, 'me', {
          op: 'quote',
          kind: card.id,
          pick,
        }),
      );
    } catch (err) {
      setError((err as Error).message);
      if (technical(err)) broke('service', 'done');
      else void reload();
    } finally {
      setBusy('');
    }
  }
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (known && !offer) return quote();
    setError('');
    setBusy(L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'services.sending.text'));
    try {
      const r = await servicesAct<{ id: string; view: ServicesView }>(request, 'me', {
        op: 'order',
        kind: card.id,
        title: f.title.trim(),
        text: f.text.trim(),
        ...(dir ? { dir } : {}),
        price: card.price,
        rid,
        ...(tariff ? { pick } : {}),
        ...(offer ? { total: offer.quote.total, ready: offer.ready } : {}),
        ...(f.due ? { due: f.due } : {}),
        ...(f.contact.trim() ? { contact: f.contact.trim() } : {}),
      });
      reached('service', 'done');
      let view = r.view;
      const made = view.orders?.find((o) => o.id === r.id);
      let failed = 0;
      for (const [i, file] of files.entries()) {
        try {
          await sendOrderFile(request, 'me', made!.uk + '/' + r.id, { id: r.id }, file, (x) =>
            setBusy(
              L('Fayl yuklanmoqda', 'Uploading', 'Загрузка файла', 'services.uploading.text') +
                ` ${i + 1}/${files.length} · ${Math.round(x * 100)}%`,
            ),
          );
        } catch (err) {
          if (technical(err)) broke('service', 'done');
          failed++;
        }
      }
      if (files.length) {
        const fresh = await request('/api/services');
        if (fresh.ok) view = await fresh.json();
      }
      toast(
        failed
          ? L(
              'Buyurtma qabul qilindi, lekin ba’zi fayllar yuklanmadi — buyurtma kartasidan qayta qo‘shing.',
              'Order received, but some files failed — add them again from the order card.',
              'Заказ принят, но часть файлов не загрузилась — добавьте их снова из карточки заказа.',
              'services.order-received-but-some.message',
            )
          : asks
            ? L(
                'So‘rov yuborildi. Narx va muddatni aytamiz, siz tasdiqlaysiz.',
                'Request sent. We will name the price and date, and you confirm.',
                'Запрос отправлен. Назовём цену и срок, вы подтвердите.',
                'services.offer-request-sent.message',
              )
            : L(
                'Buyurtma yuborildi. Ko‘rib chiqib, javob yozamiz.',
                'Your order has been sent. We will review it and reply.',
                'Заказ отправлен. Мы рассмотрим его и ответим.',
                'services.order-has-been-sent.message',
              ),
      );
      onDone(view);
    } catch (err) {
      setError((err as Error).message);
      if (technical(err)) broke('service', 'done');
      // tarif shu orada o'zgargan: katalog yangilanadi, buyurtmachi yangi hisobni qaytadan tasdiqlaydi
      else if (offer) {
        await reload();
        setOffer(null);
      }
    } finally {
      setBusy('');
    }
  }
  if (offer)
    return createPortal(
      <div className="modal-backdrop">
        <div
          className="panel svc-form"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sq-confirm-h"
        >
          <QuoteConfirm
            name={tr(lang, ...card.name)}
            result={card.result}
            quote={offer.quote}
            ready={offer.ready}
            busy={busy}
            error={error}
            onYes={() => void submit()}
            onBack={() => setOffer(null)}
          />
        </div>
      </div>,
      document.body,
    );
  return createPortal(
    <div
      className="modal-backdrop"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form
        className="panel svc-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-form-h"
        onSubmit={(e) => void submit(e)}
      >
        <button
          type="button"
          className="av-close"
          aria-label={L('Yopish', 'Close', 'Закрыть', 'services.close-2.aria')}
          onClick={onClose}
          disabled={!!busy}
        >
          <X size={20} />
        </button>
        <h2 id="svc-form-h">{tr(lang, ...card.name)}</h2>
        <p className="muted">{tr(lang, ...card.text)}</p>
        {!tariff && (
          <Terms
            price={trial ? { mode: 'fixed', amount: TRIAL_PRICE } : card.price}
            days={card.days}
            result={card.result}
          />
        )}
        {tariff && (
          <QuotePick
            tariff={tariff}
            pick={pick}
            workdays={workdays}
            onPick={setPick}
            disabled={!!busy}
          />
        )}
        {card.help && (
          <p className="svc-honest svc-honest-small">
            <span aria-hidden="true">🤝</span>
            <span>
              {L(
                'Bu yordam xizmati. Baholanadigan ishni o‘zingiz bajarasiz, biz yo‘l ko‘rsatamiz.',
                'This is assistance. You do the graded work yourself, we guide you.',
                'Это помощь. Оцениваемую работу выполняете вы сами, мы направляем.',
                'services.this-assistance-do-graded.text',
              )}
            </span>
          </p>
        )}
        {card.dirs && card.dirs.length > 1 && (
          <fieldset className="os-dirs">
            <legend>
              {L(
                'Qanday yordam kerak?',
                'What help do you need?',
                'Какая нужна помощь?',
                'services.what-help-do-need.label',
              )}
            </legend>
            {card.dirs.map((d) => (
              <label key={d} className={dir === d ? 'is-on' : ''}>
                <input type="radio" name="dir" checked={dir === d} onChange={() => setDir(d)} />
                {tr(lang, ...SERVICE_DIRS[d])}
              </label>
            ))}
          </fieldset>
        )}
        <label>
          {L(
            'Mavzu yoki ish nomi',
            'Topic or title',
            'Тема или название',
            'services.topic-title.label',
          )}
          <input
            ref={first}
            className="input"
            required
            minLength={3}
            maxLength={160}
            value={f.title}
            onChange={(e) => setF({ ...f, title: e.target.value })}
          />
        </label>
        <label>
          {L(
            'Nima kerak? Batafsil yozing',
            'What do you need? Details',
            'Что нужно? Подробно',
            'services.what-do-need-details.label',
          )}
          <textarea
            className="input"
            required
            minLength={10}
            maxLength={3000}
            rows={4}
            value={f.text}
            onChange={(e) => setF({ ...f, text: e.target.value })}
            placeholder={tr(lang, ...card.hint)}
          />
        </label>
        {trial && (
          <p className="svc-note">
            🧪{' '}
            {L(
              'Sinov tarifi: xizmat tayyor bo‘lgach hisobingizga {sum} qarz yoziladi.',
              'Trial tariff: {sum} is added to your balance when the service is delivered.',
              'Пробный тариф: после выполнения на счёт записывается долг {sum}.',
              'services.trial-tariff-added-balance.text',
              { sum: formatSum(TRIAL_PRICE) },
            )}
          </p>
        )}
        <div className="svc-form-row">
          <label>
            {L('Qachongacha kerak?', 'Needed by', 'Нужно к', 'services.needed-by.label')}
            <input
              className="input"
              type="date"
              min={today()}
              value={f.due}
              onChange={(e) => setF({ ...f, due: e.target.value })}
            />
          </label>
          <label>
            {L(
              'Telefon yoki Telegram (ixtiyoriy)',
              'Phone or Telegram (optional)',
              'Телефон или Telegram',
              'services.phone-telegram-optional.label',
            )}
            <input
              className="input"
              maxLength={80}
              value={f.contact}
              onChange={(e) => setF({ ...f, contact: e.target.value })}
              placeholder="@username"
            />
          </label>
        </div>
        <div className="svc-attach">
          <label className="svc-attach-btn">
            <Paperclip size={16} />
            {L(
              'Fayl biriktirish',
              'Attach files',
              'Прикрепить файлы',
              'services.attach-files.label',
            )}
            <input
              type="file"
              multiple
              accept={FILE_ACCEPT}
              disabled={files.length >= FILES_PER_ORDER.in || !!busy}
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = '';
              }}
            />
          </label>
          <small className="muted">
            {L(
              'Ixtiyoriy: 3 tagacha, har biri 10 MB gacha. Faqat administrator va ijrochi ko‘radi.',
              'Optional: up to 3 files, 10 MB each. Only the administrator and the specialist see them.',
              'Необязательно: до 3 файлов по 10 МБ. Их видят администратор и исполнитель.',
              'services.optional-up-3-files.text',
            )}
          </small>
          {!!files.length && (
            <ul>
              {files.map((x, i) => (
                <li key={i}>
                  <span>
                    📎 {x.name} · {fileSize(x.size)}
                  </span>
                  <button
                    type="button"
                    aria-label={
                      L('Olib tashlash', 'Remove', 'Убрать', 'services.remove.aria') + ': ' + x.name
                    }
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    disabled={!!busy}
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {error && <p className="error-state">{error}</p>}
        <div className="svc-form-actions">
          <Button
            type="submit"
            disabled={!!busy || f.title.trim().length < 3 || f.text.trim().length < 10}
          >
            <Send size={16} />{' '}
            {busy ||
              (known
                ? L(
                    'Hisobni ko‘rish',
                    'See the calculation',
                    'Посмотреть расчёт',
                    'services.see-calculation.button',
                  )
                : asks
                  ? L(
                      'Taklif so‘rash',
                      'Ask for an offer',
                      'Запросить предложение',
                      'services.ask-offer.button',
                    )
                  : L(
                      'Buyurtma berish',
                      'Place the order',
                      'Заказать',
                      'services.place-order-3.button',
                    ))}
          </Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={!!busy}>
            {L('Bekor', 'Cancel', 'Отмена', 'services.cancel.button')}
          </Button>
        </div>
        {asks && (
          <small className="muted">
            {L(
              'Narx va muddatni aytamiz. Siz tasdiqlamaguningizcha ish boshlanmaydi va to‘lov so‘ralmaydi.',
              'We will name the price and date. Until you confirm, no work starts and no payment is asked.',
              'Назовём цену и срок. Пока вы не подтвердите, работа не начнётся и оплаты не будет.',
              'services.we-will-name-price.text',
            )}
          </small>
        )}
        {!trial && !asks && (
          <small className="muted">
            {L(
              'Shu shartlar buyurtmangizda saqlanadi va keyin o‘zgarmaydi. To‘lov — natija tayyor bo‘lgach.',
              'These terms are saved with your order and will not change. You pay when the result is ready.',
              'Эти условия сохранятся в заказе и не изменятся. Оплата — когда результат готов.',
              'services.these-terms-saved-with.text',
            )}
          </small>
        )}
      </form>
    </div>,
    document.body,
  );
}

/* ---------- 📦 buyurtmachining buyurtmasi ---------- */
function OrderCard({
  order: o,
  how,
  onView,
  onMaker,
}: {
  order: ServiceOrder;
  how: string;
  onView: (v: ServicesView) => void;
  onMaker: (id: string) => void;
}) {
  const { lang, request, toast, data } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [receipt, setReceipt] = useState<Blob | null>(null);
  const [amount, setAmount] = useState(o.total ? groupDigits(String(o.total)) : '');
  const [fix, setFix] = useState('');
  const [mode, setMode] = useState<'' | 'fix' | 'accept'>('');
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState('');
  async function act(input: Record<string, unknown>, key: string, done?: string) {
    setBusy(key);
    try {
      const r = await servicesAct<{ view: ServicesView }>(request, 'me', { id: o.id, ...input });
      onView(r.view);
      if (done) toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    } finally {
      setBusy('');
    }
  }
  async function attach(list: FileList | null) {
    const file = list?.[0];
    if (!file) return;
    if (file.size > FILE_MAX.in)
      return toast(
        L(
          'Fayl 10 MB dan oshmasin.',
          'Max 10 MB.',
          'Не больше 10 МБ.',
          'services.max-10-mb.message',
        ),
      );
    setBusy('attach');
    try {
      await sendOrderFile(request, 'me', o.uk + '/' + o.id, { id: o.id }, file);
      const r = await request('/api/services');
      if (r.ok) onView(await r.json());
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  const ins = o.files.filter((f) => f.side === 'in'),
    outs = o.files.filter((f) => f.side === 'out');
  // 🛍 mahsulot (yakuniy test, Premium): tayyorlanmaydi — to'lov tasdiqlanishi bilan o'zi ochiladi
  const product = isProduct(o.kind);
  const sName: Tri =
    !product || o.status === 'cancel'
      ? STAGE_LABEL[o.stage]
      : o.status === 'done'
        ? ['Ochildi', 'Unlocked', 'Открыто']
        : o.paidAt
          ? ['Chek tekshirilmoqda', 'Receipt being checked', 'Чек проверяется']
          : ['To‘lov kutilmoqda', 'Awaiting payment', 'Ожидает оплаты'];
  // 💳 oddiy xizmatda to'lov natija yuborilgandan keyin ochiladi
  const delivered =
    !product &&
    (!!o.deliveredAt || !!o.trialChargedAt || o.status === 'review' || o.status === 'done');
  // 💳 15: umumiy to'lov oynasi — hisob ochilgan yoki hali hech narsa to'lanmagan oddiy xizmat buyurtmasi
  const payOn = usePayOn();
  const billed = payOn && !product && (!!o.bill || (!o.trial && !o.paidAt && !o.payOk));
  const canCancel =
    o.status === 'work' &&
    !o.paidAt &&
    !o.payOk &&
    !o.deliveredAt &&
    !o.trialChargedAt &&
    !((o.bill?.received || 0) > (o.bill?.returned || 0));
  // 🧪 sinov tarifida summa qat'iy, aks holda — buyurtmachi yozgani
  const pay = o.trial ? TRIAL_PRICE : Number(amount.replace(/\D/g, '')) || 0;
  return (
    <article className={'panel svc-order is-' + o.status} style={toneOf(o.kind)}>
      <header>
        <div>
          <small className="muted">
            {orderKind(lang, o)} · {dueText(o.at, lang).date}
          </small>
          <h3>{o.title}</h3>
        </div>
        <StageBadge stage={o.stage} name={sName} />
      </header>
      {o.status !== 'cancel' && !product && (
        <>
          <StageTrack stage={o.stage} />
          {o.status !== 'done' && <StageNow stage={o.stage} />}
        </>
      )}
      <p className="svc-order-meta">
        {o.budget > 0 && (
          <span>
            💰 {L('To‘langan', 'Paid', 'Оплачено', 'services.paid.text')}:{' '}
            <b>{formatSum(o.budget)}</b>
          </span>
        )}
        {o.ready ? (
          <span>
            📅 {L('Tayyor bo‘ladi', 'Ready on', 'Будет готово', 'services.will-be-ready.text')}:{' '}
            <b>{dayText(o.ready, lang)}</b>
            {o.status === 'work' && ' · ' + daysLeft(o.ready, lang)}
          </span>
        ) : (
          o.due && (
            <span>
              📅 {o.due} · {daysLeft(o.due, lang)}
            </span>
          )
        )}
        {o.maker && (
          <span>
            🧑‍🔧 {L('Ijrochi', 'Specialist', 'Исполнитель', 'services.maker.title')}:{' '}
            <button type="button" className="sm-link" onClick={() => onMaker(o.maker!.id)}>
              {o.maker.name}
            </button>
          </span>
        )}
      </p>

      {product && o.status === 'done' && (
        <p className="svc-note mk-paid">
          ✅{' '}
          {o.kind === 'yakuniy-test' ? (
            <a href={'#course/' + (data?.courses?.[0]?.id || '') + '/exam'}>
              {L(
                'Bo‘lim ochildi — yakuniy testga tayyorgarlikka o‘tish →',
                'Unlocked — go to the final exam preparation →',
                'Открыто — перейти к подготовке к итоговому тесту →',
                'services.unlocked-go-final-exam.label',
              )}
            </a>
          ) : (
            L(
              'Premium obuna faollashdi.',
              'Premium is active.',
              'Подписка активирована.',
              'services.premium-active.text',
            )
          )}
        </p>
      )}
      <DealBoxes order={o} act={act} busy={busy} />
      {product && o.status === 'work' && (
        // 🛍 yakuniy test yoki Premium: karta, summa va chek — administrator qabul qilgach o'zi ochiladi
        <ProductBuy product={o.kind as ProductId} />
      )}
      {o.care && !product ? (
        <WorkBox
          key={o.work?.n || 0}
          order={o}
          pays={billed}
          quiet={!!(o.offer || o.extra || (o.total && !o.agreedAt))}
          canCancel={canCancel}
          onView={onView}
        />
      ) : (
        billed && o.status !== 'cancel' && <PayPanel kind="service" product={o.uk + '/' + o.id} />
      )}
      {!billed && !product && o.status !== 'cancel' && !delivered && !o.payOk && (
        <p className="svc-note">
          💳{' '}
          {o.trial
            ? L(
                'Sinov tarifi: ish bajarilgach {sum} qarz yoziladi va to‘lov ochiladi.',
                'Trial tariff: once the work is done, {sum} is due and payment opens.',
                'Пробный тариф: после выполнения начисляется {sum} и открывается оплата.',
                'services.trial-tariff-once-work.text',
                { sum: formatSum(TRIAL_PRICE) },
              )
            : L(
                'Hozir to‘lov kerak emas. Natija tayyor bo‘lgach shu yerda ochiladi.',
                'No payment is needed now. It opens here when the result is ready.',
                'Сейчас платить не нужно. Оплата откроется здесь, когда результат будет готов.',
                'services.no-payment-needed-now.text',
              )}
        </p>
      )}
      {!billed && !product && o.status !== 'cancel' && (delivered || o.payOk) && (
        <div className={'svc-pay' + (o.payOk ? ' is-ok' : '')}>
          {o.payOk ? (
            <b>
              ✅{' '}
              {L(
                'To‘lov qabul qilindi',
                'Payment accepted',
                'Оплата принята',
                'services.payment-accepted.text',
              )}
              {o.budget ? ': ' + formatSum(o.budget) : ''}
            </b>
          ) : o.paidAt ? (
            <>
              <b>
                🧾{' '}
                {L(
                  'Chekingiz yuborildi',
                  'Your receipt was sent',
                  'Чек отправлен',
                  'services.receipt-was-sent.text',
                )}
                : {formatSum(o.budget)}
              </b>
              <small className="muted">
                {L(
                  'Administrator chekni tekshirib qabul qiladi.',
                  'The administrator checks and accepts the receipt.',
                  'Администратор проверит и примет чек.',
                  'services.administrator-checks-accepts.text',
                )}
              </small>
              <Receipts o={o.uk + '/' + o.id} files={o.files.filter((f) => f.side === 'pay')} />
            </>
          ) : (
            <>
              <b>
                💳{' '}
                {o.trial
                  ? L(
                      'Sinov tarifi',
                      'Trial tariff',
                      'Пробный тариф',
                      'services.trial-tariff.text',
                    ) +
                    ': ' +
                    formatSum(TRIAL_PRICE) +
                    L(' — to‘lang', ' — please pay', ' — оплатите', 'services.please-pay.text')
                  : o.total
                    ? L(
                        'Ish tayyor. To‘lov: ',
                        'The work is ready. To pay: ',
                        'Работа готова. К оплате: ',
                        'services.work-ready-pay.text',
                      ) + formatSum(o.total)
                    : L(
                        'Ish tayyor — endi to‘lov qiling (istalgan summa)',
                        'The work is ready — now pay (any amount)',
                        'Работа готова — теперь оплатите (любая сумма)',
                        'services.work-ready-now-pay.text',
                      )}
              </b>
              <p className="svc-pay-how">
                {how ||
                  L(
                    'Karta raqamini bilish uchun pastdagi yozishmada so‘rang.',
                    'Ask in the conversation below for the card number.',
                    'Спросите номер карты в переписке ниже.',
                    'services.ask-in-conversation-below.text',
                  )}
              </p>
              {/* avval chek (katta maydon), keyin summa — keyin «Chekni yuborish» */}
              <h4 className="ps-step">
                <span>1</span>{' '}
                {L(
                  'To‘lov chekini yuklang',
                  'Upload the payment receipt',
                  'Загрузите чек об оплате',
                  'services.upload-payment-receipt.title',
                )}
              </h4>
              <ReceiptPick big value={receipt} onChange={setReceipt} />
              {!o.trial && (
                <>
                  <h4 className="ps-step">
                    <span>2</span>{' '}
                    {L(
                      'Summani yozing',
                      'Enter the amount',
                      'Укажите сумму',
                      'services.enter-amount.title',
                    )}
                  </h4>
                  <label>
                    {L(
                      'Qancha to‘ladingiz? (so‘m)',
                      'How much did you pay? (so‘m)',
                      'Сколько вы оплатили? (сум)',
                      'services.how-much-did-pay.label',
                    )}
                    <input
                      className="input"
                      inputMode="numeric"
                      value={amount}
                      onChange={(e) =>
                        setAmount(
                          groupDigits(
                            e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9),
                          ),
                        )
                      }
                      placeholder="50 000"
                    />
                  </label>
                </>
              )}
              <input
                className="input"
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={L(
                  'Izoh (ixtiyoriy)',
                  'Note (optional)',
                  'Комментарий (необязательно)',
                  'services.note-optional.placeholder',
                )}
                aria-label={L('Izoh', 'Note', 'Комментарий', 'services.note.aria')}
              />
              {!receipt && (
                <p className="ps-note is-info">
                  {L(
                    'Avval chekni yuklang — shundan keyin «Chekni yuborish» tugmasi yonadi.',
                    'Upload the receipt first — then the “Send the receipt” button turns on.',
                    'Сначала загрузите чек — затем кнопка «Отправить чек» станет активной.',
                    'services.upload-receipt-first-then.text',
                  )}
                </p>
              )}
              <Button
                className="svc-big-btn"
                disabled={
                  !!busy ||
                  !receipt ||
                  pay < (o.trial ? PAY_MIN : o.total || PAY_MIN) ||
                  pay > BUDGET_MAX
                }
                onClick={async () => {
                  if (!receipt) return;
                  setBusy('paid');
                  try {
                    await uploadReceipt(request, o.uk + '/' + o.id, o.id, receipt);
                  } catch (e) {
                    toast((e as Error).message);
                    setBusy('');
                    return;
                  }
                  if (
                    await act(
                      { op: 'paid', amount: pay, note: note.trim() },
                      'paid',
                      L(
                        '🧾 Chek yuborildi — rahmat!',
                        '🧾 Receipt sent — thank you!',
                        '🧾 Чек отправлен — спасибо!',
                        'services.receipt-sent-thank.text',
                      ),
                    )
                  )
                    setReceipt(null);
                }}
              >
                📤{' '}
                {L(
                  'Chekni yuborish',
                  'Send the receipt',
                  'Отправить чек',
                  'services.send-receipt.button',
                )}
              </Button>
            </>
          )}
        </div>
      )}
      {o.status === 'cancel' && o.reason && (
        <p className="svc-note">
          ✖ {L('Sabab', 'Reason', 'Причина', 'services.reason.text')}: {o.reason}
        </p>
      )}

      {!o.care && (outs.length > 0 || o.link) && (
        <div className={'svc-result' + (o.dl ? '' : ' is-locked')}>
          <b className="svc-result-title">
            📥 {L('Natija', 'Result', 'Результат', 'services.result.text')}
          </b>
          {o.link && (
            <a
              className={'svc-link svc-view-btn' + (o.dl ? ' is-secondary' : '')}
              href={o.link}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Eye size={22} aria-hidden="true" />
              <span>
                {o.dl
                  ? L(
                      'Havolani ochish',
                      'Open the link',
                      'Открыть ссылку',
                      'services.open-link.label',
                    )
                  : L(
                      'Ishni ko‘rish',
                      'View the work',
                      'Посмотреть работу',
                      'services.view-work.label',
                    )}
              </span>
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          )}
          {!!outs.length && <FileList big files={outs} o={o.uk + '/' + o.id} locked={!o.dl} />}
          {!o.dl && (
            <small className="svc-lock-note">
              🔒{' '}
              {L(
                'Ishni havola orqali ko‘rib chiqing. Fayllarni yuklab olish to‘lov qabul qilingach ochiladi.',
                'View the work via the link. Downloading the files opens once your payment is accepted.',
                'Посмотрите работу по ссылке. Скачивание файлов откроется после подтверждения оплаты.',
                'services.view-work-via-link.text',
              )}
            </small>
          )}
          {o.status === 'done' && (
            <small className="muted">
              {L(
                'Fayllar {days} kun saqlanadi — o‘z qurilmangizga yuklab oling.',
                'Files are kept for {days} days — save them to your device.',
                'Файлы хранятся {days} дней — сохраните их на устройство.',
                'services.files-kept-for-days.text',
                { days: KEEP_DAYS },
              )}
            </small>
          )}
        </div>
      )}
      {/* 📦 16.1: himoyalangan namunada «Qabul qilish» asl fayl ochilgach chiqadi, tuzatish — namuna ichida */}
      {o.status === 'review' && (!o.care || o.dl) && (
        <div className="mk-review-box">
          <b>
            👀{' '}
            {L(
              'Natijani tekshiring',
              'Check the result',
              'Проверьте результат',
              'services.check-result.text',
            )}
          </b>
          {mode === 'accept' ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await act(
                    { op: 'accept', rating, ...(review.trim() ? { review: review.trim() } : {}) },
                    'accept',
                    '⭐ ' +
                      L(
                        'Rahmat! Ish qabul qilindi.',
                        'Thanks! Work accepted.',
                        'Спасибо! Работа принята.',
                        'services.thanks-work-accepted.text',
                      ),
                  )
                )
                  setMode('');
              }}
            >
              <div
                className="mk-rate"
                role="radiogroup"
                aria-label={L('Baho', 'Rating', 'Оценка', 'services.rating.aria')}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={n + ' / 5'}
                    className={n <= rating ? 'on' : ''}
                    onClick={() => setRating(n)}
                  >
                    ★
                  </button>
                ))}
              </div>
              <input
                className="input"
                maxLength={500}
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder={L(
                  'Fikringiz (ixtiyoriy)',
                  'Your feedback (optional)',
                  'Отзыв (необязательно)',
                  'services.feedback-optional.placeholder',
                )}
                aria-label={L('Fikringiz', 'Feedback', 'Отзыв', 'services.feedback.aria')}
              />
              <div className="svc-row">
                <Button type="submit" size="sm" disabled={!!busy}>
                  ✅ {L('Qabul qilaman', 'Accept', 'Принимаю', 'services.accept.button')}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setMode('')}>
                  {L('Bekor', 'Cancel', 'Отмена', 'services.cancel-2.button')}
                </Button>
              </div>
            </form>
          ) : mode === 'fix' ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (await act({ op: 'revise', text: fix.trim() }, 'revise')) {
                  setFix('');
                  setMode('');
                }
              }}
            >
              {o.fixes !== undefined && (
                <p className="muted">
                  {o.fixes > (o.fixUsed || 0)
                    ? L(
                        'Bepul tuzatish: yana {n} marta',
                        'Free revisions left: {n}',
                        'Осталось бесплатных правок: {n}',
                        'services.free-revisions-left.text',
                        { n: o.fixes - (o.fixUsed || 0) },
                      )
                    : L(
                        'Bepul tuzatishlar tugagan. Avval narxini aytamiz, siz rozi bo‘lsangiz boshlaymiz.',
                        'The free revisions are used up. We will name the price first and start if you agree.',
                        'Бесплатные правки закончились. Сначала назовём цену и начнём с вашего согласия.',
                        'services.revision-price-first.text',
                      )}
                </p>
              )}
              <textarea
                className="input"
                rows={3}
                maxLength={1000}
                value={fix}
                onChange={(e) => setFix(e.target.value)}
                aria-label={L(
                  'Nimani tuzatish kerak?',
                  'What should change?',
                  'Что исправить?',
                  'services.what-should-change.aria',
                )}
                placeholder={L(
                  'Nimani tuzatish kerak?',
                  'What should change?',
                  'Что исправить?',
                  'services.what-should-change.placeholder',
                )}
              />
              <div className="svc-row">
                <Button type="submit" size="sm" disabled={!!busy || fix.trim().length < 3}>
                  🔁{' '}
                  {L(
                    'Tuzatish so‘rash',
                    'Ask for changes',
                    'Попросить правки',
                    'services.ask-for-changes.button',
                  )}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setMode('')}>
                  {L('Bekor', 'Cancel', 'Отмена', 'services.cancel-3.button')}
                </Button>
              </div>
            </form>
          ) : (
            <div className="svc-row svc-review-btns">
              <Button
                className="svc-big-btn"
                variant={o.care ? 'outline' : 'default'}
                onClick={() => setMode('accept')}
              >
                ✅ {L('Qabul qilish', 'Accept', 'Принять', 'services.accept-2.button')}
              </Button>
              {!o.care && (
                <Button
                  className="svc-big-btn"
                  variant="outline"
                  disabled={!!o.fixAsk}
                  onClick={() => setMode('fix')}
                >
                  🔁{' '}
                  {L(
                    'Tuzatish kerak',
                    'Needs changes',
                    'Нужны правки',
                    'services.needs-changes.button',
                  )}
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {o.status === 'done' && (
        <p className="svc-note mk-paid">
          ✅ {L('Yakunlandi', 'Completed', 'Завершено', 'services.completed.text')}{' '}
          <Stars n={o.rating} />
          {o.review && <q className="mk-review">{o.review}</q>}
        </p>
      )}
      {o.expired && (
        <p className="svc-note">
          {L(
            'Fayllar saqlash muddati ({days} kun) tugagani uchun o‘chirildi.',
            'The files were deleted after {days} days.',
            'Файлы удалены по истечении {days} дней.',
            'services.files-were-deleted-after.text',
            { days: KEEP_DAYS },
          )}
        </p>
      )}

      <details className="svc-details">
        <summary>
          📄{' '}
          {L(
            'Buyurtma tafsilotlari',
            'Order details',
            'Детали заказа',
            'services.order-details.button',
          )}
          {!!ins.length && ` · 📎 ${ins.length}`}
        </summary>
        <p className="svc-text">{o.text}</p>
        {o.terms && (
          <Terms
            price={o.terms.price}
            days={o.deal?.ready ? dayText(o.deal.ready, lang) : o.terms.days}
            result={o.deal?.result || o.terms.result}
            dir={o.terms.dir}
            total={o.agreedAt ? o.total : undefined}
          />
        )}
        {o.deal && <DealCopy order={o} />}
        {o.contact && <p className="muted">📞 {o.contact}</p>}
        {!!ins.length && (
          <FileList
            files={ins}
            o={o.uk + '/' + o.id}
            remove={
              isActive(o.status)
                ? async (f) => {
                    const r = await servicesAct<{ view: ServicesView }>(request, 'me', {
                      op: 'unfile',
                      id: o.id,
                      fid: f.id,
                    });
                    onView(r.view);
                  }
                : undefined
            }
          />
        )}
        {isActive(o.status) &&
          !product &&
          (o.status !== 'review' || !!o.fixAsk) &&
          ins.length < FILES_PER_ORDER.in * (1 + (o.fixUsed || 0)) && (
            <label className="svc-attach-btn is-small">
              <Paperclip size={15} />
              {busy === 'attach'
                ? L('Yuklanmoqda…', 'Uploading…', 'Загрузка…', 'services.uploading.label')
                : L('Fayl qo‘shish', 'Add a file', 'Добавить файл', 'services.add-file.label')}
              <input
                type="file"
                accept={FILE_ACCEPT}
                disabled={!!busy}
                onChange={(e) => {
                  void attach(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          )}
      </details>
      {o.status !== 'cancel' && (
        <Chat
          msgs={o.msgs}
          me="user"
          open={o.status !== 'done' && o.msgs.length > 0}
          send={async (text) => await act({ op: 'msg', text }, 'msg')}
        />
      )}

      {o.status === 'work' && !product && !!(o.ready || o.due) && !o.move && (
        <MoveAsk ready={o.ready} act={act} busy={busy} />
      )}
      <footer className="svc-order-actions">
        {canCancel && (
          <Button
            size="sm"
            variant="outline"
            disabled={!!busy}
            onClick={() => {
              if (
                window.confirm(
                  L(
                    'Buyurtmani bekor qilasizmi?',
                    'Cancel this order?',
                    'Отменить заказ?',
                    'services.cancel-this-order.message',
                  ),
                )
              )
                void act({ op: 'cancel' }, 'cancel');
            }}
          >
            {L('Bekor qilish', 'Cancel order', 'Отменить', 'services.cancel-order.button')}
          </Button>
        )}
        {!isActive(o.status) && !hasTrialDebt(o) && (
          <Button
            size="sm"
            variant="outline"
            disabled={!!busy}
            onClick={() => {
              if (
                window.confirm(
                  L(
                    'Buyurtma va uning fayllari butunlay o‘chiriladi. Davom etasizmi?',
                    'The order and its files will be deleted for good. Continue?',
                    'Заказ и его файлы будут удалены навсегда. Продолжить?',
                    'services.order-its-files-will.message',
                  ),
                )
              )
                void act({ op: 'remove' }, 'remove');
            }}
          >
            <Trash2 size={14} />{' '}
            {L('Ro‘yxatdan o‘chirish', 'Delete', 'Удалить', 'services.delete.button')}
          </Button>
        )}
      </footer>
    </article>
  );
}

/** 🤝 Kelishuv nusxasi: rozilik bergan paytdagi narx, muddat, tuzatish va qo'shimcha xarajatlar. */
function DealCopy({ order: o }: { order: ServiceOrder }) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const d = o.deal!;
  return (
    <div className="sd-copy">
      <b>
        {L(
          'Siz rozi bo‘lgan shartlar',
          'The terms you agreed to',
          'Условия, с которыми вы согласились',
          'services.agreed-terms.title',
        )}
      </b>
      <ul>
        {d.quote?.lines.map((l, i) => (
          <li key={i}>
            <span>
              {l.k === 'base'
                ? orderKind(lang, o) + ' × ' + d.quote!.qty
                : l.k === 'rush'
                  ? L('Shoshilinch', 'Urgent', 'Срочно', 'services.urgent-line.text')
                  : tr(lang, ...l.name!)}
            </span>
            <span>{formatSum(l.sum || 0)}</span>
          </li>
        ))}
        {d.extras?.map((x) => (
          <li key={x.at + x.why}>
            <span>+ {x.why}</span>
            <span>{formatSum(x.sum)}</span>
          </li>
        ))}
        <li>
          <b>{L('Jami', 'Total', 'Итого', 'services.total.label')}</b>
          <b>{formatSum(d.total)}</b>
        </li>
      </ul>
      <small className="muted">
        {d.fixes !== undefined &&
          L(
            'Bepul tuzatish: {n} marta',
            'Free revisions: {n}',
            'Бесплатных правок: {n}',
            'services.free-revisions.text',
            { n: d.fixes },
          ) + ' · '}
        {L('Rozilik', 'Agreed', 'Согласовано', 'services.agreed-on.text')}:{' '}
        {dueText(d.at, lang).date}
      </small>
    </div>
  );
}

/** Fayllar ro'yxati: yuklab olish (bo'laklab, foiz bilan) va (berilgan bo'lsa) o'chirish. o — «<buyurtmachi>/<buyurtma>». */
export function FileList({
  files,
  o,
  remove,
  locked = false,
  big = false,
  word,
}: {
  files: OrderFile[];
  o: string;
  remove?: (f: OrderFile) => Promise<void>;
  /** 🔒 to'lovgacha: fayl nomi ko'rinadi, yuklab olish yopiq */
  locked?: boolean;
  /** buyurtmachiga tayyor ish: katta qator va katta «Yuklab olish» tugmasi */
  big?: boolean;
  /** tugma matni (masalan, «Asl faylni yuklab olish») */
  word?: string;
}) {
  const { lang, request, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [state, setState] = useState<Record<string, string>>({});
  async function get(f: OrderFile) {
    setState((s) => ({ ...s, [f.id]: '0%' }));
    try {
      await saveOrderFile(request, o, f, (x) =>
        setState((s) => ({ ...s, [f.id]: Math.round(x * 100) + '%' })),
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setState((s) => ({ ...s, [f.id]: '' }));
    }
  }
  async function drop(f: OrderFile) {
    if (
      !window.confirm(
        L(
          'Fayl o‘chirilsinmi?',
          'Delete this file?',
          'Удалить файл?',
          'services.delete-this-file.message',
        ) +
          '\n' +
          f.name,
      )
    )
      return;
    try {
      await remove!(f);
    } catch (e) {
      toast((e as Error).message);
    }
  }
  return (
    <ul className={'svc-files' + (big ? ' is-big' : '')}>
      {files.map((f) => (
        <li key={f.id}>
          <span className="svc-file-name">
            {FILE_TYPES[f.ext].icon} {f.name}
            <small> · {fileSize(f.size)}</small>
          </span>
          {locked ? (
            <span className="svc-file-lock">
              🔒{' '}
              {L('To‘lovdan keyin', 'After payment', 'После оплаты', 'services.after-payment.text')}
            </span>
          ) : (
            <Button
              size={big ? undefined : 'sm'}
              variant={big ? undefined : 'outline'}
              className={big ? 'svc-dl-btn' : undefined}
              disabled={!!state[f.id]}
              onClick={() => void get(f)}
            >
              <Download size={big ? 18 : 14} />{' '}
              {state[f.id] ||
                word ||
                L('Yuklab olish', 'Download', 'Скачать', 'services.download.button')}
            </Button>
          )}
          {remove && (
            <Button
              size="sm"
              variant="outline"
              aria-label={
                L('O‘chirish', 'Delete', 'Удалить', 'services.delete.aria') + ': ' + f.name
              }
              onClick={() => void drop(f)}
            >
              <Trash2 size={14} />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
