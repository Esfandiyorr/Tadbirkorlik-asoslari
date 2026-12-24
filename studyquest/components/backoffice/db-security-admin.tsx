'use client';
import { useState } from 'react';
import { Check, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from '../ui/button';
import { useAdminView, useL } from './common';
import type { DbSecurityView } from '@/lib/server/db-security';

/* 🔐 Sayt boshqaruvi → Baza xavfsizligi (lib/server/db-security.ts): Firebase konsoliga kirmasdan qoidalarni
   o'rnatish, keraksiz va begona ma'lumotni tozalash, noma'lum bo'limlarni ko'rib o'chirish. */
export function DbSecurityAdmin() {
  const L = useL();
  const { data, error, busy, act } = useAdminView<DbSecurityView>('dbSecurity', 'dbSecurity');
  const [drop, setDrop] = useState(''),
    [typed, setTyped] = useState('');
  if (error) return <p className="error-state">{error}</p>;
  if (!data) return <div className="skeleton h-64" />;
  const unknown = data.nodes.filter((n) => n.kind === 'unknown'),
    remove = data.nodes.filter((n) => n.kind === 'remove' && n.children > 0),
    keep = data.nodes.filter((n) => n.kind === 'keep');
  const dirty = remove.length > 0 || data.arenaUnknown.length > 0 || data.privateInStudents > 0;
  const steps: [boolean, string][] = [
    [
      data.rules === 'match',
      data.rules === 'match'
        ? L(
            'Xavfsiz qoidalar o‘rnatilgan',
            'Secure rules are published',
            'Безопасные правила установлены',
          )
        : data.rules === 'differ'
          ? L(
              'Bazada boshqa (eski yoki ochiq) qoidalar turibdi',
              'The database has other (old or open) rules',
              'В базе другие (старые или открытые) правила',
            )
          : L(
              'Qoidalarni tekshirib bo‘lmadi',
              'Could not check the rules',
              'Не удалось проверить правила',
            ),
    ],
    [
      !dirty,
      dirty
        ? L(
            'Bazada keraksiz yoki maxfiy ma’lumot bor — tozalang',
            'The database holds unneeded or private data — clean it',
            'В базе есть лишние или личные данные — очистите',
          )
        : L('Keraksiz ma’lumot yo‘q', 'No unneeded data', 'Лишних данных нет'),
    ],
    [
      unknown.length === 0,
      unknown.length
        ? L(
            `${unknown.length} ta noma’lum bo‘lim — pastda ko‘rib chiqing`,
            `${unknown.length} unknown section(s) — review below`,
            `Неизвестных разделов: ${unknown.length} — проверьте ниже`,
          )
        : L('Noma’lum bo‘lim yo‘q', 'No unknown sections', 'Неизвестных разделов нет'),
    ],
  ];
  return (
    <div className="bo-live bo-app bo-dbsec">
      {data.demo && (
        <p className="bo-hint">
          {L(
            'Demo: haqiqiy baza emas, namunaviy ma’lumot ko‘rsatilmoqda.',
            'Demo: sample data, not the real database.',
            'Демо: показаны примерные данные, а не настоящая база.',
          )}
        </p>
      )}
      {data.error ? (
        <p className="bo-hint bo-bad" role="alert">
          {data.error}
        </p>
      ) : (
        <ul className="bo-app-steps">
          {steps.map(([ok, text]) => (
            <li key={text} className={ok ? 'is-ok' : 'is-todo'}>
              {ok ? <Check size={16} /> : <X size={16} />}
              {text}
            </li>
          ))}
        </ul>
      )}
      {!!data.done?.length && (
        <p className="bo-hint" role="status">
          ✅ {data.done.join('. ')}
        </p>
      )}

      <section className="bo-form">
        <h3>1. {L('Qoidalarni o‘rnatish', 'Publish the rules', 'Установить правила')}</h3>
        <p className="bo-hint">
          {L(
            'Hech bir bo‘limga hisobsiz yozib bo‘lmaydi, foydalanuvchilar ro‘yxati faqat sayt serveri orqali o‘qiladi, o‘yin maydoni faqat sayt kaliti bilan ochiladi. O‘qituvchi sifatida sayt egasining Google hisobi yoziladi.',
            'No section accepts writes without an account, the user list is read only through the site server, the arena opens only with the site key. The site owner’s Google account is set as the teacher.',
            'Ни один раздел не принимает запись без аккаунта, список пользователей читается только через сервер сайта, арена открывается только ключом сайта. Учителем указывается Google-аккаунт владельца сайта.',
          )}
        </p>
        <Button
          disabled={!!busy || !!data.error}
          onClick={() =>
            void act(
              { op: 'publish' },
              'publish',
              L('Qoidalar o‘rnatildi', 'Rules published', 'Правила установлены'),
            ).catch(() => {})
          }
        >
          <ShieldCheck size={16} />
          {data.rules === 'match'
            ? L('Qoidalarni qayta o‘rnatish', 'Publish again', 'Установить заново')
            : L('Qoidalarni o‘rnatish', 'Publish the rules', 'Установить правила')}
        </Button>
      </section>

      <section className="bo-form">
        <h3>2. {L('Bazani tozalash', 'Clean the database', 'Очистить базу')}</h3>
        <ul className="bo-dbsec-list">
          <li>
            {L(
              'eski guruh chati va uning rasmlari',
              'the old group chat and its media',
              'старый групповой чат и его файлы',
            )}
            :{' '}
            <b>{remove.length ? remove.map((n) => `${n.key} (${n.children})`).join(', ') : '—'}</b>
          </li>
          <li>
            {L(
              'o‘yin maydonidagi noma’lum bo‘limlar',
              'unknown arena sections',
              'неизвестные разделы арены',
            )}
            : <b>{data.arenaUnknown.length ? data.arenaUnknown.join(', ') : '—'}</b>
          </li>
          <li>
            {L(
              'foydalanuvchi yozuvlaridagi email, PIN izi va obunalar (email va PIN izi yopiq bo‘limga ko‘chiriladi)',
              'emails, PIN hashes and subscriptions inside user records (emails and PIN hashes move to closed sections)',
              'email, хэши PIN и подписки в записях пользователей (email и хэши переносятся в закрытые разделы)',
            )}
            : <b>{data.privateInStudents}</b>
          </li>
          <li>
            {L(
              'eski so‘rovnoma ovozlari (meta/pollvotes)',
              'old poll votes (meta/pollvotes)',
              'старые голоса опросов (meta/pollvotes)',
            )}
          </li>
        </ul>
        <Button
          variant="secondary"
          disabled={!!busy || !!data.error}
          onClick={() => {
            // qaytarib bo'lmaydi: nechta yozuvga tegishi oldindan aytiladi
            const chat = remove.reduce((n, x) => n + x.children, 0),
              arena = data.arenaUnknown.length,
              hidden = data.privateInStudents;
            if (
              !window.confirm(
                L(
                  `Baza tozalansinmi?\n\n• eski chat: ${chat} ta yozuv o‘chadi\n• noma’lum arena bo‘limlari: ${arena} ta o‘chadi\n• yopiq bo‘limga ko‘chadi: ${hidden} ta foydalanuvchi yozuvi\n• eski so‘rovnoma ovozlari o‘chadi\n\nOrtga qaytarib bo‘lmaydi. Avval zaxira oling.`,
                  `Clean the database?\n\n• old chat: ${chat} records deleted\n• unknown arena sections: ${arena} deleted\n• moved to closed sections: ${hidden} user records\n• old poll votes deleted\n\nThis cannot be undone. Take a backup first.`,
                  `Очистить базу?\n\n• старый чат: удалится записей — ${chat}\n• неизвестные разделы арены: ${arena}\n• перенесётся в закрытые разделы: ${hidden}\n• старые голоса опросов удалятся\n\nОтменить нельзя. Сначала сделайте резервную копию.`,
                ),
              )
            )
              return;
            void act(
              { op: 'clean' },
              'clean',
              L('Baza tozalandi', 'Database cleaned', 'База очищена'),
            ).catch(() => {});
          }}
        >
          <Sparkles size={16} />
          {L('Tozalash', 'Clean', 'Очистить')}
        </Button>
      </section>

      <section className="bo-form">
        <h3>3. {L('Noma’lum bo‘limlar', 'Unknown sections', 'Неизвестные разделы')}</h3>
        <p className="bo-hint">
          {L(
            'Sayt bu bo‘limlarni ishlatmaydi. Ichida begona odamlarning login, parol, karta yoki boshqa ma’lumoti bo‘lsa — bu Google aytgan «ruxsatsiz ma’lumot». Namunani ko‘rib, o‘chiring. O‘chirilgan ma’lumot qaytmaydi.',
            'The site does not use these sections. If they hold other people’s logins, passwords, cards or similar — that is the “unauthorized data” Google mentioned. Review the sample and delete. Deleted data cannot be restored.',
            'Сайт не использует эти разделы. Если в них логины, пароли, карты или другие чужие данные — это «несанкционированные данные», о которых пишет Google. Посмотрите образец и удалите. Удалённое не вернуть.',
          )}
        </p>
        {unknown.length === 0 ? (
          <p className="bo-hint">—</p>
        ) : (
          <ul className="bo-dbsec-nodes">
            {unknown.map((n) => (
              <li key={n.key}>
                <div className="bo-dbsec-node-head">
                  <b className="bo-mono">{n.key}</b>
                  <span>
                    {n.children} {L('ta yozuv', 'entries', 'записей')}
                  </span>
                  {drop !== n.key && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDrop(n.key);
                        setTyped('');
                      }}
                    >
                      <Trash2 size={14} />
                      {L('O‘chirish', 'Delete', 'Удалить')}
                    </Button>
                  )}
                </div>
                {n.sample && <code className="bo-dbsec-sample">{n.sample}</code>}
                {drop === n.key && (
                  <div className="bo-row bo-dbsec-confirm">
                    <label>
                      {L(
                        `Tasdiqlash uchun «${n.key}» deb yozing`,
                        `Type “${n.key}” to confirm`,
                        `Введите «${n.key}» для подтверждения`,
                      )}
                      <input
                        className="input bo-mono"
                        value={typed}
                        onChange={(e) => setTyped(e.target.value)}
                        autoCapitalize="none"
                        spellCheck={false}
                      />
                    </label>
                    <div className="bo-row-btns">
                      <Button
                        size="sm"
                        variant="outline"
                        className="danger"
                        disabled={typed !== n.key || !!busy}
                        onClick={() =>
                          void act(
                            { op: 'drop', key: n.key, confirm: typed },
                            'drop',
                            L('O‘chirildi', 'Deleted', 'Удалено'),
                          )
                            .then(() => setDrop(''))
                            .catch(() => {})
                        }
                      >
                        {L('Butunlay o‘chirish', 'Delete for good', 'Удалить навсегда')}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setDrop('')}>
                        {L('Bekor qilish', 'Cancel', 'Отмена')}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {keep.length > 0 && (
          <details className="bo-dbsec-keep">
            <summary>
              {L(
                'Sayt ishlatadigan bo‘limlar (o‘chirilmaydi)',
                'Sections the site uses (kept)',
                'Разделы, которые использует сайт (не удаляются)',
              )}
            </summary>
            <ul>
              {keep.map((n) => (
                <li key={n.key}>
                  <b className="bo-mono">{n.key}</b> — {n.note}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
