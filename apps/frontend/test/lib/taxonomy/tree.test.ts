import { describe, expect, it } from 'vitest';
import type { AdminServiceLineDto, CategoryDto } from '@shared/category';
import { buildTaxonomyTree, removeService, upsertById, upsertService } from '@/lib/taxonomy/tree';

const line = (id: string, name: string, sortOrder: number): AdminServiceLineDto => ({
  id,
  name,
  sortOrder,
  isActive: true,
  isProtected: false,
  categoryCount: 0,
});

const service = (id: string, categoryId: string, name: string, sortOrder: number) => ({
  id,
  categoryId,
  name,
  sortOrder,
  isCustom: false,
  isActive: true,
});

const category = (
  id: string,
  lineId: string,
  name: string,
  sortOrder: number,
  services = [] as CategoryDto['services']
) =>
  ({
    id,
    name,
    sortOrder,
    imageUrl: null,
    isActive: true,
    serviceLineId: lineId,
    serviceLineName: '',
    services,
  }) satisfies CategoryDto;

const LINES = [line('legal', 'Legal', 2), line('tax', 'Tax', 1)];
const CATEGORIES = [
  category('indirect', 'tax', 'Indirect Tax', 2, [service('gst', 'indirect', 'GST Filing', 1)]),
  category('direct', 'tax', 'Direct Tax', 1, [
    service('tp', 'direct', 'Transfer Pricing', 2),
    service('itr', 'direct', 'Income Tax Returns', 1),
  ]),
  category('contracts', 'legal', 'Contracts', 1),
];

describe('buildTaxonomyTree', () => {
  it('orders every level by sortOrder and counts categories per line', () => {
    const tree = buildTaxonomyTree(LINES, CATEGORIES);
    expect(tree.map((l) => l.id)).toEqual(['tax', 'legal']);
    expect(tree[0].categoryCount).toBe(2);
    expect(tree[0].categories.map((c) => c.id)).toEqual(['direct', 'indirect']);
    expect(tree[0].categories[0].services.map((s) => s.id)).toEqual(['itr', 'tp']);
  });

  it('keeps empty lines when not searching', () => {
    const tree = buildTaxonomyTree([...LINES, line('other', 'Other', 3)], CATEGORIES);
    expect(tree.at(-1)).toMatchObject({ id: 'other', categories: [] });
  });

  it('a service match keeps only the matching services and their path', () => {
    const tree = buildTaxonomyTree(LINES, CATEGORIES, 'transfer');
    expect(tree).toHaveLength(1);
    expect(tree[0].categories).toHaveLength(1);
    expect(tree[0].categories[0].services.map((s) => s.id)).toEqual(['tp']);
    // The count still reflects the whole line, not the filtered view.
    expect(tree[0].categoryCount).toBe(2);
  });

  it('a category match keeps all its services; a line match keeps everything under it', () => {
    const byCategory = buildTaxonomyTree(LINES, CATEGORIES, 'indirect');
    expect(byCategory[0].categories.map((c) => c.id)).toEqual(['indirect']);
    expect(byCategory[0].categories[0]).toMatchObject({ matched: true });
    expect(byCategory[0].categories[0].services.map((s) => s.id)).toEqual(['gst']);

    const byLine = buildTaxonomyTree(LINES, CATEGORIES, '  LEGAL ');
    expect(byLine.map((l) => l.id)).toEqual(['legal']);
    expect(byLine[0].categories.map((c) => c.id)).toEqual(['contracts']);
  });

  it('returns nothing when nothing matches', () => {
    expect(buildTaxonomyTree(LINES, CATEGORIES, 'zzz')).toEqual([]);
  });
});

describe('list updates', () => {
  it('upsertById replaces in place or appends', () => {
    expect(upsertById([{ id: 'a', v: 1 }], { id: 'a', v: 2 })).toEqual([{ id: 'a', v: 2 }]);
    expect(upsertById([{ id: 'a', v: 1 }], { id: 'b', v: 1 })).toHaveLength(2);
  });

  it('upsertService / removeService touch only the owning category', () => {
    const added = upsertService(CATEGORIES, service('new', 'contracts', 'NDAs', 1));
    expect(added.find((c) => c.id === 'contracts')?.services.map((s) => s.id)).toEqual(['new']);
    expect(added.find((c) => c.id === 'direct')?.services).toHaveLength(2);
    expect(
      removeService(added, 'tp')
        .find((c) => c.id === 'direct')
        ?.services.map((s) => s.id)
    ).toEqual(['itr']);
  });

  it('upsertService moves a service out of its old category', () => {
    const moved = upsertService(CATEGORIES, { ...service('tp', 'contracts', 'Transfer Pricing', 1) });
    expect(moved.find((c) => c.id === 'direct')?.services.map((s) => s.id)).toEqual(['itr']);
    expect(moved.find((c) => c.id === 'contracts')?.services.map((s) => s.id)).toEqual(['tp']);
  });
});
