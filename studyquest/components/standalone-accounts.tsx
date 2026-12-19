'use client';
import { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, UserPlus } from 'lucide-react';
import { tr } from '@/lib/points';
import { useApp } from './provider';
import { navigate } from './dashboard';
import { Button } from './ui/button';
import { api, type ApiFailure } from './standalone-account';

/* 👥 Mustaqil (UZCLOUD) rejim: xodim uchun «Hisoblar». Ro'yxat va har amal serverda ruxsat jadvali bo'yicha
   tekshiriladi (lib/unistay/permissions.ts, app/api/accounts): o'qituvchi faqat o'ziga biriktirilgan guruhlarni
   ko'radi, administrator — hammasini. Ikki bosqichli kirish yoqilmagan xodimga talabalar ma'lumoti berilmaydi.
   Taklif/tiklash havolasi bir martalik; uni faqat talabaning o'ziga berish kerak. */

type Student = {
  id: string;
  name: string;
  login: string | null;
  group: string | null;
  status: string;
  hasPassword: boolean;
  emailVerified: boolean;
};
type Grades = {
  student: { id: string; name: string; group: string | null };
  attempts: {
    id: string;
    quizId: string;
    score: number | null;
    passed: boolean | null;
    submittedAt: number | null;
  }[];
  points: number;
  corrections: { field: string; reason: string; at: number; old: unknown; new: unknown }[];
};
type Deletion = { id: number; userId: string; name: string; requestedAt: number };
type Link = { name: string; url: string; expiresAt: number; first: boolean };

const ROLE_CHOICES = ['student', 'independent', 'teacher', 'mentor', 'executor', 'moderator'];

