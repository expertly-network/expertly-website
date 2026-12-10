import type { AdminServiceLineDto, CategoryDto } from '@shared/category';
import type { ServiceDto } from '@shared/service';

export interface TaxonomyCategoryNode extends CategoryDto {
  /** True when the category's own name matched the search (so all its services stay visible). */
  matched: boolean;
}

export interface TaxonomyLineNode extends AdminServiceLineDto {
  categories: TaxonomyCategoryNode[];
}

const bySortOrder = <T extends { sortOrder: number; name: string }>(a: T, b: T) =>
  a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);

const normalise = (s: string) => s.trim().toLowerCase();

/**
 * The admin tree: lines → categories → services, each level in sort order. With a search query,
 * keeps a line if its name matches (everything under it stays), a category if its name matches
 * (all its services stay), and otherwise only the services whose names match.
 */
export function buildTaxonomyTree(
  lines: AdminServiceLineDto[],
  categories: CategoryDto[],
  query = ''
): TaxonomyLineNode[] {
  const q = normalise(query);
  const has = (name: string) => normalise(name).includes(q);

  return [...lines].sort(bySortOrder).flatMap((line) => {
    const lineMatched = !q || has(line.name);
    const nodes = categories
      .filter((c) => c.serviceLineId === line.id)
      .sort(bySortOrder)
      .flatMap((c): TaxonomyCategoryNode[] => {
        const services = [...c.services].sort(bySortOrder);
        if (lineMatched || has(c.name)) return [{ ...c, services, matched: !!q && has(c.name) }];
        const hits = services.filter((s) => has(s.name));
        return hits.length ? [{ ...c, services: hits, matched: false }] : [];
      });
    if (!lineMatched && nodes.length === 0) return [];
    return [
      { ...line, categoryCount: categories.filter((c) => c.serviceLineId === line.id).length, categories: nodes },
    ];
  });
}

/** Replaces or appends `item` by id. */
export function upsertById<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

/** Puts a created/updated service into its category, taking it out of any other (a move). */
export function upsertService(categories: CategoryDto[], service: ServiceDto): CategoryDto[] {
  return categories.map((c) =>
    c.id === service.categoryId
      ? { ...c, services: upsertById(c.services, service) }
      : c.services.some((s) => s.id === service.id)
        ? { ...c, services: c.services.filter((s) => s.id !== service.id) }
        : c
  );
}

export function removeService(categories: CategoryDto[], serviceId: string): CategoryDto[] {
  return categories.map((c) => ({ ...c, services: c.services.filter((s) => s.id !== serviceId) }));
}
