import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApplicationsService } from '../../src/applications/applications.service';
import { ApplicationsRepository, type ApplicationRow, type ServiceDetail } from '../../src/applications/applications.repository';
import { LinkedInImportProvider } from '../../src/applications/linkedin-import/linkedin-import.provider';
import { ConsentPoliciesService } from '../../src/consent-policies/consent-policies.service';
import { EmailService } from '../../src/email/email.service';
import type { AuthenticatedUser } from '../../src/auth/types/auth.types';
vi.mock('../../src/config/env', () => ({
  env: () => ({ SITE_LAUNCHED: process.env.SITE_LAUNCHED, GROWXQ_LAUNCH_MODE: process.env.GROWXQ_LAUNCH_MODE }),
}));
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
    updated_at: '2026-12-05T00:00:00.000Z',
  } as unknown as ApplicationRow;
  const submitted = { ...draft, status: 'submitted' } as unknown as ApplicationRow;
  const repo = {
    findLatestByApplicant: vi.fn().mockResolvedValue(draft),
    hasLinkedInIdentity: vi.fn().mockResolvedValue(true),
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
    claimForDecision: vi.fn<ApplicationsRepository['claimForDecision']>().mockResolvedValue(true),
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
describe('application submission emails', () => {
  it.each([
    ['false', 'founding_application_submitted'],
    ['true', 'application_submitted'],
  ])('chooses the automation when SITE_LAUNCHED=%s', async (flag, key) => {
    vi.stubEnv('SITE_LAUNCHED', flag);
    const { service, email, repo } = setup();
    const result = await service.saveOrSubmit(user, { status: 'submitted', backgroundCheckConsent: true });
    expect(result.status).toBe('submitted');
    expect(email.enqueueAutomation).toHaveBeenCalledWith(
      key,
      { profileId: user.id, workEmail: 'jane@work.example' },
      { idempotencyKey: `${key}:application-1` }
    );
    expect(repo.updateById.mock.invocationCallOrder[0]).toBeLessThan(
      email.enqueueAutomation.mock.invocationCallOrder[0]
    );
  });
  it('keeps a saved submission successful when enqueue fails or the automation is disabled', async () => {
    const { service, email } = setup();
    email.enqueueAutomation.mockRejectedValueOnce(new Error('queue unavailable'));
    await expect(
      service.saveOrSubmit(user, { status: 'submitted', backgroundCheckConsent: true })
    ).resolves.toMatchObject({ status: 'submitted' });
    email.enqueueAutomation.mockResolvedValue('disabled');
    await expect(
      service.saveOrSubmit(user, { status: 'submitted', backgroundCheckConsent: true })
    ).resolves.toMatchObject({ status: 'submitted' });
  });
  it('does not enqueue drafts or failed database writes', async () => {
    const { service, email, repo } = setup();
    await service.saveOrSubmit(user, { status: 'draft' });
    expect(email.enqueueAutomation).not.toHaveBeenCalled();
    repo.updateById.mockRejectedValue(new Error('save failed'));
    await expect(service.saveOrSubmit(user, { status: 'submitted', backgroundCheckConsent: true })).rejects.toThrow(
      'save failed'
    );
    expect(email.enqueueAutomation).not.toHaveBeenCalled();
  });
});

describe('GrowXQ launch submissions', () => {
  const submission = { status: 'submitted', backgroundCheckConsent: true } as const;

  it.each([undefined, '', 'INVALID'])('rejects the submission without a valid launch code (%s)', async (couponCode) => {
    vi.stubEnv('GROWXQ_LAUNCH_MODE', 'true');
    const { service, repo } = setup();
    await expect(service.saveOrSubmit(user, { ...submission, couponCode })).rejects.toMatchObject({
      response: { code: couponCode ? 'COUPON_INVALID' : 'COUPON_REQUIRED' },
    });
    expect(repo.updateById).not.toHaveBeenCalled();
  });

  it('waives the first year, accepts empty references and queues the GrowXQ founding confirmation', async () => {
    vi.stubEnv('GROWXQ_LAUNCH_MODE', 'true');
    vi.stubEnv('SITE_LAUNCHED', 'true');
    const { service, email, repo } = setup();
    const result = await service.saveOrSubmit(user, {
      ...submission,
      couponCode: ' launch100 ',
      billingPeriod: 'monthly',
      peerReferences: [],
    });
    expect(result).toMatchObject({
      status: 'submitted',
      billingPeriod: 'annual',
      amountDueCents: 0,
      paymentStatus: 'waived',
      couponCode: 'LAUNCH100',
    });
    expect(repo.promoteToMember).not.toHaveBeenCalled();
    expect(email.enqueueAutomation).toHaveBeenCalledWith(
      'founding_application_submitted',
      { profileId: user.id, workEmail: 'jane@work.example' },
      { idempotencyKey: 'founding_application_submitted:application-1' }
    );
  });
});

const reviewer = {
  id: 'admin-1',
  email: 'admin@example.com',
  role: 'admin',
  status: 'active',
  memberStatus: null,
  firstName: 'Ada',
  lastName: 'Min',
} satisfies AuthenticatedUser;

describe('application review emails', () => {
  it('requires a nonblank Send Back comment before changing the application', async () => {
    const { service, repo, email } = setup();
    const request = { status: 'sent_back', sendBackComments: '   ' } as const;
    await expect(service.reviewApplication('application-1', reviewer, request)).rejects.toMatchObject({
      response: { code: 'SEND_BACK_COMMENTS_REQUIRED' },
    });
    expect(repo.claimForDecision).not.toHaveBeenCalled();
    expect(email.enqueueAutomation).not.toHaveBeenCalled();
  });

  it('sends one notification for each successful Send Back decision', async () => {
    const { service, repo, email } = setup();
    const request = {
      status: 'sent_back',
      sendBackComments: '  Update your reference.\r\nAdd dates <if known> & a title.  ',
    } as const;
    await expect(service.reviewApplication('application-1', reviewer, request)).resolves.toEqual({
      status: 'sent_back',
    });
    expect(repo.claimForDecision.mock.calls[0][1]).toMatchObject({
      status: 'sent_back',
      send_back_comments: 'Update your reference.\r\nAdd dates <if known> & a title.',
      reviewed_by: reviewer.id,
    });
    repo.claimForDecision.mockResolvedValueOnce(false);
    await expect(service.reviewApplication('application-1', reviewer, request)).rejects.toThrow();
    expect(email.enqueueAutomation).toHaveBeenCalledTimes(1);
    const submitted = await repo.findByIdForReview();
    repo.findByIdForReview.mockResolvedValue({ ...submitted, updated_at: '2026-12-05T01:00:00.000Z' });
    await service.reviewApplication('application-1', reviewer, { ...request, sendBackComments: 'Confirm your phone.' });
    const [first, second] = email.enqueueAutomation.mock.calls;
    expect(first.slice(0, 2)).toEqual([
      'application_sent_back',
      { profileId: user.id, workEmail: 'jane@work.example' },
    ]);
    expect(first[2].variables).toEqual({
      REVIEW_COMMENTS: 'Update your reference.<br />Add dates &lt;if known&gt; &amp; a title.',
    });
    expect(second[2].variables).toEqual({ REVIEW_COMMENTS: 'Confirm your phone.' });
    expect(first[2].idempotencyKey).not.toEqual(second[2].idempotencyKey);
  });

  it.each([
    ['a newline', 'a'.repeat(999) + '\n' + 'b'.repeat(1000), 'a'.repeat(999) + '<br />'],
    ['HTML entities', '&'.repeat(2000), '&amp;'],
  ])('keeps the full comment on the application when %s makes the email too long', async (_, comment, prefix) => {
    const { service, repo, email } = setup();
    await service.reviewApplication('application-1', reviewer, { status: 'sent_back', sendBackComments: comment });

    expect(repo.claimForDecision.mock.calls[0][1].send_back_comments).toBe(comment);
    const preview = email.enqueueAutomation.mock.calls[0][2].variables?.REVIEW_COMMENTS ?? '';
    expect(preview.length).toBeLessThanOrEqual(2000);
    expect(preview).toContain(prefix);
    expect(preview).toMatch(/… Sign in to read the full comment\.$/);
    expect(preview).not.toMatch(/&(?!amp;|lt;|gt;)|<(?!br \/>)/);
  });

  it('saves and resubmits a returned application in place', async () => {
    const { service, repo } = setup();
    const draft = await repo.findLatestByApplicant();
    const reviewComment = {
      comment: 'Update your bio.',
      status: 'open',
      requestedAt: '2026-12-05T01:00:00.000Z',
      resolvedAt: null,
    } as const;
    const returned = {
      ...draft,
      status: 'sent_back',
      send_back_comments: reviewComment.comment,
      review_comments: [reviewComment],
    } as const;
    repo.findLatestByApplicant.mockResolvedValue(returned);
    repo.updateById.mockImplementation(async (_id, patch) => ({ ...returned, ...patch }));
    await expect(service.saveOrSubmit(user, { status: 'draft', bio: 'Revised bio.' })).resolves.toMatchObject({
      id: draft.id,
      status: 'sent_back',
      bio: 'Revised bio.',
      sendBackComments: 'Update your bio.',
      reviewComments: [reviewComment],
    });
    expect(repo.updateById).toHaveBeenCalledWith(
      draft.id,
      expect.objectContaining({ bio: 'Revised bio.' }),
      returned.updated_at
    );
    await expect(
      service.saveOrSubmit(user, { status: 'submitted', backgroundCheckConsent: true })
    ).resolves.toMatchObject({ id: draft.id, status: 'submitted' });
  });

  it('enqueues application_approved to the applicant on approval', async () => {
    const { service, email } = setup();
    const result = await service.reviewApplication('application-1', reviewer, {
      status: 'approved',
      approvedServiceId: 'service-1',
      memberTier: 'budding_entrepreneur',
    });
    expect(result.status).toBe('approved');
    expect(email.enqueueAutomation).toHaveBeenCalledWith(
      'application_approved',
      { profileId: user.id, workEmail: 'jane@work.example' },
      { idempotencyKey: 'application_approved:application-1' }
    );
  });
  it('enqueues application_rejected with the rejection reason on rejection', async () => {
    const { service, email } = setup();
    const result = await service.reviewApplication('application-1', reviewer, {
      status: 'rejected',
      rejectionReason: 'Peer references could not be verified.',
    });
    expect(result.status).toBe('rejected');
    expect(email.enqueueAutomation).toHaveBeenCalledWith(
      'application_rejected',
      { profileId: user.id, workEmail: 'jane@work.example' },
      {
        idempotencyKey: 'application_rejected:application-1',
        variables: { REASON: 'Peer references could not be verified.' },
      }
    );
  });
  it('still approves/rejects when the decision email fails to enqueue', async () => {
    const { service, email } = setup();
    email.enqueueAutomation.mockRejectedValueOnce(new Error('queue unavailable'));
    await expect(
      service.reviewApplication('application-1', reviewer, {
        status: 'approved',
        approvedServiceId: 'service-1',
        memberTier: 'budding_entrepreneur',
      })
    ).resolves.toMatchObject({ status: 'approved' });
  });
});
