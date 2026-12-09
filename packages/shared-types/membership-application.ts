import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type ApplicationStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'sent_back';

export type ApplicationRegion =
  | 'asia_pacific'
  | 'europe'
  | 'latin_america'
  | 'middle_east'
  | 'north_america'
  | 'south_asia'
  | 'africa';

const APPLICATION_REGIONS = [
  'asia_pacific',
  'europe',
  'latin_america',
  'middle_east',
  'north_america',
  'south_asia',
  'africa',
];

// LinkedIn's company-size bands (2026-11-14; the wizard previously stopped at '200_plus').
// '200_plus' is legacy: still accepted so applications saved before the change keep validating,
// but the wizard no longer offers it.
export type FirmSize =
  | 'solo'
  | '2_10'
  | '11_50'
  | '51_200'
  | '201_500'
  | '501_1000'
  | '1001_5000'
  | '5001_10000'
  | '10001_plus'
  | '200_plus';

// Derived server-side from years of experience at submission; never accepted from the client.
export type MembershipTier = 'budding_entrepreneur' | 'seasoned_professional';

// How the member pays (prices from 2026-12-09; $588/$69 before): yearly ($228, shown as $19/month —
// the better deal) or monthly ($24/month). The amount charged per billing period is
// MEMBERSHIP_PRICE_CENTS in the backend.
export type BillingPeriod = 'annual' | 'monthly';

// 'paid' is reserved for a future real payment gateway.
export type PaymentStatus = 'pending' | 'waived' | 'paid';

// Draft saves accept blank text fields (title/company here, institution/degree, name/relationship/
// email below); submitting requires them — see docs/rest-api.md.
export class WorkExperienceInput {
  @ApiProperty() title!: string;
  @ApiProperty() company!: string;
  @ApiPropertyOptional() city?: string;
  @ApiPropertyOptional({
    enum: [
      'solo',
      '2_10',
      '11_50',
      '51_200',
      '201_500',
      '501_1000',
      '1001_5000',
      '5001_10000',
      '10001_plus',
      '200_plus',
    ],
  })
  firmSize?: FirmSize;
  @ApiPropertyOptional() companyUrl?: string;
  @ApiPropertyOptional() startMonth?: number; // 1-12
  @ApiProperty() startYear!: number;
  @ApiPropertyOptional() endMonth?: number; // 1-12, omit if isCurrent
  @ApiPropertyOptional() endYear?: number; // omit if isCurrent
  @ApiProperty() isCurrent!: boolean;
  /** Role summary — filled from the LinkedIn import, carried onto the member profile on approval. */
  @ApiPropertyOptional() description?: string;
}

export class EducationInput {
  @ApiProperty() institution!: string;
  @ApiProperty() degree!: string;
  @ApiPropertyOptional() fieldOfStudy?: string;
  @ApiPropertyOptional() startYear?: number;
  @ApiPropertyOptional() endYear?: number;
}

export class ServicePreferenceInput {
  @ApiProperty() serviceId!: string;
  @ApiProperty({ enum: [1, 2, 3] }) priority!: 1 | 2 | 3;
  @ApiPropertyOptional() customLabel?: string;
}

export class ServicePreference extends ServicePreferenceInput {
  /** Resolved server-side for display — not required on input. */
  @ApiProperty() serviceName!: string;
  @ApiProperty() categoryId!: string;
  @ApiProperty() categoryName!: string;
  /** Taxonomy level 1 (Tax, Legal, …) — service names repeat across categories, so show the full path. */
  @ApiProperty() serviceLineId!: string;
  @ApiProperty() serviceLineName!: string;
}

/** A peer reference for the verification process. Exactly two required to submit. */
export class PeerReferenceInput {
  @ApiProperty() name!: string;
  @ApiProperty() relationship!: string;
  @ApiProperty() email!: string;
  @ApiPropertyOptional() phone?: string;
}

