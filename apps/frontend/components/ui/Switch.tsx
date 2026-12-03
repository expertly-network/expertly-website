'use client';

// An on/off switch that applies straight away (no Save button), e.g. availability or hiding contact
// details. `label` is the accessible name; render the visible label beside it yourself. The track is
// 44×24 inside a 44px-tall hit area so it meets the 44px tap-target rule.
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group flex h-11 w-11 flex-none items-center justify-center rounded-full focus-visible:outline-none disabled:opacity-60"
    >
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 rounded-full transition-colors group-focus-visible:ring-[3px] group-focus-visible:ring-[color-mix(in_oklab,var(--accent)_25%,transparent)] ${
          checked ? 'bg-accent' : 'bg-line-2'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-bg-card shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </span>
    </button>
  );
}
