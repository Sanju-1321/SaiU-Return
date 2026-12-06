'use client';

import { useEffect } from 'react';

/** Last-resort boundary: this replaces the root layout, so it must ship its own
 *  <html> and cannot rely on any stylesheet or component. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[global error]', error);
  }, [error]);

  return (
    <html lang="en-IN">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
          background: '#fbf9ff',
          color: '#191140',
          padding: '24px',
        }}
      >
        <div style={{ maxWidth: '32rem', textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              margin: '0 auto 20px',
              borderRadius: 16,
              display: 'grid',
              placeItems: 'center',
              background: '#f2ecff',
              fontSize: 26,
            }}
            aria-hidden
          >
            !
          </div>
          <h1 style={{ fontSize: 28, margin: '0 0 8px', letterSpacing: '-0.02em' }}>That did not load</h1>
          <p style={{ color: '#6b6389', margin: '0 0 20px', lineHeight: 1.5 }}>
            Something broke on our side — nothing you entered was lost. Try again, and if it keeps happening tell
            the security desk.
          </p>
          <button
            onClick={reset}
            style={{
              minHeight: 44,
              padding: '0 20px',
              borderRadius: 12,
              border: 0,
              background: 'linear-gradient(100deg,#6d28d9,#db2777)',
              color: '#fff',
              fontSize: 15,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ marginTop: 16, fontSize: 11, color: '#6b6389', fontFamily: 'monospace' }}>ref {error.digest}</p>
          )}
        </div>
      </body>
    </html>
  );
}
