import Link from 'next/link';

/* 🧭 Mavjud bo'lmagan manzil — oq sahifa o'rniga tushunarli yo'l-yo'riq. */
export const metadata = { title: 'Sahifa topilmadi · Unistay' };
export default function NotFound() {
  return (
    <main className="oops-page">
      <section className="oops-card">
        <img className="oops-art" src="/art/map.svg" alt="" width={120} height={120} />
        <p className="oops-code">404</p>
        <h1>Sahifa topilmadi</h1>
        <p>
          Bu manzil o‘zgargan yoki xato yozilgan bo‘lishi mumkin. Bosh sahifadan kerakli bo‘limni
          topasiz.
        </p>
        <div className="oops-actions">
          <Link className="oops-btn" href="/">
            Bosh sahifaga qaytish
          </Link>
          <Link className="oops-link" href="/#courses">
            Kurslarni ko‘rish
          </Link>
        </div>
        <small>Page not found · Страница не найдена</small>
      </section>
    </main>
  );
}