export function StandaloneAccounts() {
  const { data, lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const admin = data?.user?.role === 'admin';
  const [group, setGroup] = useState(''),
    [list, setList] = useState<{ groups: string[]; students: Student[] } | null>(null),
    [mfa, setMfa] = useState(false),
    [error, setError] = useState(''),
    [link, setLink] = useState<Link | null>(null),
    [grades, setGrades] = useState<Grades | null>(null),
    [deletions, setDeletions] = useState<Deletion[]>([]),
    [form, setForm] = useState({ name: '', login: '', group: '', role: 'student' }),
    [busy, setBusy] = useState(false);
  const when = (ms: number) =>
    new Date(ms).toLocaleString(lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  const fail = useCallback((e: unknown) => {
    if ((e as ApiFailure).code === 'MFA_REQUIRED') return setMfa(true);
    setError((e as Error).message);
  }, []);
  const load = useCallback(async () => {
    setError('');
    try {
      setList(await api(`/api/accounts?group=${encodeURIComponent(group)}`));
      if (admin)
        setDeletions((await api<{ requests: Deletion[] }>('/api/accounts?view=deletion')).requests);
    } catch (e) {
      fail(e);
    }
  }, [group, admin, fail]);
  useEffect(() => {
    void load();
  }, [load]);
  const showLink = (name: string, l: { path: string; expiresAt: number }, first: boolean) =>
    setLink({ name, url: location.origin + l.path, expiresAt: l.expiresAt, first });
  const quizTitle = (id: string) => {
    const q = data?.quizzes.find((x) => x.id === id);
    const lesson = q && data?.lessons.find((l) => l.id === q.lessonId);
    return lesson?.title || q?.title || id;
  };
  const act = async (f: () => Promise<void>) => {
    setBusy(true);
    try {
      await f();
    } catch (e) {
      fail(e);
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (mfa)
    return (
      <section className="panel feature-closed" role="status" data-accounts="mfa">
        <h1>
          🔐{' '}
          {L('Ikki bosqichli kirish kerak', 'Two-step sign-in required', 'Нужен двухэтапный вход')}
        </h1>
        <p>
          {L(
            'Talabalar ma’lumotlarini ko‘rish uchun avval profilda ikki bosqichli kirishni (autentifikator ilova) yoqing.',
            'To see student data, first turn on two-step sign-in (authenticator app) in your profile.',
            'Чтобы видеть данные студентов, сначала включите двухэтапный вход в профиле.',
          )}
        </p>
        <Button onClick={() => navigate('profile')}>
          {L('Profilga o‘tish', 'Open profile', 'Открыть профиль')}
        </Button>
      </section>
    );
  return (
    <div className="accounts-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{L('XODIM', 'STAFF', 'СОТРУДНИК')}</span>
          <h1>{L('Hisoblar', 'Accounts', 'Аккаунты')}</h1>
        </div>
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {link && (
        <section className="panel profile-card account-link" data-link-card>
          <h2>
            <KeyRound size={18} aria-hidden="true" />{' '}
            {link.first
              ? L('Birinchi kirish havolasi', 'First sign-in link', 'Ссылка для первого входа')
              : L('Parolni tiklash havolasi', 'Password reset link', 'Ссылка для сброса пароля')}
            {' · '}
            {link.name}
          </h2>
          <input
            className="input"
            readOnly
            value={link.url}
            onFocus={(e) => e.target.select()}
            data-link-url
          />
          <p className="muted">
            {L(
              `Bir marta ishlaydi, ${when(link.expiresAt)} gacha. Faqat talabaning o‘ziga bering (shaxsan yoki shaxsiy xabarda), guruh chatiga tashlamang.`,
              `Works once, until ${when(link.expiresAt)}. Give it only to the student personally, not in a group chat.`,
              `Работает один раз, до ${when(link.expiresAt)}. Передайте только самому студенту, не в общий чат.`,
            )}
          </p>
          <div className="row-actions">
            <Button
              onClick={() =>
                navigator.clipboard
                  ?.writeText(link.url)
                  .then(() => toast(L('Nusxalandi', 'Copied', 'Скопировано')))
                  .catch(() => {})
              }
            >
              <Copy size={16} /> {L('Nusxalash', 'Copy', 'Копировать')}
            </Button>
            <Button variant="outline" onClick={() => setLink(null)}>
              {L('Yopish', 'Close', 'Закрыть')}
            </Button>
          </div>
        </section>
      )}
      <section className="panel profile-card" data-card="create">
        <h2>
          <UserPlus size={18} aria-hidden="true" />{' '}
          {L('Yangi hisob', 'New account', 'Новый аккаунт')}
        </h2>
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            void act(async () => {
              const v = await api<{ id: string; link: { path: string; expiresAt: number } }>(
                '/api/accounts',
                'POST',
                { action: 'create', ...form, role: admin ? form.role : 'student' },
              );
              showLink(form.name.trim(), v.link, true);
              setForm({ ...form, name: '', login: '' });
              await load();
            });
          }}
        >
          <label>
            {L('Ism va familiya', 'Full name', 'Имя и фамилия')}
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label>
            {L('Login', 'Login', 'Логин')}
            <input
              className="input"
              required
              autoCapitalize="none"
              spellCheck={false}
              value={form.login}
              onChange={(e) => setForm({ ...form, login: e.target.value })}
            />
          </label>
          <label>
            {L('Guruh', 'Group', 'Группа')}
            <select
              className="input"
              value={form.group}
              onChange={(e) => setForm({ ...form, group: e.target.value })}
            >
              <option value="">
                {admin
                  ? L('— guruhsiz —', '— no group —', '— без группы —')
                  : L('— tanlang —', '— choose —', '— выберите —')}
              </option>
              {list?.groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          {admin && (
            <label>
              {L('Rol', 'Role', 'Роль')}
              <select
                className="input"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                {ROLE_CHOICES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Button disabled={busy || !form.name.trim() || form.login.trim().length < 3}>
            {L('Yaratish va havola olish', 'Create and get link', 'Создать и получить ссылку')}
          </Button>
        </form>
      </section>
      <section className="panel profile-card" data-card="students">
        <div className="row-actions">
          <label>
            {L('Guruh', 'Group', 'Группа')}{' '}
            <select className="input" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">{L('Barcha guruhlarim', 'All my groups', 'Все мои группы')}</option>
              {list?.groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{L('Ism', 'Name', 'Имя')}</th>
                <th>{L('Login', 'Login', 'Логин')}</th>
                <th>{L('Guruh', 'Group', 'Группа')}</th>
                <th>{L('Holat', 'Status', 'Статус')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list?.students.map((s) => (
                <tr key={s.id} data-student={s.login || s.id}>
                  <td>{s.name}</td>
                  <td>{s.login}</td>
                  <td>{s.group || '—'}</td>
                  <td>
                    {s.status === 'blocked'
                      ? L('Bloklangan', 'Blocked', 'Заблокирован')
                      : s.hasPassword
                        ? L('Faol', 'Active', 'Активен')
                        : L(
                            'Birinchi kirishni kutmoqda',
                            'Waiting for first sign-in',
                            'Ждёт первого входа',
                          )}
                  </td>
                  <td className="row-actions">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void act(async () => {
                          const l = await api<{ path: string; expiresAt: number }>(
                            '/api/accounts',
                            'POST',
                            {
                              action: 'link',
                              userId: s.id,
                            },
                          );
                          showLink(s.name, l, !s.hasPassword);
                        })
                      }
                    >
                      {s.hasPassword
                        ? L('Tiklash havolasi', 'Reset link', 'Ссылка сброса')
                        : L('Taklif havolasi', 'Invite link', 'Приглашение')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void act(async () =>
                          setGrades(
                            await api<Grades>(`/api/accounts?user=${encodeURIComponent(s.id)}`),
                          ),
                        )
                      }
                    >
                      {L('Baholar', 'Grades', 'Оценки')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {list && !list.students.length && (
            <p className="muted">
              {L(
                'Talaba yo‘q. Guruh sizga biriktirilmagan bo‘lsa, administratorga murojaat qiling.',
                'No students. If no group is assigned to you, contact the administrator.',
                'Студентов нет. Если группа не назначена, обратитесь к администратору.',
              )}
            </p>
          )}
        </div>
      </section>
      {grades && (
        <section className="panel profile-card" data-card="grades">
          <h2>
            📊 {grades.student.name}
            {grades.student.group ? ' · ' + grades.student.group : ''} · {grades.points}{' '}
            {L('ball', 'points', 'баллов')}
          </h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>{L('Test', 'Quiz', 'Тест')}</th>
                  <th>%</th>
                  <th>{L('Natija', 'Result', 'Результат')}</th>
                  <th>{L('Sana', 'Date', 'Дата')}</th>
                </tr>
              </thead>
              <tbody>
                {grades.attempts.map((x) => (
                  <tr key={x.id}>
                    <td>{quizTitle(x.quizId)}</td>
                    <td>{x.score ?? '—'}</td>
                    <td>{x.passed ? '✅' : '—'}</td>
                    <td>{x.submittedAt ? when(x.submittedAt) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!grades.attempts.length && (
              <p className="muted">
                {L('Hali test topshirmagan.', 'No quizzes yet.', 'Тестов пока нет.')}
              </p>
            )}
          </div>
          {!!grades.corrections.length && (
            <>
              <h3>{L('Tuzatishlar tarixi', 'Correction history', 'История исправлений')}</h3>
              <ul className="session-list">
                {grades.corrections.map((c, i) => (
                  <li key={i}>
                    <div>
                      <b>{c.field}</b>: {JSON.stringify(c.old)} → {JSON.stringify(c.new)}
                      <small>
                        {when(c.at)} · {c.reason}
                      </small>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Button variant="outline" onClick={() => setGrades(null)}>
            {L('Yopish', 'Close', 'Закрыть')}
          </Button>
        </section>
      )}
      {admin && !!deletions.length && (
        <section className="panel profile-card" data-card="deletions">
          <h2>
            🗑{' '}
            {L('Hisobni o‘chirish so‘rovlari', 'Account deletion requests', 'Запросы на удаление')}
          </h2>
          <ul className="session-list">
            {deletions.map((d) => (
              <li key={d.id}>
                <div>
                  <b>{d.name}</b>
                  <small>{when(d.requestedAt)}</small>
                </div>
                <div className="row-actions">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      if (
                        !confirm(
                          L(
                            'Shaxsiy ma’lumotlar qaytarib bo‘lmaydigan qilib o‘chiriladi, baholar ismsiz qoladi. Davom etasizmi?',
                            'Personal data will be permanently deleted; grades stay without a name. Continue?',
                            'Личные данные будут удалены безвозвратно, оценки останутся без имени. Продолжить?',
                          ),
                        )
                      )
                        return;
                      void act(async () => {
                        await api('/api/accounts', 'POST', {
                          action: 'deletion',
                          requestId: d.id,
                          approve: true,
                        });
                        await load();
                      });
                    }}
                  >
                    {L('Tasdiqlash', 'Approve', 'Подтвердить')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void act(async () => {
                        await api('/api/accounts', 'POST', {
                          action: 'deletion',
                          requestId: d.id,
                          approve: false,
                        });
                        await load();
                      })
                    }
                  >
                    {L('Rad etish', 'Reject', 'Отклонить')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
