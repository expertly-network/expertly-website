import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { getApiUrl, getSiteUrlOrDefault, getSupabaseUrl, isGrowXqLaunchMode, isSiteLaunched } from '@/lib/env';
import {
  COUPON_COOKIE,
  COUPON_COOKIE_MAX_AGE,
  FOUNDING_APPLICATION_PATH,
  FOUNDING_COUPON_CODE,
  cleanCouponCode,
  isOpenBeforeLaunch,
} from '@/lib/launch';
import { ARTICLE_WRITE_PATH } from '@/lib/routes';
import { isProductionSite, NON_PRODUCTION_ROBOTS_HEADER } from '@/lib/seo/indexing';

// Routes that require a signed-in user. Add more prefixes here as new protected
// pages ship (e.g. '/peer-connect').
const PROTECTED_PREFIXES = ['/dashboard', '/apply', '/admin', ARTICLE_WRITE_PATH, '/consultations'];

const isDev = process.env.NODE_ENV !== 'production';

function originOf(url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

/**
 * Per-request Content-Security-Policy. Scripts run only with this request's nonce — Next adds it to
 * its own bootstrap/chunk scripts automatically when it sees the header, and app/layout.tsx puts it
 * on the one inline script we write; 'strict-dynamic' then trusts the chunks those load.
 *
 * - 'wasm-unsafe-eval': the profile PDF export (react-pdf → yoga-layout) compiles WebAssembly.
 *   It permits WebAssembly compilation only, not eval().
 * - style-src 'unsafe-inline': Next and React inject inline style attributes/tags; style
 *   injection can't run script.
 * - img-src https:: article covers (Unsplash picks or member-supplied https URLs) and admin-entered
 *   resource images are arbitrary https hosts by contract, so images aren't pinned to a host list.
 *   Images can't execute script; everything that can (script/connect/frame/form) is pinned.
 */
// Where Google Tag Manager / GA4 and Microsoft Clarity send their hits (lib/analytics/). Their scripts
// need no script-src entry: the nonce'd bootstrap inserts them, which 'strict-dynamic' trusts.
const ANALYTICS_CONNECT_SOURCES = [
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://*.googletagmanager.com',
  'https://*.clarity.ms',
  'https://c.bing.com',
];

function contentSecurityPolicy(nonce: string): string {
  const supabase = originOf(getSupabaseUrl());
  const supabaseWs = supabase.replace(/^http/, 'ws');
  const api = originOf(getApiUrl());

  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': [
      "'self'",
      `'nonce-${nonce}'`,
      "'strict-dynamic'",
      "'wasm-unsafe-eval'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', 'https:', ...(isDev ? ['http://localhost:*', 'http://127.0.0.1:*'] : [])],
    'media-src': ["'self'", 'blob:', supabase],
    'font-src': ["'self'", 'data:'],
    'connect-src': [
      "'self'",
      api,
      supabase,
      supabaseWs,
      'https://api.elevenlabs.io',
      'wss://api.elevenlabs.io',
      'wss://livekit.rtc.elevenlabs.io',
      ...ANALYTICS_CONNECT_SOURCES,
      ...(isDev ? ['ws:'] : []),
    ],
    // googletagmanager.com: GTM's Preview / Tag Assistant debug frame.
    'frame-src': ['https://www.youtube-nocookie.com', 'https://www.googletagmanager.com'],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'", supabase],
    'frame-ancestors': ["'none'"],
  };

  const policy = Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.filter(Boolean).join(' ')}`)
    .join('; ');
  // Only for a site actually served over https: on a plain-http origin (a local `next start`) it
  // would rewrite same-origin redirects and links to https://localhost, which has no TLS.
  const httpsSite = getSiteUrlOrDefault().startsWith('https://');
  return isDev || !httpsSite ? policy : `${policy}; upgrade-insecure-requests`;
}

export async function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce);

  // The nonce reaches Server Components as a request header (read in app/layout.tsx); Next's renderer
  // reads the CSP request header to nonce its own scripts.
  const { response, userId, role } = await updateSession(request, {
    'x-nonce': nonce,
    'Content-Security-Policy': csp,
  });

  const { pathname } = request.nextUrl;
  const launchMode = isGrowXqLaunchMode();
  // Older deployments remember coupon links in a cookie. GrowXQ launch carries the invitation
  // code in returnTo so later visits to the plain /apply URL start without a browser-wide code.
  const linkCoupon = cleanCouponCode(request.nextUrl.searchParams.get('coupon'));
  if (linkCoupon && !launchMode) {
    response.cookies.set(COUPON_COOKIE, linkCoupon, {
      path: '/',
      maxAge: COUPON_COOKIE_MAX_AGE,
      sameSite: 'lax',
      httpOnly: true,
      secure: !isDev,
    });
  }
  // Keep any cookies a refresh attempt cleared/rewrote (e.g. an expired session being removed).
  const withSessionCookies = (next: NextResponse) => {
    response.cookies.getAll().forEach((cookie) => next.cookies.set(cookie));
    return next;
  };

  // Pre-launch: every visitor, signed in or not, sees the Coming soon page at `/` (served in place
  // of the home page); invitees are sent /invitation directly. A signed-in visitor who opens any closed page
  // is sent to their application instead (/apply forwards anyone who has already applied to
  // /apply/submitted); a signed-out one goes to `/`. Admins skip the gate entirely — they
  // need the whole site to prepare it for launch (the Coming soon page stays reachable for them at /coming-soon).
  if (!launchMode && !isSiteLaunched() && role !== 'admin') {
    if (userId && !isOpenBeforeLaunch(pathname)) {
      return withSessionCookies(NextResponse.redirect(new URL('/apply', request.url)));
    }
    if (!isOpenBeforeLaunch(pathname)) {
      return withSessionCookies(NextResponse.redirect(new URL('/', request.url)));
    }
    if (pathname === '/') {
      const headers = new Headers(request.headers);
      headers.set('x-nonce', nonce);
      headers.set('Content-Security-Policy', csp);
      const comingSoon = withSessionCookies(
        NextResponse.rewrite(new URL('/coming-soon', request.url), { request: { headers } })
      );
      comingSoon.headers.set('Content-Security-Policy', csp);
      return withRobotsHeader(comingSoon);
    }
  }

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  if (isProtected && !userId) {
    const redirectUrl = new URL('/login', request.url);
    const foundingApplication = launchMode && pathname === '/apply' && linkCoupon === FOUNDING_COUPON_CODE;
    redirectUrl.searchParams.set('returnTo', foundingApplication ? FOUNDING_APPLICATION_PATH : pathname);
    return withSessionCookies(NextResponse.redirect(redirectUrl));
  }

  response.headers.set('Content-Security-Policy', csp);
  return withRobotsHeader(response);
}

// Dev, previews and local must never be indexed (lib/seo/indexing.ts): an X-Robots-Tag on every
// page, set here rather than left to the proxy so it can't be lost in a hosting change.
function withRobotsHeader(response: NextResponse): NextResponse {
  if (!isProductionSite()) response.headers.set('X-Robots-Tag', NON_PRODUCTION_ROBOTS_HEADER);
  return response;
}

export const config = {
  // Skips Next's static/image assets, the deploy healthcheck, public/fonts, and any static file by
  // extension — none of them render HTML (no CSP needed) or need a session refresh.
  matcher: [
    '/((?!_next/static|_next/image|api/health|fonts/|favicon.ico|.*\\.(?:ttf|woff2?|otf|pdf|svg|png|jpg|jpeg|gif|webp|ico|txt|xml|mp4|webm)$).*)',
  ],
};
