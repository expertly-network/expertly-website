'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui';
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
// link reopens it to change the choice. A slim full-width bar along the bottom edge (clear of the 56px
// desktop sidebar) so it doesn't sit over page content; text and buttons stack on phones. z-[95] keeps it above
// the profile's sticky CTA bar (z-30) and the floating "Ask GrowXQ" launcher (z-[90]) until answered.
// First-time visitors aren't greeted by it on arrival: it slides in once they scroll a little, or
// after a short wait for anyone who doesn't scroll (short pages, readers of the hero). Nothing is
// tracked before a choice either way, so the delay only affects when we ask.
// While it waits it is already rendered, just below the screen (hidden from assistive tech and
// unfocusable), and then slides up: an element that first paints later would count as the page's
// Largest Contentful Paint (Core Web Vitals) for a visitor who never scrolls — the 10s fallback.
export const CONSENT_SCROLL_THRESHOLD_PX = 200;
export const CONSENT_FALLBACK_DELAY_MS = 10_000;

export function ConsentBanner() {
  // Decided after mount from the cookie, so the server render and first client render match.
  // `asking`: rendered (off-screen until `open`); `open`: on screen.
  const [asking, setAsking] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const reopen = () => {
      setAsking(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
    // Asked only when there's no stored choice and no Global Privacy Control signal (= refusal).
    const shouldAsk = readConsent(document.cookie) === null && !hasGlobalPrivacyControl();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      if (window.scrollY >= CONSENT_SCROLL_THRESHOLD_PX) show();
    };
    const stopWaiting = () => {
      window.removeEventListener('scroll', onScroll);
      if (timer !== undefined) clearTimeout(timer);
    };
    function show() {
      stopWaiting();
      setOpen(true);
    }
    if (shouldAsk) {
      setAsking(true);
      if (window.scrollY >= CONSENT_SCROLL_THRESHOLD_PX) {
        show();
      } else {
        window.addEventListener('scroll', onScroll, { passive: true });
        timer = setTimeout(show, CONSENT_FALLBACK_DELAY_MS);
      }
    }
    return () => {
      stopWaiting();
      window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
    };
  }, []);

  if (!asking) return null;

  const choose = (choice: ConsentChoice) => {
    applyConsent(choice);
    setOpen(false);
    setAsking(false);
  };

  return (
    <section
      aria-label="Cookie consent"
      aria-hidden={!open}
      inert={!open}
      className={`fixed inset-x-0 bottom-0 z-[95] border-t border-line bg-bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_24px_rgba(0,0,0,0.08)] transition-transform duration-300 ease-out motion-reduce:transition-none min-[1024px]:left-14 ${
        open ? 'translate-y-0' : 'pointer-events-none translate-y-[calc(100%+32px)]'
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1520px] flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-6 sm:px-6">
        <p className="text-sm text-ink-2 sm:flex-1">
          We use analytics cookies to see how the site is used and make it better. No advertising. You can change this
          anytime.{' '}
          <Link href={COOKIE_POLICY_URL} className="text-ink underline underline-offset-2 hover:text-accent">
            Cookie Policy
          </Link>
        </p>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:w-[240px]">
          <Button variant="secondary" size="sm" onClick={() => choose('denied')}>
            Reject
          </Button>
          <Button variant="primary" size="sm" onClick={() => choose('granted')}>
            Accept
          </Button>
        </div>
      </div>
    </section>
  );
}
