'use client';
import { useMemo, useState } from 'react';
import type { AdminServiceLineDto, CategoryDto } from '@shared/category';
import type { ServiceDto } from '@shared/service';
import { Badge, Button, Card, Input } from '@/components/ui';
import { buildTaxonomyTree, removeService, upsertById, upsertService } from '@/lib/taxonomy/tree';
import { TaxonomyEditor, type TaxonomyEdit, type TaxonomySaved } from './TaxonomyEditor';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * The admin tree: service lines → categories → services. Every row has a single "Edit" action
 * (delete lives in the editor), so rows stay one line tall on phones.
 */
export function AdminTaxonomy({
  initialLines,
  initialCategories,
}: {
  initialLines: AdminServiceLineDto[];
  initialCategories: CategoryDto[];
}) {
  const [lines, setLines] = useState(initialLines);
  const [categories, setCategories] = useState(initialCategories);
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<TaxonomyEdit | null>(null);
  const [notice, setNotice] = useState('');

  const tree = useMemo(() => buildTaxonomyTree(lines, categories, query), [lines, categories, query]);
  const searching = query.trim().length > 0;
  const serviceCount = categories.reduce((n, c) => n + c.services.length, 0);

  function open(edit: TaxonomyEdit) {
    setNotice('');
    setEditing(edit);
  }

  function toggle(categoryId: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  }

  function saved(result: TaxonomySaved) {
    const wasNew = editing?.record === null;
    if (result.kind === 'line') setLines((prev) => upsertById(prev, result.dto));
    if (result.kind === 'category') {
      setCategories((prev) => upsertById(prev, result.dto));
      if (wasNew) setExpanded((prev) => new Set(prev).add(result.dto.id));
    }
    if (result.kind === 'service') setCategories((prev) => upsertService(prev, result.dto));
    setEditing(null);
    setNotice(`“${result.dto.name}” ${wasNew ? 'added' : 'saved'}.`);
  }

  function deleted(kind: TaxonomyEdit['kind'], id: string) {
    const name = editing?.record?.name ?? 'Item';
    if (kind === 'line') setLines((prev) => prev.filter((l) => l.id !== id));
    if (kind === 'category') setCategories((prev) => prev.filter((c) => c.id !== id));
    if (kind === 'service') setCategories((prev) => removeService(prev, id));
    setEditing(null);
    setNotice(`“${name}” deleted.`);
  }

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:max-w-md">
          <Input
            id="taxonomy-search"
            label="Search"
            type="search"
            placeholder="Service line, category or service"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Button onClick={() => open({ kind: 'line', record: null })}>Add service line +</Button>
      </div>

      <p className="mb-5 text-xs text-ink-3">
        {plural(lines.length, 'service line', 'service lines')} · {plural(categories.length, 'category', 'categories')}{' '}
        · {plural(serviceCount, 'service', 'services')}
      </p>

      {notice && (
        <p role="status" className="mb-4 text-sm text-accent">
          {notice}
        </p>
      )}

      {tree.length === 0 ? (
        <Card padding="md">
          <p className="text-sm text-ink-3">
            {searching ? 'Nothing matches your search.' : 'No service lines yet. Add the first one above.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-6">
          {tree.map((line) => (
            <section key={line.id} aria-labelledby={`line-${line.id}`}>
              <div className="mb-2 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id={`line-${line.id}`} className="break-words text-title text-ink">
                      {line.name}
                    </h2>
                    {!line.isActive && <Badge variant="neutral">Off</Badge>}
                    {line.isProtected && <Badge variant="info">Default</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-3">
                    {plural(line.categoryCount, 'category', 'categories')} · Position {line.sortOrder}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="max-sm:px-4"
                  aria-label={`Edit service line ${line.name}`}
                  onClick={() => open({ kind: 'line', record: line })}
                >
                  Edit
                </Button>
              </div>

              <Card padding="none" className="overflow-hidden">
                {line.categories.length === 0 && (
                  <p className="px-4 py-4 text-sm text-ink-3 sm:px-5">
                    {searching ? 'No matching categories.' : 'No categories in this line yet.'}
                  </p>
                )}
                <ul className="divide-y divide-line">
                  {line.categories.map((category) => {
                    const isOpen = searching || expanded.has(category.id);
                    const total = categories.find((c) => c.id === category.id)?.services.length ?? 0;
                    return (
                      <li key={category.id}>
                        <div className="flex items-center gap-2 pr-3 sm:pr-4">
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            aria-controls={`services-${category.id}`}
                            onClick={() => toggle(category.id)}
                            disabled={searching}
                            className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-3 pl-4 text-left transition-colors hover:bg-bg-alt disabled:cursor-default disabled:hover:bg-transparent sm:pl-5"
                          >
                            <Chevron open={isOpen} />
                            <span className="min-w-0 flex-1">
                              <span className="flex flex-wrap items-center gap-2">
                                <span className="break-words text-sm font-semibold text-ink">{category.name}</span>
                                {!category.isActive && <Badge variant="neutral">Off</Badge>}
                              </span>
                              <span className="mt-0.5 block text-xs text-ink-3">
                                {plural(total, 'service', 'services')}
                                <span className="hidden sm:inline"> · Position {category.sortOrder}</span>
                              </span>
                            </span>
                          </button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="max-sm:px-3"
                            aria-label={`Edit category ${category.name}`}
                            onClick={() => open({ kind: 'category', record: category, serviceLineId: line.id })}
                          >
                            Edit
                          </Button>
                        </div>

                        {isOpen && (
                          <div id={`services-${category.id}`} className="border-t border-line bg-bg-alt/50">
                            <ul>
                              {category.services.map((service) => (
                                <ServiceRow
                                  key={service.id}
                                  service={service}
                                  onEdit={() =>
                                    open({
                                      kind: 'service',
                                      record: service,
                                      categoryId: category.id,
                                      categoryName: category.name,
                                    })
                                  }
                                />
                              ))}
                            </ul>
                            {category.services.length === 0 && (
                              <p className="py-3 pl-12 pr-4 text-sm text-ink-3 sm:pl-14">No services yet.</p>
                            )}
                            {!searching && (
                              <div className="py-1 pl-9 pr-4 sm:pl-11">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="px-3 text-accent"
                                  onClick={() =>
                                    open({
                                      kind: 'service',
                                      record: null,
                                      categoryId: category.id,
                                      categoryName: category.name,
                                    })
                                  }
                                >
                                  + Add service
                                </Button>
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {!searching && (
                  <div className="border-t border-line px-2 py-1 sm:px-3">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="px-3"
                      onClick={() => open({ kind: 'category', record: null, serviceLineId: line.id })}
                    >
                      + Add category to {line.name}
                    </Button>
                  </div>
                )}
              </Card>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <TaxonomyEditor
          edit={editing}
          lines={[...lines].sort((a, b) => a.sortOrder - b.sortOrder)}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={saved}
          onDeleted={deleted}
        />
      )}
    </div>
  );
}

function ServiceRow({ service, onEdit }: { service: ServiceDto; onEdit: () => void }) {
  return (
    <li className="flex items-center gap-2 py-1 pl-12 pr-3 sm:pl-14 sm:pr-4">
      <div className="min-w-0 flex-1 py-2">
        <span className="flex flex-wrap items-center gap-2">
          <span className="break-words text-sm text-ink">{service.name}</span>
          {service.isCustom && <Badge variant="surface">Free text</Badge>}
          {!service.isActive && <Badge variant="neutral">Off</Badge>}
        </span>
      </div>
      <Button
        size="sm"
        variant="ghost"
        className="max-sm:px-3"
        aria-label={`Edit service ${service.name}`}
        onClick={onEdit}
      >
        Edit
      </Button>
    </li>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`flex-none text-ink-3 transition-transform ${open ? 'rotate-90' : ''}`}
    >
      <polyline points="9 6 15 12 9 18" />
    </svg>
  );
}
