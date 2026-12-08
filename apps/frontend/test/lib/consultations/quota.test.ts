import { describe, expect, it } from 'vitest';
import { quotaText } from '@/lib/consultations/quota';

const quota = (remaining: number) => ({
  limit: 3,
  used: 3 - remaining,
  remaining,
  resetAt: '2026-12-08T08:00:00.000Z',
});

describe('quotaText', () => {
  it('shows requests left and the reset time in the viewer zone', () => {
    // 10:00 IST on Dec 8: the 08:00 UTC reset is 13:30 IST the same day.
    const now = new Date('2026-12-08T04:30:00.000Z');
    expect(quotaText(quota(2), now, 'Asia/Kolkata')).toBe('2 of 3 requests left today · resets 1:30 pm');
  });

  it('says tomorrow when the reset falls on the next local day, and when none are left', () => {
    // 18:00 IST on Dec 7: the next reset is 13:30 IST on Dec 8.
    const now = new Date('2026-12-07T12:30:00.000Z');
    expect(quotaText(quota(0), now, 'Asia/Kolkata')).toBe(
      'You’ve used all 3 requests for today · more from tomorrow 1:30 pm'
    );
  });
});
