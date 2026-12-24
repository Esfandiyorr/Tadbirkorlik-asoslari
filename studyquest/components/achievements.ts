'use client';
import { courseTotals } from '@/lib/points';
import type { Data } from '@/lib/types';

/* ============================== YUTUQLAR ============================== */
type Achievement = {
  id: string;
  emoji: string;
  name: [string, string, string];
  desc: [string, string, string];
  value: number;
  goal: number;
};
/** Yutuqlar o'qish natijalaridan avtomatik hisoblanadi (asl bazadagi ball, slayd, vaqt, test). */
export function achievementsOf(d: Data): Achievement[] {
  const c = courseTotals(d),
    u = d.user,
    total = u?.academicPoints ?? c.points,
    manual = Object.keys(u?.manualMarks || {}).length,
    earned = new Set(d.earned || []);
  return [
    {
      id: 'start',
      emoji: '🌱',
      name: ['Birinchi qadam', 'First step', 'Первый шаг'],
      desc: ['Birinchi mavzuni boshlang', 'Start your first topic', 'Начните первую тему'],
      value: c.started,
      goal: 1,
    },
    {
      id: 'reader',
      emoji: '📖',
      name: ['Kitobxon', 'Bookworm', 'Книголюб'],
      desc: [
        'Bitta mavzuning barcha slaydlarini o‘qing',
        'Read every slide of one topic',
        'Прочитайте все слайды одной темы',
      ],
      value: c.read,
      goal: 1,
    },
    {
      id: 'hour',
      emoji: '⏱️',
      name: ['Bir soatlik seans', 'One-hour session', 'Часовая сессия'],
      desc: [
        'Bitta mavzuni 1 soat o‘qing (20/20)',
        'Read one topic for an hour (20/20)',
        'Читайте одну тему час (20/20)',
      ],
      value: c.fullTime,
      goal: 1,
    },
    {
      id: 'test',
      emoji: '🧠',
      name: ['Test ustasi', 'Test master', 'Мастер тестов'],
      desc: ['Bitta testdan 50/50 oling', 'Score 50/50 on one test', 'Получите 50/50 за тест'],
      value: c.fullTest,
      goal: 1,
    },
    {
      id: 'hundred',
      emoji: '💯',
      name: ['Yuz ball', 'Hundred points', 'Сто баллов'],
      desc: [
        'Bitta mavzudan to‘liq 100 ball',
        'Earn the full 100 on a topic',
        'Получите 100 баллов за тему',
      ],
      value: c.perfect,
      goal: 1,
    },
    {
      id: 'three',
      emoji: '🔥',
      name: ['Uchlik', 'Hat-trick', 'Хет-трик'],
      desc: ['3 ta mavzuni to‘liq o‘qing', 'Fully read 3 topics', 'Полностью прочитайте 3 темы'],
      value: c.read,
      goal: 3,
    },
    {
      id: 'grade5',
      emoji: '⭐',
      name: ['A’lochi', 'Top marks', 'Отличник'],
      desc: ['3 ta mavzudan «5» baho oling', 'Get a 5 in 3 topics', 'Получите «5» по 3 темам'],
      value: c.grade5,
      goal: 3,
    },
    {
      id: 'half',
      emoji: '🚀',
      name: ['Yarim yo‘l', 'Halfway', 'Полпути'],
      desc: ['8 ta mavzuni boshlang', 'Start 8 topics', 'Начните 8 тем'],
      value: c.started,
      goal: 8,
    },
    {
      id: 'p300',
      emoji: '🥉',
      name: ['300 ball', '300 points', '300 баллов'],
      desc: ['Umumiy ball 300 dan oshsin', 'Reach 300 points in total', 'Наберите 300 баллов'],
      value: total,
      goal: 300,
    },
    {
      id: 'p700',
      emoji: '🥈',
      name: ['700 ball', '700 points', '700 баллов'],
      desc: ['Umumiy ball 700 dan oshsin', 'Reach 700 points in total', 'Наберите 700 баллов'],
      value: total,
      goal: 700,
    },
    {
      id: 'p1200',
      emoji: '🥇',
      name: ['1200 ball', '1200 points', '1200 баллов'],
      desc: ['Umumiy ball 1200 dan oshsin', 'Reach 1200 points in total', 'Наберите 1200 баллов'],
      value: total,
      goal: 1200,
    },
    {
      id: 'practice',
      emoji: '🧑‍🏫',
      name: ['Amaliyotchi', 'Practitioner', 'Практик'],
      desc: [
        'Amaliy mashg‘ulotdan baho oling',
        'Get a practical-class mark',
        'Получите оценку за практику',
      ],
      value: manual,
      goal: 1,
    },
    {
      id: 'graduate',
      emoji: '🎓',
      name: ['Fan bitiruvchisi', 'Course graduate', 'Выпускник курса'],
      desc: ['Barcha mavzularni to‘liq o‘qing', 'Fully read every topic', 'Прочитайте все темы'],
      value: c.read,
      goal: c.lessons || 15,
    },
    {
      id: 'top',
      emoji: '👑',
      name: ['Guruh yetakchisi', 'Group leader', 'Лидер группы'],
      desc: [
        'O‘qituvchi tomonidan tasdiqlanadi',
        'Approved by the teacher',
        'Подтверждается преподавателем',
      ],
      value: earned.has('top') ? 1 : 0,
      goal: 1,
    },
    {
      id: 'teacher',
      emoji: '🏅',
      name: ['Ustoz e’tirofi', 'Teacher’s praise', 'Признание преподавателя'],
      desc: [
        'O‘qituvchi alohida taqdirlagan',
        'A special award from the teacher',
        'Особая награда преподавателя',
      ],
      value: earned.has('teacher') ? 1 : 0,
      goal: 1,
    },
  ];
}
