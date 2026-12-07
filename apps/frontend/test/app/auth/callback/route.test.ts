import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../../../app/auth/callback/route';

const exchange = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      exchangeCodeForSession: exchange,
      getUser: async () => ({ data: { user: { id: 'client-1' } } }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({ single: async () => ({ data: { role: 'client' } }) }),
      }),
    }),
  }),
}));

describe('GrowXQ LinkedIn callback', () => {
  beforeEach(() => {
    vi.stubEnv('GROWXQ_LAUNCH_MODE', 'true');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://growxq.test');
  });
  afterEach(() => vi.unstubAllEnvs());

  const invitationPath = '/apply?coupon=LAUNCH100';
  const callback = () => {
    const params = new URLSearchParams({ code: 'one-use-code', intent: 'member', returnTo: invitationPath });
    return GET(new Request(`https://growxq.test/auth/callback?${params}`));
  };

  it('returns an applicant to the invitation application with the code intact', async () => {
    exchange.mockResolvedValueOnce({ error: null });
    expect((await callback()).headers.get('location')).toBe(`https://growxq.test${invitationPath}`);
  });

  it('keeps the invitation path on sign-in retry', async () => {
    exchange.mockResolvedValueOnce({ error: new Error('Sign-in failed') });
    const response = await callback();
    const location = new URL(response.headers.get('location')!);
    expect(location.pathname).toBe('/login');
    expect(location.searchParams.get('error')).toBe('oauth_failed');
    expect(location.searchParams.get('returnTo')).toBe(invitationPath);
  });
});
