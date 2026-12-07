// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MemberDto } from '@shared/member';

vi.mock('../../../components/members/AvailabilityControl', () => ({ AvailabilityControl: () => null }));
import { ProfileSidebar } from '@/components/members/ProfileSidebar';

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const v = (isVerified: boolean) => ({ isVerified });

function member(overrides: Partial<Record<keyof MemberDto, unknown>> = {}): MemberDto {
  return {
    id: 'm1',
    name: 'Jane Doe',
    isAvailable: true,
    availabilityNotes: null,
    website: null,
    isVerified: false,
    contactVerified: false,
    interviewVerified: true,
    // The owner's own view still carries the rate; it must never be displayed.
    rateMinCents: 20000,
    rateMaxCents: 45000,
    rateCurrency: 'USD',
    engagements: [v(true), v(false)],
    keyClients: [],
    workExperiences: [v(true)],
    educations: [],
    testimonials: [v(true), v(true), v(true)],
    awards: [],
    credentials: [],
    qualifications: [],
    services: [],
    ...overrides,
  } as unknown as MemberDto;
}

async function render(isOwnProfile: boolean, onOpenTab = vi.fn()) {
  await act(async () =>
    root.render(
      <ProfileSidebar
        member={member()}
        isOwnProfile={isOwnProfile}
        onRequestConsultation={vi.fn()}
        onOpenTab={onOpenTab}
      />
    )
  );
  return onOpenTab;
}

describe('ProfileSidebar (member rates are private, 2026-12-07)', () => {
  it('never shows a fee, and tells visitors terms are agreed directly', async () => {
    await render(false);
    const text = host.textContent ?? '';
    expect(text).not.toMatch(/\$|\/ ?hr|Consultation Fee|Rate on request/);
    expect(text).toContain('Work with Jane');
    expect(text).toContain('Scope and fees are agreed directly with Jane.');
    expect(text).toContain('Request Consultation');
  });

  it('reassures the owner that their rate stays private, still without showing it', async () => {
    await render(true);
    const text = host.textContent ?? '';
    expect(text).not.toMatch(/\$|200|450/);
    expect(text).toContain('Your consultation rate stays private');
  });

  it('summarises the profile with verified counts, and each row opens its tab', async () => {
    const onOpenTab = await render(false);
    const rows = [...host.querySelectorAll('ul button')].map((b) => b.textContent);
    expect(rows).toEqual([
      '2 key engagements1 verified',
      '1 role in work history1 verified',
      '3 client testimonials3 verified',
    ]);
    expect(host.textContent).toContain('Expertise checked in an AI interview');
    const testimonials = [...host.querySelectorAll('ul button')][2] as HTMLButtonElement;
    await act(async () => testimonials.click());
    expect(onOpenTab).toHaveBeenCalledWith('reviews');
  });
});
