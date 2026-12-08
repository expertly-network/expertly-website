'use client';

import { useEffect, useState } from 'react';
import { OPEN_COOKIE_SETTINGS_EVENT, isAnalyticsEnabled } from '@/lib/analytics/consent';

// Reopens the consent banner. Renders nothing where analytics isn't enabled (dev, local), since
// there's no choice to change there; known only after mount, as the flag lives on window.
export function CookieSettingsLink({ className }: { className: string }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => setEnabled(isAnalyticsEnabled()), []);
  if (!enabled) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT))}
    >
      Cookie settings
    </button>
  );
}
