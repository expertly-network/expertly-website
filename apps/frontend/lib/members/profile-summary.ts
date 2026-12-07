import type { MemberDto } from '@shared/member';

/** The profile tab each summary row opens (a subset of ProfileTabs' ?tab= keys). */
export type ProfileSummaryTab = 'about' | 'credentials' | 'reviews';

export interface ProfileSummaryRow {
  key: string;
  /** "4 engagements", already pluralised. */
  label: string;
  /** How many of them the GrowXQ team has verified. */
  verified: number;
  tab: ProfileSummaryTab;
}

const SECTIONS: {
  key: string;
  pick: (m: MemberDto) => { isVerified: boolean }[];
  one: string;
  many: string;
  tab: ProfileSummaryTab;
}[] = [
  { key: 'engagements', pick: (m) => m.engagements, one: 'key engagement', many: 'key engagements', tab: 'about' },
  { key: 'keyClients', pick: (m) => m.keyClients, one: 'key client', many: 'key clients', tab: 'about' },
  {
    key: 'work',
    pick: (m) => m.workExperiences,
    one: 'role in work history',
    many: 'roles in work history',
    tab: 'credentials',
  },
  { key: 'education', pick: (m) => m.educations, one: 'degree', many: 'degrees', tab: 'credentials' },
  {
    key: 'testimonials',
    pick: (m) => m.testimonials,
    one: 'client testimonial',
    many: 'client testimonials',
    tab: 'reviews',
  },
  { key: 'awards', pick: (m) => m.awards, one: 'award', many: 'awards', tab: 'reviews' },
];

/**
 * The profile sidebar's "On this profile" summary: one row per non-empty section, in the order a
 * visitor would weigh them, each with its verified count. Empty sections are left out.
 * (Replaces the consultation-fee card: member rates are private since 2026-12-07.)
 */
export function profileSummaryRows(member: MemberDto): ProfileSummaryRow[] {
  return SECTIONS.flatMap(({ key, pick, one, many, tab }) => {
    const items = pick(member) ?? [];
    if (items.length === 0) return [];
    return [
      {
        key,
        label: `${items.length} ${items.length === 1 ? one : many}`,
        verified: items.filter((i) => i.isVerified).length,
        tab,
      },
    ];
  });
}
