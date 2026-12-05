import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session-claims';
import { getCategoriesServer, getMyApplicationServer } from '@/lib/api/server';
import { ApplicationWizard } from '@/components/apply/ApplicationWizard';
import { homePathFor } from '@/lib/auth/roles';
import { isGrowXqLaunchMode, isSiteLaunched } from '@/lib/env';
import { COUPON_COOKIE, FOUNDING_APPLICATION_PATH, FOUNDING_COUPON_CODE, cleanCouponCode } from '@/lib/launch';
import { loginHref } from '@/lib/auth/return-to';

export default async function ApplyPage(props: { searchParams: Promise<{ coupon?: string | string[] }> }) {
  const launchMode = isGrowXqLaunchMode();
  const { coupon } = await props.searchParams;
  const foundingInvite = launchMode && typeof coupon === 'string' && cleanCouponCode(coupon) === FOUNDING_COUPON_CODE;
  const profile = await getSessionUser();
  if (!profile) {
    redirect(loginHref(foundingInvite ? FOUNDING_APPLICATION_PATH : '/apply'));
  }
  if (profile.role !== 'client') {
    // Before launch a member has nowhere else to go (every member page is closed) — their status
    // page tells them they're in.
    redirect(
      profile.role === 'member' && !launchMode && !isSiteLaunched() ? '/apply/submitted' : homePathFor(profile.role)
    );
  }

  // Fetched here, once, and handed to the wizard — a failure throws to app/apply/error.tsx rather
  // than leaving the wizard on an empty form (or with no services to pick in step 4).
  const [existing, categories] = await Promise.all([getMyApplicationServer(), getCategoriesServer()]);

  // An in-progress or decided application has its own status page (the backend refuses to save over
  // it: APPLICATION_LOCKED). A rejected one isn't reused — the applicant starts a fresh application,
  // as the status page tells them they can.
  if (
    existing &&
    (existing.status === 'submitted' || existing.status === 'under_review' || existing.status === 'approved')
  ) {
    redirect('/apply/submitted');
  }
  const editable = existing?.status === 'draft' || existing?.status === 'sent_back' ? existing : null;
  // Legacy deployments offer the cookie's code, or the pre-launch default. In launch mode only
  // the explicit invitation URL prefills a fresh application.
  const suggestedCoupon = launchMode
    ? null
    : (cleanCouponCode((await cookies()).get(COUPON_COOKIE)?.value) ??
      (isSiteLaunched() ? null : FOUNDING_COUPON_CODE));

  return (
    <main className="relative min-h-screen">
      <ApplicationWizard
        initialApplication={editable}
        accountEmail={profile.email}
        categories={categories}
        suggestedCoupon={suggestedCoupon}
        launchMode={launchMode}
        foundingInvite={foundingInvite}
        referencesRequired={!launchMode && isSiteLaunched()}
      />
    </main>
  );
}
