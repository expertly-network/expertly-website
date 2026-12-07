import { describe, expect, it, vi } from 'vitest';
import type { OpenAiClient } from '../../src/search/openai.client';
import type { SearchRepository } from '../../src/search/search.repository';
import { SearchService } from '../../src/search/search.service';
import type { TopicEmbeddingService } from '../../src/search/topic-embedding.service';

// The planner still understands "under $500/hr" (its tuned prompt is untouched); the service drops it.
vi.mock('../../src/search/planner', () => ({
  makePlan: vi.fn().mockResolvedValue({
    doc_types: ['member'],
    semantic_query: 'transfer pricing',
    countries: [],
    city: null,
    service_terms: [],
    date_from: null,
    date_to: null,
    max_hourly_rate_usd: 500,
    requested_count: null,
  }),
  fallbackPlan: vi.fn(),
}));

describe('SearchService — member rates are private (2026-12-07)', () => {
  it('ignores a budget stated in the question', async () => {
    const repo = {
      matchServices: vi.fn().mockResolvedValue([]),
      hybrid: vi.fn().mockResolvedValue([]),
      hydrate: vi.fn().mockResolvedValue([]),
      cardContents: vi.fn().mockResolvedValue(new Map()),
    };
    const topics = { embed: vi.fn().mockResolvedValue(null) };
    const service = new SearchService(
      repo as unknown as SearchRepository,
      {} as OpenAiClient,
      topics as unknown as TopicEmbeddingService
    );

    const outcome = await service.runSearch('transfer pricing advisers under $500/hr');

    expect(repo.hybrid).toHaveBeenCalledWith(expect.objectContaining({ rateMaxCents: null }));
    expect(outcome.applied.maxHourlyRateUsd).toBeNull();
    expect(outcome.plan.max_hourly_rate_usd).toBeNull();
  });
});
