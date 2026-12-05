'use client';

import { useState } from 'react';
import { AuthTabs, type AuthMode } from '@/components/auth/AuthTabs';
import { SignInForm } from '@/components/auth/SignInForm';
import { SignUpForm } from '@/components/auth/SignUpForm';
import { SsoButton } from '@/components/auth/SsoButton';
import { MemberBenefitsPanel } from '@/components/auth/MemberBenefitsPanel';
import { ErrorBanner } from '@/components/auth/ErrorBanner';
import { Card } from '@/components/ui/Card';
import { signInWithLinkedIn } from '@/lib/auth/linkedin';
import { USER_AGREEMENT_URL, PRIVACY_POLICY_URL } from '@/lib/legal';

type AuthView = 'signin' | 'signup';

const COPY: Record<AuthMode, Record<AuthView, { title: string; sub: string }> & { foot: string }> = {
  user: {
    signin: {
      title: 'Welcome back.',
      sub: 'Sign in to search experts and book consultations.',
    },
    signup: {
      title: 'Become a user.',
      sub: 'Create a client account to search experts and book consultations.',
    },
    // Passive clickwrap — no checkbox, no separate confirmation step. Continuing (any path:
    // email or LinkedIn) is itself the acceptance; see the linked version of this text below.
    foot: "By continuing, you agree to GrowXQ's User & Member Policy.",
  },
  member: {
    signin: {
      title: 'Welcome, Member.',
      sub: 'Sign in or connect your LinkedIn account to access the verified network.',
    },
    signup: {
      title: 'Welcome, Member.',
      sub: 'Sign in or connect your LinkedIn account to access the verified network.',
    },
    foot: 'LinkedIn authentication is required to access member-only profile editing.',
  },
};

export function AuthCard({
  initialMode,
  returnTo,
  memberOnly = false,
}: {
  initialMode: AuthMode;
  returnTo: string;
  memberOnly?: boolean;
}) {
  const [selectedMode, setMode] = useState<AuthMode>(initialMode);
  const mode = memberOnly ? 'member' : selectedMode;
  const [authView, setAuthView] = useState<AuthView>('signin');
  const [linkedinPending, setLinkedinPending] = useState(false);
  const [linkedinError, setLinkedinError] = useState<string | null>(null);
  const [awaitingEmailConfirmation, setAwaitingEmailConfirmation] = useState(false);
  const copy = COPY[mode][authView];

  async function handleLinkedIn() {
    setLinkedinPending(true);
    setLinkedinError(null);
    // `mode` doubles as the OAuth intent: 'member' triggers the post-login
    // member-vs-not-yet-a-member check in app/auth/callback/route.ts.
    const { error } = await signInWithLinkedIn(returnTo, mode);
    if (error) {
      setLinkedinError(error);
      setLinkedinPending(false);
    }
    // On success, Supabase redirects the browser away — no further state to set.
  }

  return (
    <>
      {!memberOnly && (
        <AuthTabs
          mode={mode}
          onChange={(next) => {
            setMode(next);
            setAuthView('signin');
            setAwaitingEmailConfirmation(false);
          }}
        />
      )}

      <Card>
        <h1 className="text-heading text-ink">{copy.title}</h1>
        <p className="mb-7 mt-2.5 text-lede text-ink-3">{copy.sub}</p>

        {!(mode === 'user' && authView === 'signup' && awaitingEmailConfirmation) && (
          <div className="flex flex-col gap-2">
            <ErrorBanner message={linkedinError} />
            <SsoButton provider="linkedin" onClick={handleLinkedIn} disabled={linkedinPending} />
          </div>
        )}

        {mode === 'user' && (
          <>
            {!awaitingEmailConfirmation && (
              <div className="my-5 flex items-center gap-3 text-[11px] text-ink-3">
                <span className="h-px flex-1 bg-line" />
                or
                <span className="h-px flex-1 bg-line" />
              </div>
            )}
            {authView === 'signin' ? (
              <SignInForm
                returnTo={returnTo}
                onSwitchToSignUp={() => {
                  setAuthView('signup');
                  setAwaitingEmailConfirmation(false);
                }}
              />
            ) : (
              <SignUpForm
                returnTo={returnTo}
                onSwitchToSignIn={() => {
                  setAuthView('signin');
                  setAwaitingEmailConfirmation(false);
                }}
                onCheckEmailChange={setAwaitingEmailConfirmation}
              />
            )}
          </>
        )}

        {mode === 'member' && <MemberBenefitsPanel />}

        {mode === 'user' ? (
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
        ) : (
          <p className="mt-5 text-center text-[13px] text-ink-3">{COPY[mode].foot}</p>
        )}
      </Card>
    </>
  );
}
