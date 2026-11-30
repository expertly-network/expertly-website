import type { ConsultationStatus } from '@shared/consultation-request';

// One colour per status, shared by the stat strip, its split bar and each row's status label, so
// a status reads the same everywhere on the page. Full literal class strings (Tailwind can't see
// assembled ones).
export const CONSULTATION_STATUS: Record<ConsultationStatus, { label: string; dot: string }> = {
  pending: { label: 'Pending', dot: 'bg-warn' },
  completed: { label: 'Completed', dot: 'bg-ok' },
  declined: { label: 'Declined', dot: 'bg-ink-4' },
};
