import { EmailService } from '../email/email.service';
import { validRatesCents } from '@shared/consultation-rates';
import { withUniqueSlugRetry } from '../common/slugify';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/types/auth.types';
import type {
  AdminApplicationListItemDto,
  ApplicationDocumentDto,
  ApplicationDto,
  ApplicationStatus,
  BillingPeriod,
  CouponPreviewResponse,
  LinkedInImportResponse,
  MembershipTier,
  ServicePreference,
} from '@shared/membership-application';
import { randomUUID } from 'node:crypto';
import { sniffFileType } from '../common/sniff-file-type';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { ReviewApplicationDto } from './dto/review-application.dto';
import { applyProfileOverrides, resolveMemberTier } from './profile-overrides';
import { CouponPreviewDto } from './dto/coupon-preview.dto';
import { computeTier, MEMBERSHIP_PRICE_CENTS } from './constants/pricing';
import { applyCoupon, FOUNDING_COUPON_CODE } from './constants/coupons';
import { incompleteEntryFields } from './application-completeness';
import { env } from '../config/env';
import { ConsentPoliciesService } from '../consent-policies/consent-policies.service';
import { deriveRegion } from './constants/country-region';
import { findLocationMismatch } from './location-check';
import { assertValidWorkHistory, sortWorkHistoryNewestFirst } from '../common/work-history';
import { isHttpUrl } from '../common/http-url';
import { LinkedInImportProvider } from './linkedin-import/linkedin-import.provider';
import {
  ApplicationsRepository,
  type ApplicationDocumentRow,
  type ApplicationRow,
  type MemberProfileInsert,
  type ServiceDetail,
} from './applications.repository';

type UploadKind = 'photo' | 'document';

function reviewCommentsForEmail(comment: string): string {
  const limit = 2000; // Resend's limit for each template variable.
  const continuation = '… Sign in to read the full comment.';
  const escaped: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\n': '<br />' };
  const parts: string[] = [];
  let length = 0;
  for (const char of comment.replace(/\r\n?/g, '\n')) {
    const part = escaped[char] ?? char;
    if (length + part.length > limit) {
      // Remove whole characters, HTML entities, or line breaks to make room for the notice.
      while (length + continuation.length > limit) length -= parts.pop()!.length;
      return parts.join('').trimEnd() + continuation;
    }
    parts.push(part);
    length += part.length;
  }
  return parts.join('');
}

const ALLOWED_MIME: Record<UploadKind, string[]> = {
  photo: ['image/jpeg', 'image/png'],
  document: ['image/jpeg', 'image/png', 'application/pdf'],
};
const LINKEDIN_PHOTO_TIMEOUT_MS = 15_000;
// Each LinkedIn photo URL is tried this many times before moving to the next (smaller) size.
const LINKEDIN_PHOTO_ATTEMPTS = 2;
// Vetting documents one application may hold (each up to MAX_BYTES.document).
const MAX_APPLICATION_DOCUMENTS = 10;

