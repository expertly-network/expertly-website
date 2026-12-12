# GrowXQ — REST API

Fixed contract, derived once per feature and implemented before any frontend work touches it — see
`CLAUDE.md`. Base path `/v1`. Additive changes (new optional field, new endpoint) don't need a
version bump; anything that changes an existing shape goes to `/v2`.

**Access levels** (matching `docs/auth.md`'s guard model):

| Badge           | Meaning                                                                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 🌐 Public       | No auth required (`@Public()`)                                                                                                                 |
| 🔑 Auth         | Any authenticated role                                                                                                                         |
| 🔒 Owner        | Auth, scoped to the caller's own resource                                                                                                      |
| _role_          | Auth, restricted to exactly that role (see note below)                                                                                         |
| 🛡️ _permission_ | `admin`, further restricted to an admin sub-tier that has that permission — see "Admin sub-tier permissions" under Member Directory & Profiles |

## Live/generated API docs (Swagger)

`@nestjs/swagger` generates a live, always-current view of the actual wired-up routes/DTOs at
`/api` (JSON spec at `/api-json`) on the backend — a cross-check against this hand-authored file,
not a replacement for it (this file is the _design_ contract, decided before implementation;
Swagger just reflects whatever's actually implemented right now, which can drift from this file if
they aren't both updated together).

**Off in production** (since 2026-10-29): served only when `NODE_ENV !== 'production'`, or when
`SWAGGER_ENABLED=true` is set explicitly — it hands a full map of every route, admin ones included,
to anyone with the URL.

## Errors

Every error response — validation, auth, rate limit, not found, unexpected — has one shape, produced
by the global `HttpExceptionFilter` (`apps/backend/src/common/http-exception.filter.ts`):

```json
{ "statusCode": 409, "code": "CONSULTATION_PENDING_EXISTS", "message": "…" }
```

- `code` is stable and machine-readable — clients branch on it, never on `message`. Endpoint-
  specific codes are listed under each endpoint; anything without one gets the status default:
  `BAD_REQUEST`, `VALIDATION_FAILED` (DTO validation — `message` is then an array of strings),
  `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `PAYLOAD_TOO_LARGE`,
  `UNSUPPORTED_MEDIA_TYPE`, `RATE_LIMITED`, `INTERNAL_ERROR`, `BAD_GATEWAY`,
  `SERVICE_UNAVAILABLE`, `GATEWAY_TIMEOUT` (any other status: `HTTP_<status>`).
- `429` responses also carry `retryAfterSeconds`. A few endpoints add documented extras (e.g.
  `retryAfter` on `409 CONSULTATION_PENDING_EXISTS`, `resetAt` on `429 CONSULTATION_RATE_LIMITED`). Typed as `ApiErrorResponse` in
  `packages/shared-types/errors.ts`.
- **A `5xx` `message` is never the exception's own text** (2026-10-30) — the original is only
  logged, with the request id. Codes with a fixed client-safe sentence: `AI_NOT_CONFIGURED`,
  `AI_PROVIDER_ERROR`, `AI_TIMEOUT`, `COVER_IMAGES_NOT_CONFIGURED`, `COVER_IMAGES_PROVIDER_ERROR`,
  `LINKEDIN_IMPORT_FAILED`, `DATABASE_UNAVAILABLE`; any other 5xx gets its status's generic sentence
  (`502` "Upstream service error.", `503` "Service temporarily unavailable.", `504` "Upstream
  service timed out.", else "Internal server error."). `4xx` messages are unchanged.
- Slug races: a create that loses a concurrent insert of the same slug regenerates the slug and
  retries (3 attempts); only then `409` `ARTICLE_SLUG_TAKEN` / `MEMBER_SLUG_TAKEN` (application
  approval) / `EVENT_SLUG_TAKEN` / `RESOURCE_SLUG_TAKEN`.
- Internal-only `500` codes (no client action, listed for completeness): `SEARCH_DB_ERROR` (AI
  search tables).

**Request ids** (2026-10-30): every response carries `X-Request-Id` — the caller's own
`X-Request-Id` header echoed back when it matches `^[A-Za-z0-9._-]{1,64}$`, otherwise a fresh
UUID. It appears on the API's access-log and 5xx log lines (method, path without query string,
status, duration — never headers or bodies; `/v1/health*` isn't logged). Not in CORS
`exposedHeaders` (only `X-Total-Count` is), so browser JS can't read it.

Status rules also apply where there's no `@Roles` gate: on the optional-auth resource routes
(perks, learnings, templates) a suspended account is served as a guest and a deactivated member as
a client; a deactivated member can't decide consultation requests or post in their threads
(`403 MEMBER_DEACTIVATED`).

Storage paths a client sends back (`photoUploadPath`, `logoUploadPath`, proof `url`s,
`proofFileUrl`) must be exactly a path `POST /v1/members/:id/uploads` minted for the caller —
`<memberId>/<timestamp>-<name>` — or `400 UPLOAD_NOT_OWNED`. Member edits are bounded: ≤ 50 items per array
section (`400 PAYLOAD_TOO_MANY_ITEMS`), ≤ 10 proof attachments per item, and ≤ 20 newly attached
files per edit (`400 UPLOAD_LIMIT_EXCEEDED`); only newly attached files are type/size-checked
(files already on the live profile were accepted earlier). An application holds at most 10
documents (`400 APPLICATION_DOCUMENT_LIMIT`).

Auth codes every protected route can return: `401 SESSION_MISSING` / `SESSION_INVALID` (also,
since 2026-10-30, a token not signed ES256/RS256 or without `role: "authenticated"`);
`403 ACCOUNT_SUSPENDED` (the token's `app_status` claim isn't `active` — a token without
`app_status`/`app_member_status` claims has its status read fresh from `profiles`/`member_profiles`
instead of being assumed active, and a failed lookup is also `ACCOUNT_SUSPENDED`; the optional-auth
resource routes treat such a token as a guest / deactivated member); `403 ROLE_REQUIRED`;
`403 MEMBER_DEACTIVATED` (member-only route, the caller's member profile is deactivated);
`403 ADMIN_NOT_CONFIRMED` (admin route, fresh `profiles` check failed); `403 PERMISSION_REQUIRED` (admin route, the admin's sub-role lacks the permission).

## List sizes

Paginated lists cap their page size (`GET /v1/articles` 50, `GET /v1/members` 50, AI search 20, `GET /v1/events?upcoming=false` 1000).
Every other list endpoint — admin queues, a user's own lists, resource catalogs — returns at
most **500 rows** (`MAX_LIST_ROWS`, `apps/backend/src/common/list-limits.ts`), newest first where the
list is a queue or history; the admin AI-generations log keeps its own 200.

## Rate limits

Every authenticated route is rate-limited **per user** (`RateLimitGuard`,
`apps/backend/src/common/rate-limit/`) → `429 RATE_LIMITED` with `retryAfterSeconds`. Default: 300
requests/minute. Tighter, shared buckets on the expensive or abusable routes:

| Bucket             | Routes                                                               | Limits                   |
| ------------------ | -------------------------------------------------------------------- | ------------------------ |
| `ai-draft`         | `POST /v1/articles/ai-draft`                                         | 3/min, 20/hour, 50/day   |
| `ai`               | `ai-refine`, `ai-followup-questions`, `suggest-topics`               | 10/min, 60/hour, 200/day |
| `linkedin-import`  | `POST /v1/applications/me/linkedin-import`                           | 5/hour, 10/day           |
| `cover-images`     | `GET /v1/articles/cover-images`                                      | 20/min, 200/hour         |
| `coupon`           | `POST /v1/applications/me/coupon-preview`                            | 10/min, 30/hour          |
| `application-save` | `POST /v1/applications/me`                                           | 20/min, 60/hour, 200/day |
| `upload`           | application uploads + LinkedIn photo, `POST /v1/members/:id/uploads` | 20/min, 200/day          |
| `write`            | create article, member edit, consultation + message, recommendation  | 20/min, 300/day          |

`POST /v1/search` additionally keeps its own limits (see "AI search"). Counters are in memory, i.e.
per API instance. Anonymous (`🌐 Public`) requests aren't counted: public pages are server-rendered
by the Next.js app, so all signed-out traffic reaches the API from one server IP — public endpoints
rely on capped page sizes, Next's data cache and the reverse proxy's edge rate limit instead
(`docs/deployment.md`).

## Membership applications

Backing `apps/backend/src/applications/`, `apps/backend/src/categories/`,
`apps/backend/src/services/`. Schema: `docs/database-erd.md`. Shared types:
`packages/shared-types/membership-application.ts`, `packages/shared-types/category.ts`,
`packages/shared-types/service.ts`.

### 🌐 `GET /v1/service-lines`

Since 2026-10-31 the taxonomy has three levels: **service line** (Tax, Corporate Secretarial,
Finance, Legal, Other) → **category** → **service**, from the client's taxonomy sheet (see `docs/database-erd.md`). This
returns the active tree: `ServiceLineDto[]` — `{ id, name, sortOrder, categories: CategoryDto[] }`,
lines in order, empty lines omitted. Used by the service-line ("Tax / Finance / Legal") filters.

### 🌐 `GET /v1/categories`

Returns the active category→service taxonomy tree for the application wizard's service-preference
picker, the member directory's filter, and the article authoring flow's service tagging.
`practice_areas`/`GET /v1/practice-areas` (a flat, 12-row list with a 3-value `category` enum) was
replaced outright by a real two-level `categories`→`services` taxonomy (17 categories, 138
services) — see `docs/database-erd.md`'s `categories`/`services` section and
`docs/superpowers/specs/2026-09-19-category-service-taxonomy-design.md` for the full rationale.

**Response `200`:** `CategoryDto[]` — `{ id: string, name: string, sortOrder: number, imageUrl:
string | null, isActive: boolean, serviceLineId: string, serviceLineName: string, services:
ServiceDto[] }[]`, ordered by service line, then category `sortOrder` (`serviceLineId`/
`serviceLineName` added 2026-10-31, additive). `ServiceDto` — `{ id: string,
categoryId: string, name: string, sortOrder: number, isCustom: boolean, isActive: boolean }`.
`isCustom` marks the one "<<Custom Field>>" placeholder service some categories have — selecting it
in the UI reveals a free-text input whose value is persisted as a `customLabel`/
`customServiceLabels` sidecar on whichever table references the service id (see below). `imageUrl`
is decorative-only representative art (the homepage's Categories marquee) — nullable, never blocks
rendering when absent; unlike the old `practice_areas` seed, no images are seeded for the 17
categories today.

**🛡️ Admin CRUD** (`manageTaxonomy` permission): `GET/POST/PATCH/DELETE
/v1/admin/categories[/:id]` and `POST /v1/admin/categories/:categoryId/services`,
`PATCH`/`DELETE /v1/admin/services/:id`. Deleting a category with services, or a service still
referenced by a member/article/application, returns `409` (`CATEGORY_NOT_EMPTY` /
`SERVICE_IN_USE`) rather than cascading; an unknown id is `404 CATEGORY_NOT_FOUND` /
`SERVICE_NOT_FOUND`. Bounds (2026-10-30, `400 VALIDATION_FAILED`): category/service `name` ≤ 100;
category `imageUrl` http(s) only, ≤ 2048. Category create/update take an optional `serviceLineId`
(UUID; omitted on create → the "Other" line; unknown → `400 SERVICE_LINE_NOT_FOUND`). Renaming a
category re-queues the search index for every member/article using its services.
Duplicate names (2026-12-10) are `409 CATEGORY_NAME_TAKEN` (category names are unique) and
`409 SERVICE_NAME_TAKEN` (service names are unique within their category); creating a service
under an unknown category is `404 CATEGORY_NOT_FOUND`.

**🛡️ Moving and deleting a service that's in use** (2026-12-10, `manageTaxonomy`, migration
`0020_admin_service_reassign.sql`). Rule: the admin sees who uses a service, and decides what
happens to them, before it moves or is deleted.
- `GET /v1/admin/services/:id/usage` → `ServiceUsageDto` — `{ serviceId, memberCount, members:
  { memberId, name, slug }[] (≤ 200, by name), articleCount, applicationCount, peerConnectCount,
  consultationCount, inUse }`. `inUse` = any member/article/application/Peer Connect use
  (consultation requests don't block: their FK is `ON DELETE SET NULL`). `404 SERVICE_NOT_FOUND`.
- **Move:** `PATCH /v1/admin/services/:id` takes optional `categoryId` (UUID). Members, articles,
  applications etc. move with the service (same id). The service lands last in the new category
  unless `sortOrder` is sent. Add `reassignToServiceId` (UUID, only with `categoryId`, else
  `400 REASSIGN_REQUIRES_MOVE`) for "members stay": everyone is switched to that service first,
  then the service moves with no one on it. Unknown category → `404 CATEGORY_NOT_FOUND`; a
  same-named service in the target category → `409 SERVICE_NAME_TAKEN` (checked before anyone is
  switched).
- **Delete:** `DELETE /v1/admin/services/:id?reassignTo=<uuid>`. Unused → deleted straight away.
  In use without `reassignTo` → `409 SERVICE_IN_USE` (message lists the counts). With `reassignTo`
  → everyone is switched, then the service is deleted.
- **Switching** (`admin_reassign_service()`, one transaction): member services (merged if the
  member already has the replacement), interview evidence and sub-tags (carried over; a member's
  existing evidence for the replacement wins), article tags (article `updated_at` untouched),
  Peer Connect preferences, application service preferences (priorities renumbered 1..n) and
  consultation requests. A free-text "Other" label is kept only if the replacement is also a
  custom service. AI-draft and interview-flag history keep the old id. The replacement must be
  active and not the service itself (`400 REASSIGN_TARGET_INVALID`). No member emails. The switch
  and the following move/delete are two steps: if the second fails, the service is simply left
  empty and the action can be retried.
- Moving a service (any `category_id` change) re-indexes search for its members and articles.

**🛡️ Service lines** (2026-12-10, `manageTaxonomy`): `GET`/`POST /v1/admin/service-lines`,
`PATCH`/`DELETE /v1/admin/service-lines/:id`. Every response is `AdminServiceLineDto` —
`{ id, name, sortOrder, isActive, isProtected, categoryCount }` (`GET` lists every line in
`sortOrder`, inactive ones included; `categoryCount` counts inactive categories too).
- `POST` body `{ name }` — trimmed, required, ≤ 100. Appended at the end of the order, active.
- `PATCH` body — every field optional: `name` (≤ 100), `sortOrder` (int ≥ 1), `isActive`.
- `DELETE` → `204`. Refused with `409 SERVICE_LINE_NOT_EMPTY` while the line still has categories
  (FK restrict, no cascade — move/delete them first, or deactivate the line instead).
- "Other" is `isProtected`: new categories created without a `serviceLineId` land there, so
  renaming or deleting it is `409 SERVICE_LINE_PROTECTED` (reordering/deactivating is allowed).
- Duplicate name → `409 SERVICE_LINE_NAME_TAKEN`; unknown id → `404 SERVICE_LINE_NOT_FOUND`.
- Deactivating a line hides it **and every category under it** from the public
  `GET /v1/service-lines` and `GET /v1/categories` (the admin lists still return them). It does
  not touch existing member/article/application references.

The wizard persists to the backend as the applicant moves through it — there is no
frontend-only-until-submit state anymore (see `docs/superpowers/specs/2026-08-23-member-application-form-design.md`
for the full design rationale). A `membership_applications` row starts as `status: 'draft'` on the
first save and is mutated in place across multiple calls until it transitions to `submitted`; from
then on it's treated as an immutable snapshot again, same as before this change.

### _client_ `POST /v1/applications/me`

Single write endpoint — **upsert**, not a pure-REST create. **Restricted to exactly
`role='client'`** — not expressed via `@Roles()`, since that decorator's ranked model (`admin`
satisfies a `member` check) is wrong here; enforced as an explicit check in
`ApplicationsService.saveOrSubmit()` instead. A `member`/`admin` token reaches this far (passes
the auth guard, passes body validation) and then gets a `403`, not a `401`/`400` — a deliberate
ordering: NestJS validates the request body before the controller method (and this role check)
ever runs, so a malformed body from a non-client caller surfaces as `400` first, not `403`.
Submitting does **not** require a linked LinkedIn identity: the 2026-10-29 `400
LINKEDIN_NOT_CONNECTED` check was removed 2026-12-05, so applicants who signed up with email can
submit (`docs/auth.md` Part 1b). Reviewers see `linkedinConnected` on the admin detail instead.
Draft writes are conditional on the row still being a draft: a save that races a submit or a
decision gets `409 APPLICATION_LOCKED` instead of overwriting validated fields.
Rate-limited on its own `application-save` bucket (20/min, 60/hour, 200/day — a submit with a wrong
coupon answers `COUPON_INVALID`, so without it this route would be a coupon oracle sidestepping
the coupon-preview limit; the wizard saves once per step change).

**Behavior:**

- No application yet, or the caller's most recent one is `rejected` → creates a **new** `draft`
  row from whatever fields are sent (any subset — every field is optional). A `rejected` row is
  never reused/mutated — it stays as an untouched historical record, and re-applying starts a
  fresh row, matching `app/apply/page.tsx`'s pre-existing redirect gate (which only blocks
  `submitted`/`under_review`/`approved`, deliberately not `rejected`).
- An existing `draft` or `sent_back` row → merges the sent fields into the same application.
  A save keeps the current status. A returned application can also receive uploads and is
  locked for review again when resubmitted with `status: 'submitted'`.
- An existing `submitted`/`under_review`/`approved` row → `409` — can't start a new application
  while one is pending or already succeeded. (`approved` is blocked here for defense-in-depth;
  in practice it's already unreachable, since an approved applicant's role has flipped to
  `member` and this endpoint requires `role: 'client'`.)
- `workExperiences` in the body (2026-10-10) → validated and stored **newest-first**: an end before its start is `400 WORK_HISTORY_END_BEFORE_START` (a current role counts as ending today; missing months count as January). Overlapping date ranges are allowed (2026-10-21: `WORK_HISTORY_OVERLAP` is no longer returned — concurrent roles are real; the UI only warns). Items accept optional `startMonth`/`endMonth` (1-12). Approval now carries months and sets `isVerified: true` on the provisioned work history/education.
- `status: 'submitted'` in the body → after merging, the **merged row** (not just this call's
  body) must satisfy every requirement the old one-shot `POST /v1/applications` used to enforce
  (all identity/background/services/rates fields present, `workExperiences`/`educations`/
  `servicePreferences` non-empty, **`workExperiences` must include one entry with
  `isCurrent: true` and a non-empty `company`** (added 2026-09-27 — this becomes the approved
  member's `firm_name`, so it can't be silently absent), `peerReferences` exactly 2 entries (added
  2026-08-31 per client feedback), **`phone` with 6–15 digits** (required as of 2026-11-01),
  **every entry complete** (2026-11-01): `workExperiences[]` `title`+`company`, `educations[]`
  `institution`+`degree`, `peerReferences[]` `name`+`relationship`+a valid `email`,
  `rateMaxCents > rateMinCents`, `backgroundCheckConsent: true`,
  terms/privacy versions present) — missing/invalid fields are named in the `400` response body,
  not just a generic rejection. On success: computes `selectedTier`, `listPriceCents`,
  `discountAmountCents`, `amountDueCents`, `paymentStatus` exactly as the old endpoint did (see
  below), and transitions the row to `submitted`. Resubmission resolves any open review comments
  and records the resolution time in the same write.
- With `GROWXQ_LAUNCH_MODE=true`, submission requires `LAUNCH100` (case-insensitive).
  Missing code returns `400 COUPON_REQUIRED`, and an invalid code returns `400 COUPON_INVALID`.
  The API records the annual plan, zero amount due and `paymentStatus: 'waived'`. Admin approval
  still activates the membership. This applies to new submissions, including resumed drafts.
- Omitted/`'draft'` `status` → just saves progress, stays `draft`. **Drafts may hold half-filled
  entries** (2026-11-01): `workExperiences[]` `title`/`company`, `educations[]`
  `institution`/`degree` and `peerReferences[]` `name`/`relationship`/`email` accept `""` — the
  wizard saves the whole form on every step (Back included), so an unfinished card on a later step
  must not block saving an earlier one. Types, length bounds, `startYear`, URLs and a non-empty
  `email`'s format are still validated on every save; completeness is checked at submit.

**Trade-off, deliberate:** this creates on first call and updates on repeat calls under one POST
URL — not strict REST idempotency. Accepted for a singleton-per-user resource; see the spec doc
for the discussion.

**Request:** `UpdateApplicationRequest` (see `packages/shared-types/membership-application.ts`) —
every field optional, plus `status?: 'draft' | 'submitted'` and `currentStep?: number` (which
wizard step to resume on, pure UX convenience, not validated).

- `billingPeriod` — `'annual' | 'monthly'`. Monthly was removed 2026-08-31 and brought back
  2026-12-02: members pay yearly ($228, shown as $19/month — the better deal, preselected in the
  wizard) or monthly ($24/month). Prices were $588/$69 until 2026-12-09.
- `peerReferences` — optional with `SITE_LAUNCHED=false` or `GROWXQ_LAUNCH_MODE=true`.
  Otherwise up to 2 entries while a draft, exactly 2 required to submit; each is
  `{ name, relationship, email, phone? }` (blanks allowed in a draft, all three required to submit).
- `phone` — optional while a draft, required to submit (6–15 digits, any spacing/punctuation).
- `workEmail` (added 2026-11-08) — optional while a draft, **required to submit** (email, ≤ 254). It is
  returned on `MembershipApplicationDto`/admin list rows, copied to the member profile's `workEmail`
  on approval, and is the only address GrowXQ emails (`contactEmail` is kept on file only).
- `servicePreferences[].serviceId` is validated against a live, `is_active` `services` query
  whenever a call actually includes `servicePreferences` — the DB has no FK to catch an invalid id
  (see `docs/database-erd.md`). Not re-validated on calls that don't touch this field (a
  previously-valid, now-deactivated selection isn't retroactively rejected mid-draft). When the
  referenced service is `isCustom`, `customLabel` becomes required on that entry. **The same
  `serviceId` cannot appear in more than one priority slot** — rejected with `400` (previously
  allowed, which let two different "Other" custom labels collide on the same generic service id
  and crash approval later — see the admin section below).
- `bio` — up to 2000 characters (raised from 500 on 2026-09-26 — the old limit was silently
  truncating a normal-length professional bio mid-sentence).
- Field bounds (2026-10-30, `400 VALIDATION_FAILED`): `firstName`/`lastName` ≤ 100,
  `phoneCountryCode` ≤ 10, `phone` ≤ 40, `country`/`state`/`city` ≤ 100, `contactEmail`/`workEmail` ≤ 254,
  `linkedinUrl` ≤ 2048, `couponCode` ≤ 50, `termsVersionAgreed`/`privacyVersionAgreed` ≤ 50,
  `rateMinCents`/`rateMaxCents` whole dollars (a multiple of 100) from 1000 to 500000 ($10–$5,000/hour, 2026-11-05; no limit on the gap between them). `workExperiences[]`: `title`/`company` ≤ 200, `city` ≤ 100,
  `companyUrl` ≤ 2048, `startYear`/`endYear` 1900–2100. `educations[]`: `institution`/`degree`/
  `fieldOfStudy` ≤ 200, years 1900–2100. `peerReferences[]`: `name`/`relationship` ≤ 100, `email`
  ≤ 254, `phone` ≤ 40. `servicePreferences[].customLabel` ≤ 100.
- `linkedinUrl` and every `workExperiences[].companyUrl` must be **http(s)** (2026-10-30 —
  `@IsUrl` alone admitted e.g. `ftp://`): `400 URL_INVALID` otherwise.
- `region` — **no longer accepted from the client at all** (accepted-but-ignored if sent; the DTO
  field is kept only for backward compatibility with older callers). Always derived server-side
  from `country` via a fixed map covering every country
  (`apps/backend/src/applications/constants/country-region.ts`, the inverse of the frontend's
  `REGION_COUNTRIES`), re-derived from the row's resulting `country` on **every** save/submit, not
  only when the call touches `country` (2026-11-14 — a row saved earlier with a then-unmapped
  country such as Mexico or Sri Lanka held `region = null` and could never submit; it now heals on
  the next write). `country: 'Other'` or any unknown name has no defensible region and is left
  `null`; only `'Other'` is exempted from the submit-completeness check.
- `country` is one of the app's canonical country names (the frontend's `ALL_COUNTRIES`, 195
  entries, = the keys of `COUNTRY_TO_REGION`) or `'Other'`. The wizard offers all of them in a
  searchable list (2026-11-14; previously an 18-country shortlist). The submit-time State/City
  consistency check uses the `country-state-city` dataset, which spells 18 of those names
  differently — bridged by `constants/country-dataset-aliases.ts` (mirrored in the frontend's
  `lib/location/dataset-aliases.ts`), so the stored value is always the canonical spelling.
- `selectedTier`, `listPriceCents`, `discountAmountCents`, `amountDueCents`, `paymentStatus`,
  `status` (beyond the `'draft'|'submitted'` request flag), `applicantId` are **never accepted
  from the client** — computed server-side exactly as before:
  - `selectedTier`: `yearsOfExperience > 12 → seasoned_professional`, else `budding_entrepreneur`.
  - `listPriceCents`: the price for the chosen `billingPeriod`, regardless of tier — `22800` ($228)
    for `annual`, `2400` ($24) for `monthly` (`MEMBERSHIP_PRICE_CENTS`; was a flat `$699/year` until
    2026-12-02). Applications already submitted keep the price stored on them.
  - `couponCode` (optional, free text) checked against a small hardcoded map — an unrecognized
    code is rejected with `400` at submit time, not silently ignored.
  - `paymentStatus` is `waived` if `amountDueCents` resolves to `0`, else `pending`.

**Response `200`:** `ApplicationDto` — the full current record (draft or submitted), including
resolved `servicePreferences[].serviceName`/`categoryId`/`categoryName`/`serviceLineId`/`serviceLineName` (the last two added 2026-11-12 — service names repeat across categories, so the admin UI shows the full path), a `photoUrl` (a plain,
permanent public URL built from the Storage path at read time — see the uploads endpoint below),
`documents[]` (each `url` a 15-minute signed URL — see the uploads endpoint below), and (added 2026-09-27, also surfaced on the admin detail endpoint above)
`backgroundCheckConsent`/`termsVersionAgreed`/`privacyVersionAgreed`.

**Errors:** `401` no/invalid token · `403` not a client account · `409` application pending or
already approved · `400` validation failure (malformed body, invalid/inactive practice area id,
invalid coupon, rates outside $10–$5,000/hour or not whole dollars or `rateMax <= rateMin` (`RATE_RANGE_INVALID`), or — only when `status: 'submitted'` — incomplete required
fields, named in the message). Codes: `403 APPLICATION_CLIENTS_ONLY` · `409 APPLICATION_LOCKED` / `APPLICATION_ALREADY_OPEN` · `400 RATE_RANGE_INVALID`, `COUPON_INVALID`, `SERVICE_PREFERENCES_DUPLICATE`, `SERVICE_IDS_INVALID`, `CUSTOM_SERVICE_LABEL_REQUIRED`, `APPLICATION_INCOMPLETE`, `URL_INVALID`, `WORK_HISTORY_END_BEFORE_START`, `VALIDATION_FAILED` · `429 RATE_LIMITED`.

### 🔒 `GET /v1/applications/me`

The caller's own most recent application (draft or otherwise). Always owner-scoped by the
authenticated user's id — never accepts an id param, so there's no cross-user access surface.

**Response `200`:** `ApplicationDto`. **`404`** if the caller has no application at all yet.

### 🔒 `POST /v1/applications/me/linkedin-import`

**Request:** `{ linkedinUrl }` — must be a LinkedIn profile URL (`linkedin.com/in/<handle>`, scheme
and country subdomain optional, ≤300 chars; added 2026-10-29), since it's forwarded to a paid
scraping agent. **Client accounts only** (applicants; `403 APPLICATION_CLIENTS_ONLY` otherwise).
Pure fetch-and-normalize — does **not** write to the draft. Fetches whatever profile data the
configured `LinkedInImportProvider` can produce for the given URL and returns it directly; the
frontend merges the result into its wizard state and saves it through `POST /v1/applications/me`
like any manually-entered edit, so there's exactly one write path regardless of how the data
originated. Backed by `N8nLinkedInImportProvider` unconditionally as of 2026-09-26 — the mock
fallback (`MockLinkedInImportProvider`, used when `LINKEDIN_IMPORT_WEBHOOK_URL` was unset) has been
deleted; a missing webhook URL now fails at call time instead of silently returning fake profile
data. **Errors (2026-10-30):** `502 LINKEDIN_IMPORT_FAILED` (not configured, webhook unreachable,
non-2xx, or an unparseable body — `message` is the fixed "LinkedIn import failed — try again or fill
in the form manually."); `408 LINKEDIN_IMPORT_TIMEOUT` when the scrape (including reading its body)
exceeds 100s; `403 APPLICATION_CLIENTS_ONLY`; `429 RATE_LIMITED` (`linkedin-import` bucket). See
`docs/superpowers/specs/2026-08-25-linkedin-import-real-provider-design.md` for the n8n
request/response contract and field-mapping rules.

**Request:** `LinkedInImportRequest` — `{ linkedinUrl: string }`.
**Response `201`:** `LinkedInImportResponse` — every field optional; absent fields mean "couldn't
be extracted." `bio` is capped at 2000 chars (raised from 500 on 2026-09-26); truncation, only
when the raw scrape still exceeds that, happens at the last word boundary with a visible
`… (truncated)` suffix rather than a silent mid-sentence cut. (NestJS's default status for a
`POST` handler with no `@HttpCode()` override — confirmed live, not `200` as previously documented
here.)

**2026-10-21:** every scraped role is returned (previously only the first 5, so a long or
sub-role-heavy history lost its older jobs), capped at 15 after dropping unusable entries; sub-roles
at one company come through as separate rows that may overlap in time. Each role now carries an
optional `description` (≤2000 chars), which `WorkExperienceInput`/`POST /v1/applications/me`
accept and approval copies onto the member's work history. Education is capped at 5 (was 3).
New optional `photoUrl`: the scraper's 800×800 LinkedIn photo (`https://media.licdn.com/...` only)
— send it to `POST /v1/applications/me/photo/linkedin` as `sourceUrl`. `POST /v1/applications/me`
now accepts up to 15 `workExperiences` and 5 `educations`.

**2026-11-30 — the import stores the photo itself.** The one exception to "does not write to the
draft": when the scrape has a photo, the import saves it as the draft's photo (same path as a
manual upload), **always replacing** the current one, so the ~100×100 OAuth picture saved at
LinkedIn sign-in never survives an import. (Previously the frontend made a second call and decided
whether to replace using in-memory state that a reload lost, leaving the 100×100 photo.) It tries
the 800×800 photo first, then the scrape's smaller sizes largest-first down to 200px, each up to
2 times with a 15s timeout. New optional `storedPhotoUrl` in the response: the stored photo's URL
(same value as `ApplicationDto.photoUrl`); absent when no size could be stored, in which case the
photo is unchanged and the import still succeeds. `photoUrl` is still returned.

### 🔒 `POST /v1/applications/me/photo/linkedin`

Added 2026-09-26. Best-effort: pulls the `picture` claim off the caller's linked LinkedIn OAuth
identity (via the Supabase Admin API — `auth.identities`, not a public-schema table) and stores it
through the exact same path as a manual photo upload below. Never overwrites a photo the applicant
already has; the frontend only calls this when `photoUrl` is still unset (at LinkedIn sign-in).
Since 2026-11-30 the profile import stores its own high-res photo, so the frontend no longer sends
`sourceUrl` here; it's still accepted. Fetches are retried once (15s timeout each).

**Request (optional, 2026-10-21):** `LinkedInPhotoImportRequest` — `{ sourceUrl?: string }`. When
given, that image is fetched instead of the OAuth `picture` claim (which is ~100×100 and looked
blurred on profiles). Must be an `https://media.licdn.com/...` URL — anything else is `400`
(server-side fetch, so the host is pinned); redirects are refused. Use the `photoUrl` returned by
`POST /v1/applications/me/linkedin-import`. An empty body (`{}`) or no body keeps the old behavior.

**Response `200`:** `ApplicationDto`, same shape as the manual upload endpoint. **Errors:** `404`
no LinkedIn identity linked or it has no `picture` claim · `502` the picture URL couldn't be
fetched. Codes: `404`/`502 LINKEDIN_PHOTO_UNAVAILABLE` · `403 APPLICATION_CLIENTS_ONLY` · `400 FILE_TOO_LARGE`, `FILE_INVALID_TYPE`, `APPLICATION_NOT_DRAFT`.

### 🔒 `POST /v1/applications/me/coupon-preview`

Added 2026-09-26. Stateless price calculation — reuses the exact `applyCoupon()` logic the real
submission path uses, so the review step can show the real discounted price live as a coupon code
is typed instead of a hardcoded label that never reflected it. Doesn't touch or require a draft
application to exist.

**Request:** `CouponPreviewRequest` — `{ billingPeriod: 'annual' | 'monthly', couponCode?: string }` — the quote is for one billing
period ($228 a year, or $24 a month), coupon applied to that amount
(`couponCode` ≤ 50).
**Response `200`:** `CouponPreviewResponse` — `{ valid, listPriceCents, discountAmountCents,
amountDueCents }`. `valid: false` (with `discountAmountCents: 0`) when a non-empty `couponCode`
doesn't match a known code — not an error response, so the frontend can render "invalid code"
inline without a failed request.
With `GROWXQ_LAUNCH_MODE=true`, the quote uses annual pricing and only `LAUNCH100` is valid.

### 🔒 `POST /v1/applications/me/uploads`

`multipart/form-data`, fields `kind` (`'photo' | 'document'`) and `file`. Proxies the upload
through the backend rather than issuing a signed upload URL (unlike
`POST /v1/members/:id/uploads`) — a signed-URL flow never puts the file's bytes through the API,
so magic-byte MIME validation (root `CLAUDE.md`'s non-negotiable file-upload rule) would be
structurally impossible there. Bytes are sniffed with `file-type` against an allow-list
(`photo`: JPEG/PNG, 5MB max; `document`: JPEG/PNG/PDF, 15MB max) before being written to Storage. A `photo` goes to the public `application-assets` bucket, always at
`members/application/{applicantId}/profile-photo` (**no extension**, fixed 2026-09-26: the path
used to bake in the sniffed extension, so re-uploading in a different format, e.g. jpg → png,
produced a second orphaned object instead of replacing the first; the upload call is `upsert:
true`, so a stable key is what actually makes re-upload behave like a replace). A `document` goes to
the **private** `application-documents` bucket at `{applicantId}/{documentId}.<ext>` (changed
2026-10-29 — documents used to be public at a guessable `document-{n}.<ext>` path). Only allowed
while the caller has a `draft` application.

**Response `200`:** `ApplicationDto` — the updated record. `photoUrl` is a plain public URL built
from the stored path; each `documents[].url` is a signed URL valid for 15 minutes, minted fresh on
every read (a document whose object is missing from Storage is omitted). **Errors:** `400` no draft to attach to,
oversized file, or a MIME mismatch (including a renamed file whose magic bytes don't match its
extension/declared content-type). Codes: `400 FILE_REQUIRED`, `VALIDATION_FAILED` (bad/missing `kind`, or an unknown extra field —
validated with the global pipe's whitelist + `forbidNonWhitelisted`; `message` is an array, since
2026-10-30), `FILE_TOO_LARGE`, `FILE_INVALID_TYPE`, `APPLICATION_NOT_DRAFT` · `403 APPLICATION_CLIENTS_ONLY` · `409 APPLICATION_ALREADY_OPEN`.

## Membership applications — admin

### 🛡️ `manageApplications` `GET /v1/admin/applications`

The review queue (`apps/frontend/app/(shell)/admin/applications/`): applications in every status
(the admin table filters client-side), newest first, capped at 500 rows (see "List sizes").
Optional `?status=` (one of the application statuses, else `400`) narrows it server-side. Items are
`AdminApplicationListItemDto` (`packages/shared-types/membership-application.ts`).

### 🛡️ `manageApplications` `GET /v1/admin/applications/:id`

Full detail for the admin review page (`apps/frontend/app/(shell)/admin/applications/[id]/`) — the
exact same `ApplicationDto` shape the applicant sees on their own `GET /v1/applications/me`,
including `servicePreferences[]` so the admin can pick which one to approve.
Plus one admin-only field (2026-12-05): `linkedinConnected?: boolean` — whether the applicant has
a LinkedIn identity on their account (signed up with LinkedIn, or linked it on wizard step 1).
Connecting is optional, so `false` means only the pasted `linkedinUrl` vouches for the profile.
Omitted if the Auth Admin lookup fails (the page still loads) and never set on `/applications/me`.

**Response `200`:** `ApplicationDto`. **Errors:** `401`/`403` per the 🛡️ badge · `404` no such
application. Codes: `404 APPLICATION_NOT_FOUND`.

### 🛡️ `manageApplications` `POST /v1/admin/applications/:id/photo`

Added 2026-11-12. Replaces the applicant's profile photo while the application is `submitted` /
`under_review` (`409 APPLICATION_NOT_REVIEWABLE` otherwise). `multipart/form-data`, one `file`:
JPEG/PNG, 5MB max, validated by magic bytes like `POST /v1/applications/me/uploads`
(`400 FILE_REQUIRED` / `FILE_TOO_LARGE` / `FILE_INVALID_TYPE`). Rate-limited with the `upload`
bucket.

Deliberately unlike `profileOverrides`: this **overwrites the application's own photo,
immediately** — same fixed Storage path as the applicant's upload
(`members/application/<applicantId>/profile-photo`), so the original isn't kept, and rejecting or
discarding corrections doesn't bring it back. The row's `updated_at` is bumped, so `photoUrl`'s
`?v=` cache-buster changes. On approval the member profile carries this photo as it does any
application photo.

**Response `200`:** the updated `ApplicationDto`.

### 🛡️ `manageApplications` `PATCH /v1/admin/applications/:id`

Approve, reject, or send back a `submitted`/`under_review` application. Consumed by
`components/admin/ApplicationReviewDetail.tsx` via the `apps/frontend/app/(shell)/admin/applications/[id]/page.tsx`
detail page — `AdminApplicationsTable.tsx` only links to that page and no longer calls this
endpoint directly.

**Request:** `AdminApplicationReviewRequest` — `{ status: 'approved' | 'rejected' | 'sent_back', rejectionReason?:
string, sendBackComments?: string, approvedServiceId?: string, memberTier?: MembershipTier, membershipStartedAt?: string,
profileOverrides?: ApplicationProfileOverrides }`
(`rejectionReason` required when rejecting; `approvedServiceId` required when approving, as of
2026-09-26). `memberTier`/`membershipStartedAt` are optional admin overrides used only when
approving — added 2026-09-27. `memberTier` falls back to the applicant's own computed
`selectedTier` when omitted; `membershipStartedAt` (ISO date) falls back to "now" when omitted.
Both map directly onto the same `member_profiles.member_tier`/`membership_started_at` columns
`PATCH /v1/admin/members/:id` already treats as admin-editable — this is the same "admin corrects a
lifecycle fact" concept at provisioning time, not a new one.

**Changed 2026-11-12 — admin corrections and any-service approval (additive).**

- `approvedServiceId` may now be **any active, non-custom service** in the taxonomy, or one of the
  applicant's own `service_preferences` (which may be a custom service they created). Anything else
  → `400 APPROVED_SERVICE_INVALID`. A preference's `customLabel` is carried onto `member_services`;
  an admin-picked service gets `custom_label = null`.
- `profileOverrides` (optional, approve-only) corrects what goes onto the new member profile:
  `firstName`, `lastName`, `contactEmail`, `workEmail`, `phoneCountryCode`, `phone`, `country`, `state`, `city`, `linkedinUrl`, `bio`, `yearsOfExperience`, `rateMinCents`,
  `rateMaxCents`, `workExperiences` (whole array), `educations` (whole array). Same validators and
  limits as `POST /v1/applications/me`; unknown keys are rejected. Each field is the override if
  sent, else the application's value. **The application row is never modified** — it stays as the
  applicant submitted it. A corrected `firstName`/`lastName` also updates the account
  (`profiles.first_name/last_name/initials`, where a member's displayed name lives) and the slug is
  built from it. `region` isn't accepted: as on the applicant's own saves, it's re-derived from a
  corrected `country`.
- Tier: `memberTier` if sent; else, if `yearsOfExperience` was corrected, recomputed from it
  (more than 12 years → `seasoned_professional`); else the applicant's `selected_tier`.
- `APPLICATION_INCOMPLETE` (`409`) is evaluated after corrections, so an admin can fill in a missing
  country or years of experience and approve.
- New errors, both raised before anything is written: `400 OVERRIDES_ON_REJECT` (`profileOverrides`
  sent with `status: 'rejected'`), `400 INVALID_RATE_RANGE` (corrected rates where max ≤ min).

**On approve:** provisions a `member_profiles` row (1:1 field mapping from the application row)
and exactly **one** `member_services` row — for `approvedServiceId`, which must be one of the
applicant's own submitted `service_preferences` (`400` otherwise) — then flips `profiles.role` to
`'member'`, then marks the application `approved` — in that order, so a mid-sequence failure
leaves the application `submitted` (still reviewable) rather than silently `approved` with no
member actually provisioned. Not a true DB transaction — supabase-js has no multi-statement
transaction API from a service-role client.

`member_profiles.member_tier` is `memberTier` if the admin supplied one, else the application's own
`selected_tier`; `membership_started_at` is `membershipStartedAt` if supplied, else the time of
approval — both set explicitly on insert now, not left to the DB's `now()` default the way
`membership_started_at` used to be. No `member_profiles.approved_by` column — the reviewing admin
is traceable via `member_profiles.application_id` → `membership_applications.reviewed_by` (a
deliberate decision, not a gap — see
`docs/superpowers/specs/2026-09-27-admin-application-review-detail-design.md`).

Fixed 2026-09-27: `insertMemberProfile()` had never actually mapped `firm_name`/`firm_website`/
`contact_phone`/`work_experiences`/`educations` from the application — a pre-existing gap that
only surfaced once an application was approved end-to-end for the first time (every prior approve
silently left these null/empty). Now: `firm_name`/`firm_website` come from whichever
`work_experiences` entry has `isCurrent: true` (`company`/`companyUrl`); `contact_phone` joins the
application's split `phoneCountryCode`+`phone` into one string; `work_experiences`/`educations` are
mapped into the member profile's own simpler per-item shape (`id`-keyed
`MemberWorkExperience`/`MemberEducation`, dropping fields like `city`/`firmSize`/`companyUrl` the
member-facing shape doesn't carry). `assertComplete()` (submit-time validation on
`POST /v1/applications/me`) now requires at least one `workExperiences` entry to be `isCurrent`
with a non-empty `company` — this is what becomes `firm_name`, so it's compulsory to submit, not
optional.

Changed 2026-11-05: that same `isCurrent` entry's `firmSize` is also required at submit (same
cross-field `assertComplete()` rule, `400 APPLICATION_INCOMPLETE` naming it). The wizard asks for
firm size and company website only for the current company and doesn't send them for past ones.

Changed 2026-11-14: `firmSize` uses LinkedIn's company-size bands — `solo` · `2_10` · `11_50` ·
`51_200` · `201_500` · `501_1000` · `1001_5000` · `5001_10000` · `10001_plus`. The old top band
`200_plus` is **legacy**: still accepted (`@IsIn`) so applications saved before this date keep
validating, but the wizard no longer offers it. Additive, no version bump; anything else →
`400 VALIDATION_FAILED`.

Changed 2026-09-29: that same `isCurrent` entry's `companyUrl` is now also required at submit —
`member_profiles.firm_website` became `NOT NULL`, so it's no longer optional the way
`WorkExperienceDto.companyUrl` (`@IsOptional() @IsUrl()`, unchanged) suggests in isolation; the
requirement is a cross-field, submit-time rule in `assertComplete()`, not a DTO-level one, since it
only applies to the `isCurrent` entry, not every role. No exemption for an independent
practitioner with no `firm_name` — `@IsUrl()` already accepts any well-formed URL, so a personal
site or a LinkedIn company/profile page satisfies it just as well as a firm domain.

Changed 2026-09-26: previously provisioned a `member_services` row for **every** submitted
preference with no way to approve just one, which (a) meant "forgetting" to narrow it down
approved all of them, and (b) crashed outright if two preferences shared a `serviceId` (most
commonly two different "Other" custom labels — `member_services`' primary key is
`(member_id, service_id)`, so the second insert violated it). `GET /v1/admin/applications` now also
returns each row's `servicePreferences[]` (serviceName/customLabel resolved, same shape as
`ApplicationDto`) specifically so the approving admin can choose from them. Also returns
`phoneCountryCode`/`phone`/`linkedinUrl`/`yearsOfExperience` (added 2026-09-27) so the review queue
table can show enough to triage without opening the detail page — the admin UI filters this list
client-side (by name, by status) rather than via new query params, since the queue is small and
already fully loaded per request.

