'use client';

import Image, { type ImageProps } from 'next/image';
import { isResizableHotlink, mustHotlink, sizedImageSrc } from '@/lib/images';

/**
 * next/image for an image URL that comes from data (article covers, photos). A CDN that resizes on
 * request (Unsplash) gets a real srcset — each width asked of that CDN directly, so hotlinking rules
 * hold — instead of one fixed size for every screen. Others behave as before: optimised by Next
 * where allowed, otherwise loaded as-is (lib/images.ts). A client component only because next/image
 * takes the loader as a function.
 */
export function HotlinkImage({
  src,
  alt,
  ...props
}: Omit<ImageProps, 'src' | 'loader' | 'unoptimized'> & { src: string }) {
  if (isResizableHotlink(src)) {
    return <Image {...props} src={src} alt={alt} loader={({ src: url, width }) => sizedImageSrc(url, width)} />;
  }
  return <Image {...props} src={src} alt={alt} unoptimized={mustHotlink(src)} />;
}
