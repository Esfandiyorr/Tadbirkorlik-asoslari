'use client';
import { useEffect, useState } from 'react';
import { Copy, Eye, ExternalLink, Link2, Lock, PencilLine, RefreshCw, Unlink } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Confirm } from '../admin/kit';
import { Lost, Oops, PASSPORT_API, useAct, useWords, Wait, type Mine } from './common';
import { PickEditor } from './pick';
import { PortfolioView } from './view';
import { responseError } from '@/lib/outcome';
import {
  dayDot,
  fitPick,
  newPick,
  portfolioOf,
  SHARE_DAYS,
  type Pick,
  type Portfolio,
  type ShareState,
} from '@/lib/passport';

/* 🔗 19: ulashish havolasi. Boshida yo'q va hech bir bo'lim tanlanmagan. Yo'l: tanlash → serverdan ommaviy nusxani
   ko'rish → ochish. Server aynan ko'rilgan nusxaning imzosini (sign) talab qiladi: ko'rmasdan ochib bo'lmaydi. */
type Days = (typeof SHARE_DAYS)[number];
type Seen = { of: string; view: Portfolio; sign: string };

export function ShareTab({ mine }: { mine: Mine }) {
  const [edit, setEdit] = useState(false);
  const { share } = mine.view;
  if (!share || edit)
    return (
      <Editor
        key={share?.id || 'new'}
        mine={mine}
        share={share}
        onDone={() => setEdit(false)}
        onCancel={share ? () => setEdit(false) : undefined}
      />
    );
  return <Live mine={mine} share={share} onEdit={() => setEdit(true)} />;
}

