# GrowXQ — Database ERD

Derived per-feature from `design/static_html/`, per `CLAUDE.md`'s "fixed contract, derived once"
convention — not a speculative upfront spec. Grows as each feature's backend session lands.

## Identity & Auth

See `supabase/migrations/0001_extensions.sql`–`0004_tables.sql` and [`docs/auth.md`](auth.md) — `profiles`
table, `role` enum (`client`/`member`/`admin`), Supabase Auth integration.

`handle_new_user()` (`0003_functions.sql`) is an `after insert on auth.users` trigger — every
signup, whichever role it eventually becomes, gets a matching `profiles` row in the same
transaction as the `auth.users` insert. It reads both our own `signUp()` metadata keys
(`first_name`/`last_name`) and the OIDC standard claim names LinkedIn's/Google's integration
actually populate (`given_name`/`family_name`), so every signup path populates real names instead
of silently leaving OAuth signups blank. It fills:

- `role`, `status` — left at their column defaults (`'client'`, `'active'`). Every signup starts
  as `client` regardless of path; `role` only ever becomes `'member'` via a separately, manually
  approved `membership_applications` row (see below) — never self-service, never set here.
- `email`, `first_name`, `last_name` — from Supabase Auth's own signup metadata, as above.
- `auth_provider` — read from Supabase's `raw_app_meta_data->>'provider'`, matched against the
  known enum values via a `case` (not a raw `::auth_provider` cast) so an unrecognized value from
  Supabase can never raise an invalid-enum exception and roll back the signup — falls back to
  `'email'`.
- `last_login_at` — set to signup time. There's no separate login-event tracking built yet, so
  this is the first truthful value for it.
- `consent` — a hardcoded `{"termsVersion": "1.0", "privacyVersion": "1.0", "acceptedAt": ...}`
  snapshot, same pattern as `membership_applications.terms_version_agreed`/
  `privacy_version_agreed` — there's no real consent-versioning system yet, so `"1.0"`/`"1.0"` is
  the confirmed current value, not a placeholder. Revisit this function the day those documents
  change or a real versioning scheme is built.

Since 2026-10-30 it runs with `search_path = ''` (every name schema-qualified) and **raises**
instead of skipping: an auth user with no/blank email (`not_null_violation` — only phone or
anonymous sign-in could produce one, neither enabled) or an email already on another profile
(`unique_violation` on `profiles_email_key`; GoTrue normally links same-email identities to the
existing user, so this only happens if that linking was skipped). The raise aborts the GoTrue signup
("Database error saving new user"); the message shows in the Auth logs.

### Conventions (2026-10-30 audit follow-ups — `0004_tables.sql`)

- **RLS:** every policy comparing against the caller is scoped `to authenticated` and wraps
  `(select auth.uid())`, so Postgres evaluates it once per statement (an initPlan) rather than per
  row. RLS stays defense-in-depth — the API uses the service role.
- **CHECK constraints added:** `ai_draft_generations.status in ('success','failed')`,
  `articles.creation_mode in ('manual','ai')`, `membership_applications.list_price_cents >= 0` and
  `discount_amount_cents >= 0`, `member_profiles.rate_currency ~ '^[A-Z]{3}$'` (ISO 4217).
- **`updated_at` triggers** (`set_updated_at()`) now also on `categories` and `services`.
- **Indexes added:** `member_profile_edits_pending_idx (member_id, section) where status =
  'pending'` (superseding older pending edits on submit); `member_profiles_text_trgm_idx` (one GIN
  trigram index over `headline, firm_name, bio, city, state, country` — the directory's free-text
  `ILIKE '%…%'`, read as one BitmapOr); `profiles_full_name_trgm_idx` (GIN trigram on the
  expression `lower(coalesce(first_name,'') || ' ' || coalesce(last_name,''))` — must stay
  character-for-character identical to `member_directory_ids()`' name match or it isn't used).
  Every FK column the API filters or joins on has its own index (e.g. `*_reviewed_by_idx`,
  `consultation_requests_service_id_idx`, `consultation_messages_request_id_idx (request_id,
  created_at)`, `articles_ai_generation_id_idx`).
- **Indexes dropped:** `perks_active_category_idx` (the API reads the whole tens-of-rows table and
  filters in code) and `learnings_search_idx` (no query reads `learnings.search_tsv` yet — the
  column is kept for the planned library search; add the GIN index with it).
- **Storage:** the public `resource-assets` bucket no longer allows `image/svg+xml` (an SVG can
  carry script). The one existing SVG (`perks/logos/cleartax.svg`, from `0005`) predates this.

## Membership applications (`supabase/migrations/0001_extensions.sql`–`0004_tables.sql`)

**Source:** `design/static_html/apply.html` and `onboarding_form.html` (two UI iterations of the
identical 5-step wizard — LinkedIn Import → Identity → Background → Services & Rates → Review &
Submit — same fields in both, so they don't fork this schema) plus `review.html` (post-submit
status page, no additional data).

**Flow (updated — see `docs/superpowers/specs/2026-08-23-member-application-form-design.md` for
the full design):** a signed-in `client`'s application starts as a `draft` row the moment they
save their first field, mutated in place across `POST /v1/applications/me` calls as they move
through the wizard (real save-and-resume, not frontend-only state), then transitions to
`submitted` once the merged row is complete. An admin can change it to `sent_back` with a
required comment, reopening the same application for edits until it is submitted again.
Approving an application (`PATCH /v1/admin/applications/:id`) is the only path that creates a
`member_profiles` row and flips `profiles.role` to `member`.

### `membership_applications`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `applicant_id` | uuid FK → `profiles.id` | |
| `status` | enum `draft`\|`submitted`\|`under_review`\|`approved`\|`rejected`\|`sent_back` | default `draft` |
| `current_step` | smallint, default `1` | which wizard step to resume on; used while the application is editable (`draft` or `sent_back`) |
| `photo_path` | text, nullable | Storage path within the `application-assets` bucket. That bucket is **public**, so this resolves to a plain, permanent URL at read time (`ApplicationsRepository.getPublicUrl()`) — never a signed URL. |
| `first_name`, `last_name` | text, nullable | nullable so a draft can be incomplete; required by the time `status` becomes `submitted` (enforced in `ApplicationsService`, not the DB) |
| `contact_email` | citext, nullable | deliberately separate from `profiles.email`; kept on file only — never emailed (2026-11-08) |
| `work_email` | citext, nullable | **Added 2026-11-08.** Required to submit; copied to `member_profiles.work_email` on approval. The **only** address GrowXQ sends email to (no fallback to `contact_email` or `profiles.email`) |
| `phone_country_code`, `phone` | text | optional, always |
| `region` | enum (7 values: `asia_pacific`…`africa`), nullable | **not client-settable** (2026-09-26) — derived server-side from `country` via a fixed map of every country (`apps/backend/src/applications/constants/country-region.ts`), re-derived on every save from the row's resulting `country` (2026-11-14; previously only when the write touched `country`, which left pre-fix rows with an unmapped country stuck at `null`); required at submit except when `country = 'Other'`, which has no defensible region and stays `null` |
| `country` | text, nullable | free text in the design (fixed option list + "Other"), not its own lookup table yet; required at submit |
| `state`, `city` | text | optional, always |
| `linkedin_url` | text, nullable | required at submit |
| `bio` | varchar(2000), nullable | raised from varchar(500) 2026-09-26 — the old limit silently truncated a normal-length bio mid-sentence; required at submit |
| `years_of_experience` | smallint, check 0–60, nullable | required at submit |
| `work_experiences` | jsonb, check `jsonb_typeof(...) = 'array'`, default `[]` | see below — not a child table; non-empty required at submit |
| `educations` | jsonb, check `jsonb_typeof(...) = 'array'`, default `[]` | see below; non-empty required at submit |
| `peer_references` | jsonb, check `jsonb_typeof(...) = 'array'`, default `[]` | added 2026-08-31 per client feedback; see below — exactly 2 (not just non-empty) required at submit |
| `documents` | jsonb, check `jsonb_typeof(...) = 'array'`, default `[]` | array of `{id, filename, path, mimeType, sizeBytes, uploadedAt}` — `path` is within the **private** `application-documents` bucket (`<applicantId>/<id>.<ext>`), read back only as a short-lived signed URL; only the profile photo has upload UI in this iteration |
| `service_preferences` | jsonb, check `jsonb_typeof(...) = 'array'`, default `[]` | see below — not a join table; non-empty required at submit |
| `rate_min_cents`, `rate_max_cents` | int, nullable, check `max > min` (only enforced once both are non-null) | USD/hr; required at submit |
| `selected_tier` | enum `budding_entrepreneur`\|`seasoned_professional`, nullable | computed and stamped only at the submit transition — admin can override, but that override applies to the eventual `member_profiles` row, not this record |
| `billing_period` | enum `monthly`\|`annual`, nullable | required at submit; `annual` ($228) or `monthly` ($24; $588/$69 until 2026-12-09). Monthly was removed 2026-08-31 and brought back 2026-12-02 — the enum always kept the value, so no migration was needed |
| `list_price_cents` | int, nullable, check `>= 0` | stamped at the submit transition |
| `coupon_code` | text, nullable | free text; validity checked in application code, no `coupons` table (deliberate — see below) |
| `discount_amount_cents` | int, default 0, check `>= 0` | |
| `amount_due_cents` | int, nullable, check `>= 0` | stamped at the submit transition |
| `payment_status` | enum `pending`\|`waived`\|`paid`, nullable | stamped at the submit transition; only `waived` is reachable without a real payment gateway |
| `linkedin_import_consent` | text, nullable | the active consent_policies version_id when ticked (optional, not required at submit) — see "Consent Policies" below |
| `terms_version_agreed`, `privacy_version_agreed`, `background_check_consent` | text, nullable | the active consent_policies version_id when ticked; required at submit — see "Consent Policies" below |
| `reviewed_by` | uuid FK → `profiles.id`, nullable | written by `PATCH /v1/admin/applications/:id` |
| `reviewed_at`, `rejection_reason` | nullable | ditto |
| `send_back_comments` | text, nullable | Required for `sent_back`. Retains the latest request for existing callers. |
| `review_comments` | jsonb array, default `[]` | History of `{comment, status, requestedAt, resolvedAt}` entries. A status update to `sent_back` appends an `open` entry. Resubmission marks open entries `resolved` and records their resolution time. Backfilled entries use `null` for unknown timestamps. |
| `created_at`, `updated_at` | timestamptz | |

**`draft` is the one deliberate exception to the immutable-snapshot design below** — everything
said about `work_experiences`/`educations`/`service_preferences` being "written once, read as a
whole, never edited per-entry" describes the row from `submitted` onward. A `draft` row is
genuinely mutated in place, in full, across multiple calls; completeness for the `submitted`
transition is asserted in `ApplicationsService.assertComplete()`, not by any DB constraint — same
"cross-field rules live in the service" convention this schema already used for
`rate_max_cents > rate_min_cents`.

**`work_experiences` / `educations` — JSONB arrays, not child tables.** Initial design used two
normalized child tables (`application_work_experiences`, `application_educations`); reconsidered
after a fair challenge to that choice. This data is an immutable snapshot — written once at
submit, read as a whole for review, never queried or edited per-entry — so none of the reasons
that will justify normalizing the *member*-side equivalents (directory search by employer, admin
editing one entry — a separate, later feature) actually apply here. JSONB also matches the
frontend wizard's own array-of-objects shape exactly, no relational mapping needed. Trade-off:
individual sub-fields (e.g. `firmSize`) aren't DB-type-enforced, only validated at the DTO layer —
acceptable since this table is built from a single validated request, not written to incrementally
from multiple paths.

- `work_experiences` element shape: `{ title, company, city, firmSize, companyUrl, startMonth,
  startYear, endMonth, endYear, isCurrent }`
- `educations` element shape: `{ institution, degree, fieldOfStudy, startYear, endYear }`
- `peer_references` element shape: `{ name, relationship, email, phone }` (`phone` optional) —
  same JSONB trade-off, plus the same "cardinality rule lives in the service" convention:
  `assertComplete()` requires exactly 2 entries to submit, not just "at least 1" like
  `work_experiences`/`educations`.

**`service_preferences` is JSONB too**, not a join table — `[{ serviceId, priority, customLabel?
}, ...]`, up to 3 entries. This was reconsidered a second time: the original relational design had
a real justification (a genuine FK to the taxonomy table, guaranteeing every preference points at
a real, existing row) versus a weak one ("might want to query 'who wants M&A Tax' someday" —
speculative, nothing in the current build needs it, retracted). The FK-integrity argument was real,
but the decision was made to accept that trade-off for schema simplicity anyway.

