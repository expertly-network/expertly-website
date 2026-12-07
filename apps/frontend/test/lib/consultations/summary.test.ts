import { describe, expect, it } from 'vitest';
import type { ConsultationRequestDto, ConsultationStatus } from '@shared/consultation-request';
import { sortForInbox, summarizeConsultations } from '../../../lib/consultations/summary';

function req(id: string, status: ConsultationStatus, createdAt: string, rating: number | null = null) {
  return { id, status, createdAt, rating } as ConsultationRequestDto;
}

describe('summarizeConsultations', () => {
  it('returns zeros and no derived figures for an empty list', () => {
    expect(summarizeConsultations([])).toEqual({
      total: 0,
      pending: 0,
      completed: 0,
      declined: 0,
      replyRate: null,
      declineShare: null,
      avgRating: null,
      ratedCount: 0,
    });
  });

  it('counts each status and derives reply rate, decline share and average rating', () => {
    const s = summarizeConsultations([
      req('a', 'pending', '2026-11-01'),
      req('b', 'completed', '2026-11-02', 5),
      req('c', 'completed', '2026-11-03', 4),
      req('d', 'completed', '2026-11-04'),
      req('e', 'declined', '2026-11-05'),
    ]);
    expect(s).toMatchObject({ total: 5, pending: 1, completed: 3, declined: 1, ratedCount: 2 });
    expect(s.replyRate).toBe(80);
    expect(s.declineShare).toBe(20);
    expect(s.avgRating).toBe(4.5);
  });
});

describe('sortForInbox', () => {
  it('puts pending first, then newest first within each group, without mutating input', () => {
    const input = [
      req('old-done', 'completed', '2026-10-01'),
      req('old-pending', 'pending', '2026-10-02'),
      req('new-declined', 'declined', '2026-11-20'),
      req('new-pending', 'pending', '2026-11-10'),
    ];
    expect(sortForInbox(input).map((r) => r.id)).toEqual(['new-pending', 'old-pending', 'new-declined', 'old-done']);
    expect(input[0].id).toBe('old-done');
  });
});
