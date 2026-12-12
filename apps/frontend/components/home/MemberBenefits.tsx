'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Eyebrow } from '@/components/ui';
import { PageContainer } from '@/components/layout/PageContainer';
import { VerticalsOrbit } from '@/components/home/VerticalsOrbit';
import { STICKY_UNDER_MOBILE_BAR } from '@/lib/ui/mobile';
import { openSearch } from '@/lib/search/open-search';
import type { Channel, Vertical } from '@/components/home/verticals-data';

// The six member benefits around the dial. The section pins while you scroll through it: the dial
// turns from one benefit to the next and the panel shows the one at the top (beside the dial on
// large screens, under a smaller dial on phones). Short, wide screens (a zoomed-in laptop, a tablet or
// phone held sideways) get the side-by-side layout too: stacked, the dial would shrink to nothing.
// Clicking or tapping a benefit scrolls to it.
// Portrait phones keep the bottom clear (pb-20) for the floating search button.
// The pinned screen is sized in svh, not dvh: on phones dvh changes as the browser's address bar
// hides and returns while scrolling, which resized the dial on every scroll direction change.
// Portrait phones size the dial from the space between the title and panel, with clearance around
// its labels. A short phone held sideways puts the dial beside the title and panel.

const HOLD = 0.04; // share of the scroll held on the first and last benefit

