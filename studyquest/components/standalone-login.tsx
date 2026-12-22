'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import { LoginArt } from './cms/brand';
import { useApp } from './provider';
import type { Vars } from '@/lib/cms/runtime';

/* 🔐 Mustaqil (UZCLOUD) rejimdagi kirish oynasi: login va parol. Hisobni o'qituvchi yoki administrator yaratadi
   va bir martalik taklif havolasini beradi — ro'yxatdan o'tish, Google bilan kirish va eski talaba tizimi bu
   rejimda yo'q. Parol faqat /api/auth/session ga yuboriladi, brauzerda saqlanmaydi.
   Qadamlar: login → (xodimda yoki 2FA yoqqan talabada) autentifikator kodi; «Parolni unutdingizmi?» → e-pochtaga
   tiklash havolasi (pochta ulanmagan bo'lsa — o'qituvchidan havola so'rash haqida xabar). */

type Step = 'login' | 'mfa' | 'forgot';

function Frame({ onClose, children }: { onClose?: () => void; children: ReactNode }) {
  const { lang, setLang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const close = () => (onClose ? onClose() : (location.hash = 'courses'));
  return (
    <main className="la-page la-step-login" data-auth="standalone">
      <header className="la-top">
        {onClose ? (
          <button
            type="button"
            className="la-close"
            aria-label={L('Yopish', 'Close', 'Закрыть', 'login.close-2.aria')}
            onClick={close}
          >
            <X size={20} />
          </button>
        ) : (
          <span />
        )}
        <div
          className="la-langs"
          role="group"
          aria-label={L('Til', 'Language', 'Язык', 'login.language-2.aria')}
        >
          {(
            [
              ['uz', 'UZ', 'O‘zbekcha'],
              ['en', 'ENG', 'English'],
              ['ru', 'RUS', 'Русский'],
            ] as const
          ).map(([id, short, name]) => (
            <button
              key={id}
              type="button"
              lang={id}
              aria-label={name}
              aria-pressed={lang === id}
              className={lang === id ? 'on' : ''}
              onClick={() => setLang(id as Lang)}
            >
              {short}
            </button>
          ))}
        </div>
      </header>
      <div className="la-column">
        <h1 className="la-brand">
          <span className="la-www">www.</span>tadbirkorlik-asoslari
          <span className="la-uz">.uz</span>
        </h1>
        <LoginArt />
        {children}
      </div>
    </main>
  );
}

const message = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

export function StandaloneLogin({ onClose }: { onClose?: () => void }) {
  const { lang, passwordLogin, completeMfa } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [step, setStep] = useState<Step>('login'),
    [login, setLogin] = useState(''),
    [password, setPassword] = useState(''),
    [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const done = () => {
    if (onClose) onClose();
    else if (location.hash === '#login' || !location.hash) location.hash = 'home';
  };
  const go = (s: Step) => {
    setStep(s);
    setError('');
    setNotice('');
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (login.trim().length < 3 || !password)
      return setError(
        L(
          'Login va parolni yozing.',
          'Enter your login and password.',
          'Введите логин и пароль.',
          'login.enter-login-password.error',
        ),
      );
    setBusy(true);
    setError('');
    try {
      const r = await passwordLogin(login.trim(), password);
      setPassword('');
      if (r.mfa) return go('mfa');
      done();
    } catch (err) {
      setError(
        message(
          err,
          L(
            'Kirish bajarilmadi.',
            'Sign-in failed.',
            'Вход не выполнен.',
            'login.sign-in-failed.error',
          ),
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  const submitCode = async (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 6)
      return setError(
        L(
          'Ilovadagi 6 xonali kodni yozing.',
          'Enter the 6-digit code from the app.',
          'Введите 6-значный код из приложения.',
          'login.enter-6-digit-code.error',
        ),
      );
    setBusy(true);
    setError('');
    try {
      await completeMfa(code.trim());
      setCode('');
      done();
    } catch (err) {
      setError(
        message(
          err,
          L(
            'Kod qabul qilinmadi.',
            'Code not accepted.',
            'Код не принят.',
            'login.code-not-accepted.error',
          ),
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  const submitForgot = async (e: FormEvent) => {
    e.preventDefault();
    if (login.trim().length < 3)
      return setError(
        L(
          'Login yoki e-pochtani yozing.',
          'Enter your login or email.',
          'Введите логин или e-mail.',
          'login.enter-login-email.error',
        ),
      );
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim() }),
        cache: 'no-store',
      });
      const v = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(v.error);
      setNotice(v.message || '');
    } catch (err) {
      setError(
        message(
          err,
          L(
            'So‘rov bajarilmadi.',
            'Request failed.',
            'Запрос не выполнен.',
            'login.request-failed.error',
          ),
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  if (step === 'mfa')
    return (
      <Frame onClose={onClose}>
        <form className="la-form" onSubmit={submitCode} noValidate data-step="mfa">
          <p className="la-hint">
            {L(
              'Ikki bosqichli kirish: autentifikator ilovadagi 6 xonali kodni yoki zaxira kodlardan birini yozing.',
              'Two-step sign-in: enter the 6-digit code from your authenticator app or one of your backup codes.',
              'Двухэтапный вход: введите 6-значный код из приложения-аутентификатора или один из резервных кодов.',
              'login.two-step-sign-in.text',
            )}
          </p>
          <div className="la-fields">
            <label className="la-sr" htmlFor="us-code">
              {L('Kod', 'Code', 'Код', 'login.code.label')}
            </label>
            <input
              id="us-code"
              className="la-input"
              autoComplete="one-time-code"
              inputMode="numeric"
              autoFocus
              spellCheck={false}
              placeholder="123 456"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="la-error">
              {error}
            </p>
          )}
          <button type="submit" className="la-submit" disabled={busy}>
            {busy
              ? L('Tekshirilmoqda…', 'Checking…', 'Проверка…', 'login.checking.button')
              : L('Tasdiqlash', 'Verify', 'Подтвердить', 'login.verify.button')}
          </button>
        </form>
        <button type="button" className="la-link" onClick={() => go('login')}>
          {L(
            'Boshqa hisob bilan kirish',
            'Use another account',
            'Войти в другой аккаунт',
            'login.use-another-account.button',
          )}
        </button>
      </Frame>
    );
  if (step === 'forgot')
    return (
      <Frame onClose={onClose}>
        <form className="la-form" onSubmit={submitForgot} noValidate data-step="forgot">
          <p className="la-hint">
            {L(
              'Login yoki tasdiqlangan e-pochtangizni yozing — e-pochtaga 30 daqiqa ishlaydigan tiklash havolasi yuboriladi.',
              'Enter your login or confirmed email — we will email you a reset link that works for 30 minutes.',
              'Введите логин или подтверждённый e-mail — на почту придёт ссылка для сброса, действующая 30 минут.',
              'login.enter-login-confirmed-email.text',
            )}
          </p>
          <div className="la-fields">
            <label className="la-sr" htmlFor="us-forgot">
              {L(
                'Login yoki e-pochta',
                'Login or email',
                'Логин или e-mail',
                'login.login-email.label',
              )}
            </label>
            <input
              id="us-forgot"
              className="la-input"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={L(
                'Login yoki e-pochta',
                'Login or email',
                'Логин или e-mail',
                'login.login-email.placeholder',
              )}
              value={login}
              onChange={(e) => setLogin(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="la-error">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="la-note">
              {notice}
            </p>
          )}
          {!notice && (
            <button type="submit" className="la-submit" disabled={busy}>
              {busy
                ? L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'login.sending.button')
                : L('Havola yuborish', 'Send link', 'Отправить ссылку', 'login.send-link.button')}
            </button>
          )}
        </form>
        <button type="button" className="la-link" onClick={() => go('login')}>
          {L(
            'Kirishga qaytish',
            'Back to sign-in',
            'Вернуться ко входу',
            'login.back-sign-in.button',
          )}
        </button>
      </Frame>
    );
  return (
    <Frame onClose={onClose}>
      <form className="la-form" onSubmit={submit} noValidate data-step="login">
        <div className="la-fields">
          <label className="la-sr" htmlFor="us-login">
            {L('Login', 'Login', 'Логин', 'login.login.label')}
          </label>
          <input
            id="us-login"
            className="la-input"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder={L('Login', 'Login', 'Логин', 'login.login.placeholder')}
            value={login}
            onChange={(e) => setLogin(e.target.value)}
          />
          <label className="la-sr" htmlFor="us-password">
            {L('Parol', 'Password', 'Пароль', 'login.password-2.label')}
          </label>
          <input
            id="us-password"
            className="la-input"
            type="password"
            autoComplete="current-password"
            placeholder={L('Parol', 'Password', 'Пароль', 'login.password-2.placeholder')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="la-error">
            {error}
          </p>
        )}
        <button type="submit" className="la-submit" disabled={busy}>
          {busy
            ? L('Kirilmoqda…', 'Signing in…', 'Вход…', 'login.signing-in.button')
            : L('Kirish', 'Log in', 'Войти', 'login.log-in-3.button')}
        </button>
      </form>
      <button type="button" className="la-link" onClick={() => go('forgot')}>
        {L(
          'Parolni unutdingizmi?',
          'Forgot your password?',
          'Забыли пароль?',
          'login.forgot-password.button',
        )}
      </button>
      <p className="la-hint">
        {L(
          'Login va birinchi kirish havolasini o‘qituvchi yoki administrator beradi.',
          'Your teacher or the administrator gives you a login and a first sign-in link.',
          'Логин и ссылку для первого входа выдаёт преподаватель или администратор.',
          'login.teacher-administrator-gives-login.text',
        )}
      </p>
    </Frame>
  );
}

/* 🔗 Bir martalik havola: #taklif=… (birinchi parol), #tiklash=… (yangi parol), #email=… (e-pochtani tasdiqlash).
   Kalit manzildan darhol olib tashlanadi (tarix, skrinshot va ulashishda qolmasin) va faqat POST bilan
   /api/auth/link ga yuboriladi. */
export const LINK_HASH = /^(taklif|tiklash|email)=([A-Za-z0-9_-]{10,100})$/;

export function StandaloneLink() {
  const { lang, refresh, completeMfa } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const link = useRef<{ kind: string; token: string } | null>(null),
    started = useRef(false);
  if (link.current === null && typeof location !== 'undefined') {
    const m = LINK_HASH.exec(location.hash.slice(1));
    link.current = m ? { kind: m[1], token: m[2] } : { kind: '', token: '' };
  }
  const [state, setState] = useState<
      'checking' | 'password' | 'done' | 'mfa' | 'emailDone' | 'bad'
    >('checking'),
    [password, setPassword] = useState(''),
    [repeat, setRepeat] = useState(''),
    [code, setCode] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const post = async (body: Record<string, unknown>) => {
    const r = await fetch('/api/auth/link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, token: link.current?.token }),
      cache: 'no-store',
    });
    const v = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(v.error || '');
    return v;
  };
  useEffect(() => {
    // bir marta (e-pochta havolasi birinchi so'rovdayoq ishlatiladi)
    if (started.current) return;
    started.current = true;
    // 🧹 kalit manzil satrida qolmaydi
    history.replaceState(null, '', location.pathname + location.search + '#havola');
    const l = link.current;
    if (!l?.token) return setState('bad');
    (async () => {
      try {
        if (l.kind === 'email') {
          await post({ action: 'email' });
          setState('emailDone');
        } else {
          await post({ action: 'check' });
          setState('password');
        }
      } catch (err) {
        setError(message(err, ''));
        setState('bad');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== repeat)
      return setError(
        L(
          'Parollar mos kelmadi.',
          'The passwords do not match.',
          'Пароли не совпадают.',
          'login.passwords-do-not-match.error',
        ),
      );
    setBusy(true);
    setError('');
    try {
      const v = await post({ action: 'password', password });
      setPassword('');
      setRepeat('');
      link.current = null;
      // 2FA yoqilgan hisob: parol yangilandi, kirish uchun ilovadagi kod ham kerak
      if (v.mfa) return setState('mfa');
      setState('done');
      await refresh();
      location.hash = 'home';
    } catch (err) {
      setError(
        message(err, L('Saqlanmadi.', 'Not saved.', 'Не сохранено.', 'login.not-saved.error')),
      );
    } finally {
      setBusy(false);
    }
  };
  const submitCode = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await completeMfa(code.trim());
      setCode('');
      location.hash = 'home';
    } catch (err) {
      setError(
        message(
          err,
          L(
            'Kod qabul qilinmadi.',
            'Code not accepted.',
            'Код не принят.',
            'login.code-not-accepted-2.error',
          ),
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  const first = link.current?.kind === 'taklif';
  return (
    <Frame>
      {state === 'checking' && (
        <p className="la-hint" role="status">
          {L(
            'Havola tekshirilmoqda…',
            'Checking the link…',
            'Проверяем ссылку…',
            'login.checking-link.text',
          )}
        </p>
      )}
      {state === 'bad' && (
        <>
          <p role="alert" className="la-error" data-link="bad">
            {error ||
              L(
                'Havola eskirgan yoki ishlatilgan. O‘qituvchidan yangisini so‘rang.',
                'This link has expired or was already used. Ask your teacher for a new one.',
                'Ссылка устарела или уже использована. Попросите новую у преподавателя.',
                'login.this-link-has-expired.text',
              )}
          </p>
          <a className="la-link" href="#login">
            {L('Kirish sahifasiga', 'Go to sign-in', 'Ко входу', 'login.go-sign-in.label')}
          </a>
        </>
      )}
      {state === 'emailDone' && (
        <>
          <p role="status" className="la-note" data-link="email">
            {L(
              '✅ E-pochta tasdiqlandi. Endi parolni unutsangiz, shu manzilga tiklash havolasi keladi.',
              '✅ Email confirmed. If you forget your password, a reset link will come to this address.',
              '✅ E-mail подтверждён. Если забудете пароль, ссылка для сброса придёт на этот адрес.',
              'login.email-confirmed-if-forget.text',
            )}
          </p>
          <a className="la-link" href="#profile">
            {L('Profilga', 'Go to profile', 'В профиль', 'login.go-profile.label')}
          </a>
        </>
      )}
      {state === 'mfa' && (
        <form className="la-form" onSubmit={submitCode} noValidate data-step="mfa">
          <p className="la-hint">
            {L(
              'Parol saqlandi. Kirish uchun autentifikator ilovadagi kodni yoki zaxira kodni yozing.',
              'Password saved. To sign in, enter the code from your authenticator app or a backup code.',
              'Пароль сохранён. Для входа введите код из приложения или резервный код.',
              'login.password-saved-sign-in.text',
            )}
          </p>
          <div className="la-fields">
            <label className="la-sr" htmlFor="us-link-code">
              {L('Kod', 'Code', 'Код', 'login.code-2.label')}
            </label>
            <input
              id="us-link-code"
              className="la-input"
              autoComplete="one-time-code"
              inputMode="numeric"
              autoFocus
              placeholder="123 456"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="la-error">
              {error}
            </p>
          )}
          <button type="submit" className="la-submit" disabled={busy}>
            {L('Tasdiqlash', 'Verify', 'Подтвердить', 'login.verify-2.button')}
          </button>
        </form>
      )}
      {(state === 'password' || state === 'done') && (
        <form className="la-form" onSubmit={submit} noValidate data-link="password">
          <p className="la-hint">
            {first
              ? L(
                  'Xush kelibsiz! Hisobingiz uchun parol o‘ylab toping (kamida 10 belgi).',
                  'Welcome! Choose a password for your account (at least 10 characters).',
                  'Добро пожаловать! Придумайте пароль (не менее 10 символов).',
                  'login.welcome-choose-password-for.text',
                )
              : L(
                  'Yangi parol yozing (kamida 10 belgi). Boshqa qurilmalardagi seanslar yopiladi.',
                  'Enter a new password (at least 10 characters). Other devices will be signed out.',
                  'Введите новый пароль (не менее 10 символов). Другие устройства будут отключены.',
                  'login.enter-new-password-at.text',
                )}
          </p>
          <div className="la-fields">
            <label className="la-sr" htmlFor="us-new">
              {L('Yangi parol', 'New password', 'Новый пароль', 'login.new-password.label')}
            </label>
            <input
              id="us-new"
              className="la-input"
              type="password"
              autoComplete="new-password"
              placeholder={L(
                'Yangi parol',
                'New password',
                'Новый пароль',
                'login.new-password.placeholder',
              )}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <label className="la-sr" htmlFor="us-repeat">
              {L(
                'Parolni takrorlang',
                'Repeat password',
                'Повторите пароль',
                'login.repeat-password.label',
              )}
            </label>
            <input
              id="us-repeat"
              className="la-input"
              type="password"
              autoComplete="new-password"
              placeholder={L(
                'Parolni takrorlang',
                'Repeat password',
                'Повторите пароль',
                'login.repeat-password.placeholder',
              )}
              value={repeat}
              onChange={(e) => setRepeat(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="la-error">
              {error}
            </p>
          )}
          <button type="submit" className="la-submit" disabled={busy || state === 'done'}>
            {busy
              ? L('Saqlanmoqda…', 'Saving…', 'Сохранение…', 'login.saving.button')
              : L(
                  'Saqlash va kirish',
                  'Save and sign in',
                  'Сохранить и войти',
                  'login.save-sign-in.button',
                )}
          </button>
        </form>
      )}
    </Frame>
  );
}
