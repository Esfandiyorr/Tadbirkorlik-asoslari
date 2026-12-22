'use client';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import { unknownPaymentText } from '@/lib/outcome';
import { Button } from './ui/button';
import type { Vars } from '@/lib/cms/runtime';

/* 💾 Javoblar holati (04-topshiriq): talaba javobi qayerda ekanini aniq ko'radi.
   stored — brauzer xotirasiga yozildimi (null — hali yozilmagan); unsent — serverga yuborib bo'lmadi;
   server — (08, yakuniy sinov) javoblar serverda ham saqlandimi (null/undefined — hali ma'lum emas). */
export function SaveStatus({
  lang,
  stored,
  unsent,
  server,
}: {
  lang: Lang;
  stored: boolean | null;
  unsent: boolean;
  server?: boolean | null;
}) {
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  if (unsent)
    return (
      <p
        className="save-status is-warn"
        role="alert"
        data-save={stored ? 'device' : 'none'}
        data-unsent
      >
        {stored
          ? L(
              '⚠️ Javoblar serverga yetmadi. Qurilmada saqlandi — aloqa tiklangach «Qayta yuborish» tugmasini bosing.',
              '⚠️ Answers did not reach the server. Saved on this device — press “Send again” once the connection is back.',
              '⚠️ Ответы не дошли до сервера. Сохранено на устройстве — когда связь вернётся, нажмите «Отправить снова».',
              'status.answers-did-not-reach.text',
            )
          : L(
              '⚠️ Saqlanmadi: server javob bermadi va brauzer xotirasiga ham yozib bo‘lmadi. Sahifani yopmang, «Qayta yuborish» ni bosing.',
              '⚠️ Not saved: the server did not answer and the browser storage is blocked. Keep this page open and press “Send again”.',
              '⚠️ Не сохранено: сервер не ответил, а память браузера недоступна. Не закрывайте страницу и нажмите «Отправить снова».',
              'status.not-saved-server-did.text',
            )}
      </p>
    );
  if (stored === null) return null;
  return (
    <p
      className={'save-status' + (stored ? '' : ' is-warn')}
      role="status"
      data-save={stored ? 'device' : 'none'}
      {...(server ? { 'data-server': '' } : {})}
    >
      {stored
        ? L(
            '💾 Qurilmada saqlandi',
            '💾 Saved on this device',
            '💾 Сохранено на устройстве',
            'status.saved-on-this-device.text',
          ) +
          (server
            ? L(
                ' · serverda ham',
                ' · and on the server',
                ' · и на сервере',
                'status.on-server.text',
              )
            : '')
        : L(
            '⚠️ Qurilmada saqlanmadi (brauzer xotirasi yopiq) — topshirguncha sahifani yopmang.',
            '⚠️ Not saved on this device (browser storage blocked) — keep the page open until you submit.',
            '⚠️ Не сохранено на устройстве (память браузера недоступна) — не закрывайте страницу до отправки.',
            'status.not-saved-on-this.text',
          )}
    </p>
  );
}

/** Topshirilmay qolgan va vaqti tugagan urinish haqida ochiq xabar. */
export function LostAnswers({ lang }: { lang: Lang }) {
  return (
    <p className="save-status is-warn" role="alert" data-save="lost">
      {tr(
        lang,
        '⚠️ Saqlanmadi: oldingi urinish javoblari serverga yetmadi va test vaqti tugadi. Yangi urinish boshlang.',
        '⚠️ Not saved: the previous attempt never reached the server and its time is over. Start a new attempt.',
        '⚠️ Не сохранено: ответы прошлой попытки не дошли до сервера, а время вышло. Начните новую попытку.',
        'status.not-saved-previous-attempt.text',
      )}
    </p>
  );
}

/** To'lov yuborilganda javob kelmadi: natija noma'lum — qayta yuborish tugmasi o'chadi, avval holat tekshiriladi. */
export function UnknownPayment({
  lang,
  busy,
  onCheck,
}: {
  lang: Lang;
  busy?: boolean;
  onCheck: () => void;
}) {
  return (
    <div className="save-status is-warn" role="alert" data-outcome="unknown">
      <p>{unknownPaymentText[lang]}</p>
      <Button size="sm" variant="outline" disabled={busy} onClick={onCheck}>
        🔄{' '}
        {tr(
          lang,
          'Holatni tekshirish',
          'Check status',
          'Проверить статус',
          'status.check-status.button',
        )}
      </Button>
    </div>
  );
}
