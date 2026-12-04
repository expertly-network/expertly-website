import type { ReactNode } from 'react';
import { getSessionUser } from '@/lib/auth/session-claims';
import { getMyMemberProfileServer } from '@/lib/api/server';
import type { Profile } from '@/lib/auth/types';
import { AppShell } from '@/components/layout/AppShell';

// The sidebar's account row shows a member's profile photo. Only members have one, and a failed
// lookup just falls back to initials — it must never take the whole page down.
async function memberPhotoUrl(user: Profile | null): Promise<string | null> {
  if (user?.role !== 'member') return null;
  try {
    return (await getMyMemberProfileServer())?.photoUrl ?? null;
  } catch {
    return null;
  }
}

export default async function ShellLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  const photoUrl = await memberPhotoUrl(user);
  return (
    <AppShell user={user} photoUrl={photoUrl}>
      {children}
    </AppShell>
  );
}
