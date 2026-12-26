'use client';
import { useMemo } from 'react';
import { useApp } from '../provider';
import { shownNumber } from '../grants/inputs';
import { useNames } from '../grants/names';
import { useWords } from './common';
import {
  CHOICES,
  kindOf,
  OTHER,
  type Answers,
  type Ask,
  type ChoiceKey,
  type OtherTexts,
  type Question,
} from '@/lib/answers';
import { choiceWords, otherWord, questionWords } from '@/lib/answers-text';
import { LANGS, LEVELS, TESTS, type LangCode } from '@/lib/grants';

/* 🧭 19: savol va javobning ekrandagi matni — foydalanuvchi sahifasi va administrator bo'limida bir xil. Tayyor savol
   matni sayt lug'atidan, administrator qo'shgani savolning o'zidan (tanlangan tilda). */
export function useAsks() {
  const { lang } = useApp();
  const { L } = useWords();
  const { N } = useNames();
  return useMemo(() => {
    const words = questionWords(L),
      choices = choiceWords(L),
      other = otherWord(L);
    const ask = (q: Ask): { title: string; hint?: string; short: string } =>
      q.own
        ? { title: q.own.title[lang], hint: q.own.hint?.[lang], short: q.own.title[lang] }
        : words[q.id as Question];
    /** Variant nomi (olib tashlangan variantniki ham). */
    const option = (q: Ask, x: string): string => {
      if (x === OTHER) return other;
      if (q.own) return q.own.options.find((o) => o.id === x)?.[lang] || '';
      if (q.id === 'level') return N.level[x as keyof typeof N.level] || '';
      if (q.id === 'fields') return N.field[x as keyof typeof N.field] || '';
      if (q.id === 'langs') return N.lang[x as LangCode] || '';
      return choices[q.id as keyof typeof choices]?.[x] || '';
    };
    /** Tanlash mumkin bo'lgan variantlar tartibi bilan. */
    const options = (q: Ask): string[] =>
      q.own
        ? [...q.own.options.filter((o) => !o.off).map((o) => o.id), ...(q.own.other ? [OTHER] : [])]
        : q.id === 'level'
          ? [...LEVELS]
          : q.id === 'langs'
            ? [...LANGS]
            : q.id in CHOICES
              ? [...CHOICES[q.id as ChoiceKey]]
              : [];
    const answer = (q: Ask, a: Answers, texts: OtherTexts): string => {
      if (q.id === 'gpa')
        return a.gpa ? shownNumber(a.gpa.value) + (a.gpa.scale ? ' / ' + a.gpa.scale : '') : '';
      if (q.id === 'langs')
        return (a.langs || [])
          .map((l) =>
            [
              N.lang[l.lang],
              l.level && ' ' + l.level,
              l.test && ` (${TESTS[l.test].name} ${shownNumber(l.score)})`,
            ]
              .filter(Boolean)
              .join(''),
          )
          .join(', ');
      const v = a[q.id] as string | string[] | undefined;
      if (v === undefined) return '';
      if (!Array.isArray(v) && kindOf(q) === 'text') return v;
      return (Array.isArray(v) ? v : [v])
        .map((x) => (x === OTHER ? texts[q.id] || other : option(q, x)))
        .filter(Boolean)
        .join(', ');
    };
    return { ask, option, options, answer };
  }, [L, N, lang]);
}
