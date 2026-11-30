'use client';

import { useEffect, useState } from 'react';

// A colour value (HEX / RGB) that copies itself on tap and briefly says "Copied".
export function CopyValueButton({
  label,
  value,
  hideLabel = false,
}: {
  label: string;
  value: string;
  /** Keep the label for screen readers only, when the value speaks for itself. */
  hideLabel?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      // Clipboard blocked (insecure context / permission): the value is still visible to select.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label} ${value}`}
      className="group flex min-h-[44px] w-full items-center justify-between gap-3 rounded-input px-3 text-left transition-colors hover:bg-bg-alt"
    >
      <span className={hideLabel ? 'sr-only' : 'text-xs text-ink-4'}>{label}</span>
      <span className="font-mono text-sm tabular-nums text-ink">
        {copied ? <span className="text-accent">Copied</span> : value}
      </span>
    </button>
  );
}
