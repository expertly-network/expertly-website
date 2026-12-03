import type { BillingPeriod, MembershipTier } from '@shared/membership-application';

// Membership price per billing period (2026-12-02): $588 a year ($49/month) when paid yearly, or
// $69 a month when paid monthly. Yearly is the better deal (29% less over a year). Price does not
// vary by tier. Keep apps/frontend/lib/membership/pricing.ts (the marketing copy) in step.
export const MEMBERSHIP_PRICE_CENTS: Record<BillingPeriod, number> = {
  annual: 58800,
  monthly: 6900,
};

// Returns the membership tier for a given years of experience.
export function computeTier(yearsOfExperience: number): MembershipTier {
  return yearsOfExperience > 12 ? 'seasoned_professional' : 'budding_entrepreneur';
}