**Default status filter changed 2026-09-27, twice**: first to also include `rejected` (with its
`rejectionReason`, also added to this list row) instead of dropping a decided-rejected application
from view entirely; then, same day, to drop the server-side status filter altogether — with no
`status` query param this now returns **every** status, including `draft` and `approved`, newest
first, and `createdAt` is shown per row so the admin can tell drafts/old submissions apart. The
admin table filters client-side (by name, by status) rather than the backend narrowing what it
returns — the queue is small and already fully loaded per request either way. An explicit
`?status=` value is unchanged — it still filters to exactly that one status.

**On reject:** stamps `reviewed_by`/`reviewed_at`/`rejection_reason` only.

**On send back:** requires nonblank `sendBackComments` (max 2,000 characters, otherwise
`400 SEND_BACK_COMMENTS_REQUIRED` for a blank comment). Records the comment and reviewer and
returns `{ status: 'sent_back' }`. Application details return the latest comment as `sendBackComments`
and the history as `reviewComments` in recording order. Each entry contains `comment`, `status`
(`open` or `resolved`), `requestedAt`, and `resolvedAt`. Dates are ISO 8601 timestamps with `null`
for dates that are unknown or have not occurred.

Review decisions enqueue their corresponding email to the applicant's `workEmail` when the
automation is enabled. Rejection supplies `REASON`. Send Back queues one `application_sent_back`
notification per returned submission with the reviewer's comments in `REVIEW_COMMENTS`.
Enqueue occurs after the decision is saved. Failures are logged without rolling back the decision.

