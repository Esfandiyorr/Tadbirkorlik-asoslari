import 'server-only';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, check } from './auth';
import { siteGet, siteUpdate } from './site-content';
import { standalone } from './unistay/mode';
import { enabledModules } from '../unistay/modules';
import { groupLimitKey } from '../student-limits';
import type { LearnConfig, LearnPart, PartConfig } from '../learn';

/* 📚 08-bosqich: dars ichidagi yangi bo'limlarning holati. site/learnConfig = {ask, mistakes, at, by}:
     ask      — «Savol berish» (dars ichidan o'qituvchiga savol, lib/server/lesson-questions.ts)
     resume   — «Davom etish» (oxirgi kurs, mavzu va slayd serverda, lib/server/resume.ts)
     mistakes — «Xatolarim daftari» (mavzu testidagi xatolar bo'yicha kunlik mashq)
     arena    — 09: Arena «Jonli test» (lib/server/arena/engine.ts)
   Har biri {mode, groups}: off (hammaga yopiq, standart) | pilot (faqat tanlangan guruhlar) | all (hamma).
   Darhol ortga qaytarish: mode=off yoki UNISTAY_MODULES=-lesson-questions / -lesson-resume / -mistakes.
   Mustaqil (PostgreSQL) rejimda modul lib/unistay/modules.ts da yoqilmagan bo'lsa (UNISTAY_MODULES=+lesson-questions)
   bo'lim yopiq. Guruh — seansdagi profildan; mijozdan rol yoki guruh qabul qilinmaydi. */

export const LEARN_PARTS: Record<LearnPart, string> = {
  ask: 'lesson-questions',
  resume: 'lesson-resume',
  mistakes: 'mistakes',
  arena: 'arena',
};

const isStaff = (a: Pick<Actor, 'role'>) => a.role === 'admin' || a.role === 'teacher';

/** Server sozlamasi bilan butunlay o'chirilganmi (yoki mustaqil rejimda yoqilmaganmi). */
export function learnKilled(p: LearnPart, env = process.env.UNISTAY_MODULES || '') {
  const code = LEARN_PARTS[p];
  if (env.split(',').some((t) => t.trim() === '-' + code)) return true;
  return standalone() && !enabledModules(env).some((m) => m.code === code);
}

function partOf(raw: unknown): PartConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<PartConfig>;
  return {
    mode: r.mode === 'pilot' || r.mode === 'all' ? r.mode : 'off',
    groups: Array.isArray(r.groups)
      ? r.groups.filter((g): g is string => typeof g === 'string').slice(0, 30)
      : [],
  };
}

export async function learnConfig(): Promise<LearnConfig> {
  const raw = await siteGet<Record<string, unknown>>('learnConfig');
  return {
    ask: partOf(raw?.ask),
    resume: partOf(raw?.resume),
    mistakes: partOf(raw?.mistakes),
    arena: partOf(raw?.arena),
    at: Number(raw?.at) || 0,
    by: typeof raw?.by === 'string' ? raw.by : '',
  };
}

/** Bo'lim shu foydalanuvchiga ochiqmi. Sinov rejimida xodim ham ko'radi (sinov guruhlari savollariga javob beradi). */
export function partOpenFor(cfg: LearnConfig, p: LearnPart, a: Pick<Actor, 'role' | 'classId'>) {
  if (learnKilled(p)) return false;
  const c = cfg[p];
  if (c.mode === 'all') return true;
  if (c.mode === 'pilot') return isStaff(a) || c.groups.includes(groupLimitKey(a.classId));
  return false;
}

const configInput = z
  .object({
    part: z.enum(['ask', 'resume', 'mistakes', 'arena']),
    mode: z.enum(['off', 'pilot', 'all']),
    groups: z.array(z.string().max(60)).max(30).default([]),
  })
  .strict();

/** Administrator: bo'limni yopadi, sinov guruhlariga yoki hammaga ochadi. */
export async function setLearnConfig(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const p = configInput.parse(raw);
  const groups = Array.from(new Set(p.groups.map(groupLimitKey).filter(Boolean)));
  check(p.mode !== 'pilot' || groups.length > 0, 400, 'Sinov uchun kamida bitta guruh tanlang.');
  await siteUpdate({
    ['learnConfig/' + p.part]: { mode: p.mode, groups: p.mode === 'pilot' ? groups : [] },
    'learnConfig/at': now,
    'learnConfig/by': (a.name || a.id).slice(0, 60),
  });
  return learnConfig();
}
