'use client';

import Link from 'next/link';
import { useEffect, useState, type MouseEvent } from 'react';
import { OPEN_COOKIE_SETTINGS_EVENT, isAnalyticsEnabled } from '@/lib/analytics/consent';
import { COOKIE_POLICY_URL } from '@/lib/legal';

// The footer's single cookie link, "Cookie settings". It's a real link to the Cookie Policy (so it works before
// hydration, without JS, and where analytics is off: dev, local). Where analytics is on, a click
// opens the consent bar instead, which shows the choice and links to the policy itself.
// Known only after mount, as the analytics flag lives on window.
export function CookieSettingsLink({ className }: { className: string }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => setEnabled(isAnalyticsEnabled()), []);

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!enabled) return;
    event.preventDefault();
    window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
  };

  return (
    <Link href={COOKIE_POLICY_URL} className={className} onClick={onClick}>
      Cookie settings
    </Link>
  );
}
