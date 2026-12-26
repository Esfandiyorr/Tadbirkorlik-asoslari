'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { LinkIcon, ShieldCheck } from 'lucide-react';
import { Lost, PASSPORT_API, useWords, Wait } from './common';
import { PortfolioView } from './view';
import type { Portfolio } from '@/lib/passport';

/* 🔗 19: ulashilgan portfolio (#portfolio/<kalit>) — mehmon ham ko'radi. Kalit manzilning # qismida turadi (serverga va
   uning jurnaliga bormaydi) va faqat sarlavhada yuboriladi; hisob seansi qo'shilmaydi. Hech narsa brauzerda
   saqlanmaydi: orqaga qaytilganda yoki oyna qayta ochilganda server yana so'raladi, havola yopilgan bo'lsa — ko'rinish
   shu zahoti olib tashlanadi. Yopilgan, muddati tugagan va noto'g'ri havola bir xil javob beradi. */
type State =
  { kind: 'wait' } | { kind: 'ok'; p: Portfolio } | { kind: 'closed' } | { kind: 'lost' };
export function PortfolioPage({ token }: { token: string }) {
  const { L } = useWords();
  const [s, set] = useState<State>({ kind: 'wait' });
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    const put = (v: State) => mine === turn.current && set(v);
    try {
      const r = await fetch(PASSPORT_API + '?view=public', {
        headers: { 'X-Share': token },
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      });
      if (r.status === 404) return put({ kind: 'closed' });
      if (!r.ok) throw new Error();
      put({ kind: 'ok', p: (await r.json()) as Portfolio });
    } catch {
      // aloqa yo'qligida eski nusxa ham ko'rsatib turilmaydi
      put({ kind: 'lost' });
    }
  }, [token]);
  useEffect(() => {
    set({ kind: 'wait' });
    void load();
    const again = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const back = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      set({ kind: 'wait' });
      void load();
    };
    document.addEventListener('visibilitychange', again);
    window.addEventListener('pageshow', back);
    return () => {
      turn.current++;
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('pageshow', back);
    };
  }, [load]);
  if (s.kind === 'wait') return <Wait />;
  if (s.kind === 'lost') return <Lost retry={() => void load()} />;
  if (s.kind === 'closed')
    return (
      <section className="panel pp-empty" role="status">
        <LinkIcon size={30} aria-hidden="true" />
        <h1>
          {L(
            'Bu havola ishlamaydi',
            'This link does not work',
            'Эта ссылка не работает',
            'passport.link-not-working.title',
          )}
        </h1>
        <p>
          {L(
            'Egasi uni yopgan, muddati tugagan yoki manzil to‘liq ko‘chirilmagan. Egasidan yangi havola so‘rang.',
            'The owner closed it, it expired, or the address was not copied in full. Ask the owner for a new link.',
            'Владелец закрыл её, срок истёк или адрес скопирован не полностью. Попросите у владельца новую ссылку.',
            'passport.link-closed-explained.text',
          )}
        </p>
      </section>
    );
  return (
    <div className="pp pp-public">
      <PortfolioView p={s.p} />
      <p className="pp-note">
        <ShieldCheck size={17} aria-hidden="true" />
        {L(
          'Bu sahifani egasi ulashgan va istalgan payt yopishi mumkin. Sertifikat raqamini bosib, uning haqiqiyligini alohida tekshirasiz.',
          'The owner shared this page and can close it at any time. Open a certificate number to check that it is genuine.',
          'Этой страницей поделился владелец и может закрыть её в любой момент. Нажмите номер сертификата, чтобы проверить его подлинность.',
          'passport.shared-by-owner.text',
        )}
      </p>
    </div>
  );
}
