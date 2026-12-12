import { describe, expect, it, vi, type Mock } from 'vitest';
import type { AdminAccessService } from '../../src/auth/admin-access.service';
import type { AuthenticatedUser } from '../../src/auth/types/auth.types';
import type {
  MemberProfileDetailRow,
  MembersRepository,
  ProfileIdentityRow,
} from '../../src/members/members.repository';
import { MembersService } from '../../src/members/members.service';

const MEMBER_ID = '22222222-2222-4222-8222-222222222222';
const OTHER_MEMBER_ID = '33333333-3333-4333-8333-333333333333';
const VIEWER_ID = '44444444-4444-4444-8444-444444444444';

function detailRow(overrides: Partial<MemberProfileDetailRow> = {}): MemberProfileDetailRow {
  return {
    profile_id: MEMBER_ID,
    slug: 'jane-doe',
    headline: 'CA',
    bio: 'Bio',
    firm_name: 'Doe & Co',
    region: null,
    country: 'IN',
    state: null,
    city: 'Mumbai',
    years_of_experience: 10,
    rate_min_cents: null,
    rate_max_cents: null,
    rate_currency: 'INR',
    member_tier: 'standard',
    is_available: true,
    availability_notes: null,
    contact_email: 'jane@doe.co',
    work_email: 'work@doe.co',
    contact_phone: '+91 98765 43210',
    linkedin_url: 'https://linkedin.com/in/jane',
    website: 'https://doe.co',
    is_verified: true,
    contact_verified: false,
    contact_hidden_by_member: false,
    contact_hidden_by_admin: false,
    photo_path: null,
    status: 'active',
    application_id: null,
    membership_started_at: '2026-01-01T00:00:00Z',
    renewal_payment_status: null,
    badges: [],
    work_experiences: [],
    educations: [],
    engagements: [],
    qualifications: [],
    credentials: [],
    testimonials: [],
    awards: [],
    key_clients: [],
    ...overrides,
  } as MemberProfileDetailRow;
}

function identity(overrides: Partial<ProfileIdentityRow> = {}): ProfileIdentityRow {
  return {
    id: MEMBER_ID,
    first_name: 'Jane',
    last_name: 'Doe',
    email: 'jane@login.example',
    avatar_url: null,
    initials: null,
    status: 'active',
    deleted_at: null,
    ...overrides,
  };
}

function viewer(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: VIEWER_ID,
    email: 'viewer@example.com',
    role: 'client',
    status: 'active',
    memberStatus: null,
    firstName: 'V',
    lastName: 'W',
    ...overrides,
  };
}

type RepoMock = { [K in keyof MembersRepository]: Mock };

function setup({
  row = detailRow(),
  account = identity(),
  hasConsultation = false,
  managesMembers = false,
}: {
  row?: MemberProfileDetailRow | null;
  account?: ProfileIdentityRow;
  hasConsultation?: boolean;
  managesMembers?: boolean;
} = {}) {
  const repo = {
    findDetailBySlug: vi.fn().mockResolvedValue(row),
    findDetailByProfileId: vi.fn().mockResolvedValue(row),
    findProfilesByIds: vi.fn().mockResolvedValue(new Map([[MEMBER_ID, account]])),
    findMemberServicesByMemberIds: vi.fn().mockResolvedValue(new Map()),
    findSlugAndPhotoByProfileIds: vi.fn().mockResolvedValue(new Map()),
    hasConsultationWith: vi.fn().mockResolvedValue(hasConsultation),
    buildPhotoUrl: vi.fn((path: string) => `https://cdn.test/${path}`),
    applySectionEdit: vi.fn(),
    findProofFileSize: vi.fn(),
    downloadProofFile: vi.fn(),
    uploadPublicAsset: vi.fn(),
    readProofFileHead: vi.fn(),
    recordProfileView: vi.fn().mockResolvedValue(undefined),
    findListedMemberCountries: vi.fn().mockResolvedValue([]),
    findListedMemberServiceIds: vi.fn().mockResolvedValue([]),
    findInterviewExtras: vi.fn().mockResolvedValue({
      verified: true,
      serviceSubtags: [{ serviceId: 's1', subtags: [{ facetValueId: 'f', facet: 'forum', label: 'ITAT' }] }],
    }),
  } as unknown as RepoMock;
  const adminAccess = { hasFreshPermission: vi.fn().mockResolvedValue(managesMembers) };
  const service = new MembersService(
    repo as unknown as MembersRepository,
    adminAccess as unknown as AdminAccessService
  );
  return { service, repo, adminAccess };
}

