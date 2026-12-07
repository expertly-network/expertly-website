import { describe, expect, it, vi, type Mock } from 'vitest';
import type { ActiveConsentPolicyRow, ConsentPoliciesRepository } from '../../src/consent-policies/consent-policies.repository';
import { ConsentPoliciesService } from '../../src/consent-policies/consent-policies.service';

type RepoMock = { [K in keyof ConsentPoliciesRepository]: Mock };

function setup() {
  const repo = { findActiveBySlugs: vi.fn() } as unknown as RepoMock;
  const service = new ConsentPoliciesService(repo as unknown as ConsentPoliciesRepository);
  return { service, repo };
}

function activeRow(overrides: Partial<ActiveConsentPolicyRow> = {}): ActiveConsentPolicyRow {
  return {
    slug: 'privacy-policy',
    title: 'Privacy Policy',
    version_id: '1.0',
    ...overrides,
  };
}

describe('ConsentPoliciesService.getActiveVersionIds', () => {
  it('resolves multiple slugs in one call, keyed by slug', async () => {
    const { service, repo } = setup();
    repo.findActiveBySlugs.mockResolvedValue([
      activeRow({ slug: 'user-agreement', version_id: '1.0' }),
      activeRow({ slug: 'privacy-policy', version_id: '2.0' }),
    ]);

    const result = await service.getActiveVersionIds(['user-agreement', 'privacy-policy', 'cookie-policy']);

    expect(repo.findActiveBySlugs).toHaveBeenCalledWith(['user-agreement', 'privacy-policy', 'cookie-policy']);
    expect(result).toEqual({ 'user-agreement': '1.0', 'privacy-policy': '2.0' });
  });

  it('omits a slug with no active row entirely (not an error, not null)', async () => {
    const { service, repo } = setup();
    repo.findActiveBySlugs.mockResolvedValue([]);

    expect(await service.getActiveVersionIds(['made-up-slug'])).toEqual({});
  });
});
