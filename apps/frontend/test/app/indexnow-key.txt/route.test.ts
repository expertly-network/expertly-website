import { afterEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ site: 'https://growxq.com' }));
vi.mock('@/lib/env', () => ({ getSiteUrlOrDefault: () => env.site }));

import { GET } from '../../../app/indexnow-key.txt/route';

afterEach(() => {
  vi.unstubAllEnvs();
  env.site = 'https://growxq.com';
});

describe('/indexnow-key.txt', () => {
  it('serves the key on production', async () => {
    vi.stubEnv('INDEXNOW_KEY', 'abc123def456');
    const res = GET();
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('abc123def456');
  });

  it('is a 404 without a valid key or off production', () => {
    vi.stubEnv('INDEXNOW_KEY', '');
    expect(GET().status).toBe(404);
    vi.stubEnv('INDEXNOW_KEY', 'bad key!');
    expect(GET().status).toBe(404);
    vi.stubEnv('INDEXNOW_KEY', 'abc123def456');
    env.site = 'https://dev.expertly.network';
    expect(GET().status).toBe(404);
  });
});