describe('MembersService.findOneBySlug — contact visibility', () => {
  const CONTACT_HIDDEN = {
    contactEmail: null,
    workEmail: null,
    contactPhone: null,
    linkedinUrl: null,
    contactVisible: false,
  };
  // The personal email is no longer collected or shown (2026-11-15): null even when visible.
  const CONTACT_SHOWN = {
    contactEmail: null,
    workEmail: 'work@doe.co',
    contactPhone: '+91 98765 43210',
    linkedinUrl: 'https://linkedin.com/in/jane',
    contactVisible: true,
  };

  it('shows contact details to the owner', async () => {
    const { service, adminAccess } = setup();
    const dto = await service.findOneBySlug(
      'jane-doe',
      viewer({ id: MEMBER_ID, role: 'member', memberStatus: 'active' })
    );
    expect(dto).toMatchObject(CONTACT_SHOWN);
    expect(adminAccess.hasFreshPermission).not.toHaveBeenCalled();
  });

  it('shows them to an admin with manageMembers (fresh check)', async () => {
    const { service, adminAccess } = setup({ managesMembers: true });
    const admin = viewer({ role: 'admin' });
    expect(await service.findOneBySlug('jane-doe', admin)).toMatchObject(CONTACT_SHOWN);
    expect(adminAccess.hasFreshPermission).toHaveBeenCalledWith(admin, 'manageMembers');
  });

  it('hides them from an admin without manageMembers', async () => {
    const { service } = setup({ managesMembers: false });
    expect(await service.findOneBySlug('jane-doe', viewer({ role: 'admin' }))).toMatchObject(CONTACT_HIDDEN);
  });

  it('shows them to an active member', async () => {
    const { service } = setup();
    expect(await service.findOneBySlug('jane-doe', viewer({ role: 'member', memberStatus: 'active' }))).toMatchObject(
      CONTACT_SHOWN
    );
  });

  it('hides them from a deactivated member', async () => {
    const { service, repo } = setup({ hasConsultation: true });
    expect(
      await service.findOneBySlug('jane-doe', viewer({ role: 'member', memberStatus: 'deactivated' }))
    ).toMatchObject(CONTACT_HIDDEN);
    expect(repo.hasConsultationWith).not.toHaveBeenCalled();
  });

  it('shows them to a client who has sent this member a consultation request', async () => {
    const { service, repo } = setup({ hasConsultation: true });
    expect(await service.findOneBySlug('jane-doe', viewer())).toMatchObject(CONTACT_SHOWN);
    expect(repo.hasConsultationWith).toHaveBeenCalledWith(VIEWER_ID, MEMBER_ID);
  });

  it('hides them from a client without a consultation', async () => {
    const { service } = setup({ hasConsultation: false });
    expect(await service.findOneBySlug('jane-doe', viewer())).toMatchObject(CONTACT_HIDDEN);
  });

  describe('hidden by the member or an admin', () => {
    it.each<[string, Partial<MemberProfileDetailRow>]>([
      ['the member', { contact_hidden_by_member: true }],
      ['an admin', { contact_hidden_by_admin: true }],
    ])('hides them from an active member and a consultation client when %s hid them', async (_who, patch) => {
      const { service } = setup({ row: detailRow(patch), hasConsultation: true });
      const member = await service.findOneBySlug('jane-doe', viewer({ role: 'member', memberStatus: 'active' }));
      expect(member).toMatchObject({ ...CONTACT_HIDDEN, contactHidden: true, contactHiding: null });
      expect(await service.findOneBySlug('jane-doe', viewer())).toMatchObject({
        ...CONTACT_HIDDEN,
        contactHidden: true,
      });
    });

    it('still shows them to the owner, saying which switch hid them', async () => {
      const { service } = setup({ row: detailRow({ contact_hidden_by_admin: true }) });
      const dto = await service.findOneBySlug(
        'jane-doe',
        viewer({ id: MEMBER_ID, role: 'member', memberStatus: 'active' })
      );
      expect(dto).toMatchObject({
        ...CONTACT_SHOWN,
        contactHidden: true,
        contactHiding: { byMember: false, byAdmin: true },
      });
    });

    it('still shows them to an admin with manageMembers', async () => {
      const { service } = setup({ row: detailRow({ contact_hidden_by_member: true }), managesMembers: true });
      expect(await service.findOneBySlug('jane-doe', viewer({ role: 'admin' }))).toMatchObject({
        ...CONTACT_SHOWN,
        contactHiding: { byMember: true, byAdmin: false },
      });
    });
  });

  // Guests never reach the service: GET /v1/members/:slug requires a session (see
  // test/route-access.spec.ts), so an anonymous caller gets 401 before any contact logic runs.

  it('strips private proof and client emails for non-privileged viewers', async () => {
    const row = detailRow({
      engagements: [
        {
          id: 'e1',
          clientName: 'Acme',
          clientEmail: 'cfo@acme.com',
          proofAttachments: [{ type: 'file', url: 'p', label: 'l' }],
        },
      ] as unknown as MemberProfileDetailRow['engagements'],
    });
    const { service } = setup({ row });
    const dto = await service.findOneBySlug('jane-doe', viewer({ role: 'member', memberStatus: 'active' }));
    expect(dto.engagements[0]).not.toHaveProperty('clientEmail');
    expect(dto.engagements[0]).not.toHaveProperty('proofAttachments');
  });

  describe('unlisted profiles', () => {
    it.each<[string, Partial<MemberProfileDetailRow>, Partial<ProfileIdentityRow>]>([
      ['a deactivated listing', { status: 'deactivated' } as Partial<MemberProfileDetailRow>, {}],
      ['a suspended account', {}, { status: 'suspended' }],
      ['a soft-deleted account', {}, { deleted_at: '2026-10-01T00:00:00Z' }],
    ])('404s %s for other viewers', async (_label, rowPatch, accountPatch) => {
      const { service } = setup({ row: detailRow(rowPatch), account: identity(accountPatch) });
      await expect(
        service.findOneBySlug('jane-doe', viewer({ role: 'member', memberStatus: 'active' }))
      ).rejects.toMatchObject({ response: { code: 'MEMBER_NOT_FOUND' } });
    });

    it('still serves it to the owner and to a member-managing admin', async () => {
      const unlisted = { row: detailRow({ status: 'deactivated' } as Partial<MemberProfileDetailRow>) };
      await expect(
        setup(unlisted).service.findOneBySlug(
          'jane-doe',
          viewer({ id: MEMBER_ID, role: 'member', memberStatus: 'deactivated' })
        )
      ).resolves.toMatchObject({ slug: 'jane-doe' });
      await expect(
        setup({ ...unlisted, managesMembers: true }).service.findOneBySlug('jane-doe', viewer({ role: 'admin' }))
      ).resolves.toMatchObject({ slug: 'jane-doe' });
    });
  });

  it('includes the interview-verified flag and active sub-tags', async () => {
    const { service } = setup();
    const dto = await service.findOneBySlug('jane-doe', viewer({ role: 'member', memberStatus: 'active' }));
    expect(dto.interviewVerified).toBe(true);
    expect(dto.serviceSubtags[0].subtags[0].label).toBe('ITAT');
  });

  it('404s an unknown slug', async () => {
    const { service } = setup({ row: null });
    await expect(service.findOneBySlug('nope', viewer())).rejects.toMatchObject({
      response: { code: 'MEMBER_NOT_FOUND' },
    });
  });
});

