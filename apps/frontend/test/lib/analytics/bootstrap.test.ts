// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { analyticsBootstrapScript, analyticsIdsFromEnv } from '@/lib/analytics/bootstrap';

interface TestWindow {
  dataLayer?: unknown[][];
  clarity?: unknown;
  __growxqAnalytics?: { loadClarity: () => void };
}

function run(script: string) {
  // Runs the inline script the way the browser would, in this jsdom window.
  new Function(script)();
}

function scriptSrcs(): string[] {
  return [...document.head.querySelectorAll('script')].map((s) => s.src);
}

afterEach(() => {
  document.head.innerHTML = '';
  document.cookie = 'growxq_consent=; Max-Age=0; Path=/';
  const w = window as unknown as TestWindow;
  delete w.dataLayer;
  delete w.clarity;
  delete w.__growxqAnalytics;
});

describe('analyticsIdsFromEnv', () => {
  it('reads and normalises valid ids', () => {
    expect(analyticsIdsFromEnv({ GTM_CONTAINER_ID: ' gtm-wtxljd38 ', CLARITY_PROJECT_ID: 'ZBH5MO8I54' })).toEqual({
      gtmId: 'GTM-WTXLJD38',
      clarityId: 'zbh5mo8i54',
    });
  });

  it('treats missing or malformed ids as unset, so nothing odd reaches the inline script', () => {
    expect(analyticsIdsFromEnv({})).toEqual({ gtmId: null, clarityId: null });
    expect(analyticsIdsFromEnv({ GTM_CONTAINER_ID: "GTM-1');alert(1)//", CLARITY_PROJECT_ID: 'a"b' })).toEqual({
      gtmId: null,
      clarityId: null,
    });
  });
});

describe('analyticsBootstrapScript', () => {
  const ids = { gtmId: 'GTM-WTXLJD38', clarityId: 'zbh5mo8i54' };

  it('is null when no tag is configured', () => {
    expect(analyticsBootstrapScript({ gtmId: null, clarityId: null })).toBeNull();
  });

  it('without a stored choice: consent denied by default, GTM loads, Clarity does not', () => {
    run(analyticsBootstrapScript(ids)!);
    const w = window as unknown as TestWindow;
    const consentDefault = w.dataLayer!.find((e) => e[0] === 'consent');
    expect(consentDefault?.[1]).toBe('default');
    expect(consentDefault?.[2]).toMatchObject({ analytics_storage: 'denied', ad_storage: 'denied' });
    expect(w.dataLayer!.some((e) => (e as unknown as Record<string, unknown>).event === 'gtm.js')).toBe(true);
    expect(scriptSrcs()).toEqual(['https://www.googletagmanager.com/gtm.js?id=GTM-WTXLJD38']);
    expect(w.clarity).toBeUndefined();
  });

  it('with a stored grant: analytics granted and Clarity loads once, with consent', () => {
    document.cookie = 'growxq_consent=granted; Path=/';
    run(analyticsBootstrapScript(ids)!);
    const w = window as unknown as TestWindow;
    expect(w.dataLayer!.find((e) => e[0] === 'consent')?.[2]).toMatchObject({ analytics_storage: 'granted' });
    expect(scriptSrcs()).toContain('https://www.clarity.ms/tag/zbh5mo8i54');
    w.__growxqAnalytics!.loadClarity();
    expect(scriptSrcs().filter((s) => s.includes('clarity.ms'))).toHaveLength(1);
    expect((w.clarity as { q: unknown[][] }).q.map((c) => [...c])).toEqual([['consent']]);
  });

  it('with a stored rejection: Clarity stays off until the banner loads it', () => {
    document.cookie = 'growxq_consent=denied; Path=/';
    run(analyticsBootstrapScript(ids)!);
    const w = window as unknown as TestWindow;
    expect(scriptSrcs().some((s) => s.includes('clarity.ms'))).toBe(false);
    w.__growxqAnalytics!.loadClarity();
    expect(scriptSrcs()).toContain('https://www.clarity.ms/tag/zbh5mo8i54');
  });

  it('Clarity only: no GTM script', () => {
    run(analyticsBootstrapScript({ gtmId: null, clarityId: 'zbh5mo8i54' })!);
    expect(scriptSrcs().some((s) => s.includes('googletagmanager'))).toBe(false);
  });
});
