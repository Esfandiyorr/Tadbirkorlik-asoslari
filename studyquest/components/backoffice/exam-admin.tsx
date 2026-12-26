'use client';
import { useCallback, useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useL } from './common';
import { dayDot } from '@/lib/passport';
import { EXAM_PER_TOPIC, FINAL, parseQuestions, type ExamAdminView } from '@/lib/exam';

/* 🎯 Sayt boshqaruvi → Yakuniy test savollari: mavzuni tanlab savollarni matn sifatida qo'yish (Word'dan nusxa) yoki
   .txt faylni yuklash. Ikki format: HEMIS («++++», «====», to'g'ri javob oldida «#») yoki raqamli («1. Savol»,
   «A) …», to'g'ri javob oldida/oxirida «*» yoki «Javob: B»). Saqlashdan oldin nechta savol o'qilgani ko'rinadi.
   08: bo'lim hamma uchun bepul. «Faqat imtihon uchun» belgilangan savollar mashqqa chiqmaydi, faqat yakuniy sinovda
   beriladi va to'g'ri javobi talabaga hech qachon ko'rsatilmaydi (belgisiz savollar avvalgidek ishlaydi). */
const SAMPLE = `1. Tadbirkorlik faoliyatining asosiy maqsadi nima?
A) Davlat byudjetini to‘ldirish
*B) Foyda olish
C) Ish vaqtini qisqartirish
D) Soliqdan ozod bo‘lish

2. Biznes-reja kim uchun tuziladi?
A) Faqat bank uchun
B) Faqat davlat uchun
C) Faqat raqobatchilar uchun
D) Tadbirkor, investor va bank uchun
Javob: D`;

async function post<T>(request: (u: string, i?: RequestInit) => Promise<Response>, input: unknown) {
  const r = await request('/api/exam', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope: 'admin', input }),
  });
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((v as { error?: string }).error || 'Xatolik');
  return v as T;
}

