import type { Metadata } from 'next';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { CopyValueButton } from '@/components/brand/CopyValueButton';
import { PageContainer } from '@/components/layout/PageContainer';
import { Card, Eyebrow, buttonClasses } from '@/components/ui';
import { LOGO_ASPECT_RATIO } from '@/lib/brand';
import {
  BRAND_COLOURS,
  BRAND_KIT_ZIP,
  BRAND_LOGO_FAMILIES,
  BRAND_MIN_SIZES,
  BRAND_PATH,
  type BrandLogoFamily,
  type BrandLogoVariant,
} from '@/lib/brand-assets';

export const metadata: Metadata = {
  title: 'Brand assets — GrowXQ',
  description: 'Download the GrowXQ logo and icon, and find our colours, typefaces and usage guidelines.',
  alternates: { canonical: BRAND_PATH },
};

const CONTACT_EMAIL = 'ask@growxq.com';

const DOS = [
  'Use the light version on light backgrounds, the dark one on dark.',
  'Keep clear space around it of at least the green circle’s height.',
  'Use the SVG wherever you can.',
];

const DONTS = [
  'Stretch, rotate, crop or recolour it.',
  'Add outlines, shadows or effects.',
  'Rearrange the icon and wordmark.',
  'Place it on busy or low-contrast backgrounds.',
];

const TYPEFACES = [
  {
    name: 'Cormorant Garamond',
    role: 'Wordmark and headlines',
    weights: 'Medium',
    sampleClass: 'font-brand',
  },
  {
    name: 'Geist',
    role: 'Interface and body text',
    weights: 'Regular, Medium, Semibold',
    sampleClass: '',
  },
];

const LOGOS = BRAND_LOGO_FAMILIES.flatMap((family) => family.variants.map((v) => ({ family, v })));

const DOWNLOAD_ICON = (
  <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M8 2.5v8m0 0 3-3m-3 3-3-3M3 13.5h10" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function PanelTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-title text-ink">{children}</h2>;
}

function LogoTile({ family, v }: { family: BrandLogoFamily; v: BrandLogoVariant }) {
  const dark = v.surface === 'dark';
  const wide = family.shape === 'wide';
  const downloadLink =
    'inline-flex min-h-[44px] items-center justify-center gap-1.5 text-sm text-ink-2 transition-colors hover:bg-bg-alt hover:text-ink';
  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-bg-card">
      <div
        className={`flex h-28 items-center justify-center px-5 sm:h-36 ${dark ? 'bg-ink' : 'border-b border-line bg-bg'}`}
      >
        <Image
          src={v.svg}
          alt={`GrowXQ ${family.title.toLowerCase()} for ${v.surface} backgrounds`}
          width={wide ? Math.round(56 * LOGO_ASPECT_RATIO) : 96}
          height={wide ? 56 : 96}
          unoptimized
          className={wide ? 'h-auto w-full max-w-[200px]' : 'h-12 w-12 sm:h-16 sm:w-16'}
        />
      </div>
      <div className="px-4 pb-2 pt-3">
        <p className="text-sm font-medium text-ink">{family.title}</p>
        <p className="text-xs text-ink-4">{dark ? 'For dark backgrounds' : 'For light backgrounds'}</p>
      </div>
      <div className="mt-auto grid grid-cols-2 divide-x divide-line border-t border-line">
        <a href={v.svg} download className={downloadLink} aria-label={`Download ${v.label} ${family.title} SVG`}>
          {DOWNLOAD_ICON}
          SVG
        </a>
        <a
          href={v.png}
          download
          className={downloadLink}
          aria-label={`Download ${v.label} ${family.title} PNG, ${family.pngWidth} px`}
        >
          {DOWNLOAD_ICON}
          PNG
        </a>
      </div>
    </div>
  );
}

