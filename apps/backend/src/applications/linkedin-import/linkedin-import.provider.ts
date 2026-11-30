import type { LinkedInImportResponse } from '@shared/membership-application';

// What a provider hands the service: the client-facing profile, plus the LinkedIn photo URLs to
// try storing, best first (800px, then smaller sizes as fallbacks). The service stores the photo
// itself and never returns `photoCandidates` to the client.
export interface LinkedInImportResult {
  profile: LinkedInImportResponse;
  photoCandidates: string[];
}

// Abstraction over the LinkedIn import backend, so implementations can be swapped without
// touching callers.
export abstract class LinkedInImportProvider {
  abstract importProfile(linkedinUrl: string): Promise<LinkedInImportResult>;
}
