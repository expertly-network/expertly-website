import type { BillingPeriod } from '@shared/membership-application';

// Membership prices for display copy (2026-12-09; was $49/$69 from 2026-12-02). The amount actually charged comes from the API
// (MEMBERSHIP_PRICE_CENTS in apps/backend/src/applications/constants/pricing.ts, via coupon preview);
// keep these in step with it. Yearly is the better deal and is always shown first and preselected.
export const YEARLY_PRICE_PER_MONTH = 19;
export const YEARLY_PRICE = YEARLY_PRICE_PER_MONTH * 12; // 228
export const MONTHLY_PRICE = 24;

/** Whole-percent saving of paying yearly over twelve monthly payments: 21. */
export const YEARLY_SAVING_PERCENT = Math.round((1 - YEARLY_PRICE / (MONTHLY_PRICE * 12)) * 100);

export interface PlanCopy {
  period: BillingPeriod;
  name: string;
  /** Headline price, always per month so the two compare at a glance. */
  perMonth: string;
  /** How it's billed. */
  billed: string;
}

// Yearly first: it's the plan we recommend.
export const PLANS: readonly PlanCopy[] = [
  {
    period: 'annual',
    name: 'Yearly',
    perMonth: `$${YEARLY_PRICE_PER_MONTH}`,
    billed: `Billed $${YEARLY_PRICE} once a year`,
  },
  { period: 'monthly', name: 'Monthly', perMonth: `$${MONTHLY_PRICE}`, billed: 'Billed every month' },
];

/** "From $19/month" — the lowest price, for teasers. */
export const FROM_PRICE_LABEL = `From $${YEARLY_PRICE_PER_MONTH}/month`;