describe('MembersService.saveSection — key-client logos', () => {
  const owner = viewer({ id: MEMBER_ID, role: 'member', memberStatus: 'active' });
  const PNG = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d69c4f0000000049454e44ae426082',
    'hex'
  );

  function setupSave(live: Record<string, unknown>[] = []) {
    return setup({ row: detailRow({ key_clients: live as unknown as MemberProfileDetailRow['key_clients'] }) });
  }

  function savedItems(repo: RepoMock): Record<string, unknown>[] {
    expect(repo.applySectionEdit).toHaveBeenCalledTimes(1);
    return repo.applySectionEdit.mock.calls[0][3] as Record<string, unknown>[];
  }

  it('ignores a client-supplied logoUrl on a new item', async () => {
    const { service, repo } = setupSave();
    await service.saveSection(MEMBER_ID, owner, 'key_clients', [
      { name: 'Acme', logoUrl: 'https://evil.example/tracker.png' },
    ]);
    expect(savedItems(repo)[0]).toMatchObject({ name: 'Acme', logoUrl: null, isVerified: false });
    expect(repo.uploadPublicAsset).not.toHaveBeenCalled();
  });

  it('keeps the live logoUrl of an edited item rather than the payload one', async () => {
    const { service, repo } = setupSave([
      { id: 'k1', name: 'Acme', logoUrl: 'https://cdn.test/members/m/client-logos/old.png', isVerified: true },
    ]);
    await service.saveSection(MEMBER_ID, owner, 'key_clients', [
      { id: 'k1', name: 'Acme Ltd', logoUrl: 'https://evil.example/x.png' },
    ]);
    expect(savedItems(repo)[0]).toMatchObject({
      id: 'k1',
      name: 'Acme Ltd',
      logoUrl: 'https://cdn.test/members/m/client-logos/old.png',
      isVerified: false,
    });
  });

  it("refuses a logoUploadPath that isn't the member's own upload", async () => {
    const { service, repo } = setupSave();
    await expect(
      service.saveSection(MEMBER_ID, owner, 'key_clients', [
        { name: 'Acme', logoUploadPath: `${OTHER_MEMBER_ID}/1698765432101-logo.png` },
      ])
    ).rejects.toMatchObject({ response: { code: 'UPLOAD_NOT_OWNED' } });
    expect(repo.downloadProofFile).not.toHaveBeenCalled();
    expect(repo.applySectionEdit).not.toHaveBeenCalled();
  });

  it.each([
    `${MEMBER_ID}/../${OTHER_MEMBER_ID}/1-logo.png`,
    `${MEMBER_ID}/1-%2e%2e-logo.png`,
    `${MEMBER_ID}/x/1-logo.png`,
  ])('refuses a traversal-shaped path %j', async (logoUploadPath) => {
    const { service } = setupSave();
    await expect(
      service.saveSection(MEMBER_ID, owner, 'key_clients', [{ name: 'Acme', logoUploadPath }])
    ).rejects.toMatchObject({ response: { code: 'UPLOAD_NOT_OWNED' } });
  });

  it('publishes an owned PNG upload and points logoUrl at the public copy', async () => {
    const { service, repo } = setupSave();
    repo.readProofFileHead.mockResolvedValue({ head: PNG, size: PNG.length });
    repo.findProofFileSize.mockResolvedValue(PNG.length);
    repo.downloadProofFile.mockResolvedValue(PNG);
    await service.saveSection(MEMBER_ID, owner, 'key_clients', [
      { name: 'Acme', logoUrl: 'https://evil.example/x.png', logoUploadPath: `${MEMBER_ID}/1698765432101-logo.png` },
    ]);
    const [publicPath, , mime] = repo.uploadPublicAsset.mock.calls[0] as [string, Buffer, string];
    expect(publicPath).toMatch(new RegExp(`^members/${MEMBER_ID}/client-logos/[0-9a-f-]{36}\\.png$`));
    expect(mime).toBe('image/png');
    const [item] = savedItems(repo);
    expect(item.logoUrl).toBe(`https://cdn.test/${publicPath}`);
    expect(item).not.toHaveProperty('logoUploadPath');
  });

  it('rejects an owned upload that is not an allowed file type', async () => {
    const { service, repo } = setupSave();
    repo.readProofFileHead.mockResolvedValue({ head: Buffer.from('<svg onload="alert(1)"/>'), size: 20 });
    await expect(
      service.saveSection(MEMBER_ID, owner, 'key_clients', [
        { name: 'Acme', logoUploadPath: `${MEMBER_ID}/1698765432101-logo.png` },
      ])
    ).rejects.toMatchObject({ response: { code: 'UPLOAD_INVALID_TYPE' } });
    expect(repo.uploadPublicAsset).not.toHaveBeenCalled();
  });

  it('rejects a PDF as a logo (allowed as proof, but a logo must be an image)', async () => {
    const { service, repo } = setupSave();
    const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n');
    repo.readProofFileHead.mockResolvedValue({ head: pdf, size: pdf.length });
    repo.findProofFileSize.mockResolvedValue(pdf.length);
    repo.downloadProofFile.mockResolvedValue(pdf);
    await expect(
      service.saveSection(MEMBER_ID, owner, 'key_clients', [
        { name: 'Acme', logoUploadPath: `${MEMBER_ID}/1698765432101-logo.pdf` },
      ])
    ).rejects.toMatchObject({ response: { code: 'LOGO_INVALID_TYPE' } });
    expect(repo.uploadPublicAsset).not.toHaveBeenCalled();
  });
});

