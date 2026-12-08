import { ANALYTICS_GLOBAL, CONSENT_COOKIE } from './consent';

// Server-only: builds the one inline script that starts the analytics tags. The root layout renders
// it with the request's CSP nonce, before any tag can run, so the Consent Mode default is always
// in place first. The tags it inserts (gtm.js, Clarity) are trusted through CSP 'strict-dynamic';
// the nonce is also copied onto gtm.js, where GTM reads it for its own Custom HTML tags.

export interface AnalyticsIds {
  gtmId: string | null;
  clarityId: string | null;
}

const GTM_ID = /^GTM-[A-Z0-9]{4,12}$/;
const CLARITY_ID = /^[a-z0-9]{6,16}$/;

/**
 * Tag ids from runtime env (GTM_CONTAINER_ID, CLARITY_PROJECT_ID — set on the production frontend
 * only, so dev and local runs never report). A malformed id is treated as unset: ids are written
 * into an inline script, so only their documented shapes are accepted.
 */
export function analyticsIdsFromEnv(env: Record<string, string | undefined> = process.env): AnalyticsIds {
  const gtm = env.GTM_CONTAINER_ID?.trim().toUpperCase();
  const clarity = env.CLARITY_PROJECT_ID?.trim().toLowerCase();
  return {
    gtmId: gtm && GTM_ID.test(gtm) ? gtm : null,
    clarityId: clarity && CLARITY_ID.test(clarity) ? clarity : null,
  };
}

/** The inline script for these ids, or null when neither tag is configured. */
export function analyticsBootstrapScript({ gtmId, clarityId }: AnalyticsIds): string | null {
  if (!gtmId && !clarityId) return null;
  const lines = [
    '(function(w,d){',
    'var n=d.currentScript&&d.currentScript.nonce;',
    `var m=d.cookie.match(/(?:^|;\\s*)${CONSENT_COOKIE}=(granted|denied)(?:;|$)/);`,
    // A stored choice wins; with none, a Global Privacy Control signal counts as a refusal (the
    // Cookie Policy promises to honour it), and the banner doesn't ask (lib/analytics/consent.ts).
    "var granted=!!m&&m[1]==='granted';",
    'function add(src){var s=d.createElement("script");s.async=true;s.src=src;if(n)s.nonce=n;d.head.appendChild(s);}',
    // Google Consent Mode v2: everything denied by default; analytics follows the stored choice.
    // Advertising stays denied either way — GrowXQ runs no ads.
    'w.dataLayer=w.dataLayer||[];w.gtag=function(){w.dataLayer.push(arguments);};',
    "w.gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:granted?'granted':'denied',wait_for_update:500});",
    "w.gtag('set','ads_data_redaction',true);",
  ];
  if (gtmId) {
    // GTM's standard start event, which its "All Pages" trigger fires on.
    lines.push(
      "w.dataLayer.push({'gtm.start':new Date().getTime(),event:'gtm.js'});",
      `add('https://www.googletagmanager.com/gtm.js?id=${gtmId}');`
    );
  }
  // Clarity's standard loader, run only after consent (now, or later from the banner).
  lines.push(
    'var clarityLoaded=false;',
    'function loadClarity(){',
    clarityId
      ? `if(clarityLoaded)return;clarityLoaded=true;w.clarity=w.clarity||function(){(w.clarity.q=w.clarity.q||[]).push(arguments);};add('https://www.clarity.ms/tag/${clarityId}');w.clarity('consent');`
      : '',
    '}',
    `w.${ANALYTICS_GLOBAL}={loadClarity:loadClarity};`,
    'if(granted)loadClarity();',
    '})(window,document);'
  );
  return lines.join('');
}