/** POST /v1/applications/me request body — an upsert; every field is optional. */
export class UpdateApplicationRequest {
  @ApiPropertyOptional() firstName?: string;
  @ApiPropertyOptional() lastName?: string;
  @ApiPropertyOptional() contactEmail?: string;
  /** Work address — required to submit; every GrowXQ email is sent here. */
  @ApiPropertyOptional() workEmail?: string;
  @ApiPropertyOptional() phoneCountryCode?: string;
  @ApiPropertyOptional() phone?: string;
  @ApiPropertyOptional({ enum: APPLICATION_REGIONS }) region?: ApplicationRegion;
  @ApiPropertyOptional() country?: string;
  @ApiPropertyOptional() state?: string;
  @ApiPropertyOptional() city?: string;
  @ApiPropertyOptional() linkedinUrl?: string;
  @ApiPropertyOptional() bio?: string;
  @ApiPropertyOptional() yearsOfExperience?: number;
  @ApiPropertyOptional({ type: () => WorkExperienceInput, isArray: true }) workExperiences?: WorkExperienceInput[];
  @ApiPropertyOptional({ type: () => EducationInput, isArray: true }) educations?: EducationInput[];
  /** Exactly 2 required to submit; a draft may have 0 or 1. */
  @ApiPropertyOptional({ type: () => PeerReferenceInput, isArray: true }) peerReferences?: PeerReferenceInput[];
  @ApiPropertyOptional({ type: () => ServicePreferenceInput, isArray: true })
  servicePreferences?: ServicePreferenceInput[];
  @ApiPropertyOptional() rateMinCents?: number;
  @ApiPropertyOptional() rateMaxCents?: number;
  @ApiPropertyOptional({ enum: ['annual', 'monthly'] }) billingPeriod?: BillingPeriod;
  /** Free text, validated server-side. Omit or send an invalid code for no discount. */
  @ApiPropertyOptional() couponCode?: string;
  @ApiPropertyOptional() linkedinImportConsent?: boolean;
  @ApiPropertyOptional() termsVersionAgreed?: string;
  @ApiPropertyOptional() privacyVersionAgreed?: string;
  @ApiPropertyOptional() backgroundCheckConsent?: boolean;
  /** Which wizard step to resume on next load. Purely a UX convenience, not validated. */
  @ApiPropertyOptional() currentStep?: number;
  /** Omit or 'draft' to just save progress. 'submitted' triggers full validation + transition. */
  @ApiPropertyOptional({ enum: ['draft', 'submitted'] }) status?: 'draft' | 'submitted';
}

export class ApplicationDocumentDto {
  @ApiProperty() id!: string;
  @ApiProperty() filename!: string;
  @ApiProperty() mimeType!: string;
  @ApiProperty() sizeBytes!: number;
  /** Signed URL, minted fresh on every read — not stable, don't cache long-term. */
  @ApiProperty() url!: string;
  @ApiProperty() uploadedAt!: string;
}

export class ApplicationReviewCommentDto {
  @ApiProperty() comment!: string;
  @ApiProperty({ enum: ['open', 'resolved'] }) status!: 'open' | 'resolved';
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) requestedAt!: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) resolvedAt!: string | null;
}

