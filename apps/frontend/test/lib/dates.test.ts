import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatDayMonth, formatDayRange, formatMonthYear } from '../../lib/dates';

const UTC = { utc: true };

describe('date formatting', () => {
  it('writes the month first, three letters, capitalised', () => {
    expect(formatDate('2026-10-27T00:00:00Z', UTC)).toBe('Oct 27, 2026');
    expect(formatDate('2026-12-06T00:00:00Z', UTC)).toBe('Dec 6, 2026');
  });

  it('cuts September to Sep, not en-GB\'s "Sept"', () => {
    expect(formatDate('2026-09-01T00:00:00Z', UTC)).toBe('Sep 1, 2026');
  });

  it('formats month-year and day-month', () => {
    expect(formatMonthYear('2024-03-01T00:00:00Z', UTC)).toBe('Mar 2024');
    expect(formatDayMonth('2026-11-02T00:00:00Z', UTC)).toBe('Nov 2');
  });

  it('formats a date with a lowercase time', () => {
    expect(formatDateTime('2026-10-27T15:45:00Z', UTC)).toBe('Oct 27, 2026, 3:45 pm');
  });

  it('formats event date spans', () => {
    expect(formatDayRange('2026-10-27T00:00:00Z', null, UTC)).toBe('Oct 27');
    expect(formatDayRange('2026-10-27T00:00:00Z', '2026-10-27T10:00:00Z', UTC)).toBe('Oct 27');
    expect(formatDayRange('2026-10-27T00:00:00Z', '2026-10-29T00:00:00Z', UTC)).toBe('Oct 27–29');
    expect(formatDayRange('2026-10-30T00:00:00Z', '2026-11-02T00:00:00Z', UTC)).toBe('Oct 30 – Nov 2');
  });
});
