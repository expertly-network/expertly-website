import type { ServiceLineDto } from '@shared/category';

export interface ServiceLineSummary {
  id: string;
  name: string;
  /** Practice areas (categories) in the line that offer at least one service. */
  areas: number;
  services: number;
  categories: { id: string; name: string; services: number }[];
}

/**
 * The home page's services list: each service line with its practice areas and service counts,
 * most services first (lines with none left out), plus the total across all lines. With `offered`
 * (service ids at least one listed member offers), only those services count, so the numbers are
 * what members actually cover rather than the whole taxonomy.
 */
export function summariseServiceLines(
  lines: ServiceLineDto[],
  offered?: ReadonlySet<string>
): {
  lines: ServiceLineSummary[];
  totalServices: number;
} {
  const summary = lines
    .map((line) => {
      const categories = line.categories
        .map((c) => ({
          id: c.id,
          name: c.name,
          services: offered ? c.services.filter((sv) => offered.has(sv.id)).length : c.services.length,
        }))
        .filter((c) => c.services > 0);
      return {
        id: line.id,
        name: line.name,
        areas: categories.length,
        services: categories.reduce((sum, c) => sum + c.services, 0),
        categories,
      };
    })
    .filter((line) => line.services > 0)
    .sort((a, b) => b.services - a.services);
  return { lines: summary, totalServices: summary.reduce((sum, l) => sum + l.services, 0) };
}
