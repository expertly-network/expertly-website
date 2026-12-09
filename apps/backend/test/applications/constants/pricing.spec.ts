import { describe, expect, it } from 'vitest';
import { MEMBERSHIP_PRICE_CENTS } from '../../../src/applications/constants/pricing';

describe('membership pricing', () => {
  it('charges $228 a year ($19/month) when paid yearly', () => {
    expect(MEMBERSHIP_PRICE_CENTS.annual).toBe(22800);
    expect(MEMBERSHIP_PRICE_CENTS.annual / 12 / 100).toBe(19);
  });

  it('charges $24 a month when paid monthly', () => {
    expect(MEMBERSHIP_PRICE_CENTS.monthly).toBe(2400);
  });

  it('keeps yearly the better deal', () => {
    expect(MEMBERSHIP_PRICE_CENTS.annual).toBeLessThan(MEMBERSHIP_PRICE_CENTS.monthly * 12);
  });
});
