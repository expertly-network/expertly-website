// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { applyConsent, consentCookie, isAnalyticsEnabled, readConsent } from '@/lib/analytics/consent';

interface TestWindow {
  gtag?: unknown;
  clarity?: unknown;
  __growxqAnalytics?: unknown;
}

afterEach(() => {
  for (const name of ['growxq_consent', '_ga', '_ga_ABC123', '_gid', 'other']) {
    document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
  const w = window as unknown as TestWindow;
  delete w.gtag;
  delete w.clarity;
  delete w.__growxqAnalytics;
});

describe('readConsent', () => {
  it('finds the choice anywhere in the cookie string', () => {
    expect(readConsent('growxq_consent=granted')).toBe('granted');
    expect(readConsent('a=1; growxq_consent=denied; b=2')).toBe('denied');
  });

  it('is null when unset, unknown, or only a look-alike cookie name', () => {
    expect(readConsent('')).toBeNull();
    expect(readConsent('growxq_consent=maybe')).toBeNull();
    expect(readConsent('xgrowxq_consent=granted')).toBeNull();
  });
});

describe('consentCookie', () => {
  it('is first-party, site-wide, ~6 months, and Secure on https', () => {
    expect(consentCookie('granted', true)).toBe(
      'growxq_consent=granted; Max-Age=15724800; Path=/; SameSite=Lax; Secure'
    );
    expect(consentCookie('denied', false)).not.toContain('Secure');
  });
});

describe('isAnalyticsEnabled', () => {
  it('follows the global the bootstrap script sets', () => {
    expect(isAnalyticsEnabled()).toBe(false);
    (window as unknown as TestWindow).__growxqAnalytics = { loadClarity: () => undefined };
    expect(isAnalyticsEnabled()).toBe(true);
  });
});

describe('applyConsent', () => {
  it('accept: stores the choice, grants analytics and loads Clarity', () => {
    const gtag = vi.fn();
    const loadClarity = vi.fn();
    Object.assign(window, { gtag, __growxqAnalytics: { loadClarity } });
    applyConsent('granted');
    expect(readConsent(document.cookie)).toBe('granted');
    expect(gtag).toHaveBeenCalledWith('consent', 'update', { analytics_storage: 'granted' });
    expect(loadClarity).toHaveBeenCalledOnce();
  });

  it('reject: stores the choice, denies analytics, stops Clarity and expires GA cookies only', () => {
    const gtag = vi.fn();
    const clarity = vi.fn();
    const loadClarity = vi.fn();
    Object.assign(window, { gtag, clarity, __growxqAnalytics: { loadClarity } });
    document.cookie = '_ga=GA1.1.1; Path=/';
    document.cookie = '_ga_ABC123=GS1; Path=/';
    document.cookie = '_gid=GA1.2; Path=/';
    document.cookie = 'other=keep; Path=/';
    applyConsent('denied');
    expect(readConsent(document.cookie)).toBe('denied');
    expect(gtag).toHaveBeenCalledWith('consent', 'update', { analytics_storage: 'denied' });
    expect(clarity).toHaveBeenCalledWith('consent', false);
    expect(loadClarity).not.toHaveBeenCalled();
    expect(document.cookie).not.toMatch(/_ga|_gid/);
    expect(document.cookie).toContain('other=keep');
  });

  it('works when no tag has loaded yet', () => {
    expect(() => applyConsent('granted')).not.toThrow();
    expect(readConsent(document.cookie)).toBe('granted');
  });
});
