import { FAVICON_PNG_SRC, FAVICON_SRC, OG_IMAGE_SRC } from '@/lib/brand';
import type { Metadata } from 'next';
import { GeistSans } from 'geist/font/sans';
import localFont from 'next/font/local';
import { headers } from 'next/headers';
import './globals.css';
import { getSiteUrlOrDefault, publicConfigScript } from '@/lib/env';
import { analyticsBootstrapScript, analyticsIdsFromEnv } from '@/lib/analytics/bootstrap';
import { ConsentBanner } from '@/components/analytics/ConsentBanner';

const brandSerif = localFont({
  // Variable (wght 300–700) woff2, subset to Latin + Latin-1 + general punctuation, ₹, €, ™ (64KB
  // vs the 1.2MB full TTF). The profile PDF embeds its own CormorantGaramond-Medium.ttf instead.
  src: '../public/fonts/brand/CormorantGaramond.woff2',
  variable: '--font-brand-serif',
  display: 'swap',
  weight: '300 700',
});

// metadataBase resolves any relative `openGraph.url`/`images` a route's own generateMetadata
// returns (see articles/[slug]/page.tsx) into the absolute URLs link-preview crawlers require —
// without it those fields silently fail to resolve instead of erroring. NEXT_PUBLIC_SITE_URL is
// new (this is the first metadata feature that needed the app's own public origin); unset in
// dev, where OG previews can't work anyway since crawlers can't reach localhost.
export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrlOrDefault()),
  icons: {
    icon: [
      // The black tile everywhere (it reads on light and dark tab bars alike); the PNG and
      // /favicon.ico are rendered from the same artwork.
      { url: FAVICON_SRC.dark, type: 'image/svg+xml' },
      { url: FAVICON_PNG_SRC, type: 'image/png', sizes: '192x192' },
    ],
  },
  title: 'GrowXQ',
  description:
    'The growth platform for independent and mid-size finance and tax firms: trusted AI tools, practical training and a global network.',
  // The share card. A route that sets its own `openGraph` replaces this whole object, so it must
  // repeat `images` (see invitation/page.tsx).
  openGraph: {
    siteName: 'GrowXQ',
    type: 'website',
    images: [{ url: OG_IMAGE_SRC, width: 1200, height: 630, alt: 'GrowXQ' }],
  },
  twitter: { card: 'summary_large_image', images: [OG_IMAGE_SRC] },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Per-request CSP nonce from middleware.ts. Reading headers() makes every route dynamic — which a
  // nonce requires anyway (a prerendered page can't carry a fresh nonce), so this is the decision,
  // not an accident: no route is statically prerendered.
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  // This deployment's runtime config (API + Supabase) for Client Components — see lib/env.ts.
  const configScript = publicConfigScript();
  // Google Tag Manager + Microsoft Clarity, production only (lib/analytics/): null when unconfigured.
  const analyticsScript = analyticsBootstrapScript(analyticsIdsFromEnv());

  return (
    <html lang="en" className={`${GeistSans.variable} ${brandSerif.variable}`}>
      <head>
        {/* Browsers hide a nonce from the DOM after load (so injected code can't read it), which
            React's dev hydration check would report as a mismatch. */}
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: configScript }} />
        {analyticsScript && (
          <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: analyticsScript }} />
        )}
      </head>
      <body className="bg-bg text-ink font-sans">
        {children}
        {analyticsScript && <ConsentBanner />}
      </body>
    </html>
  );
}
