'use client';

/* 🧯 Butun sayt (layout) ishga tushmasa — o'z html/body'si va ichki uslublari bilan. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="uz">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#f3f0ff',
          fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif',
          color: '#1f1b2e',
          padding: 16,
        }}
      >
        <main
          style={{
            maxWidth: 440,
            width: '100%',
            background: '#fff',
            borderRadius: 24,
            padding: '32px 24px',
            textAlign: 'center',
            boxShadow: '0 20px 50px rgba(76, 29, 149, .12)',
          }}
        >
          <img src="/art/warning.svg" alt="" width={110} height={110} />
          <h1 style={{ fontSize: 24, margin: '12px 0 8px' }}>Sayt vaqtincha ochilmadi</h1>
          <p style={{ color: '#5b5670', lineHeight: 1.5, margin: '0 0 20px' }}>
            Birozdan keyin qayta urinib ko‘ring. Muammo davom etsa, administratorga xabar bering.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              border: 0,
              borderRadius: 14,
              padding: '12px 22px',
              fontSize: 16,
              fontWeight: 700,
              color: '#fff',
              background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
              cursor: 'pointer',
            }}
          >
            Qayta urinish
          </button>
        </main>
      </body>
    </html>
  );
}
