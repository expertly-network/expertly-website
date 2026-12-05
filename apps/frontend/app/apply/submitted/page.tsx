import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth/session-claims';
import { getMyApplicationServer } from '@/lib/api/server';
import { SubmittedView } from '@/components/apply/SubmittedView';
import { isGrowXqLaunchMode, isSiteLaunched } from '@/lib/env';
import { homePathFor } from '@/lib/auth/roles';

export default async function ApplicationSubmittedPage() {
  const profile = await getSessionUser();
  if (!profile) {
    redirect('/login?returnTo=/apply/submitted');
  }
  const launchMode = isGrowXqLaunchMode();
  const prelaunch = !launchMode && !isSiteLaunched();

  // Existing members may have been created without an application. Handle their role before
  // the missing-application redirect, otherwise /apply sends them straight back here.
  if (profile.role !== 'client') {
    if (profile.role === 'member' && prelaunch) {
      return <SubmittedView status="approved" firstName={profile.first_name || null} prelaunch />;
    }
    redirect(homePathFor(profile.role));
  }

  const application = await getMyApplicationServer();
  if (!application || application.status === 'draft') {
    redirect('/apply');
  }

  return (
    <SubmittedView
      status={application.status}
      reviewComments={application.reviewComments}
      firstName={application.firstName}
      prelaunch={prelaunch}
      launchMode={launchMode}
    />
  );
}
