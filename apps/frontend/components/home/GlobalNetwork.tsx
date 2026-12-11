'use client';

import Link from 'next/link';
import { useCallback, useState } from 'react';
import { Eyebrow } from '@/components/ui';
import { PageContainer } from '@/components/layout/PageContainer';
import { MembersGlobe, type GlobeCountry } from '@/components/home/MembersGlobe';

const LISTED = 5;

const membersLabel = (n: number) => `${n} ${n === 1 ? 'member' : 'members'}`;

/**
 * "Members around the world": a globe with a marker per country beside the totals and the
 * countries with the most members. Hovering a country row turns the globe to it; each row opens
 * the directory filtered to that country.
 */
export function GlobalNetwork({ countries }: { countries: GlobeCountry[] }) {
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const onFocusChange = useCallback((i: number | null) => setFocusIndex(i), []);

  const total = countries.reduce((sum, c) => sum + c.count, 0);
  const listed = countries.slice(0, LISTED);
  const more = countries.length - listed.length;

  return (
    <section className="overflow-hidden border-b border-line py-10 sm:py-24" aria-labelledby="global-network-title">
      <PageContainer width="home" className="grid gap-6 sm:gap-12 lg:grid-cols-2 lg:items-center">
        <div className="order-2 lg:order-1">
          <MembersGlobe countries={countries} focusIndex={focusIndex} onFocusChange={onFocusChange} />
        </div>

        <div className="order-1 lg:order-2">
          <Eyebrow>Global network</Eyebrow>
          <h2 id="global-network-title" className="font-brand mt-4 text-section-title text-ink">
            <span className="text-accent">{membersLabel(total)}</span> across{' '}
            {countries.length === 1 ? '1 country' : `${countries.length} countries`}.
          </h2>
          <p className="mt-4 text-lede text-ink-3 sm:mt-5">
            Verified practitioners in every region we serve, reachable directly across borders.
          </p>

          <ol className="mt-6 divide-y divide-line border-y border-line sm:mt-8">
            {listed.map((c, i) => (
              <li key={c.country}>
                <Link
                  href={`/members?country=${encodeURIComponent(c.country)}`}
                  onMouseEnter={() => setFocusIndex(i)}
                  onMouseLeave={() => setFocusIndex(null)}
                  onFocus={() => setFocusIndex(i)}
                  onBlur={() => setFocusIndex(null)}
                  className={`flex min-h-11 items-center gap-4 py-3 transition-colors hover:text-accent ${
                    focusIndex === i ? 'text-accent' : 'text-ink'
                  }`}
                >
                  <span className="w-6 font-mono text-xs text-ink-4">{String(i + 1).padStart(2, '0')}</span>
                  <span className="flex-1 text-base font-medium">{c.country}</span>
                  <span className="text-sm text-ink-3">{membersLabel(c.count)}</span>
                  <span aria-hidden="true" className="text-ink-4">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {more > 0 && (
            <p className="mt-4 text-sm text-ink-3">
              and {more} more {more === 1 ? 'country' : 'countries'}.{' '}
              <Link href="/members" className="font-medium text-accent hover:underline">
                Browse all members
              </Link>
            </p>
          )}
        </div>
      </PageContainer>
    </section>
  );
}