function RuleItem({ kind, children }: { kind: 'do' | 'dont'; children: ReactNode }) {
  const isDo = kind === 'do';
  return (
    <li className="flex gap-2.5 text-sm leading-relaxed text-ink-2">
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full ${isDo ? 'bg-neon text-accent' : 'bg-error/10 text-error'}`}
      >
        <svg viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8">
          {isDo ? (
            <path d="m2.5 6.2 2.3 2.3 4.7-5" strokeLinecap="round" strokeLinejoin="round" />
          ) : (
            <path d="m3 3 6 6M9 3 3 9" strokeLinecap="round" />
          )}
        </svg>
      </span>
      <span>
        <span className="sr-only">{isDo ? 'Do: ' : "Don't: "}</span>
        {children}
      </span>
    </li>
  );
}

export default function BrandPage() {
  return (
    <PageContainer className="py-10 sm:py-16">
      {/* Intro */}
      <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[620px]">
          <Eyebrow>Brand</Eyebrow>
          <h1 className="font-brand mt-3 text-section-title text-ink">
            GrowXQ <span className="text-accent">brand assets</span>
          </h1>
          <p className="mt-3 text-lede text-ink-3">
            Logos, colours and typefaces for press, partner pages and presentations.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <a
            href={BRAND_KIT_ZIP.href}
            download
            className={buttonClasses({ variant: 'accent', className: 'max-sm:w-full' })}
          >
            {DOWNLOAD_ICON}
            Download all logos
          </a>
          <span className="text-xs text-ink-4 max-sm:text-center">ZIP · {BRAND_KIT_ZIP.size} · SVG + PNG</span>
        </div>
      </header>

      {/* Logos: all four in one row on desktop */}
      <section aria-labelledby="logos-title" className="mt-10 sm:mt-12">
        <h2 id="logos-title" className="sr-only">
          Logo and icon
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {LOGOS.map(({ family, v }) => (
            <LogoTile key={`${family.id}-${v.surface}`} family={family} v={v} />
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-4">
          Use the logo by default and the icon for square spaces like avatars and favicons. SVGs scale to any size; PNGs
          are transparent.
        </p>
      </section>

      {/* Guidelines */}
      <div className="mt-8 grid gap-3 sm:mt-10 sm:gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card padding="md" className="min-w-0">
          <PanelTitle>Colour</PanelTitle>
          <p className="mt-1 text-xs text-ink-4">Tap a value to copy it.</p>
          <ul className="mt-4 flex flex-col gap-1">
            {BRAND_COLOURS.map((c) => (
              <li key={c.hex} className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`h-10 w-10 flex-none rounded-panel ${c.swatchClass} ${c.light ? 'border border-line' : ''}`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">{c.name}</p>
                  <p className="text-xs text-ink-4">{c.role}</p>
                </div>
                <div className="flex-none">
                  <CopyValueButton label="HEX" value={c.hex} hideLabel />
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card padding="md" className="min-w-0">
          <PanelTitle>Typeface</PanelTitle>
          <p className="mt-1 text-xs text-ink-4">Both free under the SIL Open Font License.</p>
          <ul className="mt-4 flex flex-col divide-y divide-line">
            {TYPEFACES.map((t) => (
              <li key={t.name} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <span
                  aria-hidden="true"
                  className={`flex h-16 w-16 flex-none items-center justify-center rounded-panel bg-bg-alt text-heading text-ink ${t.sampleClass}`}
                >
                  Aa
                </span>
                <div className="min-w-0">
                  <p className={`text-xl text-ink ${t.sampleClass}`}>{t.name}</p>
                  <p className="text-xs text-ink-4">
                    {t.role} · {t.weights}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card padding="md" className="min-w-0 md:col-span-2 xl:col-span-1">
          <PanelTitle>Usage</PanelTitle>
          <p className="mt-1 text-xs text-ink-4">
            Minimum size: {BRAND_MIN_SIZES.map((m) => `${m.asset.toLowerCase()} ${m.screen}`).join(', ')}.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-1">
            <ul className="flex flex-col gap-2.5" aria-label="Do">
              {DOS.map((d) => (
                <RuleItem key={d} kind="do">
                  {d}
                </RuleItem>
              ))}
            </ul>
            <ul className="flex flex-col gap-2.5" aria-label="Don't">
              {DONTS.map((d) => (
                <RuleItem key={d} kind="dont">
                  {d}
                </RuleItem>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      {/* Legal */}
      <p className="mt-8 max-w-[760px] text-xs leading-relaxed text-ink-4 sm:mt-10">
        The GrowXQ name, logo and icon are trademarks of GrowXQ. You may use these files to refer to GrowXQ, but not to
        suggest we endorse you, as part of your own product or company name, or altered beyond resizing. Need another
        format? Email{' '}
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent underline">
          {CONTACT_EMAIL}
        </a>
        .
      </p>
    </PageContainer>
  );
}
