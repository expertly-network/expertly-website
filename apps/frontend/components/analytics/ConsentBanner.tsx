'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Card } from '@/components/ui';
import {
  OPEN_COOKIE_SETTINGS_EVENT,
  applyConsent,
  hasGlobalPrivacyControl,
  readConsent,
  type ConsentChoice,
} from '@/lib/analytics/consent';
import { COOKIE_POLICY_URL } from '@/lib/legal';

// The analytics consent prompt, mounted by the root layout only where analytics is enabled. It isn't
// a modal: the page stays usable behind it, nothing is tracked with cookies until Accept, and Reject
// is exactly as prominent as Accept (what EU/UK regulators require). The footer's "Cookie settings"
// link reopens it to change the choice. Phones: a card pinned to the bottom edge; wider screens: a
// 400px card in the bottom-left corner, clear of the 56px desktop sidebar. z-[95] keeps it above
// the profile's sticky CTA bar (z-30) and the floating "Ask GrowXQ" launcher (z-[90]) until answered.
export function ConsentBanner() {
  // Decided after mount from the cookie, so the server render and first client render match.
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // Asked only when there's no stored choice and no Global Privacy Control signal (= refusal).
    if (readConsent(document.cookie) === null && !hasGlobalPrivacyControl()) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
  }, []);

  if (!open) return null;

  const choose = (choice: ConsentChoice) => {
    applyConsent(choice);
    setOpen(false);
  };

  return (
    <section
      aria-label="Cookie consent"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[95] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-full sm:max-w-[400px] min-[1024px]:left-20"
    >
      <Card padding="sm" className="shadow-panel">
        <h2 className="text-sm font-semibold text-ink">Cookies on GrowXQ</h2>
        <p className="mt-1.5 text-sm text-ink-2">
          We use analytics cookies to see how the site is used and make it better. No advertising. You can change this
          anytime from Cookie settings in the footer.{' '}
          <Link href={COOKIE_POLICY_URL} className="text-ink underline underline-offset-2 hover:text-accent">
            Cookie Policy
          </Link>
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={() => choose('denied')}>
            Reject
          </Button>
          <Button variant="primary" size="sm" onClick={() => choose('granted')}>
            Accept
          </Button>
        </div>
      </Card>
    </section>
  );
}
