import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { SupabaseService } from '../auth/supabase.service';

const CONSENT_POLICY_COLUMNS = ['slug', 'title', 'version_id'] as const;

export interface ActiveConsentPolicyRow {
  slug: string;
  title: string;
  version_id: string;
}

@Injectable()
export class ConsentPoliciesRepository {
  constructor(private readonly supabase: SupabaseService) {}

  private consentPolicies() {
    return this.supabase.db.from('consent_policies');
  }

  // One query for several slugs at once — used when an application submission resolves multiple
  // consent versions in the same request, instead of one round-trip per slug.
  async findActiveBySlugs(slugs: string[]): Promise<ActiveConsentPolicyRow[]> {
    if (slugs.length === 0) return [];
    const { data, error } = await this.consentPolicies()
      .select(CONSENT_POLICY_COLUMNS.join(','))
      .in('slug', slugs)
      .eq('status', 'active');
    if (error) throw new InternalServerErrorException('Failed to load consent policies.');
    return (data ?? []) as unknown as ActiveConsentPolicyRow[];
  }
}
