import { describe, expect, it } from 'vitest';
import { GROWING_BATCH_TARGETS, growingBatchTarget } from '@/lib/ui/batches';

describe('growingBatchTarget', () => {
  it('opens at 10 and grows by bigger steps each load', () => {
    expect([0, 1, 2, 3, 4].map(growingBatchTarget)).toEqual([...GROWING_BATCH_TARGETS]);
  });
  it('shows everything after the last batch', () => {
    expect(growingBatchTarget(GROWING_BATCH_TARGETS.length)).toBe(Infinity);
  });
});
