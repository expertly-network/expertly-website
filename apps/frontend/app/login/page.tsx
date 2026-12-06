import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session-claims';
import { safeReturnTo } from '@/lib/auth/return-to';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { InviteOnlyAuthCard } from '@/components/auth/InviteOnlyAuthCard';
import { isGrowXqLaunchMode, isSiteLaunched } from '@/lib/env';
import { FOUNDING_APPLICATION_PATH } from '@/lib/launch';

export default async function LoginPage(props: {
  searchParams: Promise<{ mode?: string; view?: string; returnTo?: string }>;
}) {
  const searchParams = await props.searchParams;
  const returnTo = safeReturnTo(searchParams.returnTo);
  const launchMode = isGrowXqLaunchMode();
  const profile = await getSessionUser();
  if (profile) {
    redirect(returnTo);
  }

  if (!launchMode && !isSiteLaunched()) {
    return (
      <AuthLayout>
        <InviteOnlyAuthCard returnTo={returnTo} emailSignIn={searchParams.mode === 'email'} />
      </AuthLayout>
    );
  }

  // `?view=signup` opens the sign-up side; everything else (including the retired `?mode=member`)
  // opens sign-in.
  const initialView = searchParams.view === 'signup' ? 'signup' : 'signin';

  return (
    <AuthLayout align="top">
      <AuthCard
        initialView={initialView}
        returnTo={returnTo}
        memberOnly={launchMode && returnTo === FOUNDING_APPLICATION_PATH}
      />
    </AuthLayout>
  );
}
