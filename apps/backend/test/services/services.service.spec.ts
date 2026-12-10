import { describe, expect, it } from 'vitest';
import { ServicesRepository, type ServiceUsageRow } from '../../src/services/services.repository';
import { ServicesService } from '../../src/services/services.service';
import { argsOf, fakeSupabaseService, type QueryCall, type QueryResult } from '../helpers/fake-supabase';

const SVC = {
  id: 'svc-tp',
  categoryId: 'cat-direct',
  name: 'Transfer Pricing',
  sortOrder: 2,
  isCustom: false,
  isActive: true,
};
const REPLACEMENT = {
  id: 'svc-itr',
  categoryId: 'cat-direct',
  name: 'Income Tax',
  sortOrder: 1,
  isCustom: false,
  isActive: true,
};
const INACTIVE = { ...REPLACEMENT, id: 'svc-old', isActive: false };
const ROWS = [SVC, REPLACEMENT, INACTIVE];

const EMPTY_USAGE: ServiceUsageRow = {
  memberCount: 0,
  members: [],
  articleCount: 0,
  applicationCount: 0,
  peerConnectCount: 0,
  consultationCount: 0,
};
const BUSY_USAGE: ServiceUsageRow = {
  ...EMPTY_USAGE,
  memberCount: 2,
  members: [
    { memberId: 'm1', name: 'Asha Rao', slug: 'asha-rao' },
    { memberId: 'm2', name: 'Ben Ng', slug: 'ben-ng' },
  ],
  articleCount: 1,
};

const kind = (c: QueryCall): string =>
  c.table.startsWith('rpc:')
    ? c.table
    : (['insert', 'update', 'delete'].find((m) => c.steps.some((s) => s.method === m)) ?? 'select');

function setup(opts: { usage?: ServiceUsageRow; nameTaken?: boolean } = {}) {
  const { service: supabase, calls } = fakeSupabaseService((call): QueryResult => {
    const k = kind(call);
    if (k === 'rpc:admin_service_usage') return { data: opts.usage ?? EMPTY_USAGE };
    if (k === 'rpc:admin_reassign_service')
      return { data: { members: 2, articles: 1, applications: 0, peerConnect: 0, consultations: 0 } };
    if (call.table === 'categories')
      return { data: argsOf(call, 'eq')?.[1] === 'cat-missing' ? null : { id: 'cat-x' } };
    if (call.table === 'services' && k === 'select') {
      if (call.steps.some((s) => s.method === 'neq')) return { data: opts.nameTaken ? [{ id: 'other' }] : [] };
      if (call.steps.some((s) => s.method === 'limit')) return { data: { sort_order: 7 } };
      return { data: ROWS.find((r) => r.id === argsOf(call, 'eq')?.[1]) ?? null };
    }
    if (k === 'update') return { data: { ...SVC, categoryId: 'cat-indirect', sortOrder: 8 } };
    if (k === 'delete') return { data: { id: SVC.id } };
    return { data: null };
  });
  return { service: new ServicesService(new ServicesRepository(supabase)), calls };
}

const rpcCalls = (calls: QueryCall[], fn: string) => calls.filter((c) => c.table === `rpc:${fn}`);
const updateArgs = (calls: QueryCall[]) => argsOf(calls.find((c) => kind(c) === 'update')!, 'update')?.[0];

describe('service usage', () => {
  it('returns members and counts with inUse', async () => {
    const { service } = setup({ usage: BUSY_USAGE });
    await expect(service.usage(SVC.id)).resolves.toMatchObject({ serviceId: SVC.id, memberCount: 2, inUse: true });
  });

  it('consultations alone do not count as in use', async () => {
    const { service } = setup({ usage: { ...EMPTY_USAGE, consultationCount: 3 } });
    await expect(service.usage(SVC.id)).resolves.toMatchObject({ inUse: false });
  });

  it('404s on an unknown service', async () => {
    const { service } = setup();
    await expect(service.usage('nope')).rejects.toMatchObject({ response: { code: 'SERVICE_NOT_FOUND' } });
  });
});

describe('moving a service', () => {
  it('members move with it: no reassign, lands at the end of the new category', async () => {
    const { service, calls } = setup({ usage: BUSY_USAGE });
    await service.update(SVC.id, { categoryId: 'cat-indirect' });
    expect(rpcCalls(calls, 'admin_reassign_service')).toHaveLength(0);
    expect(updateArgs(calls)).toEqual({ category_id: 'cat-indirect', sort_order: 8 });
  });

  it('members stay: switches everyone to the replacement before moving', async () => {
    const { service, calls } = setup({ usage: BUSY_USAGE });
    await service.update(SVC.id, { categoryId: 'cat-indirect', reassignToServiceId: REPLACEMENT.id });
    const [reassign] = rpcCalls(calls, 'admin_reassign_service');
    expect(argsOf(reassign, 'rpc')?.[0]).toEqual({ p_from: SVC.id, p_to: REPLACEMENT.id });
    expect(calls.indexOf(reassign)).toBeLessThan(calls.findIndex((c) => kind(c) === 'update'));
  });

  it('refuses a name clash in the target category before switching anyone', async () => {
    const { service, calls } = setup({ nameTaken: true });
    await expect(
      service.update(SVC.id, { categoryId: 'cat-indirect', reassignToServiceId: REPLACEMENT.id })
    ).rejects.toMatchObject({ response: { code: 'SERVICE_NAME_TAKEN' } });
    expect(rpcCalls(calls, 'admin_reassign_service')).toHaveLength(0);
  });

  it('404s on an unknown target category', async () => {
    const { service } = setup();
    await expect(service.update(SVC.id, { categoryId: 'cat-missing' })).rejects.toMatchObject({
      response: { code: 'CATEGORY_NOT_FOUND' },
    });
  });

  it('rejects a replacement without a move, an inactive one, or itself', async () => {
    const { service } = setup();
    await expect(service.update(SVC.id, { reassignToServiceId: REPLACEMENT.id })).rejects.toMatchObject({
      response: { code: 'REASSIGN_REQUIRES_MOVE' },
    });
    await expect(
      service.update(SVC.id, { categoryId: 'cat-indirect', reassignToServiceId: INACTIVE.id })
    ).rejects.toMatchObject({ response: { code: 'REASSIGN_TARGET_INVALID' } });
    await expect(
      service.update(SVC.id, { categoryId: 'cat-indirect', reassignToServiceId: SVC.id })
    ).rejects.toMatchObject({ response: { code: 'REASSIGN_TARGET_INVALID' } });
  });
});

describe('deleting a service', () => {
  it('deletes an unused service straight away', async () => {
    const { service, calls } = setup();
    await service.remove(SVC.id);
    expect(calls.some((c) => kind(c) === 'delete')).toBe(true);
  });

  it('refuses a service in use without a replacement', async () => {
    const { service, calls } = setup({ usage: BUSY_USAGE });
    await expect(service.remove(SVC.id)).rejects.toMatchObject({ response: { code: 'SERVICE_IN_USE' } });
    expect(calls.some((c) => kind(c) === 'delete')).toBe(false);
  });

  it('with a replacement: switches everyone, then deletes', async () => {
    const { service, calls } = setup({ usage: BUSY_USAGE });
    await service.remove(SVC.id, REPLACEMENT.id);
    const reassignAt = calls.findIndex((c) => c.table === 'rpc:admin_reassign_service');
    expect(reassignAt).toBeGreaterThan(-1);
    expect(reassignAt).toBeLessThan(calls.findIndex((c) => kind(c) === 'delete'));
  });
});
