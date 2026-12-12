'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { SearchModal } from '@/components/home/SearchModal';
import { OPEN_SEARCH_EVENT, openSearchQuery } from '@/lib/search/open-search';
import type { SearchScope } from '@shared/search';
import { LIBRARY_PATH, ARTICLE_WRITE_PATH } from '@/lib/routes';

// Pages where a fixed bottom bar would clash with the page's own UI (forms, editors, the member
// profile's mobile action bar, admin tables).
const HIDDEN_PREFIXES = ['/admin', '/apply', ARTICLE_WRITE_PATH, '/login', '/signup', '/onboarding'];

// The floating "Ask GrowXQ" launcher from the design prototype (design/static_html/assets/
// home.css `.floating-search`): a dark pill at the bottom centre that appears only while the visitor
// is scrolling back up past the hero (it tucks away again on scroll down), hides near the footer,
// and opens the AI search modal. ⌘K / Ctrl+K opens
// it from anywhere. On Articles, Events and Members it searches just that section.
export function FloatingSearch() {
  const pathname = usePathname() ?? '/';
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  // What the modal runs as it opens: a question passed to openSearch(), else nothing.
  const [initialQuery, setInitialQuery] = useState('');
  const hidden = HIDDEN_PREFIXES.some((p) => pathname.startsWith(p)) || /^\/members\/[^/]+/.test(pathname);

  const scope: SearchScope = pathname.startsWith(LIBRARY_PATH)
    ? 'articles'
    : pathname.startsWith('/events')
      ? 'events'
      : pathname.startsWith('/members')
        ? 'members'
        : 'all';
  const label =
    scope === 'articles'
      ? 'Ask the library'
      : scope === 'events'
        ? 'Find events'
        : scope === 'members'
          ? 'Find an expert'
          : 'Search experts, articles & events';

  useEffect(() => {
    if (hidden) return;
    const footer = document.querySelector('footer[aria-label="Site footer"]');
    // Small dead-band so momentum/trackpad jitter doesn't flicker the pill.
    const THRESHOLD = 6;
    let lastY = window.scrollY;
    let scrollingUp = false;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < lastY - THRESHOLD) scrollingUp = true;
      else if (y > lastY + THRESHOLD) scrollingUp = false;
      if (Math.abs(y - lastY) > THRESHOLD) lastY = y;
      const nearFooter = !!footer && footer.getBoundingClientRect().top < window.innerHeight - 16;
      const hero = pathname === '/' ? document.getElementById('hero-stellar') : null;
      const pastHero = hero ? hero.getBoundingClientRect().bottom <= 0 : y > 620;
      const problem = pathname === '/' && window.innerHeight <= 700 ? document.getElementById('problem-ring') : null;
      const problemInView =
        !!problem &&
        problem.getBoundingClientRect().top < window.innerHeight &&
        problem.getBoundingClientRect().bottom > 0;
      setVisible(scrollingUp && pastHero && !nearFooter && !problemInView);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [hidden, pathname]);

  useEffect(() => {
    if (hidden) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setInitialQuery('');
        setOpen(true);
      }
    };
    const onOpen = (e: Event) => {
      setInitialQuery(openSearchQuery(e));
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, [hidden]);

  if (hidden) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setInitialQuery('');
          setOpen(true);
        }}
        aria-label={label}
        tabIndex={visible && !open ? 0 : -1}
        aria-hidden={!visible || open}
        className={`floating-search-launcher fixed bottom-6 left-1/2 z-[90] flex -translate-x-1/2 items-center gap-3 rounded-full bg-ink py-3 pl-[18px] pr-3.5 text-white shadow-[0_18px_44px_-16px_rgba(0,0,0,0.5)] transition-[opacity,visibility,bottom] duration-200 hover:bottom-[27px] min-[1024px]:ml-7 ${
          visible && !open ? 'visible opacity-100' : 'pointer-events-none invisible opacity-0'
        }`}
      >
        <span aria-hidden="true" className="text-[15px] text-accent">
          ✦
        </span>
        <span className="floating-search-label text-sm font-medium tracking-[-0.01em] max-[560px]:hidden">{label}</span>
        {pathname === '/' && (
          <span className="floating-search-label text-sm font-medium min-[561px]:hidden">Ask GrowXQ</span>
        )}
        <span className="floating-search-shortcut rounded-[7px] bg-white/10 px-2 py-1 font-mono text-[11px] text-white/70 max-[560px]:hidden">
          ⌘K
        </span>
      </button>
      <SearchModal open={open} onClose={() => setOpen(false)} initialQuery={initialQuery} scope={scope} />
    </>
  );
}
