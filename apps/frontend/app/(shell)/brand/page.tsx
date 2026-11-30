import type { Metadata } from 'next';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { CopyValueButton } from '@/components/brand/CopyValueButton';
import { PageContainer } from '@/components/layout/PageContainer';
import { Eyebrow, buttonClasses } from '@/components/ui';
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

// DRAFT COPY — placeholder wording for the intro, usage and legal text; replace with final copy.

export const metadata: Metadata = {
  title: 'Brand assets — GrowXQ',
  description: 'Download the GrowXQ logo and icon, and find our colours, typefaces and usage guidelines.',
  alternates: { canonical: BRAND_PATH },
};

const CONTACT_EMAIL = 'ask@growxq.com';

const SECTIONS = [
  { id: 'logo', label: 'Logo' },
  { id: 'usage', label: 'Usage' },
  { id: 'colour', label: 'Colour' },
  { id: 'typeface', label: 'Typeface' },
  { id: 'legal', label: 'Legal' },
] as const;

const DOS = [
  'Use the On light version on white or light backgrounds, and On dark on Ink or dark photos.',
  'Leave clear space around the logo of at least the height of the small green circle.',
  'Use the SVG wherever you can. It stays sharp at any size.',
];

const DONTS = [
  'Stretch, squash, rotate or crop the logo.',
  'Change its colours, or add outlines, shadows or effects.',
  'Rearrange the icon and the wordmark, or set "GrowXQ" in another typeface.',
  'Place it on busy images or backgrounds without enough contrast.',
];

const DOWNLOAD_ICON = (
  <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M8 2.5v8m0 0 3-3m-3 3-3-3M3 13.5h10" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function Section({
  id,
  eyebrow,
  title,
  intro,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border-t border-line pt-10 sm:pt-16">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 id={`${id}-title`} className="mt-3 text-title text-ink sm:text-heading">
        {title}
      </h2>
      <p className="mt-3 max-w-[620px] text-lede text-ink-3">{intro}</p>
      <div className="mt-8 sm:mt-10">{children}</div>
    </section>
  );
}

function LogoCard({ family, v }: { family: BrandLogoFamily; v: BrandLogoVariant }) {
  const dark = v.surface === 'dark';
  const wide = family.shape === 'wide';
  return (
    <div className="overflow-hidden rounded-card border border-line bg-bg-card">
      <div
        className={`flex h-44 items-center justify-center px-8 sm:h-64 ${dark ? 'bg-ink' : 'bg-bg'} ${dark ? '' : 'border-b border-line'}`}
      >
        <Image
          src={v.svg}
          alt={`GrowXQ ${family.title.toLowerCase()}, ${v.label.toLowerCase()}`}
          width={wide ? Math.round(56 * LOGO_ASPECT_RATIO) : 96}
          height={wide ? 56 : 96}
          unoptimized
          className={wide ? 'h-auto w-full max-w-[280px]' : 'h-20 w-20 sm:h-24 sm:w-24'}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm font-medium text-ink">{v.label}</p>
          <p className="text-xs text-ink-4">PNG {family.pngWidth} px · transparent</p>
        </div>
        <div className="flex gap-2">
          <a href={v.svg} download className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'px-4' })}>
            {DOWNLOAD_ICON}
            SVG
          </a>
          <a href={v.png} download className={buttonClasses({ variant: 'secondary', size: 'sm', className: 'px-4' })}>
            {DOWNLOAD_ICON}
            PNG
          </a>
        </div>
      </div>
    </div>
  );
}

