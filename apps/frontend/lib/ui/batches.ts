// Long client-side lists reveal more in growing batches (apps/frontend/CLAUDE.md → "Mobile-first
// rules"), so even a 600-item list is fully open in about five clicks without one click dumping
// hundreds on the page. Opens at 10; then +25, +50, +100, +200, and finally everything left.
export const GROWING_BATCH_TARGETS = [10, 35, 85, 185, 385] as const;

/** How many items to show after `loads` "Load more" clicks (0 = the first batch). Infinity = all. */
export function growingBatchTarget(loads: number): number {
  return GROWING_BATCH_TARGETS[loads] ?? Infinity;
}
