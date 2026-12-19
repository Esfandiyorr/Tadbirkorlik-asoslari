'use client';
import { useCallback, useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { tr } from '@/lib/points';
import { useApp } from './provider';
import { api } from './standalone-account';
import type { MyLegacy } from '@/lib/server/unistay/legacy-import';

/* 🕰 Profil: «Eski platformadagi tarix» (mustaqil rejim, modul `legacy-import`). Eski (Firebase) davridagi ballar
   yangi natijalardan ALOHIDA ko'rsatiladi: mavzu ballari, o'qituvchi baholari, mashqlar, sertifikat. Eski umumiy
   ball faqat solishtirish uchun (tarkibiy ballarga qo'shilmaydi). XP: eski + yangi faqat alohida topshiriqlar
   bo'lsa qo'shiladi (bir xil topshiriq bir marta). Faqat o'z yozuvi — server seans egasini tekshiradi. */

export function LegacyHistory() {
  const { lang, data } = useApp();
  const L = useCallback(
    (uz: string, en: string, ru: string) => tr(lang, uz, en, ru),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  );
  const on = !data?.enabledModules || data.enabledModules.includes('legacy-import');
  const [v, setV] = useState<MyLegacy | null>(null);
  useEffect(() => {
    if (!on) return;
    api<MyLegacy>('/api/legacy-import?mine=1')
      .then(setV)
      .catch(() => setV(null));
  }, [on]);
  if (!on || !v || !v.imported) return null;
  const date = (ms: number | null) =>
    ms
      ? new Date(ms).toLocaleDateString(
          lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'uz-UZ',
          {
            timeZone: 'Asia/Tashkent',
          },
        )
      : '—';
  const academic = v.academic.reduce((k, r) => k + (r.value ?? 0), 0);
  const grades = v.manual.filter((r) => r.rule === 'manual-grade');
  return (
    <section className="panel profile-card legacy-history" data-card="legacy">
      <h2>
        <History size={20} aria-hidden="true" />{' '}
        {L(
          'Eski platformadagi tarix',
          'History from the old platform',
          'История со старой платформы',
        )}
      </h2>
      <p className="muted">
        {L(
          'Bu ballar eski saytdan ko‘chirildi va yangi natijalaringizdan alohida turadi.',
          'These scores were moved from the old site and are kept apart from your new results.',
          'Эти баллы перенесены со старого сайта и хранятся отдельно от новых результатов.',
        )}{' '}
        {L('Ko‘chirilgan sana: ', 'Imported on ', 'Дата переноса: ')}
        {date(v.importedAt)}
      </p>
      <dl className="backup-facts">
        <dt>{L('Eski umumiy ball', 'Old total score', 'Старый общий балл')}</dt>
        <dd data-fact="total">
          {v.total === null ? L('eksportda yo‘q', 'not in the export', 'нет в экспорте') : v.total}
          {v.totalCheck === 'mismatch' &&
            ' · ' +
              L(
                'mavzular yig‘indisi bilan mos emas (' + v.components + ')',
                'differs from the topic sum (' + v.components + ')',
                'не совпадает с суммой (' + v.components + ')',
              )}
        </dd>
        <dt>{L('Mavzu ballari', 'Topic scores', 'Баллы по темам')}</dt>
        <dd data-fact="academic">
          {Math.round(academic * 10) / 10} · {v.academic.length} {L('mavzu', 'topics', 'тем')}
        </dd>
        {grades.length > 0 && (
          <>
            <dt>{L('O‘qituvchi baholari', 'Teacher grades', 'Оценки преподавателя')}</dt>
            <dd>{grades.map((g) => `${g.topic}: ${g.value}`).join(' · ')}</dd>
          </>
        )}
        {v.practice.length > 0 && (
          <>
            <dt>{L('Mashq va sinovlar', 'Practice and tests', 'Практика и тесты')}</dt>
            <dd>
              {v.practice
                .map(
                  (p) =>
                    (p.rule === 'exam-final' ? L('yakuniy', 'final', 'итоговый') : p.topic) +
                    (p.attempt ? ` #${p.attempt}` : '') +
                    ': ' +
                    (p.value ?? '—') +
                    (p.max === 100 ? '%' : ''),
                )
                .join(' · ')}
            </dd>
          </>
        )}
        {v.certificates.length > 0 && (
          <>
            <dt>{L('Sertifikat', 'Certificate', 'Сертификат')}</dt>
            <dd>{v.certificates.map((c) => `${c.value ?? '—'}% · ${date(c.at)}`).join(' · ')}</dd>
          </>
        )}
        <dt>XP</dt>
        <dd data-fact="xp">
          {L('eski ', 'old ', 'старые ')}
          {v.xp.old} · {L('yangi ', 'new ', 'новые ')}
          {v.xp.new} · {L('jami ', 'total ', 'всего ')}
          {v.xp.final ?? '—'}
          {v.xp.overlap > 0 &&
            ' (' +
              L(
                v.xp.overlap + ' ta bir xil topshiriq bir marta sanaldi',
                v.xp.overlap + ' same tasks counted once',
                v.xp.overlap + ' одинаковых заданий учтено один раз',
              ) +
              ')'}
        </dd>
      </dl>
    </section>
  );
}
