'use client';

import { useId, useState } from 'react';
import Image from 'next/image';
import { mustHotlink } from '@/lib/images';
import { Button, Modal, Textarea } from '@/components/ui';
import { ErrorBanner } from '@/components/auth/ErrorBanner';
import { ConsultationMessageThread } from '@/components/consultations/ConsultationMessageThread';
import { ConsultationRating } from '@/components/consultations/ConsultationRating';
import { updateConsultationStatus } from '@/lib/api/consultations';
import { apiErrorMessage } from '@/lib/errors/api-error-message';
import { CONSULTATION_STATUS } from '@/lib/consultations/status';
import type { ConsultationRequestDto, ConsultationStatus } from '@shared/consultation-request';
import { formatDate } from '@/lib/dates';

const REASON_MIN_LENGTH = 10;

const REASON_COPY: Record<'completed' | 'declined', { title: string; label: string; placeholder: string }> = {
  completed: {
    title: 'Mark as completed',
    label: 'How did it go?',
    placeholder: 'e.g. Spoke with them on Oct 3 — walked through the filing timeline and next steps.',
  },
  declined: {
    title: 'Decline this request',
    label: 'Reason for declining',
    placeholder: 'e.g. This falls outside my practice area — referred them to a colleague who specializes in it.',
  },
};

const ICON = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  viewBox: '0 0 24 24',
  'aria-hidden': true,
};

function Avatar({ src, alt }: { src: string | null | undefined; alt: string }) {
  if (src) {
    return (
      <Image
        src={src}
        unoptimized={mustHotlink(src)}
        alt={alt}
        width={40}
        height={40}
        className="h-10 w-10 flex-none rounded-full object-cover ring-1 ring-ink/[0.08]"
      />
    );
  }
  return (
    <div className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-bg-alt text-caption font-medium text-ink-3 ring-1 ring-ink/[0.08]">
      {alt.trim().charAt(0).toUpperCase() || '?'}
    </div>
  );
}

