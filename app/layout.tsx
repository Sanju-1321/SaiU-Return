import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { currentUser } from '@/lib/auth';

// Self-hosted so the build never depends on fonts.googleapis.com, and the
// browser never makes a third-party request. Both files are the latin variable
// cuts (woff2), served from the same origin with immutable caching.
const display = localFont({
  src: './fonts/bricolage-grotesque-latin.woff2',
  weight: '400 800',
  style: 'normal',
  variable: '--font-display',
  display: 'swap',
  fallback: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
  adjustFontFallback: 'Arial',
});

const body = localFont({
  src: './fonts/plus-jakarta-sans-latin.woff2',
  weight: '400 800',
  style: 'normal',
  variable: '--font-body',
  display: 'swap',
  fallback: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
  adjustFontFallback: 'Arial',
});

/** A bare host or a trailing slash in NEXT_PUBLIC_SITE_URL must not 500 the site. */
function siteUrl(): URL {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').trim();
  try {
    return new URL(raw.includes('://') ? raw : `https://${raw}`);
  } catch {
    console.error(`[config] NEXT_PUBLIC_SITE_URL is not a valid URL: "${raw}" — falling back to localhost.`);
    return new URL('http://localhost:3000');
  }
}

export const metadata: Metadata = {
  title: {
    default: 'SaiU Return — Sai University lost and found',
    template: '%s · SaiU Return',
  },
  description:
    'The campus lost and found that actually works. Hand in what you found, claim what is yours, collect it at the desk.',
  metadataBase: siteUrl(),
  openGraph: {
    title: 'SaiU Return',
    description: 'Sai University lost and found. Lost it? We probably have it.',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#6d28d9',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();

  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <SiteHeader user={user} />
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-20 pt-6 sm:px-6">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
