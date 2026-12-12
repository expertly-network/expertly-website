import { describe, expect, it } from 'vitest';
import { summariseServiceLines } from '@/lib/members/service-summary';
import type { ServiceLineDto } from '@shared/category';

const svc = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, name: `S${i}` }));
const cat = (id: string, name: string, services: number) => ({
  id,
  name,
  sortOrder: 0,
  imageUrl: null,
  isActive: true,
  serviceLineId: 'x',
  serviceLineName: 'x',
  services: svc(services),
});
const line = (id: string, name: string, categories: ReturnType<typeof cat>[]) =>
  ({ id, name, sortOrder: 0, categories }) as unknown as ServiceLineDto;

describe('summariseServiceLines', () => {
  const lines = [
    line('tax', 'Tax', [cat('d', 'Direct tax', 20), cat('i', 'Indirect tax', 17)]),
    line('legal', 'Legal', [cat('m', 'M&A', 30), cat('p', 'Privacy', 10)]),
    line('empty', 'Empty', [cat('e', 'Nothing yet', 0)]),
  ];

  it('counts areas and services per line, most services first, and the total', () => {
    const { lines: summary, totalServices } = summariseServiceLines(lines);
    expect(summary.map((l) => [l.name, l.areas, l.services])).toEqual([
      ['Legal', 2, 40],
      ['Tax', 2, 37],
    ]);
    expect(totalServices).toBe(77);
  });

  it('keeps each line’s categories with their service counts', () => {
    const tax = summariseServiceLines(lines).lines.find((l) => l.id === 'tax');
    expect(tax?.categories).toEqual([
      { id: 'd', name: 'Direct tax', services: 20 },
      { id: 'i', name: 'Indirect tax', services: 17 },
    ]);
  });

  it('drops lines with no services', () => {
    expect(summariseServiceLines(lines).lines.some((l) => l.id === 'empty')).toBe(false);
  });
});
