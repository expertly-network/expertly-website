import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApplicationsService } from '../../src/applications/applications.service';
import { ApplicationsRepository, type ApplicationRow, type ServiceDetail } from '../../src/applications/applications.repository';
import { LinkedInImportProvider } from '../../src/applications/linkedin-import/linkedin-import.provider';
import { ConsentPoliciesService } from '../../src/consent-policies/consent-policies.service';
import { EmailService } from '../../src/email/email.service';
import type { AuthenticatedUser } from '../../src/auth/types/auth.types';
vi.mock('../../src/config/env', () => ({ env: () => ({ SITE_LAUNCHED: process.env.SITE_LAUNCHED }) }));
afterEach(() => vi.unstubAllEnvs());
const user = {
  id: 'profile-1',
  email: 'alex@example.com',
  role: 'client',
  status: 'active',
  memberStatus: null,
  firstName: 'Alex',
  lastName: 'Morgan',
} satisfies AuthenticatedUser;
function setup() {
  const draft = {
    id: 'application-1',
    applicant_id: user.id,
    status: 'draft',
    first_name: 'Alex',
    last_name: 'Morgan',
    contact_email: user.email,
    work_email: 'jane@work.example',
    phone: '9876543210',
    country: 'Other',
    state: 'Other',
    city: 'Other',
    region: null,
    linkedin_url: 'https://linkedin.com/in/example',
    bio: 'A professional biography.',
    years_of_experience: 10,
    rate_min_cents: 2000,
    rate_max_cents: 10000,
    billing_period: 'annual',
    terms_version_agreed: 'terms-v1',
    privacy_version_agreed: 'privacy-v1',
    work_experiences: [
      {
        title: 'Partner',
        company: 'Example',
        companyUrl: 'https://example.com',
        firmSize: '1-10',
        startYear: 2020,
        isCurrent: true,
      },
    ],
    educations: [{ institution: 'University', degree: 'Degree' }],
    service_preferences: [{ serviceId: 'service-1', priority: 1 }],
    peer_references: [
      { name: 'A', relationship: 'Peer', email: 'a@example.com' },
      { name: 'B', relationship: 'Peer', email: 'b@example.com' },
    ],
    documents: [],
  } as unknown as ApplicationRow;
  const submitted = { ...draft, status: 'submitted' } as unknown as ApplicationRow;
  const repo = {
    findLatestByApplicant: vi.fn().mockResolvedValue(draft),
    hasLinkedInIdentity: vi.fn().mockResolvedValue(false),
    updateById: vi.fn(async (_id: string, patch: Partial<ApplicationRow>) => ({ ...draft, ...patch })),
    findServiceDetails: vi.fn().mockResolvedValue(
      new Map<string, ServiceDetail>([
        [
          'service-1',
          {
            name: 'Benchmarking',
            categoryId: 'category-1',
            categoryName: 'Transfer Pricing',
            serviceLineId: 'service-line-1',
            serviceLineName: 'Tax',
            isCustom: false,
            isActive: true,
          },
        ],
      ])
    ),
    createSignedDocumentUrls: vi.fn().mockResolvedValue({}),
    findByIdForReview: vi.fn().mockResolvedValue(submitted),
    claimForDecision: vi.fn().mockResolvedValue(true),
    findUniqueMemberSlug: vi.fn().mockResolvedValue('alex-morgan'),
    insertMemberProfile: vi.fn().mockResolvedValue(undefined),
    insertMemberServices: vi.fn().mockResolvedValue(undefined),
    promoteToMember: vi.fn().mockResolvedValue(undefined),
    revertDecision: vi.fn().mockResolvedValue(undefined),
    deleteMemberProfile: vi.fn().mockResolvedValue(undefined),
  };
  const consent = {
    getActiveVersionIds: vi.fn().mockResolvedValue({
      'user-agreement': 'terms-v1',
      'privacy-policy': 'privacy-v1',
      'cookie-policy': 'cookie-v1',
    }),
  };
  const email = { enqueueAutomation: vi.fn().mockResolvedValue('queued') };
  return {
    repo,
    email,
    service: new ApplicationsService(
      repo as unknown as ApplicationsRepository,
      {} as LinkedInImportProvider,
      consent as unknown as ConsentPoliciesService,
      email as unknown as EmailService
    ),
  };
}
// Connecting LinkedIn is optional since 2026-12-05 (docs/auth.md Part 1b): email-only applicants
// can submit, and reviewers see a `linkedinConnected` flag on the admin detail view instead.
describe('LinkedIn connection is optional', () => {
  it('submits an application from an applicant with no LinkedIn identity', async () => {
    const { service } = setup();
    const result = await service.saveOrSubmit(user, { status: 'submitted', backgroundCheckConsent: true });
    expect(result.status).toBe('submitted');
    expect(result.linkedinConnected).toBeUndefined();
  });

  it.each([true, false])('reports linkedinConnected=%s on the admin detail view', async (connected) => {
    const { service, repo } = setup();
    repo.hasLinkedInIdentity.mockResolvedValue(connected);
    const dto = await service.getForReview('application-1');
    expect(repo.hasLinkedInIdentity).toHaveBeenCalledWith(user.id);
    expect(dto.linkedinConnected).toBe(connected);
  });

  it('leaves the flag out instead of failing when the identity lookup errors', async () => {
    const { service, repo } = setup();
    repo.hasLinkedInIdentity.mockRejectedValue(new Error('auth admin down'));
    const dto = await service.getForReview('application-1');
    expect(dto.linkedinConnected).toBeUndefined();
    expect(dto.id).toBe('application-1');
  });
});
