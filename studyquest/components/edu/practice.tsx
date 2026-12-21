'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import { PracticeQuiz, quizById, type MyQuiz } from './live-quiz';
import { useL } from './ui';
import { oldGamesOpen } from '@/lib/arena/closed';

/* 🎯 «Mening testlarim»dagi testni yolg'iz mashq qilish: #arena/jonli/mashq/<id>. */
export function Practice({ id }: { id: string }) {
  const L = useL();
  const [quiz, setQuiz] = useState<MyQuiz | null | undefined>(undefined);
  useEffect(() => setQuiz(quizById(id)), [id]);
  return (
    <div className="edu-tool">
      <div className="arena-bar">
        <Button variant="ghost" onClick={() => navigate(oldGamesOpen() ? 'arena/jonli' : 'arena')}>
          <ArrowLeft size={18} /> {L('Testlarim', 'My quizzes', 'Мои тесты')}
        </Button>
        <h1>🎯 {quiz?.title || L('Mashq', 'Practice', 'Тренировка')}</h1>
      </div>
      {quiz === undefined ? (
        <div className="skeleton h-40" />
      ) : quiz ? (
        <PracticeQuiz
          quiz={quiz}
          onExit={() => navigate(oldGamesOpen() ? 'arena/jonli' : 'arena')}
        />
      ) : (
        <p className="panel">{L('Test topilmadi.', 'Quiz not found.', 'Тест не найден.')}</p>
      )}
    </div>
  );
}
