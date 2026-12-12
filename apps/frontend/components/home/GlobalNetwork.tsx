'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type ReactNode, type SyntheticEvent } from 'react';
import { BottomSheet, Eyebrow } from '@/components/ui';
import { PageContainer } from '@/components/layout/PageContainer';
import { MembersGlobe, type GlobeCountry } from '@/components/home/MembersGlobe';
import { CountryFlag } from '@/components/members/CountryFlag';
import { openSearch } from '@/lib/search/open-search';
import { usePhoneText } from '@/lib/hooks/usePhoneText';
import type { ServiceLineSummary } from '@/lib/members/service-summary';

// Countries listed before the "All …" link; every service line is listed ("Other" included).
const TOP_COUNTRIES = 5;
const AI_EXAMPLES = ['I need a tax expert in India', 'Show me articles on GST', 'Find events in UAE'];

const countryHref = (country: string) => `/members?country=${encodeURIComponent(country)}`;
const categoryHref = (id: string) => `/members?categoryId=${id}`;
const areasLabel = (n: number) => `${n} ${n === 1 ? 'area' : 'areas'}`;

type Sheet = { kind: 'countries' } | { kind: 'services'; lineId?: string } | null;

/**
 * "Global network": the members globe beside the top countries and the service lines, with an AI
 * search box under them. Hovering a country row turns the globe to it. The "All …" links open the
 * full lists (a sheet on phones, a dialog on larger screens). Phones swap the two columns for two
 * count tiles that open the same lists. Without service data the services column is left out.
 */