export function MemberBenefits({ benefits }: { benefits: readonly Vertical[] }) {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const posRef = useRef(0);
  const litRef = useRef(0);
  const [active, setActive] = useState(-1);
  const [visible, setVisible] = useState(false);
  const last = benefits.length - 1;

  // Scroll geometry: where the pinned part sticks and how far the section scrolls while pinned.
  const geometry = useCallback(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    if (!section || !pin) return null;
    const stickyTop = parseFloat(getComputedStyle(pin).top) || 0;
    const travel = Math.max(1, section.offsetHeight - pin.offsetHeight);
    return { section, stickyTop, travel };
  }, []);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const g = geometry();
      if (!g) return;
      const top = g.section.getBoundingClientRect().top;
      const progress = Math.min(1, Math.max(0, (g.stickyTop - top) / g.travel));
      const pos = Math.min(1, Math.max(0, (progress - HOLD) / (1 - 2 * HOLD))) * last;
      // The dial lights up over the last stretch before the section pins.
      const lit = Math.min(1, Math.max(0, 1 - (top - g.stickyTop) / (window.innerHeight * 0.5)));
      posRef.current = pos;
      litRef.current = lit;
      const next = lit > 0.5 ? Math.round(pos) : -1;
      setActive((a) => (a === next ? a : next));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '200px 0px' });
    if (sectionRef.current) io.observe(sectionRef.current);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [geometry, last]);

  const goTo = useCallback(
    (i: number) => {
      const g = geometry();
      if (!g) return;
      const progress = HOLD + (1 - 2 * HOLD) * (i / last);
      const sectionTop = g.section.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: sectionTop - g.stickyTop + progress * g.travel + 1, behavior: 'smooth' });
    },
    [geometry, last]
  );

  const shown = Math.max(0, active);

  return (
    <section ref={sectionRef} aria-labelledby="layers-title" className="relative h-[320vh] bg-ink lg:h-[300vh]">
      <div
        ref={pinRef}
        className={`member-benefit-pin sticky ${STICKY_UNDER_MOBILE_BAR} flex h-[calc(100svh-61px)] flex-col justify-center overflow-hidden pb-20 pt-6 max-sm:pt-4 [@media(max-height:700px)]:pt-3 sm:max-lg:landscape:pb-14 sm:max-lg:landscape:pt-3 lg:top-0 lg:h-dvh lg:justify-start lg:pb-16 lg:pt-8`}
      >
        <PageContainer
          width="home"
          className="member-benefit-layout grid w-full grid-rows-[auto_auto_auto] content-center gap-5 max-sm:flex max-sm:min-h-0 max-sm:flex-1 max-sm:flex-col max-sm:gap-4 [@media(max-height:700px)]:gap-3 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:min-h-0 lg:flex-1 lg:grid-rows-[auto_auto] lg:content-center lg:gap-x-14 lg:gap-y-10 sm:max-lg:landscape:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:max-lg:landscape:grid-rows-[auto_auto] sm:max-lg:landscape:gap-x-8 sm:max-lg:landscape:gap-y-4"
        >
          <div className="member-benefit-heading text-center lg:col-span-2 lg:row-start-1 sm:max-lg:landscape:col-start-1 sm:max-lg:landscape:row-start-1 sm:max-lg:landscape:self-end sm:max-lg:landscape:text-left">
            <Eyebrow dark>For members</Eyebrow>
            <h2
              id="layers-title"
              className="font-brand mt-3 scroll-mt-24 max-sm:mt-2 text-heading text-bg lg:text-headline"
            >
              Ways we help <span className="text-accent">our members grow</span>.
            </h2>
          </div>

          {/* Phones reserve space above and below the dial; container units size it from the
              remaining space, so the heading and benefit card never crowd its outer labels. */}
          <div className="member-benefit-stage flex items-center justify-center max-sm:-mx-5 max-sm:min-h-0 max-sm:flex-1 max-sm:py-5 max-sm:[container-type:size] lg:col-start-2 lg:row-start-2 sm:max-lg:landscape:col-start-2 sm:max-lg:landscape:row-span-2 sm:max-lg:landscape:row-start-1">
            <div
              role="group"
              aria-label={`The six member benefits. Showing ${benefits[shown].title}.`}
              className="member-benefit-orbit relative aspect-square w-[min(74vw,34dvh)] sm:w-[min(60vw,38dvh)] lg:w-[min(100%,58dvh,540px)] sm:max-lg:landscape:!w-[min(100%,calc(100dvh-170px),540px)] max-sm:!w-[min(100cqw,100cqh)]"
            >
              <VerticalsOrbit
                labels={benefits.map((b) => b.label)}
                posRef={posRef}
                litRef={litRef}
                active={active}
                visible={visible}
                onSelect={goTo}
              />
            </div>
          </div>

          {/* The benefit at the top of the dial. All six share one grid cell, so the panel keeps the
              height of the longest and nothing below it jumps. Hidden from screen readers, which get
              the full list below. Phones: a soft card anchored at the bottom of the pinned screen. */}
          <div className="member-benefit-card mx-auto grid w-full max-w-xl max-sm:flex-none max-sm:rounded-2xl max-sm:border max-sm:border-white/10 max-sm:bg-white/[0.04] max-sm:px-5 max-sm:py-3.5 lg:col-start-1 lg:row-start-2 lg:mx-0 lg:self-center sm:max-lg:landscape:col-start-1 sm:max-lg:landscape:row-start-2 sm:max-lg:landscape:mx-0 sm:max-lg:landscape:self-start">
            {benefits.map((b, i) => (
              <div
                key={b.title}
                aria-hidden={i !== shown}
                className={`[grid-area:1/1] transition-opacity duration-500 motion-reduce:transition-none ${
                  i === shown ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                {/* The number sits above the title; no status pill, since the "Delivered through" pills
                    show what is live. Phones drop both: the dial already names the benefit at its top,
                    so the card keeps just the summary and channels and the dial gets the room. */}
                <p
                  aria-hidden="true"
                  className="font-brand text-title leading-none text-white/40 max-sm:hidden sm:text-heading"
                >
                  {String(i + 1).padStart(2, '0')}
                </p>
                <h3 className="font-brand mt-1 text-title text-accent max-sm:hidden sm:mt-2 sm:text-heading lg:text-section-title">
                  {b.title}
                </h3>
                {/* Short phone screens hide the summary to give the dial and its labels room;
                    very short screens also hide the longer description. */}
                {b.summary && (
                  <p className="member-benefit-summary sm:mt-1.5 text-sm leading-snug text-white/65">
                    {/* Phones hide the title above, so the summary leads with the benefit's name. */}
                    <span className="font-medium text-accent sm:hidden">{b.label}: </span>
                    {b.summary}
                  </p>
                )}
                {b.description ? (
                  <div className="member-benefit-description mt-3 max-w-xl space-y-3 text-sm leading-relaxed text-white/65 sm:mt-5 sm:text-base lg:text-lg max-sm:hidden [@media(max-height:480px)]:hidden">
                    {/* With delivery channels, the pills take the second paragraph's place. */}
                    {(b.channels ? b.description.slice(0, 1) : b.description).map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                    {/* An aside (e.g. inviting vendors to pitch) reads as the second paragraph. */}
                    {b.aside && (
                      <p>
                        {b.aside.text}{' '}
                        <a
                          href={b.aside.href}
                          tabIndex={i === shown ? 0 : -1}
                          className="whitespace-nowrap text-accent underline-offset-4 hover:underline"
                        >
                          {b.aside.linkLabel} →
                        </a>
                      </p>
                    )}
                  </div>
                ) : (
                  <ul className="mt-3 flex flex-col gap-1.5 text-sm text-white/65 sm:mt-5 sm:gap-2.5 sm:text-base lg:gap-3 lg:text-lg max-sm:hidden [@media(max-height:480px)]:hidden">
                    {b.outcomes.map((o) => (
                      <li key={o} className="flex items-start gap-2.5">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="mt-0.5 size-4 flex-none text-accent sm:mt-1"
                        >
                          <path d="M5 12.5l4.5 4.5L19 7.5" />
                        </svg>
                        <span>{o}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {b.channels && <ChannelPills channels={b.channels} active={i === shown} />}
              </div>
            ))}
          </div>
        </PageContainer>

        {/* Screen readers get all six at once instead of the scroll-driven panel. */}
        <ul className="sr-only">
          {benefits.map((b) => (
            <li key={b.title}>
              {b.title}: {b.description?.join(' ') ?? `${b.outcomes.join('. ')}.`}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const LINK_PILL =
  'hidden border-white/15 text-white/85 transition-colors hover:border-accent hover:text-white sm:inline-flex';
const PILL = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs sm:px-3 sm:text-sm';

/** How a benefit is delivered. Live channels with a page link to it on larger screens; on phones the
 *  card is a summary, so the pills are plain labels (no undersized tap targets). Not-built channels
 *  are muted with "soon" and never linked. */
function ChannelPills({ channels, active }: { channels: readonly Channel[]; active: boolean }) {
  return (
    <div className="member-benefit-channels mt-3 sm:mt-6">
      <p className="text-mono-label text-white/40 max-sm:hidden">Delivered through</p>
      <ul className="mt-2 flex flex-wrap gap-1.5 sm:mt-3 sm:gap-2">
        {/* Live channels first, then the ones still to come; each group keeps its listed order. */}
        {[...channels.filter((c) => !c.soon), ...channels.filter((c) => c.soon)].map((c) => {
          const dot = (
            <span
              aria-hidden="true"
              className={`size-1.5 flex-none rounded-full ${c.soon ? 'border border-white/30' : 'bg-accent'}`}
            />
          );
          if (c.soon) {
            return (
              <li key={c.name} className={`${PILL} border-dashed border-white/15 text-white/45`}>
                {dot}
                {c.name}
                <span className="text-white/30">· soon</span>
              </li>
            );
          }
          const arrow = (
            <span aria-hidden="true" className="text-white/40">
              →
            </span>
          );
          const label = (
            <>
              {dot}
              {c.name}
            </>
          );
          return (
            <li key={c.name}>
              {c.href || c.action ? (
                <>
                  <span className={`${PILL} border-white/15 text-white/85 sm:hidden`}>{label}</span>
                  {c.href ? (
                    <Link href={c.href} tabIndex={active ? 0 : -1} className={`${PILL} ${LINK_PILL}`}>
                      {label}
                      {arrow}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openSearch()}
                      tabIndex={active ? 0 : -1}
                      className={`${PILL} ${LINK_PILL}`}
                    >
                      {label}
                      {arrow}
                    </button>
                  )}
                </>
              ) : (
                <span className={`${PILL} border-white/15 text-white/85`}>{label}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
