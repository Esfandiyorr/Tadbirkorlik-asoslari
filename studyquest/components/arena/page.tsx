'use client';
import { ArrowLeft, Lock, Wrench } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { ArenaHeroArt } from './art';
import { ArenaGames, ArenaHomePage, JoinForm } from './home';
import { ArenaRoom } from './room';
import { ArenaCreate } from './create';
import { ArenaReportPage } from './report';
import { ArenaBank, ArenaSet } from './bank';
import { SetEditor } from './editor';
import { tri } from './api';
import { SET_ID } from '@/lib/arena/bank';

/* 🏟 09: Arena yo'llari (#arena/<…>):
     ''                → bosh sahifa
     kod/<kod>         → kod bilan kirish (QR shu havolani ochadi)
     xona/<id>         → xona (o'qituvchi yoki ishtirokchi)
     hisobot/<id>      → o'qituvchi hisoboti
     yangi[/tur[/blanka id]] → o'yin tashkil etish (mavzular — kurs mavzularidan)
     blanka            → «Savollar blankasi» kutubxonasi (poyga — poyga uchun tanlash, meniki — o'zimniki)
     blanka/yangi      → yangi blanka; blanka/<id> — bitta blanka; blanka/<id>/tahrir — tahrirlash
     oyinlarim         → o'yinlarim va hisobotlar
     toplam[/id|yangi] → eski havola: savollar blankasi
     yopiq/<nima>      → yopilgan eski o'yin haqida xabar
   Vositalar (vositalar, c/<bo'lim>, t/<vosita>, j/, h/) — components/games.tsx'da. */

const ROOM_ID = /^r[a-f0-9]{16}$/;

export function ArenaPage({ sub }: { sub: string }) {
  const [head, a = '', b = ''] = sub.split('/');
  if (head === 'kod') return <JoinByCode code={a} />;
  if (head === 'xona' && ROOM_ID.test(a)) return <ArenaRoom key={a} id={a} />;
  if (head === 'hisobot' && ROOM_ID.test(a)) return <ArenaReportPage key={a} id={a} />;
  if (head === 'yangi') return <ArenaCreate key={a + b} mode={a} from={b} />;
  if (head === 'blanka' || head === 'toplam') {
    if (a === 'yangi') return <SetEditor key="yangi" id="" />;
    if (SET_ID.test(a))
      return b === 'tahrir' || head === 'toplam' ? (
        <SetEditor key={a} id={a} />
      ) : (
        <ArenaSet key={a} id={a} />
      );
    return <ArenaBank key={a} race={a === 'poyga'} mine={a === 'meniki'} />;
  }
  if (head === 'oyinlarim') return <ArenaGames />;
  if (head === 'yopiq') return <ArenaClosed what={a || b} />;
  return <ArenaHomePage />;
}

function JoinByCode({ code }: { code: string }) {
  const { lang } = useApp();
  const L = tri(lang);
  return (
    <section className="panel ar-panel ar-joinpage" aria-labelledby="ar-kod-h">
      <Button variant="ghost" onClick={() => navigate('arena')}>
        <ArrowLeft size={18} /> Arena
      </Button>
      <ArenaHeroArt />
      <h1 id="ar-kod-h">
        {L('Xonaga kirish', 'Join the room', 'Вход в комнату', 'arena.join-room.title')}
      </h1>
      <p>
        {L(
          'Kod to‘g‘ri bo‘lsa «Kirish» ni bosing. Taxallus katta ekranda ko‘rinadi — ism-familiya shart emas.',
          'Press “Join” if the code is right. Your nickname is shown on the big screen — no full name needed.',
          'Нажмите «Войти», если код верный. На большом экране виден ник — полное имя не нужно.',
          'arena.press-join-if-code.text',
        )}
      </p>
      <JoinForm initial={code.replace(/\D/g, '').slice(0, 6)} autoFocus />
    </section>
  );
}

/** Yopilgan eski o'yin (eski havola, /poyga, eski arena sahifasi). Natijalar va ballar o'chirilmagan. */
export function ArenaClosed({ what = '' }: { what?: string }) {
  const { lang } = useApp();
  const L = tri(lang);
  return (
    <section className="panel ar-panel ar-closed" role="status" aria-labelledby="ar-closed-h">
      <span className="ar-closed-ic" aria-hidden="true">
        <Lock size={26} />
      </span>
      <h1 id="ar-closed-h">
        {what === 'poyga'
          ? L(
              'Kunlik poyga yopildi',
              'The daily race is closed',
              'Ежедневная гонка закрыта',
              'arena.daily-race-closed.title',
            )
          : L(
              'Bu o‘yin yopildi',
              'This game is closed',
              'Эта игра закрыта',
              'arena.this-game-closed.title',
            )}
      </h1>
      <p>
        {L(
          'Arena endi faqat o‘qishga yordam beradigan o‘yinlar bilan ishlaydi: Jonli test, Jamoaviy poyga va Logoni top. Eski natijalar va ballaringiz saqlangan.',
          'The Arena now runs only learning games: Live quiz, Team race and Guess the logo. Your past results and points are kept.',
          'Теперь в Арене только учебные игры: живой тест, командная гонка и «Угадай логотип». Ваши прошлые результаты и баллы сохранены.',
          'arena.arena-now-runs-only.text',
        )}
      </p>
      <div className="ar-actions">
        <Button onClick={() => navigate('arena')}>
          {L(
            'Arena — Jonli test',
            'Arena — Live quiz',
            'Арена — Живой тест',
            'arena.arena-live-quiz.button',
          )}
        </Button>
        <Button variant="outline" onClick={() => navigate('arena/vositalar')}>
          <Wrench size={16} />{' '}
          {L('Dars vositalari', 'Class tools', 'Инструменты урока', 'arena.class-tools-3.button')}
        </Button>
      </div>
    </section>
  );
}
