const { PHASE_PRODUCTION_BUILD } = require('next/constants');

// Static response headers for every route. The Content-Security-Policy is NOT here: it carries a
// per-request script nonce, so middleware.ts builds it (and sets frame-ancestors 'none' etc.).
// HSTS deliberately has no `preload` — that needs a hstspreload.org submission and is hard to undo.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Device APIs stay off outside the member interview.
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
];

// Deployment config (API_URL, SUPABASE_URL, SUPABASE_ANON_KEY) is runtime-only (lib/env.ts) — the
// build carries none of it. The one NEXT_PUBLIC_* value that may be present at build time is the site
// origin; if it is, fail `next build` on a malformed one rather than ship it.
function validateBuildEnv() {
  const value = process.env.NEXT_PUBLIC_SITE_URL;
  if (!value) return;
  // NEXT_PUBLIC_SITE_URL may list several origins, comma-separated (lib/env.ts).
  const problems = [];
  for (const entry of value.split(',').map((v) => v.trim())) {
    try {
      new URL(entry);
    } catch {
      problems.push(`NEXT_PUBLIC_SITE_URL is not a valid URL ("${entry}")`);
    }
  }
  if (problems.length) {
    throw new Error(`Invalid build environment (see apps/frontend/.env.example):\n- ${problems.join('\n- ')}`);
  }
}

// next/image may optimize images from these hosts only: Supabase Storage public objects (avatars,
// logos, uploaded covers, resource assets) and randomuser.me (homepage testimonial placeholder
// photos). Unsplash images are rendered `unoptimized` (hotlinked — lib/images.ts),
// and admin-entered arbitrary resource image URLs go through ResourceImage, also unoptimized.
// The Supabase project is runtime config, so the build can't name its host: any *.supabase.co
// project's public storage path is allowed here, and lib/images.ts only routes this deployment's
// own project through the optimizer.
function remotePatterns() {
  return [
    { protocol: 'https', hostname: 'randomuser.me', pathname: '/api/portraits/**' },
    { protocol: 'https', hostname: '**.supabase.co', pathname: '/storage/v1/object/public/**' },
  ];
}

/** @type {(phase: string) => import('next').NextConfig} */
module.exports = (phase) => {
  if (phase === PHASE_PRODUCTION_BUILD) validateBuildEnv();

  return {
    output: 'standalone',
    poweredByHeader: false,
    images: {
      remotePatterns: remotePatterns(),
      // Next defaults optimized images to `Content-Disposition: attachment`, so "Open image in new
      // tab" downloaded a .webp instead of showing it. Inline is safe here: SVGs aren't allowed
      // through the optimizer (no dangerouslyAllowSVG) and it still sends a sandboxed CSP.
      contentDispositionType: 'inline',
      // Local images: the brand artwork carries a `?v=` cache-busting query (lib/brand.ts), which Next
      // 16 will only allow when named here. Everything else stays query-less.
      localPatterns: [{ pathname: '/brand/**' }, { pathname: '/**', search: '' }],
    },
    async headers() {
      return [
        { source: '/:path*', headers: securityHeaders },
        {
          source: '/dashboard/interview',
          headers: [
            { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=(), payment=(), usb=()' },
          ],
        },
      ];
    },
    // Renamed sections (2026-11-30): Articles → Library, Learnings → Technology, Perks/Templates → Tools.
    // Old URLs were live (shared links, search indexes, emails), so they redirect permanently; the
    // query string is carried over. Article pages sit under /library/articles/<slug> so the Library
    // can later hold podcasts etc. next to articles without a second URL change.
    async redirects() {
      return [
        { source: '/articles', destination: '/library', permanent: true },
        { source: '/articles/:path+', destination: '/library/articles/:path+', permanent: true },
        { source: '/learnings', destination: '/technology', permanent: true },
        { source: '/perks', destination: '/tools', permanent: true },
        { source: '/templates', destination: '/tools', permanent: true },
        // For now the Library *is* the article list. Temporary, because /library/articles becomes
        // the article-only list once the Library holds other formats.
        { source: '/library/articles', destination: '/library', permanent: false },
        // Legal documents (2026-11-30): the PDFs behind /consent/<slug> became pages under /legal.
        // Consent links already sent in emails and stored in browsers keep working.
        { source: '/consent/user-agreement', destination: '/legal/terms', permanent: true },
        { source: '/consent/privacy-policy', destination: '/legal/privacy', permanent: true },
        { source: '/consent/cookie-policy', destination: '/legal/cookies', permanent: true },
        { source: '/consent/import-consent-policy', destination: '/legal/linkedin-import', permanent: true },
        { source: '/legal/linkedin-data-use', destination: '/legal/linkedin-import', permanent: true },
        { source: '/legal/membership-policy', destination: '/legal/terms', permanent: true },
      ];
    },
  };
};
