import type { ConsultationRequestDto, ConsultationStatus } from '@shared/consultation-request';

export type ConsultationFilter = 'all' | ConsultationStatus;

export interface ConsultationSummary {
  total: number;
  pending: number;
  completed: number;
  declined: number;
  /** Share of requests that have been decided (completed or declined), 0–100. Null when empty. */
  replyRate: number | null;
  /** Share of requests that were declined, 0–100. Null when empty. */
  declineShare: number | null;
  /** Mean rating of the rated requests, one decimal. Null until something is rated. */
  avgRating: number | null;
  ratedCount: number;
}

const percent = (part: number, whole: number) => (whole === 0 ? null : Math.round((part / whole) * 100));

// Every figure on the consultations stat strip, derived from the list already loaded — no extra
// API call, and the numbers can't disagree with the rows underneath them.
export function summarizeConsultations(requests: ConsultationRequestDto[]): ConsultationSummary {
  const count = (status: ConsultationStatus) => requests.filter((r) => r.status === status).length;
  const total = requests.length;
  const pending = count('pending');
  const completed = count('completed');
  const declined = count('declined');
  const ratings = requests.map((r) => r.rating).filter((r): r is number => typeof r === 'number');
  const avgRating = ratings.length
    ? Math.round((ratings.reduce((sum, r) => sum + r, 0) / ratings.length) * 10) / 10
    : null;
  return {
    total,
    pending,
    completed,
    declined,
    replyRate: percent(completed + declined, total),
    declineShare: percent(declined, total),
    avgRating,
    ratedCount: ratings.length,
  };
}

// Inbox order: requests still waiting on a reply come first, then everything newest first.
export function sortForInbox(requests: ConsultationRequestDto[]): ConsultationRequestDto[] {
  return [...requests].sort((a, b) => {
    const pendingDiff = Number(b.status === 'pending') - Number(a.status === 'pending');
    if (pendingDiff !== 0) return pendingDiff;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}
