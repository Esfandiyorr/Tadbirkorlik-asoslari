'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CloudOff,
  Copy,
  Gift,
  RotateCcw,
  Share2,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { BackToCabinet } from './cabinet-back';
import { useL } from './courses/parts';
import { money, toTiyin } from '@/lib/commerce/money';
import { stamp } from '@/lib/commerce/time';
import { responseError } from '@/lib/outcome';
import type { BonusView, ReferralView } from '@/lib/commerce/types';

/* 🎁 16.1-6: «Do'stni taklif qilish» — #taklif. Havola, «Nusxalash» va o'z mukofotlari holati. Do'stning ismi, xaridi
   va to'lovi serverdan umuman kelmaydi. */
export function InvitePage() {
  const { data, request, lang } = useApp();
  const L = useL();
  const [v, setV] = useState<ReferralView | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const r = await request('/api/referral');
      if (!r.ok) throw await responseError(r);
      setV(await r.json());
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [request]);
  useEffect(() => void load(), [load]);
  const t = v?.terms;
  const where = (kinds: string[]) =>
    kinds.length > 1
      ? L(
          'kurs yoki xizmat',
          'a course or service',
          'курс или услуга',
          'invite.course-service.text',
        )
      : kinds[0] === 'course'
        ? L('kurs', 'a course', 'курс', 'invite.course.text')
        : L('xizmat', 'a service', 'услуга', 'invite.service.text');
  return (
    <div className="iv">
      {data?.cabinet && <BackToCabinet />}
      <h1>
        {L(
          'Do‘stni taklif qilish',
          'Invite a friend',
          'Пригласить друга',
          'invite.invite-friend.title',
        )}
      </h1>
      {!v ? (
        error ? (
          <div className="iv-lost panel" role="alert">
            <CloudOff size={26} aria-hidden="true" />
            <b>
              {L(
                'Ma’lumot olinmadi',
                'Could not load',
                'Не удалось загрузить',
                'invite.could-not-load.text',
              )}
            </b>
            <Button variant="outline" onClick={() => void load()}>
              <RotateCcw size={15} aria-hidden="true" />
              {L('Qayta urinish', 'Try again', 'Повторить', 'invite.try-again.button')}
            </Button>
          </div>
        ) : (
          <p className="muted">
            {L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'invite.loading.text')}
          </p>
        )
      ) : (
        <>
          {t && v.code ? (
            <section className="iv-main panel">
              <p className="iv-offer">
                {L(
                  'Do‘stingiz ro‘yxatdan o‘tib, birinchi xaridini qilsa, keyingi xaridingizga {percent}% chegirma olasiz.',
                  'When your friend signs up and makes a first purchase, you get {percent}% off your next purchase.',
                  'Когда друг зарегистрируется и сделает первую покупку, вы получите скидку {percent}% на следующую покупку.',
                  'invite.when-friend-signs-up.text',
                  { percent: t.percent },
                )}
              </p>
              <LinkRow code={v.code} />
              <ol className="iv-steps">
                <li>
                  <UserPlus size={22} aria-hidden="true" />
                  <span>
                    <b>
                      {L(
                        'Do‘stingiz hisob ochadi',
                        'Your friend signs up',
                        'Друг регистрируется',
                        'invite.friend-signs-up.text',
                      )}
                    </b>
                    <small>
                      {L(
                        'Havolangizni ochib, yangi hisob yaratadi.',
                        'They open your link and create a new account.',
                        'Он открывает вашу ссылку и создаёт новый аккаунт.',
                        'invite.they-open-link-create.text',
                      )}
                    </small>
                  </span>
                </li>
                <li>
                  <ShoppingBag size={22} aria-hidden="true" />
                  <span>
                    <b>
                      {L(
                        'Birinchi xaridini qiladi',
                        'They make a first purchase',
                        'Делает первую покупку',
                        'invite.they-make-first-purchase.text',
                      )}
                    </b>
                    <small>
                      {where(t.kinds)}
                      {t.min > 0 &&
                        ', ' +
                          L(
                            'kamida {sum}',
                            'at least {sum}',
                            'не меньше {sum}',
                            'invite.at-least.text',
                            {
                              sum: money(toTiyin(t.min), lang),
                            },
                          )}
                    </small>
                  </span>
                </li>
                <li>
                  <Gift size={22} aria-hidden="true" />
                  <span>
                    <b>
                      {L(
                        'Sizga {percent}% chegirma',
                        'You get {percent}% off',
                        'Вам скидка {percent}%',
                        'invite.get-off.text',
                        { percent: t.percent },
                      )}
                    </b>
                    <small>
                      {t.wait > 0
                        ? L(
                            'To‘lov tasdiqlangach {wait} kundan keyin ochiladi, {days} kun amal qiladi.',
                            'Opens {wait} days after the payment is confirmed, valid for {days} days.',
                            'Откроется через {wait} дн. после подтверждения оплаты, действует {days} дн.',
                            'invite.opens-days-after-payment.text',
                            { wait: t.wait, days: t.days },
                          )
                        : L(
                            'To‘lov tasdiqlangach ochiladi, {days} kun amal qiladi.',
                            'Opens once the payment is confirmed, valid for {days} days.',
                            'Откроется после подтверждения оплаты, действует {days} дн.',
                            'invite.opens-once-payment-confirmed.text',
                            { days: t.days },
                          )}
                    </small>
                  </span>
                </li>
              </ol>
              <p className="iv-note">
                {L(
                  'Har do‘st uchun bitta mukofot. Do‘stingiz pulni qaytarib olsa, ishlatilmagan chegirma bekor bo‘ladi. Do‘stingizning ismi, xaridi va to‘lovi sizga ko‘rsatilmaydi.',
                  'One reward per friend. If your friend gets a refund, an unused discount is cancelled. You never see your friend’s name, purchase or payment.',
                  'Одна награда за друга. Если друг вернёт деньги, неиспользованная скидка отменится. Имя, покупку и оплату друга мы вам не показываем.',
                  'invite.one-reward-per-friend.text',
                )}
              </p>
            </section>
          ) : (
            <p className="iv-off panel" role="status">
              {L(
                'Taklif mukofoti shartlari hali belgilanmagan. Tayyor bo‘lgach, havolangiz shu yerda chiqadi.',
                'The reward terms are not set yet. Your link will appear here once they are.',
                'Условия награды ещё не определены. Ваша ссылка появится здесь позже.',
                'invite.reward-terms-not-set.text',
              )}
            </p>
          )}
          <section className="iv-mine panel" aria-labelledby="iv-h">
            <h2 id="iv-h">
              {L('Mukofotlarim', 'My rewards', 'Мои награды', 'invite.my-rewards.title')}
            </h2>
            <p className="iv-count">
              {v.joined
                ? L(
                    'Havolangiz orqali {n} kishi hisob ochdi.',
                    '{n} people signed up with your link.',
                    'По вашей ссылке зарегистрировались: {n}.',
                    'invite.people-signed-up-with.text',
                    { n: v.joined },
                  )
                : L(
                    'Hozircha havolangiz orqali hech kim hisob ochmagan.',
                    'Nobody has signed up with your link yet.',
                    'Пока по вашей ссылке никто не зарегистрировался.',
                    'invite.nobody-has-signed-up.text',
                  )}
            </p>
            {!!v.rewards.length && (
              <ul>
                {v.rewards.map((r) => (
                  <Reward key={r.id} r={r} where={where(r.kinds)} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
function LinkRow({ code }: { code: string }) {
  const L = useL();
  const { toast } = useApp();
  const [done, setDone] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const url = (typeof location === 'undefined' ? '' : location.origin) + '/?taklif=' + code;
  useEffect(() => setCanShare(!!navigator.share), []);
  return (
    <div className="iv-link">
      <label className="ad-field">
        {L(
          'Shaxsiy havolangiz',
          'Your personal link',
          'Ваша личная ссылка',
          'invite.personal-link.label',
        )}
        <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <Button
        onClick={async (e) => {
          const input = e.currentTarget.parentElement?.querySelector('input');
          try {
            await navigator.clipboard.writeText(url);
            setDone(true);
            setTimeout(() => setDone(false), 2000);
          } catch {
            // brauzer ruxsat bermadi — havola belgilanadi, odam o'zi nusxalaydi
            input?.focus();
            toast(
              L(
                'Havola belgilandi — nusxalab oling.',
                'The link is selected — copy it.',
                'Ссылка выделена — скопируйте её.',
                'invite.link-selected-copy-it.message',
              ),
            );
          }
        }}
      >
        {done ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        <span aria-live="polite">
          {done
            ? L('Nusxalandi', 'Copied', 'Скопировано', 'invite.copied.button')
            : L('Nusxalash', 'Copy', 'Копировать', 'invite.copy.button')}
        </span>
      </Button>
      {canShare && (
        <Button
          variant="outline"
          onClick={() => void navigator.share({ title: 'UniStay', url }).catch(() => {})}
        >
          <Share2 size={17} aria-hidden="true" />
          {L('Ulashish', 'Share', 'Поделиться', 'invite.share.button')}
        </Button>
      )}
    </div>
  );
}
function Reward({ r, where }: { r: BonusView; where: string }) {
  const L = useL();
  const day = r.until ? stamp(r.until) : '';
  const [name, note, tone] = {
    waiting: [
      L('Kutilmoqda', 'Waiting', 'Ожидание', 'invite.waiting.text'),
      L('{day} da ochiladi', 'Opens on {day}', 'Откроется {day}', 'invite.opens-on.text', { day }),
      'question',
    ],
    review: [
      L('Tekshirilmoqda', 'Being checked', 'Проверяется', 'invite.being-checked.text'),
      L(
        'Administrator ko‘rib chiqadi. Sizdan hech narsa kerak emas.',
        'The administrator is checking it. Nothing is needed from you.',
        'Администратор проверяет. От вас ничего не нужно.',
        'invite.administrator-checking-it-nothing.text',
      ),
      'question',
    ],
    active: [
      L('Tayyor', 'Ready', 'Готова', 'invite.ready.text'),
      L(
        '{day} gacha. Keyingi xaridda ({where}) to‘lov oynasida tanlang.',
        'Until {day}. Choose it in the payment window for your next purchase ({where}).',
        'До {day}. Выберите её в окне оплаты при следующей покупке ({where}).',
        'invite.until-choose-it-in.text',
        { day, where },
      ),
      'approved',
    ],
    held: [
      L('Xaridda band', 'Reserved', 'В заказе', 'invite.reserved.text'),
      L(
        'Ochiq buyurtmangizda turibdi. To‘lamasangiz, qaytadi.',
        'It is reserved in your open order. If you do not pay, it comes back.',
        'Закреплена за вашим открытым заказом. Если не оплатите, вернётся.',
        'invite.it-reserved-in-open.text',
      ),
      'question',
    ],
    used: [L('Ishlatilgan', 'Used', 'Использована', 'invite.used.text'), '', 'approved'],
    cancelled: [
      L('Bekor bo‘lgan', 'Cancelled', 'Отменена', 'invite.cancelled.text'),
      L(
        'Mukofot shartlari bajarilmadi.',
        'The reward terms were not met.',
        'Условия награды не выполнены.',
        'invite.reward-terms-were-not.text',
      ),
      'rejected',
    ],
    expired: [L('Muddati tugagan', 'Expired', 'Срок истёк', 'invite.expired.text'), '', 'rejected'],
  }[r.state];
  return (
    <li>
      <b>−{String(r.percent).replace('.', ',')}%</b>
      <span>
        <em className={'px-badge is-' + tone}>{name}</em>
        {note && <small>{note}</small>}
      </span>
    </li>
  );
}