describe('MembersService public preview', () => {
  it('returns directory fields without protected profile details', async () => {
    const { service } = setup();
    const dto = await service.findPreviewBySlug('jane-doe');
    expect(dto.name).toBe('Jane Doe');
    for (const field of [
      'contactEmail',
      'workEmail',
      'contactPhone',
      'linkedinUrl',
      'workExperiences',
      'engagements',
    ]) {
      expect(dto).not.toHaveProperty(field);
    }
  });
  it('hides missing, inactive, suspended, and deleted profiles', async () => {
    for (const options of [
      { row: null },
      { row: detailRow({ status: 'deactivated' }) },
      { account: identity({ status: 'suspended' }) },
      { account: identity({ deleted_at: '2026-01-01T00:00:00Z' }) },
    ]) {
      await expect(setup(options).service.findPreviewBySlug('jane-doe')).rejects.toMatchObject({ status: 404 });
    }
  });
});

describe('MembersService.findMine', () => {
  const caller = { id: MEMBER_ID, role: 'member' } as unknown as Parameters<MembersService['findMine']>[0];

  it('returns the photo as a public URL alongside id and slug', async () => {
    const { service, repo } = setup();
    vi.mocked(repo.findSlugAndPhotoByProfileIds).mockResolvedValue(
      new Map([[MEMBER_ID, { slug: 'jane-doe', photo_path: 'members/jane.jpg' }]])
    );
    await expect(service.findMine(caller)).resolves.toEqual({
      id: MEMBER_ID,
      slug: 'jane-doe',
      photoUrl: 'https://cdn.test/members/jane.jpg',
    });
  });

  it('returns a null photo when the member has none', async () => {
    const { service, repo } = setup();
    vi.mocked(repo.findSlugAndPhotoByProfileIds).mockResolvedValue(
      new Map([[MEMBER_ID, { slug: 'jane-doe', photo_path: null }]])
    );
    await expect(service.findMine(caller)).resolves.toMatchObject({ photoUrl: null });
  });
});

