import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApplicationsService } from '../../src/applications/applications.service';
import type { ApplicationsRepository, ApplicationRow } from '../../src/applications/applications.repository';
import type { LinkedInImportProvider } from '../../src/applications/linkedin-import/linkedin-import.provider';
import { linkedInPhotoCandidates } from '../../src/applications/linkedin-import/n8n-linkedin-import.provider';
import type { ConsentPoliciesService } from '../../src/consent-policies/consent-policies.service';
import type { EmailService } from '../../src/email/email.service';
import type { AuthenticatedUser } from '../../src/auth/types/auth.types';

vi.mock('../../src/config/env', () => ({ env: () => ({}) }));

const JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffdb', 'hex');
const u = (size: number) => `https://media.licdn.com/dms/image/v2/X/profile-displayphoto-shrink_${size}_${size}/0/1`;

describe('linkedInPhotoCandidates', () => {
  it('orders the full-size photo first, then smaller sizes down to 200px, LinkedIn CDN only', () => {
    const urls = linkedInPhotoCandidates({
      photo: u(800),
      profilePicture: {
        url: u(800),
        sizes: [
          { url: u(100), width: 100 },
          { url: u(200), width: 200 },
          { url: 'https://evil.example/x.jpg', width: 400 },
          { url: u(400), width: 400 },
          { url: u(800), width: 800 },
        ],
      },
    });
    expect(urls).toEqual([u(800), u(400), u(200)]);
  });

  it('returns nothing when the scrape has no photo', () => {
    expect(linkedInPhotoCandidates({})).toEqual([]);
  });
});

describe('importFromLinkedIn photo', () => {
  afterEach(() => vi.unstubAllGlobals());

  function setup(photoCandidates: string[]) {
    const draft = {
      id: 'app-1',
      applicant_id: 'user-1',
      status: 'draft',
      photo_path: 'members/application/user-1/profile-photo',
      service_preferences: [],
      documents: [],
      updated_at: '2026-11-30T00:00:00Z',
    } as unknown as ApplicationRow;
    const repo = {
      findLatestForUpload: vi.fn().mockResolvedValue(draft),
      uploadPhoto: vi.fn().mockResolvedValue(undefined),
      saveUploadReference: vi.fn().mockResolvedValue(draft),
      findServiceDetails: vi.fn().mockResolvedValue(new Map()),
      createSignedDocumentUrls: vi.fn().mockResolvedValue({}),
      getPublicUrl: vi.fn((path: string) => `https://cdn.example/${path}`),
    };
    const provider = {
      importProfile: vi
        .fn()
        .mockResolvedValue({ profile: { firstName: 'Jane', photoUrl: photoCandidates[0] }, photoCandidates }),
    };
    const service = new ApplicationsService(
      repo as unknown as ApplicationsRepository,
      provider as unknown as LinkedInImportProvider,
      {} as ConsentPoliciesService,
      {} as EmailService
    );
    const user = { id: 'user-1', role: 'client' } as AuthenticatedUser;
    return { repo, service, user };
  }

  const ok = () => new Response(JPEG, { status: 200, headers: { 'content-type': 'image/jpeg' } });

  it('replaces the current photo with the 800px one and returns its URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', fetchMock);
    const { repo, service, user } = setup([u(800), u(400)]);
    const res = await service.importFromLinkedIn(user, 'https://www.linkedin.com/in/jane');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(u(800));
    expect(repo.uploadPhoto).toHaveBeenCalledWith('members/application/user-1/profile-photo', JPEG, 'image/jpeg');
    expect(res.storedPhotoUrl).toContain('profile-photo?v=');
    expect(res.firstName).toBe('Jane');
    expect(res).not.toHaveProperty('photoCandidates');
  });

  it('retries the 800px photo, then falls back to the next size', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce(ok());
    vi.stubGlobal('fetch', fetchMock);
    const { repo, service, user } = setup([u(800), u(400)]);
    const res = await service.importFromLinkedIn(user, 'https://www.linkedin.com/in/jane');
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([u(800), u(800), u(400)]);
    expect(repo.uploadPhoto).toHaveBeenCalledTimes(1);
    expect(res.storedPhotoUrl).toBeDefined();
  });

  it('still returns the profile, photo unchanged, when every size fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 403 })));
    const { repo, service, user } = setup([u(800)]);
    const res = await service.importFromLinkedIn(user, 'https://www.linkedin.com/in/jane');
    expect(repo.uploadPhoto).not.toHaveBeenCalled();
    expect(res.storedPhotoUrl).toBeUndefined();
    expect(res.firstName).toBe('Jane');
  });
});
