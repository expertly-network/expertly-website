// Cookie consent for the analytics tags (Google Tag Manager + Microsoft Clarity). The Cookie Policy
// (lib/legal/cookie-policy.ts) promises consent before any non-essential cookie is set, so:
// - GTM loads on every page but in Google Consent Mode v2 with analytics_storage 'denied' until the
//   visitor accepts — Google then sends cookieless pings only, and sets no cookies.
// - Clarity (session recording) doesn't load at all until the visitor accepts.
// The choice is kept in one first-party cookie, read before any tag runs by the inline bootstrap
// script (lib/analytics/bootstrap.ts) and by the banner (components/analytics/ConsentBanner.tsx).

export const CONSENT_COOKIE = 'growxq_consent';

/** About six months, the re-ask interval regulators accept for analytics consent. */
export const CONSENT_MAX_AGE_SECONDS = 60 * 60 * 24 * 182;

/** Dispatched on window by the footer's "Cookie settings" link to reopen the banner. */
export const OPEN_COOKIE_SETTINGS_EVENT = 'growxq:open-cookie-settings';

/** Set on window by the bootstrap script, only where analytics is enabled (production). */
export const ANALYTICS_GLOBAL = '__growxqAnalytics';

export type ConsentChoice = 'granted' | 'denied';

export interface AnalyticsGlobal {
  /** Loads Clarity (once) and tells it consent was given. */
  loadClarity: () => void;
}

type GtagCommand = (command: 'consent', action: 'update', params: Record<string, 'granted' | 'denied'>) => void;
type ClarityCommand = (command: 'consent', granted?: boolean) => void;

interface AnalyticsWindow {
  [ANALYTICS_GLOBAL]?: AnalyticsGlobal;
  gtag?: GtagCommand;
  clarity?: ClarityCommand;
}

function analyticsWindow(): AnalyticsWindow {
  return window as unknown as AnalyticsWindow;
}

/** The stored choice in a `document.cookie` string, or null when the visitor hasn't chosen yet. */
export function readConsent(cookieHeader: string): ConsentChoice | null {
  const match = new RegExp(`(?:^|;\\s*)${CONSENT_COOKIE}=(granted|denied)(?:;|$)`).exec(cookieHeader);
  return match ? (match[1] as ConsentChoice) : null;
}

/**
 * True when the browser sends a Global Privacy Control signal. The Cookie Policy (section 5) commits
 * to honouring it: such a visitor is treated as having rejected analytics and isn't asked. Nothing
 * is stored, so turning the signal off brings the question back; the footer's Cookie settings link still lets them
 * opt in explicitly.
 */
export function hasGlobalPrivacyControl(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
  );
}

/** True when this page was served with analytics enabled (see bootstrap.ts). */
export function isAnalyticsEnabled(): boolean {
  return typeof window !== 'undefined' && !!analyticsWindow()[ANALYTICS_GLOBAL];
}

/** The `document.cookie` assignment that stores a choice. */
export function consentCookie(choice: ConsentChoice, secure: boolean): string {
  return `${CONSENT_COOKIE}=${choice}; Max-Age=${CONSENT_MAX_AGE_SECONDS}; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
}

// Google Analytics' own cookies: _ga, _ga_<id>, _gid. Consent Mode stops new writes after a
// withdrawal but leaves existing cookies behind, so they're expired here. GA sets them on the
// registrable domain (".growxq.com"), so every parent domain of the host is tried.
function expireGoogleAnalyticsCookies(): void {
  const names = document.cookie
    .split(';')
    .map((part) => part.split('=')[0]?.trim() ?? '')
    .filter((name) => name === '_gid' || name === '_ga' || name.startsWith('_ga_'));
  if (names.length === 0) return;
  const labels = window.location.hostname.split('.');
  const domains = [''];
  for (let i = 0; i < labels.length - 1; i++) domains.push(`; Domain=.${labels.slice(i).join('.')}`);
  for (const name of names) {
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; Path=/${domain}`;
  }
}

/** Stores the visitor's choice and applies it to the running tags straight away. */
export function applyConsent(choice: ConsentChoice): void {
  document.cookie = consentCookie(choice, window.location.protocol === 'https:');
  const w = analyticsWindow();
  w.gtag?.('consent', 'update', { analytics_storage: choice });
  if (choice === 'granted') {
    w[ANALYTICS_GLOBAL]?.loadClarity();
  } else {
    // Stops recording and erases Clarity's cookies, if it was running.
    w.clarity?.('consent', false);
    expireGoogleAnalyticsCookies();
  }
}
