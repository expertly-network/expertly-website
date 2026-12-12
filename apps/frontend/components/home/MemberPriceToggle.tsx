'use client';

import { useState } from 'react';
import { MONTHLY_PRICE, YEARLY_PRICE_PER_MONTH, YEARLY_SAVING_PERCENT } from '@/lib/membership/pricing';

type Period = 'monthly' | 'annual';

// The member card's price on the home page: "$19/month" with an Annual / Monthly switch under it,
// annual first and preselected (as in lib/membership/pricing). Prices come from that file, so they
// never drift from what the apply flow charges.
export function MemberPriceToggle() {
  const [period, setPeriod] = useState<Period>('annual');
  const annual = period === 'annual';

  const option = (value: Period, label: string, extra?: string) => {
    const active = period === value;
    return (
      <button
        type="button"
        role="radio"
        aria-checked={active}
        onClick={() => setPeriod(value)}
        className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors sm:min-h-8 sm:px-3.5 sm:text-xs ${
          active ? 'bg-accent text-ink' : 'text-white/75 hover:text-bg'
        }`}
      >
        {label}
        {extra && (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${active ? 'bg-ink/15 text-ink' : 'bg-white/10 text-accent'}`}
          >
            {extra}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="flex flex-wrap items-baseline gap-x-2" aria-live="polite">
        <span className="font-brand text-heading text-bg lining-nums">
          ${annual ? YEARLY_PRICE_PER_MONTH : MONTHLY_PRICE}/month
        </span>
        <span className="text-sm text-white/60">{annual ? 'billed yearly' : 'billed monthly'}</span>
      </p>
      <div role="radiogroup" aria-label="Billing period" className="flex gap-1 rounded-full bg-white/[0.08] p-1">
        {option('annual', 'Annual', `Save ${YEARLY_SAVING_PERCENT}%`)}
        {option('monthly', 'Monthly')}
      </div>
    </div>
  );
}
