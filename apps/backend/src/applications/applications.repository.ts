import { ConflictException, Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../auth/supabase.service';
import { generateUniqueSlug, isSlugUniqueViolation, SlugTakenException } from '../common/slugify';
import type { Database } from '../supabase/database.types';
import type {
  AdminApplicationListItemDto,
  ApplicationReviewCommentDto,
  ApplicationStatus,
  EducationInput,
  PeerReferenceInput,
  ServicePreferenceInput,
  WorkExperienceInput,
} from '@shared/membership-application';
import { MAX_LIST_ROWS } from '../common/list-limits';

// Statuses an admin can still review.
const REVIEWABLE_STATUSES: ApplicationStatus[] = ['submitted', 'under_review'];

// Public: the applicant photo, reused as the member's directory photo once approved.
const PHOTO_BUCKET = 'application-assets';
// Private: vetting documents, served only as short-lived signed URLs (applicant + admins).
const DOCUMENT_BUCKET = 'application-documents';
// Where documents lived (in the public bucket) before the private bucket existed.
const LEGACY_DOCUMENT_PREFIX = 'members/application/';

// Every column on membership_applications.
const APPLICATION_ROW_COLUMNS = [
  'id',
  'applicant_id',
  'status',
  'current_step',
  'photo_path',
  'first_name',
  'last_name',
  'contact_email',
  'work_email',
  'phone_country_code',
  'phone',
  'region',
  'country',
  'state',
  'city',
  'linkedin_url',
  'bio',
  'years_of_experience',
  'work_experiences',
  'educations',
  'peer_references',
  'documents',
  'service_preferences',
  'rate_min_cents',
  'rate_max_cents',
  'selected_tier',
  'billing_period',
  'list_price_cents',
  'coupon_code',
  'discount_amount_cents',
  'amount_due_cents',
  'payment_status',
  'linkedin_import_consent',
  'terms_version_agreed',
  'privacy_version_agreed',
  'background_check_consent',
  'reviewed_by',
  'reviewed_at',
  'rejection_reason',
  'send_back_comments',
  'review_comments',
  'created_at',
  'updated_at',
] as const;

// Every column aliased to its AdminApplicationListItemDto camelCase name — listForReview()
// returns this cast straight to the DTO with no manual row mapping, unlike the rest of this
// file, so an unaliased column here silently comes back undefined on the DTO.
const ADMIN_LIST_COLUMNS = [
  'id',
  'status',
  'firstName:first_name',
  'lastName:last_name',
  'contactEmail:contact_email',
  'workEmail:work_email',
  'phoneCountryCode:phone_country_code',
  'phone',
  'linkedinUrl:linkedin_url',
  'yearsOfExperience:years_of_experience',
  'country',
  'state',
  'selectedTier:selected_tier',
  'billingPeriod:billing_period',
  'amountDueCents:amount_due_cents',
  'paymentStatus:payment_status',
  'createdAt:created_at',
  // Only ever set when status is 'rejected'.
  'rejectionReason:rejection_reason',
  // Raw {serviceId, priority, customLabel}[] — resolved to full ServicePreference (with
  // name/category) in the service layer, same as the applicant-facing ApplicationDto.
  'servicePreferences:service_preferences',
] as const;

type ApplicationTableRow = Database['public']['Tables']['membership_applications']['Row'];

/** One stored entry of membership_applications.documents (see ApplicationsService.uploadFile). */
export interface ApplicationDocumentRow {
  id: string;
  filename: string;
  path: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

// The JSONB columns, typed as the API writes them (validated by UpdateApplicationDto on the way
// in) — the generated types only know them as `Json`.
interface ApplicationJsonColumns {
  work_experiences: WorkExperienceInput[];
  educations: EducationInput[];
  peer_references: PeerReferenceInput[];
  documents: ApplicationDocumentRow[];
  service_preferences: ServicePreferenceInput[];
  review_comments: ApplicationReviewCommentDto[];
}

/** A membership_applications row as APPLICATION_ROW_COLUMNS selects it. */
export type ApplicationRow = Omit<
  Pick<ApplicationTableRow, (typeof APPLICATION_ROW_COLUMNS)[number]>,
  keyof ApplicationJsonColumns
> &
  ApplicationJsonColumns;

/** A row as ADMIN_LIST_COLUMNS selects it — already camelCase (aliased in the select). */
export type AdminApplicationListRow = Omit<AdminApplicationListItemDto, 'servicePreferences'> & {
  servicePreferences: ServicePreferenceInput[];
};

// membership_applications' write shape is built from a runtime column-name map
// (WRITABLE_COLUMNS in applications.service.ts), not literal properties, so insert/update here
// stay loosely typed and are cast to the generated shape at the Supabase call site instead.
type MembershipApplicationInsert = Database['public']['Tables']['membership_applications']['Insert'];
type MembershipApplicationUpdate = Database['public']['Tables']['membership_applications']['Update'];

export type MemberProfileInsert = Database['public']['Tables']['member_profiles']['Insert'];

export interface ServiceDetail {
  name: string;
  categoryId: string;
  categoryName: string;
  serviceLineId: string;
  serviceLineName: string;
  isCustom: boolean;
  isActive: boolean;
}

@Injectable()
export class ApplicationsRepository {
  constructor(private readonly supabase: SupabaseService) {}

  private membershipApplications() {
    return this.supabase.db.from('membership_applications');
  }

  private memberProfiles() {
    return this.supabase.db.from('member_profiles');
  }

  private memberServices() {
    return this.supabase.db.from('member_services');
  }

  private profiles() {
    return this.supabase.db.from('profiles');
  }

  private services() {
    return this.supabase.db.from('services');
  }

  private categories() {
    return this.supabase.db.from('categories');
  }

  private serviceLines() {
    return this.supabase.db.from('service_lines');
  }

  async findLatestByApplicant(userId: string): Promise<ApplicationRow | null> {
    const { data, error } = await this.membershipApplications()
      .select(APPLICATION_ROW_COLUMNS.join(', '))
      .eq('applicant_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new InternalServerErrorException('Failed to load application.');
    return data as unknown as ApplicationRow | null;
  }

  // Returns null on error, same as when no draft exists.
  async findLatestForUpload(userId: string): Promise<ApplicationRow | null> {
    const { data, error } = await this.membershipApplications()
      .select(APPLICATION_ROW_COLUMNS.join(', '))
      .eq('applicant_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) return null;
    return data as unknown as ApplicationRow | null;
  }

  async insert(row: Record<string, unknown>): Promise<ApplicationRow> {
    const { data: saved, error } = await this.membershipApplications()
      .insert(row as MembershipApplicationInsert)
      .select(APPLICATION_ROW_COLUMNS.join(', '))
      .single();

    // 23505 = membership_applications_one_open_per_applicant: a concurrent request already
    // created this applicant's open application — the caller should reload and retry.
    if (error?.code === '23505') {
      throw new ConflictException({
        code: 'APPLICATION_ALREADY_OPEN',
        message: 'You already have an open application — reload and try again.',
      });
    }
    if (error || !saved) throw new InternalServerErrorException('Failed to save application.');
    return saved as unknown as ApplicationRow;
  }

  // Returned applications use the version read before validation. This prevents a stale
  // save or upload from writing over a later edit or a later round of review.
  async updateById(id: string, patch: Record<string, unknown>, returnedVersion?: string): Promise<ApplicationRow> {
    return this.updateEditable(id, patch, 'Failed to save application.', returnedVersion);
  }

  private async updateEditable(
    id: string,
    patch: Record<string, unknown>,
    failure: string,
    returnedVersion?: string
  ): Promise<ApplicationRow> {
    const query = this.membershipApplications()
      .update(patch as MembershipApplicationUpdate)
      .eq('id', id)
      .eq('status', returnedVersion === undefined ? 'draft' : 'sent_back');
    if (returnedVersion !== undefined) query.eq('updated_at', returnedVersion);
    const { data: saved, error } = await query.select(APPLICATION_ROW_COLUMNS.join(', ')).maybeSingle();

    if (error) throw new InternalServerErrorException(failure);
    if (!saved) {
      throw new ConflictException({
        code: 'APPLICATION_LOCKED',
        message: 'This application was submitted or decided in the meantime — reload it.',
      });
    }
    return saved as unknown as ApplicationRow;
  }

  async findByIdForReview(id: string): Promise<ApplicationRow> {
    const { data, error } = await this.membershipApplications()
      .select(APPLICATION_ROW_COLUMNS.join(', '))
      .eq('id', id)
      .maybeSingle();

    if (error) throw new InternalServerErrorException('Failed to load application.');
    if (!data)
      throw new NotFoundException({
        code: 'APPLICATION_NOT_FOUND',
        message: 'Application not found.',
      });
    return data as unknown as ApplicationRow;
  }

  // Records a review decision only if the application is still awaiting one — a conditional
  // update, so two concurrent reviews can't both win. False when another review got there first.
  async claimForDecision(id: string, patch: MembershipApplicationUpdate, version: string): Promise<boolean> {
    const { data, error } = await this.membershipApplications()
      .update(patch)
      .eq('id', id)
      .in('status', REVIEWABLE_STATUSES)
      .eq('updated_at', version)
      .select('id');
    if (error) throw new InternalServerErrorException('Failed to record review decision.');
    return (data ?? []).length > 0;
  }

  // Undoes claimForDecision when provisioning the member fails part-way (see reviewApplication).
  async revertDecision(id: string, previousStatus: ApplicationStatus): Promise<void> {
    const { error } = await this.membershipApplications()
      .update({ status: previousStatus, reviewed_by: null, reviewed_at: null })
      .eq('id', id);
    if (error) throw new InternalServerErrorException('Failed to revert review decision.');
  }

  // Rollback of a half-provisioned approval; member_services rows cascade with the profile.
  async deleteMemberProfile(profileId: string): Promise<void> {
    const { error } = await this.memberProfiles().delete().eq('profile_id', profileId);
    if (error) throw new InternalServerErrorException('Failed to remove member profile.');
  }

  // Same mechanism events/articles use for their own slugs — kebab-case, `-2`/`-3`/... suffix on
  // collision against member_profiles.slug.
  async findUniqueMemberSlug(name: string): Promise<string> {
    return generateUniqueSlug(this.supabase.db, 'member_profiles', name, 'member');
  }

  async insertMemberProfile(row: MemberProfileInsert): Promise<void> {
    const { error } = await this.memberProfiles().insert(row);
    // A slug race on insert: SlugTakenException so the approval regenerates and retries.
    if (isSlugUniqueViolation(error))
      throw new SlugTakenException('MEMBER_SLUG_TAKEN', 'Member profile slug already exists.');
    if (error) throw new InternalServerErrorException('Failed to provision member profile.');
  }

  async insertMemberServices(
    rows: { member_id: string; service_id: string; custom_label: string | null }[]
  ): Promise<void> {
    const { error } = await this.memberServices().insert(rows);
    if (error) throw new InternalServerErrorException('Failed to provision member services.');
  }

  // Names are passed only when the admin corrected them on approval — the account row is where a
  // member's displayed name lives.
  async promoteToMember(applicantId: string, names?: { firstName: string; lastName: string }): Promise<void> {
    const patch = names
      ? {
          role: 'member' as const,
          first_name: names.firstName,
          last_name: names.lastName,
          initials: `${names.firstName[0] ?? ''}${names.lastName[0] ?? ''}`.toUpperCase(),
        }
      : { role: 'member' as const };
    const { error } = await this.profiles().update(patch).eq('id', applicantId);
    if (error) throw new InternalServerErrorException('Failed to promote applicant to member.');
  }

  // 🛡️ manageApplications — lighter column set than APPLICATION_ROW_COLUMNS for the list view.
  // service_preferences comes back raw ({serviceId, priority, customLabel}[]) — the service layer
  // resolves it to the full ServicePreference shape, same as ApplicationDto.
  async listForReview(status?: ApplicationStatus): Promise<AdminApplicationListRow[]> {
    let query = this.membershipApplications()
      .select(ADMIN_LIST_COLUMNS.join(', '))
      .order('created_at', { ascending: false })
      .limit(MAX_LIST_ROWS);

    // Unfiltered default is every status — the admin UI's own status filter (client-side) is what
    // narrows this down; the backend no longer pre-excludes 'draft'/'approved' rows (changed
    // 2026-09-27, see docs/rest-api.md).
    if (status) query = query.eq('status', status);

    const { data, error } = await query;
    if (error) throw new InternalServerErrorException('Failed to load applications.');
    return (data ?? []) as unknown as AdminApplicationListRow[];
  }

  async findServiceDetails(ids: string[]): Promise<Map<string, ServiceDetail>> {
    const uniqueIds = [...new Set(ids)];
    if (uniqueIds.length === 0) return new Map();

    const { data: services, error: servicesError } = await this.services()
      .select('id, name, category_id, is_custom, is_active')
      .in('id', uniqueIds);
    if (servicesError) throw new InternalServerErrorException('Failed to resolve services.');

    const categoryIds = [...new Set((services ?? []).map((s) => s.category_id as string))];
    const categoryById = new Map<string, { name: string; serviceLineId: string }>();
    if (categoryIds.length > 0) {
      const { data: categories, error: categoriesError } = await this.categories()
        .select('id, name, service_line_id')
        .in('id', categoryIds);
      if (categoriesError) throw new InternalServerErrorException('Failed to resolve categories.');
      for (const c of categories ?? [])
        categoryById.set(c.id as string, { name: c.name as string, serviceLineId: c.service_line_id as string });
    }

    // Service names repeat across categories, so callers show the full service line › category path.
    const lineIds = [...new Set([...categoryById.values()].map((c) => c.serviceLineId))];
    const lineNameById = new Map<string, string>();
    if (lineIds.length > 0) {
      const { data: lines, error: linesError } = await this.serviceLines().select('id, name').in('id', lineIds);
      if (linesError) throw new InternalServerErrorException('Failed to resolve service lines.');
      for (const l of lines ?? []) lineNameById.set(l.id as string, l.name as string);
    }

    return new Map(
      (services ?? []).map((s) => {
        const category = categoryById.get(s.category_id as string);
        return [
          s.id as string,
          {
            name: s.name as string,
            categoryId: s.category_id as string,
            categoryName: category?.name ?? 'Unknown',
            serviceLineId: category?.serviceLineId ?? '',
            serviceLineName: (category && lineNameById.get(category.serviceLineId)) ?? 'Unknown',
            isCustom: s.is_custom as boolean,
            isActive: s.is_active as boolean,
          },
        ];
      })
    );
  }

  // Reads the `picture` claim off the caller's linked LinkedIn OAuth identity, if any — via the
  // Admin API (service-role only), not a table select; Supabase stores identities on auth.users,
  // not in a public-schema table this client can query directly.
  // Whether the account has a LinkedIn identity linked (Auth Admin API, like the picture below).
  async hasLinkedInIdentity(userId: string): Promise<boolean> {
    const { data, error } = await this.supabase.db.auth.admin.getUserById(userId);
    if (error || !data.user) throw new InternalServerErrorException('Failed to check linked accounts.');
    return (data.user.identities ?? []).some((i) => i.provider === 'linkedin_oidc');
  }

  async findLinkedInPictureUrl(userId: string): Promise<string | null> {
    const { data, error } = await this.supabase.db.auth.admin.getUserById(userId);
    if (error || !data.user) return null;
    const identity = data.user.identities?.find((i) => i.provider === 'linkedin_oidc');
    const picture = identity?.identity_data?.picture;
    return typeof picture === 'string' ? picture : null;
  }

  // Applicant photo — public application-assets bucket (it becomes the member's directory photo).
  async uploadPhoto(path: string, buffer: Buffer, contentType: string): Promise<void> {
    const { error } = await this.supabase.db.storage
      .from(PHOTO_BUCKET)
      .upload(path, buffer, { contentType, upsert: true });
    if (error) throw new InternalServerErrorException('Failed to store file.');
  }

  // Vetting documents (CVs, certificates, ID) — private bucket, never a public URL.
  async uploadDocument(path: string, buffer: Buffer, contentType: string): Promise<void> {
    const { error } = await this.supabase.db.storage
      .from(DOCUMENT_BUCKET)
      .upload(path, buffer, { contentType, upsert: false });
    if (error) throw new InternalServerErrorException('Failed to store file.');
  }

  // Short-lived read URLs for vetting documents, keyed by path. Documents uploaded before the
  // private bucket existed live under `members/application/…` in the public bucket; those are
  // still signed from there.
  async createSignedDocumentUrls(paths: string[], expiresInSeconds: number): Promise<Record<string, string>> {
    const urls: Record<string, string> = {};
    const unique = [...new Set(paths)];
    const byBucket = new Map<string, string[]>();
    for (const path of unique) {
      const bucket = path.startsWith(LEGACY_DOCUMENT_PREFIX) ? PHOTO_BUCKET : DOCUMENT_BUCKET;
      byBucket.set(bucket, [...(byBucket.get(bucket) ?? []), path]);
    }
    for (const [bucket, bucketPaths] of byBucket) {
      const { data, error } = await this.supabase.db.storage
        .from(bucket)
        .createSignedUrls(bucketPaths, expiresInSeconds);
      if (error) throw new InternalServerErrorException('Failed to sign document URLs.');
      for (const entry of data ?? []) {
        if (entry.path && entry.signedUrl && !entry.error) urls[entry.path] = entry.signedUrl;
      }
    }
    return urls;
  }

  async saveUploadReference(
    id: string,
    patch: Record<string, unknown>,
    returnedVersion?: string
  ): Promise<ApplicationRow> {
    return this.updateEditable(id, patch, 'Failed to save upload reference.', returnedVersion);
  }

  // 🛡️ Admin photo replacement during review — the one admin write to a submitted application
  // besides the decision itself. updated_at is set explicitly: photoUrl's cache-buster reads it.
  async setPhotoForReview(id: string, path: string): Promise<ApplicationRow> {
    const { data, error } = await this.membershipApplications()
      .update({ photo_path: path, updated_at: new Date().toISOString() } as MembershipApplicationUpdate)
      .eq('id', id)
      .in('status', ['submitted', 'under_review'])
      .select(APPLICATION_ROW_COLUMNS.join(', '))
      .maybeSingle();
    if (error) throw new InternalServerErrorException('Failed to save the photo.');
    if (!data) {
      throw new ConflictException({
        code: 'APPLICATION_NOT_REVIEWABLE',
        message: 'Only a submitted or under-review application can be reviewed.',
      });
    }
    return data as unknown as ApplicationRow;
  }

  // application-assets is a public bucket — this is a plain, permanent URL, not a signed one.
  // No network call, no expiry, safe to call on every read. Photos only — never documents.
  getPublicUrl(path: string): string {
    const { data } = this.supabase.db.storage.from(PHOTO_BUCKET).getPublicUrl(path);
    return data.publicUrl;
  }
}
