'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { GoogleAuthProvider, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import {
  ArrowLeft,
  BookOpen,
  CircleHelp,
  Gamepad2,
  GraduationCap,
  LayoutDashboard,
  LibraryBig,
  Medal,
  MessageSquare,
  Shield,
  X,
} from 'lucide-react';
import catalog from '@/lib/catalog.generated.json';
import { artSrc } from '@/lib/emoji-art';
import { firebaseAuth, isNetworkError, networkMessage } from '@/lib/firebase-client';
import { roleLabel } from '@/lib/i18n';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import { LoginArt } from './cms/brand';
import { useApp } from './provider';
import { StandaloneLogin } from './standalone-login';
import { Button } from './ui/button';
import { AccountHelpForm } from './account-help';
import type { Vars } from '@/lib/cms/runtime';

/* 🔑 Kirish sahifasi — oddiy, bitta ustunli dizayn (sarlavha, ikki maydon, «Kirish», ostida «Ro‘yxatdan o‘tish»,
   uning tagida «Mehmon»). Ranglar — saytning avvalgi binafsha ranglari.
   • Talaba «Ism familiya» (yoki «Familiya Ism») va o‘zi qo‘ygan parol yoki 1111 bilan kiradi. Tekshiruvni avvalgi
     talaba tizimi qiladi (yashirin oyna — /legacy/index.html, scripts/legacy-credentials.mjs): parollar, egalik va
     1111 qoidasi o‘zgarmaydi, bu sahifa faqat maydonlarni to‘ldirib «Kirish»ni bosadi.
   • «Ro‘yxatdan o‘tish» → ism-familiya yoki Google. Ism-familiya bilan bo‘lsa «Talabamisiz?» so‘raladi: talaba
     guruhini tanlaydi yoki yozadi. Administrator yoki o‘qituvchi hisobni tasdiqlaydi. Mustaqil o‘quvchilar
     va Google orqali kirganlar asosiy kursni ochish uchun ruxsat so‘raydi.
   • Maydonga email yozilsa — avvalgi email hisobiga kiradi (email + parol). */

type Step = 'login' | 'register' | 'student' | 'group' | 'pending' | 'guest' | 'help' | 'glink';
/** 🔗 Google hisobiga ulangan eski talaba profili (app/api/google-link) */
type LinkedStudent = { id: string; name: string; surname: string; group: string };
const GLINK_NO = 'sq-glink-no:';
/** Profil sahifasidan «Eski profilni ulash» bosilganda kirish oynasi shu qadamdan ochiladi */
export const GLINK_OPEN = 'sq-glink-open';
type Choice = { value: string; label: string };
type Outcome =
  | { ok: true; status: string; learnerType: string; group: string }
  | { choose: Choice[]; split: number }
  | { error: 'wrong' | 'blocked' | 'network' | 'exists' | 'service' | 'changed' | 'busy' };
type LegacyStudent = { status?: string; learnerType?: string; group?: string };
type LegacyWindow = Window & {
  RT?: { auth: (mode: string) => void; student: () => LegacyStudent | null };
  SQ_REG?: { learnerType: string; group: string };
  SQ_GLINK?: { id: string; code: string; token: string } | null;
};

const LEGACY_LOGIN = '/legacy/index.html?studyquest=login&sqEmbed=login';
const GROUPS: string[] = (catalog as { groups?: string[] }).groups || [];
/** Talaba bo'lmaganlar ham oddiy hisob bilan ball to'playdi va reytingda qatnashadi — shu guruh nomi bilan. */
const groupOk = (g: string) => /^[\p{L}\p{N}][\p{L}\p{N} ._/-]{1,39}$/u.test(g.trim());
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Kirish oynasi: mustaqil (UZCLOUD) rejimda — login va parol, aks holda — mavjud talaba/Google kirishi. */
export function AuthPanel({ onClose }: { onClose?: () => void }) {
  const { standalone } = useApp();
  return standalone ? <StandaloneLogin onClose={onClose} /> : <LegacyAuthPanel onClose={onClose} />;
}