/** Response shape for POST /v1/applications/me (200) and GET /v1/applications/me (200). */
export class ApplicationDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'sent_back'] })
  status!: ApplicationStatus;
  @ApiProperty() currentStep!: number;
  /** Signed URL, minted fresh on every read — not stable, don't cache long-term. */
  @ApiProperty({ nullable: true, type: String }) photoUrl!: string | null;
  @ApiProperty({ type: () => ApplicationDocumentDto, isArray: true }) documents!: ApplicationDocumentDto[];
  @ApiProperty({ nullable: true, type: String }) firstName!: string | null;
  @ApiProperty({ nullable: true, type: String }) lastName!: string | null;
  @ApiProperty({ nullable: true, type: String }) contactEmail!: string | null;
  @ApiProperty({ nullable: true, type: String }) workEmail!: string | null;
  @ApiProperty({ nullable: true, type: String }) phoneCountryCode!: string | null;
  @ApiProperty({ nullable: true, type: String }) phone!: string | null;
  @ApiProperty({ nullable: true, enum: APPLICATION_REGIONS }) region!: ApplicationRegion | null;
  @ApiProperty({ nullable: true, type: String }) country!: string | null;
  @ApiProperty({ nullable: true, type: String }) state!: string | null;
  @ApiProperty({ nullable: true, type: String }) city!: string | null;
  @ApiProperty({ nullable: true, type: String }) linkedinUrl!: string | null;
  @ApiProperty({ nullable: true, type: Boolean }) linkedinImportConsent!: boolean | null;
  /**
   * Admin detail view only (GET /v1/admin/applications/:id): whether the applicant has connected a
   * LinkedIn account (signed up with LinkedIn or linked it later). Omitted on the applicant's own
   * endpoints, and when the lookup fails.
   */
  @ApiPropertyOptional({ type: Boolean }) linkedinConnected?: boolean;
  @ApiProperty({ nullable: true, type: Boolean }) backgroundCheckConsent!: boolean | null;
  @ApiProperty({ nullable: true, type: String }) termsVersionAgreed!: string | null;
  @ApiProperty({ nullable: true, type: String }) privacyVersionAgreed!: string | null;
  @ApiProperty({ nullable: true, type: String }) bio!: string | null;
  @ApiProperty({ nullable: true, type: Number }) yearsOfExperience!: number | null;
  @ApiProperty({ type: () => WorkExperienceInput, isArray: true }) workExperiences!: WorkExperienceInput[];
  @ApiProperty({ type: () => EducationInput, isArray: true }) educations!: EducationInput[];
  @ApiProperty({ type: () => PeerReferenceInput, isArray: true }) peerReferences!: PeerReferenceInput[];
  @ApiProperty({ type: () => ServicePreference, isArray: true }) servicePreferences!: ServicePreference[];
  @ApiProperty({ nullable: true, type: Number }) rateMinCents!: number | null;
  @ApiProperty({ nullable: true, type: Number }) rateMaxCents!: number | null;
  @ApiProperty({ nullable: true, enum: ['budding_entrepreneur', 'seasoned_professional'] })
  selectedTier!: MembershipTier | null;
  @ApiProperty({ nullable: true, enum: ['annual', 'monthly'] }) billingPeriod!: BillingPeriod | null;
  @ApiProperty({ nullable: true, type: Number }) listPriceCents!: number | null;
  @ApiProperty({ nullable: true, type: String }) couponCode!: string | null;
  @ApiProperty({ nullable: true, type: Number }) discountAmountCents!: number | null;
  @ApiProperty({ nullable: true, type: Number }) amountDueCents!: number | null;
  @ApiProperty({ nullable: true, enum: ['pending', 'waived', 'paid'] }) paymentStatus!: PaymentStatus | null;
  @ApiProperty() createdAt!: string;
  /** The most recent request for changes, if any. */
  @ApiProperty({ nullable: true, type: String }) sendBackComments!: string | null;
  /** Requests for changes in the order they were recorded. */
  @ApiProperty({ type: () => ApplicationReviewCommentDto, isArray: true })
  reviewComments!: ApplicationReviewCommentDto[];
  /** Set only once status is 'rejected'. */
  @ApiProperty({ nullable: true, type: String }) rejectionReason!: string | null;
}

export class LinkedInImportRequest {
  @ApiProperty() linkedinUrl!: string;
}

/** Normalized LinkedIn-import result — fields are omitted when extraction fails. */
export class LinkedInImportResponse {
  @ApiPropertyOptional() firstName?: string;
  @ApiPropertyOptional() lastName?: string;
  @ApiPropertyOptional() bio?: string;
  @ApiPropertyOptional() yearsOfExperience?: number;
  @ApiPropertyOptional({ type: () => WorkExperienceInput, isArray: true }) workExperiences?: WorkExperienceInput[];
  @ApiPropertyOptional({ type: () => EducationInput, isArray: true }) educations?: EducationInput[];
  @ApiPropertyOptional() country?: string;
  @ApiPropertyOptional() state?: string;
  @ApiPropertyOptional() city?: string;
  /** High-res LinkedIn profile photo (media.licdn.com) — pass to POST /applications/me/photo/linkedin as `sourceUrl`. */
  @ApiPropertyOptional() photoUrl?: string;
  /**
   * Added 2026-11-30. The import already stored the LinkedIn photo (800px, or the largest size that
   * downloaded) as the draft's photo, replacing whatever was there — this is that photo's URL, same
   * value as ApplicationDto.photoUrl. Absent when no photo could be stored (current photo unchanged).
   */
  @ApiPropertyOptional() storedPhotoUrl?: string;
}

/** POST /v1/applications/me/photo/linkedin optional body. */
export class LinkedInPhotoImportRequest {
  /** A `https://media.licdn.com/...` URL from LinkedInImportResponse.photoUrl. Omit to use the linked LinkedIn identity's (low-res) picture. */
  @ApiPropertyOptional() sourceUrl?: string;
}

/**
 * Admin corrections applied to the member profile on approval — only the fields being changed.
 * The application itself is never modified. Same validation as UpdateApplicationRequest.
 */
