'use client';
import { MessageCircleQuestion } from 'lucide-react';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import { useLearnFeed } from './learn-feed';
import type { Vars } from '@/lib/cms/runtime';

/** Menyu bandi: bo'lim ochiq bo'lsa — talabaga «Savollarim» (javoblar soni), xodimga «Savollar» (kutayotganlar). */
export function QuestionsNavLink({ active }: { active: boolean }) {
  const { data, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { feed } = useLearnFeed();
  const ask = feed?.ask;
  if (!data?.user || !ask || !(ask.open || ask.replies)) return null;
  const staff = data.user.role === 'teacher' || data.user.role === 'admin';
  const n = staff ? ask.waiting || 0 : ask.replies || 0;
  return (
    <a className={active ? 'active' : ''} href="#savollar">
      <MessageCircleQuestion size={19} />
      {staff
        ? L('Savollar', 'Questions', 'Вопросы', 'help.questions.label')
        : L('Savollarim', 'My questions', 'Мои вопросы', 'help.my-questions-2.label')}
      {n > 0 && (
        <span
          className="nav-badge"
          aria-label={
            staff
              ? L(
                  '{count} ta savol javob kutmoqda',
                  'Questions waiting: {count}',
                  'Ждут ответа: {count}',
                  'help.questions-waiting.aria',
                  { count: n },
                )
              : L(
                  '{count} ta yangi javob',
                  'New answers: {count}',
                  'Новых ответов: {count}',
                  'help.new-answers.aria',
                  { count: n },
                )
          }
        >
          {n}
        </span>
      )}
    </a>
  );
}
