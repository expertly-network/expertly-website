'use client';

import { useState } from 'react';
import { AuthTabs, type AuthView } from '@/components/auth/AuthTabs';
import { SignInForm } from '@/components/auth/SignInForm';
import { SignUpForm } from '@/components/auth/SignUpForm';
import { SsoButton } from '@/components/auth/SsoButton';
import { ErrorBanner } from '@/components/auth/ErrorBanner';
import { Card } from '@/components/ui/Card';
import { signInWithLinkedIn } from '@/lib/auth/linkedin';
import { USER_AGREEMENT_URL, PRIVACY_POLICY_URL } from '@/lib/legal';

const COPY: Record<AuthView, { title: string; sub: string }> = {
  signin: {
    title: 'Welcome back.',
    sub: 'Sign in to your GrowXQ account.',
  },
  signup: {
    title: 'Create your account.',
    sub: 'Join GrowXQ to find experts, book consultations, or apply for membership.',
  },
};

// The launch-mode founding invitation (returnTo = FOUNDING_APPLICATION_PATH) keeps its own card:
// LinkedIn only, no switch, sent with intent=member so the callback returns the applicant to the
// invitation application with the coupon intact.
const FOUNDING_COPY = {
  title: 'Welcome, Member.',
  sub: 'Sign in or connect your LinkedIn account to access the verified network.',
};

// One page for every role, switched between Sign in and Sign up by the pill above the card:
// clients, members and applicants all sign in the same way, and what they see afterwards comes
// from the role on their session (app_role), not from a tab they picked. Sign-in shows LinkedIn and
// email side by side (LinkedIn-only members have no password, email users need theirs). Sign-up
// leads with LinkedIn and keeps the email form one deliberate click away.
export function AuthCard({
  initialView,
  returnTo,
  memberOnly = false,
}: {
  initialView: AuthView;
  returnTo: string;
  memberOnly?: boolean;
}) {
  const [view, setView] = useState<AuthView>(initialView);
  const [emailSignUpOpen, setEmailSignUpOpen] = useState(false);
  const [linkedinPending, setLinkedinPending] = useState(false);
  const [linkedinError, setLinkedinError] = useState<string | null>(null);
  const [awaitingEmailConfirmation, setAwaitingEmailConfirmation] = useState(false);
  const copy = memberOnly ? FOUNDING_COPY : COPY[view];

  function switchView(next: AuthView) {
    setView(next);
    setEmailSignUpOpen(false);
    setAwaitingEmailConfirmation(false);
  }

  async function handleLinkedIn() {
    setLinkedinPending(true);
    setLinkedinError(null);
    const { error } = await signInWithLinkedIn(returnTo, memberOnly ? 'member' : undefined);
    if (error) {
      setLinkedinError(error);
      setLinkedinPending(false);
    }
    // On success, Supabase redirects the browser away — no further state to set.
  }

  return (
    // Fills the column: the switch stays pinned at the top while the card is centred in the space
    // below it ("safe" centre, so a tall sign-up form falls back to flowing downwards).
    <div className="flex flex-1 flex-col">
      {!memberOnly && <AuthTabs view={view} onChange={switchView} />}

      <div className="flex flex-1 flex-col [justify-content:safe_center]">
        <Card>
          <h1 className="text-heading text-ink">{copy.title}</h1>
          <p className="mb-7 mt-2.5 text-lede text-ink-3">{copy.sub}</p>

          {!awaitingEmailConfirmation && (
            <div className="flex flex-col gap-2">
              <ErrorBanner message={linkedinError} />
              <SsoButton provider="linkedin" onClick={handleLinkedIn} disabled={linkedinPending} />
            </div>
          )}

          {memberOnly ? null : view === 'signin' ? (
            <>
              <div className="my-5 flex items-center gap-3 text-[11px] text-ink-3">
                <span className="h-px flex-1 bg-line" />
                or
                <span className="h-px flex-1 bg-line" />
              </div>
              <SignInForm returnTo={returnTo} />
            </>
          ) : (
            <>
              {!awaitingEmailConfirmation && (
                <p className="mt-5 text-center text-[13px] text-ink-3">
                  Prefer not to use LinkedIn?{' '}
                  <button
                    type="button"
                    aria-expanded={emailSignUpOpen}
                    aria-controls="email-signup"
                    onClick={() => setEmailSignUpOpen((open) => !open)}
                    className="inline-flex min-h-11 items-center font-medium text-accent hover:underline sm:min-h-0"
                  >
                    Sign up with email
                  </button>
                </p>
              )}

              {/* Stays mounted once opened, so a failed submit or the "check your email" state never
                collapses the form out from under the person filling it in. */}
              {emailSignUpOpen && (
                <div id="email-signup" className="mt-5">
                  <SignUpForm returnTo={returnTo} onCheckEmailChange={setAwaitingEmailConfirmation} />
                </div>
              )}
            </>
          )}

          {/* Passive clickwrap — no checkbox, no separate confirmation step. Continuing (any path:
          email or LinkedIn) is itself the acceptance. */}
          <p className="mt-5 text-center text-[13px] text-ink-3">
            By continuing, you agree to GrowXQ&apos;s{' '}
            <a
              href={USER_AGREEMENT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-ink-2"
            >
              User &amp; Member Policy
            </a>{' '}
            and{' '}
            <a
              href={PRIVACY_POLICY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-ink-2"
            >
              Privacy Policy
            </a>
            .
          </p>
        </Card>
      </div>
    </div>
  );
}
