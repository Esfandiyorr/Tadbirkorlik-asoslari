'use client';
import { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { ArrowLeft, Users } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { navigate } from './nav';
import { NativeSurface } from './native-surface';
import { BrandGame } from './brand-game';
import { ROOM_CODE, staffIdentity, staffPlayer, type ArenaMe } from './arena-online';
import { BiznesGame } from './biznes';
import { LiveQuizFrame } from './live-quiz-frame';
import { SiteVisual } from './site-content';
import { EduHub } from './edu/hub';
import { ALL_BUILTIN, BUILTIN_CATS, EDU_IMAGE, type Tri } from '@/lib/edu/catalog';
import { closedArenaRoute, oldGamesOpen } from '@/lib/arena/closed';

/* 🎮 «O'yin maydoni» (EduMetod): katalog (o'yinlar, 50 ta interaktiv vosita, metodlar, talaba xizmatlari, foydali
   saytlar), talaba o'zi tuzadigan jonli test va jonli xonalar. Arenada qolgan o'yinlar (2026-11): Jamoaviy poyga,
   Biznes, Brendni top, Puzzle (yakka, duel, jamoaviy), Jonli test, Yozuv marafoni, Krossvord yasash. */

const wait = () => <div className="skeleton h-40" />;
const EduTool = dynamic(() => import('./edu/tool').then((m) => m.EduTool), {
  ssr: false,
  loading: wait,
});
const QuizHub = dynamic(() => import('./edu/live-quiz').then((m) => m.QuizHub), {
  ssr: false,
  loading: wait,
});
const Practice = dynamic(() => import('./edu/practice').then((m) => m.Practice), {
  ssr: false,
  loading: wait,
});
const JoinRoom = dynamic(() => import('./edu/join').then((m) => m.JoinRoom), {
  ssr: false,
  loading: wait,
});
const HostRoom = dynamic(() => import('./edu/join').then((m) => m.HostRoom), {
  ssr: false,
  loading: wait,
});
const ArenaPage = dynamic(() => import('./arena/page').then((m) => m.ArenaPage), {
  ssr: false,
  loading: wait,
});
const ArenaClosed = dynamic(() => import('./arena/page').then((m) => m.ArenaClosed), {
  ssr: false,
  loading: wait,
});

/** Administrator «Matnlar va rasmlar»da almashtira oladigan rasmlar (banner, bo'limlar, kartochkalar). */
export const arenaVisuals: { key: string; label: Tri; icon: string }[] = [
  {
    key: EDU_IMAGE('hero'),
    label: ['Banner rasmi', 'Banner picture', 'Картинка баннера'],
    icon: '🎮',
  },
  ...BUILTIN_CATS.map((c) => ({
    key: EDU_IMAGE('cat-' + c.id),
    label: ['Bo‘lim · ' + c.title[0], 'Category · ' + c.title[1], 'Раздел · ' + c.title[2]] as Tri,
    icon: c.icon,
  })),
  ...ALL_BUILTIN.map((x) => ({ key: EDU_IMAGE(x.id), label: x.title, icon: x.icon })),
];

/** Eski arenada (iframe) ochiladigan, saqlab qolingan o'yinlar. */
const LEGACY = /^(create\/(pzl|pzt)|puzzle|yozuv|kross)$/;
const LEGACY_TITLE: Record<string, [string, Tri]> = {
  'create/pzl': ['🧩', ['Puzzle duel', 'Puzzle duel', 'Пазл-дуэль']],
  'create/pzt': ['🖼️', ['Jamoaviy puzzle', 'Team puzzle', 'Командный пазл']],
  puzzle: ['🧩', ['Puzzle', 'Jigsaw puzzle', 'Пазл']],
  yozuv: ['⌨️', ['Yozuv marafoni', 'Typing marathon', 'Марафон набора']],
  kross: ['✏️', ['Krossvord yasash', 'Crossword maker', 'Конструктор кроссвордов']],
};
const T3 = (lang: string, x: Tri) => (lang === 'en' ? x[1] : lang === 'ru' ? x[2] : x[0]);

/** Onlayn ro'yxat, vositalar va jonli xonalar uchun o'yinchi (talaba hisobi yoki o'qituvchi o'yinchisi). */
function useArenaMe(): ArenaMe | null {
  const { data, legacy } = useApp();
  const user = data?.user,
    staff = user?.role === 'teacher' || user?.role === 'admin',
    independent = user?.role === 'student' && user.learnerType === 'independent',
    canArena =
      !independent && (staff || !!legacy || data?.mode === 'demo' || user?.role === 'student');
  const legacyPlayer =
    !!legacy && legacy.learnerType !== 'independent' && (!legacy.status || legacy.status === 'ok');
  const me: ArenaMe | null = !canArena
    ? null
    : legacyPlayer
      ? {
          id: legacy!.id,
          name: legacy!.name || '',
          surname: legacy!.surname || '',
          group: legacy!.group || '',
        }
      : legacy
        ? null
        : staff && user
          ? staffIdentity(user)
          : data?.mode === 'demo' && user
            ? {
                id: user.id,
                name: user.name.split(' ')[0],
                surname: user.name.split(' ').slice(1).join(' '),
                group: user.classId || '',
              }
            : null;
  return me;
}

/* 🏟 09: Arena — «Jonli test» (klassik, Jamoaviy poyga, Brendni top: components/arena/*) va o'yin bo'lmagan dars
   vositalari. Eski o'yinlar yopilgan (lib/arena/closed.ts): eski havola «yopildi» xabarini ko'rsatadi. */
export function Games({ sub = '' }: { sub?: string }) {
  return oldGamesOpen() ? <LegacyGames sub={sub} /> : <ArenaAndTools sub={sub} />;
}

function ArenaAndTools({ sub }: { sub: string }) {
  const me = useArenaMe();
  const [head, ...rest] = sub.split('/');
  if (closedArenaRoute(sub)) return <ArenaClosed what={head === 'live' ? 'eski' : ''} />;
  if (head === 't' && rest[0]) {
    const [id, share] = rest.join('/').split('~');
    return <EduTool id={id} share={share} me={me} />;
  }
  if (head === 'jonli' && rest[0] === 'mashq' && rest[1]) return <Practice id={rest[1]} />;
  if (head === 'j') return <JoinRoom pin={rest[0] || ''} me={me} />;
  if (head === 'h') return <HostRoom kind={rest[0] || ''} pin={rest[1] || ''} me={me} />;
  if (head === 'c') return <EduHub me={null} cat={rest[0] || ''} tools />;
  if (head === 'vositalar') return <EduHub me={null} tools />;
  return <ArenaPage sub={sub} />;
}

/** Eski o'yin maydoni — faqat NEXT_PUBLIC_ARENA_OLD_GAMES=open bo'lsa (ortga qaytarish). */
function LegacyGames({ sub = '' }: { sub?: string }) {
  const { data, lang, legacy, setLogin } = useApp();
  const user = data?.user,
    staff = user?.role === 'teacher' || user?.role === 'admin',
    signedIn = !!user || !!legacy;
  const me = useArenaMe();
  const L = (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
  const oldLink =
    sub === 'live' && typeof window !== 'undefined'
      ? new URLSearchParams(location.search).get('arena') || ''
      : '';
  // eski «Guruh arenasi» havolalari: #/live → jonli test, #/room/KOD → juftlik xonasi, qolgani → o'yin maydoni
  useEffect(() => {
    if (sub !== 'live') return;
    const url = new URL(location.href);
    url.searchParams.delete('arena');
    history.replaceState(history.state, '', url.href);
    const room = oldLink.match(/^#\/room\/([A-Z0-9]{4})$/i)?.[1]?.toUpperCase();
    // arenada qolgan eski o'yin havolasi (#/puzzle, #/yozuv, #/kross, #/create/pzl…) — o'sha o'yinga
    const kept = oldLink.replace(/^#\//, '');
    navigate(
      /^#\/live\/?$/.test(oldLink)
        ? 'arena/play/live'
        : room && ROOM_CODE.test(room)
          ? 'arena/room/' + room
          : LEGACY.test(kept)
            ? 'arena/play/' + kept
            : 'arena',
    );
  }, [sub, oldLink]);
  const [head, ...rest] = sub.split('/');
  const back = (
    <Button variant="ghost" onClick={() => navigate('arena')}>
      <ArrowLeft size={18} />
      {L('O‘yin maydoni', 'Game arena', 'Игровая арена')}
    </Button>
  );
  if (sub === 'live') return <div className="skeleton h-40" />;

  // ---- EduMetod: vositalar, jonli test va jonli xonalar ----
  if (head === 't' && rest[0]) {
    const [id, share] = rest.join('/').split('~');
    return <EduTool id={id} share={share} me={me} />;
  }
  if (head.startsWith('jonli')) {
    if (rest[0] === 'mashq' && rest[1]) return <Practice id={rest[1]} />;
    return (
      <div className="edu-tool">
        <div className="arena-bar">
          {back}
          <h1>⚡ {L('Jonli test', 'Live quiz', 'Живой тест')}</h1>
        </div>
        <QuizHub me={me} share={sub.split('~')[1]} />
      </div>
    );
  }
  if (head === 'j') return <JoinRoom pin={rest[0] || ''} me={me} />;
  if (head === 'h') return <HostRoom kind={rest[0] || ''} pin={rest[1] || ''} me={me} />;
  if (head === 'c') return <EduHub me={me} cat={rest[0] || ''} />;
  if (sub === 'puzzle')
    return (
      <PuzzleHub
        signedIn={signedIn}
        onLogin={() => (data?.mode === 'demo' ? navigate('login') : setLogin(true))}
        back={back}
      />
    );

  // ---- arenada qolgan o'yinlar ----
  const playPath = sub.startsWith('play/') ? sub.slice(5) : '';
  const room = sub.startsWith('room/') ? sub.slice(5).toUpperCase() : '';
  const isRoom = ROOM_CODE.test(room);
  // ⚡ Kunlik jonli test (Kahoot sahnasi) — arenaning o'zi, o'z dizayni bilan, ko'rinadigan iframe'da
  if (playPath === 'live') {
    return (
      <>
        <div className="arena-bar">
          {back}
          <h1>⚡ {L('Kunlik jonli test', 'Daily live quiz', 'Ежедневный живой тест')}</h1>
        </div>
        <LiveQuizFrame />
      </>
    );
  }
  if (isRoom || (playPath && LEGACY.test(playPath))) {
    if (!signedIn && !isRoom)
      return (
        <div className="panel edu-final">
          {back}
          <p>
            🔐{' '}
            {L(
              'Bu o‘yin uchun hisobingizga kiring.',
              'Sign in to play this game.',
              'Войдите, чтобы играть.',
            )}
          </p>
          <Button onClick={() => (data?.mode === 'demo' ? navigate('login') : setLogin(true))}>
            {L('Kirish', 'Sign in', 'Войти')}
          </Button>
        </div>
      );
    if (staff && user) staffPlayer(user);
    const card = LEGACY_TITLE[playPath];
    const hash = isRoom ? '#/room/' + room : '#/' + playPath;
    const src =
      '/legacy/arena.html?sqEmbed=arena' +
      (data?.mode === 'demo' ? '&sqDemo=1' : '') +
      (staff ? '&sqStaff=1' : '') +
      hash;
    return (
      <>
        <div className="arena-bar">
          <Button
            variant="ghost"
            onClick={() =>
              navigate(
                playPath.startsWith('create/') || playPath === 'puzzle' || isRoom
                  ? 'arena/puzzle'
                  : 'arena',
              )
            }
          >
            <ArrowLeft size={18} />
            {L('Orqaga', 'Back', 'Назад')}
          </Button>
          <h1>
            {card
              ? card[0] + ' ' + T3(lang, card[1])
              : '⚔️ ' + L('Juftlik o‘yini', 'Duel', 'Дуэль')}
          </h1>
          <Button variant="outline" asChild>
            <a href="#arena">
              <Users size={16} />
              {L('Onlayn o‘yinchilar', 'Players online', 'Игроки онлайн')}
            </a>
          </Button>
        </div>
        {staff && (
          <p className="arena-note">
            👩‍🏫{' '}
            {L(
              'Siz o‘qituvchi sifatida o‘ynayapsiz: foydalanuvchilar sizni «Hozir onlayn» ro‘yxatida ko‘radi va o‘yinga taklif qila oladi. Natijangiz reytingga qo‘shilmaydi.',
              'You are playing as a teacher: users see you under “Online now” and can invite you. Your results are not added to the ranking.',
              'Вы играете как преподаватель: пользователи видят вас в списке «Сейчас онлайн» и могут пригласить. Результаты не идут в рейтинг.',
            )}
          </p>
        )}
        <div className="panel arena-frame">
          <NativeSurface
            key={src}
            className="native-workspace native-arena"
            title={L('O‘yin', 'Game', 'Игра')}
            src={src}
          />
        </div>
      </>
    );
  }
  if (sub === 'biznes' || sub.startsWith('biznes/'))
    return <BiznesGame code={sub.split('/')[1]?.toUpperCase() || undefined} me={me} />;
  if (sub === 'brand') return <BrandGame onExit={() => navigate('arena')} />;
  return <EduHub me={me} />;
}

/** 🧩 Puzzle: yakka, kursdosh bilan duel yoki jamoa bo'lib bitta rasm. */
function PuzzleHub({
  signedIn,
  onLogin,
  back,
}: {
  signedIn: boolean;
  onLogin: () => void;
  back: React.ReactNode;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
  const modes: { to: string; icon: string; t: string; d: string; tag: string }[] = [
    {
      to: 'arena/play/puzzle',
      icon: '🧩',
      t: L('Yolg‘iz puzzle', 'Solo puzzle', 'Пазл в одиночку'),
      d: L(
        '16–200 bo‘lak, rasmni o‘zingiz tanlaysiz',
        '16–200 pieces, pick your picture',
        '16–200 деталей, картинка на выбор',
      ),
      tag: L('1 kishi', '1 player', '1 игрок'),
    },
    {
      to: 'arena/play/create/pzl',
      icon: '⚔️',
      t: L('Puzzle duel', 'Puzzle duel', 'Пазл-дуэль'),
      d: L(
        'Kursdoshingiz bilan: kim rasmni tezroq yig‘adi?',
        'With a classmate: who finishes first?',
        'С однокурсником: кто быстрее?',
      ),
      tag: L('2 kishi', '2 players', '2 игрока'),
    },
    {
      to: 'arena/play/create/pzt',
      icon: '🖼️',
      t: L('Jamoaviy puzzle', 'Team puzzle', 'Командный пазл'),
      d: L(
        'Bitta rasmni birgalikda yig‘ing — xona kodi bilan',
        'Build one picture together — with a room code',
        'Соберите картинку вместе — по коду',
      ),
      tag: L('2–8 kishi', '2–8 players', '2–8 игроков'),
    },
  ];
  return (
    <div className="edu-tool">
      <div className="arena-bar">
        {back}
        <h1>🧩 Puzzle</h1>
      </div>
      <ul className="edu-grid">
        {modes.map((m) => (
          <li key={m.to}>
            <button
              type="button"
              className="edu-card tone-violet"
              onClick={() => (signedIn ? navigate(m.to) : onLogin())}
            >
              <span className="edu-card-cover">
                <SiteVisual
                  className="edu-card-art"
                  imageKey={EDU_IMAGE('puzzle-' + m.to.split('/').pop())}
                  icon={m.icon}
                />
              </span>
              <span className="edu-card-body">
                <span className="edu-card-labels">
                  <small>{m.tag}</small>
                </span>
                <b>{m.t}</b>
                <span className="edu-card-desc">{m.d}</span>
                <span className="edu-card-go">
                  {signedIn
                    ? L('O‘ynash', 'Play', 'Играть') + ' →'
                    : '🔐 ' + L('Kirish kerak', 'Sign-in needed', 'Нужен вход')}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="arena-note">
        👥{' '}
        {L(
          'Kursdoshni duelga to‘g‘ridan-to‘g‘ri taklif qilish uchun O‘yin maydonidagi «Hozir arenada onlayn» ro‘yxatidan «Taklif» → «Puzzle duel» ni tanlang.',
          'To invite a classmate directly, use “Online in the arena now” on the Game arena page: Invite → Puzzle duel.',
          'Чтобы пригласить однокурсника, на странице арены выберите «Пригласить» → «Пазл-дуэль».',
        )}
      </p>
    </div>
  );
}
