'use client';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import qrcode from 'qrcode-generator';
import { KeyRound, Laptop, Mail, ShieldCheck, Trash2 } from 'lucide-react';
import { tr } from '@/lib/points';
import { useApp } from './provider';
import { Button } from './ui/button';
import type { Vars } from '@/lib/cms/runtime';

/* 🛡 Mustaqil (UZCLOUD) rejim: profildagi «Xavfsizlik» bo'limi. Hammasi foydalanuvchining O'Z hisobi uchun —
   server har so'rovda seans egasini tekshiradi (app/api/account, app/api/auth/*). Maxfiylik va xavfsizlik
   pullik obunaga bog'liq emas. Reytingda ko'rinish — profildagi «Shaxsiy ma'lumotlar» kartasida. */

export type ApiFailure = Error & { code?: string; status?: number };

export async function api<T = Record<string, unknown>>(
  url: string,
  method = 'GET',
  body?: unknown,
): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const v = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(new Error(v.error || 'So‘rov bajarilmadi.'), {
      code: v.code,
      status: r.status,
    }) as ApiFailure;
  return v as T;
}

type Account = {
  name: string;
  login: string | null;
  role: string;
  email: string | null;
  emailVerified: boolean;
  rankingVisible: boolean;
  deletionRequestedAt: number | null;
  mfa: { enabled: boolean; recoveryLeft: number };
  mfaRequired: boolean;
  mailEnabled: boolean;
  sessionId: string;
};

