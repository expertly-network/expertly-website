-- Legal documents are pages now (apps/frontend/lib/legal/, served at /legal/<slug>), not PDFs in the
-- private `User-Aggrement` Storage bucket. consent_policies stays: it is still the record of which
-- version of each document is current, written onto an application when the applicant consents.
-- Only the pointer to the PDF goes.
--
-- Apply AFTER the backend that no longer reads file_path is deployed (the previous backend selects
-- it). The bucket's files and the bucket itself are removed through the Storage API/dashboard, not
-- here: Supabase blocks direct deletes from storage tables.
begin;

alter table public.consent_policies drop column if exists file_path;

comment on table public.consent_policies is
  'One row per version of each legal document (cookie-policy, import-consent-policy, privacy-policy, user-agreement). The text lives in the frontend (apps/frontend/lib/legal/); exactly one row per slug should be active. Applications record the active version_id at consent time.';

commit;

notify pgrst, 'reload schema';
