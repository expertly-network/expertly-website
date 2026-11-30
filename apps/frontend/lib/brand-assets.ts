// The downloadable brand kit shown on /brand. Files live in public/brand/kit/, named
// growxq-{family}-{colourway}.{svg,png}, plus growxq-brand-kit.zip with all of them.
// The SVGs are copies of the artwork in public/brand/ (which the site and emails use); the PNGs
// are rendered from them. When the artwork changes, replace both and rebuild the ZIP.

export const BRAND_PATH = '/brand';

const KIT = '/brand/kit';

export const BRAND_KIT_ZIP = { href: `${KIT}/growxq-brand-kit.zip`, size: '200 KB' } as const;

export type BrandSurface = 'light' | 'dark';

export interface BrandLogoVariant {
  surface: BrandSurface;
  label: string;
  svg: string;
  png: string;
}

export interface BrandLogoFamily {
  id: 'logo' | 'icon';
  title: string;
  description: string;
  /** PNG width in px, shown next to the download. */
  pngWidth: number;
  /** Preview shape: the logo is a wide lockup, the icon a square. */
  shape: 'wide' | 'square';
  variants: BrandLogoVariant[];
}

function variant(family: BrandLogoFamily['id'], surface: BrandSurface): BrandLogoVariant {
  const name = `growxq-${family}-on-${surface}`;
  return {
    surface,
    label: surface === 'light' ? 'On light' : 'On dark',
    svg: `${KIT}/${name}.svg`,
    png: `${KIT}/${name}.png`,
  };
}

export const BRAND_LOGO_FAMILIES: BrandLogoFamily[] = [
  {
    id: 'logo',
    title: 'Logo',
    description: 'The primary logo. Use this one by default.',
    pngWidth: 2000,
    shape: 'wide',
    variants: [variant('logo', 'light'), variant('logo', 'dark')],
  },
  {
    id: 'icon',
    title: 'Icon',
    description: 'For avatars, app listings, favicons and other square spaces.',
    pngWidth: 1024,
    shape: 'square',
    variants: [variant('icon', 'light'), variant('icon', 'dark')],
  },
];

export interface BrandColour {
  name: string;
  role: string;
  hex: string;
  rgb: string;
  /** Tailwind class painting the swatch from the design token (never a raw hex). */
  swatchClass: string;
  /** True when the swatch is so light it needs a border to show on white. */
  light?: boolean;
}

// Values mirror the tokens in app/globals.css (--accent, --ink, --bg-alt, --bg).
export const BRAND_COLOURS: BrandColour[] = [
  { name: 'GrowXQ Green', role: 'Primary', hex: '#00A682', rgb: '0 166 130', swatchClass: 'bg-accent' },
  { name: 'Ink', role: 'Text and dark surfaces', hex: '#0B0B0C', rgb: '11 11 12', swatchClass: 'bg-ink' },
  {
    name: 'Paper',
    role: 'Warm background',
    hex: '#EFEEE7',
    rgb: '239 238 231',
    swatchClass: 'bg-bg-alt',
    light: true,
  },
  { name: 'White', role: 'Page background', hex: '#FFFFFF', rgb: '255 255 255', swatchClass: 'bg-bg', light: true },
];

export const BRAND_MIN_SIZES: { asset: string; screen: string }[] = [
  { asset: 'Logo', screen: '120 px wide' },
  { asset: 'Icon', screen: '32 × 32 px' },
];