function VerifiedBadge() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="flex-none text-ok"
      aria-label="Verified"
    >
      <circle cx="12" cy="12" r="10" />
      <path
        d="M8 12.5l2.5 2.5L16 9"
        fill="none"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StatusLabel({ status }: { status: ConsultationStatus }) {
  const meta = CONSULTATION_STATUS[status];
  return (
    <span className="inline-flex flex-none items-center gap-1.5 whitespace-nowrap text-caption font-medium text-ink-2">
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

type ConsultationRowProps = { viewerId: string } & (
  | {
      variant: 'received';
      request: ConsultationRequestDto;
      onStatusChange: (id: string, status: 'completed' | 'declined', responseMessage: string) => void;
    }
  | { variant: 'mine'; request: ConsultationRequestDto }
);

// One request in the consultations inbox. Collapsed: who, what, when and status on one scannable
// line (plus a one-line preview from `sm`). Expanded in place: the full request, the member's
// note, contact details, the decide actions, the message thread and (requester side) the rating.
export function ConsultationRow(props: ConsultationRowProps) {
  const { request, viewerId } = props;
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reasonAction, setReasonAction] = useState<'completed' | 'declined' | null>(null);
  const [reason, setReason] = useState('');

  async function handleConfirmReason() {
    if (props.variant !== 'received' || !reasonAction) return;
    const status = reasonAction;
    setError(null);
    setBusy(true);
    try {
      await updateConsultationStatus(request.id, status, reason.trim());
      props.onStatusChange(request.id, status, reason.trim());
      setReasonAction(null);
      setReason('');
    } catch (err) {
      setError(apiErrorMessage(err, 'Failed to update this request.'));
    } finally {
      setBusy(false);
    }
  }

  function closeModal() {
    if (busy) return;
    setReasonAction(null);
    setReason('');
    setError(null);
  }

  const isMine = props.variant === 'mine';
  const name = isMine ? (request.memberName ?? 'Member') : request.requesterName;
  const avatarSrc = isMine ? request.memberAvatarUrl : request.requesterAvatarUrl;
  const firm = isMine ? request.memberFirmName : request.requesterFirmName;
  const location = [
    isMine ? request.memberCity : request.requesterCity,
    isMine ? request.memberCountry : request.requesterCountry,
  ]
    .filter(Boolean)
    .join(', ');
  const subline = [firm, location].filter(Boolean).join(' · ');
  const showVerified = !isMine && Boolean(request.requesterIsVerifiedMember);
  const email = isMine ? undefined : request.requesterContactEmail;
  const phone = isMine ? undefined : request.requesterPhone;
  const service = request.serviceName ?? request.customServiceLabel;
  const date = formatDate(new Date(request.createdAt));
  // Only the member who has to act sees the "unread" marker — a requester's pending request is
  // waiting on someone else.
  const needsAction = !isMine && request.status === 'pending';

  return (
    <li className={open ? 'bg-bg-alt/40' : ''}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-bg-alt/60 sm:gap-4"
      >
        <span aria-hidden="true" className="flex w-1.5 flex-none justify-center">
          {needsAction && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
        </span>
        <Avatar src={avatarSrc} alt={name} />

        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className={`text-sm text-ink ${needsAction ? 'font-semibold' : 'font-medium'}`}>{name}</span>
            {showVerified && <VerifiedBadge />}
            {subline && <span className="hidden text-caption text-ink-4 sm:inline">{subline}</span>}
          </span>
          {/* Phone: service on its own line, then status · date — no squeezed right-hand column. */}
          {service && <span className="mt-0.5 block text-caption text-ink-2 sm:hidden">{service}</span>}
          <span className="mt-1 flex flex-wrap items-center gap-x-2 text-caption text-ink-3 sm:hidden">
            <StatusLabel status={request.status} />
            <span aria-hidden="true">·</span>
            <span>{date}</span>
          </span>
          {/* Tablet: service · date under the name; status keeps its column. */}
          <span className="mt-0.5 hidden text-caption text-ink-3 sm:block lg:hidden">
            {[service, date].filter(Boolean).join(' · ')}
          </span>
          <span className="mt-0.5 hidden truncate text-caption text-ink-3 lg:block">{request.message}</span>
        </span>

        <span className="hidden w-52 flex-none text-caption text-ink-2 lg:block">{service}</span>
        <span className="hidden w-36 flex-none text-caption tabular-nums text-ink-3 lg:block">{date}</span>
        <span className="hidden w-28 flex-none sm:block">
          <StatusLabel status={request.status} />
        </span>
        <svg
          {...ICON}
          width="16"
          height="16"
          className={`hidden flex-none text-ink-4 transition-transform sm:block ${open ? 'rotate-90' : ''}`}
        >
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>

      {open && (
        <div id={panelId} className="px-5 pb-5 sm:pl-[98px] sm:pr-8">
          {subline && <p className="mb-3 text-caption text-ink-4 sm:hidden">{subline}</p>}

          <p className="max-w-[72ch] whitespace-pre-line text-sm leading-relaxed text-ink">{request.message}</p>

          {request.responseMessage && (
            <div className="mt-4 max-w-[72ch] rounded-input border border-line bg-bg-card px-4 py-3">
              <p className="flex items-center gap-1.5 text-caption font-medium text-ink-3">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${CONSULTATION_STATUS[request.status].dot}`}
                />
                {request.status === 'completed' ? 'Completion note' : 'Decline reason'}
              </p>
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-2">{request.responseMessage}</p>
            </div>
          )}

          {(email || phone || (isMine && request.memberSlug) || request.status === 'pending') && (
            <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-5">
                {email && (
                  <a
                    href={`mailto:${email}`}
                    className="inline-flex min-h-11 items-center gap-2 break-all text-caption text-ink-2 hover:text-ink sm:min-h-0"
                  >
                    <svg {...ICON} width="14" height="14" className="flex-none text-ink-4">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="M22 6l-10 7L2 6" />
                    </svg>
                    {email}
                  </a>
                )}
                {phone && (
                  <a
                    href={`tel:${phone.replace(/[^+\d]/g, '')}`}
                    className="inline-flex min-h-11 items-center gap-2 text-caption text-ink-2 hover:text-ink sm:min-h-0"
                  >
                    <svg {...ICON} width="14" height="14" className="flex-none text-ink-4">
                      <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6A19.79 19.79 0 012.12 4.18 2 2 0 014.11 2h3a2 2 0 012 1.72c.13.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0122 16.92z" />
                    </svg>
                    {phone}
                  </a>
                )}
              </div>

              <div className="flex flex-none flex-col gap-2 whitespace-nowrap sm:flex-row">
                {isMine && request.memberSlug && (
                  <Button href={`/members/${request.memberSlug}`} size="sm" variant="secondary">
                    View Profile
                  </Button>
                )}
                {props.variant === 'received' && request.status === 'pending' && (
                  <>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => setReasonAction('declined')}>
                      Decline
                    </Button>
                    <Button size="sm" disabled={busy} onClick={() => setReasonAction('completed')}>
                      Mark completed
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          {error && !reasonAction && (
            <div className="mt-3">
              <ErrorBanner message={error} />
            </div>
          )}

          <ConsultationMessageThread requestId={request.id} viewerId={viewerId} locked={request.status !== 'pending'} />

          {isMine && request.status === 'completed' && (
            <ConsultationRating requestId={request.id} initialRating={request.rating} />
          )}
        </div>
      )}

      {props.variant === 'received' && reasonAction && (
        <Modal open onClose={closeModal} title={REASON_COPY[reasonAction].title}>
          <div className="flex flex-col gap-4">
            <Textarea
              label={REASON_COPY[reasonAction].label}
              placeholder={REASON_COPY[reasonAction].placeholder}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
              autoFocus
            />
            {error && <ErrorBanner message={error} />}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" disabled={busy} onClick={closeModal}>
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={busy || reason.trim().length < REASON_MIN_LENGTH}
                onClick={handleConfirmReason}
              >
                {busy ? 'Saving…' : reasonAction === 'completed' ? 'Mark completed' : 'Decline request'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </li>
  );
}
