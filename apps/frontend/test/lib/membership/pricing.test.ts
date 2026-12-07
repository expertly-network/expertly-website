import { describe, expect, it } from 'vitest';
import { MONTHLY_PRICE, PLANS, YEARLY_PRICE, YEARLY_SAVING_PERCENT } from '../../../lib/membership/pricing';

describe('membership pricing copy', () => {
  it('matches the charged prices: $588 a year or $69 a month', () => {
    expect(YEARLY_PRICE).toBe(588);
    expect(MONTHLY_PRICE).toBe(69);
  });
  it('shows yearly as the better deal, listed first', () => {
    expect(YEARLY_SAVING_PERCENT).toBe(29);
    expect(PLANS[0].period).toBe('annual');
  });
});
