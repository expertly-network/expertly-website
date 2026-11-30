import { BadGatewayException, Injectable, Logger, RequestTimeoutException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EducationInput, LinkedInImportResponse, WorkExperienceInput } from '@shared/membership-application';
import { LinkedInImportProvider, type LinkedInImportResult } from './linkedin-import.provider';
import { EDUCATIONS_MAX, WORK_EXPERIENCES_MAX } from '../dto/update-application.dto';

const REQUEST_TIMEOUT_MS = 100_000;
// Matches WorkExperienceDto's @MaxLength(2000) on description.
const DESCRIPTION_MAX_CHARS = 2000;
// Matches UpdateApplicationDto's @MaxLength(2000) on bio — kept in sync manually since this
// provider has no compile-time link to that DTO.
const BIO_MAX_CHARS = 2000;

// Only engaged if a scraped bio still exceeds BIO_MAX_CHARS — truncates at the last word
// boundary rather than mid-word, and says so, instead of silently cutting mid-sentence.
function truncateBio(bio: string): string {
  if (bio.length <= BIO_MAX_CHARS) return bio;
  const suffix = '… (truncated)';
  const limit = BIO_MAX_CHARS - suffix.length;
  const cut = bio.slice(0, limit);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > 0 ? cut.slice(0, lastSpace) : cut}${suffix}`;
}

// Converts a 3-letter month abbreviation to its 1-12 number.
const MONTH_NUM: Record<string, number> = {
  Jan: 1,
  Feb: 2,
  Mar: 3,
  Apr: 4,
  May: 5,
  Jun: 6,
  Jul: 7,
  Aug: 8,
  Sep: 9,
  Oct: 10,
  Nov: 11,
  Dec: 12,
};

interface RawDate {
  month?: string;
  year?: number;
  text?: string;
}

interface RawExperience {
  position?: string;
  companyName?: string;
  location?: string | null;
  description?: string | null;
  startDate?: RawDate;
  endDate?: RawDate;
}

interface RawEducation {
  schoolName?: string;
  degree?: string | null;
  fieldOfStudy?: string;
  startDate?: { year?: number };
  endDate?: { year?: number };
}

interface RawLinkedInProfile {
  firstName?: string;
  lastName?: string;
  about?: string;
  location?: { parsed?: { city?: string; state?: string; country?: string } };
  experience?: RawExperience[];
  education?: RawEducation[];
  // The scraper's full-size profile photo (800x800) — far sharper than the 100x100 `picture`
  // claim on the LinkedIn OAuth identity, which is what made imported avatars look blurred.
  photo?: string | null;
  profilePicture?: { url?: string; sizes?: { url?: string; width?: number }[] } | null;
}

// Smallest size worth storing as a fallback — anything below is no better than the OAuth picture.
const MIN_FALLBACK_PHOTO_WIDTH = 200;

// Only LinkedIn's media CDN over https is ever fetched (server-side, so the host is pinned).
function isLinkedInMediaUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'media.licdn.com';
  } catch {
    return false;
  }
}

// Every usable photo URL, best first: the full-size photo (800x800), then the scrape's smaller
// sizes largest-first down to 200px, so one failed fetch of the 800px file still yields a sharp
// photo rather than leaving the 100x100 OAuth picture in place.
export function linkedInPhotoCandidates(raw: RawLinkedInProfile): string[] {
  const sizes = [...(raw.profilePicture?.sizes ?? [])]
    .filter((s) => (s.width ?? 0) >= MIN_FALLBACK_PHOTO_WIDTH)
    .sort((a, b) => (b.width ?? 0) - (a.width ?? 0))
    .map((s) => s.url);
  const urls = [raw.photo, raw.profilePicture?.url, ...sizes].filter(
    (u): u is string => typeof u === 'string' && isLinkedInMediaUrl(u)
  );
  return [...new Set(urls)];
}

// Drops entries missing a required field (title, company, or startYear), then caps — capping
// after filtering, so one unusable entry doesn't cost a real role. Every position is kept,
// including several sub-roles at one company (LinkedIn's grouped "experienceGroupId" entries);
// they come through as separate rows that may overlap in time, which the API allows.
function mapExperience(raw: RawExperience[] | undefined): WorkExperienceInput[] {
  return (raw ?? [])
    .map((e): WorkExperienceInput | null => {
      const startYear = e.startDate?.year;
      if (!e.position || !e.companyName || !startYear) return null;
      return {
        title: e.position,
        company: e.companyName,
        city: e.location?.split(',')[0]?.trim() || undefined,
        startMonth: e.startDate?.month ? MONTH_NUM[e.startDate.month] : undefined,
        startYear,
        endMonth: e.endDate?.month ? MONTH_NUM[e.endDate.month] : undefined,
        endYear: e.endDate?.text === 'Present' ? undefined : e.endDate?.year,
        isCurrent: e.endDate?.text === 'Present',
        description: e.description?.trim() ? e.description.trim().slice(0, DESCRIPTION_MAX_CHARS) : undefined,
      };
    })
    .filter((e): e is WorkExperienceInput => e !== null)
    .slice(0, WORK_EXPERIENCES_MAX);
}

// Drops entries missing an institution; a missing degree defaults to 'Not specified'.
function mapEducation(raw: RawEducation[] | undefined): EducationInput[] {
  return (raw ?? [])
    .map((e): EducationInput | null => {
      if (!e.schoolName) return null;
      return {
        institution: e.schoolName,
        degree: e.degree || 'Not specified',
        fieldOfStudy: e.fieldOfStudy || undefined,
        startYear: e.startDate?.year,
        endYear: e.endDate?.year,
      };
    })
    .filter((e): e is EducationInput => e !== null)
    .slice(0, EDUCATIONS_MAX);
}

function isAbort(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

// Every non-timeout failure (unconfigured, unreachable, non-2xx, bad body) is one client-facing
// code; the specific cause is logged.
function importFailed(): BadGatewayException {
  return new BadGatewayException({ code: 'LINKEDIN_IMPORT_FAILED', message: 'LinkedIn import failed.' });
}

@Injectable()
export class N8nLinkedInImportProvider implements LinkedInImportProvider {
  private readonly logger = new Logger(N8nLinkedInImportProvider.name);

  async importProfile(linkedinUrl: string): Promise<LinkedInImportResult> {
    const webhookUrl = process.env.LINKEDIN_IMPORT_WEBHOOK_URL;
    if (!webhookUrl) {
      this.logger.error('LinkedIn import refused: LINKEDIN_IMPORT_WEBHOOK_URL is not set');
      throw importFailed();
    }

    const raw = await this.fetchProfile(webhookUrl, linkedinUrl);
    return this.toResponse(raw);
  }

  // One timeout covers the whole exchange, body included: n8n can send headers and then stall
  // while streaming the scrape result.
  private async fetchProfile(webhookUrl: string, linkedinUrl: string): Promise<RawLinkedInProfile | undefined> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      let res: Response;
      try {
        res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chatInput: linkedinUrl, sessionId: randomUUID() }),
          signal: controller.signal,
        });
      } catch (err) {
        if (isAbort(err)) throw this.timedOut(linkedinUrl);
        this.logger.error(
          `Failed to reach LinkedIn import service: ${err instanceof Error ? err.message : String(err)}`
        );
        throw importFailed();
      }

      if (!res.ok) {
        this.logger.error(`LinkedIn import service returned ${res.status} ${res.statusText}`);
        throw importFailed();
      }

      let data: unknown;
      try {
        data = await res.json();
      } catch (err) {
        if (isAbort(err)) throw this.timedOut(linkedinUrl);
        this.logger.error('LinkedIn import service returned an invalid response body.');
        throw importFailed();
      }

      // Response may be a bare object or a single-element array.
      return (Array.isArray(data) ? data[0] : data) as RawLinkedInProfile | undefined;
    } finally {
      clearTimeout(timeout);
    }
  }

  private timedOut(linkedinUrl: string): RequestTimeoutException {
    this.logger.error(`LinkedIn import timed out for ${linkedinUrl}`);
    return new RequestTimeoutException({ code: 'LINKEDIN_IMPORT_TIMEOUT', message: 'LinkedIn import timed out.' });
  }

  private toResponse(raw: RawLinkedInProfile | undefined): LinkedInImportResult {
    if (!raw) return { profile: {}, photoCandidates: [] };
    const photoCandidates = linkedInPhotoCandidates(raw);
    const profile: LinkedInImportResponse = {
      firstName: raw.firstName || undefined,
      lastName: raw.lastName || undefined,
      bio: raw.about ? truncateBio(raw.about) : undefined,
      country: raw.location?.parsed?.country || undefined,
      state: raw.location?.parsed?.state || undefined,
      city: raw.location?.parsed?.city || undefined,
      workExperiences: mapExperience(raw.experience),
      educations: mapEducation(raw.education),
      photoUrl: photoCandidates[0],
    };
    return { profile, photoCandidates };
  }
}
