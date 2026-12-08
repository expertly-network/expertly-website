// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConsentBanner } from '@/components/analytics/ConsentBanner';
import { CookieSettingsLink } from '@/components/analytics/CookieSettingsLink';
import { OPEN_COOKIE_SETTINGS_EVENT, readConsent } from '@/lib/analytics/consent';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function render(ui: React.ReactNode) {
  act(() => root.render(ui));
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
  document.cookie = 'growxq_consent=; Max-Age=0; Path=/';
  delete (window as { __growxqAnalytics?: unknown }).__growxqAnalytics;
});

describe('ConsentBanner', () => {
  it('asks a visitor who has not chosen, with Accept and Reject side by side', () => {
    render(<ConsentBanner />);
    expect(container.querySelector('section[aria-label="Cookie consent"]')).not.toBeNull();
    expect(button('Accept')).toBeDefined();
    expect(button('Reject')).toBeDefined();
    expect(container.querySelector('a[href="/legal/cookies"]')).not.toBeNull();
  });

  it('Accept stores the choice, calls the loader and closes', () => {
    const loadClarity = vi.fn();
    Object.assign(window, { __growxqAnalytics: { loadClarity } });
    render(<ConsentBanner />);
    act(() => button('Accept')!.click());
    expect(readConsent(document.cookie)).toBe('granted');
    expect(loadClarity).toHaveBeenCalledOnce();
    expect(container.querySelector('section')).toBeNull();
  });

  it('Reject stores the choice and closes', () => {
    render(<ConsentBanner />);
    act(() => button('Reject')!.click());
    expect(readConsent(document.cookie)).toBe('denied');
    expect(container.querySelector('section')).toBeNull();
  });

  it('does not ask a browser sending Global Privacy Control (treated as a refusal), but Cookie settings still opens it', () => {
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

  it('stays closed once chosen, and Cookie settings reopens it', () => {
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
  it('renders nothing where analytics is off', () => {
    render(<CookieSettingsLink className="x" />);
    expect(container.innerHTML).toBe('');
  });

  it('opens the banner where analytics is on', () => {
    Object.assign(window, { __growxqAnalytics: { loadClarity: () => undefined } });
    const opened = vi.fn();
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, opened);
    render(<CookieSettingsLink className="x" />);
    act(() => button('Cookie settings')!.click());
    expect(opened).toHaveBeenCalledOnce();
    window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, opened);
  });
});
