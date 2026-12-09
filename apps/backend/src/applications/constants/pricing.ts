import type { BillingPeriod, MembershipTier } from '@shared/membership-application';

// Membership price per billing period (2026-12-09; was $588/$69 from 2026-12-02): $228 a year ($19/month) when paid yearly, or
// $24 a month when paid monthly. Yearly is the better deal (21% less over a year). Price does not
// vary by tier. Keep apps/frontend/lib/membership/pricing.ts (the marketing copy) in step.
export const MEMBERSHIP_PRICE_CENTS: Record<BillingPeriod, number> = {
  annual: 22800,
  monthly: 2400,
};

// Returns the membership tier for a given years of experience.
export function computeTier(yearsOfExperience: number): MembershipTier {
  return yearsOfExperience > 12 ? 'seasoned_professional' : 'budding_entrepreneur';
}
