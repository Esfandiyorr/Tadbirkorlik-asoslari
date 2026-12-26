'use client';
import { Check } from 'lucide-react';
import { useApp } from './provider';
import { ProgressBar } from './nav';
import { t } from '@/lib/i18n';
import { num, tr } from '@/lib/points';
import { achievementsOf } from '@/lib/achievements';

export function Badges() {
  const { data, lang } = useApp(),
    list = achievementsOf(data!);
  const L = (x: [string, string, string]) => (lang === 'en' ? x[1] : lang === 'ru' ? x[2] : x[0]);
  const done = list.filter((a) => a.value >= a.goal).length;
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {tr(
              lang,
              'HAR BIR QADAM MUHIM',
              'EVERY STEP COUNTS',
              'КАЖДЫЙ ШАГ ВАЖЕН',
              'points.every-step-counts.text',
            )}
          </span>
          <h1>🏆 {t(lang, 'badges', 'points.achievements.title')}</h1>
          <p>
            {tr(
              lang,
              '{count} ta yutuqdan {done} tasi olingan. Yutuqlar o‘qish natijalaringizdan avtomatik hisoblanadi; ular rasmiy akademik unvon emas.',
              '{done} of {count} achievements unlocked. They are calculated from your study results and are not academic qualifications.',
              'Получено {done} из {count}. Достижения считаются по вашим учебным результатам и не являются академическими званиями.',
              'points.achievements-unlocked-they.text',
              { count: list.length, done },
            )}
          </p>
        </div>
      </div>
      {!data?.user && (
        <div className="soft-empty panel">
          <span>🔐</span>
          <p>
            {tr(
              lang,
              'Yutuqlarni ko‘rish uchun hisobingizga kiring.',
              'Log in to see your achievements.',
              'Войдите, чтобы увидеть достижения.',
              'points.log-in-see-achievements.empty',
            )}
          </p>
        </div>
      )}
      <div className="badge-grid">
        {list.map((a) => {
          const earned = a.value >= a.goal,
            pct = Math.min(100, (a.value / a.goal) * 100);
          return (
            <div className={'badge-card panel ' + (earned ? 'earned' : 'locked')} key={a.id}>
              <div className="badge-medallion">
                <span className="badge-emoji">{a.emoji}</span>
              </div>
              <h3>{L(a.name)}</h3>
              <p>{L(a.desc)}</p>
              {earned ? (
                <span className="badge-state done">
                  <Check size={15} />{' '}
                  {tr(lang, 'Olingan', 'Unlocked', 'Получено', 'points.unlocked.text')}
                </span>
              ) : (
                <div className="badge-progress">
                  <ProgressBar value={pct} />
                  <small>
                    {num(Math.min(a.value, a.goal))} / {a.goal}
                  </small>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
