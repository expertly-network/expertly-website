import { COOKIE_POLICY } from './cookie-policy';
import { LINKEDIN_IMPORT_CONSENT } from './linkedin-import-consent';
import { PRIVACY_POLICY } from './privacy-policy';
import type { LegalDoc } from './types';
import { USER_AGREEMENT } from './user-agreement';

export type { LegalBlock, LegalDoc, LegalListItem, LegalSection, LegalSubsection } from './types';

// The legal documents, served as pages at app/(shell)/legal/[doc]. They used to be PDFs in a
// private Storage bucket behind /consent/<slug>; those URLs (and the old /legal/* placeholders)
// redirect here from next.config.js. Link to them only through these constants.
//
// Changing a document's wording is a new version of what applicants agree to: also add a row with
// the new version_id to consent_policies (see docs/database-erd.md), so new consents record it.
export const LEGAL_DOCS: readonly LegalDoc[] = [USER_AGREEMENT, PRIVACY_POLICY, COOKIE_POLICY, LINKEDIN_IMPORT_CONSENT];

export const legalPath = (slug: string) => `/legal/${slug}`;

export const USER_AGREEMENT_URL = legalPath(USER_AGREEMENT.slug);
export const PRIVACY_POLICY_URL = legalPath(PRIVACY_POLICY.slug);
export const COOKIE_POLICY_URL = legalPath(COOKIE_POLICY.slug);
export const LINKEDIN_IMPORT_CONSENT_URL = legalPath(LINKEDIN_IMPORT_CONSENT.slug);

export function findLegalDoc(slug: string): LegalDoc | undefined {
  return LEGAL_DOCS.find((doc) => doc.slug === slug);
}
