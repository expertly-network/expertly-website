'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Globe } from 'cobe';
import { mustHotlink } from '@/lib/images';
import { anglesFor, project, spreadPhotos, turnSpeed, type PhotoSpot } from '@/lib/members/globe-layout';
import type { MemberCountryPreviewDto } from '@shared/member';

export interface GlobeCountry {
  country: string;
  count: number;
  /** [lat, lng] in degrees. */
  location: readonly [number, number];
  /** A few of the country's members: the first is pictured on the globe, all of them in its card. */
  members: MemberCountryPreviewDto[];
}

// The globe's colours come from the design tokens, read once it mounts (cobe wants 0–1 RGB).
function tokenRgb(name: string, fallback: [number, number, number]): [number, number, number] {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255] : fallback;
}

// Shortest signed angle from a to b, so a focus turn never spins the long way round.
function angleDelta(a: number, b: number): number {
  return ((((b - a) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
}

const RESTING_THETA = 0.25;

// Photo size and the space kept between photos, in px; smaller when the globe is phone-sized.
const photoSize = (globeWidth: number) => (globeWidth < 420 ? 28 : 36);
const PHOTO_GAP = 5;
// Countries fade in over this much of the turn from the rim (0) to facing the viewer (1).
const RIM_FADE = 0.2;
const DOT_REACH = 22;
// Grace for the pointer to cross from a photo to its card.
const CLOSE_DELAY_MS = 160;
// Furthest tilt by dragging: almost to the poles, never over them (the map would be upside down).
const MAX_TILT = 1.4;
// How long a dragged globe stays as it was left before it turns by itself again.
const REST_AFTER_DRAG_MS = 2500;

const membersLabel = (n: number) => `${n} ${n === 1 ? 'member' : 'members'}`;

/**
 * A slowly turning WebGL globe with a dot per country, sized by member count, and one member's photo
 * beside every dot that faces the viewer; photos of close neighbours are nudged apart. It stops
 * turning while the pointer is over it. Hovering or tapping a photo or dot opens a card with the
 * country's members; `focusIndex` (set from the country list) turns the globe to that country. The
 * library loads only when the globe scrolls into view, the globe holds still for reduced-motion
 * users, and without WebGL nothing renders (the list beside it carries the same information).
 */
export function MembersGlobe({
  countries,
  focusIndex,
  onFocusChange,
}: {
  countries: GlobeCountry[];
  focusIndex: number | null;
  onFocusChange: (index: number | null) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<number | null>(focusIndex);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const markerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const photoRefs = useRef<(HTMLDivElement | null)[]>([]);

  focusRef.current = focusIndex;

  useEffect(() => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    if (!wrap || !stage) return;

    let globe: Globe | null = null;
    let frame = 0;
    let visible = false;
    let disposed = false;
    let phi = anglesFor(countries[0]?.location ?? [20, 77])[0];
    let theta = RESTING_THETA;
    let drag: { x: number; y: number; phi: number; theta: number; moved: boolean } | null = null;
    let hovering = false;
    let restUntil = 0;
    let speed = turnSpeed(1);
    let bestDepth = 1;
    let width = stage.offsetWidth;
    const spots: PhotoSpot[] = countries.map(() => ({ x: 0, y: 0, fade: 0, dx: 0, dy: 0 }));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const maxCount = Math.max(1, ...countries.map((c) => c.count));

    // A photo's centre sits just above its dot.
    const lift = () => photoSize(width) / 2 + 8;

    // Moves every country's dot target and photo to where the globe now shows it.
    const place = () => {
      bestDepth = -1;
      countries.forEach((c, i) => {
        const p = project(c.location, phi, theta);
        bestDepth = Math.max(bestDepth, p.depth);
        spots[i].x = p.x * width;
        spots[i].y = p.y * width;
        spots[i].fade = Math.min(1, Math.max(0, p.depth / RIM_FADE));
      });
      spreadPhotos(spots, photoSize(width) + PHOTO_GAP);
      spots.forEach((s, i) => {
        const marker = markerRefs.current[i];
        const photo = photoRefs.current[i];
        if (!marker || !photo) return;
        marker.style.visibility = s.fade > 0 ? 'visible' : 'hidden';
        marker.style.opacity = String(s.fade);
        marker.style.transform = `translate(${s.x}px, ${s.y}px)`;
        photo.style.transform = `translate(${s.dx}px, ${s.dy - lift()}px)`;
      });
    };

    const tick = () => {
      frame = 0;
      if (!globe || !visible) return;
      const focus = focusRef.current;
      if (drag || hovering) {
        // Dragging moves phi directly; under the pointer the globe holds still, so a hovered marker
        // never slides away from it.
      } else if (focus !== null && countries[focus]) {
        const [targetPhi, targetTheta] = anglesFor(countries[focus].location);
        phi += angleDelta(phi, targetPhi) * 0.08;
        theta += (Math.min(Math.max(targetTheta, -0.6), 0.6) - theta) * 0.08;
      } else if (performance.now() > restUntil) {
        // Eased, so the change of pace over the ocean is a glide.
        speed += (turnSpeed(bestDepth) - speed) * 0.05;
        if (!reducedMotion) phi += speed;
        theta += (RESTING_THETA - theta) * 0.03;
      }
      globe.update({ phi, theta });
      place();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    // CSS pixels: cobe multiplies by devicePixelRatio itself.
    const size = () => ({ width, height: width });

    // Every globe gets a canvas of its own. cobe leaves WebGL attributes enabled when destroyed, so a
    // second globe on the same canvas draws its markers but not the map.
    let rebuilds = 0;
    const clear = () => {
      globe?.destroy();
      globe = null;
      stage.replaceChildren();
    };

    const create = async () => {
      try {
        const { default: createGlobe } = await import('cobe');
        if (disposed || globe) return;
        const canvas = document.createElement('canvas');
        canvas.className = 'size-full';
        // The browser can drop a WebGL context (GPU reset, too many open); start again, a few times at most.
        canvas.addEventListener('webglcontextlost', () => {
          if (disposed || !globe) return;
          clear();
          if (rebuilds++ < 3) void create();
          else setFailed(true);
        });
        stage.replaceChildren(canvas);
        const accent = tokenRgb('--accent', [0, 0.651, 0.51]);
        globe = createGlobe(canvas, {
          devicePixelRatio: Math.min(window.devicePixelRatio, 2),
          ...size(),
          phi,
          theta,
          dark: 0,
          diffuse: 1.2,
          mapSamples: 20000,
          mapBrightness: 2.4,
          // Dots sit on the surface, so a marker near the rim never floats off the sphere.
          markerElevation: 0,
          baseColor: [1, 1, 1],
          markerColor: accent,
          glowColor: tokenRgb('--bg-alt', [0.94, 0.93, 0.9]),
          markers: countries.map((c) => ({
            location: [c.location[0], c.location[1]],
            size: 0.05 + 0.08 * Math.sqrt(c.count / maxCount),
          })),
        });
        setReady(true);
        start();
      } catch {
        setFailed(true);
      }
    };

    const viewObserver = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) return;
        if (!globe) {
          if (!disposed) void create();
        } else start();
      },
      { rootMargin: '200px' }
    );
    viewObserver.observe(wrap);

    const resizeObserver = new ResizeObserver(() => {
      if (!stage.offsetWidth) return;
      width = stage.offsetWidth;
      wrap.style.setProperty('--photo', `${photoSize(width)}px`);
      globe?.update(size());
    });
    resizeObserver.observe(stage);

    // The country under the pointer: its photo first, else the closest dot within reach. Worked out
    // here rather than by overlapping hit areas, where a neighbour's could cover the one you mean.
    const countryAt = (e: PointerEvent | MouseEvent): number | null => {
      const box = wrap.getBoundingClientRect();
      const closest = (offset: (s: PhotoSpot) => [number, number], reach: number) => {
        let best: number | null = null;
        let bestDistance = reach;
        spots.forEach((s, i) => {
          if (s.fade < 0.3) return;
          const [dx, dy] = offset(s);
          const d = Math.hypot(box.x + s.x + dx - e.clientX, box.y + s.y + dy - e.clientY);
          if (d <= bestDistance) {
            bestDistance = d;
            best = i;
          }
        });
        return best;
      };
      return closest((s) => [s.dx, s.dy - lift()], photoSize(width) / 2 + 3) ?? closest(() => [0, 0], DOT_REACH);
    };
    const onCard = (e: Event) => e.target instanceof Element && !!e.target.closest('a');

    let closeTimer = 0;
    const open = (i: number | null) => {
      window.clearTimeout(closeTimer);
      closeTimer = 0;
      onFocusChange(i);
    };
    // With a card open, closing it or switching to another country waits a moment, so the pointer can
    // cross a neighbour's photo on its way to the card.
    let pending: number | null = null;
    const openSoon = (i: number | null) => {
      if (focusRef.current === null || focusRef.current === i) return open(i);
      if (closeTimer && pending === i) return;
      window.clearTimeout(closeTimer);
      pending = i;
      closeTimer = window.setTimeout(() => open(i), CLOSE_DELAY_MS);
    };

    // Dragging turns the globe any way round. On touch, a swipe that starts vertically scrolls the page
    // instead (touch-action: pan-y), so a phone-wide globe never traps the visitor.
    const onDown = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, phi, theta, moved: false };
      stage.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (drag) {
        const by = e.clientX - drag.x;
        const down = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(by, down) < 6) return;
        if (!drag.moved) open(null);
        drag.moved = true;
        phi = drag.phi + by * 0.006;
        theta = Math.min(MAX_TILT, Math.max(-MAX_TILT, drag.theta + down * 0.006));
        return;
      }
      if (e.pointerType !== 'mouse') return;
      if (onCard(e)) {
        window.clearTimeout(closeTimer);
        closeTimer = 0;
        return;
      }
      const i = countryAt(e);
      stage.style.cursor = i === null ? '' : 'pointer';
      openSoon(i);
    };
    let dragged = false;
    const onUp = () => {
      dragged = !!drag?.moved;
      if (dragged) restUntil = performance.now() + REST_AFTER_DRAG_MS;
      drag = null;
    };
    const onClick = (e: MouseEvent) => {
      if (!dragged) open(countryAt(e));
      dragged = false;
    };
    // Hold still while the pointer is over the globe (its photos and cards included).
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') hovering = true;
    };
    const onLeave = (e: PointerEvent) => {
      hovering = false;
      if (e.pointerType === 'mouse') openSoon(null);
    };
    // A tap elsewhere on the page closes the card (touch has no pointer leaving).
    const onOutside = (e: PointerEvent) => {
      if (focusRef.current !== null && e.target instanceof Node && !wrap.contains(e.target)) open(null);
    };
    document.addEventListener('pointerdown', onOutside);
    wrap.addEventListener('pointerenter', onEnter);
    wrap.addEventListener('pointerleave', onLeave);
    wrap.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);
    stage.addEventListener('click', onClick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(closeTimer);
      viewObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('pointerdown', onOutside);
      wrap.removeEventListener('pointerenter', onEnter);
      wrap.removeEventListener('pointerleave', onLeave);
      wrap.removeEventListener('pointermove', onMove);
      stage.removeEventListener('pointerdown', onDown);
      stage.removeEventListener('pointerup', onUp);
      stage.removeEventListener('pointercancel', onUp);
      stage.removeEventListener('click', onClick);
      clear();
    };
  }, [countries, onFocusChange]);

  if (failed) return null;

  return (
    <div ref={wrapRef} className="relative mx-auto aspect-square w-full max-w-[min(100%,560px)]">
      {!ready && <div aria-hidden="true" className="absolute inset-[6%] animate-pulse rounded-full bg-bg-alt" />}
      <div
        ref={stageRef}
        aria-label="Globe showing the countries GrowXQ members are based in"
        role="img"
        className={`size-full cursor-grab touch-pan-y transition-opacity duration-700 active:cursor-grabbing ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
      {/* place() positions these every frame. The globe handles the pointer (countryAt), so only an open
          card takes it; the buttons are for keyboards and screen readers. */}
      {ready &&
        countries.map((c, i) => {
          const active = focusIndex === i;
          return (
            <div
              key={c.country}
              ref={(el) => {
                markerRefs.current[i] = el;
              }}
              onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onFocusChange(null)}
              className={`pointer-events-none invisible absolute left-0 top-0 ${active ? 'z-10' : ''}`}
            >
              <button
                type="button"
                onFocus={() => onFocusChange(i)}
                onClick={() => onFocusChange(i)}
                aria-label={`${c.country}: ${membersLabel(c.count)}`}
                aria-expanded={active}
                className="absolute size-11 -translate-x-1/2 -translate-y-1/2 rounded-full"
              />
              <div
                ref={(el) => {
                  photoRefs.current[i] = el;
                }}
                className="absolute"
              >
                <CountryPhoto country={c} active={active} />
                <CountryCard country={c} active={active} />
              </div>
            </div>
          );
        })}
    </div>
  );
}

// The photo a country always shows: one member, with the member count when there are more.
// Decorative: the country's button already names it.
function CountryPhoto({ country: c, active }: { country: GlobeCountry; active: boolean }) {
  const member = c.members[0];
  if (!member) return null;
  return (
    <div
      aria-hidden="true"
      data-photo={c.country}
      className={`absolute size-[var(--photo,36px)] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-md ring-2 transition-shadow ${
        active ? 'ring-accent' : 'ring-bg-card'
      }`}
    >
      <MemberAvatar member={member} className="size-full" />
      {c.count > 1 && (
        <span className="absolute -bottom-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[10px] font-semibold leading-none text-bg ring-2 ring-bg-card">
          {c.count}
        </span>
      )}
    </div>
  );
}

// The marker's tooltip: a few members' photos, the country and its count, opening the directory
// filtered to that country. Rendered for every marker (so photos are ready), shown when active.
function CountryCard({ country: c, active }: { country: GlobeCountry; active: boolean }) {
  const extra = c.count - c.members.length;
  return (
    <Link
      href={`/members?country=${encodeURIComponent(c.country)}`}
      tabIndex={active ? 0 : -1}
      aria-hidden={!active}
      className={`absolute bottom-[calc(var(--photo,36px)/2+8px)] left-0 flex w-max max-w-[240px] -translate-x-1/2 flex-col gap-2.5 rounded-2xl border border-line bg-bg-card p-3 shadow-xl transition-all duration-200 ${
        active ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-1.5 opacity-0'
      }`}
    >
      <span className="flex items-center">
        {c.members.map((m, i) => (
          <span key={m.slug} className={`relative rounded-full ring-2 ring-bg-card ${i > 0 ? '-ml-1.5' : ''}`}>
            <MemberAvatar member={m} className="size-9" />
          </span>
        ))}
        {extra > 0 && (
          <span className="relative -ml-1.5 flex size-9 items-center justify-center rounded-full bg-ink text-xs font-semibold text-bg ring-2 ring-bg-card">
            +{extra}
          </span>
        )}
      </span>
      <span className="flex items-baseline justify-between gap-4">
        <span className="text-sm font-medium text-ink">{c.country}</span>
        <span className="whitespace-nowrap text-xs text-ink-3">{membersLabel(c.count)} →</span>
      </span>
    </Link>
  );
}

// A member's photo, or their initials when there's none or it fails to load.
function MemberAvatar({ member: m, className }: { member: MemberCountryPreviewDto; className: string }) {
  const [broken, setBroken] = useState(false);
  if (m.photoUrl && !broken) {
    return (
      <Image
        src={m.photoUrl}
        unoptimized={mustHotlink(m.photoUrl)}
        alt={m.name}
        width={36}
        height={36}
        onError={() => setBroken(true)}
        className={`rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={m.name}
      className={`flex items-center justify-center rounded-full bg-neon text-xs font-semibold text-ink-2 ${className}`}
    >
      {m.initials}
    </span>
  );
}
