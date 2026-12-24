'use client';
import './cms/preview-gate';
import { responseError } from '@/lib/outcome';
import { takeEarly } from './early-data';
import { SiteContentLayer } from './site-content';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
  useSyncExternalStore,
} from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { firebaseAuth, freshIdToken } from '@/lib/firebase-client';
import { legacySessionToken } from '@/lib/legacy-session';
import { setRtSession } from '@/lib/rt-auth';
import type { Data, Lang, Actor } from '@/lib/types';
import { cmsVersion, subscribeCms } from '@/lib/cms/runtime';
type Legacy = {
  id: string;
  name: string;
  surname: string;
  group?: string;
  learnerType?: string;
  status: string;
};
type Context = {
  data: Data | null;
  lang: Lang;
  setLang: (l: Lang) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  loading: boolean;
  error: string;
  /** har safar sahifa ma'lumoti olinmay qolganda oshadi (kirish oynasi haqiqiy sababni ko'rsatishi uchun) */
  errorSeq: number;
  /** kirish oynasi qayta urinayotganda: talaba tizimidan kelgan seans yana qabul qilinsin */
  retrySession: () => void;
  refresh: () => Promise<void>;
  call: <T = any>(action: string, input: unknown) => Promise<T>;
  request: (url: string, init?: RequestInit) => Promise<Response>;
  toast: (s: string) => void;
  message: string;
  legacy: Legacy | null;
  login: boolean;
  setLogin: (v: boolean) => void;
  demoLogin: (role: string) => Promise<void>;
  logout: () => Promise<void>;
  useEmailMode: () => void;
  /** 🔗 Google bilan kirgan talaba eski profilini ulayotganda kirish oynasi Google hisobi bilan yopilib qolmasin */
  holdLogin: (v: boolean) => void;
  /** demo/sinov muhiti (jonli bazalarga yozilmaydi) — mehmon uchun ham */
  demo: boolean;
  /** 🐘 mustaqil (UZCLOUD) rejim: login + parol, seans HttpOnly cookie'da, Firebase ishlatilmaydi */
  standalone: boolean;
  /** mustaqil rejimda kirish (xato bo'lsa — serverning xabari bilan Error). mfa: true — ikkinchi bosqich kodi kerak */
  passwordLogin: (login: string, password: string) => Promise<{ mfa: boolean }>;
  /** mustaqil rejim: kirishning ikkinchi bosqichi (autentifikator ilova kodi yoki zaxira kod) */
  completeMfa: (code: string) => Promise<void>;
};
const C = createContext<Context | null>(null);
export const useApp = () => useContext(C)!;
export function Provider({
  children,
  demoMode = false,
  standaloneMode = false,
}: {
  children: ReactNode;
  demoMode?: boolean;
  standaloneMode?: boolean;
}) {
  // 10.1: administrator nashr qilgan (yoki muharrirda yozayotgan) matn o'zgarsa — useApp ishlatgan joylar yangilanadi
  useSyncExternalStore(subscribeCms, cmsVersion, () => 0);
  const [data, setData] = useState<Data | null>(null),
    [lang, setLanguage] = useState<Lang>('uz'),
    [dark, setDarkness] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [errorSeq, setErrorSeq] = useState(0),
    [message, setMessage] = useState(''),
    [legacy, setLegacy] = useState<Legacy | null>(null),
    [login, setLogin] = useState(false),
    [token, setToken] = useState(''),
    [preferLegacy, setPreferLegacy] = useState(false),
    [hold, setHold] = useState(false);
  // har yangi xabar o'z 4,5 soniyasini oladi: oldingi xabar taymeri uni erta o'chirmaydi
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toast = useCallback((s: string) => {
    setMessage(s);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setMessage(''), 4500);
  }, []);
  const receivedSession = useRef('');
  const ownerAccess = useRef({ token: '', until: 0 });
  const accessPending = useRef<Promise<void> | null>(null);
  const refreshVersion = useRef(0);
  const request = useCallback(
    async (url: string, init: RequestInit = {}) => {
      // 🐘 mustaqil rejim: seans cookie'si brauzerning o'zi yuboradi — token va administrator kaliti yo'q
      if (standaloneMode) return fetch(url, { ...init, cache: 'no-store' });
      const h = new Headers(init.headers);
      const auth = demoMode ? null : firebaseAuth();
      let current = token,
        usingLegacy = false;
      let old: Legacy | null = null;
      try {
        old = demoMode ? null : JSON.parse(localStorage.getItem('terdu_student') || 'null');
      } catch {}
      if (!demoMode && preferLegacy && old && process.env.NEXT_PUBLIC_FIREBASE_API_KEY) {
        current = await legacySessionToken(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
        usingLegacy = true;
      } else if (auth?.currentUser) current = await freshIdToken(auth.currentUser, lang);
      if (current) {
        h.set('Authorization', 'Bearer ' + current);
        if (old && usingLegacy) h.set('X-Legacy-Student', old.id);
      }
      if (
        !demoMode &&
        current &&
        (ownerAccess.current.token !== current || ownerAccess.current.until < Date.now())
      ) {
        if (accessPending.current) await accessPending.current;
        if (ownerAccess.current.token !== current || ownerAccess.current.until < Date.now()) {
          accessPending.current = (async () => {
            const access = await fetch('/api/admin-access', {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + current },
              cache: 'no-store',
            });
            if (access.ok || access.status === 403)
              ownerAccess.current = {
                token: current,
                until: Date.now() + (access.ok ? 300000 : 10000),
              };
          })();
          try {
            await accessPending.current;
          } finally {
            accessPending.current = null;
          }
        }
      }
      return fetch(url, { ...init, headers: h, cache: 'no-store' });
    },
    [token, demoMode, standaloneMode, preferLegacy, lang],
  );
  const refresh = useCallback(async () => {
    const version = ++refreshVersion.current;
    try {
      // mustaqil rejimda o'qituvchi/administrator bo'limi hali yoqilmagan — oddiy holat so'raladi
      const staffView = !standaloneMode && /^#(?:admin|teacher)(?:\/|$)/.test(location.hash);
      // sahifa bilan birga yuborilgan birinchi so'rov (bo'lsa) — faqat bir marta ishlatiladi
      const first = standaloneMode ? await takeEarly('platform') : null;
      const r = first || (await request('/api/platform' + (staffView ? '?view=staff' : '')));
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      if (version !== refreshVersion.current) return;
      setData((previous) => ({
        ...d,
        ...(previous?.user &&
        d.user &&
        previous.user.id === d.user.id &&
        previous.studentPasswordSetup &&
        !d.studentPasswordSetup
          ? { studentPasswordSetup: previous.studentPasswordSetup }
          : {}),
      }));
      setError('');
    } catch (e) {
      if (version !== refreshVersion.current) return;
      // A revoked or expired saved session must not hide the sign-in screen.
      // Load only public data; keep the account and its academic records intact.
      try {
        const publicResponse = await fetch('/api/platform', { cache: 'no-store' });
        const publicData = publicResponse.ok ? await publicResponse.json() : null;
        if (version !== refreshVersion.current) return;
        if (publicData) {
          setData(publicData);
          setLegacy(null);
        }
      } catch {}
      if (version !== refreshVersion.current) return;
      setError(e instanceof Error ? e.message : 'Ulanishda xatolik');
      setErrorSeq((n) => n + 1);
    } finally {
      if (version === refreshVersion.current) setLoading(false);
    }
  }, [request]);
  const call = useCallback(
    async <T,>(action: string, input: unknown) => {
      const r = await request('/api/platform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, input }),
      });
      // xatoda HTTP holati va server kodi saqlanadi (uzilishni oddiy xatodan ajratish uchun — lib/outcome.ts)
      if (!r.ok) throw await responseError(r);
      const v = await r.json();
      if (['slide', 'beginLesson'].includes(action) && v.progress) {
        setData((d) =>
          d
            ? {
                ...d,
                progress: [...(d.progress || []).filter((p) => p.id !== v.progress.id), v.progress],
              }
            : d,
        );
      } else if (!['getLesson', 'enroll', 'beginQuiz'].includes(action)) {
        await refresh();
        if (action === 'initializeStudentPasswords')
          setData((d) => (d ? { ...d, studentPasswordSetup: v } : d));
      }
      return v as T;
    },
    [refresh, request],
  );
  // 🔐 arena bazasi kaliti shu foydalanuvchiga beriladi (lib/rt-auth.ts); hisob almashsa — yangisi olinadi
  // (render paytida: bolalar komponentlarining effektlari provider effektidan oldin ishlaydi — arena birinchi
  // so'rovdayoq to'g'ri hisob bilan kalit so'rashi kerak; funksiya faqat modul ichidagi qiymatni almashtiradi)
  setRtSession(data?.user?.id || legacy?.id || 'guest', request);
  useEffect(() => {
    // qayta yuklashdan oldin qoldirilgan xabar (masalan, «🔑 Yangi parol saqlandi»)
    try {
      const flash = sessionStorage.getItem('sq-flash');
      if (flash) {
        sessionStorage.removeItem('sq-flash');
        toast(flash);
      }
    } catch {}
    try {
      setLanguage((localStorage.getItem('sq-lang') as Lang) || 'uz');
      setDarkness(localStorage.getItem('sq-theme') === 'dark');
      if (standaloneMode) return;
      const s = JSON.parse(localStorage.getItem('terdu_student') || 'null');
      if (s) {
        setPreferLegacy(localStorage.getItem('sq-session-mode') !== 'email');
        setLegacy({
          id: s.id,
          name: s.name,
          surname: s.surname,
          group: s.group,
          learnerType: s.learnerType,
          status: s.status,
        });
      }
    } catch {}
    const a = demoMode || standaloneMode ? null : firebaseAuth();
    if (a)
      return onAuthStateChanged(a, (u) => {
        if (u)
          u.getIdToken()
            .then(setToken)
            .catch(() => setToken(''));
        else setToken('');
      });
  }, []);
  const dataRef = useRef<Data | null>(null);
  dataRef.current = data;
  /** Asl taqdimotdan chiqqanda: faqat akademik yozuv va mavzular holati (RTDB) — butun holat qayta o'qilmaydi. */
  const refreshAcademic = useCallback(async () => {
    if (standaloneMode) return refresh();
    try {
      const r = await request('/api/platform?view=me'),
        v = await r.json();
      if (!r.ok) throw new Error(v.error);
      setData((d) =>
        d?.user && v.user
          ? {
              ...d,
              user: { ...d.user, ...v.user, id: d.user.id, role: d.user.role },
              ...(v.lessonAccess ? { lessonAccess: v.lessonAccess } : {}),
              ...(v.course ? { course: v.course } : {}),
            }
          : d,
      );
    } catch {
      void refresh();
    }
  }, [request, refresh, standaloneMode]);
  useEffect(() => {
    void refresh();
    let previous = location.hash;
    const enterStaff = () => {
      const next = location.hash;
      if (/^#(?:admin|teacher)(?:\/|$)/.test(next)) void refresh();
      else if (previous.startsWith('#lesson/') && !next.startsWith('#lesson/')) {
        const left = decodeURIComponent(previous.slice(8).split(/[/?]/)[0]);
        const lesson = dataRef.current?.lessons.find((l) => l.id === left);
        if (lesson?.legacyFile && dataRef.current?.user) void refreshAcademic();
        else void refresh();
      }
      previous = next;
    };
    window.addEventListener('hashchange', enterStaff);
    return () => window.removeEventListener('hashchange', enterStaff);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refresh]);
  useEffect(() => {
    const f = (e: MessageEvent) => {
      if (demoMode || standaloneMode) return;
      if (
        e.origin !== location.origin ||
        e.data?.source !== 'studyquest-legacy' ||
        e.data.type !== 'session'
      )
        return;
      const frames = document.querySelectorAll<HTMLIFrameElement>(
        '#legacy-login, #student-login, iframe[data-native-engine]',
      );
      if (!Array.from(frames).some((frame) => e.source === frame.contentWindow)) return;
      const s = e.data.student as Legacy | null;
      if (s && (s.status === 'ok' || s.learnerType === 'independent')) {
        const identity = JSON.stringify(s) + localStorage.getItem('terdu_sa');
        if (receivedSession.current === identity) return;
        receivedSession.current = identity;
        setLegacy(s);
        setPreferLegacy(true);
        localStorage.setItem('sq-session-mode', 'legacy');
        void refresh();
      }
    };
    window.addEventListener('message', f);
    return () => window.removeEventListener('message', f);
  }, [refresh]);
  useEffect(() => {
    // Stored names alone are not proof of a successful sign-in.
    // Keep the form open until the server accepts the account and ownership token.
    if (!data?.user) return;
    if (preferLegacy && (!legacy || data.user.id !== 'legacy_' + legacy.id)) return;
    // Google hisobi bilan kirildi, lekin talaba hali eski profilini ulash-ulamasligini tanlamadi
    if (hold && !data.user.id.startsWith('legacy_')) return;
    setLogin(false);
    if (location.hash === '#login') location.hash = 'home';
  }, [data, preferLegacy, legacy, hold]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.classList.toggle('dark', dark);
  }, [lang, dark]);
  const setLang = (l: Lang) => {
    setLanguage(l);
    localStorage.setItem('sq-lang', l);
  };
  const setDark = (v: boolean) => {
    setDarkness(v);
    localStorage.setItem('sq-theme', v ? 'dark' : 'light');
  };
  const demoLogin = async (role: string) => {
    const r = await fetch('/api/auth/demo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'demo-' + role }),
    });
    if (!r.ok) throw new Error('Demo kirish mavjud emas');
    await refresh();
  };
  const passwordLogin = async (login: string, password: string) => {
    const r = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login, password }),
      cache: 'no-store',
    });
    const v = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(v.error || 'Kirish bajarilmadi');
    if (v.mfa) return { mfa: true };
    await refresh();
    return { mfa: false };
  };
  const completeMfa = async (code: string) => {
    const r = await fetch('/api/auth/mfa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      cache: 'no-store',
    });
    const v = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(v.error || 'Kod qabul qilinmadi');
    await refresh();
  };
  const useEmailMode = () => {
    receivedSession.current = '';
    setPreferLegacy(false);
    setLegacy(null);
    localStorage.removeItem('terdu_student');
    localStorage.removeItem('terdu_sa');
    localStorage.setItem('sq-session-mode', 'email');
  };
  const showLogin = (v: boolean) => {
    if (v) {
      setPreferLegacy(true);
      localStorage.setItem('sq-session-mode', 'legacy');
    }
    setLogin(v);
  };
  const logout = async () => {
    receivedSession.current = '';
    if (standaloneMode) {
      await fetch('/api/auth/session', { method: 'DELETE', cache: 'no-store' }).catch(() => {});
      const r = await fetch('/api/platform', { cache: 'no-store' });
      if (r.ok) setData(await r.json());
      return;
    }
    const a = demoMode ? null : firebaseAuth();
    if (accessPending.current) await accessPending.current.catch(() => {});
    await fetch('/api/admin-access', { method: 'DELETE' });
    ownerAccess.current = { token: '', until: 0 };
    if (a?.currentUser) await signOut(a);
    await fetch('/api/auth/demo', { method: 'DELETE' });
    if (!demoMode) {
      localStorage.removeItem('terdu_student');
      localStorage.removeItem('terdu_sa');
    }
    setLegacy(null);
    setToken('');
    const r = await fetch('/api/platform', { cache: 'no-store' });
    if (r.ok) setData(await r.json());
  };
  return (
    <C.Provider
      value={{
        demo: demoMode,
        standalone: standaloneMode,
        passwordLogin,
        completeMfa,
        data,
        lang,
        setLang,
        dark,
        setDark,
        loading,
        error,
        errorSeq,
        retrySession: () => (receivedSession.current = ''),
        refresh,
        call,
        request,
        toast,
        message,
        legacy,
        login,
        setLogin: showLogin,
        holdLogin: setHold,
        demoLogin,
        logout,
        useEmailMode,
      }}
    >
      {children}
      <SiteContentLayer />
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </C.Provider>
  );
}