**This is a load-bearing trade-off, not a shortcut to forget about**: with no FK, nothing at the
database level stops a `service_preferences` entry from referencing a `serviceId` that doesn't
exist (or no longer does — the referenced service is later renamed or deactivated). **Every write
path must validate each `serviceId` against a live query of `services` before insert/update** —
there is no CASCADE/RESTRICT safety net here the way there is elsewhere in this schema. `services`
itself is still a real table specifically so this validation (and the frontend's dropdown options)
has something to check against. `customLabel` is required when the referenced service `is_custom`.

### `service_lines`

Top level of the three-level taxonomy (from the client's sheet — currently "Service Line & Category
List - Final.xlsx", 2026-11-08; its Category/Sub Category/Service columns are our
service_lines/categories/services): `id`, `name` (unique),
`sort_order`, `is_active`, `created_at`, `updated_at`. Seeded: Tax, Corporate Secretarial, Finance,
Legal, Other (the last holds the catch-all "Others" category). Public `select` RLS policy.
Admin-managed since 2026-12-10 (`/v1/admin/service-lines`, no schema change): `categories.service_line_id`
has no ON DELETE clause, so deleting a line that still has categories fails (23503 → `409
SERVICE_LINE_NOT_EMPTY`). "Other" is protected by name in `CategoriesService` (it's the default line
for new categories). `is_active = false` hides the line and its categories from the public tree.

### `categories` / `services`

**Admin move / reassign (2026-12-10, `0020_admin_service_reassign.sql`):** no table changes. Two
service-role-only functions: `admin_service_usage(service_id) → jsonb` (members list + counts of
every table that references a service) and `admin_reassign_service(from, to) → jsonb` (switches
every reference in one transaction — see `docs/rest-api.md` "Moving and deleting a service that's
in use" for the exact per-table rules). `search_sync_services` now fires on
`update of name, category_id` (was `name` only), so a moved service re-indexes its members and
articles.

Replaces the old flat `practice_areas` table (12 rows, 3-value `category` enum) outright — a
client-supplied, real two-level taxonomy (17 categories, 138 services), not a backfill. See
`docs/superpowers/specs/2026-09-19-category-service-taxonomy-design.md` for the full rationale and
seed data.

**Current seed (2026-11-08): 19 categories, 161 services** (18 from the sheet plus the catch-all
"Others"). History: 17/138 at first; 18/141 on 2026-10-31 (service lines added, Finance →
"Investment Banking"); then the Final sheet — "Investment Banking" renamed "Investment bank &
valuation", Finance → "Wealth Management" added, services renamed/merged/retired. That last change
was folded into the `0004` baseline as a one-off exception; databases built before it were brought
over by a one-off catch-up script run manually (not kept in the repo), which renamed in place
(ids kept) and merged by moving references then setting `is_active = false`. Merged/retired:
IPO advisors → Equity capital markets (including IPO); Bankruptcy/Restructuring and
Restructuring/Insolvency → Insolvency and bankruptcy; Privacy & Data Security: Privacy → Data
Protection & Privacy; Projects, Infrastructure & Energy → Energy, Infrastructure & Natural
Resources; Corporate "Startups & Emerging Companies" → the Sector-Specific one; Private Aircraft →
Aviation; Wealth Managers and Notary retired with no successor. So an
upgraded database has 9 inactive leftover services a fresh build doesn't — harmless, reads by id
still resolve them.

**`categories`**: `id`, `service_line_id` (FK → `service_lines.id`, not null), `name` (unique), `sort_order`, `image_url` (nullable, decorative-only —
Unsplash crops are seeded for every category except Wealth Management, which stays null until an
admin sets one via the taxonomy admin CRUD), `is_active`, `created_at`, `updated_at`.

**`services`**: `id`, `category_id` (FK → `categories.id`, no `ON DELETE` clause — deleting a
category with services fails with a `23503` FK violation, caught and turned into `409
CATEGORY_HAS_SERVICES`), `name`, `sort_order`, `is_custom` (true for the one "<<Custom Field>>"
placeholder row a category may have — 6 of the 19 categories have one; selecting it reveals a
free-text input, stored as a `customLabel`/`customServiceLabels` sidecar on whichever table
references the id), `is_active`, `created_at`, `updated_at`. `unique(category_id, name)` — names
repeat across categories in the source list (e.g. "Startups & Emerging Companies"), so uniqueness
is scoped per-category, not global.

Both tables get a `select-all` RLS policy (`using (true)`), matching `practice_areas` before them —
admin writes go through the backend's service-role client, which bypasses RLS.

Not region-scoped (no `country`/`city` on either table) — a deliberate call, not a deferred one: a
service like "M&A Tax" means the same thing everywhere, so regional filtering belongs on the
*member's* own location (a `member_profiles` field), not on the taxonomy itself.

### Design decisions

- **No `coupons` table.** Deliberately kept as a free-text field checked against application-code
  logic, not a DB-backed lookup — simplest thing that works for "show a code, zero the amount," no
  admin UI exists to manage a real coupons table yet anyway. Revisit if/when coupons need to be
  admin-manageable.
- **`country` is free text**, matching the design's fixed-but-not-database-backed option list —
  not normalized into its own table for this feature; revisit if a future feature needs to query/
  filter by country as a first-class entity.
- **`application-assets` Storage bucket** — **public, images only** (`allowed_mime_types`
  JPEG/PNG/WebP/GIF, 5MB). Holds the applicant photo at
  `members/application/<applicantId>/profile-photo`, which resolves to a plain, permanent URL at read
  time; `member_profiles.photo_path` reuses the exact same path once an application is approved (same
  bucket, same file, nothing to move). Uploads are proxied through the backend
  (`POST /v1/applications/me/uploads`, unlike `member-proofs`' client-side signed-upload-URL flow) so
  magic-byte MIME validation is actually possible before the object is written.
- **`application-documents` Storage bucket** — **private** (added 2026-10-29). Vetting documents
  (`documents[]` — CVs, certificates, ID) live here at `<applicantId>/<documentId>.<ext>`, an
  unguessable key, and are only ever returned as 15-minute signed URLs to the applicant and to admins
  with `manageApplications`. They used to sit in the public bucket at `document-<n>.<ext>`, which made
  them downloadable by anyone who knew a member's id (public via `GET /v1/members`);
  Any legacy objects left there are still signed from the public bucket by the API.
- **No `storage.objects` policies on any bucket** (2026-10-29). Only the service-role backend writes
  to Storage — directly, or by minting a one-time signed upload URL (`member-proofs`), neither of
  which needs a policy. The earlier owner-folder `for all` policies let any signed-in user write
  straight to Storage with the public anon key, skipping magic-byte checks and photo review.
- Migration verified end-to-end against a real (throwaway, local) Postgres instance before being
  considered final — three separate passes as the schema was revised (child tables → JSONB, then
  service preferences relational → JSONB): migrations apply cleanly in sequence each time, the
  `rate_max > rate_min` check constraint correctly rejects invalid data, and every
  `jsonb_typeof(...) = 'array'` check correctly rejects malformed (non-array) JSON on every JSONB
  column, including `service_preferences`.

## Articles (`supabase/migrations/0001_extensions.sql`–`0004_tables.sql`)

**Source:** `design/static_html/articles.html` (browse grid + write flow), `article.html` (detail
page), `admin-dashboard.html`'s article panels, and `assets/admin-data.js`/`article-engagement.js`
— read in full, not spot-checked, per this doc's own methodology.

**Flow:** a signed-in `member` (or `admin`) writes an article through one of two paths (write it
themselves, or answer the GrowXQ AI wizard's 3 steps) and submits it. What happens next is a
deliberate, reversed decision from this table's original note (see "Design decisions" below): an
`ARTICLES_REVIEW_MODE` env var (`instant` default | `editorial`) controls whether submitting
publishes immediately (`instant`, the original-and-still-default behavior) or sets `status` to
`pending_review` for an admin with the `manageArticles` permission to approve (→ `published`) or
reject (→ `rejected` + `rejection_reason`) via `GET`/`PATCH /v1/admin/articles`. Owner or admin can
also flip `status` back to `draft` (self-service unpublish) via `PATCH` regardless of mode.

### `articles`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `slug` | text NOT NULL, unique | **always server-generated** from `title` on `POST` (kebab-case, `-2`/`-3`/... suffix on collision) — never client-writable, never regenerated on `PATCH`, so it's a permanent URL key — the frontend detail route is `/articles/[slug]`, backed by `GET /v1/articles/:idOrSlug` |
| `author_id` | uuid FK → `profiles.id` | |
| `status` | enum `draft`\|`pending_review`\|`published`\|`rejected` | default `draft`; which of `published`/`pending_review` a submission resolves to is decided server-side by `ARTICLES_REVIEW_MODE`, never client-chosen directly (see "Flow" above) |
| `title` | text | |
| `body` | text | full article content, rich HTML produced by the write flow's Tiptap editor (`apps/frontend/components/articles/RichTextEditor.tsx`) — `<p>`/`<h2>`/`<h3>`/`<ul>`/`<ol>`/`<li>`/`<blockquote>`/`<strong>`/`<em>`/`<u>`/`<code>`/`<pre>`/`<a>`/`<br>` only, always passed through `sanitize-html` server-side before insert/update, per root `CLAUDE.md`'s non-negotiable rule — kept in lockstep with the editor's own toolbar (no image/table support in either) |
| `excerpt` | text | **always server-derived** from `body` (truncated to ~200 chars on a word boundary) — never accepted from the client |
| `read_time_minutes` | smallint | **always server-derived** from `body`'s word count (`words / 200`, min 1) |
| `cover_image_url` | text | write-it-yourself: member-picked from a curated static set (`apps/frontend/lib/cover-images.ts`, keyed by category, no AI/upload); AI wizard: same set, pre-selected |
| `service_ids` | uuid[], default `{}` | see below — not a join table, same trade-off as `service_preferences` |
| `custom_service_labels` | jsonb NOT NULL, default `{}` | `{ [serviceId]: label }` — only populated for ids in `service_ids` that are `is_custom` services |
| `countries` | text[] NOT NULL, default `{}` | genuinely multi-select (an article can apply to more than one country) — same array/no-FK trade-off as `service_ids`, except free-form country names rather than ids, so no live-validation query on write. Was a single required `country` string before the write-flow rebuild; migrated in place (pre-production, no rows to backfill carefully) |
| `state` | text | optional |
| `rejection_reason` | text | nullable; set only when `status = 'rejected'` (editorial mode), cleared on any resubmission — same shape as `membership_applications.rejection_reason` |
| `ai_summary` | text | nullable; server-written once by `ArticlesService.generateSummaryIfNeeded()` the first time an article becomes `published` (fire-and-forget, never blocks the publish/approve response) — see `docs/rest-api.md`. Never client-writable. Seed data pre-populates it for dev fixtures. |
| `creation_mode` | text NOT NULL, check `manual`\|`ai` | default `'manual'`; `'manual' \| 'ai'`, settable via `CreateArticleRequest.creationMode` — see `POST /v1/articles/ai-draft` in `docs/rest-api.md` |
| `ai_generation_id` | uuid FK → `ai_draft_generations.id`, `on delete set null` | nullable; set only on `POST /v1/articles` from `CreateArticleRequest.aiGenerationId` (the ai-draft response's `generationId`), after checking the generation belongs to the caller — links an AI-written article back to the inputs/output it was generated from, for the admin AI-generations log. Never changed by `PATCH`. Forces `creation_mode = 'ai'`. FK constraint is added after `ai_draft_generations` is created in `0004_tables.sql` (that table is declared later in the file). Indexed. |
| `created_at`, `updated_at` | timestamptz | |

**`service_ids` is a native array, not a join table** — the write form's service picker is
genuinely multi-select against the same taxonomy already in `services` (the browse grid's single
`category` string was a *display* convenience in the old prototype's flat model, joining multiple
selections with commas — not the real relationship, so the real schema doesn't reproduce it). Same
load-bearing trade-off as `membership_applications.service_preferences`: no FK (arrays can't
reference a table), so **every write path must validate each id against a live,
`is_active`-filtered `services` query before insert/update** — there is no CASCADE/RESTRICT safety
net. Unlike the write path, *reading* an article's services back deliberately does **not** filter
by `is_active` — an already-published article should keep showing the real name of a service even
if it's since been deactivated.

### `member_recommendations` (2026-10-10)

A peer recommendation one active member writes for another (Reviews & Recognition tab). Published
immediately, no moderation.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `author_id` | uuid FK → `member_profiles.profile_id`, cascade | |
| `recipient_id` | uuid FK → `member_profiles.profile_id`, cascade | |
| `body` | text, check length 10–2000 | plain text |
| `is_hidden` | bool, default `false` | toggled only by the recipient |
| `hidden_at` | timestamptz, nullable | |
| `created_at`, `updated_at` | timestamptz | |

Constraints: `author_id <> recipient_id`; unique `(author_id, recipient_id)` (one recommendation per
pair). RLS: visible rows public, hidden rows to the recipient only (defense-in-depth; the backend
enforces access).

### Design decisions — divergences from the static prototype

These are deliberate product decisions made explicitly with the person who commissioned this
feature, not derived from (and in one case directly contradicting) what the static HTML shows:

- **Reading a single article's full body requires being signed in** (any of the 3 roles) — checked
  `article.html`'s JS directly and confirmed it actually renders full content unconditionally,
  regardless of session state, in the prototype. The real backend gates `GET /v1/articles/:id`
  behind auth anyway; the browse grid (`GET /v1/articles`, list-only, no body) stays public,
  matching the prototype.
- **Editorial review queue exists, feature-flagged off by default.** An earlier session
  deliberately deferred this (see this doc's git history); the write-flow rebuild session
  reinstated it, but as an opt-in (`ARTICLES_REVIEW_MODE=editorial`) rather than the only mode —
  `instant` (the original, always-published behavior) stays the default so nothing changes for a
  deployment that never sets the env var. `GET`/`PATCH /v1/admin/articles` mirror the
  `manageApplications` admin-review pattern almost exactly, gated by the already-reserved (and
  until now, unused) `manageArticles` permission.
- **Body content, `country`, and `state` are actually persisted.** The prototype's own
  member-submission flow silently drops all three after the preview screen (a bug in the static
  build, not a design choice) — confirmed by reading its `pendingSubmission` object shape directly.
- **Mutations are keyed by the article's UUID**, not array index (the prototype mutates
  `expertly_my_submissions` by raw array position).
- **`author_id` is a real FK, checked against the authenticated session on every read/write.** The
  prototype hardcodes "current user" to the first seed member for its "My Articles" view — there is
  no real ownership check anywhere in the static build to derive one from.
- **AI-drafting is a real, working LLM call**, not the prototype's client-side mock — `POST
  /v1/articles/ai-draft` (see `docs/rest-api.md`) calls whatever provider/model
  `AI_PROVIDER`/`AI_MODEL` name via the Vercel `ai` SDK. This supersedes root `CLAUDE.md`'s
  older "AI-assisted article generation is explicitly deferred" note for this one endpoint —
  everywhere else in the repo that deferral still holds. The write-flow rebuild session expanded
  this from a bare topic/notes/tone call into the full 3-step wizard's brief (practice areas,
  countries, notes, recent developments, advice, tone, extra instructions) plus real source
  ingestion: uploaded PDF/DOCX/TXT documents are parsed to text server-side (`pdf-parse`/
  `mammoth`, magic-byte checked via `file-type`) and pasted links are fetched server-side with
  SSRF guards (`apps/backend/src/ai/fetch-safe.ts` — http(s)-only, DNS-resolved IP checked
  against private/loopback/link-local ranges before and after every redirect hop, 8s timeout,
  3MB cap) — both transient, fed into the prompt for one generate call, never persisted. A
  sibling `POST /v1/articles/ai-refine` re-prompts against the current draft plus the member's
  requested changes (the wizard's inline "refine" box).
- **Cover image is auto-picked via a live Unsplash search, not AI-generated or uploaded.**
  `GET /v1/articles/cover-images?query=` (see `docs/rest-api.md`) proxies Unsplash's search API —
  query is the selected practice area name(s), or a generic finance/legal fallback before any are
  chosen — so `UNSPLASH_ACCESS_KEY` never reaches the client (`apps/backend/src/ai/
  unsplash.service.ts`). Up to 5 results come back per query; "Try another image" cycles through
  them client-side rather than re-querying. An earlier iteration used a small curated local image
  list instead — replaced with real Unsplash search per explicit client feedback. "Include an
  illustration" in the AI wizard's step 3 still only ever produces a markdown table, never a real
  image — no image-generation model is wired anywhere in this repo (root `CLAUDE.md`'s
  AI-integration deferral still holds for that).
- **Topic/title suggestions are a real AI call, not local templates.**
  `POST /v1/articles/suggest-topics` (see `docs/rest-api.md`) is a dedicated `generateText` call
  returning up to 6 title ideas — with no practice area selected yet, the backend samples 3 random
  active ones itself. An earlier iteration used a local template+random-practice-area generator
  instead — replaced with a real model call per explicit client feedback.
- **Article content is authored in a real rich text editor (Tiptap), not a plain textarea.** The
  prototype's write form is a bare `<textarea>` (`.anv-textarea-notepad`) — no formatting at all.
  `apps/frontend/components/articles/RichTextEditor.tsx` adds a toolbar for bold/italic/underline,
  bullet/numbered lists, blockquote, inline code, code block, and links, matching the reference
  GrowXQ repo's own editor choice. Deliberately no headings (would fight the detail page's own
  h2/h3 hierarchy), images, or tables — kept in lockstep with
  `ArticlesService`'s `sanitize-html` allowlist above; a toolbar button with no matching allowed
  tag would silently vanish on save. The AI wizard's plain-text draft is converted to real `<p>`
  HTML (`plainTextToEditorHtml`) before it loads into this editor, rather than one run-on block.

### Not built yet (explicitly deferred)

- Tags — suggested in the write-flow UI (cosmetic, client-derived from services + title keywords),
  never actually persisted — matches the prototype's own tags-are-UI-only behavior.
- AI-generated summary bullet points — a static per-category lookup table in the prototype, not
  real per-article data.
- View/like/comment counters — anonymous, `localStorage`-based in the prototype, unrelated to any
  account; a plausible separate future feature, not part of this CRUD-with-ownership contract.
- Category/country query-param filtering on `GET /v1/articles` (the prototype filters client-side
  over the full published set).

## Member verification & recommendation requests (`supabase/migrations/0008_member_verification_and_recommendation_requests.sql`)

Added 2026-11-15. Self-edits go live immediately (see `docs/rest-api.md` "Member profile — live
edits, verification & recommendation requests"); this migration holds the state JSONB can't.
Per-item verification stays as `isVerified` inside each section's JSONB object, as before.

- **`member_profiles.contact_verified`** `boolean not null default false` — contact is columns, not
  a list, so one flag covers the whole block. Reset to `false` when any contact field changes.
- **`member_profiles.contact_hidden_by_member`** / **`contact_hidden_by_admin`** `boolean not null
  default false` (migration `0014`, 2026-12-02) — either one hides `work_email`, `contact_phone` and
  `linkedin_url` from every viewer but the owner and member-managing admins (`website` stays public).
  Two columns so the member's switch can't clear the admin's. Enforced in `MembersService`, not RLS.
- **`recommendation_requests`** — requester/recipient → `member_profiles.profile_id` (cascade),
  `requester_id <> recipient_id`; `message` ≤ 500; `status` enum
  `pending|fulfilled|ignored|cancelled`; a **partial unique index** allows one `pending` request per
  pair. The 30-day cooldown after ignored/cancelled and the 10-open cap are service rules, not DB.
  `ignored` is never shown to the requester (they keep seeing `pending`).
- **Email automation seeded (disabled):** `recommendation_requested` → `recommendation-requested`.
  Enable once the Resend template is published.
- There is **no admin-to-member messaging table**: a pending entry just invites the member to add
  proof. Each JSONB item also carries `changedAt` / `verifiedAt` (owner and admins only).
- `member_profile_edits` is **no longer used**: the code that read and wrote it is removed, and the
  table is dropped by a later migration once the new code is live (production still runs the old
  code until then, and the repo rule is never to drop something running code reads).

## AI draft generations (`supabase/migrations/0004_tables.sql`)

**Source:** `docs/superpowers/specs/2026-10-03-adaptive-article-ai-flow-design.md` §6 — a new
table, not present in the original static prototype (the prototype's AI drafting was a client-side
mock with no concept of logging).

**Flow:** a write-once audit row per completed `POST /v1/articles/ai-draft` attempt (success or
failure), written fire-and-forget by `AiService` so it never delays or fails the member-facing
response. This is **not** a resumable session store — the wizard flow itself stays stateless,
re-sending its full state with each request; this table exists purely so generation quality,
question usefulness, and failure rates can be reviewed later. A member who abandons the wizard
before clicking Generate leaves no row — a known, accepted gap, not a bug.

### `ai_draft_generations`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `author_id` | uuid FK → `profiles.id` | the member who ran the generation |
| `service_ids` | uuid[], default `{}` | **AI-inferred**, not client-sent — the model picks from the real active services list given alongside the brief, validated/resolved to real ids before being logged here; same array/no-FK trade-off as `articles.service_ids` otherwise — this table is audit-only, never validated or joined against `services` on read |
| `countries` | text[], default `{}` | **AI-inferred**, validated against the real countries list (`apps/backend/src/ai/countries.ts`) before being logged here |
| `state` | text | nullable; **AI-inferred** if clearly implied by the brief, otherwise `null` — free text, not validated against a list |
| `source_file_paths` | text[], default `{}` | Storage object paths within the private `ai-draft-sources` bucket for every file the member uploaded in this attempt (PDF/JPEG/PNG/WebP sent to the AI natively, plus TXT — all persisted regardless of kind). Audit-only, same no-FK posture as `service_ids` above. |
| `source_links` | text[], default `{}` | The pasted `sourceLinks` URLs as given, for traceability only — does not imply the AI actually fetched any of them (see `docs/rest-api.md`'s `ai-draft` section for the actual fetch-reliability caveat). |
| `core_answers` | jsonb NOT NULL | `{ notes, recentDevelopments, advice }` as given in the wizard's first step |
| `followup_questions` | jsonb NOT NULL, default `[]` | the full question list `ai-followup-questions` returned (0-10), echoed back by the client as `followUpQuestionsAsked` — kept separate from `followup_answers` so this table can tell "asked but skipped" apart from "never asked" |
| `followup_answers` | jsonb NOT NULL, default `[]` | `{ question, answer }[]` — only the ones the member actually answered |
| `sources` | jsonb NOT NULL, default `[]` | `{ url, title }[]` — deduped citations from the AI SDK's own tool-result metadata, never from the model's self-reported JSON |
| `tone`, `extra_instructions`, `draft_title`, `draft_body` | text | nullable; the generated output and the wizard's finishing-touches fields, for reviewing quality later |
| `include_visual` | boolean NOT NULL, default `false` | the wizard's "include a table if relevant" toggle (`AiDraftArticleRequest.includeVisual`) |
| `provider`, `model` | text | nullable; `process.env.AI_PROVIDER`/`AI_MODEL` at the time of the call |
| `status` | text NOT NULL, check `success`\|`failed` | `'success' \| 'failed'` |
| `error_message` | text | nullable; set only when `status = 'failed'` |
| `latency_ms` | integer | nullable |
| `created_at` | timestamptz | |

RLS enabled with an owner-only select policy (`ai_draft_generations_select_own`), same posture as
`member_profile_edits_select_own` — defense-in-depth only, since the backend's service-role client
is the actual write path. Admins read it through `GET /v1/admin/ai-generations[/:id]`
(🛡️ `manageArticles`, see `docs/rest-api.md`) — the admin "AI generations" log at
`/admin/ai-generations`, which shows every input next to the AI's output and the article it was
saved as (via `articles.ai_generation_id`). Extra index `ai_draft_generations_created_at_idx`
backs that newest-first list. A second private bucket,
`ai-draft-sources`, backs `source_file_paths` above — written only by the backend, no
`storage.objects` policy (see the Storage note under Membership applications).

## Events (`supabase/migrations/0001_extensions.sql`–`0004_tables.sql`)

**Source:** `design/static_html/assets/members.js`'s `EXPERTLY_EVENTS` (the prototype's own event
data) for the field set; the `events` table itself already existed in this schema before any
backend module read from it — see the drift note below.

### `events`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `title` | text | |
| `slug` | text, unique | |
| `description` | text | |
| `short_description` | text, nullable | |
| `cover_image_url` | text, nullable | |
| `start_date` | timestamptz | |
| `end_date` | timestamptz, nullable | single-day events have no end date |
| `timezone` | text, nullable | |
| `event_type` | text, nullable | free-text category (e.g. "Tax", "M&A", "AI & Tech") — not FK'd to `categories`/`services`, the prototype's own category list doesn't line up 1:1 with that taxonomy |
| `event_format` | text, nullable, check `in_person`\|`virtual`\|`hybrid` | |
| `country`, `city`, `venue_name` | text, nullable | |
| `is_free` | boolean, default `false` | |
| `registration_url` | text, nullable | |
| `organiser_name` | text, nullable | |
| `category_ids` | uuid[], default `{}` | Topic tags → `categories.id` (no FK, validated in `EventsService`; GIN index). Inferred from title/description when an event is created/imported without them (`apps/backend/src/events/event-categories.ts`); the events already in the database were tagged the same way on 2026-10-31, and again on 2026-11-01 after a direct bulk import that bypassed the API (5,964 of 7,005 matched). |
| `status` | enum `draft`\|`published` | RLS only exposes `published` rows to `select` |
| `created_at`, `updated_at` | timestamptz | |

**`GET /v1/events` (public, published-only) plus direct admin CRUD (`GET`/`POST /v1/admin/events`,
`GET`/`PATCH`/`DELETE /v1/admin/events/:id`) are built.** The public suggestion-queue submission
endpoint is not — `status` already models the moderation state that future session needs, so no
schema change should be required when it ships. See `docs/rest-api.md`'s Events section for the
exact current contract.

## AI search (`supabase/migrations/0001_extensions.sql`–`0004_tables.sql`)

Backend-only: RLS is on with **no policies** and nothing is granted to `anon`/`authenticated`; only
the NestJS service-role client reads or writes these. Functions are `service_role`-only. Extensions:
`vector` (halfvec) and `pg_trgm` (schema `extensions`).

### `search_documents`
One denormalised "card" per published/active member, published article and published event.
One plain table for all three types, told apart by `doc_type` (not partitioned — at this size
every query is a sequential scan, so per-type tables bought nothing; see the index notes below).

| Column | Type | Notes |
|---|---|---|
| `id` | bigint, PK | from `search_documents_seq` |
| `doc_type` | text, check `member`\|`article`\|`event` | leading column of the `(doc_type, source_id, chunk_index)` unique index, which also serves type filters |
| `source_id` | uuid | `member_profiles.profile_id` / `articles.id` / `events.id`; unique with `(doc_type, chunk_index)` |
| `chunk_index` | smallint, default 0 | always 0 today |
| `title`, `search_name` | text | `search_name` = title + firm/organiser, for trigram name matching |
| `content` | text | the card text (line labels like `About:`, `Key clients:` are load-bearing — the judge prompt depends on them). Emails/phones are redacted **before** storing |
| `content_hash` | text | `md5(title \|\| '\n' \|\| content)` |
| `service_ids` `uuid[]`, `countries` `text[]`, `city` | | filter columns |
| `event_start`, `event_end`, `rate_min_cents`, `rate_max_cents`, `is_available`, `doc_date` | | type-specific filters |
| `embedding` | `halfvec(768)` | OpenAI `text-embedding-3-small` at 768 dimensions |
| `embedding_model`, `embedded_hash` | text | a row is "pending" while `embedded_hash is distinct from content_hash` |
| `tsv` | tsvector, generated | title weight A + content weight B |

Indexes: GIN on `tsv`, `search_name` (trigram), `service_ids`, `countries`; btree on `doc_date`;
partial btree on `event_start` (`where doc_type = 'event'`) and `rate_min_cents`
(`where doc_type = 'member'`); partial index on pending rows; one HNSW (`halfvec_cosine_ops`, m=16,
ef_construction=64) over all rows — per-type partial HNSW indexes wouldn't be chosen for
`search_hybrid`'s `doc_type = any(p_doc_types)` filter.

### `search_outbox`
Rebuild to-do list. Triggers `search_sync_*` on `member_profiles`, `member_services`, `profiles`,
`articles`, `events`, `services` call `search_trg()` → `search_enqueue()`. One pending row per
`(doc_type, source_id)` (partial unique index); a duplicate refreshes `enqueued_at`.
Columns: `id`, `doc_type`, `source_id`, `enqueued_at`, `processed_at`, `attempts`, `failed`,
`last_error`, `claimed_at` (set by `search_outbox_claim`; a claim older than 5 minutes is abandoned).
Deleting a source row deletes its card directly in the trigger.

### `search_query_log`
Every question: `id`, `user_id`, `source` (`user`\|`eval`), `question`, `plan` (planner JSON),
`applied`, `result_refs`, `answer`, `degraded text[]`, `ms`, `feedback` (-1/1), `feedback_note`,
`created_at`.

### Functions
`search_hybrid` (meaning + words + names, Reciprocal Rank Fusion; since 2026-10-30 its vector
channel orders by `embedding <=> p_embedding::halfvec(768)` directly so the HNSW index
`search_documents_emb_idx` serves it, with `hnsw.ef_search = 100` and `hnsw.iterative_scan =
relaxed_order` — needs pgvector ≥ 0.8), `search_match_services`,
`search_pending_embeddings`, `search_store_embedding` (rejects stale writes by hash),
`search_enqueue`, `search_trg`, `search_outbox_claim`, `search_outbox_complete` (5 attempts, then
`failed`). Card building, the embedding
loop, rate limiting, caching and settings live in code, not in the database.

### Related grant (not search-specific)
`anon` has column-level `SELECT` on 33 `member_profiles` columns — **not** `contact_email`,
`contact_phone`, `linkedin_url` (contact details) or `application_id`, `renewal_payment_status`
(internal) — and no write privileges. Columns added later are hidden from `anon` until added
to the grant list in `0004_tables.sql` on purpose.

## ⚠️ Resolved: live database vs. migration file drift

A prior session found that the live database didn't match the `0001_initial_schema.sql` file (a
single file at the time) checked into git — live had only `profiles`/`practice_areas`/
`membership_applications` plus the member-directory tables (then in a separate `0002` file), was
missing `profiles.auth_provider`/`timezone`/`consent`/`deletion_reason`, and had no `articles`/
`events`/`consultation_requests`/`peer_connect_*` tables at all, even though git's `0001` defined
them.

**Resolved that session**, while the migration was already being rewritten to fold the member
directory's child tables into JSONB (see below): `0001` and `0002` were consolidated using
`practice_areas` as ground truth (confirmed via every backend module's actual queries — `services`/
`categories` never existed live and is not reintroduced), and the live instance was brought in sync
via an additive reconciliation (new columns/tables only — `profiles` and `membership_applications`
rows were untouched, `ADD COLUMN`/`CREATE TABLE`, only the 8 empty member child tables were
dropped). `articles`/`events`/`consultation_requests`/`peer_connect_*` now exist live, so the
`articles` backend module can be exercised against real data.

**Since then**, the schema was further split into the four dependency-ordered files described in
`supabase/migrations/README.md` (`0001_extensions.sql`, `0002_enums.sql`, `0003_functions.sql`,
`0004_tables.sql`), and `handle_new_user()` (in `0003_functions.sql`) was extended to also set
`auth_provider` (read from Supabase's `raw_app_meta_data`), `last_login_at`, and `consent` on
signup — previously only `email`/`first_name`/`last_name`/`role` were set. These four files are
trustworthy ground truth.

## Member directory & profiles (`supabase/migrations/0001_extensions.sql`–`0004_tables.sql`)

**Source:** `design/static_html/members.html` (directory/search), `member-profile.html` (3099
lines — profile detail, self-edit, consultation-request entry point), `dashboard.html`/
`dashboard-alt-3.html` (two visual treatments of the same member dashboard — confirmed not
materially different from a data-model angle either), `admin-dashboard.html`'s member-management,
verification, and profile-edit-review panels, `assets/members.js`, `assets/admin-data.js` — all
read in full, not spot-checked.

**A correction to `docs/roadmap.md`'s scoping notes**, both confirmed while reading the above in
full for this session:
- **Admin sub-tier permissions was flagged as an open design question — it wasn't one.**
  `assets/admin-data.js:70-99` already has a complete client-side model: `super_admin` (everything),
  `content_manager` (articles/events/perks/templates/learnings CRUD, review applications, no admin
  management), `reviewer` (approve/reject applications & article submissions only), each with an
  explicit permission list (`viewDashboard`, `manageApplications`, `manageArticles`,
  `writeArticles`, `manageEvents`, `deleteContent`, `manageAdmins`, `manageMembers`,
  `manageConsultations`, `manageResources`). This session ports it as real, server-checked
  authorization rather than redesigning it — see `apps/backend/src/auth/constants/admin-permissions.ts`.
- **`keyClients` is real, populated scope**, not a maybe as `roadmap.md` suggested — confirmed
  live data for 6+ members at `member-profile.html:1510`. The base seed data resolves a logo via a
  `domain` field (favicon-service lookup); the self-edit form instead uploads a real file. Both
  collapse to one `logo_url` column (see `member_key_clients` below) — don't keep two rendering
  paths for the same field.

### `member_profiles`

Extends `profiles` 1:1 for `role='member'`. **Revisited this session**: an earlier version of this
table used `id` itself as the FK to `profiles.id` (no separate `profile_id` column) — `id` *was*
the profile id. That's now split: `id` is `member_profiles`' own generated surrogate PK (nothing
else references it), and `profile_id` is a separate, unique-constrained FK to `profiles.id` — the
column every "member_id" elsewhere in this schema (`member_services`, `member_profile_edits`,
`consultation_requests`, `peer_connect_*`) actually points at, and what `MemberDto.id` in the API
response is. This keeps every ownership check (`assertOwner` in `members.service.ts`, RLS
policies) comparing against `auth.uid()` exactly as before — only queries against
`member_profiles` itself changed from `.eq('id', ...)` to `.eq('profile_id', ...)`.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK, own generated value | internal surrogate key — not exposed in the API, nothing else references it |
| `profile_id` | uuid, unique, FK → `profiles.id` | the "real" identity — this is `MemberDto.id`, and what every other table's `member_id` column references |
| `slug` | text, unique, not null | added 2026-09-27. Server-generated at provisioning time (`ApplicationsService.reviewApplication()`, from the applicant's name) via `generateUniqueSlug()` — the same mechanism `events`/`articles` use for their own slugs (`apps/backend/src/common/slugify.ts`): kebab-case, `-2`/`-3`/... suffix on collision. Never regenerated afterward, even if the member's name changes later — same "permanent identifier" rule those slugs follow. Exposed on `MemberListItemDto`/`MemberDto`, and since 2026-09-27 the routing key for profiles: `GET /v1/members/:slug` and the frontend's `/members/[slug]`. `profile_id` (UUID) stays the key for owner/admin write routes and every foreign key. |
| `headline`, `bio` | text | |
| `firm_name` | text, nullable | **Null, not the prototype's literal `'Independent'` string** — render that label at the UI layer. Baking display text into data was a deliberate thing *not* to reproduce. |
| `firm_website` | text, nullable — **no longer read or written (2026-11-20)**: a member has one website, `website`; migration `0009` copied this into it where empty. Kept until a later migration drops it. Originally: | Added 2026-09-29 as `NOT NULL`, relaxed to nullable 2026-10-03 — required for every *new* application regardless of `firm_name` (any well-formed URL accepted — a personal site or a LinkedIn page, not just a firm domain — enforced at submit time by `ApplicationsService.assertComplete()`), but a small number of applications submitted before that check existed may genuinely have none; approving one of those now inserts `null` rather than failing. Every read path (`MembersRepository`, both frontend profile views) already treated this as nullable. |
| `years_of_experience` | smallint, check 0–60 | drives tier, same shape as the application's own field |
| `rate_min_cents`, `rate_max_cents` | int, check `max > min` | **Named to match `membership_applications.rate_min_cents`/`rate_max_cents`** — same concept, not `fee_range_*` as an earlier draft of this section had it |
| `rate_currency` | text, default `'USD'`, check `^[A-Z]{3}$` | ISO 4217 code — the prototype only ever shows `'$'`, not a real currency code; every seed profile is USD, stored properly so a future non-USD member doesn't need a schema change |
| `member_tier` | enum `membership_tier` (shared with applications) | admin-overridable at approval |
| `is_available` | bool, default `true` | Member-controlled via `PATCH /v1/members/:id` (`isAvailable`; applies immediately, no review). |
| `availability_notes` | text, nullable | Same endpoint; ≤200 chars, shown under the status. |
| `contact_email`, `contact_phone`, `linkedin_url`, `website` | nullable | editable via the `contact` self-edit section |
| `work_email` | citext, nullable | Seeded from the application's `work_email` on approval (2026-11-08); the only address GrowXQ emails (renewal reminders etc. — a member without one gets none). Editable via the `contact` section (e.g. after changing companies); shown on the profile contact tab only when set. |
| `is_verified` | bool, default `false` | the overall "GrowXQ Verified" badge — distinct from the per-item `is_verified` flags on credentials/testimonials |
| `badges` | text[], not null, default `'{}'` | **Added 2026-12-07 (`0019_member_badges.sql`; same column as `feature/admin-panel`'s `0013`).** Keys of the other badges an admin gave the member, from the fixed list in `packages/shared-types/badges.ts` / `apps/backend/src/members/badges.ts` (`founding_member`, `top_contributor`, `speaker`, `mentor`, `top_rated`). Not `growxq_verified` — that's `is_verified`. An array rather than a join table by the admin-panel spec's "no new tables" decision; keys are validated in the service (`assertBadgeKeys`), unknown stored keys are ignored on read. `0019` gave `founding_member` to every member whose `member_profiles` and `profiles` rows were `active` with a profile created before 2026-12-08 00:00 IST (fixed date, so dev and production get the same group); later joiners only by hand. The backfill disabled the `updated_at` and search-sync triggers for its transaction. |
| `photo_path` | text, nullable | Same convention as `membership_applications.photo_path`: a Storage path within the (public) `application-assets` bucket, copied verbatim from the source application's `photo_path` on approval — same bucket, same file, nothing to move. Or a legacy/seed full external URL. Resolved to a plain, permanent URL at read time (`MembersService`/`ArticlesRepository`) — **never a signed URL**, since this column is read back directly with no read-time refresh. (An earlier version of this column, named `photo_url`, held a baked-in 1-hour signed URL that went dead an hour after approval — that was the original bug this design fixes.) Since 2026-10-21 the member can replace it via `PATCH /v1/members/:id` (`photoUploadPath`), which writes a new `members/<id>/profile-photo-<uuid>.<ext>` path in the same bucket (live immediately, no review). |
| `status` | enum `active`\|`deactivated` | admin-controlled; deactivating does not delete the row |
| `application_id` | uuid FK → `membership_applications.id`, nullable | set when provisioned via an approved application (that approval endpoint is still deferred — see `docs/rest-api.md`); null for a member added directly by an admin |
| `membership_started_at` | timestamptz, default `now()` | |
| `renewal_payment_status` | enum `paid`\|`pending`\|`overdue`, nullable | manual admin override only — **null is the normal state**, meaning "compute the due-state, don't trust a stale stored value" |
| `created_at`, `updated_at` | timestamptz | |

**Not stored as columns, computed at read time:** the directory list's `"18y"`/`"$420/hr"`-style
display strings are prototype-only formatting of `years_of_experience`/`rate_min/max_cents` —
format them in the API/frontend, don't persist a second, parallel string representation of the same
fact. Same for the "Budding" tier badge (`years_of_experience < 12`, purely derived from
`member_tier`).

**Renewal is deliberately minimal** — just `membership_started_at` + `renewal_payment_status` here.
Due-state (`active`/`due-soon`/`overdue`) is always computed (`due_date = membership_started_at +
12 months`; `overdue` past due, `due-soon` within 30 days of it), never persisted — nothing to keep
in sync. The 12-month/30-day numbers are hardcoded constants in
`apps/backend/src/members/members.service.ts`, not an admin-configurable setting — nothing consumes
them differently at other values, and no automation (reminder emails, auto-suspension) acts on the
due-state today, so a settings table + admin API would have been speculative flexibility with no
current consumer.

### `member_services`

Real join table to `services` (renamed from `practice_area_id` to `service_id`, plus a nullable
`custom_label` for `is_custom` entries — not JSONB like `service_preferences`/`article.service_ids`
elsewhere in this schema) — the directory's own search filters by service/category, a need those
write-once/read-as-a-whole tables don't have. Composite PK `(member_id, service_id)`, real FK
(this table *can* have one, unlike the JSONB-array columns, since it's a real join table).

The composite PK means at most one row per `(member, service)` — this bit twice before the
2026-09-26 fix: (1) an applicant could pick the same `serviceId` (almost always the generic
"Other" one) in more than one of their 3 `service_preferences` priority slots, so on admin approval
the second `insertMemberServices` row hit the PK and threw; now rejected at submit time with `400`
(`ApplicationsService.assertActiveAndResolveServices`) and the frontend dedupes the dropdown
options so it can't even be selected. (2) Approval used to insert one row per submitted preference
with no way to approve fewer — now the admin explicitly picks exactly one via
`AdminApplicationReviewRequest.approvedServiceId`, so a member's `member_services` reflects one
deliberately-approved service, not everything they applied with.

### `daily_stats` (2026-11-08)

The one home for counters, for any kind of subject: `subject_type text`, `subject_id uuid`,
`metric text`, `day date` (UTC), `count integer ≥ 0`, PK `(subject_type, subject_id, metric, day)`.
A new statistic is new rows — a new `metric` and/or `subject_type`, added to the two check
constraints — never a new table or column. In use: `('member', member_profiles.profile_id,
'profile_views')` — how often the profile was opened, by anyone. `subject_id` has no foreign key
(it points at a different table per type), so rows outlive a deleted subject; harmless, since
they're tiny and only read for a known subject. A daily rollup
rather than a row per event — the planned stats are totals and per-period counts, which never need
individual hits, and the table stays small however popular a profile gets. Deliberately not a
column on `member_profiles`: its triggers (`search_sync_member_profiles` re-indexes for AI search,
`set_member_profiles_updated_at`) would fire on every view. Written only by `record_member_profile_view(p_slug, p_viewer_id)` (security definer,
`service_role` only), one upsert per view so concurrent views can't lose an increment; it ignores
inactive profiles and the member viewing themself. RLS on, no policies (service-role only). Nothing
reads it yet. Total views: `select sum(count) from daily_stats where subject_type = 'member' and metric = 'profile_views' and subject_id = …`.

### 8 jsonb sections on `member_profiles`

**Revisited this session** — an earlier version of this doc argued these needed to be real child
tables (individually editable via the self-edit moderation flow, plus a per-item verification flag
on two of them), and that reasoning is stale. Looking at the actual write pattern: the self-edit
flow (`member_profile_edits` below) always replaces a **whole section** at once — never a single
item — so a `jsonb` array column matches that "one UPDATE" semantics better than delete+insert
across a child table. The one cited reason for tables that didn't hold up was "a future employer
search" — speculative, nothing currently needs it, and CLAUDE.md's own principle is not to design
for hypothetical future requirements. `member_services` (below) stays a real join table — that one
has a *today* need (real FK to `services`, filtered on directly by the directory's service/category
search) that these sections don't share.

Each is `jsonb not null default '[]'`, checked `jsonb_typeof(...) = 'array'`, stored as an array of
objects already shaped like the API's camelCase response type (`MemberWorkExperience[]`, etc., in
`packages/shared-types/member.ts`) — no snake_case/camelCase mapping needed on read. Each item's
`id` is assigned by the application layer (`randomUUID()` in `members.service.ts`), since there's
no DB-generated id the way a real table's `uuid` PK would provide.

| Column | Item shape | Notes |
|---|---|---|
| `work_experiences` | `title`, `company`, `startMonth?`, `startYear`, `endMonth?`, `endYear`, `isCurrent`, `description`, `isVerified` | Stored newest-first; an end before its start is rejected server-side on application save and on self-edit submit/approval. Overlapping ranges are allowed (concurrent roles / sub-roles at one firm) — the frontend shows a non-blocking warning only (changed 2026-10-21). |
| `educations` | `degree`, `institution`, `field`, `endYear`, `isVerified` | |
| `engagements` | `title`, `organization`, `clientName` (required on submit), `clientEmail?`, `verificationMethods[]` (`engagement_letter`\|`client_deliverable`\|`mail_confirmation_pdf`\|`newsletter_transaction_update`\|`other`), `verificationMethodOther?`, `year`, `url`, `isVerified`, `proofAttachments[]` | `clientName` is null only on legacy/seeded rows; `clientEmail` is owner/admin-only on read |
| `qualifications` | `name`, `year` | **confirmed distinct from `credentials`** — no issuing body, no verification flag |
| `credentials` | `name`, `issuingBody`, `year`, `isVerified` | per-item verification flag lives inside the jsonb object — no per-item admin query/index need today, only ever read back as part of the whole profile |
| `testimonials` | `quote`, `clientName`, `clientTitle`, `clientCompany`, `clientEmail?` (owner/admin-only on read, for random verification — 2026-10-21), `serviceName`, `occurredOn` (ISO date string), `isVerified` | `occurredOn` is a real date, not the prototype's free-text `"March 2026"` — format at render time. No `rating`/star field — confirmed absent from every seeded testimonial; don't confuse with the unrelated Peer Connect post-meeting rating. |
| `awards` | `title`, `issuingBody`, `year`, `description`, `isVerified`, `proofAttachments[]` | |
| `keyClients` (`key_clients` column) | `name`, `logoUrl`, `isVerified`, `proofAttachments[]` | reconciles the two logo sources noted above into one field. Max 20 per member. |

**Per-item `isVerified` (2026-10-10).** Every list section's items carry `isVerified` (set by the admin's per-item decision: `approved_verified` = true, `approved_hygiene` = false; application-derived work history/education are true). **`proofAttachments` now persist on live items** (engagements, testimonials, awards, key_clients) so a post-approval edit can prefill them; they are exposed by `GET /v1/members/:slug` only to the owner and admins, never to other viewers. Items edited by the member keep their `id` (the payload may carry the live `id`).

`qualifications` and `credentials` have no self-edit or admin-write endpoint yet (not in
`MemberEditSection`, not in `UpdateAdminMemberDto`) — that gap predates this change and carries
forward unchanged, just as unused `jsonb` columns instead of unused tables.

### `member_profile_edits` — the self-edit moderation queue

Replaces the prototype's two redundant `localStorage` keys (`PROFILE_EDITS` + `PROFILE_OVERRIDES` —
an "override" is just the payload of the latest `verified` edit for that member+section) with one
table — a legitimate simplification, not a shortcut being flagged.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `member_id` | FK | |
| `section` | enum (`headline_bio`, `contact`, `engagements`, `education`, `work_experiences`, `key_clients`, `testimonials`, `awards`) | |
| `payload` | jsonb | shape varies by section |
| `proof_file_url`, `proof_link` | text, nullable | only used for the `education`/`work_experiences` batch-proof case (see below) |
| `status` | enum `pending`\|`verified`\|`rejected` | |
| `review_note` | text, nullable | |
| `item_reviews` | jsonb, nullable | Per-item admin decisions for array sections: `[{ index, decision: 'approved_verified'\|'approved_hygiene'\|'rejected', reason }]` (`index` into the immutable `payload`). Null for `headline_bio`/`contact`, whole-edit reviews, and pending rows. |
| `reviewed_by` | FK → `profiles.id`, nullable | |
| `reviewed_at` | timestamptz, nullable | |
| `submitted_at`, `created_at`, `updated_at` | timestamptz | |

**Status conventions (2026-09-27, no schema change):** at most one `pending` row per
`member_id` + `section` — a new submission closes older pending rows as `rejected` with
`review_note = 'Replaced by a newer submission.'` and `reviewed_by = null` (a null reviewer on a
rejected row means "replaced", not an admin decision). A real rejection always has `reviewed_by`
set and a non-blank `review_note`, which the member sees on their profile. On approval of a
`key_clients` edit, each item's `logoUploadPath` (private `member-proofs` path) is copied into the
public `application-assets` bucket under `members/<memberId>/client-logos/` and replaced by a
public `logoUrl` in the live `key_clients` column.

**Proof requirement varies by section — confirmed from the actual save logic, not assumed:**
`headline_bio`/`contact` need no proof at all; `education`/`work_experiences` need one shared proof
for the whole batch submission (the `proof_file_url`/`proof_link` columns above); `engagements`/
`testimonials`/`awards`/`key_clients` need proof (or, for `key_clients`, a logo asset) per item,
embedded directly inside each element of the `payload` array — which is why `payload` stays `jsonb`
rather than becoming more structured columns.

For `engagements`/`testimonials`/`awards`, that per-item proof is `proofAttachments?:
{type: 'file'|'link', url: string, label: string}[]` (`ProofAttachment` in
`packages/shared-types/member.ts`) — a member can attach any mix of multiple files and links to a
single item, not just one of the two. (An earlier build of the self-edit UI only wired up one
shared file-or-link widget for the whole modal, same shortcut the static prototype itself takes —
that's now fixed to match this per-item design rather than left as a divergence.) `url` is a
Storage object path for `type: 'file'` (from `POST /v1/members/:id/uploads`, one call per file) or
the pasted URL for `type: 'link'`; `label` is the display text (original filename, or the link
itself). `proofAttachments` is stripped out when an approved edit is written into the live
`member_profiles` column (see below) — it's moderation evidence, never part of the public profile.

On approval, `payload` becomes the live value for that member+section: for the array-shaped
sections, the matching `jsonb` column on `member_profiles` is rebuilt in a single `UPDATE` from the
payload **per item** (2026-10-10): accepted items are written (id kept if the payload item carried a live `id`, else freshly generated; `isVerified` per decision), a rejected item falls back to its live version (or is dropped if it was new), live items the member left out are removed, and if every item is rejected the live column is untouched; for `headline_bio`/`contact`, the
matching `member_profiles` columns are overwritten directly. This is a deliberate whole-section-
request workflow (the admin reviews one edit request at a time, deciding per item for array sections) — keep it
as-is, it's not a prototype shortcut.

**Proof is optional for members everywhere (2026-10-10).** No submission is rejected for missing proof. Proof only gates the *verified* outcome: the admin can approve an item `approved_verified` only if it has proof (item `proofAttachments`, or for `education`/`work_experiences` the edit-level `proof_file_url`/`proof_link`).

**A real shortcut, flagged rather than reproduced:** the prototype's self-edit UI collapses every
array item down to one free-text line on save (`parseRowText`, `member-profile.html:2345-2355` —
literally `{ description: text }` for everything except testimonials/awards), losing the structured
fields on edit. The backend contract here accepts the same structured payload the base data already
uses — a future frontend session should build a real structured edit UI, not carry the flattened
one forward.

### Design decisions — divergences from the static prototype

- **Full profile detail requires sign-in** (`GET /v1/members/:slug`) even though the directory list
  itself (`GET /v1/members`) is public — a deliberate product decision (the prototype's own
  auth-wall on this page reads more as an engagement/signup gimmick than a real privacy need, but
  the call was made to keep it gated rather than remove it).
- **`admin_role` is server-checked**, not trusted from any client-asserted value — same
  fresh-DB-read posture `RolesGuard` already uses for the plain `admin` role, extended one level
  deeper. See `apps/backend/src/auth/guards/admin-permission.guard.ts`.
- Dashboard's "Referrals" count and gamified goal (`"2/5"`) — confirmed zero backing logic anywhere
  in the prototype, purely decorative mock data (`dashboard.html:352`). Explicitly dropped, not
  built.
- "Schedule a Call" — the prototype's own code comment confirms this is frontend-preview-only,
  pilot-gated to one member, no backend wiring intended (`member-profile.html:1968-1969`). Not a
  shortcut to reverse-engineer.

### Not built yet (explicitly deferred)

- File/proof upload itself — this migration adds the columns to receive a Supabase Storage path
  (`proof_file_url`, per-item `proofFile`-shaped fields inside `payload`, each `key_clients` item's
  `logoUrl`), but the signed-upload-URL endpoint and the Storage bucket configuration are the
  `apps/backend/src/members/` module's job, not the migration's — see `docs/rest-api.md`.
- The admin approve/reject write path for `member_profile_edits` (replace-child-rows-on-approval
  logic) — schema is ready; confirm against `docs/rest-api.md` whether the endpoint landed in the
  same session.
- Promoting an approved `membership_applications` row into a real `member_profiles` row (flips
  `profiles.role` to `member`) — still blocked on the applications-side admin-review endpoint,
  itself still deferred (see that section above).

## Consultations (`supabase/migrations/0004_tables.sql`)

**✅ Applied to the dev database:** the `requester_name`/`requester_contact_email`/
`requester_phone` columns and the `consultation_messages` table (both below, for reference —
already live, don't re-run).

```sql
alter table public.consultation_requests
  add column requester_name text not null,
  add column requester_contact_email text not null,
  add column requester_phone text not null;
```

```sql
create table public.consultation_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.consultation_requests (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create index consultation_messages_request_id_idx on public.consultation_messages (request_id, created_at);

alter table public.consultation_messages enable row level security;

create policy consultation_messages_select_participant
  on public.consultation_messages for select
  using (
    exists (
      select 1 from public.consultation_requests cr
      where cr.id = request_id
        and (cr.requester_id = auth.uid() or cr.member_id = auth.uid())
    )
  );
```
(Historical snippet — the live policy is `to authenticated` with `(select auth.uid())`, see
"Conventions" under Identity & Auth.)

**⚠️ Pending: the migration below has NOT been applied yet.** Safe — no backfill needed
(pre-production):

```sql
alter table public.consultation_requests
  add column rating smallint check (rating between 1 and 5);
```

Then regenerate types for real: `cd apps/backend && pnpm gen:types` (needs `SUPABASE_DB_URL` set
to the project's direct Postgres connection string — Project Settings → Database → Connection
string — which isn't configured yet; this can't be run until that's filled in) — this replaces the
provisional hand-edits currently in `apps/backend/src/supabase/database.types.ts` (see the
comments there).

**⚠️ This one breaks the whole feature, not just the rating endpoint.** `rating` was added to
`ConsultationsRepository`'s shared `CONSULTATION_COLUMNS` list — the same column set every
consultation read/write uses (`findById`, `findByRequesterId`, `findByMemberId`, `findAll`,
`insert`, `updateStatus`, `updateRating`). Until the column above is applied, **every** consultation
endpoint returns `500` against a live database, including the ones that were already working
(`/mine`, `/received`, creating a request, updating status) — apply this migration immediately
after deploying this change, not at your convenience.

### `consultation_requests`

Created ahead of any API work in the initial schema migration (see the "live database vs.
migration file drift" note above) — this session adds the real contract on top of it.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | PK |
| `requester_id` | `uuid not null` | FK → `profiles.id`, cascade delete |
| `member_id` | `uuid not null` | FK → `profiles.id`, cascade delete |
| `requester_name` | `text not null` | **New.** Collected on the request form — independent of the requester's account profile, since the prototype's modal lets the value differ from it |
| `requester_contact_email` | `text not null` | **New.** Same reasoning — distinct from `profiles.email` |
| `requester_phone` | `text not null` | **New.** Distinct from `profiles.phone` |
| `service_id` | `uuid` | FK → `services.id`, set null on delete. Wired up by a later product requirement (service/category picker, validated against `member_services`) — exactly one of `service_id`/`custom_service_label` is set per row |
| `custom_service_label` | `text` | The "Other" free-text entry, set only when `service_id` is null |
| `subject` | `text` | **Unused**, no UI for it |
| `message` | `text not null` | The "Description of Work Required" field |
| `description` | `text` | **Unused** |
| `status` | `consultation_status enum` | `'pending' \| 'completed' \| 'declined'`, default `'pending'` |
| `scheduled_at` | `timestamptz` | **Unused** — no scheduling in this feature (see Peer Connect) |
| `response_message` | `text` | The member's required reason when transitioning `pending` → `completed`/`declined` (added by a later product requirement — not in the original design prototype). Null while `status` is `'pending'` |
| `rating` | `smallint` | **New, not yet applied (see above).** The requester's 1-5 rating of the conversation — settable only once `status` is `'completed'` (`rating` on `PATCH /v1/consultations/:id`), check-constrained to 1-5 |
| `created_at` / `updated_at` | `timestamptz not null` | — |

### `consultation_messages`

Added by a later product requirement — a free-form back-and-forth thread on a request, separate
from the one-time `response_message` reason above. Either participant can post while `status` is
`'pending'`; once the member decides, the thread closes to new messages (history stays readable)
and the requester rates the conversation (`rating` on `consultation_requests`) instead.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | PK |
| `request_id` | `uuid not null` | FK → `consultation_requests.id`, cascade delete |
| `sender_id` | `uuid not null` | FK → `profiles.id`, cascade delete. Whichever side (requester or member) wrote it — not a role column |
| `body` | `text not null` | 1–2000 chars, enforced server-side |
| `created_at` | `timestamptz not null` | No `updated_at` — append-only, no edit/delete in this feature |

### Design decisions

- **Three new `not null` text columns** (`requester_name`/`requester_contact_email`/
  `requester_phone`) added this session — the original schema-only table had no way to store the
  contact details the request-creation modal actually collects, which are independent of the
  requester's account profile (`profiles.email`/`profiles.phone`). No backfill needed
  (pre-production, zero rows existed).
- **Three columns left unused** (`subject`, `description`, `scheduled_at`) — present in the
  schema-only table ahead of any product decision; no corresponding field exists anywhere in this
  feature. Left in place (harmless, nullable) rather than dropped. (`response_message` was in this
  group at this doc's original writing but is now wired up — see the table above.)
- **`consultation_messages` added after this doc's original writing** — a later product
  requirement for genuine back-and-forth between requester and member, separate from the one-time
  `response_message` reason. See the table above.
- **`rating` added after this doc's original writing** — closes the loop on the thread above: once
  the member decides, the requester's "say something" action shifts from posting another message
  to rating the conversation 1-5. A plain `smallint` with a check constraint rather than a separate
  table — one rating per request, no history/edit trail needed.
- **`service_id`/`custom_service_label` wired up after this doc's original writing** — a later
  product requirement added a service/category picker to the request form (not in the original
  design prototype), backed by these two already-existing-but-dormant columns rather than a schema
  change. Exactly one is set per row: `service_id` when the requester picked one of the target
  member's own offered services (validated server-side against `member_services` — never trusted
  as an arbitrary `services.id`), `custom_service_label` when they chose "Other" and typed free
  text instead.
- **`GET /v1/consultations/received` is scoped to `member_id = caller.id`** — the prototype's own
  `consultation-requests.html` has no ownership filter at all (every member sees every request in
  the shared `admin-data.js` store); the real backend does not reproduce that.
- **No rate-limit table/column** — the `CONSULTATION_REQUEST_LIMIT`/`CONSULTATION_REQUEST_WINDOW_DAYS`
  window is computed at request time from `consultation_requests.created_at`, no extra schema
  needed. See `docs/rest-api.md`'s Consultations section.
- **No schema for the pending-duplicate cooldown either** — same reasoning: a query against
  existing `requester_id`/`member_id`/`status`/`created_at` columns (`findLatestPendingToMember`)
  is enough. A later product requirement, added after this doc's original writing — see
  `docs/rest-api.md`'s `POST /v1/consultations` section for the exact rule.

### Not built yet (explicitly deferred)

- Everything under the three remaining unused columns above.
- Peer Connect-style "Schedule a Call" scheduling — separate feature, own session.
- Resetting a decided (`completed`/`declined`) row back to `pending` — the admin dashboard
  prototype has a "Reset" action; no product decision has been made on whether a decided request
  should be reopenable, so no schema/endpoint support exists for it.
- Deleting a `consultation_requests` row — the admin dashboard prototype has a "Delete" action
  gated by a `deleteContent` permission; no product decision has been made on retention/deletion
  policy for this table, so no endpoint exists for it.

## Perks, Learnings & Collections — US-14

Implemented schema: `0004_tables.sql` (already applied in dev before this API session).
Seed: `0005_seed_resources.sql`: 21 coming-soon perks, 20 videos, 5 learning playlists and
5 perk stacks; `0006_seed_templates.sql`: 12 members-only templates and 3 template kits. Seeded images are bucket-relative resource-assets paths. All 62 images live in
Supabase Storage; the API expands those paths into public URLs. Local source copies and
upload helpers are deliberately not kept in the repo (`supabase/seed-assets/` is gitignored). No new schema migration was needed to complete the API.

Storage content is managed separately from source code. A fresh Supabase project must restore
or copy the `resource-assets` bucket from a Storage backup, preserving the object paths used by
`0005_seed_resources.sql`. Running SQL seeds alone does not restore image objects, and the same applies to the
private `template-files` bucket behind `0006_seed_templates.sql`. Maintain that
backup outside the Git repository; do not use the development bucket as the only backup.

- **perks**: UUID PK; unique slug; product name/category/tagline/description/products; public
  website/logo/cover; separate nullable user/member offer text, coupon code and redemption URL;
  coming_soon/live status; terms/expiry; featured/order/active flags; `is_growxq` (bool, default
  false — GrowXQ's own product, shown as a card under "GrowXQ products" on the Tools page; added
  2026-12-12, `0021_perk_categories_and_growxq.sql`); timestamps. `category` (single, checked
  against six values) is the primary category only: a perk's full set of categories is the
  `perk_category` collections that contain it. DB checks enforce
  HTTPS URLs and that any tier's non-null offer has a code or redemption URL. The API additionally
  checks blank values, requires offer text for redemption details and requires at least one valid
  tier before publishing live.
- **learnings**: UUID PK; title/summary; youtube/file provider and confidential HTTPS video URL;
  own-copy thumbnail; channel/duration/category/level/audiences; auto/open/members access;
  featured/order/active flags; `is_original` (bool, default false — a GrowXQ-produced video, shown
  under "GrowXQ Specials"; added 2026-11-30, `0011_learning_originals.sql`); generated English
  search tsvector and timestamps. Public queries never return video URLs to unauthorized viewers. `auto` is client-open only for the first
  stored video ID of an active learning_playlist. Five seeded videos qualify.
- **collections**: UUID PK; learning_playlist/perk_stack/template_kit/perk_category kind (`perk_category`
  added 2026-12-12 in `0021`: Tools-page categories, one perk in several; seeded with the six
  former category values and backfilled from each perk's `category`); unique `(kind, slug)`;
  title/description/audiences; ordered `item_ids uuid[]`; cover/order/active flags; timestamps.
  Empty arrays are valid. Array order is playback/display order. The API validates UUIDs against
  the correct table on every write; kind cannot be changed after creation. Full-array updates
  are last-write-wins. Inactive children are withheld publicly, not removed from the stored array.

`collections_prune_item()` in `0003_functions.sql` runs AFTER DELETE on perks and learnings,
removing deleted IDs from all arrays transactionally. Arrays do not carry foreign keys; API
validation and deletion pruning are separate protections. A concurrent reference write racing
with deletion is not FK-protected; public response assembly drops missing rows safely.

All three tables have RLS enabled, no browser policies, and all table grants revoked from anon
and authenticated. Only the backend service role accesses raw rows. Role-specific response
shaping, verified optional bearer auth and admin `manageResources` authorization live in the
Resources module. The public Storage bucket is for non-confidential images; do not place gated
videos or coupon secrets in image assets. Schema details and access rules: REST API US-14 section.
Templates and per-user progress/saves/notes are explicitly deferred.

### templates (added 2026-10-30)

Downloadable starter documents. **All members-only.** Kits are `collections` rows with
`kind = 'template_kit'` (the kind check now allows `learning_playlist`, `perk_stack`,
`template_kit`), so no extra table.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `slug` | text unique | server-generated from `title` |
| `title`, `description` | text | |
| `category` | text check | `Audit`, `Tax`, `Legal`, `Corporate & compliance`, `Practice management` |
| `highlights` | text[] | short "what's inside" bullets |
| `file_type` | text check | `docx`, `xlsx`, `pptx`, `pdf` |
| `file_path` | text | object path in the **private** `template-files` bucket (`starter/…` seed files, `uploads/<uuid>.<ext>` admin uploads). Never returned to non-admins |
| `file_name` | text | download name (`Content-Disposition`) |
| `file_size_bytes` | int > 0 | |
| `preview_image_url` | text, nullable | public teaser image path in resource-assets (`templates/previews/<slug>.jpg`) |
| `audiences` | text[] ⊆ tax/legal/audit | |
| `is_featured`, `sort_order`, `is_active` | | |
| `search_tsv` | tsvector, generated | title + description; not indexed (index dropped 2026-10-30 — nothing reads it yet; add `using gin (search_tsv)` with the planned library search) |
| `created_at`, `updated_at` | timestamptz | `set_updated_at` trigger |

RLS on, all grants revoked from `anon`/`authenticated`; `collections_prune_item()` also fires on
template delete. The `template-files` bucket is private with no storage policies — files are only
reachable through 60-second signed URLs minted by the API.

## Consent Policies

Implemented schema: `0002_enums.sql` (`consent_policy_status`), `0004_tables.sql`
(`consent_policies`, plus the `membership_applications` column changes below), `0012` (drops
`file_path`). Records the current version of each of the 4 legal documents (cookie policy,
LinkedIn import consent, privacy policy, User & Member Agreement — slug `user-agreement`), so the
backend can resolve the right version to record when an applicant consents. The documents' text
lives in the frontend (`apps/frontend/lib/legal/`, pages at `/legal/<slug>`); until 2026-11-30 it
was PDFs in the private `User-Aggrement` Storage bucket.

- **consent_policies**: UUID PK; `slug` text unique (`cookie-policy`, `import-consent-policy`,
  `privacy-policy`, `user-agreement`); `title` text; `version_id` free-text version string (e.g.
  `1.0`); `status` enum (`active`, `inactive`) — exactly one row per slug should be `active` at a
  time, admin-managed by hand (no admin UI yet, no DB-enforced uniqueness since there's no
  concurrent writer); `created_at` timestamptz. When a document's wording changes in
  `apps/frontend/lib/legal/`, add a new row for the new version and set the old one `inactive`.
- RLS on (`consent_policies_select_all`, `using (true)`) as defense-in-depth only, same shape as
  `service_lines`/`categories` — all table grants are revoked from `anon`/`authenticated`, so
  every real read goes through the backend's service-role client.

**`membership_applications` declaration columns** (one per wizard consent checkbox — see
`docs/rest-api.md`'s Membership Applications section for how they're populated):
- `terms_version_agreed`, `privacy_version_agreed`, `background_check_consent` — all `text`,
  nullable. Each holds the exact `consent_policies.version_id` that was `active` the moment the
  applicant submitted (resolved server-side, never trusted from the client, one batched query
  for all three) — `NULL` means the application hasn't reached submission yet; non-null means
  submitted, at that exact version. `background_check_consent`'s checkbox text also covers the
  Cookie Policy — that document (not "background check" itself, which has no document of its
  own) is what this column's version refers to; it has no separate column. (Converted from
  `boolean` 2026-11-05; existing `true` rows were backfilled to `'1.0'`, the only version that
  has ever existed for that document.)
- `linkedin_import_consent` — `text`, nullable. Same pattern, but optional (no submission gate)
  and resolved as soon as the applicant ticks it in step 1, not only at final submission — `NULL`
  means declined/not yet consented, a version string means consented at that version. (Also
  converted from `boolean` 2026-11-05, same backfill.)

## Email engine

Email **content** lives in Resend as published templates (designs in `docs/email-templates/`);
these tables only decide when and to whom, and keep the queue and history. Schema is in
`0002_enums.sql` (`email_message_status`), `0003_functions.sql` and `0004_tables.sql` under the
current pre-production convention. All three tables have RLS enabled, no browser policies and no
anon/authenticated grants; only the backend's service role reads or writes them.

| Table | Purpose / principal columns |
|---|---|
| `email_automations` | Fixed text key (`AutomationKey` in `apps/backend/src/email/automations.ts`); name/description; `resend_template` (id or alias of a published Resend template, `^[A-Za-z0-9_-]{1,100}$`); enabled; updated_by/updated_at |
| `email_messages` | UUID id; `automation_key` FK; `resend_template` snapshot (retargeting an automation doesn't rewrite history); optional recipient_profile_id; lower-case to_email; resolved template `variables` JSON (`NAME`, `SITE_URL`, …); unique optional idempotency_key; status; next_attempt_at; attempts; claimed_at; claim_count (claims of the current attempt, capped at 6); manual_retries (admin retries; selects a fresh provider idempotency key); provider_message_id; last_error; sent_at/delivered_at; created_at |
| `email_suppressions` | Lower-case email PK; reason (`bounced`/`complained`/`manual`); created_at |

Message statuses: `queued`, `sending`, `sent`, `delivered`, `bounced`, `complained`, `failed`,
`cancelled`, `suppressed`. The due queue has a partial index on `next_attempt_at`; provider ids,
automation keys, recipients, addresses and descending creation time are indexed. Profile deletion
nulls `recipient_profile_id` while preserving delivery history.

Service-role-only RPCs:

- `email_claim(p_limit=50, p_lease='5 minutes')` → `(id, claimed_at)[]`; due or expired-lease rows,
  `FOR UPDATE SKIP LOCKED`; returns a fencing timestamp. Worker completion checks both status and
  this exact timestamp so a stale worker cannot overwrite a newer claim. Increments `claim_count`;
  a lease that has expired with `claim_count` ≥ 6 is set to `failed` ("Delivery state unknown")
  instead of reclaimed.
- `email_apply_event(p_provider_id, p_status, p_suppress, p_at, p_email default null)` → void;
  serializes status changes and suppression insertion in one transaction; complaints outrank
  bounces, which outrank delivery. Suppresses `p_email` (the provider-reported recipient) even
  when no message has that provider id.

Seeds (`0004_tables.sql`): three automations — `founding_application_submitted` →
`founding-seat-held` (enabled), `application_submitted` → `application-received`,
`renewal_due_soon` → `renewal-due-soon` (both disabled). Added in `0010_application_decision_emails.sql`:
`application_approved` → `application-approved`, `application_rejected` → `application-rejected`
(both disabled — `PATCH /v1/admin/applications/:id` enqueues one or the other on every
approve/reject once an admin turns them on). Added in `0017_application_send_back.sql`:
`application_sent_back` → `application-sent-back` (initially disabled). Reruns preserve admin settings. The aliases
must exist as published templates in Resend. Template images are served by the frontend from
`apps/frontend/public/brand/email/` and referenced as `{{{SITE_URL}}}/brand/email/…`.


## AI interviewer (`supabase/migrations/0015_ai_interviews.sql`)

The first post-go-live migration, extended in place (same file, additive, idempotent) for v2 —
verification scoring and sub-tags. All tables have RLS enabled with no policies and no browser
grants; only the backend's service role reads or writes them. Contract and behaviour:
`docs/rest-api.md` "AI interviewer".

**Layout rule (hybrid):** a real column for anything the database must enforce, filter, index or
join on (identity, the status machine, the once-only rule, timestamps, worker claims, the search
summary, verification). JSONB for AI-shaped documents that will evolve (`plan`, `state`, `drafts`,
`ledger`). Each document carries its own version and is validated in code
(`apps/backend/src/interviews/brain/types.ts`, `packages/shared-types/interview.ts`) before it's
written, so new AI fields need no migration. The admin-only `assessment` column from v1 was
dropped — verification detail now lives in `interview_scorings.result` (below), which is scoped
and typed (`InterviewScoringResultDto`) rather than a loose admin-only blob.

Enum `interview_status`: `ready` (created/planned, never connected — also restored when a call ends with no time used and no turn, e.g. the voice provider refused it) → `in_progress` →
`interrupted` (dropped before wrap-up; reconnect allowed until `reconnect_until`) → `processing` →
`completed` | `failed`; plus `voided` (admin granted a redo; kept for history).

### `member_interviews`

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `member_id` | uuid FK → `member_profiles(profile_id)` on delete cascade | |
| `status` | `interview_status`, default `ready` | |
| `consent_version`, `consent_at` | text / timestamptz, not null | consent copy accepted at start |
| `elapsed_seconds` | int ≥ 0, default 0 | summed call durations across connections; drives the `maxSeconds` cap (1020s / 17 min) |
| `reconnect_until` | timestamptz | set when `interrupted` (+24 h) |
| `ended_at` | timestamptz | |
| `plan` | jsonb | `InterviewPlan`: objectives (kind, priority, seed questions, facts, budget), known facts, ≤ 2 confirm facts, opening |
| `state` | jsonb object, default `{}` | live state: facts board, current/done objectives, modes (anonymise clients, short on time), engagement, analyst guidance, extension offer/answer, wrap-up turns |
| `state_version` | int | optimistic-concurrency counter for `state` writes (analyst vs. turn engine) |
| `drafts` | jsonb | headline/bio, new engagements, key clients, in the member-edit section shapes |
| `ledger` | jsonb | **v2.** `ClaimLedger` (backend `brain/types.ts`): every claim raised during the interview, its signals and probing state — the scorer's primary input, admin-only |
| `audio_opt_in` | boolean, default `false` | **v2.** member's choice at start to keep the call recording after scoring; `false` deletes it |
| `verified_at` | timestamptz | **v2.** set when the current scoring evidenced at least one claim (`isVerified` in `brain/scoring.ts`); null = not (yet) verified. Drives `MyInterviewDto.verified` / `MemberDto.interviewVerified` |
| `llm_usage` | jsonb object, default `{}`, check `jsonb_typeof = 'object'` (`member_interviews_llm_usage_check`, added on the alter path too) | **v2.** per-model-role token counters (`{ turn: { calls, input, output, cached }, scorer: {...}, ... }`), updated atomically by `interview_add_llm_usage()` (below) — admin-only |
| `summary` | text ≤ 1500 | redacted interview summary for search |
| `summary_status` | text: `pending` / `approved` / `hidden` | member approves; admin hides |
| `extract_attempts`, `extract_claimed_at`, `failure_reason` | | worker claim bookkeeping |
| `created_at`, `updated_at` | timestamptz | `set_updated_at` trigger |

Indexes: **`member_interviews_one_per_member` — unique `(member_id) where status <> 'voided'`.
This is the once-only rule.** Also `(status, updated_at desc)` for the worker and the admin list.

### `member_interview_connections`

One row per ElevenLabs conversation; a reconnect adds a row on the same interview.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `interview_id` | uuid FK on delete cascade | |
| `session_token_hash` | text unique | sha-256 of the token issued for this connection; the custom-LLM endpoint and the webhook find the connection by it |
| `session_token_expires_at` | timestamptz | connection start + remaining budget + 5 min |
| `elevenlabs_conversation_id` | text unique | reported by the browser on connect (`POST /v1/interviews/me/connection`) or set by the transcription webhook (dedupe key) |
| `first_turn_at` | timestamptz | first Custom LLM turn of this connection — proof the call reached ElevenLabs; a connection without it after 2 minutes is closed without using time |
| `started_at`, `ended_at`, `duration_seconds` | | |
| `transcript` | jsonb array | `{ role: 'agent'|'user', message, timeInCallSecs }[]` from the signed webhook |
| `audio_path` | text | object path in `interview-audio` (`{interviewId}/{connectionId}.mp3`); null when `audio_opt_in` was false (never written) |
| `transcript_received_at`, `audio_received_at` | timestamptz | |

Partial index `member_interview_connections_open_idx (started_at) where ended_at is null` serves
the worker's sweep of connections still open after their call should have ended.

### Enum `facet_kind`

`jurisdiction`, `instrument`, `work_type`, `forum`, `client_type`, `industry`, `scale`, `volume` —
the eight sub-tag dimensions a service's evidence can be qualified by. `jurisdiction`,
`work_type`, `client_type`, `scale`, `volume` and `industry` are **closed** (seeded once, the
interview never adds to them — `CLOSED_FACETS` in `apps/backend/src/interviews/brain/normaliser.ts`);
`instrument` and `forum` are **open** (an unmatched term from the interview becomes a `candidate`).

### `interview_scorings`

One row per scorer run for an interview; re-scoring (admin `rescore`) adds a row rather than
overwriting.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `interview_id` | uuid FK → `member_interviews(id)` on delete cascade | |
| `rubric_version` | text | from `Scorer.RUBRIC_VERSION` |
| `model` | text | the model that produced this run |
| `result` | jsonb object | `InterviewScoringResultDto` — claims (per-claim evidence level E3–NP, signals, facets, technical notes, credited/candidate service ids), adjacent services, search terms, interview quality. Admin-only, never returned to the member |
| `is_current` | boolean, default `true` | exactly one `true` row per interview (partial unique index below) |
| `created_at` | timestamptz | |

Lifecycle: one call to `interview_store_scoring()` (below) — a single transaction — clears every
other row for the interview to `is_current = false`, inserts the new row as `true`, supersedes the
interview's still-`open` flags from any other scoring, and deletes its still-`proposed` evidence
from any other scoring. `findCurrentScoring` is a plain `is_current = true` read with no fallback:
the swap is atomic, so "no row flagged current" can't happen.
Index: **`interview_scorings_one_current` — unique `(interview_id) where is_current`.**

### `facet_values`

The sub-tag vocabulary, shared across all members.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `facet` | `facet_kind` | |
| `label` | text, 1–120 chars | display label |
| `slug` | text, `^[a-z0-9]+(-[a-z0-9]+)*$` | unique with `facet` |
| `status` | text: `canonical` / `candidate` / `rejected`, default `canonical` | |
| `aliases` | text[], default `{}` | lower-cased match strings (`normaliser.ts`'s `matchFacetValue`) |
| `source_count` | int ≥ 0, default 0 | distinct members who produced this value (see `facet_value_sources`) |
| `created_at`, `updated_at` | timestamptz | |

Lifecycle: seeded rows start `canonical`. An interview's unmatched open-facet term starts
`candidate`; `facet_value_add_source()` (below) promotes it to `canonical` once 3 distinct members
have produced it, or an admin can promote/reject it directly via `PATCH /admin/facet-values/:id`.
Only `canonical` values are attachable to a proposal (`resolveFacets` in
`interview-scoring.service.ts`); a `candidate` is recorded as a source but never attached.

### `facet_value_sources`

| Column | Type | Notes |
|---|---|---|
| `facet_value_id` | uuid FK → `facet_values(id)` on delete cascade | |
| `member_id` | uuid FK → `member_profiles(profile_id)` on delete cascade | |
| `created_at` | timestamptz | |

PK `(facet_value_id, member_id)` — one row per distinct member, which is exactly what
`facet_value_add_source()`'s count-to-3 rule reads.

### `member_service_evidence`

One row per member×service the interview found evidence for — the ranking input and the gate for
sub-tags on that service.

| Column | Type | Notes |
|---|---|---|
| `member_id` | uuid FK → `member_profiles(profile_id)` on delete cascade | |
| `service_id` | uuid FK → `services(id)` | |
| `interview_id` | uuid FK → `member_interviews(id)` on delete cascade | |
| `scoring_id` | uuid FK → `interview_scorings(id)` on delete cascade | |
| `role` | smallint, 0–5 | the scorer's role-strength call for this service |
| `evidence` | text: `E3`/`E2`/`E1`/`E0`/`EX`/`NP` | evidence level (recomputed in code from signals; `InterviewClaimScoreDto.evidence`) |
| `recency_year` | int, 1950–2100, nullable | |
| `evidence_summary` | text, 1–400 chars | member-facing summary; rewritable by the member (≥ 20 chars once rewritten) or admin |
| `status` | text: `proposed` / `member_approved` / `active` / `rejected`, default `proposed` | |
| `created_at`, `updated_at` | timestamptz | |

PK `(member_id, service_id)` — **one evidence row per service per member**; a re-score or a new
interview upserts in place via `interview_upsert_service_proposal()` (below), it never appends.
Index `(interview_id)`. After a re-score, `interview_store_scoring()` (below) — in the same
transaction as the `is_current` swap — deletes the interview's still-`proposed` rows whose
`scoring_id` is not the new scoring's (their proposed sub-tags cascade); acted-on rows stay. A row
can also be created directly as `active` by an admin accepting a service the scorer never proposed
(`PATCH /admin/members/:memberId/subtags`, seeded from the claim in the current scoring that covers
the service, via `interview_admin_decide_subtags()` below).

Which claims become proposals (`brain/scoring.ts buildProposals`): probed, role R2+, evidence
E1–E3, at least one quote-verified `supports` signal, a non-empty redacted summary, and **no
review flag of any reason** on the claim (spec §7.2).

Lifecycle: `proposed` (fresh from scoring) → `member_approved` (member reviewed via
`PATCH /interviews/me/subtags`) → `active` (admin accepted) or `rejected` (admin rejected). The
admin decision endpoint doesn't require the member step first — it can act directly on `proposed`
evidence. Only `active` evidence reaches the public profile (`MemberDto.serviceSubtags`) and the
search card's "Interview evidence:" line.

### `member_service_subtags`

The sub-tag values attached to one member×service's evidence.

| Column | Type | Notes |
|---|---|---|
| `member_id`, `service_id` | uuid | composite FK → `member_service_evidence(member_id, service_id)` on delete cascade |
| `facet_value_id` | uuid FK → `facet_values(id)` on delete cascade | |
| `status` | text: `proposed` / `member_approved` / `active` / `rejected`, default `proposed` | kept in step with the parent evidence row's status through the same request, not by a trigger |
| `created_at` | timestamptz | |

PK `(member_id, service_id, facet_value_id)`.

### `interview_review_flags`

Admin review queue for claims the scorer couldn't fully support. Nothing here acts automatically
— a flag only ever changes status via an admin's explicit decision.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `interview_id` | uuid FK → `member_interviews(id)` on delete cascade | |
| `member_id` | uuid FK → `member_profiles(profile_id)` on delete cascade | |
| `scoring_id` | uuid FK → `interview_scorings(id)` on delete cascade | |
| `claim_id` | text | the ledger claim this flag is about |
| `claim_text` | text | |
| `service_ids` | uuid[], default `{}` | |
| `reason` | text: `unsupported` / `contradicted` / `anchor_conflict` / `firm_level_on_selected` / `technical_unverified` | |
| `evidence` | jsonb array, default `[]` | `{ label, turn, quote }[]` — the quotes/turns backing the flag |
| `status` | text: `open` / `dismissed` / `confirmed` / `superseded`, default `open` | |
| `resolution_note` | text, ≤ 1000 chars, nullable | |
| `resolved_by` | uuid FK → `profiles(id)`, nullable | |
| `resolved_at` | timestamptz, nullable | |
| `created_at`, `updated_at` | timestamptz | |

Unique `(scoring_id, claim_id, reason)` — `insertFlags` upserts on that key, so re-scoring never
duplicates an already-raised flag. Lifecycle: `open` → `dismissed` or `confirmed` (admin,
`resolution_note` optional, `resolved_by`/`resolved_at` set) — **or** `open` → `superseded`,
set automatically by `interview_store_scoring()` (below) in the same transaction as a re-score's
`is_current` swap, for any `open` flag whose `scoring_id` is no longer the interview's current
scoring. `superseded` is terminal (never resolved; `resolveFlag` 409s `INTERVIEW_FLAG_NOT_OPEN` on
anything that isn't `open`, superseded included). Index `(status, created_at desc)`. Both flag
listings (`listFlags`, `listFlagsForInterview`) are now plain selects — `superseded` replaced the
v2 query-side embed filter that used to hide a re-scored interview's stale open flags; `listFlags`'
own `status` filter does the hiding (`status=open` no longer returns superseded rows), and
`listFlagsForInterview` deliberately returns every status, superseded included, as that
interview's full history.

### `service_anchor_entries`

Optional "could a bluffer fake this?" reference bank per service, authored by domain experts
(loaded by SQL for now — no admin UI yet). Feeds both the scorer prompt and `buildFlags`'
`anchor_conflict`/`technical_unverified` reasons.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid PK | |
| `service_id` | uuid FK → `services(id)` on delete cascade | |
| `deliverables`, `instruments`, `tools` | text[], default `{}` | |
| `practitioner_detail` | text, 1–2000 chars | what a genuine practitioner would know |
| `bluff_answer` | text, 1–2000 chars | the kind of answer a bluffer gives instead |
| `created_at`, `updated_at` | timestamptz | |

Index `(service_id)`.

### Functions

- **`interview_add_llm_usage(p_interview_id, p_role, p_input, p_output, p_cached)`** — `security
  definer`, service-role only. Atomically merges one model call's token counts into
  `member_interviews.llm_usage -> p_role`. Called by the turn engine and tracker on every LLM
  call (`InterviewsRepository.addLlmUsage`), concurrently, hence the atomic `jsonb_set` rather
  than a read-modify-write from the app.
- **`facet_value_add_source(p_facet_value_id, p_member_id)`** — `security definer`, service-role
  only. Inserts the `(facet_value_id, member_id)` source row (no-op if already present), recomputes
  `source_count`, and promotes `candidate` → `canonical` once the count reaches 3. Called from
  `InterviewResultsRepository.addFacetSource`, itself called by the scoring service for every
  facet term it resolves.
- **`interview_upsert_service_proposal(p_member_id, p_service_id, p_interview_id, p_scoring_id,
  p_role, p_evidence, p_recency_year, p_summary, p_facet_value_ids)`** — `security definer`,
  service-role only. Upserts the `member_service_evidence` row and replaces its
  `member_service_subtags` rows in one statement, **unless** the existing row is already `active`
  or `member_approved`, or is `rejected` **and belongs to the same `interview_id`** (returns
  `false` and leaves it untouched) — a re-score never clobbers or resurrects a decision the member
  or an admin already made. A `rejected` row from an earlier interview is replaced: a redo
  interview may propose that service again. Called from
  `InterviewResultsRepository.upsertProposal`, once per service the scoring credited.
- **`interview_store_scoring(p_interview_id, p_rubric_version, p_model, p_result)`** — `security
  definer`, service-role only, returns the new scoring's `uuid`. One transaction: clears every
  other `interview_scorings` row for the interview to `is_current = false`, inserts the new row as
  `true`, supersedes the interview's still-`open` `interview_review_flags` from any other scoring,
  and deletes its still-`proposed` `member_service_evidence` from any other scoring (sub-tags
  cascade). Called from `InterviewResultsRepository.insertScoring` — the v2.1 follow-up that
  replaced a 3-statement insert-then-swap sequence plus a separate `deleteStaleProposals` call
  after re-scoring, now that this table set was approved to change.
- **`interview_member_approve(p_member_id, p_interview_id, p_edits)`** — `security definer`,
  service-role only. `p_edits`: jsonb array of `{ serviceId, removeFacetValueIds: uuid[],
  evidenceSummary: text|null }`. One transaction: locks and reads the member's `proposed`
  `member_service_evidence` rows for the interview, raises `INTERVIEW_SUBTAGS_NOT_PROPOSED`
  (writing nothing) if any edit's `serviceId` isn't one of them, applies the per-service sub-tag
  deletes and summary rewrites, then flips those services' `member_service_subtags` and
  `member_service_evidence` to `member_approved`. Called from
  `InterviewResultsRepository.memberApprove`, which maps the raised message to the `400` NestJS
  exception of the same code.
- **`interview_admin_decide_subtags(p_member_id, p_decisions, p_seed_evidence)`** — `security
  definer`, service-role only. `p_seed_evidence`: jsonb array of `{ serviceId, interviewId,
  scoringId, role, evidence, recencyYear, summary }` — rows TypeScript already resolved from the
  current scoring for `accept: true` services with no evidence row yet; inserted `active`, `on
  conflict do nothing`. `p_decisions`: jsonb array of `{ serviceId, accept, addFacetValueIds:
  uuid[], removeFacetValueIds: uuid[] }`. One transaction: inserts the seeds, verifies every
  decision's `serviceId` now has a `member_service_evidence` row for the member (raises
  `INTERVIEW_EVIDENCE_NOT_FOUND`, writing nothing else, if not), then per decision: evidence status
  → `active`/`rejected`, removed sub-tags deleted, remaining sub-tags set to the same status, and
  (when accepted) any added facet values inserted `active`. Called from
  `InterviewResultsRepository.adminDecideSubtags`, which maps the raised message to the `404`
  NestJS exception of the same code.

### Storage and triggers

- Bucket **`interview-audio`**: private, `audio/mpeg` only, 40 MB limit, no `storage.objects`
  policies. Written by the worker only when `audio_opt_in` was true; admins get 15-minute signed
  URLs.
- **`interview_search_trg()`** (security definer, not executable by browser roles) re-enqueues the
  member's search card. It's separate from `search_trg()` so the shared function stays untouched.
  Three triggers call it:
  - `interview_search_sync` on `member_interviews`, insert/delete/update of `summary`,
    `summary_status`, `status` — the card builder appends `Interview highlights: <summary>` only
    for a `completed` interview with an `approved` summary.
  - `member_service_evidence_search_sync` on `member_service_evidence`, insert/delete/update —
    **v2.** the card builder appends `Interview evidence: <serviceName>: <summary> [<tags>]`
    entries, one per service, for `active` evidence only.
  - `member_service_subtags_search_sync` on `member_service_subtags`, insert/delete/update —
    **v2.** same reason: an accepted/rejected tag changes the evidence line's `[tags]` part.
- Seed: `email_automations` row `interview_drafts_ready` → Resend alias `interview-drafts-ready`,
  disabled until the template is published.