export function ExamAdmin() {
  const L = useL();
  const { request, toast } = useApp();
  const [view, setView] = useState<ExamAdminView | null>(null);
  const [error, setError] = useState('');
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  const [replace, setReplace] = useState(false);
  const [examOnly, setExamOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showList, setShowList] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await request('/api/exam?admin=1'),
        v = await r.json();
      if (!r.ok) throw new Error(v.error);
      setView(v);
      setTopic((t) => t || v.topics[0]?.id || '');
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);
  if (error) return <p className="error-state">{error}</p>;
  if (!view) return <div className="skeleton" style={{ height: 220 }} />;
  const cur = view.topics.find((t) => t.id === topic) || view.topics[0];
  const parsed = text.trim() ? parseQuestions(text) : null;
  async function save() {
    if (!cur || !parsed?.items.length) return;
    if (
      replace &&
      cur.count &&
      !window.confirm(
        L(
          `${cur.n}-mavzudagi ${cur.count} ta savol o‘chirilib, yangilari qo‘yilsinmi?`,
          `Replace the ${cur.count} questions of topic ${cur.n}?`,
          `Заменить ${cur.count} вопросов темы ${cur.n}?`,
        ),
      )
    )
      return;
    setBusy(true);
    try {
      const r = await post<{ admin: ExamAdminView; added: number; updated: number }>(request, {
        op: 'import',
        topic: cur.id,
        text,
        replace,
        ...(examOnly ? { exam: true } : {}),
      });
      setView(r.admin);
      setText('');
      toast(
        L(
          `✅ Saqlandi: ${r.added} ta yangi${r.updated ? `, ${r.updated} ta yangilandi` : ''}.`,
          `✅ Saved: ${r.added} new${r.updated ? `, ${r.updated} updated` : ''}.`,
          `✅ Сохранено: ${r.added} новых${r.updated ? `, ${r.updated} обновлено` : ''}.`,
        ),
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function act(input: Record<string, unknown>) {
    setBusy(true);
    try {
      const r = await post<{ admin: ExamAdminView }>(request, input);
      setView(r.admin);
      return true;
    } catch (e) {
      toast((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="exa">
      <ul className="mk-tiles is-admin">
        <li className="is-violet">
          <small>{L('Yuklangan savollar', 'Questions uploaded', 'Загружено вопросов')}</small>
          <b>
            {view.total}/{view.topics.length * EXAM_PER_TOPIC}
          </b>
        </li>
        <li className="is-blue">
          <small>{L('Faqat imtihon uchun', 'Exam-only', 'Только для экзамена')}</small>
          <b>{view.topics.reduce((n, t) => n + t.examOnly, 0)}</b>
        </li>
        <li className="is-green">
          <small>{L('Berilgan sertifikatlar', 'Certificates', 'Сертификатов')}</small>
          <b>{view.certs}</b>
        </li>
        <li className="is-amber">
          <small>{L('Yakuniy sinov', 'Final exam', 'Итоговый тест')}</small>
          <b>
            {FINAL.perTopic}×15 · {FINAL.minutes}′ · {FINAL.pass} %
          </b>
        </li>
      </ul>
      <p className="muted exa-note">
        {L(
          'Bo‘lim tizimga kirgan hamma uchun bepul. «Faqat imtihon uchun» belgilangan savollar mashqda ko‘rinmaydi — faqat yakuniy sinovga tushadi va to‘g‘ri javobi qatnashchiga ko‘rsatilmaydi. Belgisiz savollar mashqda ham, yakuniy sinovda ham chiqadi. Savollar yuklanmaguncha qatnashchilar «Testlar tez orada yuklanadi» yozuvini ko‘radi.',
          'The section is free for every signed-in user. Questions marked “Exam-only” never appear in practice — only in the final exam, and their correct answer is never shown to participants. Unmarked questions appear in both. Until questions are uploaded, participants see “Questions are coming soon”.',
          'Раздел бесплатен для всех вошедших. Вопросы с пометкой «Только для экзамена» не попадают в практику — только в итоговый тест, и правильный ответ участнику не показывается. Вопросы без пометки — и в практике, и в тесте. Пока вопросов нет, участники видят «Вопросы скоро появятся».',
        )}
      </p>
      {!!view.buyers.length && (
        <details className="exa-buyers">
          <summary>
            🧾{' '}
            {L(
              'Avval sotib olganlar (bo‘lim endi bepul)',
              'Earlier buyers (the section is now free)',
              'Купившие раньше (раздел теперь бесплатный)',
            )}{' '}
            ({view.buyers.length})
          </summary>
          <ul>
            {view.buyers.map((b) => (
              <li key={b.uid}>
                <span>{b.name}</span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        L(
                          `${b.name} uchun bo‘lim yopilsinmi? (masalan, pul qaytarilgan bo‘lsa)`,
                          `Close the section for ${b.name}? (e.g. after a refund)`,
                          `Закрыть раздел для ${b.name}? (например, после возврата)`,
                        ),
                      )
                    )
                      void act({ op: 'revoke', uid: b.uid });
                  }}
                >
                  ✖ {L('Yopish', 'Revoke', 'Закрыть')}
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {!!view.certList.length && <Certs list={view.certList} busy={busy} act={act} />}
      <div className="exa-topics" role="tablist" aria-label={L('Mavzular', 'Topics', 'Темы')}>
        {view.topics.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === cur?.id}
            className={
              (t.id === cur?.id ? 'on ' : '') +
              (t.count >= EXAM_PER_TOPIC ? 'is-full' : t.count ? 'is-part' : '')
            }
            onClick={() => {
              setTopic(t.id);
              setShowList(false);
            }}
            title={t.title}
          >
            {t.n} <em>{t.count}</em>
          </button>
        ))}
      </div>
      {cur && (
        <section className="panel exa-topic">
          <h3>
            {cur.n}. {cur.title}{' '}
            <small className="muted">
              · {cur.count}/{EXAM_PER_TOPIC}
              {!!cur.examOnly &&
                ' · ' +
                  L(
                    `faqat imtihon: ${cur.examOnly}`,
                    `exam-only: ${cur.examOnly}`,
                    `только экзамен: ${cur.examOnly}`,
                  )}
            </small>
          </h3>
          <label className="exa-text">
            {L(
              'Savollarni shu yerga qo‘ying (Word’dan nusxa olish mumkin)',
              'Paste the questions here (you can copy from Word)',
              'Вставьте вопросы сюда (можно скопировать из Word)',
            )}
            <textarea
              className="input"
              rows={12}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={SAMPLE}
            />
          </label>
          <div className="exa-row">
            <label className="svc-attach-btn is-small">
              <Upload size={15} />
              {L('.txt fayldan', 'From a .txt file', 'Из файла .txt')}
              <input
                type="file"
                accept=".txt,text/plain"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) setText(await f.text());
                }}
              />
            </label>
            <label className="exa-check">
              <input
                type="checkbox"
                checked={replace}
                onChange={(e) => setReplace(e.target.checked)}
              />
              {L(
                'Mavzudagi eski savollarni almashtirish',
                'Replace the topic’s existing questions',
                'Заменить имеющиеся вопросы темы',
              )}
            </label>
            <label className="exa-check">
              <input
                type="checkbox"
                checked={examOnly}
                onChange={(e) => setExamOnly(e.target.checked)}
              />
              {L(
                'Faqat imtihon uchun (mashqda ko‘rinmaydi)',
                'Exam-only (hidden from practice)',
                'Только для экзамена (не в практике)',
              )}
            </label>
          </div>
          {parsed && (
            <div
              className={'exa-parse' + (parsed.errors.length ? ' has-errors' : '')}
              role="status"
            >
              <b>
                {L(
                  `O‘qildi: ${parsed.items.length} ta savol`,
                  `Read: ${parsed.items.length} questions`,
                  `Прочитано: ${parsed.items.length} вопросов`,
                )}
              </b>
              {!!parsed.errors.length && (
                <ul>
                  {parsed.errors.slice(0, 8).map((e, i) => (
                    <li key={i}>⚠️ {e}</li>
                  ))}
                </ul>
              )}
              {!!parsed.items.length && (
                <p className="muted">
                  1) {parsed.items[0].q} — ✅ {parsed.items[0].o[parsed.items[0].c]}
                </p>
              )}
            </div>
          )}
          <div className="exa-row">
            <Button disabled={busy || !parsed?.items.length} onClick={() => void save()}>
              💾 {L('Saqlash', 'Save', 'Сохранить')}
            </Button>
            {!!cur.count && (
              <Button variant="outline" onClick={() => setShowList(!showList)}>
                📋{' '}
                {showList
                  ? L('Yashirish', 'Hide', 'Скрыть')
                  : L('Savollarni ko‘rish', 'View questions', 'Показать вопросы')}
              </Button>
            )}
            {!!cur.count && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      L(
                        `${cur.n}-mavzuning ${cur.count} ta savoli o‘chirilsinmi? Ortga qaytarib bo‘lmaydi.`,
                        `Delete ${cur.count} questions of topic ${cur.n}? This cannot be undone.`,
                        `Удалить вопросы темы ${cur.n} (${cur.count})? Отменить нельзя.`,
                      ),
                    )
                  )
                    void act({ op: 'clear', topic: cur.id });
                }}
              >
                🗑 {L('Mavzuni tozalash', 'Clear the topic', 'Очистить тему')}
              </Button>
            )}
          </div>
          <details className="exa-help">
            <summary>
              ❓ {L('Qaysi formatda yozish kerak?', 'Which format?', 'Какой формат?')}
            </summary>
            <p>
              {L(
                '1) Raqamli: savol «1.» bilan boshlanadi, javoblar «A)», «B)» … bilan; to‘g‘ri javob oldiga yoki oxiriga «*» qo‘ying yoki savol ostiga «Javob: B» deb yozing.',
                '1) Numbered: a question starts with “1.”, options with “A)”, “B)” …; put “*” before or after the correct option, or write “Javob: B” under the question.',
                '1) Нумерованный: вопрос начинается с «1.», ответы с «A)», «B)» …; поставьте «*» у правильного ответа или напишите «Javob: B».',
              )}
            </p>
            <pre>{SAMPLE}</pre>
            <p>
              {L(
                '2) HEMIS: savollar orasida «++++», javoblar orasida «====», to‘g‘ri javob oldida «#».',
                '2) HEMIS: “++++” between questions, “====” between options, “#” before the correct one.',
                '2) HEMIS: «++++» между вопросами, «====» между ответами, «#» перед правильным.',
              )}
            </p>
            <pre>
              {
                '++++\nTadbirkorlik faoliyatining asosiy maqsadi nima?\n====\n#Foyda olish\n====\nDavlat byudjetini to‘ldirish\n====\nIsh vaqtini qisqartirish'
              }
            </pre>
          </details>
          {showList && (
            <ol className="exa-list">
              {cur.items.map((q) => (
                <li key={q.id} className={q.x ? 'is-exam' : ''}>
                  <p>{q.q}</p>
                  <ul>
                    {q.o.map((o, i) => (
                      <li key={i} className={i === q.c ? 'is-right' : ''}>
                        {'ABCDEF'[i]}) {o}
                      </li>
                    ))}
                  </ul>
                  <label className="exa-check exa-flag">
                    <input
                      type="checkbox"
                      checked={!!q.x}
                      disabled={busy}
                      onChange={(e) =>
                        void act({ op: 'flag', topic: cur.id, id: q.id, exam: e.target.checked })
                      }
                    />
                    {L('Faqat imtihon uchun', 'Exam-only', 'Только для экзамена')}
                  </label>
                  <button
                    type="button"
                    className="exa-del"
                    disabled={busy}
                    onClick={() => void act({ op: 'remove', topic: cur.id, id: q.id })}
                    aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                  >
                    🗑
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}

/** 🎓 19: berilgan sertifikatlar. Bekor qilingani o'chmaydi — QR uni «bekor qilingan» deb ko'rsatadi. */
function Certs({
  list,
  busy,
  act,
}: {
  list: ExamAdminView['certList'];
  busy: boolean;
  act: (input: Record<string, unknown>) => Promise<boolean>;
}) {
  const L = useL();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState('');
  const [why, setWhy] = useState('');
  const need = q.trim().toLowerCase();
  const found = need
    ? list.filter((c) => c.id.toLowerCase().includes(need) || c.name.toLowerCase().includes(need))
    : list;
  return (
    <details className="exa-buyers exa-certs">
      <summary>
        🎓 {L('Berilgan sertifikatlar', 'Issued certificates', 'Выданные сертификаты')} (
        {list.length})
      </summary>
      <label className="exa-text">
        {L(
          'Sertifikat raqami yoki ism bo‘yicha qidirish',
          'Search by certificate number or name',
          'Поиск по номеру сертификата или имени',
        )}
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <ul>
        {found.slice(0, 30).map((c) => (
          <li key={c.id} className={c.off ? 'is-off' : ''}>
            <span>
              <b>{c.name}</b>
              <small>
                № {c.id} · {dayDot(c.at)}
                {c.off
                  ? ' · ' +
                    L(
                      `bekor qilingan ${dayDot(c.off)}`,
                      `revoked ${dayDot(c.off)}`,
                      `аннулирован ${dayDot(c.off)}`,
                    )
                  : ''}
              </small>
              {c.why && <small>{c.why}</small>}
            </span>
            {c.off ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      L(
                        `№ ${c.id} yana amalda bo‘lsinmi?`,
                        `Make № ${c.id} valid again?`,
                        `Снова сделать № ${c.id} действующим?`,
                      ),
                    )
                  )
                    void act({ op: 'cert-on', id: c.id });
                }}
              >
                {L('Qayta amalga kiritish', 'Restore', 'Восстановить')}
              </Button>
            ) : open === c.id ? (
              <form
                className="exa-row"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (await act({ op: 'cert-off', id: c.id, why })) {
                    setOpen('');
                    setWhy('');
                  }
                }}
              >
                <label className="exa-text">
                  {L(
                    'Sababi (egasi ko‘radi)',
                    'Reason (the owner sees it)',
                    'Причина (видит владелец)',
                  )}
                  <input
                    className="input"
                    value={why}
                    maxLength={300}
                    onChange={(e) => setWhy(e.target.value)}
                  />
                </label>
                <Button size="sm" disabled={busy || why.trim().length < 5}>
                  {L('Bekor qilish', 'Revoke', 'Аннулировать')}
                </Button>
                <Button size="sm" type="button" variant="outline" onClick={() => setOpen('')}>
                  {L('Yopish', 'Close', 'Закрыть')}
                </Button>
              </form>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setOpen(c.id);
                  setWhy('');
                }}
              >
                {L('Bekor qilish…', 'Revoke…', 'Аннулировать…')}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {found.length > 30 && (
        <p className="muted">
          {L(
            `Yana ${found.length - 30} ta: raqam yoki ism bilan qidiring.`,
            `${found.length - 30} more: search by number or name.`,
            `Ещё ${found.length - 30}: ищите по номеру или имени.`,
          )}
        </p>
      )}
    </details>
  );
}