// Reads a response body, aborting once it exceeds `maxBytes` (the server may not declare a size).
async function readCapped(response: Response, maxBytes: number): Promise<Buffer> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = response.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error('photo too large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

// How long a signed vetting-document link stays valid.
const DOCUMENT_URL_TTL_SECONDS = 15 * 60;
const MAX_BYTES: Record<UploadKind, number> = {
  photo: 5 * 1024 * 1024,
  document: 15 * 1024 * 1024,
};

// Columns a draft's save-on-advance write is allowed to touch, mapped to their DTO key.
const WRITABLE_COLUMNS: Partial<Record<keyof ApplicationRow, keyof UpdateApplicationDto>> = {
  first_name: 'firstName',
  last_name: 'lastName',
  contact_email: 'contactEmail',
  work_email: 'workEmail',
  phone_country_code: 'phoneCountryCode',
  phone: 'phone',
  // region is deliberately absent: it's derived server-side from country (see saveOrSubmit),
  // never taken directly from client input.
  country: 'country',
  state: 'state',
  city: 'city',
  linkedin_url: 'linkedinUrl',
  bio: 'bio',
  years_of_experience: 'yearsOfExperience',
  work_experiences: 'workExperiences',
  educations: 'educations',
  peer_references: 'peerReferences',
  service_preferences: 'servicePreferences',
  rate_min_cents: 'rateMinCents',
  rate_max_cents: 'rateMaxCents',
  billing_period: 'billingPeriod',
  coupon_code: 'couponCode',
  linkedin_import_consent: 'linkedinImportConsent',
  terms_version_agreed: 'termsVersionAgreed',
  privacy_version_agreed: 'privacyVersionAgreed',
  current_step: 'currentStep',
};

const REQUIRED_TO_SUBMIT: [keyof ApplicationRow, string][] = [
  ['first_name', 'firstName'],
  ['last_name', 'lastName'],
  ['contact_email', 'contactEmail'],
  ['work_email', 'workEmail'],
  ['country', 'country'],
  ['linkedin_url', 'linkedinUrl'],
  ['bio', 'bio'],
  ['years_of_experience', 'yearsOfExperience'],
  ['rate_min_cents', 'rateMinCents'],
  ['rate_max_cents', 'rateMaxCents'],
  ['billing_period', 'billingPeriod'],
];

// A partial membership_applications row being assembled from a request, before it's written.
type ApplicationPatch = Partial<ApplicationRow>;

@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);

  constructor(
    private readonly applicationsRepository: ApplicationsRepository,
    private readonly linkedInImportProvider: LinkedInImportProvider,
    private readonly consentPoliciesService: ConsentPoliciesService,
    private readonly emailService: EmailService
  ) {}

  async saveOrSubmit(user: AuthenticatedUser, dto: UpdateApplicationDto): Promise<ApplicationDto> {
    // This endpoint is for client accounts specifically, not client-or-higher.
    if (user.role !== 'client') {
      throw new ForbiddenException({
        code: 'APPLICATION_CLIENTS_ONLY',
        message: 'Only client accounts can manage a membership application.',
      });
    }

    const latest = await this.applicationsRepository.findLatestByApplicant(user.id);

    if (latest && ['submitted', 'under_review', 'approved'].includes(latest.status)) {
      throw new ConflictException({
        code: 'APPLICATION_LOCKED',
        message: 'You already have an application in progress or decided.',
      });
    }

    // A rejected application isn't reused — a new application starts a fresh row.
    const existing = latest && (latest.status === 'draft' || latest.status === 'sent_back') ? latest : null;
    const returnedVersion = existing?.status === 'sent_back' ? existing.updated_at : undefined;

    const patch: ApplicationPatch = {};
    // Column names come from WRITABLE_COLUMNS, values from the validated DTO field it maps to.
    for (const [column, key] of Object.entries(WRITABLE_COLUMNS) as [
      keyof ApplicationRow,
      keyof UpdateApplicationDto,
    ][]) {
      const value = dto[key];
      if (value !== undefined) (patch as Record<string, unknown>)[column] = value;
    }

    // linkedin_import_consent holds the exact consent_policies version_id that was active the
    // moment the applicant ticked it (null when unticked/declined) — resolved server-side here,
    // on every save that touches this field (step 1, not only final submission), never trusted
    // as a version string from the client.
    if (dto.linkedinImportConsent !== undefined) {
      patch.linkedin_import_consent = dto.linkedinImportConsent
        ? ((await this.consentPoliciesService.getActiveVersionIds(['import-consent-policy']))[
            'import-consent-policy'
          ] ?? null)
        : null;
    }

    // Work history is validated (no end-before-start; overlapping roles are allowed) and stored
    // newest-first regardless of the order the client sent it in.
    // @IsUrl() alone also admits ftp:// and other schemes; these links end up as <a href> on the
    // admin review screen and (companyUrl → firm_website) the public profile, so only http(s).
    if (dto.linkedinUrl && !isHttpUrl(dto.linkedinUrl)) {
      throw new BadRequestException({ code: 'URL_INVALID', message: 'linkedinUrl must be an http(s) web address.' });
    }
    if (dto.workExperiences?.some((w) => w.companyUrl && !isHttpUrl(w.companyUrl))) {
      throw new BadRequestException({
        code: 'URL_INVALID',
        message: 'workExperiences[].companyUrl must be an http(s) web address.',
      });
    }

    if (dto.workExperiences !== undefined) {
      assertValidWorkHistory(dto.workExperiences);
      patch.work_experiences = sortWorkHistoryNewestFirst(dto.workExperiences);
    }

    // Re-derive region from whatever country the row ends up with — on every write, not only when
    // this write touches country. A draft saved before 2026-11-14 with a then-unmapped country
    // (Mexico, Sri Lanka, …) holds region = null and the wizard offers no way to re-pick the same
    // country; deriving from the merged country heals such a row on the applicant's next save or
    // submit, with no data backfill.
    const country = patch.country !== undefined ? patch.country : existing?.country;
    patch.region = deriveRegion(country);

    const launchMode = dto.status === 'submitted' && env().GROWXQ_LAUNCH_MODE === 'true';
    if (launchMode) {
      patch.billing_period = 'annual';
    }
    const merged: ApplicationPatch = { ...(existing ?? { status: 'draft' }), ...patch };

    if (!validRatesCents(merged.rate_min_cents, merged.rate_max_cents)) {
      throw new BadRequestException({
        code: 'RATE_RANGE_INVALID',
        message: 'Rates must be whole dollars from $10 to $5,000/hour, with the maximum above the minimum.',
      });
    }

    // Validates serviceIds only when this call touches service_preferences.
    let serviceDetails = new Map<string, ServiceDetail>();
    if (dto.servicePreferences !== undefined) {
      serviceDetails = await this.assertActiveAndResolveServices(dto.servicePreferences);
    }

    if (dto.status === 'submitted') {
      // background_check_consent is no longer a WRITABLE_COLUMNS field (its stored value is a
      // resolved consent_policies version, never the client's raw boolean) — the "did they tick
      // it" signal for validation comes directly from the DTO, not from the row.
      this.assertComplete(merged, dto.backgroundCheckConsent === true);
      // Connecting LinkedIn is optional (2026-12-05, docs/auth.md Part 1b): applicants who signed
      // up with email can submit. Reviewers see whether it's connected via getForReview().

      // assertComplete() above guarantees both are set (REQUIRED_TO_SUBMIT).
      const selectedTier = computeTier(merged.years_of_experience as number);
      const listPriceCents = MEMBERSHIP_PRICE_CENTS[merged.billing_period as BillingPeriod];
      const couponCode = merged.coupon_code?.trim().toUpperCase();
      if (launchMode && !couponCode) {
        throw new BadRequestException({
          code: 'COUPON_REQUIRED',
          message: 'Enter a launch coupon code before submitting your application.',
        });
      }
      const couponResult = applyCoupon(couponCode, listPriceCents);
      if (!couponResult.valid || (launchMode && couponCode !== FOUNDING_COUPON_CODE))
        throw new BadRequestException({
          code: 'COUPON_INVALID',
          message: 'Invalid or expired coupon code.',
        });

      const discountAmountCents = couponResult.discountAmountCents;
      const amountDueCents = Math.max(0, listPriceCents - discountAmountCents);

      patch.status = 'submitted';
      patch.selected_tier = selectedTier;
      patch.list_price_cents = listPriceCents;
      patch.discount_amount_cents = discountAmountCents;
      patch.amount_due_cents = amountDueCents;
      patch.payment_status = amountDueCents === 0 ? 'waived' : 'pending';
      if (launchMode) patch.coupon_code = couponCode;

      // assertComplete() above only confirmed the applicant ticked these boxes (using whatever
      // boolean/placeholder the client sent, via merged) — the actual values stored are always
      // resolved fresh from consent_policies here, overwriting patch, never taken from the
      // client. One batched lookup for all three, rather than a separate round-trip each. The
      // background-check checkbox's real consent IS the Cookie Policy (it has no document of
      // its own — see ReviewSubmitStep.tsx's checkbox text) — that's what
      // background_check_consent's version refers to once this overwrite runs.
      const activeVersions = await this.consentPoliciesService.getActiveVersionIds([
        'user-agreement',
        'privacy-policy',
        'cookie-policy',
      ]);
      patch.terms_version_agreed = activeVersions['user-agreement'] ?? null;
      patch.privacy_version_agreed = activeVersions['privacy-policy'] ?? null;
      patch.background_check_consent = dto.backgroundCheckConsent ? (activeVersions['cookie-policy'] ?? null) : null;
    }

    const saved = existing
      ? await this.applicationsRepository.updateById(existing.id, patch, returnedVersion)
      : await this.applicationsRepository.insert({ ...patch, applicant_id: user.id });

    if (patch.status === 'submitted' && existing?.status !== 'sent_back') {
      const key =
        launchMode || env().SITE_LAUNCHED === 'false' ? 'founding_application_submitted' : 'application_submitted';
      try {
        // Each new application gets one initial confirmation.
        await this.emailService.enqueueAutomation(
          key,
          // The work email (required to submit) is the only address GrowXQ emails.
          { profileId: user.id, workEmail: saved.work_email },
          { idempotencyKey: `${key}:${saved.id}` }
        );
      } catch {
        this.logger.error(`Application ${saved.id}: confirmation email enqueue failed`);
      }
    }

    // Resolve details from the saved row when this call didn't touch service_preferences.
    if (dto.servicePreferences === undefined) {
      serviceDetails = await this.resolveServiceDetails(saved.service_preferences ?? []);
    }

    return this.toDto(saved, serviceDetails);
  }

  async findMine(userId: string): Promise<ApplicationDto> {
    const data = await this.applicationsRepository.findLatestByApplicant(userId);
    if (!data)
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'No application found for this account.',
      });

    const serviceDetails = await this.resolveServiceDetails(data.service_preferences ?? []);
    return this.toDto(data, serviceDetails);
  }

  // Applicants only (client accounts — same rule as saveOrSubmit): it's a paid scrape that returns
  // a third party's profile data, not a general-purpose lookup.
  async importFromLinkedIn(user: AuthenticatedUser, linkedinUrl: string): Promise<LinkedInImportResponse> {
    if (user.role !== 'client') {
      throw new ForbiddenException({
        code: 'APPLICATION_CLIENTS_ONLY',
        message: 'Only client accounts can import a LinkedIn profile into an application.',
      });
    }
    const { profile, photoCandidates } = await this.linkedInImportProvider.importProfile(linkedinUrl);
    const storedPhotoUrl = await this.storeImportedLinkedInPhoto(user, photoCandidates);
    return { ...profile, storedPhotoUrl };
  }

  // Best-effort, and it always replaces the current photo: running the LinkedIn import is an
  // explicit request for the LinkedIn photo, and the low-res OAuth picture saved at sign-in must
  // never survive it. (It used to be up to the browser, which forgot after a reload that the
  // current photo was the OAuth one and kept the 100x100 image.) Tries each candidate, best size
  // first, retrying each once; returns the stored photo's URL, or undefined if every one failed.
  private async storeImportedLinkedInPhoto(user: AuthenticatedUser, candidates: string[]): Promise<string | undefined> {
    for (const url of candidates) {
      let buffer: Buffer;
      try {
        buffer = await this.fetchLinkedInPhoto(url, true);
      } catch {
        continue; // already logged — move on to the next size
      }
      try {
        const saved = await this.uploadFile(user, 'photo', {
          buffer,
          size: buffer.length,
          originalname: 'linkedin-photo',
        });
        return saved.photoUrl ?? undefined;
      } catch (error) {
        // e.g. not a JPEG/PNG — another size may still be acceptable
        this.logger.warn(
          `Storing imported LinkedIn photo failed for ${user.id}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
    if (candidates.length) this.logger.warn(`Every imported LinkedIn photo failed for ${user.id}; photo unchanged`);
    return undefined;
  }

  // Downloads a LinkedIn photo, retrying transient failures. `pinned` URLs (media.licdn.com,
  // checked by the caller) refuse redirects so the fetch can't be bounced to another host.
  private async fetchLinkedInPhoto(url: string, pinned: boolean): Promise<Buffer> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= LINKEDIN_PHOTO_ATTEMPTS; attempt++) {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(LINKEDIN_PHOTO_TIMEOUT_MS),
          ...(pinned ? { redirect: 'error' as const } : {}),
        });
        if (!response.ok) throw new Error(`status ${response.status}`);
        // Refuse before buffering when the size is declared, and stop reading past the cap when not.
        const declared = Number(response.headers.get('content-length'));
        if (declared > MAX_BYTES.photo) throw new Error('photo too large');
        return await readCapped(response, MAX_BYTES.photo);
      } catch (error) {
        lastError = error;
        this.logger.warn(
          `LinkedIn photo fetch failed (attempt ${attempt}/${LINKEDIN_PHOTO_ATTEMPTS}): ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  // Stateless — lets the review step show the real discounted price live as a coupon is typed,
  // instead of a hardcoded label that never reflects the coupon. Reuses the exact same
  // applyCoupon() logic the real submission path uses, so the two can never drift apart.
  previewCoupon(dto: CouponPreviewDto): CouponPreviewResponse {
    const launchMode = env().GROWXQ_LAUNCH_MODE === 'true';
    const couponCode = dto.couponCode?.trim().toUpperCase();
    const listPriceCents = MEMBERSHIP_PRICE_CENTS[launchMode ? 'annual' : dto.billingPeriod];
    const couponResult =
      launchMode && couponCode !== FOUNDING_COUPON_CODE
        ? { valid: false as const }
        : applyCoupon(couponCode, listPriceCents);
    const discountAmountCents = couponResult.valid ? couponResult.discountAmountCents : 0;
    return {
      valid: couponResult.valid,
      listPriceCents,
      discountAmountCents,
      amountDueCents: Math.max(0, listPriceCents - discountAmountCents),
    };
  }

  // Proxies the file through the backend so its MIME type can be validated from magic bytes.
  async uploadFile(
    user: AuthenticatedUser,
    kind: UploadKind,
    file: { buffer: Buffer; size: number; originalname: string }
  ): Promise<ApplicationDto> {
    const sniffed = await this.assertUploadable(kind, file);

    let existing = await this.applicationsRepository.findLatestForUpload(user.id);
    if (existing && existing.status !== 'draft' && existing.status !== 'sent_back') {
      throw new BadRequestException({
        code: 'APPLICATION_NOT_DRAFT',
        message: 'No editable application to attach this file to.',
      });
    }
    if (!existing) {
      // Root cause of the "LinkedIn photo silently never appears" bug: connecting LinkedIn (step
      // 1) triggers an auto photo-import before the applicant has ever saved anything — there's
      // no draft row yet at that point, since the first save only happens on step 1's
      // Continue/Skip. saveOrSubmit() already creates a draft from nothing the same way; mirror
      // that here instead of requiring a save to have happened first. Same role restriction
      // saveOrSubmit() enforces, since this can now create a row — the page-level /apply gate
      // isn't a substitute for a service-layer check (see docs/auth.md).
      if (user.role !== 'client') {
        throw new ForbiddenException({
          code: 'APPLICATION_CLIENTS_ONLY',
          message: 'Only client accounts can manage a membership application.',
        });
      }
      existing = await this.applicationsRepository.insert({ applicant_id: user.id });
    }

    const existingDocuments = existing.documents ?? [];
    if (kind === 'document' && existingDocuments.length >= MAX_APPLICATION_DOCUMENTS) {
      throw new BadRequestException({
        code: 'APPLICATION_DOCUMENT_LIMIT',
        message: `An application can have at most ${MAX_APPLICATION_DOCUMENTS} documents.`,
      });
    }
    // The photo path deliberately has no extension: it must stay stable across re-uploads (the
    // upload is `upsert: true`), and baking the sniffed extension in here meant re-uploading in a
    // different format (e.g. jpg -> png) produced a second, orphaned object instead of replacing
    // the first. Content-Type is already carried by the object's metadata, not its key.
    // Documents are keyed by a random id in a private bucket — never a guessable
    // `document-<n>` path, and never a public URL (they hold CVs, certificates and ID).
    const documentId = randomUUID();
    const returnedVersion = existing.status === 'sent_back' ? existing.updated_at : undefined;
    // A returned application gets a new photo object so a stale upload cannot overwrite
    // the photo of an application that has already been resubmitted.
    const photoName = returnedVersion === undefined ? 'profile-photo' : `profile-photo-${documentId}`;
    const path =
      kind === 'photo' ? `members/application/${user.id}/${photoName}` : `${user.id}/${documentId}.${sniffed.ext}`;

    if (kind === 'photo') {
      await this.applicationsRepository.uploadPhoto(path, file.buffer, sniffed.mime);
    } else {
      await this.applicationsRepository.uploadDocument(path, file.buffer, sniffed.mime);
    }

    const patch: ApplicationPatch =
      kind === 'photo'
        ? { photo_path: path }
        : {
            documents: [
              ...existingDocuments,
              {
                id: documentId,
                filename: file.originalname,
                path,
                mimeType: sniffed.mime,
                sizeBytes: file.size,
                uploadedAt: new Date().toISOString(),
              },
            ],
          };

    const saved = await this.applicationsRepository.saveUploadReference(existing.id, patch, returnedVersion);

    const serviceDetails = await this.resolveServiceDetails(saved.service_preferences ?? []);
    return this.toDto(saved, serviceDetails);
  }

  // Best-effort: stores a LinkedIn profile photo the same way a manual upload would. With
  // `sourceUrl` (the high-res photo from the LinkedIn import, LinkedIn's media CDN only) that
  // image is used; otherwise the low-res `picture` claim off the caller's linked LinkedIn OAuth
  // identity. Callers decide whether replacing the current photo is appropriate.
  // 🛡️ manageApplications — an admin replacing the applicant's photo during review. Unlike other
  // corrections (profileOverrides, applied only to the member profile), this overwrites the
  // application's own photo, immediately: same fixed path as the applicant's upload, so the
  // original is gone. Bumping the row changes photoUrl's ?v= so browsers fetch the new image.
  async replacePhotoForReview(
    applicationId: string,
    file: { buffer: Buffer; size: number; originalname: string }
  ): Promise<ApplicationDto> {
    const sniffed = await this.assertUploadable('photo', file);
    const application = await this.applicationsRepository.findByIdForReview(applicationId);
    if (!['submitted', 'under_review'].includes(application.status)) {
      throw new ConflictException({
        code: 'APPLICATION_NOT_REVIEWABLE',
        message: 'Only a submitted or under-review application can be reviewed.',
      });
    }
    const path = `members/application/${application.applicant_id}/profile-photo`;
    await this.applicationsRepository.uploadPhoto(path, file.buffer, sniffed.mime);
    const saved = await this.applicationsRepository.setPhotoForReview(application.id, path);
    return this.toDto(saved, await this.resolveServiceDetails(saved.service_preferences ?? []));
  }

  // Size and magic-byte checks shared by every upload path (applicant and admin).
  private async assertUploadable(
    kind: UploadKind,
    file: { buffer: Buffer; size: number }
  ): Promise<{ mime: string; ext: string }> {
    if (file.size > MAX_BYTES[kind]) {
      throw new BadRequestException({
        code: 'FILE_TOO_LARGE',
        message: `File too large — max ${MAX_BYTES[kind] / 1024 / 1024}MB for ${kind}.`,
      });
    }
    const sniffed = await sniffFileType(file.buffer);
    if (!sniffed || !ALLOWED_MIME[kind].includes(sniffed.mime)) {
      throw new BadRequestException({
        code: 'FILE_INVALID_TYPE',
        message: `Unsupported file type for ${kind}.`,
      });
    }
    return sniffed;
  }

  async importPhotoFromLinkedIn(user: AuthenticatedUser, sourceUrl?: string): Promise<ApplicationDto> {
    const pictureUrl = sourceUrl ?? (await this.applicationsRepository.findLinkedInPictureUrl(user.id));
    if (!pictureUrl)
      throw new NotFoundException({
        code: 'LINKEDIN_PHOTO_UNAVAILABLE',
        message: 'No LinkedIn photo available to import.',
      });

    // A caller-supplied URL is already pinned to media.licdn.com by the DTO.
    let buffer: Buffer;
    try {
      buffer = await this.fetchLinkedInPhoto(pictureUrl, Boolean(sourceUrl));
    } catch {
      throw new BadGatewayException({
        code: 'LINKEDIN_PHOTO_UNAVAILABLE',
        message: 'Failed to fetch LinkedIn photo.',
      });
    }

    return this.uploadFile(user, 'photo', { buffer, size: buffer.length, originalname: 'linkedin-photo' });
  }

  // 🛡️ manageApplications — returns every status by default; the admin table filters client-side.
  async listForReview(status?: ApplicationStatus): Promise<AdminApplicationListItemDto[]> {
    const rows = await this.applicationsRepository.listForReview(status);

    // Repository selects this column pre-aliased to camelCase (see ADMIN_LIST_COLUMNS) — unlike
    // the rest of this file's row shapes, so it's `row.servicePreferences`, not the snake_case
    // `row.service_preferences` every other query here returns.
    const allPreferences = rows.flatMap((r) => (r.servicePreferences ?? []) as { serviceId: string }[]);
    const serviceDetails = await this.resolveServiceDetails(allPreferences);

    return rows.map((row) => ({
      ...row,
      servicePreferences: this.toServicePreferences(row.servicePreferences ?? [], serviceDetails),
    })) as unknown as AdminApplicationListItemDto[];
  }

  // 🛡️ manageApplications — the exact same ApplicationDto shape the applicant sees on their own
  // review step, for the admin detail page.
  // Adds `linkedinConnected` (admin view only), so reviewers can tell an applicant who proved the
  // profile is theirs by connecting LinkedIn from one who only pasted a profile link.
  async getForReview(id: string): Promise<ApplicationDto> {
    const application = await this.applicationsRepository.findByIdForReview(id);
    const [serviceDetails, linkedinConnected] = await Promise.all([
      this.resolveServiceDetails(application.service_preferences ?? []),
      this.linkedInConnectedOrUnknown(application.applicant_id),
    ]);
    const dto = await this.toDto(application, serviceDetails);
    return linkedinConnected === undefined ? dto : { ...dto, linkedinConnected };
  }

  // Best-effort: an Auth Admin API hiccup leaves the badge out rather than failing the whole
  // review page.
  private async linkedInConnectedOrUnknown(applicantId: string): Promise<boolean | undefined> {
    try {
      return await this.applicationsRepository.hasLinkedInIdentity(applicantId);
    } catch (error) {
      this.logger.warn(
        `LinkedIn identity lookup failed for ${applicantId}: ${error instanceof Error ? error.message : String(error)}`
      );
      return undefined;
    }
  }

  // Records an admin decision and provisions a member profile on approval.
  async reviewApplication(
    applicationId: string,
    reviewer: AuthenticatedUser,
    dto: ReviewApplicationDto
  ): Promise<{ status: ReviewApplicationDto['status'] }> {
    const application = await this.applicationsRepository.findByIdForReview(applicationId);
    if (!['submitted', 'under_review'].includes(application.status)) {
      throw new ConflictException({
        code: 'APPLICATION_NOT_REVIEWABLE',
        message: 'Only a submitted or under-review application can be reviewed.',
      });
    }
    if (dto.status === 'sent_back') {
      const comments = dto.sendBackComments?.trim();
      if (!comments) {
        throw new BadRequestException({
          code: 'SEND_BACK_COMMENTS_REQUIRED',
          message: 'Enter the changes the applicant needs to make.',
        });
      }
      const claimed = await this.applicationsRepository.claimForDecision(
        applicationId,
        {
          status: 'sent_back',
          reviewed_by: reviewer.id,
          reviewed_at: new Date().toISOString(),
          send_back_comments: comments,
        },
        application.updated_at
      );
      if (!claimed) throw this.alreadyReviewed();
      try {
        await this.emailService.enqueueAutomation(
          'application_sent_back',
          { profileId: application.applicant_id, workEmail: application.work_email },
          {
            idempotencyKey: `application_sent_back:${applicationId}:${application.updated_at}`,
            variables: { REVIEW_COMMENTS: reviewCommentsForEmail(comments) },
          }
        );
      } catch {
        this.logger.error(`Application ${applicationId}: Send Back email enqueue failed`);
      }
      return { status: 'sent_back' };
    }

    if (dto.status === 'rejected' && !dto.rejectionReason) {
      throw new BadRequestException({
        code: 'REJECTION_REASON_REQUIRED',
        message: 'rejectionReason is required when rejecting.',
      });
    }
    if (dto.status === 'rejected' && dto.profileOverrides) {
      throw new BadRequestException({
        code: 'OVERRIDES_ON_REJECT',
        message: 'profileOverrides can only be sent when approving.',
      });
    }

    const submittedPreferences = (application.service_preferences ?? []) as {
      serviceId: string;
      customLabel?: string;
    }[];

    let approvedServiceId = '';
    if (dto.status === 'approved') {
      if (!dto.approvedServiceId) {
        throw new BadRequestException({
          code: 'APPROVED_SERVICE_REQUIRED',
          message: 'approvedServiceId is required when approving.',
        });
      }
      approvedServiceId = dto.approvedServiceId;
      const isPreference = submittedPreferences.some((p) => p.serviceId === approvedServiceId);
      const detail = (await this.applicationsRepository.findServiceDetails([approvedServiceId])).get(approvedServiceId);
      // A preference may be the applicant's own custom service; anything else must be a regular one.
      if (!detail || !detail.isActive || (!isPreference && detail.isCustom)) {
        throw new BadRequestException({
          code: 'APPROVED_SERVICE_INVALID',
          message: "approvedServiceId must be an active service or one of the applicant's preferences.",
        });
      }
    }

    const reviewedAt = new Date().toISOString();

    if (dto.status === 'rejected') {
      const claimed = await this.applicationsRepository.claimForDecision(
        applicationId,
        {
          status: 'rejected',
          reviewed_by: reviewer.id,
          reviewed_at: reviewedAt,
          rejection_reason: dto.rejectionReason,
        },
        application.updated_at
      );
      if (!claimed) throw this.alreadyReviewed();
      try {
        await this.emailService.enqueueAutomation(
          'application_rejected',
          { profileId: application.applicant_id, workEmail: application.work_email },
          { idempotencyKey: `application_rejected:${applicationId}`, variables: { REASON: dto.rejectionReason! } }
        );
      } catch {
        this.logger.error(`Application ${applicationId}: rejection email enqueue failed`);
      }
      return { status: 'rejected' };
    }

    // Columns a member profile can't exist without. assertComplete() requires them at submit time,
    // so only an application submitted before those checks existed can lack one.
    // Admin corrections, layered on a copy — the stored application is never written.
    const effective = applyProfileOverrides(application, dto.profileOverrides);
    const memberTier = resolveMemberTier(application, dto.memberTier, dto.profileOverrides);
    if (!effective.country || effective.years_of_experience === null || !memberTier) {
      throw new ConflictException({
        code: 'APPLICATION_INCOMPLETE',
        message: "This application is missing its country, years of experience or tier, so it can't be approved as is.",
      });
    }
    if (
      effective.rate_min_cents !== null &&
      effective.rate_max_cents !== null &&
      effective.rate_max_cents <= effective.rate_min_cents
    ) {
      throw new BadRequestException({
        code: 'INVALID_RATE_RANGE',
        message: 'The maximum rate must be greater than the minimum rate.',
      });
    }
    const required = { country: effective.country, yearsOfExperience: effective.years_of_experience, memberTier };

    // Claim the application first (a conditional status update), so a concurrent second
    // approval can't also provision a member; then provision. Supabase gives no multi-statement
    // transaction over PostgREST, so a failure part-way is rolled back by hand below and the
    // admin can simply retry.
    const claimed = await this.applicationsRepository.claimForDecision(
      applicationId,
      {
        status: 'approved',
        reviewed_by: reviewer.id,
        reviewed_at: reviewedAt,
      },
      application.updated_at
    );
    if (!claimed) throw this.alreadyReviewed();

    // Role is promoted last, so a failure before it never leaves a 'member' role behind.
    const renamed = dto.profileOverrides?.firstName !== undefined || dto.profileOverrides?.lastName !== undefined;
    let profileCreated = false;
    try {
      // Regenerates the slug and retries if a concurrent insert took it (SlugTakenException).
      await withUniqueSlugRetry(
        () => this.applicationsRepository.findUniqueMemberSlug(`${effective.first_name} ${effective.last_name}`),
        (slug) =>
          this.applicationsRepository.insertMemberProfile(this.buildMemberProfile(effective, dto, slug, required))
      );
      profileCreated = true;
      await this.applicationsRepository.insertMemberServices([
        {
          member_id: application.applicant_id,
          service_id: approvedServiceId,
          // Only an applicant's own preference has a label to carry; an admin-picked service has none.
          custom_label: submittedPreferences.find((p) => p.serviceId === approvedServiceId)?.customLabel ?? null,
        },
      ]);
      await this.applicationsRepository.promoteToMember(
        application.applicant_id,
        renamed ? { firstName: effective.first_name ?? '', lastName: effective.last_name ?? '' } : undefined
      );
    } catch (error) {
      await this.rollbackApproval(application, profileCreated);
      throw error;
    }

    try {
      await this.emailService.enqueueAutomation(
        'application_approved',
        { profileId: application.applicant_id, workEmail: application.work_email },
        { idempotencyKey: `application_approved:${applicationId}` }
      );
    } catch {
      this.logger.error(`Application ${applicationId}: approval email enqueue failed`);
    }

    return { status: 'approved' };
  }

  private alreadyReviewed(): ConflictException {
    return new ConflictException({
      code: 'APPLICATION_ALREADY_REVIEWED',
      message: 'This application has already been reviewed.',
    });
  }

  // Best-effort undo of a half-provisioned approval: puts the application back in the queue and,
  // only if THIS approval created it, removes the member profile (its services cascade). A profile
  // that already existed (the insert failed on it) is never touched.
  private async rollbackApproval(application: ApplicationRow, profileCreated: boolean): Promise<void> {
    try {
      if (profileCreated) await this.applicationsRepository.deleteMemberProfile(application.applicant_id);
      await this.applicationsRepository.revertDecision(application.id, application.status);
    } catch (error) {
      this.logger.error(
        `Rollback of failed approval for application ${application.id} did not complete — fix by hand`,
        error instanceof Error ? error.stack : String(error)
      );
    }
  }

  // The member_profiles row an approval creates, mapped from the application.
  private buildMemberProfile(
    application: ApplicationRow,
    dto: ReviewApplicationDto,
    slug: string,
    required: { country: string; yearsOfExperience: number; memberTier: MembershipTier }
  ): MemberProfileInsert {
    // Same shape assertComplete() now requires at submit time — a current (isCurrent) position
    // with a company name and company website. Older applications submitted before those checks
    // existed may still lack one; fall back to the most recent entry rather than leaving
    // firm_name silently null. firm_website has no such fallback value — member_profiles.firm_website
    // is nullable (relaxed 2026-10-03; every read path already treated it as such) precisely for
    // this case, so a pre-existing application with no companyUrl anywhere still inserts cleanly.
    const workExperiences = (application.work_experiences ?? []) as {
      title: string;
      company: string;
      companyUrl?: string;
      startMonth?: number;
      startYear: number;
      endMonth?: number;
      endYear?: number;
      isCurrent: boolean;
      description?: string;
    }[];
    const educations = (application.educations ?? []) as {
      institution: string;
      degree: string;
      fieldOfStudy?: string;
      endYear?: number;
    }[];
    const currentJob = workExperiences.find((w) => w.isCurrent) ?? workExperiences[0];

    return {
      profile_id: application.applicant_id,
      slug,
      bio: application.bio,
      firm_name: currentJob?.company ?? null,
      // The one website a member has: it is the Contact section's "Company website" (editable there).
      website: currentJob?.companyUrl ?? null,
      region: application.region,
      country: required.country,
      state: application.state,
      city: application.city,
      years_of_experience: required.yearsOfExperience,
      rate_min_cents: application.rate_min_cents,
      rate_max_cents: application.rate_max_cents,
      // Admin can override the tier computed at submission; falls back to it when omitted.
      member_tier: required.memberTier,
      // Explicit rather than omitted-and-DB-defaulted, so the inserted row's start date is always
      // traceable to a value this call actually decided (the admin's input, or "now" computed
      // here) — same effective default as before, just no longer implicit.
      membership_started_at: dto.membershipStartedAt ?? new Date().toISOString(),
      contact_email: application.contact_email,
      // The application's work email becomes the member's — the address all GrowXQ email goes to.
      work_email: application.work_email,
      // member_profiles.contact_phone is one field (unlike the application's split
      // phone_country_code/phone) — same join convention the frontend already uses for display.
      contact_phone: application.phone ? `${application.phone_country_code ?? ''} ${application.phone}`.trim() : null,
      linkedin_url: application.linkedin_url,
      // Member profile's work-history/education shape is simpler than the application's own
      // (id-keyed, no city/firmSize/companyUrl/startMonth/endMonth, description instead) — same
      // { id: randomUUID(), ...item } convention MembersService uses when a member's own
      // self-edit gets applied to these same jsonb columns.
      // isVerified: the admin vetted these (with the application's documents) by approving it.
      work_experiences: sortWorkHistoryNewestFirst(workExperiences).map((w) => ({
        id: randomUUID(),
        title: w.title,
        company: w.company,
        startMonth: w.startMonth ?? null,
        startYear: w.startYear,
        endMonth: w.endMonth ?? null,
        endYear: w.endYear ?? null,
        isCurrent: w.isCurrent,
        description: w.description?.trim() || null,
        isVerified: true,
      })),
      educations: educations.map((e) => ({
        id: randomUUID(),
        degree: e.degree,
        institution: e.institution,
        field: e.fieldOfStudy ?? null,
        endYear: e.endYear ?? null,
        isVerified: true,
      })),
      // Same bucket, same path as the source application — application-assets is public now, so
      // no file copy and no signing is needed, just carry the path forward as-is.
      photo_path: application.photo_path,
      application_id: application.id,
      is_verified: true,
      status: 'active',
    };
  }

  private async resolveServiceDetails(
    servicePreferences: { serviceId: string }[]
  ): Promise<Map<string, ServiceDetail>> {
    if (servicePreferences.length === 0) return new Map();
    return this.applicationsRepository.findServiceDetails(servicePreferences.map((p) => p.serviceId));
  }

  private async assertActiveAndResolveServices(
    servicePreferences: { serviceId: string; customLabel?: string }[]
  ): Promise<Map<string, ServiceDetail>> {
    if (servicePreferences.length === 0) return new Map();

    const ids = servicePreferences.map((p) => p.serviceId);
    const duplicateIds = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (duplicateIds.length > 0) {
      // Most commonly hit via "Other" picked in more than one priority slot — two rows sharing a
      // service_id would collide on member_services' (member_id, service_id) primary key later.
      throw new BadRequestException({
        code: 'SERVICE_PREFERENCES_DUPLICATE',
        message: `Duplicate service id(s) across preferences: ${[...new Set(duplicateIds)].join(', ')}`,
      });
    }

    const details = await this.applicationsRepository.findServiceDetails(ids);

    const invalidIds = ids.filter((id) => !details.get(id)?.isActive);
    if (invalidIds.length > 0) {
      throw new BadRequestException({
        code: 'SERVICE_IDS_INVALID',
        message: `Invalid or inactive service id(s): ${invalidIds.join(', ')}`,
      });
    }
    const missingCustomLabels = servicePreferences
      .filter((p) => details.get(p.serviceId)?.isCustom && !p.customLabel?.trim())
      .map((p) => p.serviceId);
    if (missingCustomLabels.length > 0) {
      throw new BadRequestException({
        code: 'CUSTOM_SERVICE_LABEL_REQUIRED',
        message: `customLabel required for custom service id(s): ${missingCustomLabels.join(', ')}`,
      });
    }
    return details;
  }

  private assertComplete(row: ApplicationPatch, backgroundCheckConsentTicked: boolean) {
    const missing = REQUIRED_TO_SUBMIT.filter(([column]) => row[column] === null || row[column] === undefined).map(
      ([, key]) => key
    );

    // region has no defensible derivation for country === 'Other' (see deriveRegion) — don't
    // block submission on it in that one case.
    if (row.region == null && row.country !== 'Other') missing.push('region');

    // Country -> State -> City must belong together (an imported or hand-sent combination like
    // Texas + London is rejected here, not just hidden by the form's cascade).
    const locationMismatch = findLocationMismatch(row.country, row.state, row.city);
    if (locationMismatch) missing.push(locationMismatch);

    const workExperiences = (row.work_experiences ?? []) as {
      company?: string;
      companyUrl?: string;
      firmSize?: string;
      isCurrent?: boolean;
    }[];
    const educations = (row.educations ?? []) as unknown[];
    const servicePreferences = (row.service_preferences ?? []) as unknown[];
    if (workExperiences.length < 1) missing.push('workExperiences');
    else {
      const currentJob = workExperiences.find((w) => w.isCurrent);
      // Whichever entry is marked isCurrent becomes the approved member's firm_name/firm_website
      // — require both so neither is ever silently null (see
      // ApplicationsService.reviewApplication()'s approve path). firm_website has no exemption
      // for an independent practitioner: any well-formed URL is accepted (a personal site, or a
      // LinkedIn company/profile page), not just a firm domain — so there's always something to
      // submit here, and the check applies uniformly.
      if (!currentJob?.company?.trim()) {
        missing.push('workExperiences must include a current position (isCurrent) with a company name');
      } else {
        if (!currentJob.companyUrl?.trim()) {
          missing.push('workExperiences current position must include a company website (companyUrl)');
        }
        // Asked for the current company only (the wizard doesn't collect it for past ones).
        if (!currentJob.firmSize) missing.push('workExperiences current position must include a firm size (firmSize)');
      }
    }
    if (educations.length < 1) missing.push('educations');
    if (servicePreferences.length < 1) missing.push('servicePreferences');
    const { GROWXQ_LAUNCH_MODE, SITE_LAUNCHED } = env();
    missing.push(
      ...incompleteEntryFields(row, {
        requirePeerReferences: GROWXQ_LAUNCH_MODE !== 'true' && SITE_LAUNCHED !== 'false',
      })
    );
    if (!backgroundCheckConsentTicked) missing.push('backgroundCheckConsent must be true');
    if (!row.terms_version_agreed) missing.push('termsVersionAgreed');
    if (!row.privacy_version_agreed) missing.push('privacyVersionAgreed');

    if (missing.length > 0) {
      throw new BadRequestException({
        code: 'APPLICATION_INCOMPLETE',
        message: `Cannot submit — missing or invalid: ${missing.join(', ')}`,
      });
    }
  }

  // Signed, expiring URLs — documents are only ever returned to the applicant themselves or to an
  // admin with manageApplications, and the link stops working after DOCUMENT_URL_TTL_SECONDS.
  private async resolveDocuments(documents: ApplicationDocumentRow[]): Promise<ApplicationDocumentDto[]> {
    const urls = await this.applicationsRepository.createSignedDocumentUrls(
      documents.map((doc) => doc.path as string),
      DOCUMENT_URL_TTL_SECONDS
    );
    return documents.flatMap((doc) => {
      const url = urls[doc.path as string];
      if (!url) {
        // The row references an object that's no longer in Storage — nothing viewable to return.
        this.logger.warn(`Application document ${doc.id} has no stored object at ${doc.path}`);
        return [];
      }
      return [
        {
          id: doc.id,
          filename: doc.filename,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          url,
          uploadedAt: doc.uploadedAt,
        },
      ];
    });
  }

  private toServicePreferences(
    preferences: { serviceId: string; priority: 1 | 2 | 3; customLabel?: string }[],
    serviceDetails: Map<string, ServiceDetail>
  ): ServicePreference[] {
    return preferences.map((p) => {
      const detail = serviceDetails.get(p.serviceId);
      return {
        serviceId: p.serviceId,
        priority: p.priority,
        customLabel: p.customLabel,
        serviceName: detail?.name ?? 'Unknown',
        categoryId: detail?.categoryId ?? '',
        categoryName: detail?.categoryName ?? 'Unknown',
        serviceLineId: detail?.serviceLineId ?? '',
        serviceLineName: detail?.serviceLineName ?? 'Unknown',
      };
    });
  }

  private async toDto(row: ApplicationRow, serviceDetails: Map<string, ServiceDetail>): Promise<ApplicationDto> {
    const servicePreferences = this.toServicePreferences(row.service_preferences ?? [], serviceDetails);

    return {
      id: row.id,
      status: row.status,
      currentStep: row.current_step,
      // The photo's storage key is stable across re-uploads (fixed 2026-09-26 — see uploadFile()),
      // which means its URL is too; Supabase Storage serves it with `Cache-Control: max-age=3600`,
      // so without a cache-busting param the browser would keep showing a stale cached image at
      // that same URL after a re-upload. row.updated_at changes on every write to this row
      // (including a photo upload, via saveUploadReference), so it's a free, already-there value
      // to bust the cache with — not a new column.
      photoUrl: row.photo_path
        ? `${this.applicationsRepository.getPublicUrl(row.photo_path)}?v=${encodeURIComponent(row.updated_at)}`
        : null,
      documents: await this.resolveDocuments(row.documents ?? []),
      firstName: row.first_name,
      lastName: row.last_name,
      contactEmail: row.contact_email,
      workEmail: row.work_email,
      phoneCountryCode: row.phone_country_code,
      phone: row.phone,
      region: row.region,
      country: row.country,
      state: row.state,
      city: row.city,
      linkedinUrl: row.linkedin_url,
      // DTO keeps the boolean contract; the real consent_policies version_id lives only in the
      // database column (linkedin_import_consent is now text: the version, or null).
      linkedinImportConsent: row.linkedin_import_consent != null,
      // DTO keeps the boolean contract; the real cookie-policy version_id lives only in the
      // database column (background_check_consent is now text: the version, or null).
      backgroundCheckConsent: row.background_check_consent != null,
      termsVersionAgreed: row.terms_version_agreed,
      privacyVersionAgreed: row.privacy_version_agreed,
      bio: row.bio,
      yearsOfExperience: row.years_of_experience,
      workExperiences: row.work_experiences ?? [],
      educations: row.educations ?? [],
      peerReferences: row.peer_references ?? [],
      servicePreferences,
      rateMinCents: row.rate_min_cents,
      rateMaxCents: row.rate_max_cents,
      selectedTier: row.selected_tier,
      billingPeriod: row.billing_period,
      listPriceCents: row.list_price_cents,
      couponCode: row.coupon_code,
      discountAmountCents: row.discount_amount_cents,
      amountDueCents: row.amount_due_cents,
      paymentStatus: row.payment_status,
      createdAt: row.created_at,
      rejectionReason: row.rejection_reason,
      sendBackComments: row.send_back_comments,
      reviewComments: row.review_comments ?? [],
    };
  }
}
