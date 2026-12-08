import type { ConsultationQuotaResponse } from '@shared/consultation-request';
import { formatTime } from '@/lib/dates';

/**
 * "2 of 3 requests left today · resets 1:30 pm", or, once they're used up, "You've used all 3
 * requests for today · more from 1:30 pm". The window resets at a fixed time (08:00 UTC by
 * default), not midnight, so the reset time is in the viewer's zone, with "tomorrow" when it is.
 */
export function quotaText(quota: ConsultationQuotaResponse, now: Date = new Date(), timeZone?: string): string {
  const reset = new Date(quota.resetAt);
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(d);
  const when = `${day(reset) === day(now) ? '' : 'tomorrow '}${formatTime(reset, { timeZone })}`;
  return quota.remaining > 0
    ? `${quota.remaining} of ${quota.limit} requests left today · resets ${when}`
    : `You’ve used all ${quota.limit} requests for today · more from ${when}`;
}