function RuleList({ kind, items }: { kind: 'do' | 'dont'; items: string[] }) {
  const isDo = kind === 'do';
  return (
    <div className="min-w-0 rounded-card border border-line bg-bg-card p-6 sm:p-8">
      <h3 className={`text-title ${isDo ? 'text-accent' : 'text-error'}`}>{isDo ? 'Do' : "Don't"}</h3>
      <ul className="mt-5 flex flex-col gap-4">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-sm leading-relaxed text-ink-2">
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
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function BrandPage() {
  return (
    <PageContainer className="py-10 sm:py-24">
      {/* Intro */}
      <header className="max-w-[760px]">
        <Eyebrow>Brand</Eyebrow>
        <h1 className="font-brand mt-4 text-section-title text-ink">
          GrowXQ <span className="text-accent">brand assets</span>.
        </h1>
        <p className="mt-4 text-lede text-ink-3">
          Our logo, colours and typefaces for partner pages, press and presentations. Use the SVG files wherever you
          can: they scale to any size. The PNGs have transparent backgrounds.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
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

      {/* Jump links */}
      <nav aria-label="On this page" className="mt-10 sm:mt-14">
        <ul className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className="inline-flex min-h-[44px] items-center rounded-full border border-line px-4 text-sm text-ink-2 transition-colors hover:border-ink hover:text-ink"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-12 flex flex-col gap-14 sm:mt-16 sm:gap-24">
        <Section
          id="logo"
          eyebrow="Logo"
          title="Logo and icon"
          intro="Two versions of each: one for light backgrounds and one for dark. Pick the one that matches where it will sit."
        >
          <div className="flex flex-col gap-12">
            {BRAND_LOGO_FAMILIES.map((family) => (
              <div key={family.id}>
                <h3 className="text-title text-ink">{family.title}</h3>
                <p className="mt-1 text-sm text-ink-3">{family.description}</p>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-6">
                  {family.variants.map((v) => (
                    <LogoCard key={v.surface} family={family} v={v} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="usage"
          eyebrow="Usage"
          title="Using the logo"
          intro="Keep the logo exactly as supplied, so GrowXQ looks the same wherever it appears."
        >
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
            <RuleList kind="do" items={DOS} />
            <RuleList kind="dont" items={DONTS} />
          </div>
          <div className="mt-6 rounded-card border border-line bg-bg-card p-6 sm:p-8">
            <h3 className="text-title text-ink">Minimum size</h3>
            <p className="mt-1 text-sm text-ink-3">Below these sizes the logo stops being legible.</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 sm:max-w-[480px]">
              {BRAND_MIN_SIZES.map((m) => (
                <div key={m.asset} className="rounded-panel bg-bg-alt p-4">
                  <dt className="text-xs text-ink-4">{m.asset}</dt>
                  <dd className="mt-1 text-sm font-medium text-ink">{m.screen}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>

        <Section
          id="colour"
          eyebrow="Colour"
          title="Colour"
          intro="One green carries the brand. Ink, Paper and White do the rest. Tap a value to copy it."
        >
          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {BRAND_COLOURS.map((c) => (
              <div key={c.hex} className="overflow-hidden rounded-card border border-line bg-bg-card">
                <div className={`h-28 sm:h-36 ${c.swatchClass} ${c.light ? 'border-b border-line' : ''}`} />
                <div className="p-3">
                  <div className="px-3 pb-2 pt-1">
                    <p className="text-sm font-medium text-ink">{c.name}</p>
                    <p className="text-xs text-ink-4">{c.role}</p>
                  </div>
                  <CopyValueButton label="HEX" value={c.hex} />
                  <CopyValueButton label="RGB" value={c.rgb} />
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="typeface"
          eyebrow="Typeface"
          title="Typeface"
          intro="A classic serif for the brand voice, and a clean sans for everything you read and use."
        >
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
            <div className="min-w-0 rounded-card border border-line bg-bg-card p-6 sm:p-8">
              <p className="text-xs text-ink-4">Display · wordmark and headlines</p>
              <h3 className="mt-1 text-title text-ink">Cormorant Garamond</h3>
              <p className="font-brand mt-6 text-display leading-none text-ink">Aa</p>
              <p className="font-brand mt-4 break-all text-2xl text-ink-2">
                ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
              </p>
              <p className="mt-6 text-xs text-ink-4">Medium · free under the SIL Open Font License</p>
            </div>
            <div className="min-w-0 rounded-card border border-line bg-bg-card p-6 sm:p-8">
              <p className="text-xs text-ink-4">Text · interface and body copy</p>
              <h3 className="mt-1 text-title text-ink">Geist</h3>
              <p className="mt-6 text-display leading-none text-ink">Aa</p>
              <p className="mt-4 break-all text-xl text-ink-2">
                ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789
              </p>
              <p className="mt-6 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-4">
                <span className="font-normal">Regular</span>
                <span className="font-medium">Medium</span>
                <span className="font-semibold">Semibold</span>
                <span>· free under the SIL Open Font License</span>
              </p>
            </div>
          </div>
        </Section>

        <Section
          id="legal"
          eyebrow="Legal"
          title="Permission to use"
          intro="The GrowXQ name, logo and icon are trademarks of GrowXQ. You may use these files to refer to GrowXQ, for example on a partner page, in press coverage or in a presentation."
        >
          <ul className="flex max-w-[620px] flex-col gap-3 text-sm leading-relaxed text-ink-2">
            <li>Don&apos;t use them in a way that suggests GrowXQ sponsors or endorses you without our agreement.</li>
            <li>Don&apos;t use them as part of your own product, service or company name.</li>
            <li>Don&apos;t alter the files beyond resizing them.</li>
          </ul>
          <p className="mt-8 text-sm text-ink-3">
            Need another format or have a question? Email{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-accent underline">
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </Section>
      </div>
    </PageContainer>
  );
}