**Errors:** `401`/`403` per the 🛡️ badge · `404` no such application · `409` application isn't
`submitted`/`under_review` · `400` rejecting without a `rejectionReason`, approving without a
valid `approvedServiceId`. Codes: `404 APPLICATION_NOT_FOUND` · `409 APPLICATION_NOT_REVIEWABLE` / `APPLICATION_ALREADY_REVIEWED` / `MEMBER_SLUG_TAKEN` (approval lost the member-slug race 3 times — retried with a fresh slug first) · `400 REJECTION_REASON_REQUIRED`, `APPROVED_SERVICE_REQUIRED`, `APPROVED_SERVICE_INVALID`, `VALIDATION_FAILED` (2026-10-30: `rejectionReason` ≤ 2000; `approvedServiceId` must be a UUID).

## Membership applications — not built yet (explicitly deferred)

- Member directory (`GET /v1/members`, `GET /v1/members/:id`) — separate future backend session.
- Real payment gateway integration — `payment_status='paid'` is modeled but unreachable.

## Articles

Backing `apps/backend/src/articles/`. Schema: `docs/database-erd.md`. Shared types:
`packages/shared-types/article.ts`.

Every `ArticleDto`/`ArticleListItemDto` carries a `slug` — generated server-side from `title` on
`POST` (kebab-case, disambiguated with a `-2`/`-3`/... suffix on collision), never client-writable
and never regenerated on `PATCH`. `GET /v1/articles/:idOrSlug` accepts either the UUID or the slug
(added 2026-10-24 — the frontend's detail route is `/articles/[slug]`); the mutating routes
(`PATCH`/`DELETE`, admin review) still key on the UUID only.

`authorPhotoUrl: string | null` — sourced from the author's `member_profiles.photo_path` (a plain
public URL built from the `application-assets` Storage path at read time — see
`docs/database-erd.md`), falling back to `profiles.avatar_url`, same posture as `MembersService`'s
`photoUrl`, null when neither is set.
`authorHeadline`/`authorFirmName: string | null` — sourced from `member_profiles.headline`/
`firm_name`, the "designation" line under the author's name/photo. All three are additive fields,
no version bump.
`authorSlug: string | null` (added 2026-09-27) — the author's `member_profiles.slug`, used to link
to and fetch the author's profile (`GET /v1/members/:slug`); null when the author has no member
profile. Additive, no version bump.

`aiSummary: string | null` — a 3-to-5-point summary (one sentence of ~15–35 words per point)
rendered as the "AI Summary" callout on the detail page and on the signed-out preview (one bullet
per `\n`-separated line), sourced from `articles.ai_summary`. Since 2026-10-31 a reply with fewer
than 3 points is split into sentences, then retried once.
Generated once, server-side, by `ArticlesService.generateSummaryIfNeeded()` (`AiService.
summarizeArticle`) the first time an article transitions to `status: 'published'` — fired async
and never awaited by the publish/approve request, so it never blocks or fails that response; on
an AI failure the field is just left `null` and the error is logged, no retry. Uses the same
`AI_PROVIDER`/`AI_MODEL` config as `POST /v1/articles/ai-draft`. Since 2026-10-30 it's
(re)generated only when an article becomes published without one, or a published article's
`title`/`body` actually changes (the old summary is stale) — a `PATCH` touching neither never makes
an LLM call, even while `aiSummary` is still `null`; one call per article at a time. Additive, no version bump.

### 🌐 `GET /v1/articles`

The browse grid — published articles only, list shape (no `body`).

**Query params** (all optional; `ListArticlesQuery` in `packages/shared-types/article.ts`):

- `authorId` (UUID) — added by the Member Directory & Profiles session so a member's profile page
  can list their own published articles via this endpoint rather than an embedded/duplicated array
  (the prototype embeds a copy of the author's articles directly on the profile object — not
  reproduced).
- `serviceLineId` (UUID, repeatable, 2026-10-31) — articles tagged with any service in these
  service lines; combined with `serviceId` it narrows to the services inside those lines.
- `serviceId` (UUID, repeatable) / `country` (repeatable) — added 2026-10-24 with pagination. Each
  matches articles carrying **any** of the given values; the two combine with AND. Replaces the
  browse grid's old client-side filtering, which only worked while the whole set was loaded.
- `excludeId` (UUID) — leaves one article out (the "related articles" box excludes the one being
  read).
- `q` (string, at most 200 characters, 2026-12-08) — plain keyword search for the Library's search
  box. Every meaningful word must appear (case-insensitive substring) in the title or the summary
  (`excerpt`); words are ANDed. Same word rules as `GET /v1/events?q=`
  (`apps/backend/src/common/keyword-search.ts`): filler words ("the", "articles", …) are dropped,
  plurals trimmed, at most 6 words. A `q` of only filler words filters nothing. Instant matching,
  separate from AI search (`POST /v1/search`).
- `page` / `pageSize` (positive integers) — added 2026-10-24. Sending either one pages the result
  (`page` defaults to 1, `pageSize` to 12, capped at 50); sending **neither** returns the first 50
  matches (changed 2026-10-29 from "every match" — no list is unbounded; `X-Total-Count` still
  reports the full total, so a caller can tell when there are more).
  Order is `created_at` desc with `id` as tiebreak, so page boundaries are stable.

**Response `200`:** `ArticleListItemDto[]`, newest first — always a plain array (no envelope).
**Header `X-Total-Count`:** the total number of matches across all pages (exposed via CORS
`Access-Control-Expose-Headers`, so browser callers can read it). **Errors:** `400` a non-UUID
`authorId`/`serviceId`/`excludeId`, a `page`/`pageSize` that isn't a positive integer, or a `q`
that is repeated or longer than 200 characters. Codes: `400 VALIDATION_FAILED`.

### 🌐 `GET /v1/articles/:idOrSlug/preview`

Added 2026-10-24. The public teaser of one **published** article — `ArticleListItemDto` (title,
excerpt, cover, author, services…, no `body`) plus `previewBody` (below), by UUID or slug. Backs the signed-out article page,
which used to fetch the whole list just to find one entry. **Errors:** `404` no published article
with that id/slug (drafts, pending and rejected articles are indistinguishable from missing). Codes: `404 ARTICLE_NOT_FOUND`.

**Opening 30% (2026-12-08, additive):** the response is `ArticlePreviewDto` — the list item plus
`previewBody: string`, the opening of the article as sanitized HTML: whole top-level blocks
(paragraph, heading, list, quote) until at least 30% of the words are included, always at least
the first block and never the whole article (`""` for a single-block body). Cut and re-sanitized
server-side (`articles/article-preview-body.ts`), so the rest of the body never reaches a
signed-out caller. The signed-out article page renders it and falls back to `excerpt` when empty.

**Unlisted authors (2026-10-30):** this preview, `GET /v1/articles` (rows and `X-Total-Count`) and
the signed-in detail route exclude articles whose author's account isn't active / is deleted, or
whose member profile is deactivated. Admin-authored articles (no member profile) are unaffected.

### 🔒 `GET /v1/articles/me`

The caller's own articles, any status (`draft` included). Empty array if none — not a `404`, since
this is a list endpoint, unlike `GET /v1/applications/me`. Named `me`, not `mine`, to match that
same convention rather than inventing a second word for "the caller's own resource."

**Response `200`:** `ArticleListItemDto[]`, newest first.

### 🔑 `GET /v1/articles/:idOrSlug`

Full article detail, including `body`. The path segment is either the article's UUID or its
`slug` (e.g. `/v1/articles/rbi-s-new-nbfc-framework`) — a UUID-shaped value is looked up by `id`,
anything else by `slug`. Additive (UUID lookups behave exactly as before), so no `/v2`. Requires being signed in (any role) — **a deliberate product
decision, not something the static prototype itself enforces**; see
`docs/database-erd.md`'s "Design decisions" note for the full reasoning.

If the article's `status` is `draft`, only its own author or an `admin` can read it — everyone else
gets **`404`, not `403`**, so a non-owner can't distinguish "doesn't exist" from "exists but isn't
published yet." Since 2026-10-30 someone else's article is readable only when it's `published`
**and** its author is still listed (account active and not deleted, member profile not
deactivated) — same rule as the list and preview — unless the caller has fresh `manageArticles`.

**Response `200`:** `ArticleDto`. **Errors:** `401` no/invalid token · `404` not found, or a draft
the caller can't see. Codes: `404 ARTICLE_NOT_FOUND`.

### `member` `POST /v1/articles/ai-followup-questions`

The AI wizard's step between the initial brief and "Finishing touches" — analyzes the member's
written brief and returns the minimum useful set of follow-up questions, so the wizard can skip
straight past this step when the brief is already specific enough. Plain JSON (unlike `ai-draft`
below — no files here). Same hosted web-search/fetch tool as `ai-draft` is available to the model
so it can check current facts before deciding what to ask, used only when it would change which
questions get asked.

**Request:** `AiFollowUpQuestionsRequest` (see `packages/shared-types/article.ts`) —
`topic` (3–25 words), `notes` (25–600 words) and `advice` (10–400 words) required,
`recentDevelopments` optional (at most 400 words). Word limits live in
`apps/backend/src/ai/dto/word-limits.ts`; a near-empty brief (e.g. "ABC") is a `400
VALIDATION_FAILED` rather than a made-up article. No `serviceIds`/`countries`/`state` —
generates purely from the written brief; follow-up question quality comes from the notes content,
not from taxonomy context, so this endpoint doesn't need the member to have picked anything first.

**Response `201`:** `AiFollowUpQuestionsResponse` — `{ questions: string[] }`, 0 to 10 items. An
empty array is a valid, expected result — not every brief needs follow-ups. **Errors:** `401` ·
`403` client account · `400` validation · `503 AI_NOT_CONFIGURED` (no `AI_PROVIDER`/`AI_MODEL`/matching key) · `502 AI_PROVIDER_ERROR` (the provider call failed) · `504 AI_TIMEOUT` (it hit its timeout) — 2026-10-30, previously a code-less `503`; `message` is the fixed sentence from "Errors" · `429 RATE_LIMITED` (`ai` bucket).

### `member` `POST /v1/articles/ai-draft`

The AI wizard's "Generate" step — generates a `{ title, body }` draft using the backend's fixed,
env-configured AI provider+model (`AI_PROVIDER`/`AI_MODEL` in `apps/backend/.env`, resolved in
`apps/backend/src/ai/ai.service.ts` via the Vercel `ai` SDK — `@ai-sdk/openai` /
`@ai-sdk/anthropic` / `@ai-sdk/google` depending on `AI_PROVIDER`, never a client-chosen
provider/model). **Does not save anything** — the member reviews/edits/refines the result
client-side, then saves it via `POST /v1/articles` below (typically with `creationMode: 'ai'`).

**Request:** `multipart/form-data`, not JSON — a `payload` field carrying the
`AiDraftArticleRequest` shape (see `packages/shared-types/article.ts`) as a JSON string, plus zero
or more `files` parts (the wizard's source-document dropzone; PDF, JPEG, PNG, WebP, or TXT — DOCX
is not supported, see below). Why multipart: the JSON-only fields (`topic`, `notes`, `recentDevelopments`,
`advice`, `followUpAnswers`, `followUpQuestionsAsked`, `sourceLinks`, `includeVisual`, `tone`,
`extraInstructions`) needed to travel alongside real file uploads in one request, same reasoning
as the membership-application photo upload endpoint. No `title`/`serviceIds`/`countries`/`state`
— the model infers all four (see Response below) rather than the member picking them beforehand.
`topic` is what the article is about (a topic or working title; the model still writes the final
title). Since 2026-10-31 the brief is enforced server-side with the same word limits as
`ai-followup-questions` (`topic` 3–25, `notes` 25–600, `advice` 10–400 words, all required;
`recentDevelopments` ≤400 and each `followUpAnswers[].answer` ≤250 words) — a one-word brief used
to yield a random article.

PDF and image uploads are sent to the model as **native documents** (`apps/backend/src/ai/
prepare-source-file.ts`, magic-byte checked via `file-type` first, per root CLAUDE.md's
non-negotiable upload rule) — raw bytes, no text extraction, no fidelity loss, so tables/layout/
charts in a source document are preserved. TXT uploads stay on the previous behavior: embedded as
literal text in the prompt (capped at 8,000 characters per file). DOCX is not accepted — members
export to PDF first; this was a deliberate choice over embedding a document-conversion engine
(LibreOffice) in the backend, given the ongoing CPU/memory/image-size cost that would add for no
real usage data yet to justify it.

**Every uploaded file is persisted** to a private Supabase Storage bucket (`ai-draft-sources`,
see `docs/database-erd.md`), linked to the `ai_draft_generations` audit row that also now logs the
member's pasted `sourceLinks` — both purely for traceability of what an article was actually
generated from; neither changes what the model receives in the request itself.

The model has web-search/fetch access via the currently-configured `AI_PROVIDER`'s own hosted web
tool (see `AiService.resolveModelWithSourceLinkTool`), but only OpenAI's `webSearch` tool actually
searches the open web and reliably produces the `sources` citations below — Anthropic's
`webFetch_20260209` can only fetch URLs it's already given (the member's `sourceLinks`, or ones
the model finds some other way), not search for new ones, and Google's `urlContext` doesn't
populate `sources` without Search grounding separately configured (not done here). Open,
unprompted research and reliable citations are effectively an OpenAI-only capability today; on
the other two providers this behaves closer to the old `sourceLinks`-only fetch behavior. Same
`@Roles('member')` posture as `POST /v1/articles`.

`followUpAnswers` (max 10) carries only the follow-up questions from `ai-followup-questions` above
that the member actually answered — blanks are omitted client-side. `followUpQuestionsAsked` (max 10) separately echoes back the _full_ question list that endpoint returned, even ones left blank —
this isn't used in the generation prompt, only recorded in the `ai_draft_generations` audit log
(see `docs/database-erd.md`) so "asked but skipped" can be told apart from "never asked".

**Response `201`:** `AiDraftArticleResponse` — carries `generationId` (added 2026-10-04,
additive: the id of this attempt's `ai_draft_generations` audit row — send it back as
`aiGenerationId` on `POST /v1/articles` so the saved article links to what it was generated
from; never present on `ai-refine`'s response), `sources` (URLs the model actually
fetched/searched while drafting, `{url, title}[]`, null/empty when none) alongside `title`/`body`,
plus AI-inferred `serviceIds`/`countries`/`state`. The model is given the real active services
list (`{id, name}` pairs, fetched fresh for every request — never client-supplied) and the real
countries list alongside the brief, and asked to pick from them; the backend validates every
returned name against those same lists and resolves matched service names to real ids —
`serviceIds`/`countries` are empty arrays (not an error) if nothing matched, `state` is `null` if
none was clearly implied (free text, not validated against a list — same posture as the manual
write flow). **Errors:** `401` · `403` client account · `400` validation (missing/invalid
`payload`, unknown keys in it — whitelist + `forbidNonWhitelisted` like the global pipe, `message`
an array — or valid JSON that isn't an object, unsupported source file type) · `503 AI_NOT_CONFIGURED` (no `AI_PROVIDER`/`AI_MODEL`/matching key) · `502 AI_PROVIDER_ERROR` (the provider call failed) · `504 AI_TIMEOUT` (it hit its timeout) — 2026-10-30, previously a code-less `503`; `message` is the fixed sentence from "Errors" · `429 RATE_LIMITED` (`ai-draft`
bucket) — manual article writing is unaffected either way. Every attempt (success or failure) is also recorded,
fire-and-forget, into `ai_draft_generations` (logging the **inferred** `serviceIds`/`countries`/
`state`, not client input — there is no client input for these anymore) — see
`docs/database-erd.md`. Codes: `400 AI_DRAFT_PAYLOAD_MISSING`, `AI_DRAFT_PAYLOAD_INVALID`, `SOURCE_FILE_TOO_LARGE`, `SOURCE_FILE_INVALID_TYPE` · `413 PAYLOAD_TOO_LARGE`.

### `member` `POST /v1/articles/ai-refine`

The wizard's inline "refine" box — re-prompts the model against the _current_ draft plus the
member's requested changes, returning a complete revised draft (not a diff). Plain JSON, unlike
`ai-draft` above (no files here).

**Request:** `RefineArticleDraftRequest` — `title`, `body` (the current draft), `refinementNotes`
(required), `tone` (optional, e.g. "More formal").

**Response `201`:** `AiDraftArticleResponse` — `serviceIds`/`countries`/`state`/`sources` are
absent here (optional on the shared type for exactly this reason): refine never re-infers taxonomy
or re-fetches citations, only `title`/`body` change. The wizard's review screen keeps whatever the
member last had selected across a refine. **Errors:** same as `ai-draft` above.

### `member` `POST /v1/articles/suggest-topics`

The write-it-yourself form's "Stuck? Try a topic" chip row — a real model call (one `generateText`
call via the same fixed `AI_PROVIDER`/`AI_MODEL`), regenerated on demand via the chip row's
"More ideas" action. Not the AI wizard's draft flow — this only ever returns title ideas, never a
body.

**Request:** `SuggestTopicsRequest` — `serviceIds` optional. With none given (the form's first
render, before any service is selected), the backend samples 3 random active services itself
rather than requiring a selection first.

**Response `201`:** `SuggestTopicsResponse` — `{ topics: string[] }`, up to 6 ideas. **Errors:**
`401` · `403` client account · `503 AI_NOT_CONFIGURED` (no `AI_PROVIDER`/`AI_MODEL`/matching key) · `502 AI_PROVIDER_ERROR` (the provider call failed) · `504 AI_TIMEOUT` (it hit its timeout) — 2026-10-30, previously a code-less `503`; `message` is the fixed sentence from "Errors" · `429 RATE_LIMITED` (`ai` bucket).

### `member` `GET /v1/articles/cover-images`

The write flow's "auto-selected cover image" (both paths) — proxies a live Unsplash search so
`UNSPLASH_ACCESS_KEY` never reaches the client. Registered before the `GET /v1/articles/:id` route
below for the same reason as `me` — otherwise `:id` would swallow the literal path segment.

**Query params:** `query` (optional) — free text, typically the selected practice area name(s)
joined with a space; omitted/blank falls back to a generic finance/legal query so the form still
has an image before any practice area is chosen.

**Response `200`:** `CoverImageSuggestionsResponse` — `{ images: string[] }`, up to 10 URLs — a random 10 of the top 30
Unsplash results, in random order, so articles on the same topic don't all get the same cover
(since 2026-10-31; previously the same top 5 every time). The
frontend cycles through these client-side for "Try another image" rather than re-querying on every
click. **Errors:** `401` · `403` client account · `503 COVER_IMAGES_NOT_CONFIGURED`
(`UNSPLASH_ACCESS_KEY` not set) · `502 COVER_IMAGES_PROVIDER_ERROR` (the Unsplash call failed) —
2026-10-30, previously code-less `503`s · `429 RATE_LIMITED` (`cover-images` bucket).

### `member` `POST /v1/articles`

Creates an article, submitted (see below) immediately unless `status: 'draft'` is sent.
`@Roles('member')` — `admin` passes too via `RolesGuard`'s ranked model (admin rank ≥ member
rank); `client` is rejected. Unlike `POST /v1/applications`, this doesn't need an exact-role
check — "member or admin" fits the ranked model directly.

**Request:** `CreateArticleRequest` (see `packages/shared-types/article.ts`). Notably:

