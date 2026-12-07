import { describe, expect, it } from 'vitest';
import { MEMBERSHIP_PRICE_CENTS } from '../../../src/applications/constants/pricing';

describe('membership pricing', () => {
  it('charges $588 a year ($49/month) when paid yearly', () => {
    expect(MEMBERSHIP_PRICE_CENTS.annual).toBe(58800);
    expect(MEMBERSHIP_PRICE_CENTS.annual / 12 / 100).toBe(49);
  });

  it('charges $69 a month when paid monthly', () => {
    expect(MEMBERSHIP_PRICE_CENTS.monthly).toBe(6900);
  });

  it('keeps yearly the better deal', () => {
    expect(MEMBERSHIP_PRICE_CENTS.annual).toBeLessThan(MEMBERSHIP_PRICE_CENTS.monthly * 12);
  });
});
