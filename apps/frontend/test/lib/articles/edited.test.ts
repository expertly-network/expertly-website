import { describe, expect, it } from 'vitest';
import { articleEditedAt } from '../../../lib/articles/format';
import { formatTimeAgo } from '../../../lib/dates';

describe('articleEditedAt', () => {
  const createdAt = '2026-11-01T10:00:00.000Z';

  it('ignores writes within ten minutes of creation (e.g. the AI summary save)', () => {
    expect(articleEditedAt({ createdAt, updatedAt: '2026-11-01T10:00:05.000Z' })).toBeNull();
    expect(articleEditedAt({ createdAt, updatedAt: '2026-11-01T10:10:00.000Z' })).toBeNull();
  });

  it('returns updatedAt for a later change', () => {
    expect(articleEditedAt({ createdAt, updatedAt: '2026-11-03T09:00:00.000Z' })).toBe('2026-11-03T09:00:00.000Z');
  });
});

describe('formatTimeAgo', () => {
  const now = '2026-12-02T12:00:00.000Z';
  it.each([
    ['2026-12-02T11:59:30.000Z', 'just now'],
    ['2026-12-02T11:55:00.000Z', '5 minutes ago'],
    ['2026-12-02T11:00:00.000Z', '1 hour ago'],
    ['2026-11-30T12:00:00.000Z', '2 days ago'],
    ['2026-11-18T12:00:00.000Z', '2 weeks ago'],
    ['2026-09-01T12:00:00.000Z', '3 months ago'],
    ['2025-11-01T12:00:00.000Z', '1 year ago'],
  ])('%s → %s', (value, expected) => {
    expect(formatTimeAgo(value, now)).toBe(expected);
  });
});
