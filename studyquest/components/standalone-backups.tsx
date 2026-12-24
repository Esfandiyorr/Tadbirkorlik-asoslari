'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CloudUpload, Download, ShieldAlert, ShieldCheck } from 'lucide-react';
import { tr } from '@/lib/points';
import { useApp } from './provider';
import { navigate, settingsPath } from './nav';
import { Button } from './ui/button';
import { api, type ApiFailure } from './standalone-account';
import type { BackupsView } from '@/lib/server/unistay/backups';

/* 💾 Mustaqil (UZCLOUD) rejim: administrator uchun «Zaxiralar» (modul `backups`, app/api/backups).
   Oxirgi muvaffaqiyatli zaxira, manbalar, hajm, tiklash sinovi va xato ko'rinadi. Arxivni yuklab olish uchun
   parol va ikki bosqichli kirish kodi qayta so'raladi, har urinish audit jurnaliga yoziladi. Arxiv shifrlangan:
   uni faqat egasidagi yopiq kalit ochadi. */

const mb = (n: number | null | undefined) =>
  n === null || n === undefined
    ? '—'
    : n >= 1048576
      ? (n / 1048576).toFixed(1) + ' MB'
      : Math.max(1, Math.round(n / 1024)) + ' KB';

export function StandaloneBackups() {
  const { data: site, lang } = useApp();
  const L = useCallback(
    (uz: string, en: string, ru: string) => tr(lang, uz, en, ru),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  );
  const when = (ms: number | null | undefined) =>
    ms
      ? new Date(ms).toLocaleString(lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
          timeZone: 'Asia/Tashkent',
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '—';
  const [data, setData] = useState<BackupsView | null>(null);
  const [error, setError] = useState('');
  const [mfa, setMfa] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [downloadError, setDownloadError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await api<BackupsView>('/api/backups'));
      setError('');
    } catch (e) {
      if ((e as ApiFailure).code === 'MFA_REQUIRED') setMfa(true);
      else setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async () => {
    setBusy(true);
    setNote('');
    try {
      const r = await api<{ queued: boolean }>('/api/backups', 'POST', { action: 'run' });
      setNote(
        r.queued
          ? L(
              'Zaxira navbatga qo‘yildi. Bir necha daqiqada jurnalda paydo bo‘ladi.',
              'Backup queued. It will appear in the log in a few minutes.',
              'Копия поставлена в очередь. Через несколько минут появится в журнале.',
            )
          : L('Zaxira allaqachon navbatda.', 'A backup is already queued.', 'Копия уже в очереди.'),
      );
      await load();
    } catch (e) {
      setNote((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const download = async (e: FormEvent) => {
    e.preventDefault();
    setDownloadError('');
    setBusy(true);
    try {
      const r = await fetch('/api/backups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'download', archive: pick, password, code }),
        cache: 'no-store',
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error);
      const href = URL.createObjectURL(await r.blob());
      const a = document.createElement('a');
      a.href = href;
      a.download = pick;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
      setPick('');
      setPassword('');
      setCode('');
    } catch (err) {
      setDownloadError(
        (err as Error).message || L('Yuklab bo‘lmadi.', 'Download failed.', 'Не удалось скачать.'),
      );
    } finally {
      setBusy(false);
    }
  };

  if (mfa)
    return (
      <section className="panel feature-closed" role="status" data-backups="mfa">
        <h1>
          🔐{' '}
          {L('Ikki bosqichli kirish kerak', 'Two-step sign-in required', 'Нужен двухэтапный вход')}
        </h1>
        <p>
          {L(
            'Zaxiralarni ko‘rish uchun avval profilda ikki bosqichli kirishni yoqing.',
            'To see backups, first turn on two-step sign-in in your profile.',
            'Чтобы видеть копии, сначала включите двухэтапный вход в профиле.',
          )}
        </p>
        <Button onClick={() => navigate(settingsPath(site))}>
          {L('Profilga o‘tish', 'Open profile', 'Открыть профиль')}
        </Button>
      </section>
    );
  if (error)
    return (
      <p className="error-state" role="alert">
        {error}
      </p>
    );
  if (!data) return <div className="skeleton h-64" />;

  const s = data.settings;
  const stateText = {
    ok: L('Zaxira ishlayapti', 'Backups are working', 'Резервное копирование работает'),
    stale: L(
      `So‘nggi ${data.staleHours} soatda to‘liq zaxira yo‘q`,
      `No full backup in the last ${data.staleHours} hours`,
      `Нет полной копии за последние ${data.staleHours} часов`,
    ),
    failed: L(
      'Oxirgi zaxira bajarilmadi yoki qisman bo‘ldi',
      'The last backup failed or was partial',
      'Последняя копия не удалась или частичная',
    ),
    off: L('Zaxira sozlanmagan', 'Backups are not set up', 'Резервное копирование не настроено'),
  }[data.state];
  const statusName = (x: string) =>
    ({
      ok: L('to‘liq', 'full', 'полная'),
      partial: L('qisman', 'partial', 'частичная'),
      failed: L('xato', 'failed', 'ошибка'),
      running: L('bajarilmoqda', 'running', 'выполняется'),
    })[x] || x;
  const last = data.last;

  return (
    <div className="accounts-page backups-page" data-backups={data.state}>
      <div className="page-heading">
        <div>
          <span className="eyebrow">{L('ADMIN', 'ADMIN', 'АДМИН')}</span>
          <h1>{L('Zaxiralar', 'Backups', 'Резервные копии')}</h1>
        </div>
      </div>

      <section
        className={'panel profile-card backup-state is-' + data.state}
        data-card="state"
        role={data.state === 'ok' ? undefined : 'alert'}
      >
        <h2>
          {data.state === 'ok' ? (
            <ShieldCheck size={20} aria-hidden="true" />
          ) : (
            <ShieldAlert size={20} aria-hidden="true" />
          )}{' '}
          {stateText}
        </h2>
        <dl className="backup-facts">
          <dt>{L('Oxirgi to‘liq zaxira', 'Last full backup', 'Последняя полная копия')}</dt>
          <dd data-fact="last-ok">{when(data.lastOk?.finishedAt)}</dd>
          <dt>{L('Tiklash sinovi', 'Restore test', 'Проверка восстановления')}</dt>
          <dd data-fact="restore">
            {data.restore
              ? when(data.restore.at) +
                ' · ' +
                (data.restore.status === 'ok'
                  ? L('mos', 'matched', 'совпало')
                  : L('farq bor', 'mismatch', 'есть расхождения')) +
                (data.restore.ms !== null ? ' · ' + (data.restore.ms / 1000).toFixed(1) + ' s' : '')
              : L('hali o‘tkazilmagan', 'not done yet', 'ещё не проводилась')}
          </dd>
          {last?.error && (
            <>
              <dt>{L('Xato', 'Error', 'Ошибка')}</dt>
              <dd data-fact="error">{last.error}</dd>
            </>
          )}
        </dl>
        {data.state !== 'ok' && (
          <p className="muted">
            {s.alert
              ? L(
                  'Mas’ul shaxsga xat yuboriladi (kuniga bir marta).',
                  'The responsible person is emailed (once a day).',
                  'Ответственному отправляется письмо (раз в день).',
                )
              : L(
                  'Xat yuborish sozlanmagan: bu sahifani va /api/health ni kuzatib boring.',
                  'Email alerts are not set up: watch this page and /api/health.',
                  'Письма не настроены: следите за этой страницей и /api/health.',
                )}
          </p>
        )}
        <Button disabled={busy || !s.configured || data.running} onClick={run}>
          <CloudUpload size={18} aria-hidden="true" />
          {data.running
            ? L('Zaxira bajarilmoqda…', 'Backup in progress…', 'Идёт копирование…')
            : L('Hozir zaxiralash', 'Back up now', 'Сохранить сейчас')}
        </Button>
        {note && (
          <p className="muted" role="status">
            {note}
          </p>
        )}
      </section>

      <section className="panel profile-card" data-card="settings">
        <h2>{L('Sozlamalar', 'Settings', 'Настройки')}</h2>
        <ul className="backup-checks">
          <li className={s.key === 'ok' ? 'is-ok' : 'is-bad'}>
            {s.key === 'ok'
              ? L(
                  'Shifr kaliti: ochiq kalit izi ',
                  'Encryption: public key ',
                  'Шифр: открытый ключ ',
                ) + s.keyId
              : s.key === 'bad'
                ? L(
                    'UNISTAY_BACKUP_PUBLIC_KEY noto‘g‘ri',
                    'UNISTAY_BACKUP_PUBLIC_KEY is invalid',
                    'UNISTAY_BACKUP_PUBLIC_KEY неверный',
                  )
                : L(
                    'Shifr kaliti qo‘yilmagan (UNISTAY_BACKUP_PUBLIC_KEY)',
                    'No encryption key (UNISTAY_BACKUP_PUBLIC_KEY)',
                    'Нет ключа шифрования (UNISTAY_BACKUP_PUBLIC_KEY)',
                  )}
          </li>
          <li className={s.copy ? 'is-ok' : 'is-bad'}>
            {s.copy
              ? L('Ikkinchi joyga nusxa: yoqilgan', 'Second copy: on', 'Вторая копия: включена')
              : L('Ikkinchi joy sozlanmagan', 'No second location', 'Второе место не настроено')}
          </li>
          <li className="is-ok">
            {L('Har kuni ', 'Daily at ', 'Ежедневно в ') +
              s.time +
              L(' (Toshkent) · saqlash: ', ' (Tashkent) · keep: ', ' (Ташкент) · хранение: ') +
              s.keep}
          </li>
          <li className={s.alert ? 'is-ok' : 'is-bad'}>
            {s.alert
              ? L(
                  'Xato bo‘lsa mas’ulga xat',
                  'Failures are emailed',
                  'Об ошибках сообщается письмом',
                )
              : L(
                  'Xatoda xat yuborilmaydi (pochta yoki manzil yo‘q)',
                  'No failure emails (mail or address not set)',
                  'Письма об ошибках не отправляются',
                )}
          </li>
        </ul>
        <p className="muted">
          {L(
            'Yopiq kalit serverda saqlanmaydi. Arxivni ochish va tiklash — docs/unistay/UZCLOUD.md, «Zaxira».',
            'The private key is not kept on the server. Opening and restoring: docs/unistay/UZCLOUD.md, “Backup”.',
            'Закрытый ключ не хранится на сервере. Открытие и восстановление: docs/unistay/UZCLOUD.md.',
          )}
        </p>
      </section>

      {last && (
        <section className="panel profile-card" data-card="last">
          <h2>{L('Oxirgi urinish', 'Last run', 'Последний запуск')}</h2>
          <dl className="backup-facts">
            <dt>{L('Vaqt', 'Time', 'Время')}</dt>
            <dd>{when(last.startedAt)}</dd>
            <dt>{L('Natija', 'Result', 'Результат')}</dt>
            <dd data-fact="status">{statusName(last.status)}</dd>
            <dt>{L('Manbalar', 'Sources', 'Источники')}</dt>
            <dd data-fact="sources">
              {last.sources.tables} {L('jadval', 'tables', 'таблиц')}, {last.sources.rows ?? '—'}{' '}
              {L('qator', 'rows', 'строк')} · {L('hisoblar', 'accounts', 'аккаунты')}:{' '}
              {last.sources.accounts ?? '—'} · {L('ballar', 'scores', 'баллы')}:{' '}
              {last.sources.scores ?? '—'} · {L('fayllar', 'files', 'файлы')}:{' '}
              {last.sources.files
                ? last.sources.files.count + ' (' + mb(last.sources.files.bytes) + ')'
                : '—'}
              {last.sources.files?.missing
                ? ' · ' + L('yo‘q: ', 'missing: ', 'нет: ') + last.sources.files.missing
                : ''}
            </dd>
            <dt>{L('Hajm', 'Size', 'Размер')}</dt>
            <dd data-fact="size">{mb(last.size)}</dd>
            <dt>SHA-256</dt>
            <dd>
              <code>{last.sha256 ? last.sha256.slice(0, 16) + '…' : '—'}</code>
            </dd>
            <dt>{L('Ikkinchi nusxa', 'Second copy', 'Вторая копия')}</dt>
            <dd>
              {last.copy === 'ok'
                ? L('ko‘chirildi, SHA-256 mos', 'copied, SHA-256 matches', 'скопирована')
                : last.copy === 'failed'
                  ? L('ko‘chmadi', 'failed', 'не удалось')
                  : L('sozlanmagan', 'not set', 'не настроено')}
            </dd>
          </dl>
        </section>
      )}

      <section className="panel profile-card" data-card="archives">
        <h2>{L('Arxivlar', 'Archives', 'Архивы')}</h2>
        {data.archives.length ? (
          <ul className="session-list backup-list">
            {data.archives.map((x) => (
              <li key={x.name} data-archive={x.name}>
                <div>
                  <b>{when(x.at)}</b>
                  <small>
                    {mb(x.size)}
                    {!x.complete && ' · ' + L('qisman', 'partial', 'частичная')}
                    {x.copied && ' · ' + L('2-joyda bor', 'in 2nd place', 'есть во 2-м месте')}
                  </small>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setPick(x.name);
                    setDownloadError('');
                  }}
                >
                  <Download size={16} aria-hidden="true" />
                  {L('Yuklab olish', 'Download', 'Скачать')}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{L('Hali arxiv yo‘q.', 'No archives yet.', 'Архивов пока нет.')}</p>
        )}
        {pick && (
          <form className="backup-confirm" onSubmit={download} data-confirm>
            <p>
              {L(
                'Tasdiqlang: parol va ikki bosqichli kirish kodi. Yuklab olish audit jurnaliga yoziladi.',
                'Confirm with your password and two-step code. The download is recorded in the audit log.',
                'Подтвердите паролем и кодом двухэтапного входа. Скачивание записывается в журнал аудита.',
              )}{' '}
              <code>{pick}</code>
            </p>
            <label>
              {L('Parol', 'Password', 'Пароль')}
              <input
                id="bk-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <label>
              {L('Ilovadagi kod', 'App code', 'Код из приложения')}
              <input
                id="bk-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </label>
            {downloadError && (
              <p className="form-error" role="alert">
                {downloadError}
              </p>
            )}
            <div className="backup-confirm-actions">
              <Button type="submit" disabled={busy || !password}>
                <Download size={16} aria-hidden="true" />
                {L('Yuklab olish', 'Download', 'Скачать')}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setPick('')}>
                {L('Bekor qilish', 'Cancel', 'Отмена')}
              </Button>
            </div>
          </form>
        )}
      </section>

      {data.runs.length > 0 && (
        <section className="panel profile-card" data-card="runs">
          <h2>{L('Jurnal', 'Log', 'Журнал')}</h2>
          <ul className="session-list">
            {data.runs.map((r) => (
              <li key={r.id} data-run={r.status}>
                <div>
                  <b>
                    {when(r.startedAt)} · {statusName(r.status)}
                    {r.manual ? ' · ' + L('qo‘lda', 'manual', 'вручную') : ''}
                  </b>
                  <small>
                    {mb(r.size)}
                    {r.error ? ' · ' + r.error : ''}
                  </small>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
