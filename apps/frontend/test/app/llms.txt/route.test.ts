import { describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ site: 'https://growxq.com' }));
vi.mock('@/lib/env', () => ({ getSiteUrlOrDefault: () => env.site }));

import { GET } from '../../../app/llms.txt/route';

describe('/llms.txt', () => {
  it('describes the site on growxq.com and is a 404 everywhere else', async () => {
    const prod = GET();
    expect(prod.status).toBe(200);
    expect(await prod.text()).toContain('https://growxq.com');

    env.site = 'https://dev.expertly.network';
    expect(GET().status).toBe(404);
  });
});
