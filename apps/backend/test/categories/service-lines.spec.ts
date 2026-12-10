import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CategoriesRepository } from '../../src/categories/categories.repository';
import { CategoriesService } from '../../src/categories/categories.service';
import { argsOf, fakeSupabaseService, type QueryCall, type QueryResult } from '../helpers/fake-supabase';

const TAX = { id: 'line-tax', name: 'Tax', sortOrder: 1, isActive: true };
const LEGAL = { id: 'line-legal', name: 'Legal', sortOrder: 4, isActive: false };
const OTHER = { id: 'line-other', name: 'Other', sortOrder: 5, isActive: true };

const CATEGORIES = [
  { id: 'cat-1', name: 'Direct Tax', sortOrder: 1, imageUrl: null, isActive: true, serviceLineId: TAX.id },
  { id: 'cat-2', name: 'Contracts', sortOrder: 2, imageUrl: null, isActive: true, serviceLineId: LEGAL.id },
];

const method = (call: QueryCall): string =>
  ['insert', 'update', 'delete'].find((m) => call.steps.some((s) => s.method === m)) ?? 'select';

function setup(overrides: (call: QueryCall) => QueryResult | undefined = () => undefined) {
  const { service: supabase, calls } = fakeSupabaseService((call) => {
    const custom = overrides(call);
    if (custom) return custom;
    if (call.table === 'service_lines' && method(call) === 'select') {
      const id = argsOf(call, 'eq')?.[1];
      if (argsOf(call, 'eq')?.[0] === 'id') return { data: [TAX, LEGAL, OTHER].find((l) => l.id === id) ?? null };
      if (call.steps.some((s) => s.method === 'limit')) return { data: { sort_order: 5 } };
      return { data: [TAX, LEGAL, OTHER] };
    }
    if (call.table === 'categories') return { data: CATEGORIES };
    if (call.table === 'services') return { data: [] };
    return { data: null };
  });
  return { service: new CategoriesService(new CategoriesRepository(supabase)), calls };
}

describe('admin service lines', () => {
  it('lists every line with its category count and the protected flag', async () => {
    const { service } = setup();
    const lines = await service.adminListServiceLines();
    expect(lines).toEqual([
      { ...TAX, isProtected: false, categoryCount: 1 },
      { ...LEGAL, isProtected: false, categoryCount: 1 },
      { ...OTHER, isProtected: true, categoryCount: 0 },
    ]);
  });

  it('creates a line at the end of the order', async () => {
    const { service, calls } = setup((call) =>
      method(call) === 'insert' ? { data: { id: 'line-new', name: 'Audit', sortOrder: 6, isActive: true } } : undefined
    );
    const line = await service.createServiceLine({ name: 'Audit' });
    expect(line).toEqual({
      id: 'line-new',
      name: 'Audit',
      sortOrder: 6,
      isActive: true,
      isProtected: false,
      categoryCount: 0,
    });
    const insert = calls.find((c) => method(c) === 'insert');
    expect(argsOf(insert!, 'insert')?.[0]).toEqual({ name: 'Audit', sort_order: 6 });
  });

  it('turns a duplicate name into 409 SERVICE_LINE_NAME_TAKEN', async () => {
    const { service } = setup((call) => (method(call) === 'insert' ? { error: { code: '23505' } } : undefined));
    await expect(service.createServiceLine({ name: 'Tax' })).rejects.toMatchObject({
      response: { code: 'SERVICE_LINE_NAME_TAKEN' },
    });
  });

  it('updates name, order and active flag', async () => {
    const { service, calls } = setup((call) =>
      method(call) === 'update' ? { data: { ...TAX, name: 'Taxation', isActive: false } } : undefined
    );
    const line = await service.updateServiceLine(TAX.id, { name: 'Taxation', sortOrder: 2, isActive: false });
    expect(line.name).toBe('Taxation');
    const update = calls.find((c) => method(c) === 'update');
    expect(argsOf(update!, 'update')?.[0]).toEqual({ name: 'Taxation', sort_order: 2, is_active: false });
  });

  it('refuses to rename or delete the Other line', async () => {
    const { service } = setup((call) => (method(call) === 'update' ? { data: { ...OTHER, sortOrder: 9 } } : undefined));
    await expect(service.updateServiceLine(OTHER.id, { name: 'Misc' })).rejects.toMatchObject({
      response: { code: 'SERVICE_LINE_PROTECTED' },
    });
    await expect(service.removeServiceLine(OTHER.id)).rejects.toBeInstanceOf(ConflictException);
    // Reordering / deactivating Other is still allowed.
    await expect(service.updateServiceLine(OTHER.id, { sortOrder: 9 })).resolves.toBeDefined();
  });

  it('404s on an unknown line', async () => {
    const { service } = setup();
    await expect(service.removeServiceLine('nope')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('turns a line that still has categories into 409 SERVICE_LINE_NOT_EMPTY', async () => {
    const { service } = setup((call) => (method(call) === 'delete' ? { error: { code: '23503' } } : undefined));
    await expect(service.removeServiceLine(TAX.id)).rejects.toMatchObject({
      response: { code: 'SERVICE_LINE_NOT_EMPTY' },
    });
  });

  it('deletes an empty line', async () => {
    const { service } = setup((call) => (method(call) === 'delete' ? { data: { id: TAX.id } } : undefined));
    await expect(service.removeServiceLine(TAX.id)).resolves.toBeUndefined();
  });
});

describe('public category list', () => {
  it('hides categories whose service line is inactive', async () => {
    const { service } = setup();
    const categories = await service.list();
    expect(categories.map((c) => c.id)).toEqual(['cat-1']);
  });
});