describe('MembersService.recordProfileView', () => {
  it('records the view with the signed-in viewer, so the database can skip self-views', async () => {
    const { service, repo } = setup();
    await service.recordProfileView('jane-doe', VIEWER_ID);
    expect(repo.recordProfileView).toHaveBeenCalledWith('jane-doe', VIEWER_ID);
  });

  it('records an anonymous view with no viewer', async () => {
    const { service, repo } = setup();
    await service.recordProfileView('jane-doe', null);
    expect(repo.recordProfileView).toHaveBeenCalledWith('jane-doe', null);
  });

  it('skips a slug that cannot exist without touching the database', async () => {
    const { service, repo } = setup();
    await service.recordProfileView('../../etc', null);
    await service.recordProfileView('x'.repeat(201), null);
    expect(repo.recordProfileView).not.toHaveBeenCalled();
  });
});

describe('MembersService.countByService', () => {
  it('counts listed members per service, most first, ties by id', async () => {
    const { service, repo } = setup();
    (repo.findListedMemberServiceIds as Mock).mockResolvedValue(['s2', 's1', 's2', 's3', 's1', 's2']);
    expect(await service.countByService()).toEqual([
      { serviceId: 's2', members: 3 },
      { serviceId: 's1', members: 2 },
      { serviceId: 's3', members: 1 },
    ]);
  });

  it('is empty when no listed member offers a service', async () => {
    const { service } = setup();
    expect(await service.countByService()).toEqual([]);
  });
});

