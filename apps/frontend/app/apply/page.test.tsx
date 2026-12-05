import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ApplyPage from './page';

vi.mock('@/lib/auth/session-claims', () => ({
  getSessionUser: async () => ({ role: 'client', email: 'applicant@example.com' }),
}));
vi.mock('@/lib/api/server', () => ({
  getCategoriesServer: async () => [],
  getMyApplicationServer: async () => ({
    status: 'draft',
    currentStep: 5,
    workExperiences: [],
    educations: [],
    peerReferences: [],
    servicePreferences: [],
  }),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));

describe('GrowXQ application coupon field', () => {
  beforeEach(() => {
    vi.stubEnv('SITE_LAUNCHED', 'false');
    vi.stubEnv('GROWXQ_LAUNCH_MODE', 'true');
  });
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    [{}, ''],
    [{ coupon: 'LAUNCH100' }, 'LAUNCH100'],
  ])('renders the correct coupon value for %o', async (params, expectedCode) => {
    const page = await ApplyPage({ searchParams: Promise.resolve(params) });
    const html = renderToStaticMarkup(page);
    const couponInput = html.match(/<input\b[^>]*\bid="couponCode"[^>]*>/)?.[0];
    expect(couponInput).toContain(`value="${expectedCode}"`);
    expect(html).not.toContain('aria-label="Billing period"');
  });
});
