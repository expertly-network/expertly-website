import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './page';

vi.mock('@/lib/auth/session-claims', () => ({ getSessionUser: async () => null }));
vi.mock('@/components/auth/AuthLayout', () => ({ AuthLayout: ({ children }: { children: ReactNode }) => children }));
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));

describe('GrowXQ launch login methods', () => {
  beforeEach(() => {
    vi.stubEnv('SITE_LAUNCHED', 'false');
    vi.stubEnv('GROWXQ_LAUNCH_MODE', 'true');
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([{}, { returnTo: '/apply' }])('shows email/password and LinkedIn on regular login (%o)', async (params) => {
    const result = await LoginPage({ searchParams: Promise.resolve(params) });
    const html = renderToStaticMarkup(result);
    expect(html).toContain('Continue with LinkedIn');
    expect(html).toContain('type="password"');
    expect(html).toContain('/forgot-password');
  });

  it('locks a founding invitation to LinkedIn membership sign-in', async () => {
    const result = await LoginPage({
      searchParams: Promise.resolve({ mode: 'user', returnTo: '/apply?coupon=LAUNCH100' }),
    });
    const html = renderToStaticMarkup(result);
    expect(html).toContain('Welcome, Member.');
    expect(html).toContain('Continue with LinkedIn');
    expect(html).not.toContain('>User</button>');
    expect(html).not.toContain('type="password"');
  });

  it('shows LinkedIn alone on the Member tab', async () => {
    const result = await LoginPage({ searchParams: Promise.resolve({ mode: 'member' }) });
    const html = renderToStaticMarkup(result);
    expect(html).toContain('Continue with LinkedIn');
    expect(html).not.toContain('type="password"');
  });
});