function LegacyAuthPanel({ onClose }: { onClose?: () => void }) {
  const {
    data,
    lang,
    setLang,
    refresh,
    demoLogin,
    toast,
    useEmailMode,
    holdLogin,
    error: appError,
    errorSeq,
    retrySession,
  } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const demo = data?.mode === 'demo';
  const legacy = useLegacyAuth();
  const [step, go] = useState<Step>('login'),
    /** «Yo'q, talaba emasman» — adashib bosilmasin: avval tasdiqlash so'raladi */
    [indepAsk, setIndepAsk] = useState(false),
    [full, setFull] = useState(''),
    [password, setPassword] = useState(''),
    [first, setFirst] = useState(''),
    [last, setLast] = useState(''),
    [pick, setPick] = useState(''),
    [typed, setTyped] = useState(''),
    [choices, setChoices] = useState<{ list: Choice[]; split: number } | null>(null),
    [choice, setChoice] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(''),
    [pending, setPending] = useState<{ name: string; group: string; fresh: boolean } | null>(null),
    [gUser, setGUser] = useState<{ uid: string; email: string } | null>(null),
    [gChoices, setGChoices] = useState<Choice[] | null>(null),
    [gChoice, setGChoice] = useState('');
  const entering = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** kirish boshlangandagi xato hisoblagichi: undan keyin server rad etsa — sababi darhol ko'rsatiladi */
  const enterSeq = useRef<number | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    setError('');
  }, [step]);
  useEffect(
    () => () => {
      if (entering.current) clearTimeout(entering.current);
      holdLogin(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // 🔗 Profil sahifasidan kelindi: Google bilan kirgan talaba eski profilini ulaydi
  useEffect(() => {
    let open = false;
    try {
      open = sessionStorage.getItem(GLINK_OPEN) === '1';
      sessionStorage.removeItem(GLINK_OPEN);
    } catch {}
    const u = open ? firebaseAuth()?.currentUser : null;
    if (!u) return;
    holdLogin(true);
    setGUser({ uid: u.uid, email: u.email || '' });
    go('glink');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const close = () => (onClose ? onClose() : (location.hash = 'courses'));
  const problem = (kind: Exclude<Outcome, { ok: true } | { choose: Choice[] }>['error']) =>
    ({
      wrong: L(
        'Ism familiya yoki parol noto‘g‘ri.',
        'The name or the password is incorrect.',
        'Неверные имя и фамилия или пароль.',
        'login.name-password-incorrect.text',
      ),
      blocked: L(
        'Hisobingiz bloklangan. O‘qituvchiga murojaat qiling.',
        'Your account is blocked. Contact your teacher.',
        'Ваш аккаунт заблокирован. Обратитесь к преподавателю.',
        'login.account-blocked-contact-teacher.text',
      ),
      network: networkMessage(lang),
      exists: L(
        'Bu ism-familiya bilan hisob bor — ballaringiz o‘sha hisobda. «Kirish» orqali kiring. Parolni unutgan bo‘lsangiz, «Kirishda yordam» orqali yozing: o‘qituvchi parolni 1111 ga tiklab beradi.',
        'An account with this name already exists — your points are there. Please log in. Forgot the password? Write via “Sign-in help”: the teacher resets it to 1111.',
        'Аккаунт с таким именем уже есть — ваши баллы там. Войдите. Забыли пароль — напишите через «Помощь со входом»: преподаватель сбросит его на 1111.',
        'login.account-with-this-name.text',
      ),
      changed: L(
        'Siz o‘zingizga yangi parol qo‘ygansiz — 1111 endi ishlamaydi. O‘z parolingiz bilan kiring. Parolni unutgan bo‘lsangiz, «Kirishda yordam» orqali yozing.',
        'You have set your own password — 1111 no longer works. Log in with your password. Forgot it? Write via “Sign-in help”.',
        'Вы задали свой пароль — 1111 больше не работает. Войдите со своим паролем. Забыли — напишите через «Помощь со входом».',
        'login.have-set-own-password.text',
      ),
      busy: L(
        'Kirish serveri hozir band: bitta Wi-Fi tarmog‘idan juda ko‘p talaba bir vaqtda kirmoqda. 1–2 daqiqadan so‘ng qayta urinib ko‘ring yoki mobil internetga o‘tib kiring.',
        'The sign-in server is busy: too many students are signing in from one Wi-Fi network. Try again in 1–2 minutes or switch to mobile data.',
        'Сервер входа занят: слишком много студентов входят из одной сети Wi-Fi. Повторите через 1–2 минуты или переключитесь на мобильный интернет.',
        'login.sign-in-server-busy.text',
      ),
      service: L(
        'Kirish xizmati yuklanmadi. Internetni tekshirib, qayta urining.',
        'The sign-in service did not load. Check the internet and try again.',
        'Служба входа не загрузилась. Проверьте интернет и повторите.',
        'login.sign-in-service-did.text',
      ),
    })[kind];
  // server seansni qabul qilmadi (hisob, seans yoki platforma yopiq) — 25 soniya kutmasdan aniq sababi
  useEffect(() => {
    if (enterSeq.current === null || errorSeq <= enterSeq.current) return;
    enterSeq.current = null;
    if (entering.current) clearTimeout(entering.current);
    setBusy('');
    setError(
      L(
        'Kirish tasdiqlanmadi',
        'Sign-in was not confirmed',
        'Вход не подтверждён',
        'login.sign-in-was-not.error',
      ) + (appError ? ': ' + appError : '.'),
    );
  }, [errorSeq, appError, L]);
  /** Hisob tasdiqlangan — provider sessiyani qabul qilgach sahifa o‘zi yopiladi. */
  function enter() {
    setBusy(L('Kirilmoqda…', 'Signing in…', 'Входим…', 'login.signing-in.text'));
    enterSeq.current = errorSeq;
    if (entering.current) clearTimeout(entering.current);
    entering.current = setTimeout(() => {
      enterSeq.current = null;
      setBusy('');
      setError(
        L(
          'Kirish tasdiqlanmadi. Sahifani yangilab, qayta urining.',
          'Sign-in was not confirmed. Reload the page and try again.',
          'Вход не подтверждён. Обновите страницу и повторите.',
          'login.sign-in-was-not-2.error',
        ),
      );
    }, 25000);
  }
  function settle(r: Outcome, name: string, fresh: boolean, group = '') {
    if ('choose' in r) {
      setChoices({ list: r.choose, split: r.split });
      setChoice('');
      setError(
        L(
          'Bir xil ism-familiyali talabalar bor. Guruhingizni tanlab, yana «Kirish»ni bosing.',
          'There are students with the same name. Choose your group and press “Log in” again.',
          'Есть студенты с таким же именем. Выберите группу и снова нажмите «Войти».',
          'login.there-students-with-same.error',
        ),
      );
      return;
    }
    if ('error' in r) {
      setError(problem(r.error));
      return;
    }
    if (r.status === 'ok' || r.learnerType === 'independent') {
      if (fresh)
        toast(
          L(
            '🔑 Parolingiz hozircha 1111 — endi o‘zingizga yangi parol qo‘yasiz.',
            '🔑 Your password is 1111 for now — set your own password next.',
            '🔑 Пока ваш пароль 1111 — сейчас задайте свой.',
            'login.password-1111-for-now.message',
          ),
        );
      return enter();
    }
    if (r.status === 'blocked') return setError(problem('blocked'));
    setPending({ name, group: r.group || group, fresh });
    go('pending');
  }
  async function login(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    // qayta urinish: talaba tizimi yuboradigan seans yana qabul qilinsin (sahifani yangilash shart emas)
    retrySession();
    const text = full.trim().replace(/\s+/g, ' ');
    if (text.includes('@')) return emailLogin(text);
    const parts = text.split(' ');
    if (parts.length < 2 || parts.some((p) => p.length < 2))
      return setError(
        L(
          'Ism va familiyangizni to‘liq yozing.',
          'Enter your first name and surname.',
          'Введите имя и фамилию полностью.',
          'login.enter-first-name-surname.error',
        ),
      );
    if (!password)
      return setError(
        L(
          'Parolni kiriting.',
          'Enter your password.',
          'Введите пароль.',
          'login.enter-password.error',
        ),
      );
    if (choices && !choice)
      return setError(
        L(
          'Guruhingizni tanlang.',
          'Choose your group.',
          'Выберите группу.',
          'login.choose-group.error',
        ),
      );
    if (demo)
      return setError(
        L(
          'Demo rejimida pastdagi rol tugmalaridan foydalaning.',
          'In demo mode use the role buttons below.',
          'В демо-режиме используйте кнопки ролей ниже.',
          'login.in-demo-mode-use.error',
        ),
      );
    setBusy(L('Tekshirilmoqda…', 'Checking…', 'Проверяем…', 'login.checking.text'));
    try {
      const r = await legacy.login(
        parts,
        password,
        choices && choice ? { split: choices.split, id: choice } : undefined,
      );
      if (!('choose' in r)) setChoices(null);
      setBusy('');
      settle(r, text, false);
    } catch {
      setBusy('');
      setError(problem('service'));
    }
  }
  async function emailLogin(email: string) {
    const a = firebaseAuth();
    if (!a) return setError(problem('service'));
    setBusy(L('Tekshirilmoqda…', 'Checking…', 'Проверяем…', 'login.checking-2.text'));
    try {
      useEmailMode();
      await signInWithEmailAndPassword(a, email, password);
      await refresh();
    } catch (e) {
      setError(isNetworkError(e) ? networkMessage(lang) : problem('wrong'));
    } finally {
      setBusy('');
    }
  }
  async function googleLogin() {
    if (busy) return;
    setError('');
    const a = firebaseAuth();
    if (!a) return setError(problem('service'));
    setBusy(
      L(
        'Google oynasi ochilmoqda…',
        'Opening Google…',
        'Открываем Google…',
        'login.opening-google.text',
      ),
    );
    try {
      useEmailMode();
      // talaba eski profilini ulash-ulamasligini tanlaguncha oyna Google hisobi bilan yopilmasin
      holdLogin(true);
      // Oyna tugma bosilgan zahoti ochilishi kerak (brauzer pop-up'ni bloklamasin).
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const { user: u } = await signInWithPopup(a, provider);
      await refresh();
      // 🔗 shu Google eski talaba profiliga ulanganmi?
      const token = await u.getIdToken();
      const st = await fetch('/api/google-link', {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (st?.linked) return void (await enterLinked(st.linked as LinkedStudent, token));
      let skipped = false;
      try {
        skipped = localStorage.getItem(GLINK_NO + u.uid) === '1';
      } catch {}
      if (!st || st.eligible === false || skipped) return holdLogin(false);
      setGUser({ uid: u.uid, email: u.email || '' });
      go('glink');
    } catch (e) {
      holdLogin(false);
      const code = (e as { code?: string }).code;
      if (code !== 'auth/popup-closed-by-user')
        setError(
          isNetworkError(e)
            ? networkMessage(lang)
            : code === 'auth/popup-blocked'
              ? L(
                  'Brauzer Google oynasini blokladi. Manzil qatoridagi belgi orqali pop-up oynalariga ruxsat bering va qayta bosing.',
                  'The browser blocked the Google window. Allow pop-ups in the address bar and press again.',
                  'Браузер заблокировал окно Google. Разрешите всплывающие окна и нажмите снова.',
                  'login.browser-blocked-google-window.error',
                )
              : code === 'auth/unauthorized-domain'
                ? L(
                    'Firebase Authentication → Settings → Authorized domains bo‘limiga {hostname} domenini qo‘shish kerak.',
                    'Add {hostname} to Firebase Authentication → Authorized domains.',
                    'Добавьте {hostname} в Firebase Authentication → Authorized domains.',
                    'login.add-firebase-authentication.error',
                    { hostname: location.hostname },
                  )
                : (e as Error).message,
        );
    } finally {
      setBusy('');
    }
  }
  /** 🔗 Ulangan profilga kirish: talaba tizimi (yashirin oyna) server tasdig'i bilan profilni ochadi. */
  async function enterLinked(st: LinkedStudent, token: string) {
    setBusy(
      L(
        'Profilingiz ochilmoqda…',
        'Opening your profile…',
        'Открываем ваш профиль…',
        'login.opening-profile.text',
      ),
    );
    try {
      const r = await legacy.linked(st, token);
      setBusy('');
      settle(r, st.name + ' ' + st.surname, false);
      if ('error' in r) {
        holdLogin(false);
        setError(
          L(
            'Profil ochilmadi. Ism-familiya va parolingiz bilan kiring yoki birozdan so‘ng qayta urining.',
            'The profile did not open. Log in with your name and password or try again later.',
            'Профиль не открылся. Войдите с именем и паролем или повторите позже.',
            'login.profile-did-not-open.error',
          ),
        );
      }
    } catch {
      setBusy('');
      holdLogin(false);
      setError(problem('service'));
    }
  }
  async function linkGoogle(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');
    const u = firebaseAuth()?.currentUser;
    if (!u) {
      holdLogin(false);
      return setError(problem('service'));
    }
    const name = full.trim().replace(/\s+/g, ' ');
    if (name.split(' ').length < 2)
      return setError(
        L(
          'Ism va familiyangizni to‘liq yozing.',
          'Enter your first name and surname.',
          'Введите имя и фамилию полностью.',
          'login.enter-first-name-surname-2.error',
        ),
      );
    if (!password)
      return setError(
        L(
          'Parolni kiriting.',
          'Enter your password.',
          'Введите пароль.',
          'login.enter-password-2.error',
        ),
      );
    if (gChoices && !gChoice)
      return setError(
        L(
          'Guruhingizni tanlang.',
          'Choose your group.',
          'Выберите группу.',
          'login.choose-group-2.error',
        ),
      );
    setBusy(L('Tekshirilmoqda…', 'Checking…', 'Проверяем…', 'login.checking-3.text'));
    try {
      const token = await u.getIdToken();
      const r = await fetch('/api/google-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify({ name, password, ...(gChoices && gChoice ? { id: gChoice } : {}) }),
      });
      const v = await r.json().catch(() => ({}));
      setBusy('');
      if (!r.ok) return setError(v.error || problem('wrong'));
      if (v.choose) {
        setGChoices(
          (v.choose as { id: string; label: string }[]).map((c) => ({
            value: c.id,
            label: c.label,
          })),
        );
        setGChoice('');
        return setError(
          L(
            'Bir xil ism-familiyali talabalar bor. Guruhingizni tanlab, yana bosing.',
            'There are students with the same name. Choose your group and press again.',
            'Есть студенты с таким же именем. Выберите группу и нажмите снова.',
            'login.there-students-with-same-2.error',
          ),
        );
      }
      setPassword('');
      toast(
        L(
          '🔗 Profilingiz Google hisobingizga ulandi. Endi Google orqali kirsangiz, shu profil ochiladi.',
          '🔗 Your profile is linked to your Google account. Signing in with Google now opens it.',
          '🔗 Профиль привязан к Google. Теперь вход через Google открывает его.',
          'login.profile-linked-google-account.message',
        ),
      );
      await enterLinked(v.linked as LinkedStudent, token);
    } catch {
      setBusy('');
      setError(problem('service'));
    }
  }
  function skipGoogleLink() {
    try {
      if (gUser) localStorage.setItem(GLINK_NO + gUser.uid, '1');
    } catch {}
    holdLogin(false);
    void refresh();
  }
  async function register(learnerType: 'university' | 'independent', group: string) {
    if (busy) return;
    setError('');
    if (demo)
      return setError(
        L(
          'Demo rejimida ro‘yxatdan o‘tish o‘chirilgan.',
          'Registration is off in demo mode.',
          'В демо-режиме регистрация отключена.',
          'login.registration-off-in-demo.error',
        ),
      );
    setBusy(
      L(
        'Hisob yaratilmoqda…',
        'Creating the account…',
        'Создаём аккаунт…',
        'login.creating-account.text',
      ),
    );
    try {
      const r = await legacy.register(first.trim(), last.trim(), learnerType, group.trim());
      setBusy('');
      settle(r, first.trim() + ' ' + last.trim(), true, group.trim());
    } catch {
      setBusy('');
      setError(problem('service'));
    }
  }

  if (data?.adminOnly)
    return (
      <main className="maintenance-page">
        <section className="panel maintenance-card">
          <Shield size={36} aria-hidden="true" />
          <h1>Unistay</h1>
          <h2>
            {L(
              'Platforma vaqtincha yopiq',
              'The platform is closed for now',
              'Платформа временно закрыта',
              'login.maintenance.title',
            )}
          </h2>
          <p>
            {L(
              'Texnik ishlar olib borilmoqda. Hozir faqat administrator kirishi mumkin.',
              'Maintenance is under way. Only the administrator can log in right now.',
              'Идут технические работы. Сейчас войти может только администратор.',
              'login.maintenance.text',
            )}
          </p>
          {error && <p role="alert">{error}</p>}
          <Button disabled={!!busy} onClick={googleLogin}>
            {L(
              'Google orqali administrator kirishi',
              'Administrator login with Google',
              'Вход администратора через Google',
              'login.maintenance-google.button',
            )}
          </Button>
        </section>
      </main>
    );

  const alert = error ? (
    <p role="alert" className="la-error">
      {error}
    </p>
  ) : null;
  const back = (to: Step, label = L('Orqaga', 'Back', 'Назад', 'login.back.text')) => (
    <button
      type="button"
      className="la-back"
      onClick={() => {
        setIndepAsk(false);
        go(to);
      }}
    >
      <ArrowLeft size={16} aria-hidden="true" /> {label}
    </button>
  );
  const group = typed.trim() || pick;
  let body: ReactNode;
  if (step === 'login')
    body = (
      <>
        <form className="la-form" onSubmit={login} noValidate>
          <div className="la-fields">
            <label className="la-sr" htmlFor="la-full">
              {L('Ism familiya', 'Full name', 'Имя фамилия', 'login.full-name.label')}
            </label>
            <input
              id="la-full"
              className="la-input"
              autoComplete="name"
              autoCapitalize="words"
              placeholder={L(
                'Ism familiya',
                'Full name',
                'Имя фамилия',
                'login.full-name.placeholder',
              )}
              value={full}
              onChange={(e) => {
                setFull(e.target.value);
                setChoices(null);
              }}
            />
            <label className="la-sr" htmlFor="la-password">
              {L('Parol', 'Password', 'Пароль', 'login.password.label')}
            </label>
            <input
              id="la-password"
              className="la-input"
              type="password"
              autoComplete="current-password"
              placeholder={L('Parol', 'Password', 'Пароль', 'login.password.placeholder')}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {choices && (
            <>
              <label className="la-sr" htmlFor="la-choice">
                {L('Guruhingiz', 'Your group', 'Ваша группа', 'login.group.label')}
              </label>
              <select
                id="la-choice"
                className="la-input la-select"
                value={choice}
                onChange={(e) => setChoice(e.target.value)}
              >
                <option value="">
                  {L('— guruhingiz —', '— your group —', '— ваша группа —', 'login.group-2.label')}
                </option>
                {choices.list.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </>
          )}
          {alert}
          <button type="submit" className="la-submit" disabled={!!busy}>
            {busy || L('Kirish', 'Log in', 'Войти', 'login.log-in.button')}
          </button>
        </form>
        {/* Google bilan kirish — asosiy oynada ham (o'qituvchilar, administrator va Google hisobi borlar uchun) */}
        <div className="la-or la-or-dark">
          <span>{L('yoki', 'or', 'или', 'login.or.text')}</span>
        </div>
        <button
          type="button"
          className="la-google la-google-main"
          disabled={!!busy}
          onClick={googleLogin}
        >
          <GoogleMark />
          {L(
            'Google orqali kirish',
            'Continue with Google',
            'Войти через Google',
            'login.continue-with-google.button',
          )}
        </button>
        <button type="button" className="la-link" onClick={() => go('register')}>
          {L('Ro‘yxatdan o‘tish', 'Sign up', 'Регистрация', 'login.sign-up.button')}
        </button>
        <button type="button" className="la-link la-guest" onClick={() => go('guest')}>
          {L('Mehmon', 'Guest', 'Гость', 'login.guest.button')}
        </button>
        {demo && (
          <div className="la-demo" role="group" aria-label="Demo">
            {(
              [
                ['student', BookOpen],
                ['teacher', GraduationCap],
                ['admin', Shield],
              ] as const
            ).map(([role, Icon]) => (
              <button
                key={role}
                type="button"
                className="auth-role"
                onClick={() => demoLogin(role).catch((e) => toast(e.message))}
              >
                <Icon size={16} aria-hidden="true" /> {roleLabel(lang, role)}
              </button>
            ))}
          </div>
        )}
      </>
    );
  else if (step === 'register')
    body = (
      <section className="la-card" aria-labelledby="la-h">
        {back('login', L('Kirish', 'Log in', 'Войти', 'register.log-in.text'))}
        <h2 id="la-h">
          {L('Ro‘yxatdan o‘tish', 'Sign up', 'Регистрация', 'register.sign-up.title')}
        </h2>
        <form
          className="la-card-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (first.trim().length < 2 || last.trim().length < 2)
              return setError(
                L(
                  'Ism va familiyani yozing.',
                  'Enter your name and surname.',
                  'Введите имя и фамилию.',
                  'register.enter-name-surname.error',
                ),
              );
            go('student');
          }}
          noValidate
        >
          <label>
            {L('Ism', 'First name', 'Имя', 'register.first-name.label')}
            <input
              className="la-input"
              autoComplete="given-name"
              autoCapitalize="words"
              value={first}
              onChange={(e) => setFirst(e.target.value)}
            />
          </label>
          <label>
            {L('Familiya', 'Surname', 'Фамилия', 'register.surname.label')}
            <input
              className="la-input"
              autoComplete="family-name"
              autoCapitalize="words"
              value={last}
              onChange={(e) => setLast(e.target.value)}
            />
          </label>
          {alert}
          <button type="submit" className="la-submit">
            {L('Davom etish', 'Continue', 'Продолжить', 'register.continue.button')}
          </button>
        </form>
        <div className="la-or">
          <span>{L('yoki', 'or', 'или', 'register.or.text')}</span>
        </div>
        <button type="button" className="la-google" disabled={!!busy} onClick={googleLogin}>
          <GoogleMark />
          {busy ||
            L(
              'Google orqali kirish',
              'Continue with Google',
              'Войти через Google',
              'register.continue-with-google.button',
            )}
        </button>
        <p className="auth-legal">
          {L(
            'Ro‘yxatdan o‘tish orqali',
            'By signing up you accept the',
            'Регистрируясь, вы принимаете',
            'register.by-signing-up-accept.text',
          )}{' '}
          <a href={'/privacy?lang=' + lang} target="_blank" rel="noopener">
            {L(
              'Maxfiylik siyosati',
              'Privacy Policy',
              'Политику конфиденциальности',
              'register.privacy-policy.label',
            )}
          </a>
          {L('ga rozilik bildirasiz.', '.', '.', 'register.ga-rozilik-bildirasiz.text')}
        </p>
      </section>
    );
  else if (step === 'student')
    body = (
      <section className="la-card" aria-labelledby="la-h">
        {back('register')}
        <h2 id="la-h">
          {L('Talabamisiz?', 'Are you a student?', 'Вы студент?', 'register.student.title')}
        </h2>
        <p className="la-muted">
          {first.trim()} {last.trim()}
        </p>
        {indepAsk ? (
          <div className="la-confirm" role="alertdialog" aria-labelledby="la-indep-h">
            <b id="la-indep-h">
              ⚠️{' '}
              {L(
                'Universitet talabasi emasmisiz?',
                'Are you sure you are not a university student?',
                'Вы точно не студент университета?',
                'register.sure-not-university-student.text',
              )}
            </b>
            <p>
              {L(
                'Universitet yoki kollejda o‘qisangiz, «Ha, talabaman»ni tanlab guruhingizni yozing. Mustaqil hisobda guruhingiz ko‘rinmaydi va ballaringiz guruh reytingiga yozilmaydi.',
                'If you study at a university or college, choose “Yes, I am a student” and enter your group. An independent account has no group, and its points do not count in the group ranking.',
                'Если вы учитесь в вузе или колледже, выберите «Да, я студент» и укажите группу. В самостоятельном аккаунте нет группы, и баллы не идут в рейтинг группы.',
                'register.if-study-at-university.text',
              )}
            </p>
            <div className="la-confirm-actions">
              <button
                type="button"
                className="la-submit"
                onClick={() => {
                  setIndepAsk(false);
                  go('group');
                }}
              >
                🎓{' '}
                {L(
                  'Men talabaman — guruhni tanlash',
                  'I am a student — choose my group',
                  'Я студент — выбрать группу',
                  'register.i-am-student-choose.button',
                )}
              </button>
              <button
                type="button"
                className="la-link"
                disabled={!!busy}
                onClick={() => register('independent', '')}
              >
                {busy ||
                  L(
                    'Yo‘q, talaba emasman — mustaqil hisob ochish',
                    'No, I am not a student — create an independent account',
                    'Нет, я не студент — создать самостоятельный аккаунт',
                    'register.no-i-am-not.button',
                  )}
              </button>
            </div>
          </div>
        ) : (
          <div className="la-answers">
            <button type="button" className="la-answer" onClick={() => go('group')}>
              <span aria-hidden="true">🎓</span>
              <b>
                {L(
                  'Ha, talabaman',
                  'Yes, I am a student',
                  'Да, я студент',
                  'register.yes-i-am-student.button',
                )}
              </b>
              <small>
                {L(
                  'Guruhingizni ko‘rsatasiz. Hisob tasdiqlangach, kursga kirasiz.',
                  'Enter your group. You can access the course once your account is approved.',
                  'Укажите группу. Курс откроется после подтверждения аккаунта.',
                  'register.enter-group-can-access.text',
                )}
              </small>
            </button>
            <button
              type="button"
              className="la-answer"
              disabled={!!busy}
              onClick={() => setIndepAsk(true)}
            >
              <span aria-hidden="true">🌍</span>
              <b>
                {L(
                  'Yo‘q, talaba emasman',
                  'No, I am not a student',
                  'Нет, я не студент',
                  'register.no-i-am-not-2.button',
                )}
              </b>
              <small>
                {busy ||
                  L(
                    'Mustaqil hisob ochasiz. Kursga kirish uchun administratordan ruxsat so‘raysiz.',
                    'Create an independent account and ask the administrator for course access.',
                    'Создайте самостоятельный аккаунт и запросите доступ у администратора.',
                    'register.create-independent-account-ask.text',
                  )}
              </small>
            </button>
          </div>
        )}
        {alert}
      </section>
    );
  else if (step === 'group')
    body = (
      <section className="la-card" aria-labelledby="la-h">
        {back('student')}
        <h2 id="la-h">{L('Guruhingiz', 'Your group', 'Ваша группа', 'register.group.title')}</h2>
        <form
          className="la-card-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!groupOk(group))
              return setError(
                L(
                  'Guruhni ro‘yxatdan tanlang yoki yozing (masalan: YES-123).',
                  'Choose your group from the list or type it (e.g. YES-123).',
                  'Выберите группу из списка или введите её (например, YES-123).',
                  'register.choose-group-from-list.error',
                ),
              );
            void register('university', group);
          }}
          noValidate
        >
          <label>
            {L(
              'Ro‘yxatdan tanlang',
              'Choose from the list',
              'Выберите из списка',
              'register.choose-from-list.label',
            )}
            <select
              className="la-input la-select"
              value={pick}
              onChange={(e) => {
                setPick(e.target.value);
                setTyped('');
              }}
            >
              <option value="">
                {L('— tanlang —', '— choose —', '— выберите —', 'register.choose.label')}
              </option>
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <label>
            {L(
              'yoki o‘zingiz yozing',
              'or type it yourself',
              'или введите сами',
              'register.type-it-yourself.label',
            )}
            <input
              className="la-input"
              maxLength={40}
              autoCapitalize="characters"
              placeholder={L(
                'Masalan: Yes-123',
                'E.g. Yes-123',
                'Например: Yes-123',
                'register.e-g-yes-123.placeholder',
              )}
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                if (e.target.value) setPick('');
              }}
            />
          </label>
          {alert}
          <button type="submit" className="la-submit" disabled={!!busy}>
            {busy ||
              L('Ro‘yxatdan o‘tish', 'Sign up', 'Зарегистрироваться', 'register.sign-up.button')}
          </button>
        </form>
      </section>
    );
  else if (step === 'glink')
    body = (
      <section className="la-card" aria-labelledby="la-h">
        <h2 id="la-h">
          {L('Talabamisiz?', 'Are you a student?', 'Вы студент?', 'login.student.title')}
        </h2>
        <p className="la-muted">
          {gUser?.email && <b>{gUser.email}</b>}
          {gUser?.email && <br />}
          {L(
            'Avval saytga ism-familiya va parol bilan kirgan bo‘lsangiz, eski profilingizni shu Google hisobiga ulang — ballaringiz, guruhingiz va natijalaringiz o‘sha profilda. Keyin Google orqali kirganingizda doim o‘z profilingiz ochiladi.',
            'If you used to sign in with your name and password, link that profile to this Google account — your points, group and results are there. After that, signing in with Google always opens your profile.',
            'Если вы входили по имени и паролю, привяжите тот профиль к этому Google-аккаунту — там ваши баллы, группа и результаты. После этого вход через Google всегда открывает ваш профиль.',
            'login.if-used-sign-in.text',
          )}
        </p>
        <form className="la-form" onSubmit={linkGoogle} noValidate>
          <div className="la-fields">
            <label className="la-sr" htmlFor="la-gname">
              {L('Ism familiya', 'Full name', 'Имя фамилия', 'login.full-name-2.label')}
            </label>
            <input
              id="la-gname"
              className="la-input"
              autoComplete="name"
              autoCapitalize="words"
              placeholder={L(
                'Ism familiya',
                'Full name',
                'Имя фамилия',
                'login.full-name-2.placeholder',
              )}
              value={full}
              onChange={(e) => {
                setFull(e.target.value);
                setGChoices(null);
              }}
            />
            <label className="la-sr" htmlFor="la-gpass">
              {L(
                'Saytdagi parolingiz',
                'Your site password',
                'Ваш пароль на сайте',
                'login.site-password.label',
              )}
            </label>
            <input
              id="la-gpass"
              className="la-input"
              type="password"
              autoComplete="current-password"
              placeholder={L(
                'Saytdagi parolingiz (yoki 1111)',
                'Your site password (or 1111)',
                'Пароль на сайте (или 1111)',
                'login.site-password-1111.placeholder',
              )}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {gChoices && (
            <>
              <label className="la-sr" htmlFor="la-gchoice">
                {L('Guruhingiz', 'Your group', 'Ваша группа', 'login.group-3.label')}
              </label>
              <select
                id="la-gchoice"
                className="la-input la-select"
                value={gChoice}
                onChange={(e) => setGChoice(e.target.value)}
              >
                <option value="">
                  {L('— guruhingiz —', '— your group —', '— ваша группа —', 'login.group-4.label')}
                </option>
                {gChoices.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </>
          )}
          {alert}
          <button type="submit" className="la-submit" disabled={!!busy}>
            {busy ||
              L(
                'Profilimni ulash',
                'Link my profile',
                'Привязать профиль',
                'login.link-my-profile.button',
              )}
          </button>
        </form>
        <button type="button" className="la-link" disabled={!!busy} onClick={skipGoogleLink}>
          {L(
            'Yo‘q, men yangi o‘quvchiman',
            'No, I am a new learner',
            'Нет, я новый ученик',
            'login.no-i-am-new.button',
          )}
        </button>
      </section>
    );
  else if (step === 'pending' && pending)
    body = (
      <section className="la-card la-pending" aria-labelledby="la-h" role="status">
        <span className="la-big" aria-hidden="true">
          ⏳
        </span>
        <h2 id="la-h">
          {pending.fresh
            ? L(
                'Ro‘yxatdan o‘tdingiz!',
                'You are signed up!',
                'Вы зарегистрированы!',
                'register.signed-up.title',
              )
            : L(
                'Hisob hali faollashmadi',
                'The account is not active yet',
                'Аккаунт ещё не активен',
                'register.account-not-active-yet.title',
              )}
        </h2>
        <p>
          <b>{pending.name}</b>
          {pending.group ? ' · ' + pending.group : ''}
        </p>
        <p className="la-muted">
          {L(
            'Hisobingiz tasdiqlanishi kutilmoqda. O‘qituvchi yoki administrator tasdiqlagach, qayta kiring.',
            'Your account is awaiting approval. Sign in again once your teacher or administrator approves it.',
            'Аккаунт ожидает подтверждения. Войдите снова, когда преподаватель или администратор подтвердит его.',
            'register.account-awaiting-approval-sign.text',
          )}
        </p>
        {pending.fresh && (
          <p className="la-note">
            🔑{' '}
            {L(
              'Ism familiyangiz va 1111 paroli bilan kirasiz. Kirgach, darhol o‘zingizga yangi parol qo‘yasiz.',
              'Log in with your name and the password 1111. Right after logging in you set your own password.',
              'Входите с именем и паролем 1111. Сразу после входа вы зададите свой пароль.',
              'register.log-in-with-name.text',
            )}
          </p>
        )}
        {back(
          'login',
          L('Kirish sahifasi', 'Login page', 'Страница входа', 'register.login-page.text'),
        )}
      </section>
    );
  else if (step === 'guest') body = <GuestInfo L={L} onBack={() => go('login')} onBrowse={close} />;
  else
    body = (
      <section className="la-card" aria-labelledby="la-h">
        {back('login', L('Kirish', 'Log in', 'Войти', 'login.log-in.text'))}
        <h2 id="la-h">
          {L(
            'Kirishda yordam',
            'Help with signing in',
            'Помощь со входом',
            'login.help-with-signing-in.title',
          )}
        </h2>
        <ul className="la-tips">
          <li>
            {L(
              'Ism va familiyani istalgan tartibda yozing: «Ali Valiyev» yoki «Valiyev Ali».',
              'Type your name in any order: “Ali Valiyev” or “Valiyev Ali”.',
              'Имя и фамилию можно писать в любом порядке: «Али Валиев» или «Валиев Али».',
              'login.type-name-in-any.text',
            )}
          </li>
          <li>
            {L(
              'Parol — o‘zingiz qo‘ygan parol. Hali parol qo‘ymagan bo‘lsangiz — boshlang‘ich 1111: kirgach, darhol yangi parol qo‘yasiz va shundan keyin 1111 ishlamaydi.',
              'Password — your own password. If you have not set one yet, use the starting 1111: after logging in you set a new password at once, and then 1111 stops working.',
              'Пароль — ваш собственный. Если вы ещё не задали его — начальный 1111: после входа вы сразу задаёте новый пароль, и 1111 перестаёт работать.',
              'login.password-own-password-if.text',
            )}
          </li>
          <li>
            {L(
              'Parolni unutgan bo‘lsangiz, o‘qituvchingiz yangisini o‘rnatib beradi.',
              'If you forgot the password, your teacher can set a new one.',
              'Если вы забыли пароль, преподаватель установит новый.',
              'login.if-forgot-password-teacher.text',
            )}
          </li>
        </ul>
        <AccountHelpForm />
        <p className="auth-legal">
          <a href={'/privacy?lang=' + lang} target="_blank" rel="noopener">
            {L(
              'Maxfiylik siyosati',
              'Privacy Policy',
              'Политика конфиденциальности',
              'login.privacy-policy.label',
            )}
          </a>
        </p>
      </section>
    );

  return (
    <main className={'la-page la-step-' + step}>
      {/* ✨ orqa fondagi yumshoq nurlar va suzib yuruvchi belgilar (faqat bezak) */}
      <div className="la-floaters" aria-hidden="true">
        {['rocket', 'bulb', 'chart-up', 'gradcap', 'briefcase', 'star'].map((name, i) => (
          <span key={name} className={'la-floater f' + (i + 1)}>
            <img src={artSrc(name)} alt="" decoding="async" />
          </span>
        ))}
      </div>
      <header className="la-top">
        {onClose ? (
          <button
            type="button"
            className="la-close"
            aria-label={L('Yopish', 'Close', 'Закрыть', 'login.close.aria')}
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
          aria-label={L('Til', 'Language', 'Язык', 'login.language.aria')}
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
        {body}
      </div>
      {step === 'login' && (
        <footer className="la-foot">
          <button
            type="button"
            className="la-help"
            aria-label={L(
              'Kirishda yordam',
              'Help with signing in',
              'Помощь со входом',
              'login.help-with-signing-in.aria',
            )}
            onClick={() => go('help')}
          >
            <CircleHelp size={22} aria-hidden="true" />
          </button>
        </footer>
      )}
      {!demo && legacy.frame}
    </main>
  );
}

/* 👀 Mehmon: sayt tuzilishi, sayt haqida va kurslar — hisobsiz ko‘rish mumkin. */
function GuestInfo({
  L,
  onBack,
  onBrowse,
}: {
  L: (uz: string, en: string, ru: string, key?: string, vars?: Vars) => string;
  onBack: () => void;
  onBrowse: () => void;
}) {
  const sections = [
    [
      LayoutDashboard,
      L('Bosh sahifa', 'Home', 'Главная', 'login.home.text'),
      L(
        'Davom etayotgan dars, ballar, e’lonlar va eslatmalar.',
        'Your current lesson, points, news and reminders.',
        'Текущий урок, баллы, объявления и напоминания.',
        'login.current-lesson-points-news.text',
      ),
    ],
    [
      BookOpen,
      L('Kurslar', 'Courses', 'Курсы', 'login.courses.text'),
      L(
        'Fanlar va mavzular: slaydlar, video, testlar va topshiriqlar.',
        'Courses and topics: slides, video, tests and assignments.',
        'Курсы и темы: слайды, видео, тесты и задания.',
        'login.courses-topics-slides-video.text',
      ),
    ],
    [
      Gamepad2,
      L('O‘yin maydoni', 'Game arena', 'Игровая арена', 'login.game-arena.text'),
      L(
        'Jonli test, «Biznes» o‘yini va boshqa bellashuvlar.',
        'Live quiz, the “Business” game and other contests.',
        'Живой тест, игра «Бизнес» и другие состязания.',
        'login.live-quiz-business-game.text',
      ),
    ],
    [
      LibraryBig,
      L('Kutubxona', 'Library', 'Библиотека', 'login.library.text'),
      L(
        'Kitoblar, qo‘llanmalar, qonunlar va namunalar.',
        'Books, guides, laws and templates.',
        'Книги, пособия, законы и образцы.',
        'login.books-guides-laws-templates.text',
      ),
    ],
    [
      Medal,
      L(
        'Yutuqlar va reyting',
        'Achievements and ranking',
        'Достижения и рейтинг',
        'login.achievements-ranking.text',
      ),
      L(
        'Nishonlar, guruh va umumiy reyting.',
        'Badges, group and overall ranking.',
        'Значки, рейтинг группы и общий рейтинг.',
        'login.badges-group-overall-ranking.text',
      ),
    ],
    [
      MessageSquare,
      L('Adminga xabar', 'Message the admin', 'Написать админу', 'login.message-admin.text'),
      L(
        'Savolingizni kurs ichidan administratorga yozing (hisob bilan).',
        'Write your question to the administrator from the course (with an account).',
        'Напишите вопрос администратору прямо из курса (с аккаунтом).',
        'login.write-question-administrator-from.text',
      ),
    ],
  ] as const;
  const courses = (
    catalog.courses as {
      id: string;
      title: string;
      desc?: string;
      icon?: string;
      closed?: boolean;
      paid?: boolean;
    }[]
  )
    .filter((c) => !c.closed)
    .map((c) => ({
      ...c,
      topics:
        c.id === catalog.courses[0]?.id
          ? catalog.topics.length
          : catalog.more.find((m) => m.id === c.id)?.topics.length || 0,
    }));
  return (
    <section className="la-card la-guestinfo" aria-labelledby="la-h">
      <button type="button" className="la-back" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />{' '}
        {L('Kirish', 'Log in', 'Войти', 'login.log-in-2.button')}
      </button>
      <h2 id="la-h">{L('Sayt haqida', 'About the site', 'О сайте', 'login.about-site.title')}</h2>
      <p>
        {L(
          'www.tadbirkorlik-asoslari.uz — talabalar uchun onlayn o‘quv platformasi (Unistay). Fanlarni slaydma-slayd o‘rganasiz, testlarda bilimingizni sinaysiz, kursdoshlar bilan jonli viktorinada bellashasiz va ball to‘playsiz.',
          'www.tadbirkorlik-asoslari.uz is an online learning platform for students (Unistay). Study courses slide by slide, test yourself, compete with classmates in a live quiz and earn points.',
          'www.tadbirkorlik-asoslari.uz — онлайн-платформа для студентов (Unistay). Изучайте курсы по слайдам, проверяйте себя тестами, соревнуйтесь с однокурсниками в живой викторине и набирайте баллы.',
          'login.www-tadbirkorlik-asoslari-uz.text',
        )}
      </p>
      <h3>
        {L(
          'Sayt tuzilishi',
          'How the site is organised',
          'Структура сайта',
          'login.how-site-organised.title',
        )}
      </h3>
      <ul className="la-sections">
        {sections.map(([Icon, title, text]) => (
          <li key={title}>
            <span className="la-ico" aria-hidden="true">
              <Icon size={18} />
            </span>
            <span>
              <b>{title}</b>
              <small>{text}</small>
            </span>
          </li>
        ))}
      </ul>
      <h3>{L('Kurslar', 'Courses', 'Курсы', 'login.courses.title')}</h3>
      <ul className="la-courses">
        {courses.map((c) => (
          <li key={c.id}>
            <span className="la-cico" aria-hidden="true">
              {c.icon || '📘'}
            </span>
            <span>
              <b>{c.title}</b>
              {c.desc && <small>{c.desc}</small>}
              <em>
                {c.topics} {L('ta mavzu', 'topics', 'тем', 'login.topics.text')}
                {c.paid ? ' · ' + L('pullik', 'paid', 'платный', 'login.paid.text') : ''}
              </em>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="la-submit" onClick={onBrowse}>
        {L(
          'Saytni mehmon sifatida ko‘rish',
          'Browse the site as a guest',
          'Смотреть сайт как гость',
          'login.browse-site-as-guest.button',
        )}
      </button>
    </section>
  );
}

/* Avvalgi talaba tizimi yashirin oynada ishlaydi: shu sahifa uning maydonlarini to‘ldiradi va tugmasini bosadi.
   Muvaffaqiyatli kirgach oyna sessiyani o‘zi yuboradi (scripts/legacy-bridge.js → provider.tsx). */
function useLegacyAuth() {
  const frame = useRef<HTMLIFrameElement>(null);
  const win = () => {
    try {
      return (frame.current?.contentWindow as LegacyWindow | null) || null;
    } catch {
      return null;
    }
  };
  async function open(mode: 'log' | 'reg', button: string) {
    for (let i = 0; i < 250; i++) {
      const w = win();
      if (w?.RT?.auth && w.document.readyState !== 'loading') {
        if (!w.document.getElementById(button)) w.RT.auth(mode);
        if (w.document.getElementById(button)) return w;
      }
      await sleep(100);
    }
    throw new Error('service');
  }
  const fill = (w: LegacyWindow, id: string, value: string) => {
    const input = w.document.getElementById(id) as HTMLInputElement | null;
    if (input) input.value = value;
  };
  const classify = (text: string): Outcome => ({
    error: /1111 endi ishlamaydi/i.test(text)
      ? 'changed'
      : /server.{0,12}band|server is busy/i.test(text)
        ? 'busy'
        : /blok|block/i.test(text)
          ? 'blocked'
          : /mavjud|exists/i.test(text)
            ? 'exists'
            : /server|internet|ulan|connect/i.test(text)
              ? 'network'
              : 'wrong',
  });
  const done = (w: LegacyWindow): Outcome => {
    const s = w.RT?.student() || {};
    return {
      ok: true,
      status: s.status || 'pending',
      learnerType: s.learnerType || 'university',
      group: s.group || '',
    };
  };
  /** Tugmani bosib natijani kutadi: oyna yopildi — kirdi; xato matni — rad etildi; guruh tanlovi — bir xil ismlar. */
  async function press(
    w: LegacyWindow,
    button: string,
    errorBox: string,
  ): Promise<'done' | { choose: Choice[] } | { text: string }> {
    const d = w.document,
      b = d.getElementById(button) as HTMLButtonElement,
      box = d.getElementById(errorBox);
    if (box) {
      box.style.display = 'none';
      box.textContent = '';
    }
    b.click();
    for (let i = 0; i < 900; i++) {
      await sleep(100);
      if (!b.isConnected) return 'done' as const;
      if (b.disabled) continue;
      await sleep(80);
      if (!b.isConnected) return 'done' as const;
      const pick = d.getElementById('sqNameChoice') as HTMLSelectElement | null;
      if (pick && button === 'lgGo')
        return {
          choose: Array.from(pick.options)
            .filter((o) => o.value)
            .map((o) => ({ value: o.value, label: o.textContent || o.value })),
        };
      const text = d.getElementById(errorBox)?.textContent || '';
      if (text) return { text };
    }
    return { text: 'internet' };
  }
  async function login(
    parts: string[],
    password: string,
    chosen?: { split: number; id: string },
  ): Promise<Outcome> {
    // «Ism Familiya» va «Familiya Ism» ikkalasini ham asl tizim topadi; uch so‘zli ismlar uchun bo‘linish nuqtalari sinanadi.
    const splits = parts
      .slice(1)
      .map((_, k) => [parts.slice(0, k + 1).join(' '), parts.slice(k + 1).join(' ')]);
    let last: Outcome = { error: 'wrong' };
    for (let k = chosen ? chosen.split : 0; k < splits.length; k++) {
      const w = await open('log', 'lgGo');
      fill(w, 'lgN', splits[k][0]);
      fill(w, 'lgS', splits[k][1]);
      fill(w, 'lgB', password);
      if (chosen) {
        const pick = w.document.getElementById('sqNameChoice') as HTMLSelectElement | null;
        if (pick) pick.value = chosen.id;
      }
      const r = await press(w, 'lgGo', 'lgErr');
      if (r === 'done') return done(w);
      if ('choose' in r) return { choose: r.choose, split: k };
      last = classify(r.text);
      if (chosen || ('error' in last && last.error !== 'wrong')) return last;
    }
    return last;
  }
  async function register(
    first: string,
    last: string,
    learnerType: 'university' | 'independent',
    group: string,
  ): Promise<Outcome> {
    const w = await open('reg', 'rtGo');
    w.SQ_REG = { learnerType, group: learnerType === 'independent' ? '' : group };
    fill(w, 'rtN', first);
    fill(w, 'rtS', last);
    const r = await press(w, 'rtGo', 'rtErr');
    if (r === 'done') return done(w);
    return classify('text' in r ? r.text : '');
  }
  /** 🔗 Google bilan: ulangan profil id bo'yicha ochiladi (scripts/legacy-credentials.mjs → googleLink). */
  async function linked(st: LinkedStudent, token: string): Promise<Outcome> {
    const w = await open('log', 'lgGo');
    const code =
      'g-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + '-link';
    w.SQ_GLINK = { id: st.id, code, token };
    fill(w, 'lgN', st.name.padEnd(2, '.'));
    fill(w, 'lgS', st.surname.padEnd(2, '.'));
    fill(w, 'lgB', code);
    const r = await press(w, 'lgGo', 'lgErr');
    w.SQ_GLINK = null;
    if (r === 'done') return done(w);
    if ('choose' in r) return { error: 'wrong' };
    return classify(r.text);
  }
  return {
    login,
    register,
    linked,
    frame: (
      <iframe
        id="student-login"
        ref={frame}
        className="la-legacy"
        src={LEGACY_LOGIN}
        title="Talaba hisobi"
        aria-hidden="true"
        tabIndex={-1}
      />
    ),
  };
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}
