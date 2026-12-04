'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Logo } from '@/components/Logo';
import { SidebarNav, SidebarFooter } from '@/components/layout/Sidebar';
import type { Profile } from '@/lib/auth/types';

// Mobile-only, below 1024px.
export function MobileDrawer({ user, photoUrl = null }: { user: Profile | null; photoUrl?: string | null }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      <div
        className={`sticky top-0 z-20 flex items-center justify-between border-b bg-ink px-4 py-3 min-[1024px]:hidden ${pathname === '/' ? 'border-transparent' : 'border-white/10'}`}
      >
        {/* Tap areas grow to 44px through padding cancelled by negative margin, so the bar keeps
            its 62px height (STICKY_UNDER_MOBILE_BAR depends on it). The logo's wrapper becomes a flex
            box so its image is vertically centred instead of riding above a text-line descender gap. */}
        {/* Home page: full lockup at the top, then just the mark after scrolling. */}
        <Logo variant="nav" collapseOnScroll={pathname === '/'} className="-my-1 h-[45px] py-1 [&>span]:flex" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="-my-1 -mr-2 flex h-11 w-11 items-center justify-center text-white"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="4" y1="7" x2="20" y2="7" />
            <line x1="4" y1="12" x2="20" y2="12" />
            <line x1="4" y1="17" x2="20" y2="17" />
          </svg>
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 min-[1024px]:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-ink pb-4">
            <div className="flex items-center justify-between px-5 py-6">
              <Logo variant="sidebar" />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="-mr-2 flex h-11 w-11 items-center justify-center text-white/80 hover:text-white"
              >
                ✕
              </button>
            </div>
            <SidebarNav user={user} variant="full" />
            <SidebarFooter user={user} photoUrl={photoUrl} variant="full" />
          </div>
        </div>
      )}
    </>
  );
}
