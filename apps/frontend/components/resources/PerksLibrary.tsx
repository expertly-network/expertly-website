'use client';
import { useMemo, useState } from 'react';
import type { PerkDto, CollectionDto } from '@shared/resource';
import { PageContainer } from '@/components/layout/PageContainer';
import { Badge, Button, ChipGroup, Card, CompactRow, CompactRowList, Select, SwipeRow } from '@/components/ui';
import { ResourceHero } from './ResourceHero';
import { ResourceImage } from './ResourceImage';
import { ResourceDialog } from './ResourceDialog';
import { PerkDrawer } from './PerkDrawer';
import { PerksSidebar } from './PerksSidebar';
import { PerkCard } from './PerkCard';
import { PerkListRow } from './PerkListRow';
import { growingBatchTarget } from '@/lib/ui/batches';

/** A Tools-page category: a `perk_category` collection, reduced to what the page needs. */
export type PerkCategoryGroup = Pick<CollectionDto, 'id' | 'title' | 'itemIds'>;
const ALL = 'All tools';

export function PerksLibrary({
  perks,
  stacks,
  categories: categoryGroups,
  signedIn,
}: {
  perks: PerkDto[];
  stacks: CollectionDto[];
  categories: PerkCategoryGroup[];
  signedIn: boolean;
}) {
  const [q, setQ] = useState('');
  const [category, setCategory] = useState(ALL);
  // Catalogue "Load more" clicks; the list opens at the second batch (35) since rows are compact.
  const [loads, setLoads] = useState(1);
  const [sort, setSort] = useState('recommended');
  const [selected, setSelected] = useState<PerkDto | null>(null);
  const [stack, setStack] = useState<CollectionDto | null>(null);
  const [compared, setCompared] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [notice, setNotice] = useState('');
  // A perk can sit in several categories (collections of kind perk_category), in category order.
  const categoriesOf = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const c of categoryGroups) for (const id of c.itemIds) map.set(id, [...(map.get(id) ?? []), c.title]);
    return (p: PerkDto) => map.get(p.id) ?? [];
  }, [categoryGroups]);
  const groups = categoryGroups.filter((c) => c.itemIds.length > 0);
  const categories = [ALL, ...groups.map((c) => c.title)];
  const inCategory = new Set(groups.find((c) => c.title === category)?.itemIds ?? []);
  const growxq = perks.filter((p) => p.isGrowxq).sort((a, b) => a.sortOrder - b.sortOrder);
  const filtered = perks
    .filter(
      (p) =>
        !p.isGrowxq &&
        (category === ALL || inCategory.has(p.id)) &&
        `${p.name} ${p.tagline} ${p.description} ${p.products.join(' ')}`.toLowerCase().includes(q.toLowerCase())
    )
    .sort((a, b) =>
      sort === 'az'
        ? a.name.localeCompare(b.name)
        : Number(b.isFeatured) - Number(a.isFeatured) || a.sortOrder - b.sortOrder
    );
  const shown = filtered.slice(0, growingBatchTarget(loads));
  const comparison = perks.filter((p) => compared.includes(p.id));
  const toggleCompare = (id: string, on: boolean) =>
    setCompared((ids) => (on ? [...ids, id] : ids.filter((x) => x !== id)));
  const compare = signedIn ? { compared, onToggle: toggleCompare } : undefined;
  const open = (p: PerkDto) => {
    setNotice('');
    setSelected(p);
  };
  const eyebrow = (p: PerkDto) => categoriesOf(p).join(' · ') || p.category;
  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNotice('Code copied.');
    } catch {
      setNotice('Couldn’t copy. Select the code and copy it manually.');
    }
  }
  const status = (p: PerkDto) =>
    p.canRedeem
      ? p.offer
      : p.lockReason === 'coming_soon'
        ? 'Offer coming soon'
        : p.lockReason === 'expired'
          ? 'Offer expired'
          : p.lockReason === 'sign_in'
            ? 'Sign in to see your offer'
            : 'No offer available for your tier';
  return (
    <div>
      <ResourceHero
        title="Tools,"
        accent="negotiated for you."
        search={{
          id: 'perk-search',
          label: 'Find your next tool',
          placeholder: 'Search tools, products, GST, contracts…',
          value: q,
          phonePlaceholder: 'Search tools…',
          onSearch: (value: string) => {
            setQ(value);
            setLoads(1);
          },
        }}
      >
        Discover the tax, legal, AI and productivity tools that make a better practice. Explore the products, compare
        your options, and find your next advantage.
      </ResourceHero>
      <PageContainer className="py-8 sm:py-10">
        {stacks.length > 0 && (
          <section aria-labelledby="stacks-heading" className="mb-9">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="mb-1 text-eyebrow text-accent">A useful place to start</p>
                <h2 id="stacks-heading" className="text-heading">
                  Build your practice toolkit.
                </h2>
              </div>
              <p className="text-sm text-ink-3">Curated stacks. Tools that work together.</p>
            </div>
            <SwipeRow label="Practice toolkits" itemWidth="70%" className="sm:grid-cols-2 sm:gap-3 xl:grid-cols-5">
              {stacks.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => setStack(s)}
                  className="group min-w-0 snap-start rounded-card border border-line bg-bg-alt/50 p-5 text-left transition-colors hover:border-accent"
                >
                  <div className="mb-5 flex -space-x-2">
                    {s.items.slice(0, 3).map((p) => (
                      <span
                        key={p.id}
                        className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-2"
                      >
                        <ResourceImage
                          src={'logoUrl' in p ? p.logoUrl : null}
                          width={32}
                          height={32}
                          className="h-full w-full object-contain"
                        />
                      </span>
                    ))}
                  </div>
                  <span className="text-xs text-ink-3">
                    0{i + 1} / {s.items.length} tools
                  </span>
                  <h3 className="mt-1 text-sm font-semibold group-hover:text-accent">
                    {s.title} <span aria-hidden="true">↗</span>
                  </h3>
                </button>
              ))}
            </SwipeRow>
          </section>
        )}
        {/* GrowXQ products: our own, as cards — or a coming-soon panel until the first one is listed. */}
        <section aria-labelledby="growxq-products-heading" className="mb-9">
          <h2 id="growxq-products-heading" className="text-heading">
            GrowXQ products
          </h2>
          {growxq.length > 0 ? (
            <>
              <p className="mb-5 mt-2 hidden text-sm text-ink-3 sm:block">
                Built by GrowXQ for finance, tax and law practices.
              </p>
              <SwipeRow
                label="GrowXQ products"
                itemWidth="85%"
                className="mt-5 sm:mt-0 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3"
              >
                {growxq.map((p) => (
                  <PerkCard
                    key={p.id}
                    perk={p}
                    eyebrow={eyebrow(p)}
                    status={status(p)}
                    onOpen={() => open(p)}
                    compare={compare}
                    className="snap-start"
                  />
                ))}
              </SwipeRow>
            </>
          ) : (
            <div className="-mx-5 mt-5 bg-bg-alt p-6 sm:mx-0 sm:rounded-card">
              <Badge variant="brand">GrowXQ products · Coming soon</Badge>
              <h3 className="mb-2 mt-4 text-heading">Soon, tools built by GrowXQ.</h3>
              <p className="max-w-2xl text-sm text-ink-3">
                Products made for the network will appear here first. For now, explore the tools practitioners already
                rely on below.
              </p>
            </div>
          )}
        </section>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <div className="mb-6 grid items-end gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
              <h2 className="text-heading">Explore the tools.</h2>
              <Select
                id="perk-sort"
                label="Sort by"
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setLoads(1);
                }}
              >
                <option value="recommended">Recommended</option>
                <option value="az">A to Z</option>
              </Select>
            </div>
            <ChipGroup
              label="Tool categories"
              options={categories}
              value={category}
              onChange={(c) => {
                setCategory(c);
                setLoads(1);
              }}
              className="mb-7"
            />
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-title">{category === ALL ? 'All tools' : category}</h2>
              <span aria-live="polite" className="text-xs text-ink-3">
                {filtered.length.toLocaleString('en-GB')} {filtered.length === 1 ? 'tool' : 'tools'}
              </span>
            </div>
            {!filtered.length ? (
              <Card padding="md">
                <p className="text-sm text-ink-3">No tools match your search.</p>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setQ('');
                    setCategory(ALL);
                    setLoads(1);
                  }}
                >
                  Clear filters
                </Button>
              </Card>
            ) : (
              <>
                {/* Phones: compact rows — tapping opens the same details drawer. Comparing (a wide table)
                stays a larger-screen feature. */}
                <CompactRowList label="Tools">
                  {shown.map((p) => (
                    <CompactRow
                      key={p.id}
                      onClick={() => open(p)}
                      leading={
                        <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-line bg-white p-1.5">
                          <ResourceImage
                            src={p.logoUrl}
                            width={48}
                            height={48}
                            className="h-full w-full rounded-lg object-contain"
                          />
                        </span>
                      }
                      eyebrow={
                        <>
                          {eyebrow(p)}
                          {p.isFeatured && <span className="text-ink-3"> · GrowXQ pick</span>}
                        </>
                      }
                      title={p.name}
                      meta={p.tagline}
                    />
                  ))}
                </CompactRowList>
                <ul aria-label="Tools" className="hidden border-t border-line sm:block">
                  {shown.map((p) => (
                    <PerkListRow
                      key={p.id}
                      perk={p}
                      categories={categoriesOf(p)}
                      status={status(p)}
                      onOpen={() => open(p)}
                      compare={compare}
                    />
                  ))}
                </ul>
                {shown.length < filtered.length && (
                  <div className="mt-6 flex flex-col items-center gap-2">
                    <Button variant="secondary" onClick={() => setLoads((n) => n + 1)}>
                      Show more tools
                    </Button>
                    <span className="text-xs text-ink-3">
                      Showing {shown.length.toLocaleString('en-GB')} of {filtered.length.toLocaleString('en-GB')}
                    </span>
                  </div>
                )}
              </>
            )}
            <div className="mb-2 mt-8 rounded-card bg-bg-alt p-6 text-sm text-ink-3">
              <strong className="text-ink">More offers on the way.</strong> New offers appear here as soon as they go
              live.
            </div>
          </div>
          <div className="lg:sticky lg:top-6 lg:self-start">
            <PerksSidebar perks={perks} categoryCount={groups.length} />
          </div>
        </div>
      </PageContainer>
      {compared.length > 0 && (
        <div className="sticky bottom-4 z-30 mx-auto mb-4 flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center justify-center gap-3 rounded-card border border-line bg-bg-card px-5 py-3 shadow-lg">
          <span className="text-sm">{compared.length} of 3 tools selected</span>
          <Button size="sm" onClick={() => setCompareOpen(true)} disabled={compared.length < 2}>
            Compare tools
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setCompared([])}>
            Clear
          </Button>
        </div>
      )}
      {selected && (
        <PerkDrawer
          perk={selected}
          list={filtered.some((p) => p.id === selected.id) ? filtered : selected.isGrowxq ? growxq : perks}
          categoriesOf={categoriesOf}
          signedIn={signedIn}
          status={status}
          notice={notice}
          onCopy={(code) => void copy(code)}
          onSelect={(p) => {
            setNotice('');
            setSelected(p);
          }}
          onClose={() => setSelected(null)}
        />
      )}
      {stack && (
        <ResourceDialog title={stack.title} onClose={() => setStack(null)}>
          <p className="mb-5 text-sm text-ink-3">{stack.description}</p>
          <div className="space-y-3">
            {stack.items
              .filter((p): p is PerkDto => 'logoUrl' in p)
              .map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setStack(null);
                    setSelected(p);
                  }}
                  className="flex w-full items-center gap-4 rounded-xl border border-line p-4 text-left hover:bg-bg-alt"
                >
                  <ResourceImage src={p.logoUrl} width={40} height={40} className="h-10 w-10 shrink-0 object-contain" />
                  <span>
                    <strong className="text-sm">{p.name}</strong>
                    <span className="mt-1 block text-xs text-ink-3">{p.tagline}</span>
                  </span>
                  <span className="ml-auto text-accent">↗</span>
                </button>
              ))}
            {!stack.items.length && (
              <p className="text-sm text-ink-3">This toolkit is being curated. Check back soon.</p>
            )}
          </div>
        </ResourceDialog>
      )}
      {compareOpen && (
        <ResourceDialog title="Compare your tools" onClose={() => setCompareOpen(false)}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-left text-sm">
              <thead>
                <tr>
                  <th className="p-3">Tool</th>
                  {comparison.map((p) => (
                    <th key={p.id} className="p-3">
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {['Category', 'Products', 'About', 'Your offer'].map((row, i) => (
                  <tr key={row} className="border-t border-line">
                    <th className="p-3 align-top text-xs text-ink-3">{row}</th>
                    {comparison.map((p) => (
                      <td key={p.id} className="p-3 align-top text-sm text-ink-3">
                        {[eyebrow(p), p.products.join(', '), p.description, status(p)][i]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ResourceDialog>
      )}
    </div>
  );
}
