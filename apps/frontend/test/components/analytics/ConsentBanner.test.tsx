// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CONSENT_FALLBACK_DELAY_MS,
  CONSENT_SCROLL_THRESHOLD_PX,
  ConsentBanner,
} from '@/components/analytics/ConsentBanner';
import { CookieSettingsLink } from '@/components/analytics/CookieSettingsLink';
import { OPEN_COOKIE_SETTINGS_EVENT, readConsent } from '@/lib/analytics/consent';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render(ui: React.ReactNode) {
  act(() => root.render(ui));
}

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
  });
}

// Renders and scrolls past the threshold, so the first-visit prompt is showing.
function renderAsked() {
  render(<ConsentBanner />);
  scrollTo(CONSENT_SCROLL_THRESHOLD_PX);
}

// The bar on screen: rendered and not parked off-screen (aria-hidden + inert while it waits).
function onScreen(): boolean {
  const bar = container.querySelector('section');
  return bar !== null && bar.getAttribute('aria-hidden') !== 'true';
}

function button(label: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll('button')].find((b) => b.textContent === label);
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  vi.useRealTimers();
  document.cookie = 'growxq_consent=; Max-Age=0; Path=/';
  delete (window as { __growxqAnalytics?: unknown }).__growxqAnalytics;
});

describe('ConsentBanner', () => {
  it('waits for a first-time visitor to scroll before asking', () => {
    render(<ConsentBanner />);
    expect(onScreen()).toBe(false);
    scrollTo(CONSENT_SCROLL_THRESHOLD_PX - 1);
    expect(onScreen()).toBe(false);
    scrollTo(CONSENT_SCROLL_THRESHOLD_PX);
    expect(onScreen()).toBe(true);
  });

  it('waits rendered off-screen, hidden and unfocusable, so its late arrival is not the page LCP', () => {
    render(<ConsentBanner />);
    const bar = container.querySelector('section');
    expect(bar).not.toBeNull();
    expect(bar?.getAttribute('aria-hidden')).toBe('true');
    expect(bar?.hasAttribute('inert')).toBe(true);
    expect(bar?.className).toContain('translate-y-[calc(100%+32px)]');
    scrollTo(CONSENT_SCROLL_THRESHOLD_PX);
    expect(bar?.hasAttribute('inert')).toBe(false);
    expect(bar?.className).toContain('translate-y-0');
  });

  it('asks anyway after a short wait when the visitor does not scroll', () => {
    vi.useFakeTimers();
    render(<ConsentBanner />);
    act(() => vi.advanceTimersByTime(CONSENT_FALLBACK_DELAY_MS - 1));
    expect(onScreen()).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(onScreen()).toBe(true);
  });

  it('asks straight away when the page opens already scrolled down', () => {
    Object.defineProperty(window, 'scrollY', { value: 600, configurable: true });
    render(<ConsentBanner />);
    expect(container.querySelector('section')).not.toBeNull();
  });

  it('asks a visitor who has not chosen, with Accept and Reject side by side', () => {
    renderAsked();
    expect(container.querySelector('section[aria-label="Cookie consent"]')).not.toBeNull();
    expect(button('Accept')).toBeDefined();
    expect(button('Reject')).toBeDefined();
    expect(container.querySelector('a[href="/legal/cookies"]')).not.toBeNull();
  });

  it('Accept stores the choice, calls the loader and closes', () => {
    const loadClarity = vi.fn();
    Object.assign(window, { __growxqAnalytics: { loadClarity } });
    renderAsked();
    act(() => button('Accept')!.click());
    expect(readConsent(document.cookie)).toBe('granted');
    expect(loadClarity).toHaveBeenCalledOnce();
    expect(container.querySelector('section')).toBeNull();
  });

  it('Reject stores the choice and closes', () => {
    renderAsked();
    act(() => button('Reject')!.click());
    expect(readConsent(document.cookie)).toBe('denied');
    expect(container.querySelector('section')).toBeNull();
  });

  it('does not ask a browser sending Global Privacy Control (treated as a refusal), but the footer link still opens it', () => {
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: true, configurable: true });
    try {
      render(<ConsentBanner />);
      expect(container.querySelector('section')).toBeNull();
      expect(readConsent(document.cookie)).toBeNull();
      act(() => {
        window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
      });
      expect(container.querySelector('section')).not.toBeNull();
    } finally {
      delete (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl;
    }
  });

  it('stays closed once chosen, and the footer link reopens it', () => {
    document.cookie = 'growxq_consent=denied; Path=/';
    render(<ConsentBanner />);
    expect(container.querySelector('section')).toBeNull();
    act(() => {
      window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS_EVENT));
    });
    expect(container.querySelector('section')).not.toBeNull();
  });
});

describe('CookieSettingsLink', () => {
  function link(): HTMLAnchorElement | null {
    return container.querySelector('a');
  }

  it('is a plain link to the Cookie Policy where analytics is off', () => {
    const opened = vi.fn();
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, opened);
    render(<CookieSettingsLink className="x" />);
    expect(link()?.textContent).toBe('Cookie settings');
    expect(link()?.getAttribute('href')).toBe('/legal/cookies');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      link()!.dispatchEvent(click);
    });
    expect(opened).not.toHaveBeenCalled();
    window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, opened);
  });

  it('opens the consent bar instead of navigating where analytics is on', () => {
    Object.assign(window, { __growxqAnalytics: { loadClarity: () => undefined } });
    const opened = vi.fn();
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, opened);
    render(<CookieSettingsLink className="x" />);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => {
      link()!.dispatchEvent(click);
    });
    expect(click.defaultPrevented).toBe(true);
    expect(opened).toHaveBeenCalledOnce();
    window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, opened);
  });
});
