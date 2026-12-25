'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useApp } from '../provider';
import { navigate, settingsPath } from '../nav';
import { Button } from '../ui/button';
import { api, type ApiFailure } from '../standalone-account';
import { useL } from './parts';
import { stamp } from '@/lib/commerce/time';
import type { CourseJournal } from '@/lib/courses/draft';

/* 📒 16: kurs jurnali. O'qituvchi faqat o'ziga biriktirilgan guruhlardagi va shu kursda guruhi bilan o'qiyotgan
   odamlarni ko'radi (server: lib/server/unistay/course-journal.ts); kursni yozgan bo'lishi buning uchun yetmaydi. */
export function CourseJournalPage({ course, chooser }: { course: string; chooser: ReactNode }) {
  const { data } = useApp();
  const L = useL();
  const [v, setV] = useState<CourseJournal | null>(null),
    [error, setError] = useState<ApiFailure | null>(null),
    [group, setGroup] = useState('');
  const load = useCallback(async () => {
    try {
      setV(await api<CourseJournal>('/api/teacher-courses?journal=' + encodeURIComponent(course)));
      setError(null);
    } catch (e) {
      setError(e as ApiFailure);
    }
  }, [course]);
  useEffect(() => void load(), [load]);
  const rows = (v?.rows || []).filter((r) => !group || r.group === group);
  return (
    <div className="accounts-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{L('XODIM', 'STAFF', 'СОТРУДНИК', 'editor.staff.text')}</span>
          <h1>{L('Ballar', 'Points', 'Баллы', 'editor.points.title')}</h1>
        </div>
        {chooser}
      </div>
      <section className="panel profile-card" data-card="course-journal">
        <h2>
          {v?.course.title ||
            L('Kurs jurnali', 'Course register', 'Журнал курса', 'editor.course-register.title')}
        </h2>
        {error ? (
          <div role="alert">
            <p className="form-error">{error.message}</p>
            {error.code === 'MFA_REQUIRED' ? (
              <Button onClick={() => navigate(settingsPath(data))}>
                {L(
                  'Profilga o‘tish',
                  'Open profile',
                  'Открыть профиль',
                  'editor.open-profile.button',
                )}
              </Button>
            ) : (
              <Button variant="outline" onClick={() => void load()}>
                {L('Qayta urinish', 'Try again', 'Повторить', 'editor.try-again.button')}
              </Button>
            )}
          </div>
        ) : !v ? (
          <div className="skeleton cx-skeleton" />
        ) : (
          <>
            <div className="row-actions">
              {v.groups.length > 1 && (
                <label>
                  {L('Guruh', 'Group', 'Группа', 'editor.group.label')}{' '}
                  <select
                    className="input"
                    value={group}
                    onChange={(e) => setGroup(e.target.value)}
                  >
                    <option value="">{L('Hammasi', 'All', 'Все', 'editor.all.label')}</option>
                    {v.groups.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <Button variant="outline" size="sm" onClick={() => void load()}>
                {L('Yangilash', 'Refresh', 'Обновить', 'editor.refresh.button')}
              </Button>
            </div>
            {!rows.length ? (
              <p className="muted">
                {L(
                  'Bu kursda sizga biriktirilgan guruhlardan hali hech kim o‘qimayapti.',
                  'No one from your groups is taking this course yet.',
                  'Из ваших групп этот курс пока никто не проходит.',
                  'editor.no-one-from-groups.text',
                )}
              </p>
            ) : (
              <div className="academic-table cx-journal">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{L('Ism', 'Name', 'Имя', 'editor.name.label')}</th>
                      <th scope="col">{L('Guruh', 'Group', 'Группа', 'editor.group-2.label')}</th>
                      <th scope="col">
                        {L(
                          'O‘qigan darsi',
                          'Lessons read',
                          'Прочитано',
                          'editor.lessons-read.label',
                        )}
                      </th>
                      {v.lessons
                        .map((l, i) => ({ ...l, n: i + 1 }))
                        .filter((l) => l.quiz)
                        .map((l) => (
                          <th scope="col" key={l.id} title={l.title}>
                            {L('{n}-test, %', 'Quiz {n}, %', 'Тест {n}, %', 'editor.quiz.label', {
                              n: l.n,
                            })}
                          </th>
                        ))}
                      <th scope="col">
                        {L('Oxirgi kirgani', 'Last seen', 'Был в курсе', 'editor.last-seen.label')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>{r.group || '—'}</td>
                        <td>
                          {r.read} / {v.lessons.length}
                        </td>
                        {v.lessons
                          .filter((l) => l.quiz)
                          .map((l) => (
                            <td key={l.id}>{r.scores[l.id] ?? '—'}</td>
                          ))}
                        <td>{r.at ? stamp(r.at) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