export function GlobalNetwork({
  countries,
  serviceLines,
  totalServices,
}: {
  countries: GlobeCountry[];
  serviceLines: ServiceLineSummary[];
  totalServices: number;
}) {
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const onFocusChange = useCallback((i: number | null) => setFocusIndex(i), []);
  const [sheet, setSheet] = useState<Sheet>(null);

  const totalMembers = countries.reduce((sum, c) => sum + c.count, 0);
  const hasServices = serviceLines.length > 0;

  return (
    <section className="overflow-hidden border-b border-line py-10 sm:py-24" aria-labelledby="global-network-title">
      <PageContainer width="home">
        <Eyebrow>Global network</Eyebrow>
        <h2 id="global-network-title" className="font-brand mt-4 text-section-title text-ink">
          <span className="text-accent">{totalMembers}</span> members across{' '}
          <span className="text-accent">{countries.length}</span> {countries.length === 1 ? 'country' : 'countries'}
          {hasServices ? (
            <>
              {' '}
              and <span className="text-accent">{totalServices}</span> services.
            </>
          ) : (
            '.'
          )}
        </h2>
        <p className="mt-4 max-w-[620px] text-lede text-ink-3 sm:mt-5">
          Verified practitioners in every region we serve, in tax, finance, legal and secretarial work.
        </p>

        <div className="mt-6 grid gap-8 sm:mt-10 lg:grid-cols-2 lg:items-start lg:gap-12">
          <div>
            <MembersGlobe countries={countries} focusIndex={focusIndex} onFocusChange={onFocusChange} />
            <p className="mt-1 text-center text-sm text-ink-3">
              <span className="hidden sm:inline">
                Turns on its own · drag to spin · hover a country to see its members
              </span>
              <span className="sm:hidden">Tap a flag to see who&apos;s there</span>
            </p>
          </div>

          <div className="flex flex-col gap-6">
            {/* Phones: two count tiles in place of the lists. */}
            <div className="grid grid-cols-2 gap-3 sm:hidden">
              <CountTile value={countries.length} label="Countries" onOpen={() => setSheet({ kind: 'countries' })} />
              {hasServices && (
                <CountTile value={totalServices} label="Services" onOpen={() => setSheet({ kind: 'services' })} />
              )}
            </div>

            <div className="hidden gap-7 sm:grid sm:grid-cols-2">
              <div>
                <ColumnHead title="Members by country" count={countries.length} />
                <ul>
                  {countries.slice(0, TOP_COUNTRIES).map((c, i) => (
                    <li key={c.country}>
                      <Link
                        href={countryHref(c.country)}
                        onMouseEnter={() => setFocusIndex(i)}
                        onMouseLeave={() => setFocusIndex(null)}
                        onFocus={() => setFocusIndex(i)}
                        onBlur={() => setFocusIndex(null)}
                        className={`flex min-h-11 items-center gap-2.5 text-sm transition-colors hover:text-accent ${
                          focusIndex === i ? 'text-accent' : 'text-ink'
                        }`}
                      >
                        <CountryFlag country={c.country} />
                        <span className="min-w-0 flex-1 truncate">{c.country}</span>
                        <span className="tabular-nums text-ink-3">{c.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <AllLink onClick={() => setSheet({ kind: 'countries' })}>All {countries.length} countries →</AllLink>
              </div>

              {hasServices && (
                <div>
                  <ColumnHead title="Services our members offer" count={totalServices} />
                  <ul>
                    {serviceLines.map((line) => (
                      <li key={line.id}>
                        <button
                          type="button"
                          onClick={() => setSheet({ kind: 'services', lineId: line.id })}
                          className="flex min-h-11 w-full items-center gap-2.5 py-1 text-left text-ink transition-colors hover:text-accent"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium">{line.name}</span>
                            <span className="block text-xs text-ink-3">{areasLabel(line.areas)}</span>
                          </span>
                          <span className="text-sm tabular-nums text-ink-3">{line.services}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <AllLink onClick={() => setSheet({ kind: 'services' })}>All {totalServices} services →</AllLink>
                </div>
              )}
            </div>

            <AskPanel />
          </div>
        </div>
      </PageContainer>

      {sheet?.kind === 'countries' && (
        <BottomSheet title={`All ${countries.length} countries`} centeredFrom="sm" onClose={() => setSheet(null)}>
          <ul className="px-5 py-2">
            {countries.map((c) => (
              <li key={c.country}>
                <Link
                  href={countryHref(c.country)}
                  className="flex min-h-11 items-center gap-3 border-b border-line text-base text-ink last:border-b-0 hover:text-accent"
                >
                  <CountryFlag country={c.country} />
                  <span className="flex-1">{c.country}</span>
                  <span className="text-sm tabular-nums text-ink-3">
                    {c.count} {c.count === 1 ? 'member' : 'members'}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </BottomSheet>
      )}
      {sheet?.kind === 'services' && (
        <BottomSheet title={`All ${totalServices} services`} centeredFrom="sm" onClose={() => setSheet(null)}>
          <ServicesList lines={serviceLines} focusLineId={sheet.lineId} />
        </BottomSheet>
      )}
    </section>
  );
}

function ColumnHead({ title, count }: { title: string; count: number }) {
  return (
    <div className="mb-1 flex items-baseline justify-between border-b border-line pb-2.5 text-sm">
      <h3 className="font-semibold text-ink">{title}</h3>
      <span className="tabular-nums text-ink-3">{count}</span>
    </div>
  );
}

function AllLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-1 min-h-11 text-sm font-medium text-accent transition-colors hover:text-ink"
    >
      {children}
    </button>
  );
}

function CountTile({ value, label, onOpen }: { value: number; label: string; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-28 flex-col rounded-2xl bg-bg-alt p-4 text-left text-ink"
    >
      <span className="font-brand text-headline leading-none text-accent">{value}</span>
      <span className="mt-1.5 text-sm font-medium">{label}</span>
      <span className="mt-auto pt-2 text-sm text-accent">View all →</span>
    </button>
  );
}

// Every service line with its practice areas, each opening the directory filtered to it. Opened
// from a line's row, the list starts at that line.
function ServicesList({ lines, focusLineId }: { lines: ServiceLineSummary[]; focusLineId?: string }) {
  useEffect(() => {
    if (focusLineId) document.getElementById(`service-line-${focusLineId}`)?.scrollIntoView({ block: 'start' });
  }, [focusLineId]);

  return (
    <div className="px-5 pb-4">
      {lines.map((line) => (
        <section key={line.id} id={`service-line-${line.id}`} className="scroll-mt-2 pt-4">
          <h3 className="flex items-baseline justify-between gap-3 text-sm font-semibold text-ink">
            {line.name}
            <span className="font-normal text-ink-3">
              {areasLabel(line.areas)} · {line.services} {line.services === 1 ? 'service' : 'services'}
            </span>
          </h3>
          <ul className="mt-1">
            {line.categories.map((c) => (
              <li key={c.id}>
                <Link
                  href={categoryHref(c.id)}
                  className="flex min-h-11 items-center gap-3 border-b border-line text-base text-ink-2 hover:text-accent"
                >
                  <span className="flex-1">{c.name}</span>
                  <span className="text-sm tabular-nums text-ink-3">{c.services}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// The AI search box: a question typed here, or an example, opens AI search with it already running.
// Phones get the short version (label and box only).
function AskPanel() {
  const [text, setText] = useState('');
  const placeholder = usePhoneText(
    'Transfer pricing expert for a UAE subsidiary',
    'Ask anything, e.g. tax expert in India'
  );
  const submit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    openSearch(text.trim());
  };

  return (
    <div className="border-t border-line pt-7 sm:rounded-3xl sm:border-t-0 sm:bg-bg-alt sm:p-6">
      {/* One line: the green AI label, then (larger screens) what it does. */}
      <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-sm leading-relaxed">
        <span className="font-medium text-accent">AI search</span>
        <span className="hidden text-ink-3 sm:inline">
          Ask in your own words, and GrowXQ AI will find the right find for you.
        </span>
      </p>
      <form
        onSubmit={submit}
        role="search"
        className="mt-2.5 flex h-[52px] items-center gap-2.5 rounded-2xl border border-line-2 bg-bg-card pl-3.5 pr-1.5 sm:mt-3"
      >
        <span className="flex-none text-accent">
          <SparkleIcon />
        </span>
        <label htmlFor="global-network-ask" className="sr-only">
          Ask GrowXQ AI search
        </label>
        <input
          id="global-network-ask"
          type="search"
          enterKeyHint="search"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-4 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Ask"
          className="flex size-10 flex-none items-center justify-center rounded-xl bg-accent text-ink transition-colors hover:bg-accent-2"
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </form>
      <div className="mt-3 hidden flex-wrap gap-2 sm:flex">
        {AI_EXAMPLES.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => openSearch(q)}
            className="flex h-8 items-center rounded-full border border-line-2 bg-bg-card px-3.5 text-sm text-ink-2 transition-colors hover:border-ink hover:text-ink"
          >
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

// The four-point sparkle the site uses to mark AI (as on the floating "Ask GrowXQ" button).
function SparkleIcon() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4L12 2Z" />
    </svg>
  );
}
