'use client';
import {
  Component,
  useEffect,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from 'react';
import { RotateCw } from 'lucide-react';
import { recoverSafely } from './cms/live';
import { useApp } from './provider';
import { sectionBroke } from './usage';
import { Button } from './ui/button';
import { tr } from '@/lib/points';

/* 🧩 11: sayt bo'limlari alohida bo'laklarda. Sahifa ochilganda faqat menyu va ochilayotgan bo'lim yuklanadi:
   boshqaruv paneli, muharrir, dars o'quvchisi yoki kutubxona kerak bo'lgandagina keladi. Bo'lak kelmasa (internet
   uzildi) yoki bo'limda xato bo'lsa — faqat o'sha joyda «Qayta urinish» chiqadi, menyu va qolgan sahifa ishlayveradi. */
type Load<P> = () => Promise<ComponentType<P>>;
type Options = {
  /** yuklanguncha ko'rinadigan narsa; berilmasa — bo'lim o'rnini ushlab turadigan kulrang chiziqlar */
  wait?: ReactNode;
  /** kichik, yordamchi qism: kelmasa ham xabar chiqmaydi */
  quiet?: boolean;
};
export type Part<P> = ComponentType<P> & { preload: () => void };

export function part<P extends object>(load: Load<P>, options: Options = {}): Part<P> {
  let View: ComponentType<P> | null = null,
    failed = false,
    going = false;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((f) => f());
  const get = () => {
    if (View || going) return;
    going = true;
    load()
      .then(
        (v) => {
          View = v;
          failed = false;
        },
        () => {
          failed = true;
          if (!options.quiet) sectionBroke();
        },
      )
      .finally(() => {
        going = false;
        tell();
      });
  };
  const subscribe = (f: () => void) => {
    listeners.add(f);
    get();
    return () => void listeners.delete(f);
  };
  const state = () => (View ? 'ready' : failed ? 'failed' : 'wait');
  function PartView(props: P) {
    const now = useSyncExternalStore(subscribe, state, () => 'wait');
    if (now === 'ready' && View) {
      const Ready = View;
      return (
        <Guard quiet={options.quiet}>
          <Ready {...props} />
        </Guard>
      );
    }
    if (now === 'failed') return options.quiet ? null : <PartFailed onRetry={get} />;
    return options.wait === undefined ? <PartWait /> : options.wait;
  }
  return Object.assign(PartView, { preload: get });
}

/** Bo'lim kelguncha: joyi oldindan band (pastki qism sakramaydi), chiziqlar faqat kutish cho'zilsa ko'rinadi. */
export function PartWait() {
  return (
    <div className="part-wait" aria-busy="true">
      <i />
      <i />
      <i />
    </div>
  );
}

function PartFailed({ onRetry }: { onRetry: () => void }) {
  const { lang } = useApp();
  const [tried, setTried] = useState(false);
  // sayt yangilangan bo'lsa eski bo'lak serverda yo'q: ikkinchi urinishda sahifaning o'zi yangidan ochiladi
  const again = () => {
    if (tried && navigator.onLine) return location.reload();
    setTried(true);
    onRetry();
  };
  // internet qaytsa — o'zi qayta urinadi
  useEffect(() => {
    window.addEventListener('online', onRetry);
    return () => window.removeEventListener('online', onRetry);
  }, [onRetry]);
  return (
    <section className="panel part-failed" role="alert" data-testid="part-failed">
      <h2>
        {tr(
          lang,
          'Bu bo‘lim yuklanmadi',
          'This section did not load',
          'Раздел не загрузился',
          'status.section-did-not-load.title',
        )}
      </h2>
      <p>
        {tr(
          lang,
          'Internet aloqasini tekshirib, qayta urinib ko‘ring. Saytning qolgan qismi ishlayveradi.',
          'Check your connection and try again. The rest of the site keeps working.',
          'Проверьте подключение и попробуйте снова. Остальная часть сайта работает.',
          'status.section-did-not-load.text',
        )}
      </p>
      <Button onClick={again}>
        <RotateCw size={16} />
        {tr(lang, 'Qayta urinish', 'Try again', 'Повторить', 'status.section-try-again.button')}
      </Button>
    </section>
  );
}

/** Bitta bo'limdagi xato butun sahifani yiqitmasin. Sabab administrator qo'ygan dizayn yoki matn bo'lsa — sahifa
    bir marta standart ko'rinishda qayta ochiladi (recoverSafely, app/error.tsx dagi kabi). */
export class Guard extends Component<
  { children: ReactNode; quiet?: boolean },
  { bad: boolean; n: number }
> {
  state = { bad: false, n: 0 };
  static getDerivedStateFromError() {
    return { bad: true };
  }
  componentDidCatch(error: Error) {
    console.error('Unistay section error:', error?.message);
    sectionBroke(this.props.quiet);
    if (this.props.quiet) return;
    recoverSafely();
  }
  render() {
    if (!this.state.bad) return this.props.children;
    return this.props.quiet ? null : (
      <PartFailed onRetry={() => this.setState((s) => ({ bad: false, n: s.n + 1 }))} />
    );
  }
}
