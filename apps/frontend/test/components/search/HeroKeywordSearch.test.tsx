// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroKeywordSearch } from '@/components/search/HeroKeywordSearch';

// The AI modal is a heavy client (supabase session, fetch); this stand-in shows what it was opened with.
vi.mock('@/components/home/SearchModal', () => ({
  SearchModal: ({ open, initialQuery, scope }: { open: boolean; initialQuery: string; scope: string }) =>
    open ? <div data-testid="ai-modal">{`${scope}:${initialQuery}`}</div> : null,
}));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const input = () => host.querySelector('input')!;

async function type(text: string) {
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setValue.call(input(), text);
    input().dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function render(props: Partial<React.ComponentProps<typeof HeroKeywordSearch>> = {}) {
  const onSearch = vi.fn();
  await act(async () =>
    root.render(
      <HeroKeywordSearch id="s" label="Search" placeholder="Search…" query="" onSearch={onSearch} {...props} />
    )
  );
  return onSearch;
}

describe('HeroKeywordSearch', () => {
  it('searches only on submit, with the trimmed text', async () => {
    const onSearch = await render();
    await type('  transfer pricing ');
    expect(onSearch).not.toHaveBeenCalled();
    await act(async () => host.querySelector('form')!.requestSubmit());
    expect(onSearch).toHaveBeenCalledWith('transfer pricing');
  });

  it('follows the applied query when it changes elsewhere', async () => {
    await render({ query: 'gst' });
    expect(input().value).toBe('gst');
    await render({ query: '' });
    expect(input().value).toBe('');
  });

  it('has no AI line without aiScope', async () => {
    await render();
    expect(host.textContent).not.toContain('Try GrowXQ AI Search');
  });

  it('opens AI search for its section with the typed text', async () => {
    const onSearch = await render({ aiScope: 'articles' });
    await type('gst credit');
    const aiButton = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Try GrowXQ AI Search'))!;
    await act(async () => aiButton.click());
    expect(host.querySelector('[data-testid="ai-modal"]')!.textContent).toBe('articles:gst credit');
    expect(onSearch).not.toHaveBeenCalled();
  });
});
