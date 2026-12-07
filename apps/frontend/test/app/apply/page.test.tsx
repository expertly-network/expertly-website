// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getMyApplicationServer } from '@/lib/api/server';
import { saveApplication } from '@/lib/api/applications';
import { SubmittedView } from '@/components/apply/SubmittedView';
import type { ApplicationDto } from '@shared/membership-application';
import ApplyPage from '../../../app/apply/page';

const { application } = vi.hoisted(() => {
  const application: ApplicationDto = {
    id: 'application-1',
    status: 'draft',
    currentStep: 5,
    photoUrl: null,
    documents: [],
    firstName: null,
    lastName: null,
    contactEmail: null,
    workEmail: null,
    phoneCountryCode: null,
    phone: null,
    region: null,
    country: null,
    state: null,
    city: null,
    linkedinUrl: null,
    linkedinImportConsent: null,
    backgroundCheckConsent: null,
    termsVersionAgreed: null,
    privacyVersionAgreed: null,
    bio: null,
    yearsOfExperience: null,
    workExperiences: [],
    educations: [],
    peerReferences: [],
    servicePreferences: [],
    rateMinCents: null,
    rateMaxCents: null,
    selectedTier: null,
    billingPeriod: null,
    listPriceCents: null,
    couponCode: null,
    discountAmountCents: null,
    amountDueCents: null,
    paymentStatus: null,
    createdAt: '2026-12-05T00:00:00.000Z',
    sendBackComments: null,
    reviewComments: [],
    rejectionReason: null,
  };
  return { application };
});

vi.mock('@/lib/auth/session-claims', () => ({
  getSessionUser: async () => ({ role: 'client', email: 'applicant@example.com' }),
}));
vi.mock('@/lib/api/server', () => ({
  getCategoriesServer: async () => [],
  getMyApplicationServer: vi.fn(async () => application),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/lib/api/applications', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/applications')>()),
  saveApplication: vi.fn(),
}));

beforeEach(() => {
  vi.stubEnv('SITE_LAUNCHED', 'false');
  vi.stubEnv('GROWXQ_LAUNCH_MODE', 'true');
});
afterEach(() => vi.unstubAllEnvs());

describe('GrowXQ application coupon field', () => {
  it.each([
    [{}, ''],
    [{ coupon: 'LAUNCH100' }, 'LAUNCH100'],
  ])('renders the correct coupon value for %o', async (params, expectedCode) => {
    const page = await ApplyPage({ searchParams: Promise.resolve(params) });
    const html = renderToStaticMarkup(page);
    const couponInput = html.match(/<input\b[^>]*\bid="couponCode"[^>]*>/)?.[0];
    expect(couponInput).toContain(`value="${expectedCode}"`);
    expect(html).not.toContain('aria-label="Billing period"');
    expect(html).not.toContain('Click on the Next button on each stage in order to save.');
  });
});

describe('applicant review comments', () => {
  const comments = 'Update your bio.\nAdd dates to your recent role.';

  it('opens the reviewer note from a returned application and closes it again', async () => {
    vi.mocked(getMyApplicationServer).mockResolvedValueOnce({
      ...application,
      status: 'sent_back',
      sendBackComments: comments,
      reviewComments: [
        { comment: 'Original review note.', status: 'resolved', requestedAt: null, resolvedAt: null },
        { comment: comments, status: 'open', requestedAt: '2026-12-04T06:00:00Z', resolvedAt: null },
        {
          comment: 'Most recent resolved note.',
          status: 'resolved',
          requestedAt: '2026-12-05T06:00:00Z',
          resolvedAt: '2026-12-05T07:00:00Z',
        },
      ],
      photoUrl: '/test-profile.png',
    });
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    // jsdom lacks native dialog and element scrolling methods.
    Object.assign(HTMLDialogElement.prototype, {
      showModal(this: HTMLDialogElement) {
        this.open = true;
      },
      close(this: HTMLDialogElement) {
        this.open = false;
      },
    });
    Object.assign(HTMLElement.prototype, { scrollTo: vi.fn() });
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    try {
      const page = await ApplyPage({ searchParams: Promise.resolve({}) });
      await act(async () => root.render(page));
      expect(host.textContent).not.toContain(comments);
      const trigger = [...host.querySelectorAll('button')].find((button) => button.textContent === 'Review comments');
      expect(trigger).toBeDefined();
      await act(async () => trigger?.click());
      const drawer = host.querySelector('dialog[open][aria-label="Review comments"]');
      expect(
        [...drawer!.querySelectorAll('article')].map((entry) => [
          entry.querySelector('p')?.textContent,
          entry.querySelector('header span')?.textContent,
        ])
      ).toEqual([
        [comments, 'Open'],
        ['Most recent resolved note.', 'Resolved'],
        ['Original review note.', 'Resolved'],
      ]);
      expect([...drawer!.querySelectorAll('time')].map((time) => time.dateTime)).toEqual([
        '2026-12-04T06:00:00Z',
        '2026-12-05T06:00:00Z',
        '2026-12-05T07:00:00Z',
      ]);
      await act(async () => drawer?.querySelector<HTMLButtonElement>('[aria-label="Close review comments"]')?.click());
      expect(host.querySelector('dialog')).toBeNull();
    } finally {
      await act(async () => root.unmount());
      host.remove();
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
      Reflect.deleteProperty(HTMLDialogElement.prototype, 'close');
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
      vi.unstubAllGlobals();
    }
  });

  it.each(['draft', 'submitted', 'under_review', 'approved', 'rejected', 'sent_back'] as const)(
    'shows the status-page control only for sent back applications (%s)',
    (status) => {
      const html = renderToStaticMarkup(
        <SubmittedView
          status={status}
          firstName="Test"
          prelaunch={false}
          reviewComments={[{ comment: comments, status: 'open', requestedAt: null, resolvedAt: null }]}
        />
      );
      expect(html.includes('Review comments')).toBe(status === 'sent_back');
      expect(html).not.toContain(comments);
    }
  );
});

