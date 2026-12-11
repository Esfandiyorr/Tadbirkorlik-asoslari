'use client';
import { useEffect } from 'react';

/* 🧯 Sahifada kutilmagan xato — oq ekran o'rniga «qayta urinish». */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error('Unistay page error:', error?.message);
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
        </div>
        <small>Something went wrong · Что-то пошло не так</small>
      </section>
    </main>
  );
}
