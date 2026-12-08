import { describe, expect, it } from 'vitest';
import type { MemberListItemDto } from '@shared/member';
import { memberJsonLd, memberSeoDescription, memberSeoTitle, truncateAtWord } from '@/lib/members/seo';

const member: MemberListItemDto = {
  id: 'm1',
  slug: 'suril-mehta',
  name: 'Suril Mehta',
  initials: 'SM',
  headline: 'Chartered Accountant',
  bio: 'Advises family businesses on cross-border tax structuring and transfer pricing.',
  firmName: 'Mehta & Co',
  region: null,
  country: 'India',
  city: 'Mumbai',
  services: [
    { id: 's1', name: 'Transfer Pricing', categoryId: 'c1', categoryName: 'Tax' },
    { id: 's2', name: 'International Tax', categoryId: 'c1', categoryName: 'Tax' },
  ],
  isVerified: true,
  badges: [],
  memberTier: 'seasoned_professional',
  yearsOfExperience: 12,
  rateMinCents: 50000,
  rateMaxCents: 90000,
  rateCurrency: 'INR',
  photoUrl: 'https://cdn.example.com/p.jpg',
  joinedAt: '2026-11-01T00:00:00.000Z',
};

describe('truncateAtWord', () => {
  it('leaves short text alone and cuts long text on a word, with an ellipsis', () => {
    expect(truncateAtWord('  short   text ', 50)).toBe('short text');
    const out = truncateAtWord('one two three four five six', 15);
    expect(out).toBe('one two three…');
    expect(out.length).toBeLessThanOrEqual(15);
  });
});

describe('memberSeoTitle', () => {
  it('is name, headline and brand', () => {
    expect(memberSeoTitle(member)).toBe('Suril Mehta — Chartered Accountant | GrowXQ');
  });

  it('shortens a long headline to stay within ~60 characters, and drops it when there is no room', () => {
    const long = memberSeoTitle({
      name: 'Suril Mehta',
      headline: 'Partner, International Tax and Transfer Pricing Advisory Services',
    });
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.startsWith('Suril Mehta — Partner')).toBe(true);
    expect(memberSeoTitle({ name: 'A Very Long Name Indeed With Many Many Words', headline: 'Tax advisor' })).toBe(
      'A Very Long Name Indeed With Many Many Words | GrowXQ'
    );
    expect(memberSeoTitle({ name: 'Suril Mehta', headline: null })).toBe('Suril Mehta | GrowXQ');
  });
});

describe('memberSeoDescription', () => {
  it('leads with headline, firm and location, then services and bio, within 158 characters', () => {
    const d = memberSeoDescription(member);
    expect(
      d.startsWith('Chartered Accountant · Mehta & Co · Mumbai, India. Advises on Transfer Pricing, International Tax.')
    ).toBe(true);
    expect(d.length).toBeLessThanOrEqual(158);
  });

  it('falls back to the name when the profile is sparse', () => {
    expect(
      memberSeoDescription({
        ...member,
        headline: null,
        firmName: null,
        city: null,
        country: '',
        services: [],
        bio: null,
      })
    ).toBe('Suril Mehta, verified expert on GrowXQ.');
  });
});

describe('memberJsonLd', () => {
  it('describes a ProfilePage about a Person, from public fields only', () => {
    const data = memberJsonLd(member, 'https://growxq.com');
    expect(data).toMatchObject({
      '@type': 'ProfilePage',
      url: 'https://growxq.com/members/suril-mehta',
      mainEntity: {
        '@type': 'Person',
        name: 'Suril Mehta',
        jobTitle: 'Chartered Accountant',
        worksFor: { name: 'Mehta & Co' },
        address: { addressCountry: 'India', addressLocality: 'Mumbai' },
        knowsAbout: ['Transfer Pricing', 'International Tax'],
        image: 'https://cdn.example.com/p.jpg',
      },
    });
    // Rates are private (consultation-rates rule) and must never be published.
    expect(JSON.stringify(data)).not.toMatch(/50000|90000|rate/i);
  });

  it('omits fields the member has not filled in', () => {
    const person = memberJsonLd(
      { ...member, headline: null, firmName: null, photoUrl: null, bio: null },
      'https://growxq.com'
    ).mainEntity as Record<string, unknown>;
    expect(person).not.toHaveProperty('jobTitle');
    expect(person).not.toHaveProperty('worksFor');
    expect(person).not.toHaveProperty('image');
    expect(person).not.toHaveProperty('description');
  });
});
