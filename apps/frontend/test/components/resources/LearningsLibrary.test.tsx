// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { LearningDto } from '@shared/resource';
import { LearningsLibrary } from '../../../components/resources/LearningsLibrary';

const video = (id: string, isOriginal = false): LearningDto => ({
  id,
  title: `Video ${id}`,
  summary: 's',
  thumbnailUrl: null,
  channel: isOriginal ? 'GrowXQ' : 'Someone',
  durationMinutes: 10,
  category: 'AI essentials',
  level: 'beginner',
  audiences: [],
  isFeatured: false,
  isOriginal,
  sortOrder: 0,
  videoProvider: 'youtube',
  videoUrl: null,
  canWatch: false,
  lockReason: 'membership',
});

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // The hero search box picks its placeholder by screen width; jsdom has no matchMedia.
  window.matchMedia = (() => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const specials = () => host.querySelector('section[aria-labelledby="specials-heading"]');

describe('LearningsLibrary — GrowXQ Specials', () => {
  it('lists only originals in the Specials row, keeps them in the library, and drops the coming-soon card', async () => {
    await act(async () => root.render(<LearningsLibrary videos={[video('a'), video('b', true)]} playlists={[]} />));
    const titles = [...specials()!.querySelectorAll('button h3')].map((h) => h.textContent);
    expect(titles).toEqual(['Video b']);
    expect(specials()!.textContent).toContain('GrowXQ Original');
    // Library (outside the section) still shows both videos.
    const library = [...host.querySelectorAll('button h3')]
      .filter((h) => !specials()!.contains(h))
      .map((h) => h.textContent);
    expect(library).toEqual(expect.arrayContaining(['Video a', 'Video b']));
    expect(host.textContent).not.toContain('Soon, our own sessions.');
  });

  it('shows the coming-soon card in the Specials slot until an original exists', async () => {
    await act(async () => root.render(<LearningsLibrary videos={[video('a')]} playlists={[]} />));
    expect(specials()!.textContent).toContain('Soon, our own sessions.');
    expect(specials()!.textContent).not.toContain('Video a');
  });
});

describe('LearningsLibrary — search', () => {
  it('filters the library on Enter, not while typing', async () => {
    const other = { ...video('c'), title: 'Excel basics' };
    await act(async () => root.render(<LearningsLibrary videos={[video('a'), other]} playlists={[]} />));
    const box = host.querySelector<HTMLInputElement>('#learning-search')!;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => {
      setValue.call(box, 'excel');
      box.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const titles = () => [...host.querySelectorAll('button h3')].map((h) => h.textContent);
    expect(titles()).toContain('Video a');
    await act(async () => box.form!.requestSubmit());
    expect(titles()).toContain('Excel basics');
    expect(titles()).not.toContain('Video a');
  });
});
