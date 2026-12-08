import { NextRequest, NextResponse } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { config, middleware } from '../middleware';

const session = vi.hoisted(() => ({
  userId: null as string | null,
  role: null as string | null,
  forwarded: [] as Record<string, string>[],
}));

vi.mock('@/lib/supabase/middleware', () => ({
  updateSession: vi.fn(async (_request: unknown, headers: Record<string, string>) => {
    session.forwarded.push(headers);
    return { response: NextResponse.next(), userId: session.userId, role: session.role };
  }),
}));

beforeEach(() => {
  session.userId = null;
  session.role = null;
  session.forwarded = [];
});

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp.split(';').map((d) => {
      const [name, ...sources] = d.trim().split(/\s+/);
      return [name, sources];
    })
  );
}

async function cspFor(path = '/'): Promise<string> {
  const res = await middleware(new NextRequest(`https://growxq.test${path}`));
  const csp = res.headers.get('Content-Security-Policy');
  expect(csp).toBeTruthy();
  return csp as string;
}

describe('middleware CSP', () => {
  it('nonces scripts with a fresh value per request, forwarded to the renderer', async () => {
    const first = await cspFor();
    const second = await cspFor();
    const nonceOf = (csp: string) => /'nonce-([^']+)'/.exec(csp)?.[1];
    expect(nonceOf(first)).toBeTruthy();
    expect(nonceOf(first)).not.toBe(nonceOf(second));
    // The same nonce reaches app/layout.tsx (x-nonce) and Next's renderer (request CSP header).
    expect(session.forwarded[0]['x-nonce']).toBe(nonceOf(first));
    expect(session.forwarded[0]['Content-Security-Policy']).toBe(first);
  });

  it('pins every directive that can run script or send data', async () => {
    const d = directives(await cspFor());
    expect(d.get('default-src')).toEqual(["'self'"]);
    expect(d.get('script-src')).toEqual(expect.arrayContaining(["'self'", "'strict-dynamic'", "'wasm-unsafe-eval'"]));
    expect(d.get('script-src')).not.toContain("'unsafe-inline'");
    expect(d.get('connect-src')).toEqual(
      expect.arrayContaining([
        "'self'",
        'https://api.growxq.test',
        'https://project.supabase.test',
        'wss://project.supabase.test',
        'https://api.elevenlabs.io',
        'wss://livekit.rtc.elevenlabs.io',
        // Google Tag Manager / GA4 and Microsoft Clarity hits (lib/analytics/).
        'https://*.google-analytics.com',
        'https://*.analytics.google.com',
        'https://*.googletagmanager.com',
        'https://*.clarity.ms',
        'https://c.bing.com',
      ])
    );
    expect(d.get('frame-src')).toEqual(['https://www.youtube-nocookie.com', 'https://www.googletagmanager.com']);
    expect(d.get('form-action')).toEqual(["'self'", 'https://project.supabase.test']);
    expect(d.get('object-src')).toEqual(["'none'"]);
    expect(d.get('frame-ancestors')).toEqual(["'none'"]);
    expect(d.get('base-uri')).toEqual(["'self'"]);
    expect(d.get('media-src')).toEqual(["'self'", 'blob:', 'https://project.supabase.test']);
  });

  it('redirects a signed-out visitor away from a protected page, keeping returnTo', async () => {
    const res = await middleware(new NextRequest('https://growxq.test/admin/members'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://growxq.test/login?returnTo=%2Fadmin%2Fmembers');
  });

  it('lets a signed-in user through to a protected page with the CSP set', async () => {
    session.userId = 'user-1';
    const res = await middleware(new NextRequest('https://growxq.test/dashboard'));
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('Content-Security-Policy')).toContain("'nonce-");
  });
});

describe('middleware matcher', () => {
  const [pattern] = config.matcher;
  // Next compiles the matcher with path-to-regexp; its `(...)` group is a plain regex group.
  const matches = (path: string) => new RegExp(`^${pattern}$`).test(path);

  it.each(['/', '/dashboard', '/members/jane-doe', '/library/articles/write', '/login', '/api/other'])(
    'runs on %s',
    (path) => {
      expect(matches(path)).toBe(true);
    }
  );

  it.each([
    '/api/health',
    '/_next/static/chunks/main.js',
    '/_next/image',
    '/fonts/brand/CormorantGaramond.woff2',
    '/favicon.ico',
    '/robots.txt',
    '/sitemap.xml',
    '/images/hero.png',
    '/docs/terms.pdf',
  ])('skips %s', (path) => {
    expect(matches(path)).toBe(false);
  });
});

describe('pre-launch gate (SITE_LAUNCHED=false)', () => {
  beforeEach(() => vi.stubEnv('SITE_LAUNCHED', 'false'));
  afterEach(() => vi.unstubAllEnvs());

  const go = (path: string) => middleware(new NextRequest(`https://growxq.test${path}`));

  it('sends a signed-in client to their application', async () => {
    session.userId = 'u1';
    session.role = 'client';
    const res = await go('/events');
    expect(res.headers.get('location')).toBe('https://growxq.test/apply');
  });

  it('shows a signed-out visitor Coming soon at /, keeps /invitation open and closed pages closed', async () => {
    expect((await go('/')).headers.get('x-middleware-rewrite')).toBe('https://growxq.test/coming-soon');
    const invitation = await go('/invitation');
    expect(invitation.headers.get('location')).toBeNull();
    expect(invitation.headers.get('x-middleware-rewrite')).toBeNull();
    expect((await go('/library')).headers.get('location')).toBe('https://growxq.test/');
  });

  it('lets an admin through to every page, including the real home page', async () => {
    session.userId = 'admin-1';
    session.role = 'admin';
    for (const path of ['/', '/events', '/library', '/resources/perks']) {
      const res = await go(path);
      expect(res.headers.get('location')).toBeNull();
      expect(res.headers.get('x-middleware-rewrite')).toBeNull();
    }
  });
});

describe('GrowXQ public launch', () => {
  beforeEach(() => {
    vi.stubEnv('SITE_LAUNCHED', 'false');
    vi.stubEnv('GROWXQ_LAUNCH_MODE', 'true');
  });
  afterEach(() => vi.unstubAllEnvs());

  const go = (path: string) => middleware(new NextRequest(`https://growxq.test${path}`));

  it.each(['/', '/invitation', '/library', '/members'])('opens %s to the public', async (path) => {
    const response = await go(path);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('keeps the invitation code through login without storing it for later visits', async () => {
    const response = await go('/apply?coupon=LAUNCH100');
    const destination = new URL(response.headers.get('location')!);
    expect(destination.pathname).toBe('/login');
    expect(destination.searchParams.get('returnTo')).toBe('/apply?coupon=LAUNCH100');
    expect(response.cookies.get('growxq_coupon')).toBeUndefined();
  });

  it.each(['/forgot-password', '/reset-password'])('keeps user password recovery open at %s', async (path) => {
    const response = await go(path);
    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
  });
});

describe('middleware: never index anything but growxq.com', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('sends noindex on every page of dev and local deployments', async () => {
    for (const site of ['https://dev.expertly.network', 'http://localhost:3000']) {
      vi.stubEnv('NEXT_PUBLIC_SITE_URL', site);
      const res = await middleware(new NextRequest(`${site}/members`));
      expect(res.headers.get('X-Robots-Tag'), site).toBe('noindex, nofollow, noarchive');
    }
  });

  it('sends no robots header on production', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://growxq.com');
    const res = await middleware(new NextRequest('https://growxq.com/members'));
    expect(res.headers.get('X-Robots-Tag')).toBeNull();
  });
});
