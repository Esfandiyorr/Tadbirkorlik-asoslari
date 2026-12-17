'use client';
import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import { useApp } from './provider';

/* 🔐 Mustaqil (UZCLOUD) rejimdagi kirish oynasi: login va parol. Hisobni administrator serverda yaratadi
   (scripts/unistay-user.mjs) — ro'yxatdan o'tish, Google bilan kirish va eski talaba tizimi bu rejimda yo'q.
   Parol faqat /api/auth/session ga yuboriladi, brauzerda saqlanmaydi. */
export function StandaloneLogin({ onClose }: { onClose?: () => void }) {
  const { lang, setLang, passwordLogin } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const [login, setLogin] = useState(''),
    [password, setPassword] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const close = () => (onClose ? onClose() : (location.hash = 'courses'));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (login.trim().length < 3 || !password)
      return setError(
        L('Login va parolni yozing.', 'Enter your login and password.', 'Введите логин и пароль.'),
      );
    setBusy(true);
    setError('');
    try {
      await passwordLogin(login.trim(), password);
      setPassword('');
      if (onClose) onClose();
      else if (location.hash === '#login' || !location.hash) location.hash = 'home';
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : L('Kirish bajarilmadi.', 'Sign-in failed.', 'Вход не выполнен.'),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="la-page la-step-login" data-auth="standalone">
      <header className="la-top">
        {onClose ? (
          <button
            type="button"
            className="la-close"
            aria-label={L('Yopish', 'Close', 'Закрыть')}
            onClick={close}
          >
            <X size={20} />
          </button>
        ) : (
          <span />
        )}
        <div className="la-langs" role="group" aria-label={L('Til', 'Language', 'Язык')}>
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
        <form className="la-form" onSubmit={submit} noValidate>
          <div className="la-fields">
            <label className="la-sr" htmlFor="us-login">
              {L('Login', 'Login', 'Логин')}
            </label>
            <input
              id="us-login"
              className="la-input"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={L('Login', 'Login', 'Логин')}
              value={login}
              onChange={(e) => setLogin(e.target.value)}
            />
            <label className="la-sr" htmlFor="us-password">
              {L('Parol', 'Password', 'Пароль')}
            </label>
            <input
              id="us-password"
              className="la-input"
              type="password"
              autoComplete="current-password"
              placeholder={L('Parol', 'Password', 'Пароль')}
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
            {busy ? L('Kirilmoqda…', 'Signing in…', 'Вход…') : L('Kirish', 'Log in', 'Войти')}
          </button>
        </form>
        <p className="la-hint">
          {L(
            'Login va parolni o‘qituvchi yoki administrator beradi.',
            'Your teacher or the administrator gives you a login and password.',
            'Логин и пароль выдаёт преподаватель или администратор.',
          )}
        </p>
      </div>
    </main>
  );
}
