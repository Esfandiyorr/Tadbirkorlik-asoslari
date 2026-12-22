'use client';
import { useEffect } from 'react';
import { recoverSafely } from '@/components/cms/live';
import { previewing } from '@/components/cms/preview-gate';

/* 🧯 Sahifada kutilmagan xato — oq ekran o'rniga «qayta urinish». Administrator qo'ygan dizayn yoki matn sabab
   bo'lgan bo'lishi mumkin: u bo'lsa, sahifa o'zi bir marta standart ko'rinishda qayta ochiladi. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error('Unistay page error:', error?.message);
    recoverSafely();
  }, [error]);
  return (
    <main className="oops-page">
      <section className="oops-card">
        <img className="oops-art" src="/art/warning.svg" alt="" width={120} height={120} />
        <h1>Nimadir xato ketdi</h1>
        <p>
          Sahifani ochishda kutilmagan xato yuz berdi. Qayta urinib ko‘ring — odatda bu yordam
          beradi.
        </p>
        <div className="oops-actions">
          <button className="oops-btn" type="button" onClick={() => reset()}>
            Qayta urinish
          </button>
          <a className="oops-link" href="/">
            Bosh sahifa
          </a>
          {!previewing && (
            <a className="oops-link" href="/?xavfsiz=1#home">
              Standart ko‘rinishda ochish
            </a>
          )}
        </div>
        <small>Something went wrong · Что-то пошло не так</small>
      </section>
    </main>
  );
}
