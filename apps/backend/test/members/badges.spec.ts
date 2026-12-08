import { describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { assertBadgeKeys, publicBadges, storedBadgeKeys } from '../../src/members/badges';

describe('assertBadgeKeys', () => {
  it('returns known keys in catalogue order without duplicates', () => {
    expect(assertBadgeKeys(['mentor', 'founding_member', 'mentor'])).toEqual(['founding_member', 'mentor']);
  });

  it('accepts an empty list (removes every badge)', () => {
    expect(assertBadgeKeys([])).toEqual([]);
  });

  it('rejects an unknown key', () => {
    expect(() => assertBadgeKeys(['wizard'])).toThrow(BadRequestException);
  });

  it('rejects growxq_verified, which is set through verification', () => {
    expect(() => assertBadgeKeys(['growxq_verified'])).toThrow(BadRequestException);
  });
});

describe('publicBadges', () => {
  it('puts GrowXQ Verified first when the profile is verified', () => {
    const keys = publicBadges({ is_verified: true, badges: ['top_rated', 'speaker'] }).map((b) => b.key);
    expect(keys).toEqual(['growxq_verified', 'speaker', 'top_rated']);
  });

  it('omits GrowXQ Verified when not verified and ignores unknown stored keys', () => {
    const keys = publicBadges({ is_verified: false, badges: ['retired_badge', 'mentor'] }).map((b) => b.key);
    expect(keys).toEqual(['mentor']);
  });

  it('handles a null badge column', () => {
    expect(publicBadges({ is_verified: false, badges: null })).toEqual([]);
  });
});

describe('storedBadgeKeys', () => {
  it('returns the known stored keys in catalogue order, ignoring unknown ones', () => {
    expect(storedBadgeKeys(['mentor', 'retired_badge', 'founding_member'])).toEqual(['founding_member', 'mentor']);
    expect(storedBadgeKeys(null)).toEqual([]);
  });
});
