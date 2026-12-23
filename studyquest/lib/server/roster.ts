import 'server-only';
import type { Actor, User } from '../types';
import { Academic } from './academic';
import { demo, repository } from './repository';
import { standalone } from './unistay/mode';
import { allPoints } from './unistay/lesson-points';

/* 👥 Talabalar ro'yxati bitta joydan: asl baza (students) yoki — demo va mustaqil rejimda — users jadvali.
   Xato yutilmaydi: ro'yxat olinmasa chaqiruvchi «Ma'lumot olinmadi» deb ko'rsatadi, 0 deb emas. */
export async function ownRoster(): Promise<User[]> {
  // 🏅 mustaqil rejimda ball va o'qish tarixi — lesson_points jadvalidan
  const points = standalone() ? await allPoints() : null;
  return ((await (await repository()).list('users')) as User[])
    .filter((u) => u.role === 'student')
    .map((u) => ({
      ...u,
      legacyId: u.id,
      legacyStatus: (u as { blocked?: boolean }).blocked ? 'blocked' : 'ok',
      learnerType: u.learnerType || 'university',
      academicPoints: u.academicPoints || 0,
      manualMarks: {},
      academicTopics: {},
      readingHistory: {},
      ...points?.get(u.id),
    }));
}
export async function studentRoster(a: Actor): Promise<User[]> {
  if (demo() || standalone()) return ownRoster();
  return (await new Academic(await repository()).roster(a)) as User[];
}
