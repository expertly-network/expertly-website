# GrowXQ — Design System Reference

Where every visual constant (color, font, type size, radius) is defined, and how to change one
without hunting through components. Source: the design repo's `static_html/assets/theme.css`,
literally titled "GrowXQ Design System" — the closest thing to an authoritative spec.

**The rule:** never hardcode a color hex, font size, or one-off radius directly in a component.
Use the token. If a value you need isn't a token yet, add it here first (or ask whether it should
be), then use it — don't reach for an arbitrary `text-[17px]` or `#00A582` inline.

## Where things live

| What | Source of truth | Consumed via |
|---|---|---|
| Colors | CSS custom properties in `apps/frontend/app/globals.css` | Tailwind utilities (`bg-accent`, `text-ink-3`, …) via `tailwind.config.ts` |
| Fonts | `apps/frontend/app/layout.tsx` (loads Geist, exposes it as a CSS var) | `font-sans` (Geist, default body) / `font-mono` (also Geist since Oct 2026 — kept as an alias so label call sites didn't need touching) |
| Type scale (size/line-height/letter-spacing/weight) | `apps/frontend/tailwind.config.ts` → `theme.extend.fontSize` | `text-heading`, `text-eyebrow`, etc. — see table below |
| Radii | `apps/frontend/tailwind.config.ts` → `theme.extend.borderRadius` | `rounded-input` (10px), `rounded-card` (20px), `rounded-panel` (14px, member profile tab bar/content and inner item cards — `.mp-tabs-nav`/`.mp-tab-content`/`.mp-edu-card`), `rounded-card-lg` (24px, write flow); everything else uses Tailwind's defaults (see below) |

Colors are CSS variables (not hardcoded into `tailwind.config.ts`) specifically so re-syncing
against the design repo, or swapping a value at runtime, is a one-line diff in `globals.css`.
Typography is a Tailwind `fontSize` scale (not CSS classes like the original `.eyebrow`/`.display`)
because this is a Tailwind-utility-first codebase — that's "standard practice" for this stack.

## Logo & brand mark

Use the shared `<Logo>` / `<LogoImage>` components and the light/dark paths in
`lib/brand.ts` everywhere, including application screens. Approved artwork lives in
`public/brand/growxq-logo-{light,dark}.svg`, with the 3-unit lettering alignment and
86% / 82% symbol opacity preserved. The collapsed sidebar crops the same logo to its symbol;
PDF downloads convert that SVG to PNG in memory. Neither needs a separate artwork file.
`favicon-on-{light,dark}.svg` are selected by browser theme. Bump `LOGO_VERSION` after artwork updates.

## Pre-launch welcome layout

The welcome header, hero, and footer share a centered 1200px container with responsive inner
gutters (`clamp(20px, 5vw, 64px)`). The larger header logo sits directly above the
hero text's left edge; the invitation and sign-in controls share the right gutter.
The header logo is 44px tall on desktop and 32px below 640px, with the tagline beneath.
The hero retains its original wrapping flex layout, type scale, spacing, and 400px seat card.
The footer logo and contact details align with the same left and right gutters.

## Footer

`components/layout/Footer.tsx`, on a dark ink band with a soft brand-green glow, everything centred:
the GrowXQ logo, then three labelled link columns — Explore
(Members, Articles, Events), Resources (Learnings, Perks), Company (Membership, Contact
us mailto, LinkedIn); then a hairline-separated, centred bottom bar with the legal pages (User & Member
Policy, Privacy Policy) and the copyright line. The page's `<main>` is at least
one screen tall, so the footer always starts below the fold, even on a page with little content.

## Fonts

Geist is the default everywhere, including headings in articles, profiles, dashboards, forms,
and admin screens. Do not apply a serif font globally by HTML heading level. Cormorant Garamond
is reserved for explicitly selected marketing headings: homepage section headings, membership
marketing, and public browse-page hero titles. Use `font-brand` for these headings; product
card titles, author names and article content remain Geist. The logo image outlines the same Cormorant Garamond face at medium weight.


- **Geist** — body/UI text, the default (`font-sans`). Loaded via the `geist` npm package
  (`geist/font/sans`), not Google Fonts — Geist isn't on Google Fonts' catalog.
- Small labels, eyebrows and captions (`font-mono`, `text-mono-label`, `text-eyebrow`,
  `text-profile-label`) use Geist too, at normal letter spacing. They were Archivo with wide
  (0.08–0.14em) tracking until Oct 2026; that letter-spaced label style was removed site-wide
  at the client's request. Don't reintroduce positive `tracking-[…em]` on labels.
- **Cormorant Garamond** (brand serif, H1/H2 marketing headlines — see "Editorial brand refresh"
  below) — self-hosted via `next/font/local` in `app/layout.tsx` as one variable (wght 300–700)
  **woff2**, `public/fonts/brand/CormorantGaramond.woff2`, subset to Latin + Latin-1 + general
  punctuation, ₹, €, ™ (64KB vs the 1.2MB TTF), exposed as `--font-brand-serif`. If a headline
  needs a glyph outside that subset, re-subset the font rather than adding a font-provider request
  (the CSP's `font-src` is `'self' data:` only). The profile PDF embeds its own static TTF.
- Base body: 16px / line-height 1.5 / letter-spacing -0.005em (set once on `body` in
  `globals.css`; don't override per-component unless intentionally using a different scale token).

## Colors

| Token | Hex (default palette) | Use for |
|---|---|---|
| `bg` | `#FFFFFF` | Page background |
| `bg-alt` | `#F2FBF7` | Subtle tinted section/hover background (pale mint) |
| `bg-card` | `#FFFFFF` | Card/surface background — same as `bg` today but semantically distinct; keep using it on cards even though the value matches, in case it diverges later |
| `bg-warm` | `#F9F8F5` | Warm off-white page background of the member dashboard only (`dashboard.html`'s body). Every other page stays on `bg` |
| `ink` | `#0B0B0C` | Primary text; **primary button background** (not `accent`) |
| `ink-2` | `#1E1E20` | Secondary-emphasis text, hover states on dark buttons |
| `ink-3` | `#5C5C61` | Muted text — subtitles, captions, labels, placeholders |
| `ink-4` | `#9A9AA0` | Decorative-only — icon fills, disabled-state text, index numbers. **2.80:1 on `bg`, fails WCAG AA for text (needs 4.5:1) — never use for real body/caption/meta content a user is meant to read.** Use `ink-3` (6.65:1, passes) for anything with actual information in it, even a caption. |
| `line` | `#ECECEE` | Default border/divider |
| `line-2` | `#DBDBDE` | Stronger border — outline buttons, icon containers |
| `accent` | `#00A582` | Interactive/brand accent — links, focus rings, "Forgot?", badges. **Not** the primary button color |
| `accent-2` | `#00C99E` | Lighter accent — logo dot, secondary highlights |
| `neon` | `#8BFCD8` | Decorative only (gradient fills, avatar-fallback backgrounds) — never for text/borders |
| `ok` | `#0E9E6E` | Success / verified state |
| `error` | `#DC2626` | Error / destructive state — form validation messages, delete confirmations, required-field indicators, admin reject actions. 4.83:1 on `bg`, passes AA. This was missing until now; the design repo's prototype hardcoded two different reds (`#e53935` and `#dc2626`) for the same meaning across different pages — `#dc2626` is the one carried forward since it's the one that actually passes contrast. |
| `nav-green` | `#0B3A2D` | The **footer**'s background (`theme.css`'s `.footer--minimal { background: var(--nav-green) }`) — confirmed directly, this one's genuinely correct. It is *not* the sidebar's color though: `design/static_html`'s `.d1-sidebar` (used app-wide) is `bg-ink`, a distinct near-black — an earlier pass here wrongly generalized "nav-green isn't used anywhere real" from that sidebar finding to the footer too. See `Sidebar`/`Footer` below. |

**Tokens defined directly in `tailwind.config.ts`** (not CSS variables — fixed values):

| Token | Value | Use for |
|---|---|---|
| `warn` / `warn-soft` / `warn-line` | `#b45309` / `#fffbeb` / `#fde68a` (amber-700/50/200) | Warning and pending-review state — date-overlap warnings, "pending verification" chips, the `Badge` `warning` variant (`text-warn bg-warn-soft border-warn-line`). Use these, not raw `amber-*`. |
| `shadow-panel` | `0 2px 12px rgba(0,0,0,0.06)` | Soft elevation for the member profile's header card, tab bar and tab panel |
| `bg-ink-sheen` | `linear-gradient(135deg, var(--ink), #1a1a1c)` | The write flow's dark submit button (`WriteSubmitButton`) |

The design repo has two more full palettes (`navy`/`sage`, a `data-theme` switcher in the
prototype) — **not ported**, out of scope. If theming becomes a real requirement, they're a
values-only addition to the same CSS-variable pattern.

### Color combination rules

- Body text on any light surface (`bg`/`bg-card`/`bg-alt`): `ink` family only. Never `accent` for
  paragraph text — it reads as a link/CTA, not prose.
- **Primary button**: `bg-ink` + `text-bg` (white text on near-black) — not `accent`.
- **Secondary/outline button**: `border-line-2` + `text-ink` + `bg-bg-card`, hover `border-ink`.
- **Ghost button**: transparent + `text-ink-2`, hover `bg-bg-alt`.
- **Links / small CTAs inside content** (e.g. "Forgot password?"): `text-accent`.
- **Neutral badge/chip**: `bg-bg-alt` + `text-ink-2`.
- **High-emphasis chip**: `bg-ink` + `text-bg`.
- **Brand-tinted chip/badge**: accent-tinted background (`color-mix(in oklab, var(--accent) 10%, transparent)`) + `text-accent`.
- **Dark surfaces** (`AuthRightPanel`, nav/footer `nav-green` chrome): white / `white/NN` opacity
  variants only — never the `ink` family, it has no contrast there.
- **Success/verified indicator**: `text-ok`.
- **Error/destructive indicator**: `text-error` — validation messages, required-field markers, destructive-action confirmations. Never a raw hex.
- **Pending/in-review indicator** (e.g. a member profile section awaiting admin verification): Tailwind's default `amber-50`/`amber-700` pair, used directly (not a `--`-prefixed token) — originally a one-off in `components/members/SectionBadge.tsx`, now also `Badge`'s `warning` variant (used for an application's `draft` status). Two call sites now; promote to a real CSS-variable token if a third ever needs it.
- **"Write an Article" CTA**: `bg-cta` / `bg-cta-hover` (`text-bg-card` on top) — a distinct, more
  saturated green than `--accent`, ported verbatim from the write-flow prototype's own
  `.anv-write-cta-btn`/`.anv-write-submit`. Used only for the write-article flow's primary calls
  to action (tab-row "Write an Article" button, My Articles empty state, form submit buttons) —
  don't reach for it outside that flow; everywhere else uses `--accent`/`--ok`.
- **Write-flow card radius**: `rounded-card-lg` (24px) — the write flow's own bigger radius
  (`.anv-write-card`/`.anv-write-option`/`.anv-preview-page` in the prototype), distinct from the
  app-wide `rounded-card` (20px). Scoped to that one flow, same reasoning as the CTA green above.

## Typography scale

All defined in `tailwind.config.ts`'s `fontSize` — use the class name, get size + line-height +
letter-spacing + weight together.

| Class | Size | Line-height | Tracking | Weight | Use | Origin |
|---|---|---|---|---|---|---|
| `text-eyebrow` | 11px | normal | normal | 500 | Small-caps label above a heading | theme.css `.eyebrow` |
| `text-display` | 44–96px (clamp) | 0.98 | -0.03em | 500 | Hero/marketing display text | theme.css `.display` |
| `text-headline` | 32–56px (clamp) | 1.04 | -0.025em | 500 | Major section headline | theme.css `.headline` |
| `text-section-title` | 28–44px (clamp) | 1.08 | -0.02em | 500 | Section heading | theme.css `.section-title` |
| `text-lede` | 15–17px (clamp) | 1.55 | -0.005em | 400 | **The standard body-paragraph size, used app-wide** for any section/page-intro paragraph that sits directly under a heading and explains what that section is about (pair with `text-ink-3`) — home page section paragraphs, every page hero's subhead, auth card subheads, application-wizard step descriptions. NOT for card/list-item-level text (a member bio excerpt, an FAQ answer, article body prose, sidebar meta) — those stay at `text-sm`/`text-caption`, matching the design's own smaller sizing there. | theme.css `.lede` |
| `text-heading` | 32px | 1.1 | -0.02em | 500 | Page/card heading (e.g. `/login`'s "Get started with GrowXQ.") | This app — consolidated from `auth-title` and similar 28–32px headings |
| `text-article-title` | 22–32px (clamp) | 1.12 | -0.025em | 500 | Article detail page `<h1>` only — tops out at the same 32px as `text-heading` (reduced from the prototype's 24–38px on 2026-11-08: long titles were overpowering the page) | theme.css `.art-detail-title` (sizes diverge on purpose) |
| `text-title` | 18px | 1.25 | -0.012em | 500 | Card/item title | This app — consolidated from 17–19px card-title variants across the prototype |
| `text-dash-title` | 19.5px | 1.4 | -0.012em | 500 | Member dashboard section headings (ROI, Articles, Consultation requests, Your resources, New members) | `dashboard.html`'s `.db-section-head h2`. The prototype uses 600; the app's global h1/h2 rule keeps it at 500 |
| `text-stat` | 28px | normal | -0.02em | 500 | Stat numbers (e.g. "20+ Verified experts") | This app — from `auth-stats b` |
| `text-label` | 12px | normal | normal | 500 | Form field labels | This app — from `auth-field label` |
| `text-caption` | 13px | 1.4 | normal | 400 | Secondary/meta text (pair with `text-ink-3`) | This app — from `auth-foot`, card meta text |
| `text-mono-label` | 11px | normal | normal | 500 | Small-caps tag/label, pairs with `font-mono` | This app — from badges, `auth-logos` city names |
| `text-profile-label` | 11px | normal | normal | (set at call site, 700) | Member profile section heading ("Key Engagements"), pairs with `font-mono` — not uppercased, matching the prototype | styles.css `.mp-section-label` |
| `text-profile-body` | 15px | 1.7 | — | (400) | Member profile bio paragraph | styles.css `.mp-bio` |
| `text-profile-item` | 14.5px | 1.45 | — | (500/600 at call site) | Member profile item titles, stats row, tabs, contact values | styles.css `.mp-eng-title` / `.mp-work-title` / `.mp-stat` / `.mp-tab` |
| `text-profile-meta` | 11px | 1.45 | — | (400) | Member profile item meta (institution · year, company, dates) | styles.css `.mp-edu-meta` / `.mp-work-company` / `.mp-award-meta` |

**A note on the "This app" rows:** the prototype has organic size drift for similar elements —
card titles show up as 17px, 18px, *and* 19px in different places, page headings as 28px and 32px.
That's not a deliberate scale, just accumulated inconsistency across many separately-built pages.
Rather than reproduce every variant, these five tokens consolidate them into one number each. If a
future page's mockup uses a size that doesn't fit any existing token, that's a real signal to
either reuse the closest one or deliberately add a new one here — not to reach for `text-[17px]`.

**`text-lede` got the same treatment for the same reason.** The design source itself is
inconsistent about it: most section paragraphs computed to ~18.6px via a shared `.lede` class,
but the homepage hero used its own one-off `.hs-lede` at 16.5px, and a sweep of the actual app
found several section/step intros still hand-rolled at `text-sm` (14px) or `text-[15px]` instead
of using the token at all — the accumulated result read as noticeably smaller/tighter than the
design intends. Fixed by standardizing every genuine section-intro paragraph on `text-lede`,
including the hero, rather than reproducing the design's own split. Don't add a second "hero
lede" variant if a future mockup shows another slightly-different one-off size for this role —
consolidate into this token instead.

**The `profile-*` rows are a deliberate exception to that consolidation.** The member profile
page was first built with the generic tokens (`text-title` 18px section headings, `text-sm`
bios), which made it read visibly differently from `member-profile.html`, whose `.mp-*` scale is
internally consistent (not drift) — small 11px section labels, 14.5px item titles,
15.5px bio. Those sizes now have their own named tokens, scoped to the profile page and its
`components/members/` pieces. Weights are left out of these tokens on purpose because the
prototype pairs the same size with different weights.

Still-fine to use freely: Tailwind's default scale (`text-sm`, `text-xs`, etc.) for genuine
one-offs that aren't part of any recurring pattern — the semantic names above are for anything
that repeats or represents a heading/label *role*, not a ban on every non-token size.

**Body text was reduced on 2026-10-31** (`text-lede` 17–20px → 15–17px, article prose 16px →
15.5px, profile bio 15.5px → 15px) because paragraphs read too large next to the titles. Title
sizes were left unchanged; keep this ratio when adding new tokens.

## Radii

`rounded-input` (10px) and `rounded-card` (20px) are custom tokens — everything else maps onto
Tailwind's own default scale, which already lines up with the design's values: `rounded-xl` = 12px
(small cards), `rounded-2xl` = 16px (tables), `rounded-3xl` = 24px (large feature cards),
`rounded-full` (avatars, tabs, chips).

**Every `Button` uses `rounded-input` (10px), app-wide, no per-page exceptions.** This also
happens to match what `design/static_html` itself uses for the vast majority of its buttons
(its generic `.btn`/`.btn-lg` classes) — only two specific spots there (the inline "Request
Consultation" chip, filter/tag chips) are true pills, and that's not worth a second Button
shape for. (A `rounded-full` app-wide version of this was tried first and reverted — 10px was
judged to read cleaner for this audience than a full pill everywhere.) Don't give an
individual Button instance a one-off radius override to match some specific page's mockup —
this was a deliberate, already-settled app-wide call, not a per-page styling decision.

## Components

`apps/frontend/components/ui/` — shared primitives built on the tokens above. **Check here
before writing new markup for a button, card, badge, or labeled form field** — these were
extracted specifically because the same inline Tailwind classes had already been copy-pasted
across several pages (button styling alone was duplicated near-verbatim in the nav, the login
form, and the application wizard before this existed).

| Component | Use for | Notes |
|---|---|---|
| `Button` | Any clickable action | `variant`: `primary` (bg-ink, default), `secondary` (outline), `ghost` — matches the color-combination rules above exactly. `secondary-dark`/`ghost-dark` are the dark-surface counterparts of `secondary`/`ghost` (white/NN opacity instead of the `ink` family) for use on `bg-ink` sections or cards — e.g. the homepage hero's secondary CTA, the dual-CTA dark card. `accent` (`bg-accent`/`border-accent`) is a verified one-off for the homepage hero's *primary* CTA specifically — confirmed against the actual rendered design mockup, not the general primary-button rule below, which still applies everywhere else. `size`: `md` (48px, default) / `sm` (44px, nav contexts). Pass `href` to render as a `next/link` styled identically to a `<button>` — use this instead of hand-styling a `<Link>`. |
| `Input` | A single labeled text/email/password field | Wraps a native `<input>`; `label` and optional `labelRight` (e.g. a "Forgot?" link) are required props. `highlight` gives the one field a step is about a green border + `--neon` glow and a stronger label while it's empty (e.g. the LinkedIn profile URL); it settles to the normal look once filled. |
| `Select` | A labeled `<select>` | Same label pattern as `Input`; pass `<option>`s as children. |
| `Textarea` | A labeled multi-line field | Same label pattern, plus an optional `hint` line below it. |
| `Card` | A bordered surface/panel | `rounded-card border border-line bg-bg-card`; `padding="lg"` (default, collapses on mobile — also the homepage testimonial cards' size, measured at design's own 36px, close enough to `lg`'s 40px to reuse rather than add a 5th variant), `"md"`, `"xl"` (56px — design's `.dual-card`, a genuinely bigger card like the homepage's two-way-in split cards), or `"sm"` (20px — design's `.mp-sidebar-card`, for cards in a narrow ~288px column such as the member profile sidebar, where `lg`'s 40px leaves too little content width). `"none"` (no padding — for a divided list whose rows run edge to edge and pad themselves, e.g. the admin taxonomy tree). Real variants, not one-off className padding overrides, which fight the existing padding utility at unpredictable specificity. |
| `SegmentedTabs` | Two or three top-level views of one page (Events / Courses & certificates) | `components/ui/SegmentedTabs.tsx` — pills in a `bg-bg-alt` track, active pill `bg-ink text-bg` with an accent icon; full width on phones (`shortLabel` swaps in a shorter phone label in CSS), content-width from `sm`. Use it where an underline tab row would be missed; keep underline tabs for in-page section switches (profile tabs). |
| `Switch` | An on/off setting that applies at once, with no Save button (availability, hiding contact details) | `components/ui/Switch.tsx` — `checked`, `onChange(next)`, `label` (the accessible name; render the visible label beside it), `disabled` while saving. 44×24 accent track inside a 44px hit area. Update optimistically and revert on error, as `AvailabilityControl` and `ContactHideControl` do. Don't hand-roll a `role="switch"` button. |
| `Badge` | A pill/chip/tag | `variant`: `neutral` (bg-bg-alt), `emphasis` (bg-ink), `brand` (accent-tinted) — the same three chip treatments documented above — plus `success` (`ok`-tinted), `danger` (`error`-tinted), `warning` (`warn-soft`/`warn` tokens, same pair as the pending-verification chip), `info` (sky-50/sky-700) for status-style indicators (e.g. an application's `approved`/`rejected`/`draft`/`submitted` state) that need a distinct hue per state rather than one flat neutral chip. `surface` (white bg-bg-card + hairline shadow) is for chips sitting on a tinted background — e.g. the accent-tinted first row in `EventRow` — where `neutral`/`brand` fills disappear. |
| `FilterPopover` | Multi/single-select filter control with optional in-list search (directory filters) | `components/ui/FilterPopover.tsx` — native `<select>` (see `Select`) can't do multi-select or in-list search |
| `Combobox` | Single-select field over a long list, with search (the application's service preferences) | `components/ui/Combobox.tsx` — each option is two lines: a muted `context` path (e.g. `Tax › Direct Tax`) above the `label`, so long hierarchies stay readable at 375px instead of truncating one long line. Search matches word starts across both lines (`m&a tax` finds `M&A / Transaction Tax`, not `…Management Tax`). Same label/error look as `Select`; `clearable` adds a ✕ for optional fields; `disabled` greys the trigger out for a dependent field (the application's City list before a state is chosen). Also used for the application's Country → State → City cascade (2026-11-14). Use `Select` for short lists. |
| `WarningNote` | Non-blocking "double-check this" message under a field (overlapping work-history dates) | `components/ui/WarningNote.tsx` — amber `warn`/`warn-soft`/`warn-line` box with a ⚠️, so it reads as a heads-up rather than a red validation error. |
| `Eyebrow` | Small-caps label above a section heading | `components/ui/Eyebrow.tsx` — renders the 22×2px accent dash before the label that `design/static_html`'s `.eyebrow::before` has on every section eyebrow (previously missing app-wide — plain text was used instead). `dark` prop dims the label text to `white/55` for dark-surface sections (e.g. Firms Band) — the dash itself always stays accent-colored either way, matching the source. |
| `Modal` | Centered dialog overlay (e.g. the member self-edit forms) | `components/ui/Modal.tsx` — closes on Escape/backdrop click, locks body scroll while open |
| `Sidebar` | The app-wide left nav (desktop, ≥1024px) | `components/layout/Sidebar.tsx` — `bg-ink`, collapsed to a 56px icon rail by default, hover-expands to 248px as a floating overlay (`box-shadow`, doesn't push page content — matches `design/static_html`'s `.d1-sidebar`/`.d1-shell.revealed`, reimplemented as pure CSS `group`/`group-hover:` instead of the source's JS listener). `AppShell`'s content offset (`pl-14`) matches the *collapsed* width, not the hover-expanded one. `SidebarNav`/`SidebarFooter` take a `variant: 'rail' \| 'full'` prop — `'full'` (always-expanded, no hover) is what `MobileDrawer` reuses below 1024px. |
| `PageContainer` | Page content width — wraps every section's inner content | `components/layout/PageContainer.tsx` — `mx-auto max-w-[1760px] px-8 max-[720px]:px-5` on app pages (widened from the prototype's 1520px `.container-wide` on 2026-11-30 so wide monitors aren't left with empty margins); homepage sections pass `width="home"` to keep 1520px, matching the hero and firms band. **Main + right sidebar layouts all match:** a 320px sidebar with a 32px gap on desktop (Members directory, Events, Tools, article page, member profile incl. its signed-out view, Dashboard). They split into two columns at 1024px, except the Dashboard at 1280px, where its panels reorder into one list below that. Phone spacing is per page. **The single source of truth for content width** — every page had drifted to a different hand-rolled `max-w-[Npx]` (1150/1200/1360/1520) before this existed, which is what made the article detail page visibly narrower than the rest of the site. Always use this instead of writing `mx-auto max-w-[...] px-...` again; pass extra layout classes (`grid`, `gap-*`, etc.) via `className`. Deliberately narrow single-column reading content (the guest article excerpt preview, the post-application confirmation screen) is a different, intentional design decision, not this component. |

**Shared class/utility modules** (not components, but the same "one place" rule):

| Module | Use for |
|---|---|
| `components/ui/field-styles.ts` | `FIELD_FOCUS` / `FIELD_FOCUS_ERROR` / `FIELD_FOCUS_WITHIN` — the focus ring `Input`/`Select`/`Textarea` use, for the few native controls that can't be one of those (split month/year selects, a country-code select fused to a phone input, a bare search input). Never hand-roll a focus style. |
| `lib/articles/prose.ts` | Typography for sanitized article HTML: `ARTICLE_PROSE` (published page + full-page preview), `AI_DRAFT_PROSE`, `AI_GENERATION_PROSE`, `EDITOR_PROSE` (Tiptap). Every article renderer uses one of these, so the page and its previews can't drift. Tailwind scans this file — keep class names complete literals, never built dynamically. |
| `lib/images.ts` | `mustHotlink(src)`. **Every `next/image` whose `src` comes from data** (member photos — OAuth avatars, seed URLs — article covers, resource images) **must pass `unoptimized={mustHotlink(src)}`**: next/image only proxies hosts in `next.config.js` `images.remotePatterns` (Supabase Storage public objects, the testimonial placeholders) and throws at render time for any other host. Unsplash is deliberately hotlinked (its API guidelines require it). |
| `lib/errors/api-error-message.ts` | `apiErrorMessage(err, fallback, byCode)` — the user-facing message for a failed API call. **UI branches on `error.code`** (stable, `docs/rest-api.md` "Errors"), never on status or message text: per-call `byCode` copy first, then shared copy for session/suspension/deactivation/rate-limit codes, then the backend's own 4xx message; a 5xx always shows `fallback` (5xx messages are generic by contract). |

**Content-Security-Policy:** `apps/frontend/middleware.ts` sets a per-request **nonce-based CSP**
(`script-src 'self' 'nonce-…' 'strict-dynamic'`, plus `connect-src` pinned to the API and Supabase
origins, `frame-src` to `youtube-nocookie.com`, `font-src 'self' data:`, `form-action` to self +
Supabase; `img-src` allows any `https:`). Inline `<script>`s must carry the nonce (read from the
`x-nonce` header, as `app/layout.tsx` does). **Adding any third-party host the browser talks to** —
a script, analytics, an embed/iframe, a font provider, a fetch/WebSocket target — **requires
updating the matching directive in `middleware.ts`** in the same change, or it's silently blocked.

**The rule, same as for tokens:** if a page needs a button/card/badge/field, use these — don't
write the Tailwind classes inline again. If the shape you need doesn't fit any variant here,
that's a signal to add a variant to the component (and this table), not to reach for one-off
classes.

Exception: `components/auth/SsoButton.tsx` keeps its own hand-rolled markup rather than composing
`Button` — its border/background/hover treatment doesn't match any of the three variants above,
and forcing it into `secondary` would have changed its actual rendered appearance. If a real
"outline with a bg-bg-alt hover" variant shows up in more than this one place, add it as a fourth
`Button` variant instead of leaving a second one-off.

Not every existing page has been migrated to these yet — they were extracted from (and
retrofitted into) the pages that already existed when this was written. Treat migrating a
still-inline pattern to `components/ui/` as part of the normal cost of touching that page, not
a separate cleanup task to schedule later.

## Page heroes

Every page with a dark hero uses `components/layout/PageHero.tsx`: the browse pages (Articles,
Events, Members, Perks, Learnings), the dashboards, Consultations and every admin page: dark band, eyebrow, `font-brand text-headline` title, `text-lede`
paragraph, an optional search slot capped at `max-w-2xl`, an optional `action` (a button
right of the title on desktop, below it on phones), an optional `back` link (`HeroBackLink`) above
the eyebrow on detail pages, and `children` for an extra row under the text. The description is
optional. The Membership page keeps its own marketing hero with the pricing panel. Search bars use the exported
`HERO_SEARCH_CLASS` / `HERO_SEARCH_INPUT_CLASS` / `HERO_SEARCH_BUTTON_CLASS` (white pill, 56px min
height). Every browse hero's search slot is `components/search/HeroKeywordSearch.tsx` (2026-12-08):
a plain keyword filter for the list below, run only on Enter / Find (never per keystroke), the page
deciding what a search does (`onSearch`: a `?q=` URL change, or local state when the whole list is
loaded). With `aiScope` it adds a "Not sure what to search for? … Try GrowXQ AI Search →" line (44px tap target via a `::before` layer; it eats into the hero's bottom padding so the hero grows only ~26px) that opens
the AI search modal scoped to that section with the typed text: Library, Events and Members have it;
Technology and Tools don't until AI search covers them. Don't put AI search directly in a hero box. Heroes carry no art on the right — it was removed site-wide on 2026-12-02 so every page looks the same; don't add it back per page. Don't hand-roll
a new hero; extend `PageHero` instead.

**One height for browse heroes, from content, not padding.** From 640px up the browse heroes
(Library, Events, Members, Technology, Tools) are the same height because their content lines up:
the title area (`lg:max-w-6xl`) lets every title stay on one line, and the lede is capped at `38em`
so every lede wraps to exactly two lines. Keep a new hero's title short enough for one line and its
lede long enough for two (one line leaves its band shorter, three lines taller), and re-measure the
band heights when you change either width. Phones keep the natural height.

## Phone-width patterns

The rules for when to use these live in `apps/frontend/CLAUDE.md` → "Mobile-first rules". This is
the catalogue of the shared pieces (all hidden or reset from `sm` up unless noted):

| Pattern | Use | Where |
|---|---|---|
| Swipe row | A list of cards → horizontal snap row, next card peeking in | `components/ui/SwipeRow.tsx` (children get `snap-start min-w-0`; desktop grid via `className`, or `scroll="always"` + `itemWidth="card"` to stay a horizontal row on every width, with optional arrow buttons paging it via `scrollRef` — profile testimonials) — Testimonials, `UpcomingEvents`, `DualCta`, learning paths, perk toolkits, template kits |
| Phone filters | Many filter dropdowns → one sticky "Filters" bar + bottom sheet + chips | `components/ui/MobileFilterBar.tsx` + `components/ui/FilterSheet.tsx` (+ `lib/hooks/useLiveCount.ts` for "Show N …") — articles, events, members, learnings. `MobileFilterBar` must be a direct child of the page/list container, or it only sticks inside its wrapper |
| Sticky under the top bar | Anything pinned below the 62px mobile top bar | `STICKY_UNDER_MOBILE_BAR` in `lib/ui/mobile.ts` — never repeat `top-[61px]` |
| Shorter copy | Text that would truncate on a phone (search placeholders) | `lib/hooks/usePhoneText.ts` — every browse hero (via `HeroKeywordSearch`) |
| Inline "View all" | A section's full-width secondary button → text link on the heading row | `components/home/MobileViewAll.tsx` |
| Compact row | Big cards → scannable rows | `components/ui/CompactRow.tsx` + `CompactRowList` (leading visual, eyebrow, title, meta, chevron) — Learnings videos and Perks; `ArticleListRow` (home + /articles); `MemberCard` / `EventRow` phone layouts |
| Growing batches | Long client-side lists revealed by "Show more" in growing steps (10 → 35 → 85 → 185 → 385 → all) | `lib/ui/batches.ts` (`growingBatchTarget`) — event months, the Tools catalogue (opens at 35, desktop dense list `PerkListRow`) |
| Chip picker | Single-choice category / topic pills, sideways-scrolling, 44px tap height on phones (36px from `sm`) | `components/ui/ChipGroup.tsx` — Perks and Learnings |
| Phone field size | Every text field ≥ 16px on phones so iOS never zooms on focus | One global rule in `app/globals.css` — don't add per-input size classes for this |
| Bottom sheet | Short focused task on phones | `components/ui/BottomSheet.tsx` |
| Full-bleed panel | Rounded inset panels drop their inset | `-mx-5 sm:mx-0 sm:rounded-3xl` |

Notes: directory entries (`MemberCard`) become a scannable row on phones — photo (tier badge pinned to
its bottom edge), name + verified, primary service in accent, firm · location, then rate and
experience (rate never truncates), with a chevron; no bio or action button in the row, because the
profile carries both plus a sticky Request Consultation bar. On the member profile, phones get
sticky short-label tabs and a frameless tab panel, and visitors below 1024px don't see the sidebar
fee card (the sticky bar carries fee + Request; the availability note moves into the header).
Secondary intro paragraphs on list sections are `hidden sm:block`.

## Side drawer

`components/ui/SideDrawer.tsx` — a right-hand detail panel (native `<dialog>`, 520px wide, full
width on phones, dimmed/blurred backdrop, pinned footer). Use it for "open an item's details
without leaving the list" (perks: `components/resources/PerkDrawer.tsx`). Centred `Modal` /
`ResourceDialog` remain for short tasks and comparisons.

## Bottom sheet & phone filters

`components/ui/BottomSheet.tsx` — the phone counterpart to `SideDrawer`: a panel that slides up from
the bottom (native `<dialog>`, rounded top, max 88% of the screen, title + close button header,
pinned footer that respects the iPhone home-indicator inset). `centeredFrom="sm"` keeps it a sheet
on phones and makes it a centred dialog from 640px, for a list that larger screens open too (the
home page's "All 16 countries" / "All 161 services").

`components/ui/FilterSheet.tsx` builds the shopping-site filter pattern on it: `FilterSheet` (the
sheet plus "Clear all" and a live "Show N {noun}" button), `FilterSheetSection` (collapsible, with a
selected-count badge), `FilterSheetOptions` (checkboxes, or radios with `single`) and
`FilterSheetSearch` (search box for long lists). The parent keeps a draft and commits it on apply.
On the page it is opened from `MobileFilterBar` (a sticky "Filters" bar with the result count,
then removable chips); the live count comes from `useLiveCount`. Desktop keeps `FilterPopover`
dropdowns.
Used by the articles list (`ArticleFiltersSheet`), the events list (`EventFiltersSheet`, also on
the admin events list, without the live count) and the member directory (`MemberFiltersSheet`,
which writes the URL like the desktop dropdowns).

## Member profile — live edits & verification (2026-11-15)

Profile edits go live at once; entries are then verified by the GrowXQ team. The shared pieces:

- `VerificationBadge` (`components/members/VerificationBadge.tsx`) — a green "Verified" pill, or an
  amber **"Pending Verification"** pill whose tooltip (hover, focus or tap) explains the entry is
  live but not yet checked and that proof may be requested. One per entry; the contact block has a
  single badge in its section header. Never invent a per-page variant.
- `ProfileSectionHeader` — owner-only **+ New** (list sections) and **Edit** (sections edited as a
  whole: bio, contact, key clients); `EntryEditButton` is the small per-entry **Edit** link.
- `HighlightedEntry` — the year-in-accent entry used by Education and Awards (`actions` and
  `footer` slots carry the badge, Edit/reorder buttons and any admin notice).
- `AddProofPrompt` — owner-only line under a pending entry ("Add proof to get verified faster" /
  "Proof added — waiting for the GrowXQ team"). There is no admin-to-member messaging.
- `SectionEditModal` — one editor: a whole section for `headline_bio` / `contact` / `key_clients`,
  or **one entry** (`itemId`, `'new'` to add) for every other list section. Every field has a
  sample answer (`placeholder`) and, where useful, a `hint`; proof is optional per entry
  (`ProofAttachments`).
- Key-client fallback initials use the single `bg-accent` colour, not a per-client palette.

## Changing something

- **A color, anywhere it's used** → edit the CSS variable in `apps/frontend/app/globals.css`.
- **A type size/weight/spacing, anywhere it's used** → edit the entry in `tailwind.config.ts`'s
  `fontSize`.
- **A button/card/badge/field style, anywhere it's used** → edit the component in
  `apps/frontend/components/ui/`, not the individual page.
- **Adding a genuinely new, recurring size or color** → add it to the relevant table above *and*
  to the config/CSS file in the same change, so this doc never drifts from what the code actually
  has.

### Editorial brand refresh — October 2026

The selected logo direction is reflected in black ink (`ink`: #0B0B0C — was forest green #15392F until 2026-10-27, changed at the user's request; `nav-green` and the profile/PDF header band are the same black), a plain white page (`bg`: #FFFFFF — warm ivory #FAF8EF until 2026-10-29, switched to white at the user's request to match `design/static_html/assets/theme.css`; cards stay white too and separate from the page by their `line` border, as in the prototype), white cards (`bg-card`: #FFFFFF), and warm stone (`bg-alt`: #EFEEE7). The current values in `apps/frontend/app/globals.css` supersede the legacy palette table above. Secondary ink is #2E3033, muted ink #62695F, decorative ink #899085, borders #E0E1D7 / #CBD0C2. **There is exactly one green: the logo green #00A682 (`--accent`), set 2026-10-29 at the user's request** — it replaced the old forest accents #315F48 / #52765D, the verified green #31704D, the separate `--highlight` token and stray hardcoded greens (#16A34A availability dots, mint badges/glows). `accent-2` (hover), `neon` (pale fill), `ok` and `cta` are all derived from `--accent` via `color-mix`/aliases, so changing `--accent` recolors everything. Heading highlight words use `text-accent`. Never hardcode a green hex or rgba — use the token, including in inline `style` (`color-mix(in oklab, var(--accent) N%, transparent)` for tints); the profile PDF mirrors `--accent` by value in `MemberProfilePdf.tsx`. Error red stays unchanged.

H1 and H2 use locally hosted Cormorant Garamond, a high-contrast serif approximation of the generated concept lettering, at their existing sizes, with a consistent medium weight matching the option 02 reference more closely. The generated image does not specify an exact font file. Body copy, navigation, forms, small card headings, and tables retain Geist. **Exception — article titles are always Geist** (`font-sans` on the article page's `h1`, the signed-out teaser in `ArticlePreview.tsx` and the write-flow `ArticleLivePreview.tsx`), so an article's title looks the same on cards, lists and its own page; the serif is reserved for page/section marketing headlines. Any new `h1`/`h2` holding user-authored content (a title, a name) should add `font-sans` the same way. The font and SIL Open Font License are in `public/fonts/brand/`; no font-provider request is needed at runtime. Dark surfaces use the same brand green as light ones. PDF profile names use a static Cormorant Garamond instance and the PDF palette mirrors the website. Layout, content, animations, auth, forms, filters, and API contracts are unchanged by this refresh.

### Membership and consultation reference updates

The November portal references supply content and interaction guidance; production keeps
GrowXQ's tokens, Geist body type, Cormorant marketing headings, shared cards and controls.
`lib/members/tiers.ts` supplies the Membership tier cards and directory sidebar explanation.
Tier ranges follow approval rules: 5–12 years is Budding, more than 12 is Seasoned.
The homepage's How to join section presents Apply, Verify, Approve and Go live.

Consultation summaries retain four visible counters even with no requests. Since 2026-11-30 the
`/consultations` page is an inbox (`components/consultations/ConsultationInbox.tsx`):
- **Stat strip** (`ConsultationStats`): one divided panel, neutral numbers, a status dot on each
  label and a quiet supporting figure (reply rate, needs reply, average rating, decline share)
  from `lib/consultations/summary.ts`. Each cell is the status filter (`aria-pressed`), so there
  are no separate filter pills. A thin split bar sits underneath. Two columns below `lg`.
- **Status colours** live in `lib/consultations/status.ts`: pending `warn`, completed `ok`,
  declined `ink-4`. Shown as a dot plus a neutral label, never as a filled coloured chip.
- **Rows** (`ConsultationRow`): compact, expandable list rows sorted pending-first. On phones the
  list goes full-bleed with no frame, and the status moves under the name.

The member dashboard uses actual received/sent requests in Inbox/Outbox, resource links to
Learnings, Templates and Perks, and profile-based event preferences (country, taxonomy category,
city). Overrides are saved per user in this browser and Reset to profile restores the defaults.
Event selection considers every upcoming API page, prioritizes exact matches and explicitly
labels related matches. Failed feeds remain distinct from empty results. ROI figures are
lifetime activity, labeled accordingly; simulated reach, goals and peer totals are not shown.
Peer matching and article popularity remain coming soon until their services are available.

### Dashboard member sections

`components/dashboard/MemberSection.tsx` renders the New members and Members you can connect
with sections: compact centered circular photos, names, muted roles and join/location metadata.
Each member is one clickable profile link with a small text action; no repeated icon buttons.
The bordered section and serif heading match the other dashboard panels. Uses a two-column mobile grid (one on very narrow screens),
four columns on desktop, and existing theme tokens. Join badges use API membership start dates.

### Perks & Learnings pages

The teammate's standalone HTML references were reviewed for structure and interactions, then
removed after implementation at the user's request. Durable equivalents are in
`components/resources/` and the `/perks`, `/learnings`, `/admin/resources` routes.

- `ResourceHero`: current black hero, editorial serif heading with the single accent green,
  white search field, existing Geist body and shared PageContainer width.
- Perks: starter-stack logo groups, category chips, featured-first image cards, product-detail
  dialog, and up-to-three-tool comparison table. Coming-soon state uses actual API status.
- Learnings: featured thumbnail story, library overview (real counts), layered-thumbnail learning
  paths, profession/topic/level/duration filters, and video cards. Player includes the ordered
  queue and previous/next controls. Locked videos render a sign-in or membership call to action
  and never mount an iframe/video element. YouTube embeds use youtube-nocookie.com.
- `ResourceDialog`: native HTML dialog for focus trapping, Escape, backdrop dismissal and focus
  restoration, with a scrollable body and sticky title/close row. Uses existing radii and borders;
  no custom palette or typography. Resource images fall back to a themed placeholder on failure.
- Admin: existing dark admin hero and shared form controls; separate client/member offer fieldsets,
  explicit video access options, ordered collection items with labelled move/remove controls,
  inactive drafts, deletion confirmation and inline API errors.

At 375px, stack/path groups scroll horizontally, resource cards are one column, and forms stack.
Desktop uses three library columns and up to five compact collection cards. Empty-search reset,
loading skeletons and the shared PageError boundary are provided. Browser QA covered 375px and
desktop, comparison, detail dialogs, video queue, guest/client/member gating, admin create/edit,
validation, and collection reorder. No backend contract changes in this frontend session.

Prototype-only claimed counts, saves, learning logs, notes, completion progress, and suggestion
forms were omitted because the API has no corresponding persistence contract. No simulated
success messages or invented activity numbers are shown.
