import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session-claims';
import { getMemberServer, getMemberPreviewServer } from '@/lib/api/server';
import { ProfileAuthWall } from '@/components/members/ProfileAuthWall';
import { ProfileViewBeacon } from '@/components/members/ProfileViewBeacon';
import { JsonLd } from '@/components/seo/JsonLd';
import { OG_IMAGE_SRC } from '@/lib/brand';
import { getSiteUrlOrDefault } from '@/lib/env';
import { memberJsonLd, memberSeoDescription, memberSeoTitle } from '@/lib/members/seo';
import { memberPath } from '@/lib/routes';
import { ProfileClient } from './ProfileClient';

// Resolved before the page streams, so an unknown slug's notFound() here returns a real HTTP 404
// (thrown from the page body, after loading.tsx has already flushed, it would still be a 200).
export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  // getMemberServer is cache()d and resolves to null when signed out, so both start at once and the
  // page body below reuses the same results.
  const [sessionUser, member] = await Promise.all([getSessionUser(), getMemberServer(params.slug)]);
  if (sessionUser && !member) notFound();
  // Signed out, the metadata comes from the public preview — the same fields the page shows a
  // signed-out visitor (and a search crawler), never anything gated.
  const profile = member ?? (await getMemberPreviewServer(params.slug));
  if (!profile) notFound();

  const title = memberSeoTitle(profile);
  const description = memberSeoDescription(profile);
  const url = memberPath(profile.slug);
  // A route that sets openGraph replaces the layout's whole object, so the image is always given.
  const image = profile.photoUrl
    ? { url: profile.photoUrl, alt: profile.name }
    : { url: OG_IMAGE_SRC, width: 1200, height: 630, alt: 'GrowXQ' };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'profile', siteName: 'GrowXQ', title, description, url, images: [image] },
    twitter: { card: profile.photoUrl ? 'summary' : 'summary_large_image', title, description, images: [image.url] },
  };
}

export default async function MemberProfilePage(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  const [sessionUser, member] = await Promise.all([getSessionUser(), getMemberServer(params.slug)]);
  if (!sessionUser) {
    const preview = await getMemberPreviewServer(params.slug);
    if (!preview) notFound();
    return (
      <>
        <JsonLd data={memberJsonLd(preview, getSiteUrlOrDefault())} />
        <ProfileViewBeacon slug={preview.slug} />
        <ProfileAuthWall member={preview} />
      </>
    );
  }
  if (!member) {
    notFound();
  }

  const isOwnProfile = sessionUser.id === member.id;

  return (
    <>
      <JsonLd data={memberJsonLd(member, getSiteUrlOrDefault())} />
      {/* The member opening their own profile isn't a view (the API ignores it too). */}
      {!isOwnProfile && <ProfileViewBeacon slug={member.slug} />}
      <ProfileClient
        member={member}
        isOwnProfile={isOwnProfile}
        viewerName={`${sessionUser.first_name} ${sessionUser.last_name}`.trim()}
        viewerEmail={sessionUser.email}
      />
    </>
  );
}
