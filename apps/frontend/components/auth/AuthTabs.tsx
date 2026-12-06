'use client';

export type AuthView = 'signin' | 'signup';

const TABS: { view: AuthView; label: string }[] = [
  { view: 'signin', label: 'Sign in' },
  { view: 'signup', label: 'Sign up' },
];

// The pill switch above the auth card (same spot and look as the old User / Member switch).
export function AuthTabs({ view, onChange }: { view: AuthView; onChange: (view: AuthView) => void }) {
  return (
    <div role="tablist" className="mb-6 inline-flex w-fit self-start rounded-full border border-line bg-bg-alt p-1">
      {TABS.map((tab) => (
        <button
          key={tab.view}
          type="button"
          role="tab"
          aria-selected={view === tab.view}
          onClick={() => onChange(tab.view)}
          className={`min-h-11 rounded-full px-[18px] py-2 text-[13px] font-medium transition-colors sm:min-h-[36px] ${
            view === tab.view ? 'bg-ink text-bg' : 'text-ink-3 hover:text-ink'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
