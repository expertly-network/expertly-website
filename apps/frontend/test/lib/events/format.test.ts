import { describe, expect, it } from 'vitest';
import { cleanPlace, formatEventDateShort, normalizeEventTitle } from '../../../lib/events/format';

describe('normalizeEventTitle', () => {
  it('title-cases an all-caps title and keeps acronyms', () => {
    expect(normalizeEventTitle('SEMINAR ON FILING OF MCA FORMS UNDER COMPANIES ACT 2025')).toBe(
      'Seminar on Filing of MCA Forms under Companies Act 2025'
    );
  });

  it('fixes spacing before punctuation', () => {
    expect(normalizeEventTitle('Restructuring of Companies under IBC , 2016')).toBe(
      'Restructuring of Companies under IBC, 2016'
    );
  });

  it('leaves an ordinary mixed-case title alone', () => {
    expect(normalizeEventTitle('GST Updates for SMEs in 2026')).toBe('GST Updates for SMEs in 2026');
  });

  it('collapses repeated whitespace', () => {
    expect(normalizeEventTitle('  Transfer   Pricing  Summit ')).toBe('Transfer Pricing Summit');
  });
});

describe('normalizeEventTitle ordinals', () => {
  it('lower-cases ordinal suffixes', () => {
    expect(normalizeEventTitle('SEMINAR ON 57TH GST COUNCIL MEETING')).toBe('Seminar on 57th GST Council Meeting');
  });
});

describe('cleanPlace', () => {
  it('drops empty values and import placeholders', () => {
    for (const v of [null, undefined, '', '  ', 'NA', 'n/a', 'N/A', '-', 'TBA', 'not stated']) {
      expect(cleanPlace(v)).toBeNull();
    }
  });

  it('keeps real place names, trimmed', () => {
    expect(cleanPlace(' Paris ')).toBe('Paris');
    expect(cleanPlace('Naples')).toBe('Naples');
  });
});

describe('formatEventDateShort', () => {
  const tz = 'UTC';
  it('uses a three-letter month', () => {
    expect(formatEventDateShort('2026-12-04T09:00:00Z', null, tz)).toBe('Dec 4');
    expect(formatEventDateShort('2026-12-04T09:00:00Z', '2026-12-04T17:00:00Z', tz)).toBe('Dec 4');
    expect(formatEventDateShort('2026-12-01T09:00:00Z', '2026-12-04T17:00:00Z', tz)).toBe('Dec 1–4');
    expect(formatEventDateShort('2026-09-30T09:00:00Z', '2026-10-02T17:00:00Z', tz)).toBe('Sep 30 – Oct 2');
  });
});
