# Membership Application Send Back Implementation Plan

**Goal:** Let an admin return a membership application with a required comment so the applicant can edit and resubmit the same application.

**Architecture:** Add an editable `sent_back` status to the existing application. Use the current review endpoint, application wizard, and email queue. Resubmission transitions the existing row back to `submitted`.

**Tech stack:** Supabase/PostgreSQL, NestJS, shared TypeScript DTOs, Next.js, and Resend.

**Confirmed design:** The admin enters a single free-text comment and clicks **Send Back**. The applicant can edit the entire application. The email links to the signed-in form, which shows the admin's comments.

## Database and API

- [ ] Add `sent_back` in a new numbered migration. Add the `send_back_comments` column and update the one-open-application index to include `sent_back`. Add the enum value in a separate committed migration before referencing it in the index and constraints.
- [ ] Require nonblank `send_back_comments` for rows in `sent_back`. Update `apps/backend/src/supabase/database.types.ts`, `packages/shared-types/membership-application.ts`, and the repository's selected columns. Expose `sendBackComments` in application detail and accept it in admin review requests.
- [ ] In `apps/backend/src/applications/dto/review-application.dto.ts`, `admin-applications.controller.ts`, and `applications.service.ts`, accept `sent_back` for admin review and list filters. Trim and validate the comment using the existing 2,000-character review-text limit. Persist the comment, reviewer, and decision timestamp together. Use the conditional review write to handle competing decisions.
- [ ] In `applications.service.ts` and `applications.repository.ts`, allow the applicant to save and upload against their own returned application. Keep `sent_back` on ordinary saves. On successful resubmission, run the existing submission checks, preserve the application ID, and restore `submitted`. Condition writes on the application still being editable and guard against a stale request crossing review rounds.
- [ ] Update the database ERD, REST API docs, and Postman collection for the schema and API changes, as required by the migration README.

## Admin and applicant screens

- [ ] In `ApplicationReviewDetail.tsx`, add **Send Back** next to **Approve application** and **Reject application**. Show a **Changes requested** textarea and a **Send Back** submit button. A blank comment keeps the button disabled. Display saved comments with the **Sent Back** status. Update the shared badge and admin table filter.
- [ ] In `app/apply/page.tsx` and `ApplicationWizard.tsx`, hydrate the existing wizard with the returned application, show the requested changes, and label the final action **Resubmit application**. Treat the existing data and uploads as the starting point.
- [ ] On `/apply/submitted`, show **Changes requested** with a link to edit the application while it is returned. After resubmission, show the existing in-review view.

## Email

- [ ] Register `application_sent_back` with the existing email automation registry and seed the automation with the Resend alias `application-sent-back`. Queue it after a successful Send Back decision for the applicant's work address. Use a distinct idempotency key for each review round so a second valid Send Back sends a new email and duplicate requests do not.
- [ ] Add `docs/email-templates/application-sent-back.html` based on `application-rejected.html`. Use the subject **Changes requested on your GrowXQ application** and a **Review and update application** button to `{{{SITE_URL}}}/apply`. Use the authenticated form to display the detailed comments. Add template publication and automation activation to the existing deployment instructions.

## Verification

- [ ] Verify whitespace-only comments are rejected, an accepted comment is trimmed and saved, and only the winning review decision queues an email.
- [ ] Verify an applicant can reopen a returned application, change answers and uploads, and submit the same ID. Check that an ordinary save keeps `sent_back`, that resubmission restores `submitted`, and that stale writes cannot change a locked application.
- [ ] Verify a second Send Back after resubmission queues its own notification. Verify the applicant-facing email link preserves the return path through sign-in.
- [ ] Run the application review and email tests, repository type checks, lint, and `git diff --check`. Apply the migrations to a development database and verify the full flow there before production rollout.