describe('Import Profile navigation', () => {
  it.each([
    ['sent_back', 1, true],
    ['sent_back', 2, true],
    ['draft', 2, false],
  ] as const)(
    'renders the correct navigation for a %s application saved on step %i',
    async (status, currentStep, blocked) => {
      vi.mocked(getMyApplicationServer).mockResolvedValueOnce({
        ...application,
        status,
        currentStep,
      });
      const page = await ApplyPage({ searchParams: Promise.resolve({}) });
      const html = renderToStaticMarkup(page);
      const buttons = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? [];
      const importButtons = buttons.filter((button) => button.includes('Import Profile'));

      expect(html).toContain('Your identity.');
      expect(importButtons.map((button) => /^<button\b[^>]*\bdisabled=""/.test(button))).toEqual([blocked, blocked]);
      expect(buttons.some((button) => button.includes('← Back'))).toBe(!blocked);
      const document = new DOMParser().parseFromString(html, 'text/html');
      const navigation = [
        ...document.querySelectorAll<HTMLButtonElement>('aside button, nav[aria-label="Application steps"] button'),
      ];
      for (const label of ['Experience', 'Services', 'Review']) {
        const controls = navigation.filter((button) => button.textContent?.includes(label));
        expect(controls.map((button) => button.disabled)).toEqual([!blocked, !blocked]);
      }
    }
  );

  it('saves an edit from a directly selected step before moving on', async () => {
    const returned: ApplicationDto = {
      ...application,
      status: 'sent_back',
      currentStep: 2,
      photoUrl: '/test-profile.png',
      servicePreferences: [
        {
          serviceId: 'service-1',
          priority: 1,
          serviceName: 'Advisory',
          categoryId: 'category-1',
          categoryName: 'Consulting',
          serviceLineId: 'line-1',
          serviceLineName: 'Business',
        },
      ],
      rateMinCents: 10000,
      rateMaxCents: 20000,
    };
    vi.mocked(getMyApplicationServer).mockResolvedValueOnce(returned);
    vi.mocked(saveApplication).mockImplementationOnce(async ({ currentStep, rateMinCents }) => ({
      ...returned,
      currentStep: currentStep ?? returned.currentStep,
      rateMinCents: rateMinCents ?? returned.rateMinCents,
    }));
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('scrollTo', vi.fn());
    const host = document.createElement('div');
    const root = createRoot(host);
    try {
      const page = await ApplyPage({ searchParams: Promise.resolve({}) });
      await act(async () => root.render(page));
      await act(async () => host.querySelector<HTMLButtonElement>('nav button[aria-label^="Step 4:"]')?.click());
      expect(host.querySelector('legend')?.textContent).toBe('Services');
      const rate = host.querySelector<HTMLInputElement>('#rateMinDollars')!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(rate, '120');
        rate.dispatchEvent(new Event('input', { bubbles: true }));
      });
      const next = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Next: Review'))!;
      await act(async () => next.click());
      expect(saveApplication).toHaveBeenCalledWith(expect.objectContaining({ currentStep: 5, rateMinCents: 12000 }));
      expect(host.querySelector('legend')?.textContent).toBe('Review');
      expect(host.textContent).toContain('Click on the Next button on each stage in order to save.');
    } finally {
      await act(async () => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
