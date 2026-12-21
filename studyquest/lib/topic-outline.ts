/* 🗂 08: Mavzu tarkibi. Taqdimot slaydlari o'quv bo'limlariga ajratiladi: kurs sahifasida har mavzu ostida
   yig'iladigan ro'yxat (components/topic-sections.tsx). Manba — scripts/sync-legacy.mjs yozadigan slayd
   sarlavhalari (lib/topic-outline.generated.json). Bo'lim faqat unga tegishli material bo'lsa ko'rsatiladi.
   Bu yerda faqat sarlavhalar bilan ishlanadi: dars matni va test savollari dars ochilganda, ruxsat bilan keladi. */
import type { Lang } from './types';

export type SectionKey =
  | 'deck'
  | 'theory'
  | 'concepts'
  | 'glossary'
  | 'examples'
  | 'solved'
  | 'task'
  | 'test'
  | 'extra'
  | 'ask';

/** Bo'limlar tartibi (08-prompt, 2-band). */
export const SECTION_ORDER: SectionKey[] = [
  'deck',
  'theory',
  'concepts',
  'glossary',
  'examples',
  'solved',
  'task',
  'test',
  'extra',
  'ask',
];

export const SECTION_TITLES: Record<SectionKey, [string, string, string]> = {
  deck: ['Dars taqdimoti', 'Lesson presentation', 'Презентация урока'],
  theory: ['Nazariy ma’lumot', 'Theory', 'Теория'],
  concepts: ['Muhim tushunchalar', 'Key concepts', 'Ключевые понятия'],
  glossary: ['Atamalar lug‘ati', 'Glossary', 'Словарь терминов'],
  examples: ['Amaliy misollar', 'Practical examples', 'Практические примеры'],
  solved: ['Yechilgan masala namunasi', 'Worked example', 'Решённая задача'],
  task: ['Mustaqil topshiriq', 'Independent task', 'Самостоятельное задание'],
  test: ['Mavzu testi', 'Topic test', 'Тест по теме'],
  extra: ['Qo‘shimcha materiallar', 'Additional materials', 'Дополнительные материалы'],
  ask: ['O‘qituvchiga savol berish', 'Ask the teacher', 'Вопрос преподавателю'],
};

export const sectionTitle = (key: SectionKey, lang: Lang) => {
  const [uz, en, ru] = SECTION_TITLES[key];
  return lang === 'en' ? en : lang === 'ru' ? ru : uz;
};

const plain = (s: string) => s.replace(/[‘’ʻʼ`´']/g, "'").trim();

/** Slayd qaysi bo'limga tegishli. Muqova (birinchi slayd) hech qaysi bo'limga kirmaydi. Xulosa slaydi
 *  «Muhim tushunchalar»ga, nomida topshiriq yoki resurs bo'lsa — o'sha bo'limga ham qo'shiladi. */
export function slideKinds(title: string, index: number): SectionKey[] {
  if (index === 0) return [];
  const t = plain(title);
  if (!t) return ['theory'];
  // test, krossvord va masalalar — mavzu testi (ball shu yerda beriladi); katta harf bilan yoziladi
  if (/^TEST\b|KROSSVORD|MASALALAR/.test(t)) return ['test'];
  if (/^xulosa/i.test(t))
    return [
      'concepts',
      ...(/topshiriq|mustaqil/i.test(t) ? (['task'] as const) : []),
      ...(/resurs/i.test(t) ? (['extra'] as const) : []),
    ];
  if (/^maqsad|^reja va (tushuncha|lug'at)|oldingi mavzulardan/i.test(t))
    return ['concepts', ...(/lug'at/i.test(t) ? (['glossary'] as const) : [])];
  if (/video dars/i.test(t)) return ['extra'];
  if (/topshiriq|amaliy mashq|amaliy ish|mustaqil ish|loyiha/i.test(t)) return ['task'];
  if (/hisob-kitob|hisoblash|hisoblang|^misol:|masala/i.test(t)) return ['solved'];
  if (/misol|keys\b|tajriba|namuna|«|dialog|vaziyat [a-z]\b|statistika|raqamlari/i.test(t))
    return ['examples'];
  if (/lug'at|atama|termin/i.test(t)) return ['glossary'];
  if (/qiziqarli|kino|eng boy|resurs|rasmiy manba/i.test(t)) return ['extra'];
  return ['theory'];
}

export type OutlineItem = { slide: number; title: string };
export type TopicOutline = { uz: string[]; en?: string[] };

/** Slayd sarlavhalari → bo'limlar (faqat bo'sh bo'lmaganlari). «deck» va «ask» bu yerda yo'q — ular
 *  slaydlarga emas, darsning o'ziga tegishli (components/topic-sections.tsx). */
export function outlineSections(outline: TopicOutline | undefined, lang: Lang = 'uz') {
  const out: Partial<Record<SectionKey, OutlineItem[]>> = {};
  if (!outline) return out;
  outline.uz.forEach((uz, slide) => {
    const title = (lang === 'en' && outline.en?.[slide]) || uz || String(slide + 1);
    for (const key of slideKinds(uz, slide)) (out[key] ||= []).push({ slide, title });
  });
  return out;
}

/** Bir nechta mavzu bo'yicha: testi va mustaqil topshirig'i bor mavzular soni (kurs sahifasidagi xulosa). */
export function outlineCounts(ids: string[], all: Record<string, TopicOutline> | null) {
  let tests = 0,
    tasks = 0;
  if (!all) return null;
  for (const id of ids) {
    const s = outlineSections(all[id]);
    if (s.test?.length) tests++;
    if (s.task?.length) tasks++;
  }
  return { tests, tasks };
}

let loading: Promise<Record<string, TopicOutline>> | null = null;
/** Sarlavhalar fayli kerak bo'lganda yuklanadi (asosiy sahifa to'plamiga qo'shilmaydi). */
export function loadOutlines() {
  loading ||= import('./topic-outline.generated.json')
    .then((m) => (m.default || m) as unknown as Record<string, TopicOutline>)
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}
