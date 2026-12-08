'use client';

import { useEffect, useState } from 'react';
import type { ConsultationQuotaResponse } from '@shared/consultation-request';
import { getConsultationQuota } from '@/lib/api/consultations';
import { quotaText } from '@/lib/consultations/quota';

// The viewer's daily consultation-request allowance, fetched in the browser so the reset time is in
// their own zone. Shows nothing while loading, when signed out or if the call fails: it's a hint,
// and POST /v1/consultations still enforces the limit either way.
export function ConsultationQuotaNote({
  tone = 'light',
  className = '',
}: {
  tone?: 'light' | 'dark';
  className?: string;
}) {
  const [quota, setQuota] = useState<ConsultationQuotaResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    getConsultationQuota()
      .then((q) => {
        if (!cancelled) setQuota(q);
      })
      .catch(() => {
        if (!cancelled) setQuota(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!quota) return null;
  const out = quota.remaining === 0;
  const text = tone === 'dark' ? 'text-white/65' : 'text-ink-3';
  const dot = out ? (tone === 'dark' ? 'bg-white/40' : 'bg-ink-4') : 'bg-accent';

  return (
    <p role="status" className={`flex items-center gap-2 text-caption ${text} ${className}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 flex-none rounded-full ${dot}`} />
      {quotaText(quota)}
    </p>
  );
}