describe('MembersService.countByCountry', () => {
  const listed = (slug: string, country: string | null, extra: Record<string, unknown> = {}) => ({
    slug,
    country,
    photo_path: null,
    membership_started_at: '2026-01-01T00:00:00Z',
    account: { first_name: slug, last_name: 'Doe', initials: null, avatar_url: null },
    ...extra,
  });

  it('counts listed members per country, most first, ties by name', async () => {
    const { service, repo } = setup();
    (repo.findListedMemberCountries as Mock).mockResolvedValue(
      [
        ['a', 'India'],
        ['b', 'Kenya'],
        ['c', 'India'],
        ['d', 'Brazil'],
        ['e', 'India'],
        ['f', 'Kenya'],
        ['g', 'Austria'],
        ['h', null],
      ].map(([slug, country]) => listed(slug as string, country))
    );
    const result = await service.countByCountry();
    expect(result.map(({ country, count }) => [country, count])).toEqual([
      ['India', 3],
      ['Kenya', 2],
      ['Austria', 1],
      ['Brazil', 1],
    ]);
  });

  it('pictures up to four members per country, photos first, then the newest', async () => {
    const { service, repo } = setup();
    (repo.findListedMemberCountries as Mock).mockResolvedValue([
      listed('old', 'India', { membership_started_at: '2025-01-01T00:00:00Z' }),
      listed('new', 'India', { membership_started_at: '2026-06-01T00:00:00Z' }),
      listed('photo', 'India', { photo_path: 'p/1.webp', membership_started_at: '2024-01-01T00:00:00Z' }),
      listed('linkedin', 'India', {
        account: { first_name: 'Li', last_name: 'Ng', initials: 'LN', avatar_url: 'https://img.test/li.jpg' },
      }),
      listed('extra', 'India', { membership_started_at: '2020-01-01T00:00:00Z' }),
    ]);
    const [india] = await service.countByCountry();
    expect(india.count).toBe(5);
    expect(india.members).toEqual([
      { slug: 'linkedin', name: 'Li Ng', initials: 'LN', photoUrl: 'https://img.test/li.jpg' },
      { slug: 'photo', name: 'photo Doe', initials: 'PD', photoUrl: 'https://cdn.test/p/1.webp' },
      { slug: 'new', name: 'new Doe', initials: 'ND', photoUrl: null },
      { slug: 'old', name: 'old Doe', initials: 'OD', photoUrl: null },
    ]);
  });

  it('returns an empty list when no member is listed', async () => {
    const { service } = setup();
    await expect(service.countByCountry()).resolves.toEqual([]);
  });
});

describe('MembersService — contact hide switches', () => {
  it("writes the owner's switch to contact_hidden_by_member only", async () => {
    const { service, repo } = setup();
    repo.updateOwnFields = vi.fn().mockResolvedValue(undefined);
    await service.updateOwnProfile(MEMBER_ID, viewer({ id: MEMBER_ID, role: 'member', memberStatus: 'active' }), {
      contactHidden: true,
    });
    expect(repo.updateOwnFields).toHaveBeenCalledWith(MEMBER_ID, { contact_hidden_by_member: true });
  });

  it("refuses to change someone else's switch", async () => {
    const { service } = setup();
    await expect(
      service.updateOwnProfile(MEMBER_ID, viewer({ role: 'member', memberStatus: 'active' }), { contactHidden: true })
    ).rejects.toMatchObject({ response: { code: 'MEMBER_NOT_OWNER' } });
  });

  it("writes the admin's switch to contact_hidden_by_admin only", async () => {
    const { service, repo } = setup();
    repo.adminUpdateProfile = vi.fn().mockResolvedValue(detailRow({ contact_hidden_by_admin: true }));
    const dto = await service.adminUpdateMember(MEMBER_ID, { contactHidden: true });
    expect(repo.adminUpdateProfile).toHaveBeenCalledWith(MEMBER_ID, { contact_hidden_by_admin: true });
    expect(dto.contactHiddenByAdmin).toBe(true);
  });
});