- `authorId` is never accepted from the client — always the caller's own id.
- `status` — optional, `'draft' | 'published'`. Sending `'draft'` (or a resulting status of
  `'draft'` on `PATCH`) saves a work-in-progress draft. **Anything else (including omitting the
  field) means "submit it"** — the actual resulting status (`published` vs. `pending_review`) is
  resolved server-side from the `ARTICLES_REVIEW_MODE` env var (`instant` default | `editorial`;
  see `docs/database-erd.md`), never chosen directly by the client. A `draft` skips the
  word-count check below entirely (re-checked whenever it's later submitted).
- `countries` — required, min 1 entry; genuinely multi-select (see `docs/database-erd.md`), free-
  form country names, not ids.
- `creationMode` — optional, `'manual' | 'ai'`, purely descriptive of which authoring path
  produced the row (defaults `'manual'`); not an authorization signal, so accepting it directly
  from the client is fine.
- `aiGenerationId` — optional UUID (added 2026-10-04, additive), the `generationId` from the
  `ai-draft` response the article was saved from. Must belong to the caller (`400` otherwise); an
  id with no matching row is tolerated and saved as `null` (the audit insert is fire-and-forget
  and may have failed — that must never block saving). When set, `creationMode` is forced to
  `'ai'`. `POST` only — not part of `UpdateArticleRequest`, and `PATCH` never changes the link.
- `excerpt`, `readTimeMinutes` are never accepted — always server-derived from `body`. `excerpt` is
  plain text (tags stripped, HTML entities decoded — `M&A`, not `M&amp;A`); render it as text.
- `body` must be 800–2000 words (from the design's own "Write it yourself" validation copy) —
  only enforced when the resulting status isn't `'draft'` — checked in `ArticlesService`, not
  expressible as a class-validator decorator for a single field.
- `serviceIds` validated against a live, `is_active`-filtered `services` query before insert — same
  load-bearing check as applications' `servicePreferences`; see `docs/database-erd.md`. Any id that
  resolves to an `isCustom` service requires a matching entry in `customServiceLabels`.

**Response `201`:** `ArticleDto`. **Errors:** `401` no/invalid token · `403` client account · `400`
validation failure (malformed body, word count out of range, invalid/inactive service id, empty
`countries`). Codes: `400 ARTICLE_WORD_COUNT_OUT_OF_RANGE`, `SERVICE_IDS_INVALID`, `CUSTOM_SERVICE_LABEL_REQUIRED`, `CUSTOM_SERVICE_LABEL_INVALID` (a `customServiceLabels` value that isn't text ≤ 100 chars, or more than 20 labels), `AI_GENERATION_NOT_OWNER`, `VALIDATION_FAILED` · `409 ARTICLE_SLUG_TAKEN` (lost the slug race 3 times — each loss regenerates the slug and retries) · `429 RATE_LIMITED` (`write` bucket).

Bounds (2026-10-30, `400 VALIDATION_FAILED`, same on `PATCH`): `serviceIds` ≤ 20; `countries` ≤ 250
entries (the full country list), each ≤ 100; `state` ≤ 100.

### 🔒 `PATCH /v1/articles/:id`

Partial update. `@Roles('member')` rejects `client` at the guard layer; a finer-grained check in
`ArticlesService` then requires the caller be the article's own author **or** `admin` — anyone else
gets `403`. Owner or admin may also change `status` here (self-service unpublish, or resubmitting
a `rejected` article — same `'draft'` vs. "submit" resolution as `POST` above; a fresh submission
clears any earlier `rejectionReason`). There's no separate moderation endpoint for this — approve/
reject only happens via `GET`/`PATCH /v1/admin/articles` below, in `editorial` review mode.

**Request:** `UpdateArticleRequest` — all fields optional; only provided fields change. `body`,
`serviceIds`, `countries` re-validated the same way as `POST` if present; `excerpt`/
`readTimeMinutes` re-derived if `body` changes.

**Editorial mode:** an author editing the content of their already-published article sends it back
to `pending_review` — content is `title`, `body`, `coverImageUrl`, `serviceIds` and (since
2026-10-30) `countries`; `state` isn't rendered publicly, so it doesn't count. An admin editing
someone else's article keeps its status.

**Response `200`:** `ArticleDto`. **Errors:** `401` · `403` not the owner and not admin · `404` not
found · `400` validation failure. Codes: `404 ARTICLE_NOT_FOUND` · `403 ARTICLE_NOT_OWNER` · `400 ARTICLE_WORD_COUNT_OUT_OF_RANGE`, `SERVICE_IDS_INVALID`, `CUSTOM_SERVICE_LABEL_REQUIRED`, `CUSTOM_SERVICE_LABEL_INVALID`, `VALIDATION_FAILED`.

### 🔒 `DELETE /v1/articles/:id`

Same owner-or-admin check as `PATCH`.

**Response `204`.** **Errors:** `401` · `403` not the owner and not admin · `404` not found. Codes: `404 ARTICLE_NOT_FOUND` · `403 ARTICLE_NOT_OWNER`.

### 🛡️ `manageArticles` `GET /v1/admin/articles`

The editorial review queue's list view — only ever non-empty when `ARTICLES_REVIEW_MODE=editorial`
(in `instant` mode nothing ever reaches `pending_review`). Same guard chain and shape as
`GET /v1/admin/applications`: `@Roles('admin')` (freshly re-checked by `RolesGuard`) +
`@RequiresPermission('manageArticles')` (freshly re-checked by `AdminPermissionGuard` against the
admin's `admin_role`).

**Query params:** `status` (optional) — narrows to one bucket (e.g. `?status=rejected` to audit
past decisions); omit for the default queue (`pending_review`).

**Response `200`:** `AdminArticleListItemDto[]` — lighter than `ArticleDto` (no `body`), newest
first. Carries `aiGenerationId: string | null` (added 2026-10-04, additive) — set when the article
was saved from an AI draft; links to `GET /v1/admin/ai-generations/:id` below.

### 🛡️ `manageArticles` `PATCH /v1/admin/articles/:id`

Approve (→ `published`) or reject (→ `rejected` + `rejectionReason`) an article that's currently
`pending_review`. Same guard chain as the `GET` above.

**Request:** `AdminArticleReviewRequest` — `status: 'published' | 'rejected'`, `rejectionReason`
required when rejecting (≤2000 chars), and optional `expectedUpdatedAt` (added 2026-10-29) — the
`updatedAt` from the review list. The decision is a conditional write: it applies only while the
article is still `pending_review` and, when `expectedUpdatedAt` is sent, unchanged since the
reviewer loaded it; otherwise `409 ARTICLE_CHANGED_SINCE_REVIEW` (an author can't swap content, or
withdraw it, between the reviewer's view and the decision). `GET /v1/admin/articles` items now
carry `updatedAt` for this.

**Response `200`:** `ArticleDto`. **Errors:** `401` · `403` not admin or lacks `manageArticles` ·
`400` article isn't `pending_review`, or rejecting without a reason. Codes: `404 ARTICLE_NOT_FOUND` · `400 ARTICLE_NOT_PENDING_REVIEW`, `REJECTION_REASON_REQUIRED`.

### 🛡️ `manageArticles` `GET /v1/admin/ai-generations`

The admin AI-generations log — one row per `POST /v1/articles/ai-draft` attempt (success or
failure), read from `ai_draft_generations` (see `docs/database-erd.md`). Read-only. Same guard
chain as `GET /v1/admin/articles`: `@Roles('admin')` + `@RequiresPermission('manageArticles')`.

**Query params:** `status` (optional, `success | failed`), `authorId` (optional UUID). Anything
else is rejected (`forbidNonWhitelisted`).

**Response `200`:** `AdminAiGenerationListItemDto[]`, newest first, **capped at the 200 most
recent** (no pagination yet) — `id`, `authorId`, `authorName`, `status`, `draftTitle` (null when
failed), `provider`, `model`, `latencyMs`, `errorMessage`, `article` (`{ id, title, status }` of
the article saved from it via `articles.ai_generation_id`, or `null` if never saved), `createdAt`.

### 🛡️ `manageArticles` `GET /v1/admin/ai-generations/:id`

Full detail of one attempt: everything the member gave the wizard next to what the AI returned.
Same guard chain as above.

**Response `200`:** `AdminAiGenerationDetailDto` — the list-item fields above, plus:

- `inputs` — `topic` (null for attempts before 2026-10-31), `notes`, `recentDevelopments`, `advice` (step 1); `followUps: { question, answer |
null }[]` (every question the AI asked, in order — `answer: null` means the member skipped it);
  `sourceLinks`; `sourceFiles: { filename, url | null }[]` (`url` is a **10-minute signed URL**
  into the private `ai-draft-sources` bucket, `null` if the object can't be signed); `includeVisual`,
  `tone`, `extraInstructions` (step 3).
- `output` — `title`, `body` (re-sanitized with the article allowlist before returning, since the
  admin page renders it as HTML), `sources` (citations), `services` (AI-inferred ids resolved to
  `ArticleService`, unknown ids dropped), `countries`, `state`. All null/empty for a failed attempt.

`output` is the AI's **original** draft. Later `ai-refine` passes and the member's own edits
before saving aren't logged — compare against the linked `article` for the saved version.

**Errors:** `401` · `403` not admin or lacks `manageArticles` · `400` `id` isn't a UUID · `404`
not found. Codes: `404 AI_GENERATION_NOT_FOUND`.

## Articles — not built yet (explicitly deferred)

- Admin AI-generations log: pagination beyond the 200 most recent, and logging `ai-refine` passes
  (only the original `ai-draft` output is recorded today).

- Tags, AI-generated summary bullet points, view/like/comment counters — none of these are real
  persisted per-article data (tags are a cosmetic, client-derived suggestion shown during writing,
  never saved — matches the prototype's own tags-are-UI-only behavior; summary points are a
  static seed-data lookup; engagement is anonymous `localStorage` state in the prototype) — out of
  scope for this contract.
- `category`/`country` query-param filtering on `GET /v1/articles` — the prototype (and this
  build) filter client-side over the full published set; not built server-side yet.
- Email/notification when an article is approved or rejected — no email infrastructure exists yet
  (root CLAUDE.md's "not yet applicable" list); the author finds out by checking My Articles.

## Platform stats

### 🌐 `GET /v1/stats`

Added 2026-11-14. The home page hero's four figures, counted live (no personal data).
**Response `200`:** `PlatformStatsResponse` — `{ members, jurisdictions, practiceAreas, consultations }`:
active members (`member_profiles.status = 'active'`); distinct countries among them (case- and
whitespace-insensitive, `Other`/blank not counted); active categories; every consultation request
received so far, whatever its status.

## Events

Backing `apps/backend/src/events/`. Schema: `docs/database-erd.md`. Shared types:
`packages/shared-types/event.ts`. The `events` table itself already existed (schema-only, per
`docs/master-tdd.md`'s prior "🧱 Schema only" status) — only the module/controller/service were
missing.

### 🌐 `GET /v1/events`

**Query params:** `upcoming` (optional, default `true`) preserves the dashboard's published,
not-yet-ended list. With `upcoming=false`, results are filtered and paginated:

| Parameter       | Rules                                                                                                                                                                                                                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `from`          | Optional ISO date; event end (or start when no end) must be on or after this UTC day.                                                                                                                                                                                                                                                        |
| `to`            | Optional inclusive ISO date; event start must be before the following UTC day.                                                                                                                                                                                                                                                               |
| `startFrom`     | Optional ISO date (added 2026-10-31, additive); event start must be on or after this UTC day — unlike `from`, an event already running is excluded. The events page uses it so each month lists an event once, where it starts.                                                                                                              |
| `country`       | Repeatable country string, at most 20, each at most 100 characters; matches any selected country.                                                                                                                                                                                                                                            |
| `format`        | Repeatable `in_person`, `hybrid`, or `virtual`, at most 3; matches any selected format. (The events page shows two toggles and treats hybrid as both: In Person → `in_person`+`hybrid`, Online → `virtual`+`hybrid`, both → `hybrid`.)                                                                                                                                                                                                                                                      |
| `categoryId`    | Repeatable category UUID, at most 30; events tagged with any of them (`events.category_ids`).                                                                                                                                                                                                                                                |
| `serviceLineId` | Repeatable service line UUID, at most 10; events tagged with any category in those lines. With `categoryId`, narrows the categories to those lines.                                                                                                                                                                                          |
| `q`             | Optional free text, at most 200 characters. Split into up to 6 words (stopwords like "in"/"events" dropped, simple plurals trimmed, punctuation stripped); every word must appear in the title, description, type, organiser, city or country (case-insensitive). Instant keyword matching — the conversational search is `POST /v1/search`. |
| `type`          | Repeatable event type label (e.g. `Seminar`, `Webinar`), at most 20, each at most 60 characters; exact match on `event_type`, any selected type.                                                                                                                                                                                             |
| `organiser`     | Repeatable organiser name (2026-11-01, additive), at most 20, each at most 200 characters; exact match on `organiser_name` (values from `GET /v1/events/organisers`), any selected organiser. |
| `kind`          | Optional `events` or `courses` (2026-11-30, additive) — the events page's two tabs. `courses` = `event_type` in `COURSE_EVENT_TYPES` (`Certificate Course`, `Training`); `events` = every other type, untyped events included. Omitted = both. ANDed with `type`. Same param on `/events/calendar`, `/events/days`, `/events/organisers` and `/events/stats`. |
| `page`          | Integer ≥1, default 1.                                                                                                                                                                                                                                                                                                                       |
| `pageSize`      | Integer 1–1000, default 50.                                                                                                                                                                                                                                                                                                                  |

Filters combine with AND. Published events only, ordered by `start_date` ascending then `id`
for stable paging. `from`/`to` match events overlapping the requested span.
**Response `200`:** `EventDto[]`, with `X-Total-Count` (all matching rows, exposed through CORS)
when `upcoming=false`. Invalid query values → `400 VALIDATION_FAILED`; reversed ranges →
`400 EVENT_RANGE_INVALID`. The public events page queries one month at a time (6 per page, each
month with its own "Load more"; months after the first add `startFrom`); the home calendar queries
the visible month.

### 🌐 `GET /v1/events/calendar`

The home page's month grid (2026-10-31). **Query:** `from`, `to` — ISO dates (YYYY-MM-DD),
inclusive, at most 62 days apart (`400 EVENT_RANGE_INVALID` otherwise); optional `kind`
(`events`|`courses`, 2026-11-30 — the home page passes `events`). **Response `200`:**
`EventCalendarResponse` — `{ days: { date, count, events }[] }`, only days with at least one
published event, ascending. `date` is the UTC day; `count` is every published event running that
day (multi-day events count on each day); `events` holds only two — events starting that day first (earliest first), then ones already
running — as
`CalendarEventDto` `{ id, title, startDate, endDate, country, eventFormat }` — no description. A
busy month is ~16 KB instead of ~900 KB for the full event list.

### 🌐 `GET /v1/events/organisers`

Added 2026-11-01. Every organiser with at least one published event (past or upcoming), for the
events page's organiser filter. Optional `kind` (`events`|`courses`, 2026-11-30) counts only that tab's events. **Response `200`:** `EventOrganiserDto[]` — `{ name, count }`,
most events first, ties by name. Names are returned as stored (pass them back as `organiser` on
`GET /v1/events`); blank organisers are skipped. Read in 1000-row chunks and counted in the
service (PostgREST can't group).

### 🌐 `GET /v1/events/stats`

Added 2026-11-01. The events page sidebar's figures over published events still running today
(UTC) or later — the same set as the page's default "Upcoming" filter. Optional `kind`
(`events`|`courses`, 2026-11-30) narrows it to that tab. **Response `200`:**
`EventStatsResponse` — `{ upcoming, countries, organisers }`: the event count, and distinct
countries / organisers among them (case- and whitespace-insensitive; online events have no
country).

### 🌐 `GET /v1/events/days`

Required `from` and `to` ISO dates define an inclusive UTC span of at most 400 days.
Returns `{ "days": ["2026-12-01", "2026-12-02"] }`: sorted distinct `YYYY-MM-DD` dates on
which any published event runs, clipped to the requested span (including multi-day events).
No country/format filters; optional `kind` (`events`|`courses`, 2026-11-30) limits the dots to
that tab. Invalid values → `400 VALIDATION_FAILED`; reversed or oversized
spans → `400 EVENT_RANGE_INVALID`. Used for date-picker dots.

## Events — admin

🛡️ `manageEvents` on every route below — same posture as Membership applications admin: base
`admin` role re-checked fresh (`RolesGuard`), then `admin_role` re-checked fresh against the
`manageEvents` permission (`AdminPermissionGuard`). Direct admin CRUD only — no public
suggestion-queue submission endpoint exists yet (see "Not built yet" below).

### 🛡️ `manageEvents` `GET /v1/admin/events`

Every event regardless of `status` (draft and published), chronological by `start_date` — same
ordering as the public browse list, just not status-filtered. Backs the admin list at
`/admin/events`.

**Response `200`:** `EventDto[]`.

### 🛡️ `manageEvents` `GET /v1/admin/events/:id`

Single event, any status. Backs the admin edit page's prefill — no public by-id endpoint exists
to reuse (the public route only ever needed list shapes).

**Response `200`:** `EventDto`. **Errors:** `404` not found. Codes: `404 EVENT_NOT_FOUND`.

### 🛡️ `manageEvents` `POST /v1/admin/events`

Creates an event. Slug is generated server-side from `title` (never client-writable, same
posture as article slugs).

**Request:** `CreateEventRequest`. `status` optional — **omitting it defaults to `'draft'`**,
matching the `events.status` column's own default; the admin form always sends an explicit
draft-or-publish choice, so this only matters as a safety net. A draft only needs `title`,
`description`, `startDate` (the DTO's unconditional requireds) — see **Publish requirements**
below for what else is enforced when `status: 'published'`.

**Field rules (2026-10-30, `400 VALIDATION_FAILED`, same on `PATCH` and per CSV row):** `title` ≤
200, `description` ≤ 20000, `shortDescription` ≤ 500, `eventType`/`country`/`city` ≤ 100,
`venueName`/`organiserName` ≤ 200; `coverImageUrl`/`registrationUrl` ≤ 2048 and **http(s) only**
(a scheme-less `www.example.com` is still accepted); `startDate`/`endDate` must be ISO 8601
(`@IsDateString`); `timezone` must be an IANA zone (`@IsTimeZone`, e.g. `Asia/Kolkata`), ≤ 64.
`categoryIds` (2026-10-31): optional array of at most 5 category UUIDs, each checked against the
active categories (`400 EVENT_CATEGORY_INVALID`). Omitted on create → inferred from the title and
description by keyword rules (`apps/backend/src/events/event-categories.ts`); on `PATCH`, omitted
leaves them unchanged. CSV export/import carry a `categories` column of category names separated
by `;` — a blank cell infers them, an unknown name is a row error.

**Response `201`:** `EventDto`. **Errors:** `401` no/invalid token · `403` not admin or missing
`manageEvents` · `400` validation failure (including publish requirements, see below) · `409
EVENT_SLUG_TAKEN` (lost the slug race 3 times — each loss regenerates the slug and retries). Codes:
`400 VALIDATION_FAILED` · `409 EVENT_SLUG_TAKEN`.

### 🛡️ `manageEvents` `PATCH /v1/admin/events/:id`

Partial update — only provided fields change, including `status` (draft ⇄ published).

**Request:** `UpdateEventRequest`. **Response `200`:** `EventDto`. **Errors:** `401` · `403` ·
`404` not found · `400` validation failure (including publish requirements, see below). Codes: `404 EVENT_NOT_FOUND`.

**Clearing an optional field:** every optional field accepts `null` in addition to its normal
type. An **omitted** key leaves that column unchanged (standard partial-update semantics); an
**explicit `null`** clears it. This distinction only matters for `PATCH` — on `POST` the two are
equivalent, since `EventsService.create()` falls back to `?? null` either way.

#### Publish requirements

`title`, `description`, and `startDate` are always required (DTO-level `@IsNotEmpty`). The
remaining fields are optional on a DTO level — a draft can omit all of them — but are enforced by
`EventsService` (`apps/backend/src/events/publish-requirements.ts`) whenever the event's _effective_
status resolves to `'published'`: `organiserName`, `endDate`, `eventFormat`, `eventType`, `city`,
`country`, `registrationUrl`. "Effective" means `dto.status ?? <current row's status for PATCH>`
checked against the _merged_ fields (existing row's values patched with whatever this request
provides) — not just what's present in a single request body. This closes two gaps a pure
per-request check would miss: publishing a draft that already has some fields set via a prior save
(PATCH `{status: 'published'}` alone must still see those fields), and a status-less PATCH against
an already-published event trying to blank out a required field (e.g. `{city: ''}`).

On failure: `400` with one message per missing field (e.g. `"Organizer is required to publish an
event."`), same array-of-strings shape as class-validator's own errors.

### 🛡️ `manageEvents` `DELETE /v1/admin/events/:id`

**Response `204`.** **Errors:** `401` · `403` · `404` not found. Codes: `404 EVENT_NOT_FOUND`.

### 🛡️ `manageEvents` `GET /v1/admin/events/export`

Streams every event (any status) as a CSV file (`Content-Type: text/csv`, `Content-Disposition:
attachment; filename="events.csv"`). Columns, in order: `id, title, slug, description,
shortDescription, coverImageUrl, startDate, endDate, timezone, eventType, eventFormat, country,
city, venueName, isFree, registrationUrl, organiserName, status, createdAt, updatedAt`. Re-uploading
this file unmodified to `POST /v1/admin/events/import` is a no-op (every row matches its own `id`
and gets rewritten to the same values).

### 🛡️ `manageEvents` `POST /v1/admin/events/import`

Bulk create/update/delete via a CSV upload (`multipart/form-data`, field `file`). `.csv` only today
— `.xlsx`/Excel support is deferred, not silently dropped.

**Semantics — each row is the full desired state of one event (a replace, not a partial patch),
and the whole file is treated as a full sync:**

- `id` blank → creates a new event. `slug` is generated server-side from `title` (never
  client-writable, same as `POST /v1/admin/events`) — any `slug` value in the row is ignored.
- `id` filled and matches an existing event → replaces every column on that row except `slug`
  (slug is permanent once assigned, same as a single `PATCH`).
- `id` filled but matches no existing event, or the same `id` appears on more than one row → row
  error (see below).
- Any existing event whose `id` isn't present anywhere in the file → **deleted**. This is a full
  sync, not an additive import — omitting a row deletes that event.
- Required per row: `title`, `description`, `startDate` (unconditional, same as
  `CreateEventRequest`). If the row's `status` is `published`, the same 7 fields
  `publish-requirements.ts` enforces on a single create/update are re-checked against this row's
  own values (not merged with any existing row — a row stands alone).
- `isFree`: `"true"` or `"false"` (case-insensitive), blank → `false`. `eventFormat`/`status`: must
  be a valid enum value or blank (`status` blank → `draft`). `coverImageUrl`/`registrationUrl`: must
  be a valid URL if present.

**All-or-nothing:** every row is validated before anything is written. If any row fails, **nothing
is written** — `400` with one message per failure, each prefixed `"Row N: ..."` (`N` is the CSV row
number, header counted as row 1), same array-of-strings shape as every other validation error in
this API. A file with zero data rows is rejected outright (`400`) rather than treated as "delete
everything," even though that's what a literal full sync would otherwise do.

**Response `200`** (never `201` — the response is as often all-updates as it is a creation):

```
ImportEventsResponse {
  createdCount: number;
  updatedCount: number;
  deletedCount: number;
  results: { row: number | null; action: 'created' | 'updated' | 'deleted'; id: string; title: string }[];
}
```

`row` is `null` for a `deleted` action, since a deletion is driven by an id's absence from the file,
not by any specific row in it.

**Errors:** `401` · `403` · `404`/`403`/`401` not applicable beyond the controller-level guard ·
`400` no file / wrong extension / empty file / unparseable CSV / missing required column / zero
data rows / any row validation failure (see above, incl. the field rules under `POST`). Codes: `400 FILE_REQUIRED`, `FILE_EMPTY`, `CSV_INVALID`, `CSV_NO_ROWS` · `409 EVENT_SLUG_TAKEN` (the batch's new slugs are regenerated together and retried, 3 attempts).

**Known limitation — not a single DB transaction:** rows are fully validated before any write, so a
write-phase failure only happens on a rare infra error (not a data problem), and at this table's
scale (dozens of rows) re-running the import is a sufficient recovery path. A literal all-or-nothing
guarantee under a mid-write crash would need a Postgres function wrapping the writes in one
transaction — deliberately not built given the above.

### Not built yet (explicitly deferred)

- Public suggestion queue + admin approve/reject moderation of those suggestions
  (`POST /v1/events/suggestions`, admin review endpoints) — `status` already supports the
  underlying state, but no submission endpoint exists yet. The `/events` page's "Suggest an
  event" card remains a `mailto:` link. Direct admin add/edit/delete (above) is built; the
  public-submission half of US-13-01 is not.
- `.xlsx`/Excel upload support for `POST /v1/admin/events/import` — CSV only today, by deliberate
  scope decision, not an oversight.
- A frontend import/export UI on `/admin/events` — this session built and verified the backend
  contract only (curl, per this repo's backend/frontend session split); wiring an upload button and
  a "Download CSV" link into the admin page is separate frontend scope.

## Member directory & profiles

Backing `apps/backend/src/members/`. Schema: `docs/database-erd.md`. Shared types:
`packages/shared-types/member.ts`.

**Admin sub-tier permissions** — ported as real, server-checked authorization from
`assets/admin-data.js`'s existing client-side model (see `docs/database-erd.md` for the full
correction to `roadmap.md`'s scoping). Three roles (`super_admin`, `content_manager`, `reviewer`),
each mapped to a fixed permission list in `apps/backend/src/auth/constants/admin-permissions.ts` —
a backend constant, not a DB table, same "simplest thing that works, no admin UI to manage it yet"
call already made for coupons. A route tagged 🛡️ _permission_ below requires `role='admin'` **and**
that the caller's `admin_role` (fresh-read from `profiles`, never trusted from the JWT — same
posture `RolesGuard` already uses for the plain `admin` role) maps to a role carrying that
permission. A plain `admin` with no `admin_role` set is treated as `super_admin` (has every
permission) — this only matters for accounts created before this session; every admin created going
forward should get an explicit `admin_role`.

### 🌐 `GET /v1/members`

The directory list — published/active members only.

**Query params:** `q` (case-insensitive substring match across name, headline, bio, firm,
city/state/country, and the names of the member's services or their categories), `serviceId` (repeatable),
`categoryId` (single — broadens to "any service in this category"; combined with `serviceId`, both
must match), `country` (repeatable), `rateMinCents`/`rateMaxCents` (**deprecated 2026-12-07 — accepted
but ignored**, see "Consultation rates are private" below), `sort`
(`featured`\|`newest`\|`tenure`, default `featured`; `rate_asc`/`rate_desc` are deprecated — still
accepted, sorted as `featured`), `page`/`pageSize` (default
`pageSize=8`; **max 50** — the `/members` page asks for 50 per numbered page). Validated
(2026-10-29): `q` ≤ 100 chars, `serviceId`/`categoryId` UUIDs, at most 20 `serviceId`/`country`
values, integer rates, a known `sort` — anything else is `400 VALIDATION_FAILED`. Filtering,
search, sorting and paging run in one SQL function (`member_directory_ids`), so every page is full
and the request size never grows with the data.

**Response `200`:** `MemberListItemDto[]` — id, slug (added 2026-09-27; server-generated, unique,
permanent — the key for `GET /v1/members/:slug` and the frontend's `/members/[slug]` route), name, initials, headline, bio, firmName,
region, country, city, services (`{id, name, categoryId, categoryName}[]`, from `member_services`),
isVerified, badges (added 2026-12-07 — `PublicBadge[]` `{key, label, icon, tone}`: GrowXQ Verified first when `isVerified`, then the stored badges in catalogue order; see `PATCH /v1/admin/members/:id`), memberTier, yearsOfExperience, rateMinCents, rateMaxCents, rateCurrency, photoUrl, joinedAt (membership start timestamp).

**Consultation rates are private (2026-12-07, legal advice).** A member's rate is still collected on
the application and stored (`member_profiles.rate_min_cents`/`rate_max_cents`), but it is never
shown publicly. `rateMinCents`/`rateMaxCents` are `null` on this list, on
`GET /v1/members/:slug/preview` and on `GET /v1/members/:slug` — except on the detail endpoint
for the member themselves and admins with fresh `manageMembers`, who get the real values (the admin
member list and application review keep them too). The fields stay in the shape (they were already
nullable), so this is not a `/v2` change. The rate filter params and rate sorts are ignored rather
than removed so older clients don't get `400`. AI search ignores a stated budget and returns
`rate: null` (see "AI search").
`sort=newest` orders by membership start descending, with profile ID as a stable tie-breaker.
Tenure display strings
(`"18y"`) are **not** returned — format them client-side from the numeric fields.
`bio` is the full field (not pre-truncated) — the directory card excerpt is a client-side
`line-clamp-2`, matching the design's own approach, so no separate excerpt field was added.

**Header `X-Total-Count` (added 2026-10-31, additive):** the total number of matches across all
pages (exposed via CORS like `GET /v1/articles`/`GET /v1/events`), for the directory's page bar.
The body is still a plain array. A page past the end returns `[]` with `X-Total-Count: 0`
(`member_directory_ids` reads the count off its own rows).

### 🌐 `GET /v1/members/stats/countries`

_Added 2026-12-12._ Listed members per country — backs the home page's members globe.
**Response `200`:** `MemberCountryCountDto[]` (`{ country, count, members }`,
`packages/shared-types/member.ts`), most members first, ties by country name. `members` is up to 4
`MemberCountryPreviewDto` (`{ slug, name, initials, photoUrl }`) for the globe's tooltip — those with a
photo first, then the most recently joined; `photoUrl` follows the directory card's rule (uploaded
photo, else the account avatar, else `null`). Counts exactly the
members `GET /v1/members` lists (active member profile on an active, not-deleted account), so the
counts sum to its `X-Total-Count`; a member with no country is left out. `[]` when no member is
listed. No params. Two path segments, so it can never collide with a slug read. Reads at most
1000 member rows (PostgREST's default `max_rows`) — move the grouping into SQL before the
directory passes that.

### 🌐 `GET /v1/members/stats/services`

_Added 2026-12-13._ The services listed members offer — backs the home page's services count and
list (it shows only services someone offers, not the whole taxonomy). **Response `200`:**
`MemberServiceCountDto[]` (`{ serviceId, members }`, `packages/shared-types/member.ts`): one entry per
service at least one listed member offers (`member_services`), with how many do, most first, ties by
id. Ids are `GET /v1/service-lines` service ids; the frontend joins the two for names and grouping.
Same listing rule as `stats/countries` (active member profile on an active, not-deleted account).
`[]` when none. No params. Reads at most 20,000 member-service rows — move the grouping into SQL
before the directory gets near that.

### _member_ `GET /v1/members/me/profile`

_Added 2026-10-23._ The signed-in member's own profile handle — **Response `200`:**
`MyMemberProfileDto` (`{ id, slug, photoUrl }`, `packages/shared-types/member.ts`; `photoUrl` —
the public profile-photo URL or `null` — added 2026-12-04, additive). `404` when the caller has
no member profile; `403` for clients. Two path segments, so it can never collide with a slug read.
Backs the frontend's `/members/me` route, which redirects to `/members/<slug>` (the home hero's
"View my profile" button for members), and the sidebar's signed-in account row (photo + name).

### 🌐 `GET /v1/members/:slug/preview`

_Added 2026-11-07._ Public teaser for the signed-out profile page — **Response `200`:**
`MemberListItemDto` (the same directory-card fields `GET /v1/members` already returns publicly:
name, photo, headline, firm, location, services, tier, years of experience, rate range, bio). Never
includes contact details, work history, credentials, testimonials or any other `MemberDto`-only
field. `404 MEMBER_NOT_FOUND` under the same visibility rule as the full read (listing and account
both active, not deleted) — no owner/admin exception, since the caller is anonymous. Also used for
the article author sidebar when the reader is signed out.

### 🌐 `POST /v1/members/:slug/views`

_Added 2026-11-08._ Counts one view of a member's profile — the profile page calls it from the
browser once per tab session per profile, for signed-out and signed-in readers alike. No request
body. **Response `204`**, always: an unknown or inactive slug, or a signed-in member viewing their
own profile, is simply not counted (so the response reveals neither). Public, but a bearer token is
read if sent — verified locally, only to recognise the self-view. Stored as a per-UTC-day counter in
`daily_stats` (`'member'`, member id, `'profile_views'`) (`docs/database-erd.md`). Not exposed by any read endpoint yet —
collected now so the stat exists once it's worth showing. Not rate-limited beyond the edge limit
(anonymous calls aren't counted by `RateLimitGuard`), so treat the number as an engagement signal,
not an audited figure.

### 🔒 `GET /v1/members/:slug`

**Visibility (2026-10-29):** `404 MEMBER_NOT_FOUND` unless both the listing
(`member_profiles.status = 'active'`) and the account (`profiles.status = 'active'`, not deleted)
are live — the owner and admins with `manageMembers` still see it.

**Keyed on the member's slug, not the UUID** (e.g. `/v1/members/priya-menon`) — changed in place on
`/v1` on 2026-09-27 as a deliberate exception to the "breaking changes go to `/v2`" rule: the
frontend was the only caller, both ship together, and the feature wasn't live yet. A UUID passed
here is treated as a (non-matching) slug and returns `404`. Every other member route below — the
owner-only `/:id/uploads` and `/:id/sections/:section`, and admin `PATCH /v1/admin/members/:id` — stays keyed on
the UUID (`MemberDto.id`): those compare it directly against the caller's JWT, never appear in the
browser's address bar, and the UUID remains the key every other table references.

Full profile — all `member_profiles` columns (incl. `workEmail`, added 2026-10-10), all 8 child arrays, `memberServices`. List items carry `isVerified`; `proofAttachments` appear on items **only for the owner/admins**. Work history is returned newest-first. **Requires
sign-in** (any authenticated role) — a deliberate product decision, not something the static
prototype itself consistently enforces; see `docs/database-erd.md`'s "Design decisions" note.

**Contact details (2026-10-30, product decision):** `contactEmail`, `workEmail`, `contactPhone` and
`linkedinUrl` are returned only to the profile owner, an admin with fresh `manageMembers`, a
`member` whose own member profile is active (`app_member_status` claim, resolved fresh from the DB
when the claim is absent), and a `client` with any `consultation_requests` row to this member (any
status). Everyone else gets `null` for those four. `website` stays public. (`firmWebsite` was removed 2026-11-20: a member has one website, the Contact section's, `website`; migration `0009` copied any application-only value into it.) New field
`contactVisible: boolean` — `true` when the four were included, so the UI can tell "hidden from you"
apart from "not provided". Same rule on the `PATCH /v1/members/:id` response.

**Hidden contact details (2026-12-02):** a member (`PATCH /v1/members/:id`, `contactHidden`) or an
admin (`PATCH /v1/admin/members/:id`, `contactHidden`) can hide those four from everyone. While
either switch is on, only the owner and an admin with fresh `manageMembers` get them; active
members and consultation clients get `null` like everyone else. `website` stays public. New fields:
`contactHidden: boolean` (either switch is on; every viewer, so the UI can explain why) and
`contactHiding: { byMember: boolean, byAdmin: boolean } | null` (owner and member-managing admins
only, `null` for everyone else). The member can't clear the admin's switch.

A member's own published articles are **not** embedded here — fetch
`GET /v1/articles?authorId=:id` separately (see that endpoint's note above). `memberServices`
resolves service (and category) names the same way `ArticleService` does.

**v2 (AI interviewer):** `MemberDto.interviewVerified` (`boolean`) is `true` once the member's
current interview scoring evidenced at least one claim — same source as
`GET /v1/interviews/me`'s `interview.verified`, just on the public shape. Display (badge, copy) is
a frontend decision. `MemberDto.serviceSubtags` (`PublicServiceSubtagsDto[]`) lists, per service,
the sub-tags an admin has accepted (`member_service_subtags.status = 'active'`) — `proposed` and
`member_approved` sub-tags never appear here.

**Response `200`:** `MemberDto`. **Errors:** `401` no/invalid token · `404` no member with that slug, not
`status='active'`, or the caller isn't its owner (same "don't leak existence" posture as a draft
article — a deactivated profile that isn't the caller's own returns `404`, not `403`). Codes: `404 MEMBER_NOT_FOUND`.

### 🔒 `POST /v1/members/:id/uploads`

Requests a signed upload URL for a proof file or a key-client logo — Supabase Storage bucket
(`member-proofs`), member uploads directly to the returned URL, this endpoint never sees file
bytes. `@Roles('member')`, owner-only (`:id` must equal the caller's id).

**Request:** `{ fileName: string (≤200 chars), contentType: 'application/pdf' | 'image/jpeg' |
'image/png' | 'image/webp' | 'image/gif' }` — the bucket enforces the same type list and a 10MB cap
on the upload itself, and `PUT /v1/members/:id/sections/:section` re-sniffs every referenced file's magic bytes
(`400 UPLOAD_INVALID_TYPE` / `UPLOAD_TOO_LARGE`), so the declared type is never trusted alone.
**Response `201`:** `{ uploadUrl: string,
path: string }` — `path` is sent back inside the section payload: as a key-client row's `logoUploadPath`, or, on any list section, as the `url` of a `{ type: 'file', url, label }` entry in that item's `proofAttachments` — call this endpoint once per file when a member attaches multiple.

### _member_ `PATCH /v1/members/:id`

Added 2026-10-21. The member updates their **directly-editable** fields — any combination in one
request, at least one (`400 NOTHING_TO_UPDATE`). Owner-only (`:id` must be the caller — `403`
otherwise). Applies **immediately**, no moderation queue (product decision). Vetted profile content
(bio, engagements, clients, testimonials, …) is not here — it goes through `PUT /v1/members/:id/sections/:section`.
(Briefly shipped as separate `PATCH /v1/members/:id/availability` and `…/photo` routes on 2026-10-21;
consolidated here the same day, before any external consumer — not a `/v2`-worthy break.)

**Request:** `UpdateMemberRequest`, every field optional:

- `isAvailable?: boolean` — the "Available for consultations" switch (profile sidebar + mobile CTA
  bar). Previously a DB default (`true`) no one could change.
- `availabilityNotes?: string | null` — ≤ 200 chars, shown under the status; omit to keep, `null`
  or `""` to clear.
- `photoUploadPath?: string` — new profile photo. Upload the (cropped) image first with
  `POST /v1/members/:id/uploads` (signed URL into the private `member-proofs` bucket), then send the
  returned `path` (must start with `<id>/`). Magic-byte checked: JPEG, PNG or WebP only
  (`400 PHOTO_INVALID_TYPE`), ≤ 5MB (`400 PHOTO_TOO_LARGE`). Copied to a fresh public path in
  `application-assets` (`members/<id>/profile-photo-<uuid>.<ext>`) so caches never serve the old one.
- `contactHidden?: boolean` (2026-12-02) — the member's own "hide my contact details" switch
  (`member_profiles.contact_hidden_by_member`). Doesn't reset `contactVerified` and doesn't touch
  the admin's switch.

All validation runs before anything is written — a rejected photo leaves availability unchanged.

**Response `200`:** the updated `MemberDto` (same shape as `GET /v1/members/:slug` for the owner).
The photo's size is checked from storage metadata **before** it's downloaded (2026-10-30), so an
oversized object fails with `PHOTO_TOO_LARGE` without being read into memory.

**Errors:** `400` validation · `403` not your profile · `404` no member profile. Codes: `403 MEMBER_NOT_OWNER` · `404 MEMBER_NOT_FOUND` · `400 UPLOAD_NOT_OWNED`, `PHOTO_INVALID_TYPE`, `PHOTO_TOO_LARGE`, `NOTHING_TO_UPDATE`, `VALIDATION_FAILED`.

### 🛡️ `manageMembers` `GET /v1/admin/members`

All members, including `deactivated`, unfiltered by the public directory's `status='active'`
constraint.

**Response `200`:** `MemberListItemDto[]` plus `status`, `applicationId`,
`membershipStartedAt`, `renewalPaymentStatus`, `contactHiddenByAdmin`, `renewalDueState` (computed
`active`\|`due-soon`\|`overdue` from `membershipStartedAt` plus a hardcoded 12-month period / 30-day
reminder window — see `docs/database-erd.md`).

### 🛡️ `manageMembers` `PATCH /v1/admin/members/:id`

Admin override of `status`, `membershipStartedAt`, `renewalPaymentStatus`, and (2026-12-02)
`contactHidden?: boolean` — the admin's hide of the member's work email, phone and LinkedIn
(`member_profiles.contact_hidden_by_admin`; the member can't clear it), and (2026-12-07)
`badges?: BadgeKey[]` — **replaces** the member's badges (`member_profiles.badges`; `[]` removes
them all). Allowed keys: `founding_member`, `top_contributor`, `speaker`, `mentor`, `top_rated`
(the fixed list in `packages/shared-types/badges.ts`); duplicates are dropped and the result is
stored in catalogue order; at most 10. `growxq_verified` or an unknown key is `400 BADGE_INVALID`
— GrowXQ Verified is given through `PATCH /v1/admin/members/:id/profile-verification`. Founding
Member was given by migration `0019` to every member active on 2026-12-07; later joiners only get it
here. Does not touch anything
the member's own content (headline, bio, child tables, etc.) — that is edited by the member through
`PUT /v1/members/:id/sections/:section` and verified through the verification endpoints below.

**Response `200`:** the updated admin member record (same shape as one row of `GET
/v1/admin/members`).

### 🔒 `GET /v1/members/:id/recommendations`

Added 2026-10-10. `:id` = recommended member's UUID (`MemberDto.id`). Any signed-in role. Returns
non-hidden recommendations newest first; the recipient and admins also receive hidden ones
(`isHidden: true`). **Response `200`:** `MemberRecommendationDto[]` — `{ id, recipientId, author:
{ id, slug, name, initials, photoUrl }, body, isHidden, createdAt }`. **Errors:** `404` unknown or
non-active member (the owner can still read their own). Codes: `404 RECOMMENDATION_RECIPIENT_NOT_FOUND`.

### _member_ `POST /v1/members/:id/recommendations`

`@Roles('member')`. The caller must be an **active member** writing for **another active member**.
**Request:** `{ body: string }` (10–2000 chars, trimmed, plain text). Published immediately.
**Response `201`:** `MemberRecommendationDto`. **Errors:** `400` validation · `403`
`RECOMMENDATION_SELF` (recommending yourself) or `RECOMMENDATION_AUTHOR_NOT_ACTIVE_MEMBER` ·
`404` `RECOMMENDATION_RECIPIENT_NOT_FOUND` (not an active member) · `409`
`RECOMMENDATION_ALREADY_EXISTS` (one per author/recipient pair).

### _member_ `PATCH /v1/members/:id/recommendations/:recommendationId`

`@Roles('member')`, only the **recommended member** (`:id` must equal the caller). **Request:**
`{ isHidden: boolean }` — hide/unhide. **Response `200`:** `MemberRecommendationDto`. **Errors:**
`403` caller isn't the recipient · `404` recommendation not found under this member. Codes: `404 RECOMMENDATION_NOT_FOUND` · `403 RECOMMENDATION_NOT_RECIPIENT`.

## Member profile — live edits, verification & recommendation requests

**Added 2026-11-15 (contract first; implementation follows in the same branch,
`feature/member-verification`).** Product decision: a member's edits go live **immediately**; the
GrowXQ team verifies afterwards. Entries show a **"Pending Verification"** badge (with a tooltip:
the content is live but not yet checked, and we may ask for proof) until an admin verifies them,
then a tick. Proof is optional and the member's choice; a pending entry invites the owner to add it. Verifiable sections: `engagements`,
`key_clients`, `work_experiences`, `education`, `testimonials`, `awards`, `contact`.
`headline_bio` is free text and carries no badge. The whole-profile "GrowXQ Verified" badge stays
an admin decision (`PATCH /v1/admin/members/:id`).

Types: `packages/shared-types/member-verification.ts`, `recommendation-request.ts`. Schema:
migration `0008` (see `docs/database-erd.md` "Member verification & recommendation requests").

### _member_ `PUT /v1/members/:id/sections/:section`

Owner only. Replaces the whole section **and applies it at once**. `:section` is any
`MemberEditSection`. **Body:** `SaveMemberSectionRequest` — `{ payload }`, the same per-section
shapes the legacy `POST /edits` accepted, except that proof is **per item**
(`proofAttachments` on every list item, including `education`/`work_experiences`) — there is no
shared top-level proof any more. **Response `200`:** `SaveMemberSectionResponse` —
`{ changed, member }` (the owner's `MemberDto`).

Rules:
- **No-op:** a payload equal to the live section (after normalisation) writes nothing and returns
  `changed: false` — nothing is reset.
- **Verification reset:** per item, matched by `id`. A **new** item, or one whose **key fields**
  changed, is saved with `isVerified: false`; any other edit (typos, descriptions, proof added)
  keeps the item's current `isVerified`. Key fields: engagements `title`, `clientName`,
  `isConfidential`, `year`, `url`; key_clients `name`; work_experiences `title`, `company`, the
  start/end month and year, `isCurrent`; education `degree`, `institution`, `field`, `endYear`;
  testimonials `quote`, `clientName`, `clientTitle`, `clientCompany`; awards `title`,
  `issuingBody`, `year`. `isVerified` is never trusted from the payload. Each item also carries two server-owned dates,
  visible to the owner and admins only: `changedAt` (added, or a key field last changed) and
  `verifiedAt` (an admin last verified it; kept through a later edit so "changed since verified" is
  visible, cleared when an admin un-verifies). Neither is accepted from the payload. For `contact` any change
  to a field resets `contactVerified` to `false`.
- Existing validation is unchanged (item caps, `400 PAYLOAD_TOO_MANY_ITEMS`, magic-byte sniffing of
  proof files, `UPLOAD_NOT_OWNED`, work-history ordering…).

**Field changes (additive; old keys are tolerated and ignored on write):**
- `engagements`: `organization` and `clientEmail` are no longer collected (kept on legacy rows,
  never required, not returned for new items). New `isConfidential: boolean`: when true, every
  viewer except the owner and admins sees `clientName: "Confidential client"` — masked
  server-side, never sent. Required: `title` only. `clientName` is optional (blank is stored as
  `null`), and `isConfidential` only applies to a named client: without one it is stored and
  returned as `false`, so a nameless entry never shows the "Confidential client" label (changed
  2026-12-09; older items saved with the tick and no name read back as `false`, and re-saving one
  keeps its verified tick).
- `testimonials`: `clientEmail`, `serviceName` and `occurredOn` are no longer collected.
  `clientName` is now the **person's name**, with `clientTitle` and `clientCompany`. Required:
  `quote` and `clientName`.
- `contact`: `contactEmail` (personal email) is no longer collected or shown; `workEmail`,
  `contactPhone`, `linkedinUrl`, `website` remain.
- Required fields elsewhere: awards `title`; education `degree` + `institution`; work
  `title` + `company` + `startYear`.

**Removed (2026-11-15):** `POST /v1/members/:id/edits`, `GET /v1/members/:id/edits` and the admin
`member-edits` queue (`GET /v1/admin/member-edits`, `GET /v1/admin/members/:id/edits`,
`PATCH /v1/admin/member-edits/:id`). The `member_profile_edits` table is dropped by a later
migration once the new code is live.

**Key-client logos** (`key_clients` items): the browser uploads the file through
`POST /v1/members/:id/uploads` and sends its path as the item's `logoUploadPath`; a client-supplied
`logoUrl` is never trusted. On save the file is magic-byte checked (PNG/JPEG/WebP/GIF, ≤ 2MB, size
read from storage metadata before download), copied to the public `application-assets` bucket at
`members/<memberId>/client-logos/<uuid>.<ext>`, and `logoUrl` is set to its public URL;
`logoUploadPath` is dropped. Items without a new upload keep their live `logoUrl`. Codes:
`400 UPLOAD_NOT_OWNED`, `UPLOAD_INVALID_TYPE`, `UPLOAD_TOO_LARGE`, `LOGO_INVALID_TYPE`, `LOGO_TOO_LARGE`.
Other `400` codes: `ENGAGEMENT_TITLE_REQUIRED`,
`TESTIMONIAL_QUOTE_REQUIRED`, `TESTIMONIAL_NAME_REQUIRED`, `AWARD_TITLE_REQUIRED`,
`EDUCATION_INVALID`, `WORK_HISTORY_INVALID`, `KEY_CLIENTS_LIMIT_EXCEEDED`.

### 🛡️ `manageMembers` `GET /v1/admin/member-verification`

`AdminMemberVerificationSummaryDto[]`: members with unverified items or an unverified contact block,
most to review first — plus members whose entries are **all** verified but who have not been given
the whole-profile badge yet (`readyForBadge: true`). Each row carries `needsReview` (pending entries
plus an unverified contact block) and `profileVerified`.

### 🛡️ `manageMembers` `GET /v1/admin/members/:id/verification`

`AdminMemberVerificationDetailDto`: the member's identity, the live value of every section **with
its proof**, `contactVerified`, `contactHiddenByMember`, `contactHiddenByAdmin` (2026-12-02), `badgeKeys` (2026-12-07 — the member's stored badge keys in catalogue order, for the admin's badge switches; GrowXQ Verified is `member.isVerified`), and `fileUrls` (storage path → signed URL valid
for an hour) for every private proof file on the live items.

### 🛡️ `manageMembers` `PATCH /v1/admin/members/:id/sections/:section/items/:itemId`

**Body:** `AdminSetItemVerifiedRequest` — `{ verified }`. Sets that item's `isVerified` (and stamps
or clears `verifiedAt`). `404 MEMBER_ITEM_NOT_FOUND`.

### 🛡️ `manageMembers` `PATCH /v1/admin/members/:id/contact-verification`

**Body:** `AdminSetContactVerifiedRequest` — `{ verified }`. Sets `contact_verified`.

### 🛡️ `manageMembers` `PATCH /v1/admin/members/:id/profile-verification`

**Body:** `AdminSetItemVerifiedRequest` — `{ verified }`. Sets the whole-profile `is_verified` flag
(the "GrowXQ Verified" badge). Independent of the per-entry ticks; the website only shows the badge
while every entry is also verified. `204`. `404 MEMBER_NOT_FOUND`.

### `MemberDto` additions (owner/admin read of `GET /v1/members/:slug`)

`contactVerified: boolean` (all viewers). There is no admin-to-member messaging: a pending entry just
invites the member to add proof, and attaching proof needs no other signal.

### _member_ `POST /v1/members/:id/recommendation-requests`

`:id` is the member being asked (any **active** member other than yourself). **Body:**
`CreateRecommendationRequestRequest` — `{ message? }` (≤ 500). Sends the
`recommendation_requested` email to the recipient. **Response `201`:** `RecommendationRequestDto`.
Errors: `400 RECOMMENDATION_REQUEST_SELF`; `404 MEMBER_NOT_FOUND` (inactive recipient);
`409 RECOMMENDATION_REQUEST_PENDING` (one open request per pair); `409
RECOMMENDATION_ALREADY_GIVEN` (the recipient already recommended you); `429
RECOMMENDATION_REQUEST_COOLDOWN` (re-asking the same member within 30 days of an ignored or
cancelled request); `429 RECOMMENDATION_REQUEST_LIMIT` (more than 10 open requests).

### _member_ `GET /v1/members/me/recommendation-requests?direction=sent|received`

Default `received` (pending only). `sent` returns every status except that an `ignored` request is
reported to the requester as `pending`. `RecommendationRequestDto[]`.

### _member_ `PATCH /v1/recommendation-requests/:requestId`

**Body:** `UpdateRecommendationRequestRequest`. Recipient `ignore` (silent decline), requester
`cancel`. `403` for anyone else; `409` when the request is no longer pending.

A pending request becomes `fulfilled` automatically when the recipient posts a recommendation for
the requester (`POST /v1/members/:id/recommendations`).

## Member directory & profiles — not built yet (explicitly deferred)

- Promoting an approved `membership_applications` row into a real `member_profiles` row — blocked
  on the applications admin-review endpoint, itself still deferred (see that section above).
- The "Referrals"/gamified-goal dashboard widget — confirmed zero backing logic anywhere in the
  prototype; explicitly dropped, not a shortcut.
- "Schedule a Call" — confirmed frontend-preview-only in the prototype's own code, no backend
  wiring intended.
- Full-text/fuzzy search on `q` — this session's `GET /v1/members` does a straightforward
  `ilike`-style match; a real search index is a separate future concern if the member count grows
  large enough to need one.

## Consultations

Two resources: `consultation_requests` — a client or member requesting time with a member — and
`consultation_messages`, a free-form back-and-forth thread on a request (added by a later product
requirement; direct contact via `mailto:`/`tel:` was the only option at this doc's original
writing). No time-slot scheduling, no rate/payment (per `docs/roadmap.md`'s read of the prototype —
not added without a product decision). A service/category picker (not in the original design
prototype) was added by a later product requirement — see `POST /v1/consultations` below.

### 🔑 `GET /v1/consultations/can-request/:memberId`

Read-only probe the frontend calls before even opening the request form — reports both gates
`POST /v1/consultations` enforces (see below): the pending-duplicate cooldown (checked first) and
the daily rate limit, without requiring the caller to fill out and submit the form first to find
out which one, if either, applies. `memberId` isn't validated as a real member here (a bad id just
can't have a pending request, so `blocked` comes back `false` from that check) — this endpoint is
a cheap read scoped to the caller's own `requester_id`, not a gate.

**Response `200`:** `ConsultationEligibilityResponse` — `{ blocked: boolean; reason: 'pending' | 'rate_limited' | null; retryAfter:
string | null }` — `reason`/`retryAfter` are set whenever `blocked` is `true`; `retryAfter` is the
pending request's cooldown end for `'pending'`, or the rate-limit window's reset time for
`'rate_limited'`. **Errors:** `401` no/invalid token.

### 🔑 `GET /v1/consultations/quota`

The caller's daily request allowance, so the UI can say "2 of 3 requests left today". Uses the same
count and fixed window as the rate limit on `POST /v1/consultations` (below): requests the caller
created since the current window started, across all target members and every status.

**Response `200`:** `ConsultationQuotaResponse` — `{ limit: number; used: number; remaining: number;
resetAt: string }` — `limit` is `CONSULTATION_REQUEST_LIMIT` (default `3`), `remaining` is
`max(0, limit - used)`, `resetAt` is the ISO time the window ends (08:00 UTC with the default 1-day
window). **Errors:** `401` no/invalid token.

### 🔑 `POST /v1/consultations`

Creates a request. Any authenticated role — client, member, or admin — may send one, including to
a member who is themselves a signed-up member (peer-to-peer) — the prototype's own creation flow
never actually restricts this despite its inbox view implying a client/member distinction. Whether
admin accounts should be able to create requests (e.g. for support/testing purposes) hasn't had an
explicit product decision — current behavior simply doesn't restrict it.

The target `memberId` must resolve to a `profiles.role === 'member'` row whose `profiles.status`
is `active` and whose `member_profiles.status` is also `active` — a deactivated/suspended member
is rejected with the same `400`/message as a non-existent or non-member `memberId`, so a caller
can't distinguish "no such member" from "that member is deactivated."

Exactly one of `serviceId`/`customServiceLabel` is required. `serviceId` must be one of the
target member's own offered services (validated server-side against `member_services` — an
arbitrary `services.id` the caller doesn't actually offer is rejected with `400`); otherwise
`customServiceLabel` (free text, max 150 chars) is used. `message` requires a minimum of 100
characters — a quality bar for the member deciding whether to accept, not just formatting
validation.

Rate-limited: `CONSULTATION_REQUEST_LIMIT` (default `3`) requests per
`CONSULTATION_REQUEST_WINDOW_DAYS`-day (default `1`) window, counted across all target members, not
per-member. Windows are fixed-size blocks anchored to 08:00 UTC, not a rolling clock — see
`docs/superpowers/specs/2026-10-01-consultations-backend-design.md` §4 for the exact math. A
multi-day window (`CONSULTATION_REQUEST_WINDOW_DAYS > 1`) anchors to the fixed epoch
`1970-01-01T08:00:00Z`, so e.g. a 7-day window resets on a fixed weekday (Thursdays at 08:00 UTC)
determined by that epoch, not by when the server first started or when any particular user signed
up. The rate-limit check is a count-then-insert read followed by a separate write, not atomic — a
burst of truly concurrent requests from the same user could narrowly exceed the configured limit;
this is an accepted, intentional tradeoff (a soft abuse guard, not a hard limit), not a bug.

Separately, a **pending-duplicate cooldown**: if the caller already has a `'pending'` request to
this same `memberId`, a new one to that member is rejected until either the member decides it
(`completed`/`declined`) or `CONSULTATION_PENDING_COOLDOWN_DAYS` (default `15`) days have passed
since it was sent, whichever comes first — the cooldown expiring on its own means a member who
never responds doesn't block the requester forever. This is per-(requester, member) pair and
independent of the rate limit above (a global per-requester count); a caller can be blocked by one
without the other — checked in that order (cooldown, then rate limit), so when both would apply,
the cooldown's `409` wins. Not atomic with the insert (a read-then-write, same accepted tradeoff as
the rate limit) — a burst of truly concurrent requests to the same member could narrowly both
succeed. See `GET /v1/consultations/can-request/:memberId` above for the pre-flight version of
both checks.

**Request:** `CreateConsultationRequestRequest`. **Response `201`:** `ConsultationRequestDto`.
**Errors:** `401` no/invalid token · `400` validation failure (`VALIDATION_FAILED`, e.g. `message`
under 100 characters), `CONSULTATION_SERVICE_REQUIRED` (neither `serviceId` nor
`customServiceLabel`), `CONSULTATION_SERVICE_NOT_OFFERED` (a `serviceId` the target member doesn't
offer), `CONSULTATION_MEMBER_NOT_FOUND` (`memberId` isn't an active member — one code for missing,
non-member and deactivated alike), `CONSULTATION_SELF` (`memberId === caller.id`) · `409
CONSULTATION_PENDING_EXISTS` caller already has a pending request to this member (body includes
`retryAfter`, the ISO timestamp the cooldown ends) · `429 CONSULTATION_RATE_LIMITED` rate limit
exceeded (body includes `resetAt`, the ISO timestamp the window next resets).

### 🔒 `GET /v1/consultations/mine`

The caller's own sent requests, newest first, enriched with `memberName`/`memberFirmName`/
`memberHeadline`/`memberAvatarUrl`/`memberSlug` (the member they sent each request to) —
`memberSlug` backs the frontend's "View Profile" link — and `serviceName` (resolved from
`services.name` when `serviceId` was set; `null` when `customServiceLabel` was used instead).

**Response `200`:** `ConsultationRequestDto[]`.

### 🔒 `GET /v1/consultations/received`

The caller's received requests, newest first — scoped to `member_id = caller.id`. **The design
prototype (`consultation-requests.html`) has no such filter at all** (shows every request to every
member); this is deliberately not reproduced. Each row is enriched with `requesterIsVerifiedMember`
(computed from `profiles.role`, never client input), `requesterFirmName`, `requesterAvatarUrl`, and
`serviceName` (same resolution as `/mine`, above).

**Response `200`:** `ConsultationRequestDto[]`. **Errors:** `403` caller's role isn't `member`. Codes: `403 CONSULTATION_MEMBERS_ONLY`.

### 🔒 `PATCH /v1/consultations/:id`

The one update endpoint for a consultation request, used by **both participants** and authorized
per field (2026-10-21: the requester's rating moved here from the former
`PATCH /v1/consultations/:id/rating`, removed the same day — pre-production, our frontend was the
only caller). A request carries one of two shapes, never both:

- **Decision — the target member only.** `status` (`completed`|`declined`) + `responseMessage`
  (10–500 chars), sent together. `pending` → `completed`/`declined`; no intermediate state, no
  cancel, no re-opening a decided request. The requester sees `responseMessage` on their `/mine`
  list, so a bare status flip with no explanation isn't enough context.
- **Rating — the requester only.** `rating`, integer 1–5, once the member has marked the request
  **completed** (a `declined` request can't be rated — there was no conversation). This replaces
  the now-closed message composer on the requester's side. **Set once** (2026-10-30): a second
  rating is `409 RATING_ALREADY_SET` (checked up front and atomically — `rating is null` on the
  UPDATE).

**Request:** `UpdateConsultationRequest` (all fields optional). **Response `200`:** `ConsultationRequestDto`.
**Errors:** `401` · `403` wrong participant for the fields sent (decision by a non-member, rating by a
non-requester) · `404` not found · `409` already decided / not `completed` for a rating · `400`
validation, or `NOTHING_TO_UPDATE` (empty body), `MIXED_UPDATE` (decision and rating together),
`DECISION_INCOMPLETE` (`status` without `responseMessage` or vice versa). Codes: `404 CONSULTATION_NOT_FOUND` · `403 CONSULTATION_NOT_PARTICIPANT`, `MEMBER_DEACTIVATED` · `409 CONSULTATION_ALREADY_DECIDED`, `CONSULTATION_NOT_COMPLETED`, `RATING_ALREADY_SET`.

### 🔒 `GET /v1/consultations/:id/messages`

Either participant (the requester or the target member on this request) can read the thread,
regardless of `status` — history stays visible after a decision, only posting new messages closes.
Newest-last (chat order).

**Response `200`:** `ConsultationMessageDto[]`. **Errors:** `401` · `403` caller is neither the
request's `requesterId` nor `memberId` · `404` request not found. Codes: `404 CONSULTATION_NOT_FOUND` · `403 CONSULTATION_NOT_PARTICIPANT`.

### 🔒 `POST /v1/consultations/:id/messages`

Either participant posts a message — only while `status` is `'pending'`. Once the member decides
(`completed`/`declined`), the conversation closes to new messages on both sides; the requester
rates it instead (`rating` on `PATCH /v1/consultations/:id` above).

**Request:** `CreateConsultationMessageRequest` (`body`, 1–2000 chars). **Response `201`:**
`ConsultationMessageDto`. **Errors:** `401` · `403` · `404` · `409` request already decided ·
`400` `body` missing or over 2000 characters. Codes: `404 CONSULTATION_NOT_FOUND` · `403 CONSULTATION_NOT_PARTICIPANT` · `409 CONSULTATION_ALREADY_DECIDED`.

### 🛡️ `manageConsultations` `GET /v1/admin/consultations`

Every request regardless of status or member, newest first, unpaginated (same posture as
`AdminMembersController.listMembers()`).

**Response `200`:** `ConsultationRequestDto[]`.

### 🛡️ `manageConsultations` `PATCH /v1/admin/consultations/:id`

Same transition as the owner-member route, no ownership check. `responseMessage` required, same
validation as the owner-member route above.

**Request:** `UpdateConsultationStatusRequest`. **Response `200`:** `ConsultationRequestDto`.
**Errors:** `401` · `403` · `404` not found · `409` already decided · `400` `responseMessage`
missing or under 10 characters. Codes: `404 CONSULTATION_NOT_FOUND` · `409 CONSULTATION_ALREADY_DECIDED`.

### Not built yet (explicitly deferred)

- `subject`/`description`/`scheduledAt` — schema columns, no UI anywhere in this feature to
  collect or display them. (`serviceId`/`customServiceLabel`/`responseMessage` were schema-only at
  this doc's original writing but are now wired up — see `POST /v1/consultations` and
  `PATCH /v1/consultations/:id` above.)
- The "Schedule a Call" tab in `member-profile.html`'s request modal — Peer Connect-shaped
  scheduling (VC link, AI transcription), out of scope; see `docs/roadmap.md`'s Peer Connect
  section.
- Notifications (new request received, request completed/declined) — no notification
  infrastructure exists yet (`docs/master-tdd.md` Section 8.3).
- Frontend — the request modal, the member's received-requests inbox, and the requester's
  sent-requests page are not built. See `docs/user-stories.md`'s US-11.
- Resetting a decided (`completed`/`declined`) request back to `pending` — the admin dashboard
  prototype (`admin-dashboard.html`) has a "Reset" action; no product decision has been made on
  whether this should be allowed, so no endpoint exists for it.
- Deleting a consultation request — the admin dashboard prototype has a "Delete" action gated by a
  `deleteContent` permission; no endpoint exists for it, and no product decision has been made on
  retention/deletion policy for this resource.

## AI search

Backing `apps/backend/src/search/` (API) and `apps/backend/src/search-worker/` (background worker).
Schema: `docs/database-erd.md` → "AI search". Shared types: `packages/shared-types/search.ts`.
Natural-language questions over members, articles and events. The AI never writes SQL: a planner
turns the question into typed filters, the database does a hybrid (meaning + words + names) search,
and a judge re-scores the candidates and gives each a one-line reason. The short `answer` is then
composed **in code from the returned `results` only** (best matches + the top one's reason, plus
notes about relaxed filters) — it never names anything that isn't in `results`, and never refers to
the judge's internal candidate numbers. (Until 2026-10-20 the judge wrote the answer itself, which
could mention candidates that were filtered out afterwards.)

**v2 (AI interviewer):** a member's card gets two interview-derived lines, both appended last so a
member with neither stays byte-identical to before (`CardBuilderService.buildMember`):
`Interview highlights: <summary>` (the member-approved interview summary, if any — unchanged from
v1) and a new `Interview evidence: <serviceName>: <summary> [<tag>, <tag>, ...] | <serviceName>: ...`
line, one segment per service with **`active`** interview evidence (admin-accepted; `proposed`
and `member_approved` evidence never reaches the card), tags omitted when that service has none.
Because this is part of the tuned card format, re-run the search evaluation (see "AI interviewer"
→ "After the call (worker)" above) before shipping any change to it.

### 🔑 `POST /v1/search`

Signed in, any role. Responses are plain camelCase DTOs (no envelope), like every other route.

**Request** (`SearchRequestDto`) — a question:

| Field   | Type                                                     | Notes                                             |
| ------- | -------------------------------------------------------- | ------------------------------------------------- |
| `query` | string, required                                         | 2–500 characters after trimming (`400` otherwise) |
| `scope` | `'all'`\|`'members'`\|`'articles'`\|`'events'`, optional | default `all`; anything else is `400`             |
| `limit` | integer 1–20, optional                                   | otherwise the number in the question, else 10     |

**Response `200`** (`SearchResponse`): `{ logId, answer, results, applied, degraded, ms }`.

- `results[]` is a union discriminated by `type`: `MemberSearchResult` (`name`, `slug`, `headline`,
  `firm`, `location`, `services`, `available`, `rate` — always `null` since 2026-12-07, member rates
  are private),
  `ArticleSearchResult` (`title`, `slug`, `excerpt`, `countries`, `publishedAt`, `readTimeMinutes`),
  `EventSearchResult` (`title`, `slug`, `summary`, `startsAt`, `endsAt`, `location`, `format`,
  `isFree`, `registrationUrl`). When a topic was searched each also carries `relevance` (0–10),
  `match` (`{ score, label: 'strong'|'good'|'possible', tier: 'best'|'related' }`) and `reason`
  (the judge's one-line explanation of why it fits — additive 2026-10-20, optional). Public display
  fields only.
- `applied` — the filters actually used (`types`, `topic`, `countries`, `city`, `serviceIds`,
  `dateFrom`, `dateTo`, `maxHourlyRateUsd`, `relaxed`). `maxHourlyRateUsd` is always `null` since
  2026-12-07: the planner may still read a budget ("under $500/hr"), but the service drops it before
  searching, because filtering on a private rate would reveal it. `relaxed` lists soft filters dropped
  because nothing matched, in order: practice area → city → country.
- `degraded` — stages that fell back, in `'planner'`\|`'embedding'`\|`'judge'`. Results are still
  returned (planner down → plain keyword search; embedding down → keyword only; judge down →
  unscored top results with a generic answer).
- `logId` — id of the `search_query_log` row for this question (`null` if logging failed).

**Privacy:** member contact details (email, phone, LinkedIn) never reach OpenAI or the client. Card
text is redacted before it is stored/embedded, and the answer and results are scrubbed again on
the way out. Since 2026-10-30 card text also skips `companyUrl`/`website`/`linkedinUrl` and any
contact/email/phone jsonb keys, and redaction also removes local-format phone numbers and
`wa.me`/WhatsApp links. Internal failures: the search tables → `500 SEARCH_DB_ERROR`; the OpenAI
client → `503 AI_NOT_CONFIGURED` / `502 AI_PROVIDER_ERROR` — but `POST /v1/search` still degrades
(see `degraded`) rather than failing for planner/embedding/judge errors.

**Feedback** — same route, `action: 'feedback'`:

```json
{ "action": "feedback", "logId": "<logId from an answer>", "rating": 1, "note": "optional, max 500" }
```

`rating` is `1` or `-1`. Response `200`: `{ ok: true }`. The update is scoped to the caller's own
`search_query_log` row; rating someone else's `logId` is accepted but changes nothing.

**Errors:** `400` (validation, query length, missing `logId`/`rating` for feedback), `401` (not
signed in), `429`. Codes: `400 SEARCH_QUERY_LENGTH`, `SEARCH_FEEDBACK_INVALID`.

**Rate limits** — `429` with body `{ statusCode: 429, code: 'RATE_LIMITED', message, retryAfterSeconds: 30 }`:

- questions: **10 per minute and 100 per hour** per user;
- `action: 'feedback'`: its own, looser **30 per minute** (separate counter).

Counts are kept in memory, so they are **per API instance** (a second API instance has its own
counters). Keyed by user id.

**Latency:** several seconds is normal — it is two sequential AI calls plus the database. Measured
on dev (5 sequential questions, 40 documents): median ≈ 7.4 s, worst ≈ 15.5 s end-to-end; planner
≈ 1.6 s, judge ≈ 3.1 s, hybrid search + hydration ≈ 2.2 s, embedding ≈ 0.5 s (cached topics: 0).
The first call after a cold start is the slowest.

**Worker:** cards are rebuilt and embedded by a separate process (`pnpm worker`, one container,
no HTTP port): an embedder loop (~1 min) and an outbox loop (~15 s). Search works without the worker for already-indexed content,
but new/changed members, articles and events only appear once it has run.

**Old → new names** (the contract this replaces was the `ai-search` Supabase Edge Function; nothing
consumed it yet, so there is no compatibility shim):

| Old (Edge Function)                                                  | New                                                                           |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `log_id` (request and response)                                      | `logId`                                                                       |
| `retry_after_seconds`                                                | `retryAfterSeconds`                                                           |
| result `rate.min_cents` / `max_cents`                                | `rate.minCents` / `maxCents`                                                  |
| article `published_at`, `read_time_minutes`                          | `publishedAt`, `readTimeMinutes`                                              |
| event `starts_at`, `ends_at`, `is_free`, `registration_url`          | `startsAt`, `endsAt`, `isFree`, `registrationUrl`                             |
| `applied.service_ids`, `date_from`, `date_to`, `max_hourly_rate_usd` | `applied.serviceIds`, `dateFrom`, `dateTo`, `maxHourlyRateUsd`                |
| error body `{ error }` only                                          | `{ statusCode, code, message }` (+ `retryAfterSeconds` on 429) — see "Errors" |
| `search_query_log.applied` (stored snake_case)                       | stored camelCase from now on; older rows keep the old keys                    |

Operational command (in `apps/backend`): `pnpm worker` (the background worker, locally).

## Account

### 🔑 `GET /v1/me`

The caller's identity as the API sees it — read from the verified JWT, no database call.
**Response `200`:** `MeResponse` (`packages/shared-types/account.ts`) — `{ id, email, role, status,
memberStatus, firstName, lastName }`; `status`/`memberStatus` (added 2026-10-29) come from the
`app_status`/`app_member_status` claims (see `docs/auth.md`).

### 🔑 `GET /v1/me/contact`

The caller's own `phoneCountryCode`/`phone` (`profiles.phone_country_code`/`profiles.phone`).
Added for the consultation request form's phone-number prefill — the frontend's normal fast-path
session read (`getSessionUser()`) only sees the Supabase JWT's claims (name, email, role), which
don't carry phone, so this is the one real database read needed to get it. Both fields are `null`
when the caller never set a phone number (the common case for OAuth signups) — this is not a 404,
a signed-in caller always gets a `200` with possibly-null fields.

**Response `200`:** `MyContactResponse` — `{ phoneCountryCode: string | null; phone: string | null }`.

## Health & smoke tests

Backing `apps/backend/src/app.controller.ts` and `apps/backend/src/auth/auth.controller.ts`. Not
rate-limited beyond the default; `/v1/health*` isn't access-logged.

### 🌐 `GET /v1/health`

Liveness — answers without touching the database. **Response `200`:** `{ status: 'ok', uptime:
number }` (process uptime in seconds).

### 🌐 `GET /v1/health/ready`

Readiness (added 2026-10-30) — a HEAD select of one `profiles.id` through the service-role client,
3s timeout. Use this one for a container/Coolify health check. **Response `200`:** `{ status: 'ok'
}`. **Errors:** `503 DATABASE_UNAVAILABLE` ("Service temporarily unavailable.") when the database
doesn't answer in time.

### 🌐 `GET /v1/hello`

Connectivity smoke test. **Response `200`:** `{ message: string, timestamp: string }` (ISO 8601).

### `member` `GET /v1/member/ping`

Role-gate smoke test (`@Roles('member')` — admins pass too). **Response `200`:** `{ ok: true, as:
Role }`. **Errors:** the auth codes above (`403 ROLE_REQUIRED`, `MEMBER_DEACTIVATED`).

### `admin` `GET /v1/admin/ping`

Admin-gate smoke test (`@Roles('admin')`, freshly re-checked). **Response `200`:** `{ ok: true, as:
'admin' }`. **Errors:** `403 ROLE_REQUIRED`, `ADMIN_NOT_CONFIRMED`.

## Perks & Learnings (US-14, backend implemented 2026-10-29)

Source contracts: `packages/shared-types/resource.ts`; validation:
`apps/backend/src/resources/dto/`. References are the teammate's
standalone Perks/Learnings HTML files, plus the seeded schema. The original reference files
were removed after frontend implementation at the user's request; see `docs/design-system.md`
for the durable UI mapping.
User progress/saves/notes/completion tracking are out of scope. Templates were added 2026-10-30 — see
"Templates" below.

### Public browse and role-shaped detail

| Method | Route                 | Result                                            |
| ------ | --------------------- | ------------------------------------------------- |
| GET    | `/v1/perks`           | `PerkDto[]`                                       |
| GET    | `/v1/perks/:slug`     | `PerkDto`                                         |
| GET    | `/v1/learnings`       | `LearningDto[]`                                   |
| GET    | `/v1/learnings/:id`   | `LearningDto`                                     |
| GET    | `/v1/collections`     | `CollectionDto[]` with ordered, role-shaped items |
| GET    | `/v1/collections/:id` | `CollectionDto`                                   |

Metadata is public. Send `Authorization: Bearer <access_token>` to get authorized content.
An absent token means guest; a supplied malformed/expired/forged token returns **401**, never
an unverified role. Responses send `Cache-Control: private, no-store` and `Vary: Authorization`.
Inactive resources/collections are omitted; inactive or unknown detail returns **404** (`PERK_NOT_FOUND` / `LEARNING_NOT_FOUND` / `COLLECTION_NOT_FOUND` / `TEMPLATE_NOT_FOUND`).
UUID parameters are validated (**400**). Lists return complete ordered arrays (sortOrder then ID),
without pagination. Optional list filters: `q` (case-insensitive name/title + description/summary),
`category`, `audience=tax|legal|audit`, `level=beginner|intermediate|advanced`,
`featured=true|false`, `kind=learning_playlist|perk_stack|template_kit|perk_category`. Use only filters relevant to the
resource; collections have kind/audiences, perks category/featured, and learnings category/audiences/
level/featured. Invalid enum filters and unknown query fields return **400**.

| Viewer                 | Perk offers                                                                                                        | Learning playback URL                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Guest                  | No codes, offer text, redemption links, terms or expiry                                                            | Never returned, including `access=open`             |
| Signed-in client       | Only `user_*` tier, if live, unexpired and redeemable                                                              | `open`, or `auto` when first in any active playlist |
| Member                 | `member_*` tier; falls back to the `user_*` tier when `member_offer` is empty. Live, unexpired and redeemable only | Every active video                                  |
| Admin on public routes | Same as member                                                                                                     | Every active video                                  |

A member never sees less than a client: with no `member_offer`, a member gets the `user_*` tier (added 2026-10-30). A client never gets the `member_*` tier. `coming_soon` and expired offers
are withheld for every public viewer, including admin. Expiry is inclusive through its UTC date.
Public perk fields use a single `offer`, `couponCode`, `offerUrl`, `offerTerms`, `offerExpiresAt`,
`canRedeem`, and `lockReason` (`sign_in`, `membership`, `coming_soon`, `expired`, `unavailable`,
or null); raw tier-specific columns are never exposed. A product's ordinary `websiteUrl` is public.

Learning metadata includes `videoProvider`, `isOriginal` (true for GrowXQ's own videos — the
"GrowXQ Specials" section; added 2026-11-30; access rules are the same as curated videos), `canWatch`, `lockReason` (`sign_in`, `membership`,
or null), and `videoUrl` (null when locked). The first-video rule uses the first **stored** ID
of each active playlist, before search/filtering. An explicitly `members` video stays locked for
clients even at position zero; `open` overrides playlist position. An inactive first video does
not promote the second video. A video can be open through any active playlist, regardless of
which collection is being viewed. Reordering/deactivating/deleting a playlist takes effect on the
next request. Exactly five seed videos are client-accessible.

**Tool categories (added 2026-12-12, `0021_perk_categories_and_growxq.sql`).** A collection of
`kind: 'perk_category'` is a Tools-page category: its `itemIds` are perk ids, and one perk can be
in any number of categories. The Tools page builds its category filter from
`GET /v1/collections?kind=perk_category` (title = filter label, `sortOrder` = chip order) and
no longer from `PerkDto.category`, which stays as the perk's primary category for /v1
compatibility. Categories hold hundreds of perks, so callers should always pass `kind` (the
unfiltered list embeds every category's perks). `PerkDto.isGrowxq` / `AdminPerkDto.isGrowxq`
(default false) marks GrowXQ's own products, shown as cards under "GrowXQ products" instead of in
the catalogue list.

Public collections hide inactive children, preserve the remaining order, and return matching
`itemIds` and `items`. Nested items use the same shaping as detail/list routes. Resource asset
paths are expanded to the public `resource-assets` bucket URL. Playback protection is API link
withholding, not DRM: externally hosted/public media can be accessed by anyone who already knows
its URL.

### Admin CRUD — fresh role + `manageResources`

For each resource `{perks|learnings|collections}`:

| Method | Route                      | Body / result                                   |
| ------ | -------------------------- | ----------------------------------------------- |
| GET    | `/v1/admin/{resource}`     | All rows, including inactive; `Admin*Dto[]`     |
| GET    | `/v1/admin/{resource}/:id` | Full `Admin*Dto`                                |
| POST   | `/v1/admin/{resource}`     | `Create*Request`; **201** `Admin*Dto`           |
| PATCH  | `/v1/admin/{resource}/:id` | Non-empty `Update*Request`; **200** `Admin*Dto` |
| DELETE | `/v1/admin/{resource}/:id` | **204**, **404** if absent                      |

No token: **401**. Clients/members or admins without `manageResources`: **403**. Existing global
RolesGuard and AdminPermissionGuard re-check the active admin profile and permission in the DB.
Admin DTOs expose both perk tiers and playback URLs for content management. Slugs are generated
server-side from perk name / collection title; edits preserve them. Supplying `slug`, IDs,
timestamps, or unknown fields is rejected. A create that loses a slug race regenerates the slug and
retries (3 attempts, 2026-10-30); only then **409** (`RESOURCE_SLUG_TAKEN`); other rejected data **400** `RESOURCE_INVALID`.

Required create fields:

- Perk: `name`, `category`, HTTPS `websiteUrl`. Default `offerStatus=coming_soon`.
- Learning: `title`, HTTPS `videoUrl`, positive integer `durationMinutes`, `category`, `level`.
  Defaults: `videoProvider=youtube`, `access=auto`. YouTube URLs require a valid 11-character video
  ID on youtube.com/youtu.be/youtube-nocookie.com (**400** `LEARNING_YOUTUBE_URL_REQUIRED`). `file`
  allows HTTPS hosted video URLs.
- Collection: `kind`, `title`. Default empty `itemIds` and `audiences`. `kind` is immutable: a PATCH
  with a different `kind` is **400** `COLLECTION_KIND_IMMUTABLE` (the same value is accepted as a no-op;
  `UpdateCollectionRequest` should omit it).

All resources support `isActive` (default true), non-negative `sortOrder` (default 0). Perks and
learnings also support `isFeatured` (default false); learnings also take `isOriginal` (default false); perks also take `isGrowxq` (default false). Optional strings/arrays and nullable fields
are listed in the shared contract. PATCH omission preserves a field; null clears only nullable
fields. Required/non-nullable fields reject null; empty patches reject with **400** (`NOTHING_TO_UPDATE`).

For a live perk at least one tier must have offer text and a nonblank code or HTTPS redemption
URL. Offer text without redemption details, or redemption details without offer text, is **400** (`PERK_OFFER_INVALID`; a live perk with no redeemable offer: `PERK_OFFER_REQUIRED`).
`coming_soon` may retain staged offers internally but none are disclosed publicly. To remove a
tier, clear its offer, code and link together. Dates are ISO `YYYY-MM-DD`.

**Playlist/stack membership and reorder:** PATCH `itemIds` with the complete desired ordered UUID
array. Add by including another ID; remove by omitting it; reorder by permuting it. Duplicate,
unknown, or wrong-kind IDs reject the entire write (**400** `COLLECTION_ITEMS_INVALID`; stacks and categories both take perk ids). Up to 1000 IDs (raised from 100 on 2026-12-12 for categories); every reference is
validated against the appropriate table. Inactive items may be staged but remain absent in
public collections. Concurrent full-array edits are last-write-wins. Deleting a perk/video prunes
its ID from all collections via the existing database trigger in the same deletion transaction.

Thumbnails must be our resource-assets copies, never YouTube thumbnail URLs (which reveal the
locked video ID). Accept bucket-relative `learnings/...` paths or HTTPS URLs in our resource-assets
bucket — an HTTPS thumbnail outside it is **400** `LEARNING_THUMBNAIL_INVALID`. Asset content must not embed confidential codes/playback links. No upload endpoint is
added here; use the existing re-runnable resource upload script / provisioned assets.

### Templates (added 2026-10-30)

Downloadable starter documents (Word / Excel / PowerPoint / PDF). **Every template is
members-only.** Files live in the private `template-files` Storage bucket; the stored object path
is never returned by a public route — a member gets a 60-second signed link instead.

| Method | Route                               | Auth               | Result                                                                        |
| ------ | ----------------------------------- | ------------------ | ----------------------------------------------------------------------------- |
| GET    | `/v1/templates`                     | 🌐 optional bearer | `TemplateDto[]` (active only). Query: `q`, `category`, `audience`, `featured` |
| GET    | `/v1/templates/:id`                 | 🌐 optional bearer | `TemplateDto`                                                                 |
| POST   | `/v1/templates/:id/download`        | 🔒 member          | `TemplateDownloadDto` `{ url, fileName, expiresAt }`                          |
| GET    | `/v1/collections?kind=template_kit` | 🌐 optional bearer | Kits with `items: TemplateDto[]`                                              |

`TemplateDto`: `id, slug, title, description, category, highlights[], fileType, fileName,
fileSizeBytes, previewImageUrl, audiences, isFeatured, sortOrder, canDownload, lockReason`.
`previewImageUrl` (added 2026-10-30) is a public teaser image of the first page/sheet/slide — a
`templates/...` path in the public resource-assets bucket (returned as a full URL) or an HTTPS URL;
`null` means the UI shows a designed cover (`sign_in` for guests,
`membership` for clients, `null` for members/admins). No path or URL field.

**Download** — guest **401**, client **403** (JWT role). Because a JWT role can lag a membership
change by up to the token lifetime, the service then re-reads `profiles` and requires an active
`member`/`admin` (**403** `TEMPLATE_MEMBERS_ONLY` otherwise). Unknown or inactive id **404** `TEMPLATE_NOT_FOUND`. The signed URL is valid for
60 seconds, for that one object only, and carries `Content-Disposition: attachment` with the
template's `fileName`.

**Admin** (🛡️ `manageResources`, same fresh-admin guard as the rest of this module):

| Method | Route                          | Notes                                                                                                                                                                                                                                                                                                                                                                                           |
| ------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/v1/admin/templates` / `/:id` | `AdminTemplateDto` incl. `filePath` and `isActive`                                                                                                                                                                                                                                                                                                                                              |
| POST   | `/v1/admin/templates/upload`   | Multipart field `file`, ≤15MB. Type sniffed from the bytes (`file-type`): docx/xlsx/pptx/pdf only, else **400** (`FILE_REQUIRED` / `FILE_EMPTY` / `FILE_TOO_LARGE` / `FILE_INVALID_TYPE`). Stored at `uploads/<uuid>.<ext>`; returns `TemplateUploadDto` `{ filePath, fileName, fileSizeBytes, fileType }` — the file name is the uploader's, stripped of any path and given the true extension |
| POST   | `/v1/admin/templates`          | `CreateTemplateRequest` = metadata + the upload response. `filePath` must match `^(starter\|uploads)/[a-z0-9-]+\.(docx\|xlsx\|pptx\|pdf)$`, end in `fileType`, and exist in the bucket, else **400** (`TEMPLATE_FILE_TYPE_MISMATCH` / `TEMPLATE_FILE_REQUIRED`). Slug generated server-side                                                                                                     |
| PATCH  | `/v1/admin/templates/:id`      | Partial. Swapping `filePath` deletes the old `uploads/` object once nothing references it                                                                                                                                                                                                                                                                                                       |
| DELETE | `/v1/admin/templates/:id`      | **204**. Pruned from every kit (DB trigger); its `uploads/` file is deleted. Seed `starter/` files are kept                                                                                                                                                                                                                                                                                     |

Kits use the existing collection routes with `kind: 'template_kit'`; `itemIds` must be template ids.

### Verification

There are no automated tests for this module (the one-off dev scripts were removed 2026-10-30).
Verify a change by calling the API as each role with the Postman collection: a guest (no token),
a client, a member and an admin. Confirm codes, offer links, playback URLs and template file
paths never reach a role that shouldn't see them, and that admin routes return **403** to
non-admins.

## Consent Policies

No routes. The legal documents (User & Member Agreement, Privacy Policy, Cookie Policy, LinkedIn
Profile Import Consent Policy) are frontend pages at `/legal/<slug>` with their text in
`apps/frontend/lib/legal/`. `GET /v1/consent-policies/:slug` (which returned a signed URL to a PDF)
was removed on 2026-11-30, together with the PDFs; the old `/consent/<slug>` frontend URLs redirect
to the pages. `consent_policies` remains the record of each document's current version — see
`docs/database-erd.md`'s "Consent Policies" section.

**Membership application submission** (`POST /v1/applications/me`, `status: 'submitted'`) now
resolves the real active version for each ticked consent server-side — `termsVersionAgreed`/
`privacyVersionAgreed` sent by the client are only checked for truthiness (did they tick the
box), never stored as-is; the actual value written is always looked up fresh from
`consent_policies` at the moment of submission.

## Email engine

Backend: `apps/backend/src/email/`; shared contract: `packages/shared-types/email.ts`. **Email
content lives in Resend** — subject, HTML, versions, previews and test sends are done in Resend's
template editor (designs to paste in: `docs/email-templates/`). This API only decides *when* and *to
whom*: each app event (automation) points at a published Resend template by id or alias, and every
send is queued, retried and recorded here. Announcements/newsletters use Resend Broadcasts, not
this API.

All `/v1/admin/email/*` endpoints require an active admin session plus `manageEmails` (super_admin
only; legacy null admin_role keeps the existing super-admin behavior).

| Method | Path under `/v1/admin/email` | Request / response |
|---|---|---|
| GET | `/automations` | `EmailAutomationDto[]` — key, name, description, enabled, `resendTemplate`, the `variables` the event supplies |
| PATCH | `/automations/:key` | `{ enabled?, resendTemplate? }` → `EmailAutomationDto`; `resendTemplate` matches `^[A-Za-z0-9_-]{1,100}$` |
| GET | `/messages` | `EmailMessageListResponse` (`{ items, total }`) and `X-Total-Count` |
| GET | `/messages/:id` | `EmailMessageDto` |
| POST | `/messages/:id/cancel` | Queued only → 204; atomic status precondition |
| POST | `/messages/:id/retry` | Failed only → 204; clears attempts/error/lease and queues immediately under a fresh provider idempotency key |

Message list filters: `status`, `automationKey`, `email` (exact, case-insensitive); `page` (default
1) and `pageSize` (default 20, 1–100).

**Template variables.** Every email is sent with `NAME` (the recipient's first name, `there` when
blank — Resend reserves `FIRST_NAME`) and `SITE_URL` (the backend's `SITE_URL`, so image and link
paths resolve per environment: `{{{SITE_URL}}}/brand/email/logo-dark.png`). `renewal_due_soon`
also sends `RENEWAL_DATE` (e.g. `7 Dec 2026`); `application_rejected` also sends `REASON` (the
admin's `rejectionReason`, unescaped — it is internal/admin-authored text, not end-user input).
`application_sent_back` sends `REVIEW_COMMENTS` with HTML-escaped reviewer comments and HTML line
breaks. If the formatted comment exceeds Resend's 2,000-character limit, the email shows a preview
and directs the applicant to the full comment in `/apply`. Set a Resend fallback for this variable
so messages queued before the change can still send. A template must declare only these variables.
A declared variable with no fallback that the event doesn't send
makes Resend reject the send (the message fails with `Resend HTTP 422` — fix the template, then
retry the message).

**Recipient.** Every email goes to the recipient's **work email** only — the application's
`workEmail` for submission confirmations and review decisions, `member_profiles.work_email` for
renewal reminders. There is no fallback to the contact or login email; without a work email nothing
is queued.

**Automations.** `founding_application_submitted` → `founding-seat-held` (initially enabled),
`application_submitted` → `application-received` (initially disabled), `renewal_due_soon` →
`renewal-due-soon` (initially disabled), `application_approved` → `application-approved` (initially
disabled), `application_rejected` → `application-rejected`, and `application_sent_back` →
`application-sent-back` (both initially disabled). A successful
application submission chooses the founding automation when `SITE_LAUNCHED=false` or
`GROWXQ_LAUNCH_MODE=true`, otherwise the regular one. Enqueue failures are logged without failing
the saved submission. `PATCH
/admin/applications/:id` (see "Membership applications — admin") enqueues `application_approved`
`application_rejected`, or `application_sent_back` the same way — best-effort, after the decision is committed, never
failing the review itself. Renewal reminders go to active members with a null/non-paid payment override,
within the 30 days before their 12-month anniversary. Each message snapshots the template it was
queued with. Duplicate protection: one message per application/event (a new application after a
rejection gets its own confirmation, and approving/rejecting each key off `applicationId`), per
returned submission for Send Back, and per member/renewal due date.

**Delivery.** The worker (`EMAIL_WORKER_ENABLED=true`) sends `template: { id, variables }` with
`from`/`reply_to` from the environment. A failed attempt is retried with backoff (1 min, 5 min,
30 min, 2 h; 5 attempts) unless the provider rejected it (4xx other than 429), which is final.
Automatic retries reuse the provider idempotency key; admin retries get a fresh one. A send lease
that expires 6 times (the provider may already have accepted the email) is failed with
`last_error` "Delivery state unknown…" rather than re-sent, so a recipient can't be mailed twice
once Resend's 24-hour idempotency window has passed. Suppressed addresses are skipped.

Public provider endpoint: `POST /v1/email/webhooks/resend` → 204. Requires valid `svix-id`,
`svix-timestamp`, `svix-signature` over the exact raw body, with ±5-minute tolerance. Handles
`email.delivered`, `email.bounced`, `email.complained`; other events/unknown message ids are
acknowledged without a state change. Permanent bounces and complaints suppress the address the
provider reports (`data.to[0]`), even when no message matches; transient bounces only update
history. A late delivery cannot undo a bounce/complaint. No webhook secret → 503
`EMAIL_WEBHOOK_NOT_CONFIGURED`; invalid signature → 401 `EMAIL_WEBHOOK_SIGNATURE_INVALID`. The
webhook is exempt from account authentication; the signature is mandatory.

Error codes: 400 `EMAIL_VARIABLES_INVALID` (internal: an event supplied an undeclared variable);
404 `EMAIL_NOT_FOUND`; 409 `EMAIL_WRITE_CONFLICT`, `EMAIL_MESSAGE_NOT_CANCELLABLE`,
`EMAIL_MESSAGE_NOT_RETRYABLE`; 500 `EMAIL_DATABASE_ERROR`.

## AI interviewer

Backend: `apps/backend/src/interviews/` (+ the extraction loop in `src/search-worker/`); shared
contract: `packages/shared-types/interview.ts`, `packages/shared-types/subtags.ts`; design:
`docs/superpowers/specs/2026-11-09-ai-interviewer-design.md` and
`docs/superpowers/specs/2026-11-12-ai-interviewer-v2-verification-subtags-design.md` (v2:
verification scoring, sub-tags, admin review).

A one-time voice interview for active members. **ElevenLabs provides only the voice** (speech-to-text,
turn-taking, text-to-speech); every question is written by this backend, which ElevenLabs calls as
its *Custom LLM* on each turn. The interview produces profile drafts (saved by the member through
the existing section editor, `PUT /v1/members/:id/sections/:section`), a member-approved summary that search can match and quote,
and (v2) per-service verification evidence and sub-tags that feed the public profile and search
card once an admin accepts them. The feature is off (start → 503) until the ElevenLabs and
interviewer-model variables are set (`docs/deployment.md`).

**Rules.**
- **Once per member**, enforced by the database (`member_interviews` partial unique index on non-voided rows). An admin redo voids the old interview.
- A connection that drops before the wrap-up leaves the interview `interrupted`; the member can reconnect to the **same** interview (new connection, no re-planning) within **24 hours**, while under `maxSeconds` of elapsed time and at least a minute of budget remain. After that the worker finalises it.
- **Time:** `maxSeconds` is a hard cap of **1020 seconds (17 minutes)** of elapsed call time, summed across connections. The interviewer tightens its pacing from 12 minutes (`close` phase) and starts wrap-up at 17 minutes (`stop` phase) — see `apps/backend/src/interviews/brain/time-keeper.ts`.
- **Call lifecycle.** ElevenLabs' post-call webhook is the fast path for closing a call, not the only one. The browser reports the conversation id on connect (`POST /v1/interviews/me/connection`), and any connection still open is settled by reading the conversation from ElevenLabs: on `GET /v1/interviews/me` / `POST …/start` when a connection looks live, and by the worker's sweep. A connection that never reached ElevenLabs (no Custom LLM turn within 2 minutes), or that ElevenLabs refused at setup (conversation `failed` after 0 seconds, e.g. the workspace is out of credits), closes without using time — and when the interview has no time used yet it goes back to `ready` (no reconnect window), so the member sees a fresh start rather than "your call was interrupted"; one that ran but can't be read (no id, no webhook) closes once its session token expires and counts its whole budget as used — see `apps/backend/src/interviews/interview-reconcile.service.ts`.
- Ending the interview, even before speaking, uses it up: an interview with no member speech is marked `failed` (`no_transcript`), and an admin redo reopens it.
- Interview content never verifies a profile claim by itself. Draft engagements are unverified; when the member asked for confidentiality, `clientName` is null and `isConfidential` is `true` in the draft; once saved to the profile a nameless engagement stores `isConfidential: false` (the flag only applies to a named client). **v2 verification is separate and narrower:** it only ever marks a specific *service* as evidenced (`member_service_evidence`/sub-tags), never a profile field, and only after an admin accepts it.

### 🔑 Member — `@Roles('member')` + active member profile

| Method | Path | Request → response |
|---|---|---|
| GET | `/v1/interviews/me` | → `MyInterviewResponse` `{ enabled, eligibility, interview, consentVersion, maxSeconds }`; `enabled` is `false` when the interviewer isn't configured on this environment (the frontend hides the entry points; start would return 503); `eligibility` ∈ `available`, `in_progress`, `can_reconnect`, `processing`, `completed`, `failed`. `interview.drafts`/`summary`/`summaryStatus`/`proposedServices` are empty/null until `completed`. `interview.proposedServices[]` (`InterviewProposedServiceDto[]`) is each service's suggested sub-tags, no scores. `interview.verified` is `true` once the current scoring evidenced at least one claim. Never returns the plan, live state, scoring, flags, ledger, `llmUsage` or audio |
| POST | `/v1/interviews/me/start` | `{ consentVersion, audioOptIn? }` → `StartInterviewResponse` `{ interviewId, connectionId, conversationToken, sessionToken, maxSeconds }`. `audioOptIn` (optional, default `false`) is the member's choice to keep the call recording after scoring — `false` means the worker never writes it to storage. `consentVersion` must equal `GET /v1/interviews/me`'s value, now **`2026-11-12`**. First call creates the interview and runs the planner (≈5–15 s); a call while `can_reconnect` opens a new connection on the same interview. `maxSeconds` in the response is the *remaining* budget for this connection (≤ 1020). Rate limit: the shared `ai` bucket |
| POST | `/v1/interviews/me/connection` | `ReportInterviewConnectionRequest` `{ connectionId (uuid, from the start response), conversationId (ElevenLabs id, `[A-Za-z0-9_-]{1,100}`) }` → 204. Sent by the browser once the call connects, so the backend can settle the call itself if the webhook never arrives. Only links an **open** connection of the member's current interview that has no conversation id yet; otherwise 404 `INTERVIEW_CONNECTION_NOT_FOUND`. 409 `INTERVIEW_CONVERSATION_TAKEN` if that conversation id is already on another connection |
| POST | `/v1/interviews/me/end` | → 204. The member ends the interview (no reconnect) |
| PATCH | `/v1/interviews/me/summary` | `{ summary (20–1500 chars), approve }` → `MyInterviewDto`. Edits the search summary; `approve: true` lets search use and quote it. Contact details are redacted on save |
| PATCH | `/v1/interviews/me/subtags` | **v2.** `UpdateMySubtagsRequest` `{ services: [{ serviceId, removeFacetValueIds, evidenceSummary? }] }` → `MyInterviewDto`. Member review of the AI's suggested sub-tags on a `completed` interview: for each listed service, removes the given `facetValueId`s from its sub-tags and, if `evidenceSummary` is given, rewrites the evidence summary (20–400 chars once rewritten, redacted on save). Validates **every** listed `serviceId` has an open (`proposed`) proposal before writing anything (no partial apply on a bad id). After the edits, **all** of that member's `proposed` services (not just the ones listed) move to `member_approved` — reviewing is "accept the whole proposed batch, optionally trimming/rewriting it first," not a per-service accept/reject |

The frontend passes `sessionToken` to the ElevenLabs SDK twice: as `customLlmExtraBody.sessionToken`
(it reaches the custom-LLM endpoint) and as the `session_token` dynamic variable (echoed in the
post-call webhook). `conversationToken` is the WebRTC token minted server-side; the ElevenLabs API
key never reaches the browser.

Errors: 400 `CONSENT_VERSION_MISMATCH`, `INTERVIEW_SUBTAGS_NOT_PROPOSED` (a listed `serviceId` has
no open proposal); 403 `INTERVIEW_NOT_ELIGIBLE` (not an active member); 404 `INTERVIEW_NOT_ACTIVE`
(end with nothing running); 409 `INTERVIEW_IN_PROGRESS` (a connection is live),
`INTERVIEW_ALREADY_TAKEN`, `INTERVIEW_TIME_EXHAUSTED`, `INTERVIEW_NOT_COMPLETED` (used by both
`/me/summary` and `/me/subtags`), `INTERVIEW_SUMMARY_HIDDEN`; 502 `INTERVIEW_LLM_ERROR` (planner
call failed); 503 `INTERVIEW_PROVIDER_UNAVAILABLE`.

### 🛡️ `manageMembers` — admin, interviews

| Method | Path | Request → response |
|---|---|---|
| GET | `/v1/admin/interviews` | `?status=&page=&pageSize=` (pageSize ≤ 100, default 25) → `AdminInterviewListResponse` `{ items, total }`. Each `AdminInterviewListItem` carries `hasScoring` (`status === 'completed'`) and `verifiedAt` (nullable) **in place of v1's `hasAssessment`** |
| GET | `/v1/admin/interviews/:id` | → `AdminInterviewDetail`: plan, live state (facts board), drafts, summary, each connection's transcript plus a 15-minute signed audio URL (`null` when `audioOptIn` was false), and **v2**: `ledger` (the full `ClaimLedger`), `scoring` (`InterviewScoringResultDto \| null` — the current scoring's claims/signals/facets), `flags` (`InterviewReviewFlagDto[]` — **every** flag of this interview, any status, so a `superseded` one from an earlier scoring is still visible as history), `audioOptIn`, `llmUsage` (per-model-role token counters). These five fields **replace v1's single `assessment` field** |
| POST | `/v1/admin/interviews/:id/redo` | → 204. Voids the interview so the member can take it again. Fresh `profiles.role` check (destructive action). 409 while a call is running |
| PATCH | `/v1/admin/interviews/:id/summary` | `{ hidden }` → `AdminInterviewDetail`. Hides the summary from search; unhiding returns it to `pending` for the member to re-approve |
| POST | `/v1/admin/interviews/:id/rescore` | **v2.** → `AdminInterviewDetail`. Re-runs the scorer (an LLM call, rate-limited on the shared `ai` bucket) on the interview's stored transcript and updates `verifiedAt`. 409 `INTERVIEW_NOT_COMPLETED` unless the interview is `completed`; 409 `INTERVIEW_NOT_V2` for a v1 interview with no claim ledger (nothing to score against); 409 `INTERVIEW_MEMBER_INACTIVE` if the member is no longer active. A re-score never overwrites a service's evidence/sub-tags once the member or an admin has already acted on it (`member_approved`/`active` rows are left alone, and so is a `rejected` row from this same interview; see `docs/database-erd.md`'s `interview_upsert_service_proposal`). Side effects, applied atomically with the new scoring becoming current (`interview_store_scoring()`, `docs/database-erd.md` "Functions"): this interview's still-`proposed` evidence the new scoring did not re-propose is deleted (with its proposed sub-tags), and the older scoring's still-`open` flags **move to `status: 'superseded'`** (a real, terminal status — not something a re-score can undo) |

Errors: 403 `ADMIN_REQUIRED`; 404 `INTERVIEW_NOT_FOUND`; 409 `INTERVIEW_IN_PROGRESS`,
`INTERVIEW_NOT_COMPLETED`, `INTERVIEW_NOT_V2`, `INTERVIEW_MEMBER_INACTIVE`.

### 🛡️ `manageMembers` — admin, interview review (v2)

`apps/backend/src/interviews/admin-interview-review.controller.ts` /
`interview-review.service.ts`. Reviews the scorer's output: claims it flagged as unsupported or
conflicting, and the sub-tags/evidence it proposed per member×service. **The two routes that
change state — `PATCH .../interview-flags/:id` and `PATCH .../members/:memberId/subtags` — re-read
`profiles.role` fresh from the DB instead of trusting the JWT claim**, the same destructive-action
posture as `POST /admin/interviews/:id/redo`.

| Method | Path | Request → response |
|---|---|---|
| GET | `/v1/admin/interview-flags` | `?status=&page=&pageSize=` (pageSize ≤ 100, default 25; `status` ∈ `open`/`dismissed`/`confirmed`/`superseded`) → `InterviewReviewFlagListResponse` `{ items, total }`, newest first. Plain query, no scoring-embed filter: an `open` flag a re-score superseded now carries `status: 'superseded'` for real, so `?status=open` naturally excludes it; omitting `status` lists every status, superseded included |
| PATCH | `/v1/admin/interview-flags/:id` | `ResolveInterviewFlagRequest` `{ status: 'dismissed' \| 'confirmed', note? }` → `InterviewReviewFlagDto`. **Fresh role check.** Only an `open` flag can be resolved — 409 `INTERVIEW_FLAG_NOT_OPEN` for one that's already `dismissed`/`confirmed`, or `superseded` by a later re-score. Sets `resolvedBy`/`resolvedAt` |
| GET | `/v1/admin/members/:memberId/subtags` | → `AdminMemberServiceEvidenceDto[]` — every service this member has interview evidence for (any status), each with `role`, `evidence` (E3–NP), `recencyYear` on top of the member-facing proposal shape (summary, subtags, status) |
| PATCH | `/v1/admin/members/:memberId/subtags` | `AdminUpdateSubtagsRequest` `{ services: [{ serviceId, accept, addFacetValueIds?, removeFacetValueIds? }] }` → `AdminMemberServiceEvidenceDto[]`. **Fresh role check.** Resolves every item before applying anything. An item for a service with no evidence row (e.g. the scorer flagged the claim, so nothing was proposed, and the admin dismissed the flag) is allowed only with `accept: true` and only when the member's current completed interview's current scoring has a claim crediting that service (or listing it in its `serviceIds`): a new evidence row is created from that claim — `role` (null → 0), `evidence`, `recencyYear`, summary = the claim's evidence summary (or claim text) with contact details redacted, ≤ 400 chars — then decided like any other. Otherwise 404 `INTERVIEW_EVIDENCE_NOT_FOUND` and nothing is written. Per item: `accept: true` → evidence + sub-tags → `active` (plus any `addFacetValueIds`, added as `active` sub-tags — no `canonical` check, so only add ids the admin has verified); `accept: false` → `rejected`. `removeFacetValueIds` is applied either way |
| GET | `/v1/admin/facet-values` | `?facet=&status=&page=&pageSize=` (pageSize ≤ 100, default 50) → `FacetValueListResponse` `{ items, total }`, ordered by `sourceCount` desc then `label` |
| POST | `/v1/admin/facet-values` | `CreateFacetValueRequest` `{ facet, label, aliases? }` → `FacetValueDto`. Always created `canonical` (an admin adding a value by hand doesn't need the 3-member threshold). 400 `FACET_VALUE_EXISTS` on a duplicate `(facet, slug)`; 400 `FACET_VALUE_INVALID` when the label has no Latin letter or digit to build a slug from |
| PATCH | `/v1/admin/facet-values/:id` | `UpdateFacetValueRequest` `{ status?, label?, aliases? }` (any subset) → `FacetValueDto`. Approves a `candidate` (`status: 'canonical'`), renames, or rejects (`status: 'rejected'`) |
| GET | `/v1/admin/services/:id/anchor-entries` | → `AnchorEntryDto[]` — the "could a bluffer fake this?" reference bank for one service (read-only here; entries are authored by SQL, no write route yet) |

Errors: 403 `ADMIN_REQUIRED` (fresh-check routes only); 404 `INTERVIEW_FLAG_NOT_FOUND`,
`INTERVIEW_EVIDENCE_NOT_FOUND` (a `serviceId` with no evidence that can't be seeded from the current scoring, or a rejection of one), `FACET_VALUE_NOT_FOUND`; 409 `INTERVIEW_FLAG_NOT_OPEN` (resolving a flag that isn't `open`);
400 `FACET_VALUE_EXISTS`, `FACET_VALUE_INVALID`.

### 🌐 Integrations (ElevenLabs only)

**`POST /v1/interviews/llm/chat/completions`** — the custom LLM. `@Public()` behind
`InterviewLlmGuard`: `Authorization: Bearer <ELEVENLABS_LLM_SECRET>` (constant-time compare) **and**
`elevenlabs_extra_body.sessionToken`, which must hash to a live, unexpired connection of an
`in_progress` interview. The request is the OpenAI chat-completions shape; only `messages`, `tools`
and `elevenlabs_extra_body` are read, and ElevenLabs' own system message is ignored (the backend
builds its own from the plan, facts board, time phase and analyst guidance). The response is
always `200 text/event-stream` in OpenAI chunk format, ending with `data: [DONE]`. When the wrap-up
finishes and ElevenLabs offered the `end_call` tool, the stream ends with an `end_call` tool call.
A failed turn never returns an HTTP error: it speaks a short recovery line so the call continues.
An unknown/expired token gets a closing line and `end_call`. After each member answer, a
background analyst updates the facts board and plan; nothing waits on it. Outcomes (drafts,
summary, scoring/verification) are never derived from this endpoint's request bodies, only from
the signed webhook transcript.

**`POST /v1/interviews/webhooks/elevenlabs`** — post-call webhook. `@Public()`; the raw body must
carry a valid `elevenlabs-signature: t=<unix>,v0=<hex HMAC-SHA256 of "t.body">` (30-minute
tolerance). `post_call_transcription` is matched to its connection **by the session token**
(dynamic variable `session_token`, hashed). It never trusts an interview or connection id from
the payload, because those come from the browser. It stores the transcript and duration, adds the
duration to the interview's elapsed time, then moves the interview to `processing` (wrap-up done,
member ended it, or under 3 minutes of the 17-minute budget left) or `interrupted` (+24 h reconnect
window). Duplicate deliveries are ignored. `post_call_audio` is ignored (base64 audio is still far
over the API body limit even at a 17-minute cap); the extraction worker downloads the recording
from ElevenLabs instead, **only when `audio_opt_in` was true** — otherwise no audio is ever fetched
or stored. Responses: 200 on a valid signature, 401 `INTERVIEW_WEBHOOK_SIGNATURE_INVALID`, 503
`INTERVIEW_WEBHOOK_NOT_CONFIGURED`.

### After the call (worker)

The extraction loop (every 15 s, when the reasoning model is configured):
- settles connections still open 2+ minutes after they started (`InterviewReconcile.sweep`: reads finished conversations from `GET https://api.elevenlabs.io/v1/convai/conversations/{id}`, closes never-connected ones — see "Call lifecycle" above);
- moves expired interruptions to `processing`;
- claims `processing` interviews (optimistic claim, 5 attempts, 10-minute stale claim), waiting up to 2 h for any missing transcript;
- copies each connection's recording from `GET https://api.elevenlabs.io/v1/convai/conversations/{id}/audio` into the private `interview-audio` bucket when `audioOptIn` was true (MP3 verified by magic bytes; best effort);
- runs the extractor, which produces drafts and a redacted summary (`summary_status = 'pending'`); separately, the scoring service (`InterviewScoringService.scoreAndStore`) runs the scorer on the stored transcript, producing the current `interview_scorings` row, per-service evidence/sub-tag proposals (`member_service_evidence`/`member_service_subtags`, `status = 'proposed'`) and any `interview_review_flags`, and sets `verified_at` when at least one claim was evidenced;
- marks the interview `completed` and enqueues the `interview_drafts_ready` email to the member's work email.

The approved summary is added to the member's search card as a final `Interview highlights:` line;
**v2** adds a further `Interview evidence:` line, one entry per service with `active` evidence —
see "AI search" below. **Because this changes the card text the embeddings and judge prompt were
tuned on, re-run whatever search evaluation exists (golden-question set, manual spot-check against
`docs/rest-api.md` → "AI search" examples, etc.) before shipping any change that touches this line
or the evidence it draws from** — there is no automated eval script in the repo yet, so this is a
manual step, not a CI gate.
