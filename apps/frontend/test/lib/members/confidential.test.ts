import { describe, expect, it } from 'vitest';
import { CONFIDENTIAL_CLIENT_LABEL, engagementLine } from '@/lib/members/confidential';

describe('engagementLine', () => {
  it('reads year, then engagement, then client', () => {
    expect(engagementLine({ title: 'IPO restructuring', clientName: 'Acme', year: 2023 })).toBe(
      '2023 · IPO restructuring · Acme'
    );
  });

  it('leaves out a missing client and year', () => {
    expect(engagementLine({ title: 'IPO restructuring', clientName: '  ', year: null })).toBe('IPO restructuring');
  });

  it('never labels a nameless entry confidential', () => {
    expect(engagementLine({ title: 'Deal', clientName: null, isConfidential: true, year: 2021 })).toBe('2021 · Deal');
  });

  it('shows the label for a named confidential client, even when the real name was sent', () => {
    expect(engagementLine({ title: 'Deal', clientName: 'Acme', isConfidential: true, year: 2021 })).toBe(
      `2021 · Deal · ${CONFIDENTIAL_CLIENT_LABEL}`
    );
  });
});