// Consultation rates are stored but never shown publicly (legal advice, 2026-12-07).
describe('MembersService — consultation rates are private', () => {
  const RATED = detailRow({ rate_min_cents: 20000, rate_max_cents: 45000 });
  const HIDDEN = { rateMinCents: null, rateMaxCents: null };
  const SHOWN = { rateMinCents: 20000, rateMaxCents: 45000 };

  it('withholds them from other members, clients and admins without manageMembers', async () => {
    for (const [who, managesMembers] of [
      [viewer({ role: 'member', memberStatus: 'active' }), false],
      [viewer({ role: 'client' }), false],
      [viewer({ role: 'admin' }), false],
    ] as const) {
      const { service } = setup({ row: RATED, managesMembers });
      expect(await service.findOneBySlug('jane-doe', who)).toMatchObject(HIDDEN);
    }
  });

  it('returns them to the member themselves and to a member-managing admin', async () => {
    const owner = viewer({ id: MEMBER_ID, role: 'member', memberStatus: 'active' });
    expect(await setup({ row: RATED }).service.findOneBySlug('jane-doe', owner)).toMatchObject(SHOWN);
    const admin = viewer({ role: 'admin' });
    expect(await setup({ row: RATED, managesMembers: true }).service.findOneBySlug('jane-doe', admin)).toMatchObject(
      SHOWN
    );
  });

  it('withholds them from the signed-out preview', async () => {
    expect(await setup({ row: RATED }).service.findPreviewBySlug('jane-doe')).toMatchObject(HIDDEN);
  });

  it('withholds them from the directory and ignores the deprecated rate filter and sorts', async () => {
    const { service, repo } = setup({ row: RATED });
    repo.findDirectoryPageIds = vi.fn().mockResolvedValue({ ids: [MEMBER_ID], total: 1 });
    repo.findActiveByIdsInOrder = vi.fn().mockResolvedValue([RATED]);

    const page = await service.list({ rateMinCents: 10000, rateMaxCents: 30000, sort: 'rate_desc' });
    expect(page.items[0]).toMatchObject(HIDDEN);
    const [filters] = repo.findDirectoryPageIds.mock.calls[0] as [Record<string, unknown>];
    expect(filters).not.toHaveProperty('rateMinCents');
    expect(filters).not.toHaveProperty('rateMaxCents');
    expect(filters.sort).toBeUndefined();
  });
});

describe('MembersService — badges', () => {
  it('shows GrowXQ Verified first, then the stored badges, on the directory, preview and profile', async () => {
    const row = detailRow({ is_verified: true, badges: ['founding_member'] });
    const { service, repo } = setup({ row });
    repo.findDirectoryPageIds = vi.fn().mockResolvedValue({ ids: [MEMBER_ID], total: 1 });
    repo.findActiveByIdsInOrder = vi.fn().mockResolvedValue([row]);
    const keys = (badges: { key: string }[]) => badges.map((b) => b.key);

    expect(keys((await service.list({})).items[0].badges)).toEqual(['growxq_verified', 'founding_member']);
    expect(keys((await service.findPreviewBySlug('jane-doe')).badges)).toEqual(['growxq_verified', 'founding_member']);
    expect(keys((await service.findOneBySlug('jane-doe', viewer())).badges)).toEqual([
      'growxq_verified',
      'founding_member',
    ]);
  });

  it('lets an admin replace the stored badges, in catalogue order without duplicates', async () => {
    const { service, repo } = setup();
    repo.adminUpdateProfile = vi.fn().mockResolvedValue(detailRow({ badges: ['founding_member', 'mentor'] }));
    const dto = await service.adminUpdateMember(MEMBER_ID, { badges: ['mentor', 'founding_member', 'mentor'] });
    expect(repo.adminUpdateProfile).toHaveBeenCalledWith(MEMBER_ID, { badges: ['founding_member', 'mentor'] });
    expect(dto.badges.map((b) => b.key)).toEqual(['growxq_verified', 'founding_member', 'mentor']);
  });

  it('rejects an unknown badge and GrowXQ Verified with BADGE_INVALID, writing nothing', async () => {
    const { service, repo } = setup();
    repo.adminUpdateProfile = vi.fn();
    for (const badges of [['wizard'], ['growxq_verified']]) {
      await expect(service.adminUpdateMember(MEMBER_ID, { badges: badges as never })).rejects.toMatchObject({
        status: 400,
        response: { code: 'BADGE_INVALID' },
      });
    }
    expect(repo.adminUpdateProfile).not.toHaveBeenCalled();
  });
});
