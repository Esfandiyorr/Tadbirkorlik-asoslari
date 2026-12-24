'use client';
import { useState } from 'react';
import { Check, CloudUpload, Download, X } from 'lucide-react';
import { Button } from '../ui/button';
import { useApp } from '../provider';
import { useAdminView, useL } from './common';
import type { BackupView } from '@/lib/server/backup';

/* 💾 Sayt boshqaruvi → Zaxira nusxalar (lib/server/backup.ts): butun bazani hozir yuklab olish va har kuni
   Google'dan tashqarida (Vercel Blob) shifrlangan nusxa saqlash. */
const size = (n: number) =>
  n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const when = (at: number) =>
  new Date(at).toLocaleString('uz-UZ', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export function BackupAdmin() {
  const L = useL();
  const { request, toast } = useApp();
  const { data, error, busy, act } = useAdminView<BackupView>('backup', 'backup');
  const [loading, setLoading] = useState('');
  if (error) return <p className="error-state">{error}</p>;
  if (!data) return <div className="skeleton h-64" />;

  const download = async (url?: string) => {
    setLoading(url || 'now');
    try {
      const r = await request('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(url ? { op: 'download', url } : { op: 'download' }),
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error);
      const name =
        /filename="([^"]+)"/.exec(r.headers.get('Content-Disposition') || '')?.[1] ||
        'unistay-zaxira.json.gz';
      const href = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = href;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
      const accounts = r.headers.get('X-Backup-Accounts');
      const partial = (r.headers.get('X-Backup-Partial') || '').split(',').filter(Boolean);
      toast(
        (partial.length
          ? L(
              'Yuklandi, lekin QISMAN — o‘qilmagan qism: ',
              'Downloaded, but PARTIAL — not read: ',
              'Скачано, но ЧАСТИЧНО — не прочитано: ',
            ) + partial.map((k) => sourceName[k] || k).join(', ')
          : L('Zaxira yuklandi', 'Backup downloaded', 'Резервная копия скачана')) +
          (accounts ? ' · ' + L('hisoblar: ', 'accounts: ', 'аккаунтов: ') + accounts : ''),
      );
    } catch (e) {
      toast((e as Error).message || L('Yuklab bo‘lmadi', 'Download failed', 'Не удалось скачать'));
    } finally {
      setLoading('');
    }
  };

  const sourceName: Record<string, string> = {
    rtdb: L('foydalanuvchilar bazasi', 'user database', 'база пользователей'),
    firestore: 'Firestore',
    auth: L('kirish tizimi', 'sign-in', 'вход'),
    files: L('fayllar', 'files', 'файлы'),
  };
  const ready = data.config.blob && data.config.key;
  const steps: [boolean, string][] = [
    [
      data.db === 'ok',
      data.db === 'ok'
        ? L('Asl baza ishlayapti', 'The original database works', 'Основная база работает')
        : L(
            'Asl baza hozir to‘xtatilgan — zaxiraga faqat Firestore qismi tushadi',
            'The original database is down — backups hold only the Firestore part',
            'Основная база остановлена — в копию попадёт только часть Firestore',
          ),
    ],
    [
      data.config.blob,
      data.config.blob
        ? L(
            'Vercel Blob xotirasi ulangan',
            'Vercel Blob storage is connected',
            'Хранилище Vercel Blob подключено',
          )
        : L(
            'Vercel Blob xotirasi ulanmagan',
            'Vercel Blob storage is not connected',
            'Хранилище Vercel Blob не подключено',
          ),
    ],
    [
      data.config.key,
      data.config.key
        ? L(
            'Shifrlash kaliti bor (CRON_SECRET)',
            'Encryption key is set (CRON_SECRET)',
            'Ключ шифрования задан (CRON_SECRET)',
          )
        : L('CRON_SECRET qo‘shilmagan', 'CRON_SECRET is not set', 'CRON_SECRET не задан'),
    ],
  ];

  return (
    <div className="bo-live bo-app bo-backup">
      {data.demo && (
        <p className="bo-hint">
          {L(
            'Demo: haqiqiy baza emas, namunaviy ma’lumot saqlanadi.',
            'Demo: sample data, not the real database.',
            'Демо: сохраняются примерные данные, а не настоящая база.',
          )}
        </p>
      )}
      <ul className="bo-app-steps">
        {steps.map(([ok, text]) => (
          <li key={text} className={ok ? 'is-ok' : 'is-todo'}>
            {ok ? <Check size={18} aria-hidden="true" /> : <X size={18} aria-hidden="true" />}
            {text}
          </li>
        ))}
      </ul>

      <section className="bo-backup-card">
        <h3>{L('Hozir yuklab olish', 'Download now', 'Скачать сейчас')}</h3>
        <p className="bo-hint">
          {L(
            'Butun baza bitta .json.gz faylga yig‘iladi. Uni kompyuteringizda yoki fleshkada saqlang — haftada bir marta olib qo‘yish kifoya.',
            'The whole database goes into one .json.gz file. Keep it on your computer or a flash drive — once a week is enough.',
            'Вся база собирается в один файл .json.gz. Храните его на компьютере или флешке — достаточно раз в неделю.',
          )}
        </p>
        <ul className="bo-backup-has">
          <li>
            {L(
              'Foydalanuvchilar bazasi: hisoblar, ballar, sozlamalar, shuningdek yuklangan rasmlar, to‘lov cheklari, kutubxona PDF’lari va xizmat fayllari (ular shu bazada saqlanadi)',
              'User database: accounts, points, settings, plus uploaded pictures, payment receipts, library PDFs and service files (they are stored in this database)',
              'База пользователей: аккаунты, баллы, настройки, а также загруженные картинки, чеки, PDF библиотеки и файлы услуг (они хранятся в этой базе)',
            )}
          </li>
          <li>
            {L(
              'Firestore: kurslar, darslar, testlar va natijalar',
              'Firestore: courses, lessons, quizzes and results',
              'Firestore: курсы, уроки, тесты и результаты',
            )}
          </li>
          <li>
            {L(
              'Kirish tizimi: Google bilan kirganlar ro‘yxati (parollarsiz)',
              'Sign-in: the list of people who sign in with Google (no passwords)',
              'Вход: список тех, кто входит через Google (без паролей)',
            )}
          </li>
          <li>
            {L(
              'Faylga tushmaydi: PIN va parol izlari, tokenlar, bildirishnoma kalitlari. Yangi bazada foydalanuvchilar parolni qayta o‘rnatadi.',
              'Not included: PIN and password hashes, tokens, notification keys. Users set a new password on the new database.',
              'Не попадает в файл: хеши PIN и паролей, токены, ключи уведомлений. В новой базе пользователи задают пароль заново.',
            )}
          </li>
        </ul>
        <Button disabled={!!loading} onClick={() => download()}>
          <Download size={18} aria-hidden="true" />
          {loading === 'now'
            ? L('Yig‘ilmoqda…', 'Collecting…', 'Собираем…')
            : L('Zaxirani yuklab olish', 'Download the backup', 'Скачать копию')}
        </Button>
      </section>

      <section className="bo-backup-card">
        <h3>{L('Har kungi avtomatik zaxira', 'Daily automatic backup', 'Ежедневная автокопия')}</h3>
        {ready ? (
          <>
            <p className="bo-hint">
              {L(
                `Har kuni tunda (02:40) baza Google’dan tashqarida — Vercel Blob’da shifrlangan holda saqlanadi. Oxirgi ${data.keep} ta to‘liq nusxa turadi. Biror qism o‘qilmasa nusxa «qisman» bo‘ladi: u alohida saqlanadi (oxirgi ${data.keepPartial} tasi) va to‘liq nusxani o‘chirmaydi.`,
                `Every night (02:40) the database is saved outside Google — encrypted in Vercel Blob. The last ${data.keep} full copies are kept. If a part cannot be read, the copy is “partial”: it is kept separately (last ${data.keepPartial}) and never removes a full copy.`,
                `Каждую ночь (02:40) база сохраняется вне Google — в Vercel Blob в зашифрованном виде. Хранятся последние ${data.keep} полных копий. Если часть не прочитана, копия «частичная»: она хранится отдельно (последние ${data.keepPartial}) и не удаляет полную.`,
              )}
            </p>
            <Button
              variant="secondary"
              disabled={!!busy}
              onClick={() =>
                act(
                  { op: 'run' },
                  'run',
                  L('Zaxira saqlandi', 'Backup saved', 'Копия сохранена'),
                ).catch(() => {})
              }
            >
              <CloudUpload size={18} aria-hidden="true" />
              {busy === 'run'
                ? L('Saqlanmoqda…', 'Saving…', 'Сохраняем…')
                : L('Hozir zaxiralash', 'Back up now', 'Сохранить сейчас')}
            </Button>
            <p className="bo-hint" data-last-full>
              {data.lastFull
                ? L('Oxirgi to‘liq nusxa: ', 'Last full copy: ', 'Последняя полная копия: ') +
                  when(data.lastFull.at)
                : L('To‘liq nusxa hali yo‘q.', 'No full copy yet.', 'Полной копии пока нет.')}
            </p>
            {data.error && (
              <p className="bo-hint bo-bad" role="alert">
                {data.error}
              </p>
            )}
            {data.backups.length ? (
              <ul className="bo-backup-list">
                {data.backups.map((b) => (
                  <li key={b.url}>
                    <span>
                      <b>{when(b.at)}</b>
                      <small>
                        {size(b.size)}
                        {!b.complete && ' · ' + L('qisman', 'partial', 'частичная')}
                      </small>
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!!loading}
                      onClick={() => download(b.url)}
                    >
                      <Download size={16} aria-hidden="true" />
                      {loading === b.url
                        ? L('Ochilmoqda…', 'Opening…', 'Открываем…')
                        : L('Yuklab olish', 'Download', 'Скачать')}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="bo-hint">
                {L(
                  'Hali saqlangan zaxira yo‘q — birinchisi bugun tunda yoki «Hozir zaxiralash» bosilganda paydo bo‘ladi.',
                  'No saved backups yet — the first appears tonight or after “Back up now”.',
                  'Сохранённых копий пока нет — первая появится ночью или после «Сохранить сейчас».',
                )}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="bo-hint">
              {L(
                'Yoqish uchun Vercel’da bir marta 3 ta qadam (5 daqiqa):',
                'To turn it on, do 3 steps in Vercel once (5 minutes):',
                'Чтобы включить, один раз сделайте 3 шага в Vercel (5 минут):',
              )}
            </p>
            <ol className="bo-backup-setup">
              <li>
                {L(
                  'Vercel → loyiha → Storage → Create → Blob (Public) → loyihaga ulang (Connect). Kalit o‘zi qo‘shiladi.',
                  'Vercel → project → Storage → Create → Blob (Public) → Connect it to the project. The token is added for you.',
                  'Vercel → проект → Storage → Create → Blob (Public) → подключите к проекту (Connect). Токен добавится сам.',
                )}
              </li>
              <li>
                {L(
                  'Settings → Environment Variables → CRON_SECRET: kamida 16 belgili tasodifiy so‘z. Nusxasini xavfsiz joyda saqlang — bu zaxiralarni ochish kaliti.',
                  'Settings → Environment Variables → CRON_SECRET: a random word of 16+ characters. Keep a copy somewhere safe — it is the key that opens the backups.',
                  'Settings → Environment Variables → CRON_SECRET: случайное слово от 16 символов. Сохраните копию в надёжном месте — это ключ к копиям.',
                )}
              </li>
              <li>
                {L(
                  'Deployments → oxirgisi → Redeploy (saytni qayta chiqarish).',
                  'Deployments → the latest → Redeploy.',
                  'Deployments → последний → Redeploy.',
                )}
              </li>
            </ol>
          </>
        )}
      </section>
      <p className="bo-hint">
        {L(
          '🔒 Zaxirada foydalanuvchilarning shaxsiy ma’lumotlari bor. Faylni hech kimga yubormang va ochiq joyga qo‘ymang.',
          '🔒 Backups contain users’ personal data. Do not send the file to anyone or put it in a public place.',
          '🔒 В копии есть личные данные пользователей. Никому не отправляйте файл и не выкладывайте его в открытый доступ.',
        )}
      </p>
    </div>
  );
}
