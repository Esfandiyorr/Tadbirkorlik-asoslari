'use client';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { RotateCcw, Trophy } from 'lucide-react';
import { num, tr } from '@/lib/points';
import { useApp } from './provider';
import { navigate, settingsPath } from './nav';
import { Button } from './ui/button';
import { TopicAccessPanel } from './topic-access';
import { api, type ApiFailure } from './standalone-account';
import { CourseJournalPage } from './courses/journal';

/* 🏅 Mustaqil (UZCLOUD) rejim: xodim uchun «Ballar». Yuqorida — «Mavzular holati» (mavzuni ball uchun ochish, o'qish
   rejimi yoki yopish), pastda — o'quvchilar natijasi: o'qituvchi faqat o'z guruhlarini, administrator hammani ko'radi
   (ruxsat serverda: app/api/lesson-points/staff). Amaliy baho (1–5) har biri +2 ball; ikkinchi urinish — mavzu
   testidan 2 ta yangi hisoblanadigan urinish. */

type Topic = { points: number; slides: number; seconds: number; correct: number };
type Student = {
  id: string;
  name: string;
  group: string;
  active: boolean;
  total: number;
  manual: Record<string, number>;
  reopened: Record<string, number>;
  topics: Record<string, Topic>;
};

/** 📒 16: asosiy kurs jurnali yoki o'qituvchi yozgan kurslardan biriniki (kurslar ro'yxati serverdan). */
export function StandalonePoints() {
  const { data, lang } = useApp();
  const made = !!data?.enabledModules?.includes('teacher-courses');
  const [courses, setCourses] = useState<{ id: string; title: string }[]>([]),
    [course, setCourse] = useState('');
  useEffect(() => {
    if (!made) return;
    let live = true;
    api<{ courses: { id: string; title: string }[] }>('/api/teacher-courses?journal=')
      .then((v) => live && setCourses(v.courses))
      // ro'yxat olinmasa ham asosiy kurs jurnali ishlayveradi
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [made]);
  const main = data?.courses.find((c) => !c.extra);
  const chooser = !!courses.length && (
    <label className="cx-journal-pick">
      {tr(lang, 'Kurs', 'Course', 'Курс')}{' '}
      <select className="input" value={course} onChange={(e) => setCourse(e.target.value)}>
        <option value="">{main?.title}</option>
        {courses.map((c) => (
          <option key={c.id} value={c.id}>
            {c.title}
          </option>
        ))}
      </select>
    </label>
  );
  return course ? (
    <CourseJournalPage key={course} course={course} chooser={chooser} />
  ) : (
    <MainPoints chooser={chooser} />
  );
}

function MainPoints({ chooser }: { chooser: ReactNode }) {
  const { data, lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const course = data?.courses.find((c) => !c.extra);
  const topics = useMemo(
    () =>
      (data?.lessons || [])
        .filter((l) => l.courseId === course?.id && /^m\d+$/.test(l.id))
        .sort((a, b) => a.order - b.order),
    [data?.lessons, course?.id],
  );
  const [list, setList] = useState<Student[] | null>(null),
    [group, setGroup] = useState(''),
    [topicId, setTopicId] = useState(''),
    [mfa, setMfa] = useState(false),
    [error, setError] = useState(''),
    [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try {
      setList((await api<{ students: Student[] }>('/api/lesson-points/staff')).students);
      setError('');
    } catch (e) {
      if ((e as ApiFailure).code === 'MFA_REQUIRED') return setMfa(true);
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => {
    void load();
    // dars paytida ochiq turgan jadval o'zi yangilanadi (sahifa ko'rinib turganda)
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 30_000);
    return () => clearInterval(timer);
  }, [load]);
  const topic = topics.find((t) => t.id === topicId) || topics[0];
  const groups = Array.from(new Set((list || []).map((s) => s.group).filter(Boolean))).sort();
  const rows = (list || [])
    .filter((s) => !group || s.group === group)
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const send = async (key: string, body: Record<string, unknown>, done: string) => {
    setBusy(key);
    try {
      await api('/api/lesson-points/staff', 'POST', body);
      toast(done);
      await load();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  if (mfa)
    return (
      <section className="panel feature-closed" role="status" data-points="mfa">
        <h1>
          🔐{' '}
          {L('Ikki bosqichli kirish kerak', 'Two-step sign-in required', 'Нужен двухэтапный вход')}
        </h1>
        <p>
          {L(
            'Ballarni ko‘rish uchun avval profilda ikki bosqichli kirishni (autentifikator ilova) yoqing.',
            'To see points, first turn on two-step sign-in (authenticator app) in your profile.',
            'Чтобы видеть баллы, сначала включите двухэтапный вход в профиле.',
          )}
        </p>
        <Button onClick={() => navigate(settingsPath(data))}>
          {L('Profilga o‘tish', 'Open profile', 'Открыть профиль')}
        </Button>
      </section>
    );
  return (
    <div className="accounts-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">{L('XODIM', 'STAFF', 'СОТРУДНИК')}</span>
          <h1>{L('Ballar', 'Points', 'Баллы')}</h1>
        </div>
        {chooser}
      </div>
      <TopicAccessPanel />
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <section className="panel profile-card" data-card="points">
        <h2>
          <Trophy size={18} aria-hidden="true" /> {L('Natijalar', 'Results', 'Результаты')}
        </h2>
        <p className="muted">
          {L(
            'Har mavzu 100 ball: slaydlar 30, faol o‘qish 20 (1 soat), test 50. Amaliy baho 1–5 — har biri +2 ball. Ikkinchi urinish testdan 2 ta yangi hisoblanadigan urinish beradi.',
            'Each topic is 100 points: slides 30, active reading 20 (1 hour), test 50. A practical grade of 1–5 adds 2 points each. A second attempt gives 2 new scored test attempts.',
            'Каждая тема — 100 баллов: слайды 30, активное чтение 20 (1 час), тест 50. Практическая оценка 1–5 добавляет по 2 балла. Вторая попытка даёт 2 новые зачётные попытки теста.',
          )}
        </p>
        <div className="row-actions">
          <label>
            {L('Guruh', 'Group', 'Группа')}{' '}
            <select className="input" value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">{L('Hammasi', 'All', 'Все')}</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <label>
            {L('Mavzu', 'Topic', 'Тема')}{' '}
            <select
              className="input"
              value={topic?.id || ''}
              onChange={(e) => setTopicId(e.target.value)}
            >
              {topics.map((t, i) => (
                <option key={t.id} value={t.id}>
                  {i + 1}. {t.title.replace(/^M\d+\s*·\s*/, '').slice(0, 60)}
                </option>
              ))}
            </select>
          </label>
          <Button variant="outline" size="sm" onClick={() => void load()}>
            {L('Yangilash', 'Refresh', 'Обновить')}
          </Button>
        </div>
        {!list ? (
          <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…')}</p>
        ) : !rows.length ? (
          <p className="muted">
            {L(
              'Hozircha o‘quvchi yo‘q. Guruhga qo‘shilish so‘rovlari «Hisoblar» sahifasida tasdiqlanadi.',
              'No learners yet. Group requests are approved on the Accounts page.',
              'Пока никого нет. Запросы в группу подтверждаются на странице «Аккаунты».',
            )}
          </p>
        ) : (
          <div className="academic-table">
            <table>
              <thead>
                <tr>
                  <th>{L('Ism', 'Name', 'Имя')}</th>
                  <th>{L('Guruh', 'Group', 'Группа')}</th>
                  <th>{L('Jami ball', 'Total', 'Всего')}</th>
                  <th>{L('Shu mavzu', 'This topic', 'Эта тема')}</th>
                  <th>
                    {L('Slayd · vaqt · test', 'Slides · time · test', 'Слайды · время · тест')}
                  </th>
                  <th>{L('Amaliy baho', 'Practical', 'Практика')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const t = topic ? s.topics[topic.id] : undefined;
                  return (
                    <tr key={s.id} data-student={s.id}>
                      <td>
                        {s.name}
                        {!s.active && ' 🔒'}
                      </td>
                      <td>{s.group || '—'}</td>
                      <td>
                        <b>{num(s.total)}</b>
                      </td>
                      <td>{t ? num(t.points) : '—'}</td>
                      <td>
                        {t
                          ? `${t.slides} / ${topic!.slideCount} · ${Math.round(t.seconds / 60)} ${L('daq', 'min', 'мин')} · ${t.correct}`
                          : '—'}
                      </td>
                      <td>
                        <select
                          className="input"
                          aria-label={s.name + ' · ' + L('amaliy baho', 'practical', 'практика')}
                          disabled={!!busy || !topic}
                          value={(topic && s.manual[topic.id]) || 0}
                          onChange={(e) =>
                            void send(
                              'mark' + s.id,
                              { id: s.id, topic: topic!.id, mark: Number(e.target.value) },
                              L('Saqlandi', 'Saved', 'Сохранено'),
                            )
                          }
                        >
                          <option value={0}>—</option>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n} (+{n * 2})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!!busy || !topic}
                          onClick={() => {
                            if (
                              confirm(
                                L(
                                  `${s.name}: testga ikkinchi urinish berilsinmi?`,
                                  `${s.name}: give a second test attempt?`,
                                  `${s.name}: дать вторую попытку теста?`,
                                ),
                              )
                            )
                              void send(
                                'again' + s.id,
                                { id: s.id, reopen: topic!.id },
                                L(
                                  'Berildi — o‘quvchi darsni qayta ochsin',
                                  'Given — the learner should reopen the lesson',
                                  'Выдано — откройте урок заново',
                                ),
                              );
                          }}
                        >
                          <RotateCcw size={14} aria-hidden="true" />{' '}
                          {topic && s.reopened[topic.id]
                            ? L('Berilgan', 'Given', 'Выдано')
                            : L('Qayta urinish', 'Second try', 'Ещё попытка')}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