function useDays() {
  const { L } = useWords();
  return (n: Days) =>
    n
      ? L('{n} kun', '{n} days', '{n} дней', 'passport.days.option', { n })
      : L('Muddatsiz', 'No end date', 'Бессрочно', 'passport.no-end-date.option');
}
function DaysField({ value, onChange }: { value: Days; onChange: (v: Days) => void }) {
  const { L } = useWords();
  const name = useDays();
  return (
    <fieldset className="pp-set">
      <legend>
        {L(
          'Havola qancha ishlasin?',
          'How long should the link work?',
          'Сколько должна работать ссылка?',
          'passport.link-lifetime.label',
        )}
      </legend>
      <div className="pp-choice is-row">
        {SHARE_DAYS.map((n) => (
          <label key={n} className={value === n ? 'on' : ''}>
            <input
              type="radio"
              name="share-days"
              checked={value === n}
              onChange={() => onChange(n)}
            />
            <b>{name(n)}</b>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Editor({
  mine,
  share,
  onDone,
  onCancel,
}: {
  mine: Mine;
  share: ShareState | null;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { request, toast } = useApp();
  const { L } = useWords();
  const { view } = mine;
  const act = useAct(mine);
  const [pick, setPick] = useState<Pick>(() => (share ? fitPick(view, share.pick) : newPick(view)));
  const [days, setDays] = useState<Days>(30);
  const [seen, setSeen] = useState<Seen | null>(null);
  const [busy, setBusy] = useState(false);
  const of = JSON.stringify(pick);
  const ready = portfolioOf(view, pick).sections.length > 0;
  const checked = seen?.of === of ? seen : null;
  const look = async () => {
    setBusy(true);
    act.setError('');
    try {
      const r = await request(PASSPORT_API, {
        method: 'POST',
        body: JSON.stringify({ op: 'preview', pick }),
      });
      if (!r.ok) throw await responseError(r);
      setSeen({ of, ...((await r.json()) as Omit<Seen, 'of'>) });
    } catch (e) {
      act.setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const open = async () => {
    if (!checked) return;
    const ok = await act.run({
      op: 'share',
      v: share?.v ?? null,
      pick,
      days,
      sign: checked.sign,
    });
    if (!ok) return setSeen(null);
    toast(
      share
        ? L(
            'Havola yangilandi',
            'Link updated',
            'Ссылка обновлена',
            'passport.link-updated.message',
          )
        : L('Havola ochildi', 'Link created', 'Ссылка создана', 'passport.link-created.message'),
    );
    onDone();
  };
  return (
    <div className="pp-cv">
      <div className="pp-main">
        <section className="panel pp-build">
          {!share && (
            <p className="pp-closed">
              <Lock size={20} aria-hidden="true" />
              <span>
                <b>
                  {L(
                    'Profilingiz yopiq',
                    'Your profile is private',
                    'Ваш профиль закрыт',
                    'passport.profile-private.title',
                  )}
                </b>
                {L(
                  'Uni hech kim ko‘rmaydi. Quyida nimani ko‘rsatishni tanlab, faqat havolani olgan odam ochadigan sahifa yarating.',
                  'Nobody can see it. Choose below what to show and create a page that only people with the link can open.',
                  'Его никто не видит. Выберите ниже, что показать, и создайте страницу, которую откроют только те, у кого есть ссылка.',
                  'passport.profile-private.text',
                )}
              </span>
            </p>
          )}
          <PickEditor view={view} pick={pick} onChange={setPick} />
          <DaysField value={days} onChange={setDays} />
          <p className="pp-note">
            <Lock size={16} aria-hidden="true" />
            {L(
              'Login, guruh, ball, baho va yuklagan fayllaringiz hech qachon chiqmaydi. Telefon va manzil faqat o‘zingiz belgilasangiz ko‘rinadi.',
              'Your login, group, points, grades and uploaded files are never shown. Phone and address appear only if you tick them.',
              'Логин, группа, баллы, оценки и загруженные файлы никогда не показываются. Телефон и адрес — только если вы их отметите.',
              'passport.never-shown.text',
            )}
          </p>
          <Oops text={act.error} />
          <div className="ad-actions">
            <Button
              variant={checked ? 'outline' : 'default'}
              disabled={busy || !ready}
              onClick={() => void look()}
            >
              <Eye size={17} aria-hidden="true" />
              {L(
                'Ommaviy nusxani ko‘rish',
                'See the public copy',
                'Посмотреть публичную копию',
                'passport.see-public-copy.button',
              )}
            </Button>
            {onCancel && (
              <Button variant="outline" onClick={onCancel}>
                {L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
              </Button>
            )}
          </div>
        </section>
      </div>
      <section
        className="pp-preview"
        aria-label={L(
          'Ommaviy nusxa',
          'Public copy',
          'Публичная копия',
          'passport.public-copy.aria',
        )}
      >
        {checked ? (
          <>
            <p className="pp-pages" role="status">
              {L(
                'Havolani ochgan odam shuni ko‘radi. Tekshirib chiqing:',
                'This is what people with the link will see. Check it:',
                'Вот что увидит человек по ссылке. Проверьте:',
                'passport.check-public-copy.text',
              )}
            </p>
            <div className="pp-frame">
              <PortfolioView p={checked.view} />
            </div>
            <Button disabled={act.busy} onClick={() => void open()}>
              <Link2 size={17} aria-hidden="true" />
              {share
                ? L(
                    'To‘g‘ri, havolada ko‘rsatish',
                    'Looks right, update the link',
                    'Всё верно, обновить ссылку',
                    'passport.confirm-update.button',
                  )
                : L(
                    'To‘g‘ri, havola yaratish',
                    'Looks right, create the link',
                    'Всё верно, создать ссылку',
                    'passport.confirm-create.button',
                  )}
            </Button>
          </>
        ) : (
          <div className="pp-blank">
            <Eye size={34} aria-hidden="true" />
            <p>
              {L(
                'Avval ommaviy nusxani ko‘rasiz, keyin havola yaratiladi.',
                'You see the public copy first, then the link is created.',
                'Сначала вы увидите публичную копию, затем создадите ссылку.',
                'passport.preview-before-link.text',
              )}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

function Live({ mine, share, onEdit }: { mine: Mine; share: ShareState; onEdit: () => void }) {
  const { toast } = useApp();
  const { L } = useWords();
  const act = useAct(mine);
  const [ask, setAsk] = useState<'' | 'close' | 'renew'>('');
  const [days, setDays] = useState<Days>(30);
  const url = `${location.origin}/#portfolio/${share.token}`;
  const copy = () =>
    navigator.clipboard.writeText(url).then(
      () => toast(L('Nusxalandi', 'Copied', 'Скопировано', 'passport.copied.message')),
      () =>
        toast(
          L(
            'Nusxalab bo‘lmadi: manzilni belgilab ko‘chiring',
            'Could not copy: select the address and copy it',
            'Не удалось скопировать: выделите адрес и скопируйте',
            'passport.copy-failed.message',
          ),
        ),
    );
  return (
    <div className="pp-cv">
      <div className="pp-main">
        <section className="panel pp-live" data-over={share.over || undefined}>
          <h2>
            <Link2 size={20} aria-hidden="true" />
            {share.over
              ? L(
                  'Havola muddati tugagan',
                  'The link has expired',
                  'Срок ссылки истёк',
                  'passport.link-expired.title',
                )
              : L('Havola ochiq', 'The link is open', 'Ссылка открыта', 'passport.link-open.title')}
          </h2>
          <p className="muted">
            {share.over
              ? L(
                  'Uni ochgan odam hech narsa ko‘rmaydi. Yana ulashish uchun yangi manzil oling.',
                  'People who open it see nothing. Get a new address to share again.',
                  'Открывшие её ничего не увидят. Чтобы поделиться снова, получите новый адрес.',
                  'passport.link-expired.text',
                )
              : share.until
                ? L(
                    'Manzilni olgan har kim {date} kuni {time} gacha ochadi.',
                    'Anyone with the address can open it until {date}, {time}.',
                    'Любой, у кого есть адрес, может открыть её до {date}, {time}.',
                    'passport.link-until.text',
                    { date: dayDot(share.until), time: clock(share.until) },
                  )
                : L(
                    'Manzilni olgan har kim siz yopmaguningizcha ochadi.',
                    'Anyone with the address can open it until you close it.',
                    'Любой, у кого есть адрес, может открыть её, пока вы не закроете.',
                    'passport.link-until-closed.text',
                  )}
          </p>
          {!share.over && (
            <div className="pp-url">
              <input
                readOnly
                value={url}
                aria-label={L(
                  'Havola manzili',
                  'Link address',
                  'Адрес ссылки',
                  'passport.link-address.aria',
                )}
                onFocus={(e) => e.target.select()}
              />
              <Button onClick={() => void copy()}>
                <Copy size={17} aria-hidden="true" />
                {L('Nusxalash', 'Copy', 'Копировать', 'passport.copy.button')}
              </Button>
              <Button asChild variant="outline">
                <a href={'#portfolio/' + share.token} target="_blank" rel="noreferrer">
                  <ExternalLink size={17} aria-hidden="true" />
                  {L('Ochib ko‘rish', 'Open', 'Открыть', 'passport.open-link.button')}
                </a>
              </Button>
            </div>
          )}
          <Oops text={act.error} />
          <div className="ad-actions">
            {!share.over && (
              <Button variant="outline" onClick={onEdit}>
                <PencilLine size={17} aria-hidden="true" />
                {L(
                  'Ko‘rinadiganini o‘zgartirish',
                  'Change what is shown',
                  'Изменить, что видно',
                  'passport.change-shown.button',
                )}
              </Button>
            )}
            <Button variant={share.over ? 'default' : 'outline'} onClick={() => setAsk('renew')}>
              <RefreshCw size={17} aria-hidden="true" />
              {L(
                'Yangi manzil olish',
                'Get a new address',
                'Получить новый адрес',
                'passport.new-address.button',
              )}
            </Button>
            <Button variant="danger" onClick={() => setAsk('close')}>
              <Unlink size={17} aria-hidden="true" />
              {L(
                'Havolani yopish',
                'Close the link',
                'Закрыть ссылку',
                'passport.close-link.button',
              )}
            </Button>
          </div>
        </section>
        <section className="panel pp-facts">
          <h2>
            {L('Bilib qo‘ying', 'Good to know', 'Полезно знать', 'passport.good-to-know.title')}
          </h2>
          <ul>
            <li>
              {L(
                'Yozuvni tahrirlasangiz, havolada ham darhol yangilanadi. Yangi qo‘shilgan yozuv esa o‘zi chiqib qolmaydi: uni shu yerda belgilaysiz.',
                'When you edit an entry, the link updates at once. New entries do not appear by themselves: you tick them here.',
                'Если изменить запись, по ссылке она сразу обновится. Новые записи сами не появятся: их нужно отметить здесь.',
                'passport.edits-appear-at-once.text',
              )}
            </li>
            <li>
              {L(
                'Havolani yopsangiz, u shu zahoti ishlamay qoladi. Lekin kimdir oldin yuklab olgan PDF yoki rasmga olgan nusxani qaytarib olib bo‘lmaydi.',
                'If you close the link, it stops working at once. But a PDF or screenshot someone saved earlier cannot be recalled.',
                'Если закрыть ссылку, она сразу перестанет работать. Но сохранённый кем-то раньше PDF или снимок экрана отозвать нельзя.',
                'passport.saved-copies-stay.text',
              )}
            </li>
            <li>
              {L(
                'Sertifikatdagi QR-kod boshqa narsa: u faqat o‘sha sertifikat haqiqiyligini ko‘rsatadi va portfolioni ochmaydi.',
                'The QR code on a certificate is separate: it only shows whether that certificate is genuine and does not open the portfolio.',
                'QR-код на сертификате — другое: он показывает только подлинность этого сертификата и не открывает портфолио.',
                'passport.qr-is-separate.text',
              )}
            </li>
          </ul>
        </section>
      </div>
      <section
        className="pp-preview"
        aria-label={L(
          'Ommaviy nusxa',
          'Public copy',
          'Публичная копия',
          'passport.public-copy.aria',
        )}
      >
        {!share.over && <Now key={share.v} mine={mine} pick={share.pick} />}
      </section>
      {ask === 'close' && (
        <Confirm
          danger
          title={L(
            'Havola yopilsinmi?',
            'Close the link?',
            'Закрыть ссылку?',
            'passport.close-link.title',
          )}
          text={L(
            'Manzil shu zahoti hamma uchun ishlamay qoladi. Oldin yuklab olingan PDF yoki rasmga olingan nusxa qaytib olinmaydi.',
            'The address stops working for everyone at once. PDFs or screenshots saved earlier cannot be recalled.',
            'Адрес сразу перестанет работать для всех. Сохранённые раньше PDF и снимки экрана отозвать нельзя.',
            'passport.close-link.text',
          )}
          yes={L('Yopish', 'Close it', 'Закрыть', 'passport.close-it.button')}
          no={L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          busy={act.busy}
          onClose={() => setAsk('')}
          onYes={async () => {
            if (await act.run({ op: 'close' }))
              toast(
                L(
                  'Havola yopildi',
                  'Link closed',
                  'Ссылка закрыта',
                  'passport.link-closed.message',
                ),
              );
            setAsk('');
          }}
        />
      )}
      {ask === 'renew' && (
        <Confirm
          title={L(
            'Yangi manzil olinsinmi?',
            'Get a new address?',
            'Получить новый адрес?',
            'passport.new-address.title',
          )}
          text={L(
            'Eski manzil shu zahoti yopiladi. Ko‘rinadigan yozuvlar o‘zgarmaydi. Yangi manzilni kerakli odamlarga o‘zingiz yuborasiz.',
            'The old address closes at once. What is shown stays the same. You send the new address to people yourself.',
            'Старый адрес сразу закроется. То, что видно, не изменится. Новый адрес вы отправите сами.',
            'passport.new-address.text',
          )}
          yes={L('Yangi manzil', 'New address', 'Новый адрес', 'passport.get-new-address.button')}
          no={L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          busy={act.busy}
          onClose={() => setAsk('')}
          onYes={async () => {
            await act.run({ op: 'renew', v: share.v, days });
            setAsk('');
          }}
        >
          <DaysField value={days} onChange={setDays} />
        </Confirm>
      )}
    </div>
  );
}
/** 14:05 — Toshkent vaqti. */
const clock = (ms: number) => new Date(ms + 5 * 3600_000).toISOString().slice(11, 16);

/** Hozir havolada ko'rinayotgani: serverdan, mehmon oladigan nusxaning o'zi. */
function Now({ mine, pick }: { mine: Mine; pick: Pick }) {
  const { request } = useApp();
  const { L } = useWords();
  const [p, setP] = useState<Portfolio | null>(null);
  const [state, setState] = useState<'' | 'lost' | 'empty'>('');
  const [turn, setTurn] = useState(0);
  const of = JSON.stringify(pick);
  useEffect(() => {
    let live = true;
    setState('');
    void (async () => {
      try {
        const r = await request(PASSPORT_API, {
          method: 'POST',
          body: JSON.stringify({ op: 'preview', pick: JSON.parse(of) as Pick }),
        });
        if (!live) return;
        if (r.status === 400) return setState('empty');
        if (!r.ok) throw new Error();
        setP(((await r.json()) as { view: Portfolio }).view);
      } catch {
        if (live) setState('lost');
      }
    })();
    return () => {
      live = false;
    };
    // yozuvlar o'zgarsa ham nusxa yangilanadi
  }, [request, of, turn, mine.view]);
  if (state === 'lost') return <Lost retry={() => setTurn(turn + 1)} />;
  if (state === 'empty')
    return (
      <p className="pp-warn">
        {L(
          'Havolada hozir faqat ismingiz bor: tanlangan yozuvlar o‘chirilgan.',
          'The link now shows only your name: the chosen entries were deleted.',
          'Сейчас по ссылке видно только имя: выбранные записи удалены.',
          'passport.link-shows-only-name.text',
        )}
      </p>
    );
  if (!p) return <Wait />;
  return (
    <>
      <p className="pp-pages">
        {L('Hozir shu ko‘rinadi:', 'Shown now:', 'Сейчас видно:', 'passport.shown-now.text')}
      </p>
      <div className="pp-frame">
        <PortfolioView p={p} />
      </div>
    </>
  );
}
