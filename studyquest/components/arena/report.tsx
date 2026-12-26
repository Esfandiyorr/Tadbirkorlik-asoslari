'use client';
import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, BookOpen, FileSpreadsheet, Printer } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { downloadCsv, escHtml, printHtml } from '../edu/ui';
import { TeamTable } from './room';
import { teamName } from './art';
import { MODE_INFO } from './home';
import { arenaImg } from '@/lib/arena/bank';
import { tri, useArenaApi } from './api';
import type { ArenaReport } from '@/lib/arena/types';

/* 📊 09: o'qituvchi hisoboti — faqat xona egasi yoki administrator (server tekshiradi). Ishtirokchilar soni,
   o'rtacha natija, har savol bo'yicha to'g'ri javob foizi, eng qiyin savollar, xato qilingan mavzular,
   qayta tushuntirish kerak mavzular (60 % dan past), jamoalar. Excel (CSV) va PDF (chop etish). Ism-familiya
   yo'q — faqat xonadagi taxallus. */

export function ArenaReportPage({ id }: { id: string }) {
  const { lang } = useApp();
  const L = tri(lang);
  const { get } = useArenaApi();
  const [rep, setRep] = useState<ArenaReport | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    get<ArenaReport>('?report=' + id)
      .then(setRep)
      .catch((e: Error) => setErr(e.message));
  }, [get, id]);
  const back = (
    <Button variant="ghost" onClick={() => navigate('arena')}>
      <ArrowLeft size={18} /> Arena
    </Button>
  );
  if (err)
    return (
      <section className="panel ar-panel" role="alert">
        {back}
        <h1>{L('Hisobot ochilmadi', 'Report unavailable', 'Отчёт недоступен')}</h1>
        <p>{err}</p>
      </section>
    );
  if (!rep) return <div className="skeleton h-40" />;

  const date = new Date(rep.createdAt).toLocaleString(
    lang === 'en' ? 'en-GB' : lang === 'ru' ? 'ru-RU' : 'uz-UZ',
  );
  const file = 'arena-' + rep.id + '-' + new Date(rep.createdAt).toISOString().slice(0, 10);
  const csvPeople = () =>
    downloadCsv(file + '-ishtirokchilar.csv', [
      [
        L('O‘rin', 'Place', 'Место'),
        L('Taxallus', 'Nickname', 'Ник'),
        ...(rep.mode === 'race' ? [L('Jamoa', 'Team', 'Команда')] : []),
        L('Ball', 'Points', 'Баллы'),
        L('To‘g‘ri', 'Correct', 'Верно'),
        L('Javob berdi', 'Answered', 'Ответил'),
        L('Savollar', 'Questions', 'Вопросов'),
      ],
      ...rep.rows.map((r) => [
        r.place,
        r.nick,
        ...(rep.mode === 'race' ? [r.team ? teamName(r.team, lang) : ''] : []),
        r.points,
        r.correct,
        r.answered,
        rep.questions.length,
      ]),
    ]);
  const csvQuestions = () =>
    downloadCsv(file + '-savollar.csv', [
      [
        '№',
        L('Savol', 'Question', 'Вопрос'),
        L('To‘g‘ri javob', 'Right answer', 'Верный ответ'),
        L('Mavzu', 'Topic', 'Тема'),
        L('Javob berdi', 'Answered', 'Ответили'),
        L('To‘g‘ri, %', 'Correct, %', 'Верно, %'),
        L('Eng ko‘p xato', 'Most common mistake', 'Частая ошибка'),
      ],
      ...rep.questions.map((q) => [
        q.i + 1,
        q.q,
        q.c,
        q.topic ? q.topic.n + '. ' + q.topic.title : '',
        q.answered,
        q.pct,
        q.common || '',
      ]),
    ]);
  const pdf = () => {
    const row = (cells: (string | number)[], th = false) =>
      '<tr>' +
      cells
        .map((c) => (th ? '<th>' : '<td>') + escHtml(String(c)) + (th ? '</th>' : '</td>'))
        .join('') +
      '</tr>';
    printHtml(
      rep.title,
      '<h1>' +
        escHtml(rep.title) +
        '</h1><p>' +
        escHtml(L(...MODE_INFO[rep.mode][0]) + ' · ' + date) +
        '</p><p>' +
        escHtml(
          L('Ishtirokchilar', 'Participants', 'Участники') +
            ': ' +
            rep.participants +
            ' · ' +
            L('O‘rtacha natija', 'Average', 'Средний результат') +
            ': ' +
            rep.avgPct +
            '% · ' +
            L('O‘rtacha ball', 'Average points', 'Средний балл') +
            ': ' +
            rep.avgPoints,
        ) +
        '</p>' +
        (rep.reteach.length
          ? '<h2>' +
            escHtml(L('Qayta tushuntirish kerak', 'Re-teach', 'Объяснить повторно')) +
            '</h2><ul>' +
            rep.reteach
              .map((t) => '<li>' + escHtml(t.n + '. ' + t.title + ' — ' + t.pct + '%') + '</li>')
              .join('') +
            '</ul>'
          : '') +
        '<h2>' +
        escHtml(L('Savollar', 'Questions', 'Вопросы')) +
        '</h2><table>' +
        row(
          [
            '№',
            L('Savol', 'Question', 'Вопрос'),
            L('To‘g‘ri javob', 'Right answer', 'Верный ответ'),
            '%',
            L('Eng ko‘p xato', 'Common mistake', 'Частая ошибка'),
          ],
          true,
        ) +
        rep.questions.map((q) => row([q.i + 1, q.q, q.c, q.pct, q.common || '—'])).join('') +
        '</table>' +
        (rep.teams?.length
          ? '<h2>' +
            escHtml(L('Jamoalar', 'Teams', 'Команды')) +
            '</h2><table>' +
            row(
              [
                L('O‘rin', 'Place', 'Место'),
                L('Jamoa', 'Team', 'Команда'),
                L('A’zolar', 'Members', 'Участники'),
                '%',
              ],
              true,
            ) +
            [...rep.teams]
              .sort((a, b) => a.place - b.place)
              .map((t) => row([t.place, teamName(t.key, lang), t.members, t.avg]))
              .join('') +
            '</table>'
          : '') +
        '<h2>' +
        escHtml(L('Ishtirokchilar', 'Participants', 'Участники')) +
        '</h2><table>' +
        row(
          [
            L('O‘rin', 'Place', 'Место'),
            L('Taxallus', 'Nickname', 'Ник'),
            L('Ball', 'Points', 'Баллы'),
            L('To‘g‘ri', 'Correct', 'Верно'),
          ],
          true,
        ) +
        rep.rows
          .map((r) => row([r.place, r.nick, r.points, r.correct + '/' + rep.questions.length]))
          .join('') +
        '</table>',
      'table{border-collapse:collapse;width:100%;margin:8px 0 18px}th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;font-size:12px}th{background:#f1f5f9}',
    );
  };

  return (
    <div className="ar-report">
      <header className="ar-room-head">
        {back}
        <div className="ar-room-title">
          <h1>{rep.title}</h1>
          <small>
            {L(...MODE_INFO[rep.mode][0])} · {date}
            {rep.official ? '' : ' · ' + L('ballsiz', 'unranked', 'без рейтинга')}
          </small>
        </div>
        <div className="ar-actions">
          <Button variant="outline" size="sm" onClick={csvPeople}>
            <FileSpreadsheet size={15} />{' '}
            {L('Ishtirokchilar (Excel)', 'Participants (Excel)', 'Участники (Excel)')}
          </Button>
          <Button variant="outline" size="sm" onClick={csvQuestions}>
            <FileSpreadsheet size={15} />{' '}
            {L('Savollar (Excel)', 'Questions (Excel)', 'Вопросы (Excel)')}
          </Button>
          <Button variant="outline" size="sm" onClick={pdf}>
            <Printer size={15} /> PDF
          </Button>
        </div>
      </header>

      <ul className="ar-stats ar-stats-wide">
        <li>
          <b>{rep.participants}</b>
          {L('ishtirokchi', 'participants', 'участников')}
        </li>
        <li>
          <b>{rep.avgPct}%</b>
          {L('o‘rtacha natija', 'average result', 'средний результат')}
        </li>
        {rep.mode !== 'race' && (
          <li>
            <b>{rep.avgPoints}</b>
            {L('o‘rtacha ball', 'average points', 'средний балл')}
          </li>
        )}
        <li>
          <b>{rep.questions.length}</b>
          {L('savol berildi', 'questions asked', 'вопросов задано')}
        </li>
      </ul>

      {rep.reteach.length > 0 && (
        <section className="ar-sec ar-reteach" aria-labelledby="ar-rt-h">
          <h2 id="ar-rt-h">
            <AlertTriangle size={18} aria-hidden="true" />
            {L(
              'Qayta tushuntirish kerak mavzular',
              'Topics to re-teach',
              'Темы для повторного объяснения',
            )}
          </h2>
          <ul className="ar-topics">
            {rep.reteach.map((t) => (
              <li key={t.t}>
                <a href={'#lesson/' + t.t}>
                  <span className="ar-topic-n">{t.n}</span>
                  <span>
                    <b>{t.title}</b>
                    <small>
                      {t.pct}% {L('to‘g‘ri', 'correct', 'верно')}
                    </small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {rep.teams && rep.teams.length > 0 && (
        <section className="ar-sec" aria-labelledby="ar-tm-h">
          <h2 id="ar-tm-h">{L('Jamoalar natijasi', 'Team results', 'Результаты команд')}</h2>
          <TeamTable teams={rep.teams} />
        </section>
      )}

      <section className="ar-sec" aria-labelledby="ar-qs-h">
        <h2 id="ar-qs-h">{L('Savollar bo‘yicha', 'By question', 'По вопросам')}</h2>
        {rep.hardest.length > 0 && (
          <p className="ar-hint">
            {L('Eng qiyin savollar', 'Hardest questions', 'Самые трудные вопросы')}:{' '}
            {rep.hardest.map((i) => '№' + (i + 1)).join(', ')}
          </p>
        )}
        <div className="ar-table-wrap">
          <table className="ar-table">
            <thead>
              <tr>
                <th scope="col">№</th>
                <th scope="col">{L('Savol', 'Question', 'Вопрос')}</th>
                <th scope="col">{L('To‘g‘ri javob', 'Right answer', 'Верный ответ')}</th>
                <th scope="col">{L('To‘g‘ri', 'Correct', 'Верно')}</th>
                <th scope="col">{L('Eng ko‘p xato', 'Common mistake', 'Частая ошибка')}</th>
              </tr>
            </thead>
            <tbody>
              {rep.questions.map((q) => (
                <tr key={q.i} className={rep.hardest.includes(q.i) ? 'is-hard' : ''}>
                  <td>{q.i + 1}</td>
                  <td>
                    {q.img && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="ar-q-img is-small"
                        src={arenaImg(q.img)}
                        alt=""
                        loading="lazy"
                      />
                    )}
                    {q.q}
                    {q.topic && (
                      <small className="ar-muted">
                        {' '}
                        · {q.topic.n}-{L('mavzu', 'topic', 'тема')}
                      </small>
                    )}
                  </td>
                  <td>{q.c}</td>
                  <td className="ar-pct-cell">
                    <span className="ar-meter" aria-hidden="true">
                      <i style={{ width: q.pct + '%' }} />
                    </span>
                    <b>{q.pct}%</b>
                    <small className="ar-muted"> ({q.answered})</small>
                  </td>
                  <td>{q.common || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {rep.topics.length > 0 && (
        <section className="ar-sec" aria-labelledby="ar-tp-h">
          <h2 id="ar-tp-h">
            <BookOpen size={18} aria-hidden="true" />
            {L('Mavzular bo‘yicha', 'By topic', 'По темам')}
          </h2>
          <ul className="ar-topics">
            {rep.topics.map((t) => (
              <li key={t.t} className={t.pct < 60 ? 'is-weak' : ''}>
                <a href={'#lesson/' + t.t}>
                  <span className="ar-topic-n">{t.n}</span>
                  <span>
                    <b>{t.title}</b>
                    <small>
                      {t.pct}% {L('to‘g‘ri', 'correct', 'верно')} · {t.asked}{' '}
                      {L('savol', 'questions', 'вопр.')}
                    </small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ar-sec" aria-labelledby="ar-pp-h">
        <h2 id="ar-pp-h">{L('Ishtirokchilar', 'Participants', 'Участники')}</h2>
        <div className="ar-table-wrap">
          <table className="ar-table">
            <thead>
              <tr>
                <th scope="col">{L('O‘rin', 'Place', 'Место')}</th>
                <th scope="col">{L('Taxallus', 'Nickname', 'Ник')}</th>
                {rep.mode === 'race' && <th scope="col">{L('Jamoa', 'Team', 'Команда')}</th>}
                <th scope="col">{L('Ball', 'Points', 'Баллы')}</th>
                <th scope="col">{L('To‘g‘ri', 'Correct', 'Верно')}</th>
                <th scope="col">{L('Javob berdi', 'Answered', 'Ответил')}</th>
              </tr>
            </thead>
            <tbody>
              {rep.rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.place}</td>
                  <td>{r.nick}</td>
                  {rep.mode === 'race' && <td>{r.team ? teamName(r.team, lang) : '—'}</td>}
                  <td>{r.points}</td>
                  <td>
                    {r.correct}/{rep.questions.length}
                  </td>
                  <td>{r.answered}</td>
                </tr>
              ))}
              {!rep.rows.length && (
                <tr>
                  <td colSpan={6} className="ar-empty">
                    {L('Ishtirokchi bo‘lmadi.', 'No participants.', 'Участников не было.')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
