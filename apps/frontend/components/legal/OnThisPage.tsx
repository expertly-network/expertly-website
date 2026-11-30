'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useActiveSection } from '@/lib/hooks/useActiveSection';

export interface OnThisPageItem {
  id: string;
  label: string;
}

// The sticky "On this page" list beside a long document. Highlights the section being read and
// keeps that entry in view when the list itself is taller than the screen.
export function OnThisPage({ items }: { items: OnThisPageItem[] }) {
  const ids = useMemo(() => items.map((i) => i.id), [items]);
  const active = useActiveSection(ids);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    const link = active ? nav?.querySelector<HTMLElement>(`a[href="#${active}"]`) : null;
    if (!nav || !link) return;
    const top = link.offsetTop - nav.offsetTop;
    if (top < nav.scrollTop || top + link.offsetHeight > nav.scrollTop + nav.clientHeight) {
      nav.scrollTo({ top: top - nav.clientHeight / 3, behavior: 'smooth' });
    }
  }, [active]);

  return (
    <nav
      ref={navRef}
      aria-label="On this page"
      className="sticky top-24 hidden max-h-[calc(100vh-8rem)] overflow-y-auto lg:block"
    >
      <p className="text-eyebrow uppercase tracking-[0.12em] text-ink-3">On this page</p>
      <ol className="mt-4 flex flex-col gap-2.5 border-l border-line">
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={isActive ? 'location' : undefined}
                className={`-ml-px block border-l pl-4 text-sm leading-5 transition-colors ${
                  isActive
                    ? 'border-accent font-medium text-ink'
                    : 'border-transparent text-ink-3 hover:border-ink hover:text-ink'
                }`}
              >
                {item.label}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