function useL() {
  const { lang } = useApp();
  return useCallback(
    (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
      tr(lang, uz, en, ru, key, vars),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  );
}

const when = (ms: number, lang: string) =>
  new Date(ms).toLocaleString(lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export function StandaloneSecurity() {
  const { toast } = useApp();
  const [acc, setAcc] = useState<Account | null>(null);
  const load = useCallback(
    () =>
      api<Account>('/api/account')
        .then(setAcc)
        .catch((e: Error) => toast(e.message)),
    [toast],
  );
  useEffect(() => {
    void load();
  }, [load]);
  if (!acc) return null;
  return (
    <>
      <PasswordCard />
      <MfaCard acc={acc} reload={load} />
      <SessionsCard />
      <EmailCard acc={acc} set={setAcc} />
      <DeletionCard acc={acc} set={setAcc} />
    </>
  );
}

function PasswordCard() {
  const L = useL();
  const { toast } = useApp();
  const [current, setCurrent] = useState(''),
    [next, setNext] = useState(''),
    [repeat, setRepeat] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  return (
    <form
      className="panel profile-card"
      data-card="password"
      onSubmit={async (e) => {
        e.preventDefault();
        setError('');
        if (next !== repeat)
          return setError(
            L(
              'Yangi parollar mos kelmadi.',
              'The new passwords do not match.',
              'Пароли не совпадают.',
              'cabinet.new-passwords-do-not.error',
            ),
          );
        setBusy(true);
        try {
          await api('/api/auth/password', 'POST', { current, next });
          setCurrent('');
          setNext('');
          setRepeat('');
          toast(
            L(
              'Parol o‘zgartirildi. Boshqa qurilmalardan chiqildi.',
              'Password changed. Other devices were signed out.',
              'Пароль изменён. Другие устройства отключены.',
              'cabinet.password-changed-other-devices.message',
            ),
          );
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>
        <KeyRound size={18} aria-hidden="true" />{' '}
        {L('Parol', 'Password', 'Пароль', 'cabinet.password.title')}
      </h2>
      <label>
        {L('Joriy parol', 'Current password', 'Текущий пароль', 'cabinet.current-password.label')}
        <input
          className="input"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
      </label>
      <label>
        {L(
          'Yangi parol (kamida 10 belgi)',
          'New password (10+ characters)',
          'Новый пароль (от 10 символов)',
          'cabinet.new-password-10-characters.label',
        )}
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
      </label>
      <label>
        {L(
          'Yangi parolni takrorlang',
          'Repeat new password',
          'Повторите новый пароль',
          'cabinet.repeat-new-password.label',
        )}
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          value={repeat}
          onChange={(e) => setRepeat(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <Button disabled={busy || !current || !next}>
        {L(
          'Parolni almashtirish',
          'Change password',
          'Сменить пароль',
          'cabinet.change-password.button',
        )}
      </Button>
    </form>
  );
}

function Qr({ text }: { text: string }) {
  const src = useMemo(() => {
    try {
      const q = qrcode(0, 'M');
      q.addData(text);
      q.make();
      return q.createDataURL(5, 2);
    } catch {
      return '';
    }
  }, [text]);
  return src ? <img className="mfa-qr" src={src} alt="" width={180} height={180} /> : null;
}

function MfaCard({ acc, reload }: { acc: Account; reload: () => Promise<void> }) {
  const L = useL();
  const { toast } = useApp();
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null),
    [codes, setCodes] = useState<string[] | null>(null),
    [code, setCode] = useState(''),
    [off, setOff] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await f();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel profile-card" data-card="mfa">
      <h2>
        <ShieldCheck size={18} aria-hidden="true" />{' '}
        {L(
          'Ikki bosqichli kirish',
          'Two-step sign-in',
          'Двухэтапный вход',
          'cabinet.two-step-sign-in.title',
        )}
      </h2>
      {codes ? (
        <>
          <p className="muted">
            {L(
              'Yoqildi. Zaxira kodlarni hozir yozib oling yoki chop eting — ular faqat bir marta ko‘rsatiladi. Telefon yo‘qolsa, har bir kod bir marta kirishga yaraydi.',
              'Enabled. Write down or print these backup codes now — they are shown only once. If you lose your phone, each code works for one sign-in.',
              'Включено. Запишите резервные коды сейчас — они показываются один раз. Если потеряете телефон, каждый код подходит для одного входа.',
              'cabinet.enabled-write-down-print.text',
            )}
          </p>
          <ul className="mfa-codes" data-codes>
            {codes.map((c) => (
              <li key={c}>
                <code>{c}</code>
              </li>
            ))}
          </ul>
          <Button
            variant="outline"
            onClick={() => {
              setCodes(null);
              void reload();
            }}
          >
            {L('Yozib oldim', 'I saved them', 'Я сохранил(а)', 'cabinet.i-saved-them.button')}
          </Button>
        </>
      ) : acc.mfa.enabled ? (
        <>
          <p className="muted" data-mfa="on">
            {L(
              '✅ Yoqilgan. Zaxira kodlar qoldi: {recoveryLeft}.',
              '✅ Enabled. Backup codes left: {recoveryLeft}.',
              '✅ Включено. Осталось резервных кодов: {recoveryLeft}.',
              'cabinet.enabled-backup-codes-left.text',
              { recoveryLeft: acc.mfa.recoveryLeft },
            )}
          </p>
          {acc.mfaRequired ? (
            <p className="muted">
              {L(
                'Xodim hisoblarida majburiy — o‘chirib bo‘lmaydi. Telefon almashsa, administrator qayta sozlashga ruxsat beradi.',
                'Required for staff accounts and cannot be turned off. If you change phones, the administrator can reset it.',
                'Обязательно для сотрудников и не отключается. При смене телефона администратор может сбросить.',
                'cabinet.required-for-staff-accounts.text',
              )}
            </p>
          ) : off ? (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void run(async () => {
                  await api('/api/auth/mfa', 'DELETE', { code: code.trim() });
                  setCode('');
                  setOff(false);
                  toast(L('O‘chirildi', 'Turned off', 'Отключено', 'cabinet.turned-off.message'));
                  await reload();
                });
              }}
            >
              <label>
                {L(
                  'Ilovadagi kod yoki zaxira kod',
                  'App code or backup code',
                  'Код из приложения или резервный',
                  'cabinet.app-code-backup-code.label',
                )}
                <input
                  className="input"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </label>
              <Button variant="outline" disabled={busy}>
                {L('O‘chirish', 'Turn off', 'Отключить', 'cabinet.turn-off.button')}
              </Button>
            </form>
          ) : (
            <Button variant="outline" onClick={() => setOff(true)}>
              {L('O‘chirish', 'Turn off', 'Отключить', 'cabinet.turn-off-2.button')}
            </Button>
          )}
        </>
      ) : setup ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            void run(async () => {
              const v = await api<{ recoveryCodes: string[] }>('/api/auth/mfa', 'PATCH', {
                code: code.trim(),
              });
              setCode('');
              setSetup(null);
              setCodes(v.recoveryCodes);
            });
          }}
        >
          <p className="muted">
            {L(
              '1) Telefoningizdagi autentifikator ilovada (Google Authenticator, Microsoft Authenticator, Aegis va h.k.) QR kodni skanerlang yoki kalitni qo‘lda kiriting. 2) Ilova ko‘rsatgan 6 xonali kodni yozing.',
              '1) Scan the QR code in an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis, etc.) or enter the key manually. 2) Type the 6-digit code it shows.',
              '1) Отсканируйте QR-код в приложении-аутентификаторе (Google Authenticator, Microsoft Authenticator, Aegis и т. п.) или введите ключ вручную. 2) Введите 6-значный код.',
              'cabinet.1-scan-qr-code.text',
            )}
          </p>
          <Qr text={setup.uri} />
          <p className="mfa-secret">
            {L('Kalit', 'Key', 'Ключ', 'cabinet.key.text')}:{' '}
            <code data-secret>{setup.secret.replace(/(.{4})/g, '$1 ').trim()}</code>
          </p>
          <label>
            {L(
              'Ilovadagi kod',
              'Code from the app',
              'Код из приложения',
              'cabinet.code-from-app.label',
            )}
            <input
              className="input"
              autoComplete="one-time-code"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <Button disabled={busy || code.trim().length < 6}>
            {L('Yoqish', 'Turn on', 'Включить', 'cabinet.turn-on.button')}
          </Button>
        </form>
      ) : (
        <>
          <p className="muted">
            {acc.mfaRequired
              ? L(
                  '⚠️ Xodim hisobi: foydalanuvchilar ma’lumotlarini ko‘rish uchun ikki bosqichli kirish majburiy. Hozir yoqing.',
                  '⚠️ Staff account: two-step sign-in is required to see user data. Turn it on now.',
                  '⚠️ Аккаунт сотрудника: для доступа к данным пользователей нужен двухэтапный вход. Включите его.',
                  'cabinet.staff-account-two-step.text',
                )
              : L(
                  'Parolga qo‘shimcha ravishda telefondagi ilova kodi so‘raladi. Ixtiyoriy va bepul.',
                  'Besides your password, a code from a phone app is asked. Optional and free.',
                  'Кроме пароля запрашивается код из приложения на телефоне. По желанию и бесплатно.',
                  'cabinet.besides-password-code-from.text',
                )}
          </p>
          <Button
            disabled={busy}
            onClick={() =>
              void run(async () =>
                setSetup(await api<{ secret: string; uri: string }>('/api/auth/mfa', 'PUT')),
              )
            }
          >
            {L('Sozlash', 'Set up', 'Настроить', 'cabinet.set-up.button')}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}

type Session = {
  id: string;
  device: string;
  createdAt: number;
  lastSeenAt: number;
  current: boolean;
};

function SessionsCard() {
  const L = useL();
  const { lang, toast, logout } = useApp();
  const [list, setList] = useState<Session[] | null>(null);
  const load = useCallback(
    () =>
      api<{ sessions: Session[] }>('/api/auth/sessions')
        .then((v) => setList(v.sessions))
        .catch((e: Error) => toast(e.message)),
    [toast],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const end = async (body: Record<string, unknown>, current = false) => {
    try {
      await api('/api/auth/sessions', 'DELETE', body);
      if (current) return void logout();
      toast(L('Chiqildi', 'Signed out', 'Выход выполнен', 'cabinet.signed-out.message'));
      await load();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  if (!list) return null;
  return (
    <section className="panel profile-card" data-card="sessions">
      <h2>
        <Laptop size={18} aria-hidden="true" />{' '}
        {L('Qurilmalar', 'Devices', 'Устройства', 'cabinet.devices.title')}
      </h2>
      <ul className="session-list">
        {list.map((s) => (
          <li key={s.id} data-session={s.current ? 'current' : 'other'}>
            <div>
              <b>{s.device}</b>
              {s.current && (
                <span className="session-now">
                  {L('shu qurilma', 'this device', 'это устройство', 'cabinet.this-device.text')}
                </span>
              )}
              <small>
                {L('Oxirgi faollik', 'Last active', 'Активность', 'cabinet.last-active.text')}:{' '}
                {when(s.lastSeenAt, lang)}
              </small>
            </div>
            <Button size="sm" variant="outline" onClick={() => void end({ id: s.id }, s.current)}>
              {L('Chiqish', 'Sign out', 'Выйти', 'cabinet.sign-out.button')}
            </Button>
          </li>
        ))}
      </ul>
      {list.length > 1 && (
        <Button variant="outline" onClick={() => void end({ others: true })}>
          {L(
            'Boshqa qurilmalardan chiqish',
            'Sign out other devices',
            'Выйти на других устройствах',
            'cabinet.sign-out-other-devices.button',
          )}
        </Button>
      )}
    </section>
  );
}

function EmailCard({ acc, set }: { acc: Account; set: (a: Account) => void }) {
  const L = useL();
  const { toast } = useApp();
  const [email, setEmail] = useState(''),
    [sent, setSent] = useState(''),
    [error, setError] = useState('');
  const post = async (body: Record<string, unknown>) => {
    setError('');
    try {
      set(await api<Account>('/api/account', 'POST', body));
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  };
  return (
    <section className="panel profile-card" data-card="email">
      <h2>
        <Mail size={18} aria-hidden="true" />{' '}
        {L('E-pochta', 'Email', 'E-mail', 'cabinet.email.title')}
      </h2>
      <p className="muted">
        {acc.email
          ? (acc.emailVerified ? '✅ ' : '') + acc.email
          : L(
              'Parolni unutsangiz, tiklash havolasi shu manzilga keladi. Ixtiyoriy.',
              'If you forget your password, a reset link comes here. Optional.',
              'Если забудете пароль, ссылка для сброса придёт сюда. По желанию.',
              'cabinet.if-forget-password-reset.text',
            )}
      </p>
      {!acc.mailEnabled ? (
        <p className="muted">
          {L(
            'Pochta yuborish hozircha ulanmagan. Parolni unutsangiz, o‘qituvchi yoki administrator bir martalik havola beradi.',
            'Email sending is not connected yet. If you forget your password, your teacher or the administrator gives you a one-time link.',
            'Отправка почты пока не подключена. Если забудете пароль, преподаватель или администратор выдаст одноразовую ссылку.',
            'cabinet.email-sending-not-connected.text',
          )}
        </p>
      ) : sent ? (
        <p className="muted" role="status">
          {L(
            '{sent} manziliga tasdiqlash havolasi yuborildi (24 soat ishlaydi).',
            'A confirmation link was sent to {sent} (valid 24 hours).',
            'Ссылка для подтверждения отправлена на {sent} (действует 24 часа).',
            'cabinet.confirmation-link-was-sent.text',
            { sent },
          )}
        </p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await post({ action: 'email', email })) {
              setSent(email.trim());
              setEmail('');
            }
          }}
        >
          <label>
            {acc.email
              ? L('Yangi manzil', 'New address', 'Новый адрес', 'cabinet.new-address.label')
              : L(
                  'E-pochta manzili',
                  'Email address',
                  'Адрес e-mail',
                  'cabinet.email-address.label',
                )}
            <input
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <Button disabled={!email.includes('@')}>
            {L(
              'Tasdiqlash havolasini yuborish',
              'Send confirmation link',
              'Отправить ссылку',
              'cabinet.send-confirmation-link.button',
            )}
          </Button>
        </form>
      )}
      {acc.email && (
        <Button
          variant="outline"
          onClick={async () => {
            if (await post({ action: 'removeEmail' }))
              toast(
                L(
                  'E-pochta olib tashlandi',
                  'Email removed',
                  'E-mail удалён',
                  'cabinet.email-removed.message',
                ),
              );
          }}
        >
          {L(
            'E-pochtani olib tashlash',
            'Remove email',
            'Удалить e-mail',
            'cabinet.remove-email.button',
          )}
        </Button>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}

function DeletionCard({ acc, set }: { acc: Account; set: (a: Account) => void }) {
  const L = useL();
  const { lang } = useApp();
  const [sure, setSure] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  if (acc.role === 'admin') return null;
  const act = async (action: 'requestDeletion' | 'cancelDeletion') => {
    setBusy(true);
    setError('');
    try {
      set(await api<Account>('/api/account', 'POST', { action }));
      setSure(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel profile-card" data-card="deletion">
      <h2>
        <Trash2 size={18} aria-hidden="true" />{' '}
        {L(
          'Hisobni o‘chirish',
          'Delete account',
          'Удаление аккаунта',
          'cabinet.delete-account.title',
        )}
      </h2>
      {acc.deletionRequestedAt ? (
        <>
          <p className="muted" data-deletion="open">
            {L(
              'So‘rov yuborilgan ({when}). Administrator tasdiqlaguncha hisob ishlaydi.',
              'Request sent ({when}). The account works until the administrator confirms.',
              'Запрос отправлен ({when}). Аккаунт работает до подтверждения администратором.',
              'cabinet.request-sent-account-works.text',
              { when: when(acc.deletionRequestedAt, lang) },
            )}
          </p>
          <Button variant="outline" disabled={busy} onClick={() => void act('cancelDeletion')}>
            {L(
              'So‘rovni bekor qilish',
              'Cancel request',
              'Отменить запрос',
              'cabinet.cancel-request.button',
            )}
          </Button>
        </>
      ) : (
        <>
          <p className="muted">
            {L(
              'Tasdiqlangach ism, login, e-pochta, parol, fayllar va seanslar o‘chiriladi. Baholar guruh statistikasi uchun ismsiz qoladi.',
              'Once confirmed, your name, login, email, password, files and sessions are deleted. Grades stay without your name for group statistics.',
              'После подтверждения удаляются имя, логин, e-mail, пароль, файлы и сеансы. Оценки остаются без имени для статистики группы.',
              'cabinet.once-confirmed-name-login.text',
            )}
          </p>
          <label className="checkbox-label">
            <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
            {L(
              'Tushundim, o‘chirishni so‘rayman',
              'I understand and want deletion',
              'Понимаю, прошу удалить',
              'cabinet.i-understand-want-deletion.label',
            )}
          </label>
          <Button
            variant="outline"
            disabled={!sure || busy}
            onClick={() => void act('requestDeletion')}
          >
            {L(
              'O‘chirishni so‘rash',
              'Request deletion',
              'Запросить удаление',
              'cabinet.request-deletion.button',
            )}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </section>
  );
}