export type ApplicationProfileOverrides = Partial<
  Pick<
    UpdateApplicationRequest,
    | 'firstName'
    | 'lastName'
    | 'contactEmail'
    | 'workEmail'
    | 'phoneCountryCode'
    | 'phone'
    | 'country'
    | 'state'
    | 'city'
    | 'linkedinUrl'
    | 'bio'
    | 'yearsOfExperience'
    | 'rateMinCents'
    | 'rateMaxCents'
    | 'workExperiences'
    | 'educations'
  >
>;

/** PATCH /v1/admin/applications/:id request body. */
export class AdminApplicationReviewRequest {
  @ApiProperty({ enum: ['approved', 'rejected', 'sent_back'] }) status!: 'approved' | 'rejected' | 'sent_back';
  /** Required when status is 'rejected'. */
  @ApiPropertyOptional() rejectionReason?: string;
  /** Required when status is 'sent_back'. */
  @ApiPropertyOptional({ maxLength: 2000 }) sendBackComments?: string;
  /**
   * Required when status is 'approved'. Any active, non-custom service, or one of the applicant's
   * own submitted preferences (its customLabel carries over). Exactly this one service is
   * provisioned into member_services; the applicant's other preferences are not auto-approved.
   */
  @ApiPropertyOptional() approvedServiceId?: string;
  /**
   * Approve only (400 OVERRIDES_ON_REJECT otherwise). Corrections for the new member profile; a
   * corrected name also renames the account. Never changes the application.
   */
  @ApiPropertyOptional() profileOverrides?: ApplicationProfileOverrides;
  /**
   * Optional admin override, only used when status is 'approved'. Falls back to the applicant's
   * own computed selectedTier when omitted.
   */
  @ApiPropertyOptional({ enum: ['budding_entrepreneur', 'seasoned_professional'] })
  memberTier?: MembershipTier;
  /**
   * Optional, only used when status is 'approved'. ISO date string. Defaults to today when
   * omitted — see docs/rest-api.md.
   */
  @ApiPropertyOptional() membershipStartedAt?: string;
}

/** POST /v1/applications/me/coupon-preview request body — a stateless price calculation. */
export class CouponPreviewRequest {
  @ApiProperty({ enum: ['annual', 'monthly'] }) billingPeriod!: BillingPeriod;
  /** Omit or send an invalid code to preview the undiscounted price. */
  @ApiPropertyOptional() couponCode?: string;
}

/** Response for POST /v1/applications/me/coupon-preview. */
export class CouponPreviewResponse {
  /** False when couponCode was provided but isn't a valid/active code. */
  @ApiProperty() valid!: boolean;
  @ApiProperty() listPriceCents!: number;
  @ApiProperty() discountAmountCents!: number;
  @ApiProperty() amountDueCents!: number;
}

/** GET /v1/admin/applications response row — lighter than the full ApplicationDto. */
export class AdminApplicationListItemDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['draft', 'submitted', 'under_review', 'approved', 'rejected', 'sent_back'] })
  status!: ApplicationStatus;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty() contactEmail!: string;
  @ApiProperty({ nullable: true, type: String }) workEmail!: string | null;
  @ApiProperty({ nullable: true, type: String }) phoneCountryCode!: string | null;
  @ApiProperty({ nullable: true, type: String }) phone!: string | null;
  @ApiProperty({ nullable: true, type: String }) linkedinUrl!: string | null;
  @ApiProperty({ nullable: true, type: Number }) yearsOfExperience!: number | null;
  @ApiProperty() country!: string;
  @ApiProperty({ nullable: true, type: String }) state!: string | null;
  @ApiProperty({ nullable: true, type: String }) selectedTier!: MembershipTier | null;
  @ApiProperty({ nullable: true, type: String }) billingPeriod!: BillingPeriod | null;
  @ApiProperty({ nullable: true, type: Number }) amountDueCents!: number | null;
  @ApiProperty({ enum: ['pending', 'waived', 'paid'] }) paymentStatus!: PaymentStatus;
  @ApiProperty() createdAt!: string;
  /** Set only when status is 'rejected'. */
  @ApiProperty({ nullable: true, type: String }) rejectionReason!: string | null;
  /** The applicant's submitted preferences — admin picks exactly one of these to approve. */
  @ApiProperty({ type: () => ServicePreference, isArray: true }) servicePreferences!: ServicePreference[];
}
