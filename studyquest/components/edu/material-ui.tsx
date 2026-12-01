'use client';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, FileUp, Share2, Sparkles } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import {
  COURSE_TOPICS,
  courseQuestions,
  pairsFromQuestions,
  pairsText,
  parsePairs,
  parseQuestions,
  questionsText,
  SAMPLE_PAIRS,
  TOPIC_NAMES,
  type MCQ,
  type Pair,
} from '@/lib/edu/material';
import { docxText } from '@/lib/edu/docx';
import { decodeShare, encodeShare, load, save, ShareBox, shuffle, siteUrl, useL } from './ui';
import { myQuizzes } from './live-quiz';

/* 📦 Material muharrirlari: juftlar (atama — ta'rif) va test savollari. Juftlar barcha «juft» o'yinlarda umumiy
   (bir marta yozing — mosini topish, so'z qidirish, flesh-kartalar, anagramma, xotira, bingo ishlatadi).
   Ulashish havolasi materialni o'zida olib yuradi: #arena/t/<vosita>~<ma'lumot>. */

const PAIRS_KEY = 'sq-edu-pairs';
export function usePairs(share?: string) {
  const { toast } = useApp();
  const L = useL();
  const [pairs, setPairs] = useState<Pair[]>(SAMPLE_PAIRS);
  useEffect(() => {
    const saved = load<Pair[] | null>(PAIRS_KEY, null);
    if (saved?.length) setPairs(saved);
  }, []);
  useEffect(() => {
    if (!share) return;
    void decodeShare<{ p?: Pair[] }>(share).then((d) => {
      if (d?.p?.length) {
        setPairs(d.p);
        save(PAIRS_KEY, d.p);
        toast(
          '📥 ' + L('Ulashilgan material ochildi', 'Shared material loaded', 'Материал загружен'),
        );
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [share]);
  const set = (p: Pair[]) => {
    setPairs(p);
    save(PAIRS_KEY, p);
  };
  return [pairs, set] as const;
}

export function PairsEditor({
  pairs,
  onChange,
  tool,
  min = 3,
}: {
  pairs: Pair[];
  onChange: (p: Pair[]) => void;
  tool: string;
  min?: number;
}) {
  const { toast } = useApp();
  const L = useL();
  const [text, setText] = useState(() => pairsText(pairs));
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState('');
  const [share, setShare] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setText(pairsText(pairs)), [pairs]);
  const apply = (t: string) => {
    const { pairs: ps, bad } = parsePairs(t);
    if (ps.length < min)
      return toast(
        L(
          `Kamida ${min} ta juft kerak`,
          `At least ${min} pairs are needed`,
          `Нужно минимум ${min} пар`,
        ),
      );
    onChange(ps.slice(0, 60));
    setOpen(false);
    toast(
      '✅ ' +
        ps.length +
        ' ' +
        L('ta juft', 'pairs', 'пар') +
        (bad
          ? ' · ⚠️ ' + bad + ' ' + L('qator o‘qilmadi', 'lines skipped', 'строк пропущено')
          : ''),
    );
  };
  return (
    <div className="edu-material">
      <div className="edu-row">
        <span className="edu-material-info">
          📦 {L('Material', 'Material', 'Материал')}: <b>{pairs.length}</b>{' '}
          {L('ta juft', 'pairs', 'пар')} (
          {pairs
            .slice(0, 3)
            .map((p) => p.a)
            .join(', ')}
          …)
        </span>
        <Button size="sm" variant={open ? 'default' : 'outline'} onClick={() => setOpen(!open)}>
          ✏️ {L('Materialni o‘zgartirish', 'Edit material', 'Изменить материал')}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={async () =>
            setShare(
              share ? '' : siteUrl('arena/t/' + tool + '~' + (await encodeShare({ p: pairs }))),
            )
          }
        >
          <Share2 size={15} /> {L('Ulashish', 'Share', 'Поделиться')}
        </Button>
      </div>
      {share && <ShareBox url={share} title={'🎮 ' + tool} qr={share.length < 1800} />}
      {open && (
        <div className="panel edu-bulk">
          <textarea
            className="input"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              'Foyda — Tushumdan xarajatlar ayirilgandan keyingi summa\nTannarx — Mahsulotga ketgan xarajatlar'
            }
          />
          <p className="edu-hint">
            {L(
              'Har qatorda: atama — ta’rif (yoki «atama: ta’rif»). Bu material barcha juft o‘yinlarda ishlatiladi.',
              'One per line: term — meaning (or “term: meaning”). This material is shared by all pair games.',
              'По строке: термин — определение. Материал общий для всех игр с парами.',
            )}
          </p>
          <div className="edu-row">
            <Button onClick={() => apply(text)}>{L('Qo‘llash', 'Apply', 'Применить')}</Button>
            <Button variant="outline" onClick={() => (onChange(SAMPLE_PAIRS), setOpen(false))}>
              <Sparkles size={15} />{' '}
              {L('Namuna (kurs atamalari)', 'Sample (course terms)', 'Образец')}
            </Button>
            <Button variant="outline" onClick={() => file.current?.click()}>
              <FileUp size={15} /> {L('Fayldan', 'From a file', 'Из файла')}
            </Button>
            <select
              className="input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              aria-label={L('Mavzu', 'Topic', 'Тема')}
            >
              <option value="">
                {L('Kurs savollaridan…', 'From course questions…', 'Из вопросов курса…')}
              </option>
              {COURSE_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t.slice(1)}-{L('mavzu', 'topic', 'тема')}: {TOPIC_NAMES[t]}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              disabled={!topic}
              onClick={() => {
                const ps = pairsFromQuestions(shuffle(courseQuestions(topic)))
                  .filter((p) => p.a.length <= 40)
                  .slice(0, 15);
                if (ps.length >= min) (onChange(ps), setOpen(false));
              }}
            >
              <BookOpen size={15} /> {L('Olish', 'Load', 'Загрузить')}
            </Button>
          </div>
          <input
            ref={file}
            type="file"
            accept=".txt,.docx,text/plain"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                const t = /\.docx$/i.test(f.name)
                  ? await docxText(await f.arrayBuffer())
                  : await f.text();
                setText(t);
                apply(t);
              } catch {
                toast(
                  L(
                    'Faylni o‘qib bo‘lmadi',
                    'Could not read the file',
                    'Не удалось прочитать файл',
                  ),
                );
              }
            }}
          />
        </div>
      )}
    </div>
  );
}

