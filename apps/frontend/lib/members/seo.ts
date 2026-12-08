import type { MemberListItemDto } from '@shared/member';
import { memberPath } from '@/lib/routes';

// Search metadata for a member profile, built only from the public preview fields
// (MemberListItemDto: what a signed-out visitor already sees on the profile page). Never contact
// details, rates or anything gated behind sign-in.

/** Google shows roughly 60 characters of a title. */
const TITLE_MAX = 60;
/** …and roughly 155–160 of a description. */
const DESCRIPTION_MAX = 158;

/** Cuts at the last word boundary that fits, adding an ellipsis when anything was cut. */
export function truncateAtWord(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:·—-]+$/, '')}…`;
}

export function memberLocation(member: Pick<MemberListItemDto, 'city' | 'country'>): string {
  return [member.city, member.country].filter(Boolean).join(', ');
}

/** "Name — Headline | GrowXQ", the headline shortened (then dropped) to keep the name visible. */
export function memberSeoTitle(member: Pick<MemberListItemDto, 'name' | 'headline'>): string {
  const suffix = ' | GrowXQ';
  const base = member.name.trim();
  const headline = member.headline?.trim();
  if (headline) {
    const room = TITLE_MAX - base.length - suffix.length - ' — '.length;
    if (room >= 12) return `${base} — ${truncateAtWord(headline, room)}${suffix}`;
  }
  return `${base}${suffix}`;
}

/** Headline, firm and location first (what searchers match on), then services, then the bio. */
export function memberSeoDescription(
  member: Pick<MemberListItemDto, 'name' | 'headline' | 'firmName' | 'city' | 'country' | 'services' | 'bio'>
): string {
  const lead = [member.headline?.trim(), member.firmName?.trim(), memberLocation(member)].filter(Boolean).join(' · ');
  const services = member.services.map((s) => s.name).slice(0, 4);
  const first = lead || `${member.name.trim()}, verified expert on GrowXQ`;
  const parts = [
    /[.!?]$/.test(first) ? first : `${first}.`,
    services.length > 0 ? `Advises on ${services.join(', ')}.` : '',
    member.bio?.trim() ?? '',
  ].filter(Boolean);
  return truncateAtWord(parts.join(' '), DESCRIPTION_MAX);
}

/** schema.org ProfilePage + Person, so search and AI engines can identify the expert. */
export function memberJsonLd(member: MemberListItemDto, site: string): Record<string, unknown> {
  const url = `${site}${memberPath(member.slug)}`;
  const services = member.services.map((s) => s.name);
  const person: Record<string, unknown> = {
    '@type': 'Person',
    '@id': `${url}#person`,
    name: member.name,
    url,
    ...(member.headline ? { jobTitle: member.headline } : {}),
    ...(member.bio ? { description: truncateAtWord(member.bio, 500) } : {}),
    ...(member.photoUrl ? { image: member.photoUrl } : {}),
    ...(member.firmName ? { worksFor: { '@type': 'Organization', name: member.firmName } } : {}),
    ...(member.country
      ? {
          address: {
            '@type': 'PostalAddress',
            addressCountry: member.country,
            ...(member.city ? { addressLocality: member.city } : {}),
          },
        }
      : {}),
    ...(services.length > 0 ? { knowsAbout: services } : {}),
    memberOf: { '@type': 'Organization', '@id': `${site}/#organization`, name: 'GrowXQ', url: site },
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url,
    ...(member.joinedAt ? { dateCreated: member.joinedAt } : {}),
    mainEntity: person,
  };
}
