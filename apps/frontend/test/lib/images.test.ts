import { describe, expect, it } from 'vitest';
import { mustHotlink, sizedImageSrc } from '../../lib/images';

describe('mustHotlink', () => {
  it.each([
    'https://project.supabase.test/storage/v1/object/public/application-assets/members/x.png',
    'https://randomuser.me/api/portraits/women/1.jpg',
    '/images/hero.png',
  ])('lets next/image optimise %j', (src) => {
    expect(mustHotlink(src)).toBe(false);
  });

  it.each([
    'https://images.unsplash.com/photo-123',
    'https://media.licdn.com/dms/image/abc',
    'https://lh3.googleusercontent.com/a/abc',
    // A different Supabase project, or a non-public bucket path, is not on the allow-list.
    'https://other.supabase.test/storage/v1/object/public/x.png',
    'https://project.supabase.test/storage/v1/object/sign/private/x.png',
    'https://randomuser.me/other/1.jpg',
    '//evil.com/x.png',
    'not a url',
  ])('loads %j directly (unoptimized)', (src) => {
    expect(mustHotlink(src)).toBe(true);
  });
});

describe('sizedImageSrc', () => {
  it('asks Unsplash for the given width in the best format, keeping its tracking id', () => {
    const src = 'https://images.unsplash.com/photo-1?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w5MDU&q=80&w=1080';
    const url = new URL(sizedImageSrc(src, 112));
    expect(url.hostname).toBe('images.unsplash.com');
    expect(url.searchParams.get('w')).toBe('112');
    expect(url.searchParams.get('q')).toBe('70');
    expect(url.searchParams.get('auto')).toBe('format');
    expect(url.searchParams.has('fm')).toBe(false);
    expect(url.searchParams.get('ixid')).toBe('M3w5MDU');
    expect(url.searchParams.get('crop')).toBe('entropy');
  });

  it.each([
    'https://project.supabase.test/storage/v1/object/public/covers/a.jpg',
    'https://example.com/cover.jpg?w=1080',
    '/images/hero.png',
    'not a url',
  ])('leaves %j unchanged', (src) => {
    expect(sizedImageSrc(src, 800)).toBe(src);
  });
});
