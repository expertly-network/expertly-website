import { describe, expect, it } from 'vitest';
import type { MemberDto } from '@shared/member';
import { profileSummaryRows } from '@/lib/members/profile-summary';

const item = (isVerified: boolean) => ({ isVerified });

function member(overrides: Partial<Record<keyof MemberDto, unknown>> = {}): MemberDto {
  return {
    engagements: [],
    keyClients: [],
    workExperiences: [],
    educations: [],
    testimonials: [],
    awards: [],
    ...overrides,
  } as unknown as MemberDto;
}

describe('profileSummaryRows', () => {
  it('lists only non-empty sections, in order, with their verified counts and tabs', () => {
    const rows = profileSummaryRows(
      member({
        engagements: [item(true), item(true), item(false)],
        educations: [item(false)],
        testimonials: [item(true)],
      })
    );
    expect(rows).toEqual([
      { key: 'engagements', label: '3 key engagements', verified: 2, tab: 'about' },
      { key: 'education', label: '1 degree', verified: 0, tab: 'credentials' },
      { key: 'testimonials', label: '1 client testimonial', verified: 1, tab: 'reviews' },
    ]);
  });

  it('is empty for a profile with nothing filled in', () => {
    expect(profileSummaryRows(member())).toEqual([]);
  });
});
