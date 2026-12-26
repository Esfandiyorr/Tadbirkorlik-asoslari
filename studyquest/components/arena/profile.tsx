'use client';
import {
  BookMarked,
  ChartNoAxesColumn,
  ChevronRight,
  Crown,
  Gamepad2,
  Library,
  Medal,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../provider';
import { Face } from '../portrait';
import { tri } from './api';
import { badgesOf, BADGES, levelOf, type Badge } from '@/lib/arena/level';
import type { ArenaHome } from '@/lib/arena/types';

/* 🏅 Arena bosh sahifasining o'ng tomonidagi profil: rasm, ism, daraja, nishonlar va qisqa yo'llar. Daraja va
   nishonlar faqat o'zi o'ynagan o'yinlardan (lib/arena/level.ts) va faqat o'ziga ko'rinadi. Profil rasmini ham
   server faqat egasiga beradi. */
const ICON: Record<Badge, LucideIcon> = {
  first: Gamepad2,
  ten: Medal,
  sharp: Target,
  perfect: Sparkles,
  host: Users,
  author: Library,
};

export function ArenaProfile({ home }: { home: ArenaHome }) {
  const { lang, data } = useApp();
  const L = tri(lang);
  const s = home.stats;
  const lv = levelOf(s?.correct || 0);
  const has = s ? badgesOf(s) : null;
  const info: Record<Badge, [string, string]> = {
    first: [
      L('Birinchi o‘yin', 'First game', 'Первая игра', 'arena.first-game.text'),
      L(
        'bitta o‘yinni yakunlang',
        'finish one game',
        'завершите одну игру',
        'arena.finish-one-game.text',
      ),
    ],
    ten: [
      L('10 ta o‘yin', '10 games', '10 игр', 'arena.10-games.text'),
      L(
        '10 ta o‘yinni yakunlang',
        'finish 10 games',
        'завершите 10 игр',
        'arena.finish-10-games.text',
      ),
    ],
    sharp: [
      L('Merganlik', 'Sharpshooter', 'Снайпер', 'arena.sharpshooter.text'),
      L(
        '100 ta to‘g‘ri javob',
        '100 right answers',
        '100 верных ответов',
        'arena.100-right-answers.text',
      ),
    ],
    perfect: [
      L('Xatosiz o‘yin', 'Flawless game', 'Игра без ошибок', 'arena.flawless-game.text'),
      L(
        'bitta o‘yinda hamma savolga to‘g‘ri javob',
        'every answer right in one game',
        'все ответы верны в одной игре',
        'arena.every-answer-right-in.text',
      ),
    ],
    host: [
      L('Tashkilotchi', 'Host', 'Организатор', 'arena.host.text'),
      L(
        'boshqalar uchun o‘yin o‘tkazing',
        'run a game for others',
        'проведите игру для других',
        'arena.run-game-for-others.text',
      ),
    ],
    author: [
      L('Muallif', 'Author', 'Автор', 'arena.author.text'),
      L(
        'kutubxonaga blanka qo‘shing',
        'add a set to the library',
        'добавьте бланк в библиотеку',
        'arena.add-set-library.text',
      ),
    ],
  };
  const links: [string, LucideIcon, string, string?][] = [
    [
      'arena/blanka/meniki',
      BookMarked,
      L('Mening blankalarim', 'My question sets', 'Мои бланки', 'arena.my-question-sets.text'),
      home.sets.length ? String(home.sets.length) : '',
    ],
    [
      'arena/blanka',
      Library,
      L(
        'Savollar kutubxonasi',
        'Question library',
        'Библиотека вопросов',
        'arena.question-library.text',
      ),
    ],
    [
      'arena/oyinlarim',
      ChartNoAxesColumn,
      L(
        'O‘yinlarim va hisobotlar',
        'My games and reports',
        'Мои игры и отчёты',
        'arena.my-games-reports.text',
      ),
    ],
    [
      'arena/vositalar',
      Wrench,
      L('Dars vositalari', 'Class tools', 'Инструменты урока', 'arena.class-tools.text'),
    ],
  ];
  return (
    <aside
      className="ar-me"
      aria-label={L(
        'Arena profilim',
        'My Arena profile',
        'Мой профиль',
        'arena.my-arena-profile.aria',
      )}
    >
      <div className="ar-me-top">
        <span className="ar-me-face" aria-hidden="true">
          <Face />
        </span>
        <b className="ar-me-name">{data?.user?.name}</b>
        {s && (
          <span className="ar-me-level">
            <Crown size={15} aria-hidden="true" />{' '}
            {L('{n}-daraja', 'Level {n}', 'Уровень {n}', 'arena.level.text', { n: lv.level })}
          </span>
        )}
      </div>
      {s && (
        <>
          <div className="ar-xp">
            <span
              className="ar-xp-bar"
              role="progressbar"
              aria-label={L(
                'Keyingi darajagacha',
                'To the next level',
                'До следующего уровня',
                'arena.next-level.aria',
              )}
              aria-valuemin={lv.from}
              aria-valuemax={lv.to}
              aria-valuenow={s.correct}
            >
              <i style={{ width: lv.pct + '%' }} />
            </span>
            <small>
              {L(
                'Keyingi darajagacha {n} ta to‘g‘ri javob',
                '{n} right answers to the next level',
                'До следующего уровня: {n} верных',
                'arena.right-answers-next-level.text',
                { n: lv.left },
              )}
            </small>
          </div>
          <ul className="ar-me-stats">
            <li>
              <b>{s.games}</b>
              <small>{L('o‘yin', 'games', 'игр', 'arena.games.text')}</small>
            </li>
            <li>
              <b>{s.answered ? Math.round((s.correct * 100) / s.answered) + '%' : '—'}</b>
              <small>{L('to‘g‘ri javob', 'correct', 'верно', 'arena.correct-2.text')}</small>
            </li>
            <li>
              <b>{s.hosted}</b>
              <small>{L('tashkil etgan', 'hosted', 'провёл(а)', 'arena.hosted.text')}</small>
            </li>
          </ul>
          <ul
            className="ar-badges"
            aria-label={L('Nishonlarim', 'My badges', 'Мои значки', 'arena.my-badges.aria')}
          >
            {BADGES.map((b) => {
              const Icon = ICON[b];
              const text =
                info[b][0] +
                ' — ' +
                (has![b] ? L('olingan', 'earned', 'получен', 'arena.earned.text') : info[b][1]);
              return (
                <li key={b} className={(has![b] ? 'is-on' : '') + ' b-' + b} title={text}>
                  <Icon size={19} aria-hidden="true" />
                  <span className="sr-only">{text}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="ar-points">
        <Trophy size={20} aria-hidden="true" />
        <b>
          {home.points} {L('Arena bali', 'Arena points', 'баллов Арены', 'arena.arena-points.text')}
        </b>
        <small>
          {L(
            'O‘qituvchi o‘tkazgan o‘yinlardan. XP va bahoga qo‘shilmaydi',
            'From games run by teachers. Not added to XP or grades',
            'За игры преподавателей. Не идут в XP и оценки',
            'arena.from-games-run-by.text',
          )}
        </small>
      </div>
      <nav
        className="ar-me-links"
        aria-label={L('Arena bo‘limlari', 'Arena pages', 'Разделы Арены', 'arena.arena-pages.aria')}
      >
        {links.map(([to, Icon, text, n]) => (
          <a key={to} href={'#' + to}>
            <Icon size={18} aria-hidden="true" />
            <span>{text}</span>
            {n && <em>{n}</em>}
            <ChevronRight size={15} aria-hidden="true" />
          </a>
        ))}
      </nav>
      {home.canHost && (
        <a className="ar-me-cta" href="#arena/blanka/yangi">
          <Plus size={18} aria-hidden="true" />
          {L('Blanka tuzish', 'Create a set', 'Создать бланк', 'arena.create-set.label')}
        </a>
      )}
    </aside>
  );
}