/** Test savollari manbai: kurs banki, «Mening testlarim» yoki matn. */
export function QuestionSource({
  value,
  onChange,
  min = 5,
}: {
  value: MCQ[];
  onChange: (q: MCQ[]) => void;
  min?: number;
}) {
  const { toast } = useApp();
  const L = useL();
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState('');
  const [text, setText] = useState('');
  const mine = typeof window === 'undefined' ? [] : myQuizzes();
  return (
    <div className="edu-material">
      <div className="edu-row">
        <span className="edu-material-info">
          📦 {L('Savollar', 'Questions', 'Вопросы')}: <b>{value.length}</b>
        </span>
        <Button size="sm" variant={open ? 'default' : 'outline'} onClick={() => setOpen(!open)}>
          ✏️ {L('Savollarni tanlash', 'Choose questions', 'Выбрать вопросы')}
        </Button>
      </div>
      {open && (
        <div className="panel edu-bulk">
          <div className="edu-row">
            <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">{L('Barcha mavzular', 'All topics', 'Все темы')}</option>
              {COURSE_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t.slice(1)}-{L('mavzu', 'topic', 'тема')}: {TOPIC_NAMES[t]}
                </option>
              ))}
            </select>
            <Button
              variant="outline"
              onClick={() => (onChange(shuffle(courseQuestions(topic))), setOpen(false))}
            >
              <BookOpen size={15} /> {L('Kurs savollari', 'Course questions', 'Вопросы курса')}
            </Button>
            {mine.length > 0 && (
              <select
                className="input"
                defaultValue=""
                onChange={(e) => {
                  const q = mine.find((x) => x.id === e.target.value);
                  if (q) (onChange(q.qs), setOpen(false));
                }}
              >
                <option value="">
                  {L('Mening testlarimdan…', 'From my quizzes…', 'Из моих тестов…')}
                </option>
                {mine.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title} ({q.qs.length})
                  </option>
                ))}
              </select>
            )}
          </div>
          <textarea
            className="input"
            rows={7}
            value={text || questionsText(value.slice(0, 3))}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="edu-hint">
            {L(
              'Savollar orasida bo‘sh qator, to‘g‘ri javob oldida +.',
              'Blank line between questions, + before the right answer.',
              'Пустая строка между вопросами, + перед верным.',
            )}
          </p>
          <Button
            onClick={() => {
              const { qs } = parseQuestions(text);
              if (qs.length < min)
                return toast(
                  L(
                    `Kamida ${min} ta savol kerak`,
                    `At least ${min} questions`,
                    `Минимум ${min} вопросов`,
                  ),
                );
              onChange(qs);
              setOpen(false);
            }}
          >
            {L('Matndan olish', 'Use the text', 'Взять из текста')}
          </Button>
        </div>
      )}
    </div>
  );
}
